import React, { useState, useRef, useCallback } from "react";
import { createWorker } from "tesseract.js";

// ✅ FIXED: Use DEFAULT Tesseract config (auto-downloads workers)
const createOcrLogger = (updateProgress, updateStage) => {
  return (m) => {
    if (m.status === "recognizing text" && typeof m.progress === "number") {
      updateProgress(Math.round(m.progress * 100));
    } else if (m.status) {
      updateStage(m.status);
    }
  };
};

async function preprocessImage(file, maxWidth = 1400) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const cw = Math.round(img.width * scale);
        const ch = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");

        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);

        try {
          const imgData = ctx.getImageData(0, 0, cw, ch);
          const d = imgData.data;
          const threshold = 128;

          for (let i = 0; i < d.length; i += 4) {
            const r = d[i],
              g = d[i + 1],
              b = d[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const val = lum > threshold ? 255 : 0;
            d[i] = d[i + 1] = d[i + 2] = val;
            d[i + 3] = 255;
          }
          ctx.putImageData(imgData, 0, 0);
        } catch (err) {
          console.warn("Preprocessing failed:", err);
        }

        resolve(canvas.toDataURL("image/png", 0.95));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function parseJobFieldsFromText(text) {
  const t = (text || "").replace(/\r/g, "\n");
  const lines = t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = t.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/i);
  const applicationEmail = emailMatch ? emailMatch[0] : "";

  const companyHint = lines.find((l) =>
    /\b(Ltd|Pvt|Private|Inc|LLC|LLP|Corporation|Corp|Technologies|Solutions|Systems|Enterprises|Company|Co\.)\b/i.test(
      l
    )
  );
  const company = companyHint || lines[0] || "";

  const titleHint = lines.find((l) =>
    /\b(Developer|Engineer|Manager|Designer|Scientist|Analyst|Lead|Full Stack|Backend|Frontend|SDE|SDET|Software|Data|DevOps|Product)\b/i.test(
      l
    )
  );
  const jobTitle = titleHint || lines[0] || "";

  const paragraphs = t
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const jobDescription =
    paragraphs.sort((a, b) => b.length - a.length)[0]?.substring(0, 500) || "";

  return { jobTitle, company, applicationEmail, jobDescription, rawText: t };
}

