import React, { useState, useRef, useCallback } from "react";
import { createWorker } from "tesseract.js";
import {
  AlertCircle,
  Upload,
  Link as LinkIcon,
  Edit,
  CheckCircle,
  XCircle,
  Loader,
  Camera,
  FileText,
  Zap,
} from "lucide-react";
import { useEffect } from "react";

// ✅ FIXED: Use DEFAULT Tesseract config (auto-downloads workers)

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

        resolve(canvas);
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

const FraudDetectionApp = () => {
  const [mode, setMode] = useState("select"); // 'select', 'url', 'image', 'manual'
  const [loading, setLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [urlInput, setUrlInput] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStage, setOcrStage] = useState("");
  const workerRef = useRef(null);

  // Cleanup OCR worker on unmount or reset
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const [formData, setFormData] = useState({
    jobTitle: "",
    company: "",
    location: "",
    employmentType: "",
    requiredExperience: "",
    requiredEducation: "",
    industry: "",
    jobFunction: "",
    salaryRange: "",
    jobDescription: "",
    requirements: "",
    benefits: "",
    companyProfile: "",
    companyWebsite: "",
    applicationEmail: "",
    applicationPhone: "",
    hasCompanyLogo: "",
    hasQuestions: "",
    telecommuting: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // replace your previous extractFromURL with this
  const extractFromURL = async () => {
    if (!urlInput) return;
    setLoading(true);
    try {
      // POST to your local scrape server (adjust host/port if deployed)
      const resp = await fetch("http://localhost:4000/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err?.error || "Scrape failed");
      }

      const data = await resp.json();
      if (!data.success || !data.scraped) {
        throw new Error("No scraped result");
      }

      const s = data.scraped;

      // Map the server response onto your formData keys (camelCase)
      setFormData((prev) => ({
        ...prev,
        jobTitle: s.jobTitle || prev.jobTitle || "",
        jobDescription: (s.jobDescription || "").replace(/\s{2,}/g, " ").trim(),
        company: s.companyName || prev.company || "",
        companyWebsite: s.companyWebsite || prev.companyWebsite || "",
        // put domain in a field if you need
        // salaryRange: map salary hints
        salaryRange:
          prev.salaryRange ||
          s.salary ||
          (s.salaryHints && s.salaryHints[0]) ||
          "",
        applicationEmail:
          prev.applicationEmail ||
          s.applicationEmail ||
          (s.emails && s.emails[0]) ||
          "",
        // try fill companyProfile with a short snippet
        companyProfile:
          prev.companyProfile || (s.fullText ? s.fullText.slice(0, 400) : ""),
        // keep raw response for debugging
        scrapedRaw: s,
      }));

      // switch to manual edit mode
      setMode("manual");
    } catch (error) {
      console.error("URL extraction failed:", error);
      alert(
        "Failed to extract content from URL. Try a different URL or use manual input."
      );
    } finally {
      setLoading(false);
    }
  };

  const extractFromImage = useCallback(async (file) => {
    if (!file) return;

    setLoading(true);

    try {
      // Preprocess the image
      const processedImage = await preprocessImage(file);
      setImagePreview(processedImage.toDataURL("image/png", 0.95));

      // Create OCR worker if not exists
      if (!workerRef.current) {
        workerRef.current = await createWorker();
      }

      // Run OCR
      const {
        data: { text },
      } = await workerRef.current.recognize(
        processedImage.toDataURL("image/png", 0.95)
      );

      // Parse the extracted text
      const parsed = parseJobFieldsFromText(text);

      // Update form data with parsed information
      setFormData((prev) => ({
        ...prev,
        jobTitle: parsed.jobTitle || prev.jobTitle,
        company: parsed.company || prev.company,
        applicationEmail: parsed.applicationEmail || prev.applicationEmail,
        jobDescription: parsed.jobDescription || prev.jobDescription,
        // Keep other fields as they were
      }));

      setMode("manual");
    } catch (error) {
      console.error("OCR extraction failed:", error);
      alert("Failed to extract text from image. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("image/")) {
      extractFromImage(file);
    } else {
      alert("Please upload a valid image file");
    }
  };

  const analyzeFraud = async () => {
    setLoading(true);
    try {
      // Simulated ML fraud detection API call
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Mock fraud analysis result
      const fraudScore = Math.random();
      const isFraudulent = fraudScore > 0.6;

      const indicators = [];
      if (!formData.companyWebsite) indicators.push("Missing company website");
      if (!formData.salaryRange)
        indicators.push("No salary information provided");
      if (formData.hasCompanyLogo === "no") indicators.push("No company logo");
      if (formData.jobDescription.length < 50)
        indicators.push("Vague job description");
      if (
        formData.applicationEmail.includes("gmail") ||
        formData.applicationEmail.includes("yahoo")
      ) {
        indicators.push("Using free email service");
      }

      setAnalysisResult({
        isFraudulent,
        confidence: (fraudScore * 100).toFixed(1),
        riskLevel: isFraudulent ? "HIGH" : fraudScore > 0.4 ? "MEDIUM" : "LOW",
        indicators,
        recommendation: isFraudulent
          ? "This job posting shows multiple red flags. We recommend caution and further verification."
          : "This job posting appears legitimate, but always verify before sharing personal information.",
      });
    } catch (error) {
      alert("Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resetApp = () => {
    setMode("select");
    setFormData({
      jobTitle: "",
      company: "",
      location: "",
      employmentType: "",
      requiredExperience: "",
      requiredEducation: "",
      industry: "",
      jobFunction: "",
      salaryRange: "",
      jobDescription: "",
      requirements: "",
      benefits: "",
      companyProfile: "",
      companyWebsite: "",
      applicationEmail: "",
      applicationPhone: "",
      hasCompanyLogo: "",
      hasQuestions: "",
      telecommuting: "",
    });
    setAnalysisResult(null);
    setUrlInput("");
    setImagePreview(null);
  };

  // Mode Selection Screen
  if (mode === "select") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white py-12 px-4">
        <div className="max-w-5xl mx-auto mt-12">
          <div className="text-center mb-12">
            <h1 className="text-5xl font-bold text-gray-900 mb-4">
              Job Fraud Detector
            </h1>
            <p className="text-xl text-gray-600">
              AI-powered fraud detection for job postings
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* URL Scraping Option */}
            <div
              onClick={() => setMode("url")}
              className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform hover:scale-105 transition-all duration-300 hover:shadow-2xl border-2 border-transparent hover:border-purple-500"
            >
              <div className="bg-purple-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6">
                <LinkIcon className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Paste URL
              </h3>
              <p className="text-gray-600 mb-4">
                Automatically extract job details from any job posting URL
              </p>
              <div className="flex items-center text-purple-600 font-semibold">
                <Zap className="w-4 h-4 mr-2" />
                Auto-extract
              </div>
            </div>

            {/* Image OCR Option */}
            <div
              onClick={() => setMode("image")}
              className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform hover:scale-105 transition-all duration-300 hover:shadow-2xl border-2 border-transparent hover:border-purple-500"
            >
              <div className="bg-purple-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6">
                <Camera className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Upload Image
              </h3>
              <p className="text-gray-600 mb-4">
                Extract text from screenshots using OCR technology
              </p>
              <div className="flex items-center text-purple-600 font-semibold">
                <Zap className="w-4 h-4 mr-2" />
                OCR Extract
              </div>
            </div>

            {/* Manual Input Option */}
            <div
              onClick={() => setMode("manual")}
              className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform hover:scale-105 transition-all duration-300 hover:shadow-2xl border-2 border-transparent hover:border-purple-500"
            >
              <div className="bg-purple-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6">
                <Edit className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">
                Manual Entry
              </h3>
              <p className="text-gray-600 mb-4">
                Fill in job details manually for custom analysis
              </p>
              <div className="flex items-center text-purple-600 font-semibold">
                <FileText className="w-4 h-4 mr-2" />
                Custom Input
              </div>
            </div>
          </div>

          {/* <div className="mt-12 bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              How it works:
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-start">
                <div className="bg-purple-100 rounded-full w-8 h-8 flex items-center justify-center mr-3 flex-shrink-0">
                  <span className="text-purple-600 font-bold">1</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Input Data</h4>
                  <p className="text-sm text-gray-600">
                    Choose your preferred method to input job details
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <div className="bg-purple-100 rounded-full w-8 h-8 flex items-center justify-center mr-3 flex-shrink-0">
                  <span className="text-purple-600 font-bold">2</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">AI Analysis</h4>
                  <p className="text-sm text-gray-600">
                    Our ML model analyzes fraud indicators
                  </p>
                </div>
              </div>
              <div className="flex items-start">
                <div className="bg-purple-100 rounded-full w-8 h-8 flex items-center justify-center mr-3 flex-shrink-0">
                  <span className="text-purple-600 font-bold">3</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Get Results</h4>
                  <p className="text-sm text-gray-600">
                    Receive detailed fraud assessment report
                  </p>
                </div>
              </div>
            </div>
          </div> */}
        </div>
      </div>
    );
  }

  // URL Input Mode
  if (mode === "url" && !loading && !formData.jobTitle) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
        <div className="max-w-3xl mx-auto mt-8">
          <button
            onClick={resetApp}
            className="mb-6 text-purple-600 hover:text-purple-700 font-semibold flex items-center"
          >
            ← Back to options
          </button>

          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="flex justify-center mb-6">
              <div className="bg-purple-100 p-4 rounded-2xl">
                <LinkIcon className="w-10 h-10 text-purple-600" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">
              Paste Job Posting URL
            </h2>
            <p className="text-center text-gray-600 mb-8">
              We'll automatically extract and analyze the job details
            </p>

            <div className="space-y-4">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/jobs/senior-developer"
                className="w-full px-6 py-4 border-2 border-gray-300 rounded-xl focus:ring-4 focus:ring-purple-200 focus:border-purple-500 text-lg"
              />
              <button
                onClick={extractFromURL}
                disabled={!urlInput}
                className="w-full bg-[#7C3AED] text-white font-bold py-4 rounded-xl text-lgshadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 hover:bg-[#6D28D9] transition-all duration-300 shadow-lg"
              >
                Extract & Analyze
              </button>
            </div>

            <div className="mt-8 bg-purple-50 rounded-xl p-4">
              <p className="text-sm text-purple-900">
                <strong>Supported platforms:</strong> LinkedIn, Indeed,
                Glassdoor, Monster, and most job boards
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Image Upload Mode
  if (mode === "image" && !loading && !formData.jobTitle) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
        <div className="max-w-3xl mx-auto mt-8">
          <button
            onClick={resetApp}
            className="mb-6 text-purple-600 hover:text-purple-700 font-semibold flex items-center"
          >
            ← Back to options
          </button>

          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="flex justify-center mb-6">
              <div className="bg-purple-100 p-4 rounded-2xl">
                <Camera className="w-10 h-10 text-purple-600" />
              </div>
            </div>
            <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">
              Upload Job Screenshot
            </h2>
            <p className="text-center text-gray-600 mb-8">
              Our OCR technology will extract text from your image
            </p>

            <label className="block">
              <div className="border-4 border-dashed border-gray-300 rounded-2xl p-12 text-center cursor-pointer hover:border-purple-500 hover:bg-purple-50 transition-all duration-300">
                <Upload className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-lg font-semibold text-gray-700 mb-2">
                  Click to upload or drag and drop
                </p>
                <p className="text-sm text-gray-500">
                  PNG, JPG, or JPEG (Max 10MB)
                </p>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            <div className="mt-8 bg-purple-50 rounded-xl p-4">
              <p className="text-sm text-purple-900">
                <strong>Tips:</strong> Ensure text is clear and readable.
                Screenshots from mobile apps work great!
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-2xl p-12 text-center max-w-md">
          <Loader className="w-16 h-16 text-purple-600 animate-spin mx-auto mb-6" />
          <h3 className="text-2xl font-bold text-gray-900 mb-3">
            {mode === "url"
              ? "Extracting data from URL..."
              : mode === "image"
              ? "Processing image with OCR..."
              : "Analyzing for fraud..."}
          </h3>
          {mode === "image" && ocrProgress > 0 && (
            <div className="mb-4">
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${ocrProgress}%` }}
                ></div>
              </div>
              <p className="text-sm text-purple-600 font-semibold">
                {ocrProgress}%
              </p>
              {ocrStage && <p className="text-sm text-gray-600">{ocrStage}</p>}
            </div>
          )}
          <p className="text-gray-600">This may take a few moments</p>
        </div>
      </div>
    );
  }

  // Analysis Result Display
  if (analysisResult) {
    const riskColor =
      analysisResult.riskLevel === "HIGH"
        ? "red"
        : analysisResult.riskLevel === "MEDIUM"
        ? "yellow"
        : "green";

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="text-center mb-8">
              <div className="flex justify-center mb-6">
                {analysisResult.isFraudulent ? (
                  <div className="bg-red-100 p-4 rounded-full">
                    <XCircle className="w-16 h-16 text-red-600" />
                  </div>
                ) : (
                  <div className="bg-green-100 p-4 rounded-full">
                    <CheckCircle className="w-16 h-16 text-green-600" />
                  </div>
                )}
              </div>
              <h2 className="text-4xl font-bold text-gray-900 mb-4">
                Analysis Complete
              </h2>
              <div
                className={`inline-block bg-${riskColor}-100 px-6 py-3 rounded-full`}
              >
                <span className={`text-2xl font-bold text-${riskColor}-700`}>
                  {analysisResult.riskLevel} RISK
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Fraud Probability
                </h3>
                <div className="flex items-end">
                  <span className="text-5xl font-bold text-purple-600">
                    {analysisResult.confidence}%
                  </span>
                </div>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Job Title
                </h3>
                <p className="text-xl font-semibold text-purple-600">
                  {formData.jobTitle}
                </p>
                <p className="text-gray-600">{formData.company}</p>
              </div>
            </div>

            {analysisResult.indicators.length > 0 && (
              <div className="mb-8 bg-red-50 border-2 border-red-200 rounded-xl p-6">
                <h3 className="text-xl font-bold text-red-900 mb-4 flex items-center">
                  <AlertCircle className="w-6 h-6 mr-2" />
                  Red Flags Detected
                </h3>
                <ul className="space-y-2">
                  {analysisResult.indicators.map((indicator, idx) => (
                    <li key={idx} className="flex items-start">
                      <span className="text-red-500 mr-2">•</span>
                      <span className="text-red-900">{indicator}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-gray-50 rounded-xl p-6 mb-8">
              <h3 className="text-xl font-bold text-gray-900 mb-3">
                Recommendation
              </h3>
              <p className="text-gray-700">{analysisResult.recommendation}</p>
            </div>

            <div className="flex gap-4">
              <button
                onClick={resetApp}
                className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-300 transition-colors"
              >
                Analyze Another Job
              </button>
              <button
                onClick={() => setAnalysisResult(null)}
                className="flex-1 w-full bg-[#7C3AED] text-white font-bold  rounded-xl text-lgshadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 hover:bg-[#6D28D9] transition-all duration-300 shadow-lg py-3  hover:from-purple-700"
              >
                View Job Details
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Manual Input Form
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
      <div className="max-w-5xl mx-auto mt-8">
        <button
          onClick={resetApp}
          className="mb-6 text-purple-600 hover:text-purple-700 font-semibold flex items-center"
        >
          ← Back to options
        </button>

        {imagePreview && (
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
            <h3 className="font-semibold text-gray-900 mb-3">
              Extracted from image:
            </h3>
            <img
              src={imagePreview}
              alt="Uploaded job"
              className="max-h-48 rounded-lg"
            />
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">
              Review & Edit Job Details
            </h2>
            <p className="text-gray-600">
              Verify the extracted information before analysis
            </p>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Job Title *
                </label>
                <input
                  type="text"
                  name="jobTitle"
                  value={formData.jobTitle}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="e.g., Senior Software Engineer"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Company Name *
                </label>
                <input
                  type="text"
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="e.g., Tech Corp Inc."
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Location
                </label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="e.g., New York, NY"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Employment Type
                </label>
                <select
                  name="employmentType"
                  value={formData.employmentType}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Select type</option>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Experience Level
                </label>
                <select
                  name="requiredExperience"
                  value={formData.requiredExperience}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Select level</option>
                  <option value="entry">Entry Level</option>
                  <option value="mid">Mid-Senior</option>
                  <option value="senior">Senior</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Salary Range
                </label>
                <input
                  type="text"
                  name="salaryRange"
                  value={formData.salaryRange}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="e.g., $80,000 - $120,000"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Job Description
              </label>
              <textarea
                name="jobDescription"
                value={formData.jobDescription}
                onChange={handleChange}
                rows="4"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                placeholder="Detailed job description..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Company Website
                </label>
                <input
                  type="url"
                  name="companyWebsite"
                  value={formData.companyWebsite}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="https://company.com"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Application Email
                </label>
                <input
                  type="email"
                  name="applicationEmail"
                  value={formData.applicationEmail}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                  placeholder="jobs@company.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Company Logo?
                </label>
                <select
                  name="hasCompanyLogo"
                  value={formData.hasCompanyLogo}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Screening Questions?
                </label>
                <select
                  name="hasQuestions"
                  value={formData.hasQuestions}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Remote Work?
                </label>
                <select
                  name="telecommuting"
                  value={formData.telecommuting}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                >
                  <option value="">Select</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
            </div>

            <button
              onClick={analyzeFraud}
              className="w-full bg-[#7C3AED] text-white font-bold py-4 rounded-xl text-lgshadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 hover:bg-[#6D28D9] transition-all duration-300 shadow-lg"
            >
              Analyze for Fraud
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FraudDetectionApp;