const ImageFraudDetectionApp = () => {
  const [mode, setMode] = useState("select");
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStage, setOcrStage] = useState("");
  const [formData, setFormData] = useState({
    jobTitle: "",
    company: "",
    jobDescription: "",
    applicationEmail: "",
    ocr_raw: "",
  });

  const fileInputRef = useRef(null);
  const workerRef = useRef(null);

  const updateProgress = useCallback(
    (progress) => setOcrProgress(progress),
    []
  );
  const updateStage = useCallback((stage) => setOcrStage(stage), []);

  const extractFromImage = async (file) => {
    if (
      !file ||
      !file.type.startsWith("image/") ||
      file.size > 10 * 1024 * 1024
    ) {
      alert("Please upload a valid image <10MB");
      return;
    }

    setLoading(true);
    setOcrProgress(0);
    setOcrStage("Preprocessing image...");

    try {
      // Preprocess
      const previewDataUrl = await preprocessImage(file, 1400);
      setImagePreview(previewDataUrl);

      // ✅ FIXED: DEFAULT Tesseract - auto-handles workers
      const logger = createOcrLogger(updateProgress, updateStage);

      setOcrStage("Loading OCR engine...");
      const worker = await createWorker("eng", 1, {
        logger,
        // ✅ NO MANUAL PATHS - let Tesseract handle it
      });

      workerRef.current = worker;

      setOcrStage("Extracting text...");
      const {
        data: { text },
      } = await worker.recognize(previewDataUrl);

      await worker.terminate();
      workerRef.current = null;

      const parsed = parseJobFieldsFromText(text);

      setFormData({
        jobTitle: parsed.jobTitle,
        company: parsed.company,
        jobDescription: parsed.jobDescription,
        applicationEmail: parsed.applicationEmail,
        ocr_raw: parsed.rawText,
      });

      setMode("result");
    } catch (err) {
      console.error("OCR failed:", err);
      setOcrStage("Failed - try clearer image");
      alert("OCR failed. Use high-contrast screenshot of job posting.");
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      extractFromImage(file);
      e.target.value = "";
    }
  };

  const resetApp = async () => {
    if (workerRef.current) {
      await workerRef.current.terminate();
    }
    setMode("select");
    setFormData({
      jobTitle: "",
      company: "",
      jobDescription: "",
      applicationEmail: "",
      ocr_raw: "",
    });
    setImagePreview(null);
    setOcrProgress(0);
    setOcrStage("");
  };

  // SELECT MODE
  if (mode === "select") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center">
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-12 shadow-2xl border border-indigo-200">
            <div className="w-24 h-24 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl">
              <span className="text-4xl font-bold text-white">📸</span>
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-6">
              Job OCR Detector
            </h1>
            <p className="text-lg text-gray-600 mb-12">
              Upload screenshot → auto-extract job details
            </p>

            <label className="block w-full cursor-pointer">
              <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold py-8 px-12 rounded-3xl shadow-2xl hover:shadow-indigo-500/50 hover:scale-[1.02] transition-all duration-300 border-4 border-transparent hover:border-indigo-400">
                <div className="text-3xl mb-4">⬆️</div>
                <div>Upload Job Screenshot</div>
                <div className="text-indigo-200 text-sm mt-2">
                  PNG/JPG max 10MB
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    );
  }

  // LOADING
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 flex items-center justify-center p-8">
        <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-12 shadow-2xl text-center max-w-md w-full border border-indigo-200">
          <div className="w-20 h-20 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-xl">
            <span className="text-3xl text-white">⚡</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Running OCR...
          </h2>
          <p className="text-gray-600 mb-8 text-lg">{ocrStage}</p>

          <div className="w-full bg-gray-200 rounded-2xl h-4 overflow-hidden shadow-inner">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-4 rounded-xl shadow-lg transition-all duration-500"
              style={{ width: `${Math.max(ocrProgress, 5)}%` }}
            />
          </div>
          <div className="text-3xl font-bold text-indigo-600 mt-4">
            {ocrProgress}%
          </div>
        </div>
      </div>
    );
  }

  // RESULTS
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 p-8">
      <div className="max-w-4xl mx-auto">
        <button
          onClick={resetApp}
          className="mb-8 flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-bold text-xl"
        >
          ← New Screenshot
        </button>

        {imagePreview && (
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl p-8 mb-8 shadow-2xl border border-indigo-200">
            <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              📸 Processed Image
            </h3>
            <img
              src={imagePreview}
              alt="OCR Processed"
              className="max-h-80 w-full object-contain rounded-2xl shadow-xl mx-auto block border-4 border-indigo-100"
            />
          </div>
        )}

        <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-12 shadow-2xl border border-indigo-200">
          <h2 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent text-center mb-12">
            ✅ Extracted Data
          </h2>

          <div className="grid md:grid-cols-2 gap-8 mb-12">
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">
                  Job Title
                </label>
                <div className="p-6 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl border-2 border-indigo-200 min-h-[80px] flex items-center justify-center">
                  <div className="text-2xl font-bold text-gray-900 text-center">
                    {formData.jobTitle || "No title detected"}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">
                  Company
                </label>
                <div className="p-6 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl border-2 border-indigo-200 min-h-[80px] flex items-center justify-center">
                  <div className="text-2xl font-bold text-gray-900 text-center">
                    {formData.company || "No company detected"}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">
                Email
              </label>
              <div className="p-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-2xl border-2 border-emerald-200 min-h-[80px] flex items-center justify-center">
                <div className="text-xl font-mono bg-white px-4 py-2 rounded-xl text-emerald-800 font-bold">
                  {formData.applicationEmail || "No email found"}
                </div>
              </div>
            </div>
          </div>

          {formData.jobDescription && (
            <div className="mb-12">
              <label className="block text-sm font-bold text-gray-700 mb-4 uppercase tracking-wide">
                Description
              </label>
              <div className="p-8 bg-gray-50 rounded-2xl border border-gray-200 max-h-64 overflow-auto">
                <p className="text-lg leading-relaxed text-gray-800 whitespace-pre-wrap">
                  {formData.jobDescription}
                </p>
              </div>
            </div>
          )}

          {formData.ocr_raw && (
            <details className="mb-8 p-4 bg-gray-100 rounded-2xl border border-gray-300">
              <summary className="cursor-pointer font-bold text-gray-700 p-4 border-b border-gray-300">
                🔍 View Raw OCR Text ({formData.ocr_raw.length} chars)
              </summary>
              <pre className="mt-4 p-6 bg-white rounded-xl overflow-auto text-sm font-mono text-gray-800 max-h-96">
                {formData.ocr_raw}
              </pre>
            </details>
          )}

          <div className="text-center">
            <button className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold py-6 px-12 rounded-3xl text-xl shadow-2xl hover:shadow-indigo-500/50 hover:scale-[1.02] transition-all duration-300 border-4 border-transparent hover:border-indigo-400">
              🚀 Analyze for Fraud
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageFraudDetectionApp;
