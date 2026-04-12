// FraudDetectionApp.js
import React, { useState, useRef, useCallback, useEffect } from "react";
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

/* --- preprocessImage & parseJobFieldsFromText are unchanged except small tweaks --- */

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

/**
 * Parse minimal fields from OCR text:
 * - job_title
 * - company_name
 * - application email (to put in email_body/email_subject if found)
 * - job_description (longest paragraph)
 * - location and salary hints via regex heuristics
 */
function parseJobFieldsFromText(text) {
  const t = (text || "").replace(/\r/g, "\n");
  const lines = t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = t.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/i);
  const applicationEmail = emailMatch ? emailMatch[0] : "";

  // company guess: look for lines containing keywords or uppercase company-like names
  const companyHint = lines.find((l) =>
    /\b(Ltd|Pvt|Private|Inc|LLC|LLP|Corp|Corporation|Technologies|Solutions|Systems|Company|Co\.)\b/i.test(
      l,
    ),
  );
  const company = companyHint || lines[0] || "";

  // title guess: first line with role-like words
  const titleHint = lines.find((l) =>
    /\b(Developer|Engineer|Manager|Designer|Scientist|Analyst|Lead|Full Stack|Backend|Frontend|SDE|Software|Data|DevOps|Product)\b/i.test(
      l,
    ),
  );
  const jobTitle = titleHint || lines[0] || "";

  // longest paragraph as description
  const paragraphs = t
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const jobDescription =
    paragraphs.sort((a, b) => b.length - a.length)[0]?.substring(0, 1000) || "";

  // location hint
  const locationMatch = t.match(
    /\b([A-Z][a-z]+(?:,\s?[A-Z]{2,3})|Remote|Work From Home|Anywhere)\b/i,
  );
  const location = locationMatch ? locationMatch[0] : "";

  // salary hint
  const salaryMatch = t.match(
    /(\$\s?\d{2,3}[,\d{3}]*(?:\s?-\s?\$\s?\d{2,3}[,\d{3}]*)?)/,
  );
  const salary = salaryMatch ? salaryMatch[0] : "";

  // email subject/body guess: if there's a sentence like "Dear Candidate" or "Interview"
  const emailSubjectMatch = t.match(/(Interview|Invitation|Application)/i);
  const emailSubject = emailSubjectMatch
    ? `${emailSubjectMatch[0]} Notification`
    : "";

  const emailBodyHint = t.includes("Dear") ? t.slice(0, 500) : "";

  return {
    job_title: jobTitle,
    company_name: company,
    application_email: applicationEmail,
    job_description: jobDescription,
    location,
    salary_raw: salary,
    email_subject: emailSubject,
    email_body: emailBodyHint,
    rawText: t,
  };
}

const FraudDetectionApp = () => {
  const [mode, setMode] = useState("select"); // 'select', 'url', 'image', 'manual'
  const [loading, setLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [urlInput, setUrlInput] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const workerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  // Minimal form that matches the API input you showed
  const [formData, setFormData] = useState({
    job_title: "",
    job_description: "",
    company_name: "",
    company_domain: "",
    salary_raw: "",
    location: "",
    email_subject: "",
    email_body: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // extractFromURL: try to map scraped fields to the minimal API fields
  const extractFromURL = async () => {
    if (!urlInput) return;
    setLoading(true);
    try {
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

      setFormData((prev) => ({
        ...prev,
        job_title: s.jobTitle || prev.job_title || "",
        job_description:
          (s.jobDescription || "").replace(/\s{2,}/g, " ").trim() ||
          prev.job_description,
        company_name: s.companyName || s.company || prev.company_name || "",
        company_domain:
          s.companyWebsite || s.companyDomain || prev.company_domain || "",
        salary_raw:
          prev.salary_raw ||
          s.salary ||
          (s.salaryHints && s.salaryHints[0]) ||
          "",
        location: s.location || prev.location || "",
        // If scraped includes contact email / email subject/body we map them
        email_subject: prev.email_subject || s.emailSubject || "",
        email_body: prev.email_body || s.emailBody || "",
        scrapedRaw: s,
      }));

      setMode("manual");
    } catch (error) {
      console.error("URL extraction failed:", error);
      alert(
        "Failed to extract content from URL. Try another URL or use manual input.",
      );
    } finally {
      setLoading(false);
    }
  };

  // OCR extraction (image)
  const extractFromImage = useCallback(async (file) => {
    if (!file) return;
    setLoading(true);
    try {
      const processedImage = await preprocessImage(file);
      setImagePreview(processedImage.toDataURL("image/png", 0.95));

      if (!workerRef.current) {
        workerRef.current = await createWorker();
        await workerRef.current.loadLanguage("eng");
        await workerRef.current.initialize("eng");
      }

      const { data } = await workerRef.current.recognize(
        processedImage.toDataURL("image/png", 0.95),
      );

      const parsed = parseJobFieldsFromText(data.text || "");

      setFormData((prev) => ({
        ...prev,
        job_title: parsed.job_title || prev.job_title,
        company_name: parsed.company_name || prev.company_name,
        job_description: parsed.job_description || prev.job_description,
        salary_raw: parsed.salary_raw || prev.salary_raw,
        location: parsed.location || prev.location,
        email_subject: parsed.email_subject || prev.email_subject,
        email_body:
          parsed.application_email || parsed.email_body || prev.email_body,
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

  /* const mapPredictResponse = (result) => {
    const fraudProb = Number(result.job_fraud_probability ?? 0);
    const emailFraudProb = Number(result.email_fraud_probability ?? 0);

    return {
      ...result,
      isFraudulent: fraudProb >= 0.5,
      riskLevel: fraudProb > 0.6 ? "HIGH" : fraudProb > 0.35 ? "MEDIUM" : "LOW",
      confidence: Math.round((1 - fraudProb) * 100),
      recommendation: result.final_recommendation || "SAFE_TO_APPLY",
      indicators: [
        `Job fraud probability: ${Math.round(fraudProb * 100)}%`,
        `Company auth score: ${Number(result.company_auth_score ?? 0)}%`,
        `Email fraud probability: ${Math.round(emailFraudProb * 100)}%`,
        `Final recommendation: ${result.final_recommendation}`,
      ],
    };
  }; */
  const mapPredictResponse = (result) => {
    const fraudProb = Number(result.job_fraud_probability ?? 0);
    const emailFraudProb = Number(result.email_fraud_probability ?? 0);

    return {
      ...result,
      isFraudulent: fraudProb >= 0.5,
      riskLevel: fraudProb > 0.6 ? "HIGH" : fraudProb > 0.35 ? "MEDIUM" : "LOW",
      fraudPercent: Math.round(fraudProb * 100),
      recommendation: result.final_recommendation || "SAFE_TO_APPLY",
    };
  };
  // Submit to your /predict endpoint using snake_case keys as in the screenshot
  const submitToPredict = async () => {
    setLoading(true);
    try {
      const payload = {
        job_title: formData.job_title,
        job_description: formData.job_description,
        company_name: formData.company_name,
        company_domain: formData.company_domain,
        salary_raw: formData.salary_raw,
        location: formData.location,
        email_subject: formData.email_subject,
        email_body: formData.email_body,
      };

      const resp = await fetch("http://localhost:5000/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const err = await resp.text();
        throw new Error(err || "Predict API failed");
      }

      const result = await resp.json();
      setAnalysisResult(mapPredictResponse(result));
    } catch (err) {
      console.error("Predict error:", err);
      alert("Failed to analyze. Check console for details.");
    } finally {
      setLoading(false);
    }
  };

  const analyzeFraud = async () => {
    await submitToPredict();
  };

  const resetApp = () => {
    setMode("select");
    setFormData({
      job_title: "",
      job_description: "",
      company_name: "",
      company_domain: "",
      salary_raw: "",
      location: "",
      email_subject: "",
      email_body: "",
    });
    setAnalysisResult(null);
    setUrlInput("");
    setImagePreview(null);
  };

  /* -------------------- RENDER -------------------- */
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
        </div>
      </div>
    );
  }

  if (mode === "url" && !loading) {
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
                className="w-full bg-[#7C3AED] text-white font-bold py-4 rounded-xl text-lg shadow-lg hover:bg-[#6D28D9] transition-all duration-300"
              >
                Extract & Edit
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "image" && !loading) {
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
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-2xl p-12 text-center max-w-md">
          <Loader className="w-16 h-16 text-purple-600 animate-spin mx-auto mb-6" />
          <h3 className="text-2xl font-bold text-gray-900 mb-3">
            Processing...
          </h3>
          <p className="text-gray-600">This may take a few moments</p>
        </div>
      </div>
    );
  }

  // show result returned from /predict (if any)
  /* if (analysisResult) {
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
                className={`inline-block bg-${
                  analysisResult.riskLevel === "HIGH"
                    ? "red"
                    : analysisResult.riskLevel === "MEDIUM"
                      ? "yellow"
                      : "green"
                }-100 px-6 py-3 rounded-full`}
              >
                <span
                  className={`text-2xl font-bold text-${
                    analysisResult.riskLevel === "HIGH"
                      ? "red"
                      : analysisResult.riskLevel === "MEDIUM"
                        ? "yellow"
                        : "green"
                  }-700`}
                >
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
                  {formData.job_title}
                </p>
                <p className="text-gray-600">
                  {formData.company_name} • {formData.location}
                </p>
              </div>
            </div>

            {analysisResult.indicators &&
              analysisResult.indicators.length > 0 && (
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
                className="flex-1 bg-[#7C3AED] text-white font-bold py-3 rounded-xl"
              >
                View Job Details
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  } */
  if (analysisResult) {
    const r = analysisResult;
    const riskColor =
      r.riskLevel === "HIGH"
        ? "red"
        : r.riskLevel === "MEDIUM"
          ? "yellow"
          : "green";

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                {r.isFraudulent ? (
                  <div className="bg-red-100 p-4 rounded-full">
                    <XCircle className="w-16 h-16 text-red-600" />
                  </div>
                ) : (
                  <div className="bg-green-100 p-4 rounded-full">
                    <CheckCircle className="w-16 h-16 text-green-600" />
                  </div>
                )}
              </div>
              <h2 className="text-4xl font-bold text-gray-900 mb-3">
                Analysis Complete
              </h2>
              <span
                className={`inline-block bg-${riskColor}-100 text-${riskColor}-700 text-2xl font-bold px-6 py-2 rounded-full`}
              >
                {r.riskLevel} RISK
              </span>
            </div>

            {/* Score Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <div className="text-sm text-gray-500 mb-1">
                  Fraud Probability
                </div>
                <div className="text-3xl font-bold text-purple-600">
                  {r.fraudPercent}%
                </div>
              </div>
              <div className="bg-blue-50 rounded-xl p-4 text-center">
                <div className="text-sm text-gray-500 mb-1">Job Auth Score</div>
                <div className="text-3xl font-bold text-blue-600">
                  {r.job_auth_score}%
                </div>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <div className="text-sm text-gray-500 mb-1">Company Score</div>
                <div className="text-3xl font-bold text-green-600">
                  {r.company_auth_score}%
                </div>
              </div>
              <div className="bg-orange-50 rounded-xl p-4 text-center">
                <div className="text-sm text-gray-500 mb-1">
                  Email Auth Score
                </div>
                <div className="text-3xl font-bold text-orange-500">
                  {r.email_auth_score}%
                </div>
              </div>
            </div>

            {/* Detail Rows */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              {/* Job Info */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-bold text-gray-700 mb-3">Job Assessment</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Label</span>
                    <span className="font-semibold text-gray-800">
                      {r.job_label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Bucket</span>
                    <span className="font-semibold text-gray-800">
                      {r.job_bucket}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Fraud probability</span>
                    <span className="font-semibold text-gray-800">
                      {(r.job_fraud_probability * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Company Info */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-bold text-gray-700 mb-3">
                  Company Assessment
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Label</span>
                    <span className="font-semibold text-gray-800">
                      {r.company_label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Bucket</span>
                    <span className="font-semibold text-gray-800">
                      {r.company_bucket}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Auth score</span>
                    <span className="font-semibold text-gray-800">
                      {r.company_auth_score}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Email Info */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-bold text-gray-700 mb-3">
                  Email Assessment
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Interpretation</span>
                    <span
                      className={`font-semibold ${r.email_interpretation === "Legit" ? "text-green-600" : "text-red-600"}`}
                    >
                      {r.email_interpretation}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Fraud probability</span>
                    <span className="font-semibold text-gray-800">
                      {(r.email_fraud_probability * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Auth score</span>
                    <span className="font-semibold text-gray-800">
                      {r.email_auth_score}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Overall */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-bold text-gray-700 mb-3">
                  Overall Verdict
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Multimodal label</span>
                    <span className="font-semibold text-gray-800">
                      {r.overall_multimodal_label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Overall probability</span>
                    <span className="font-semibold text-gray-800">
                      {(r.overall_multimodal_probability * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Recommendation</span>
                    <span
                      className={`font-bold ${r.final_recommendation === "SAFE_TO_APPLY" ? "text-green-600" : "text-red-600"}`}
                    >
                      {r.final_recommendation}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Job Details */}
            <div className="bg-purple-50 rounded-xl p-5 mb-8">
              <h3 className="font-bold text-gray-700 mb-3">
                Submitted Job Details
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-500">Title: </span>
                  <span className="font-semibold">
                    {formData.job_title || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Company: </span>
                  <span className="font-semibold">
                    {formData.company_name || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Location: </span>
                  <span className="font-semibold">
                    {formData.location || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Salary: </span>
                  <span className="font-semibold">
                    {formData.salary_raw || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <button
                onClick={resetApp}
                className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-300 transition-colors"
              >
                Analyze Another Job
              </button>
              <button
                onClick={() => setAnalysisResult(null)}
                className="flex-1 bg-[#7C3AED] text-white font-bold py-3 rounded-xl hover:bg-[#6D28D9] transition-colors"
              >
                Edit & Re-analyze
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  // Manual edit form (minimal fields)
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100 py-12 px-4">
      <div className="max-w-4xl mx-auto mt-8">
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
              Verify the extracted information before sending to the predictor
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Job Title *
              </label>
              <input
                type="text"
                name="job_title"
                value={formData.job_title}
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="e.g., Senior Software Engineer"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Company Name *
              </label>
              <input
                type="text"
                name="company_name"
                value={formData.company_name}
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="e.g., TechCorp Solutions"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Company Domain
                </label>
                <input
                  type="url"
                  name="company_domain"
                  value={formData.company_domain}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                  placeholder="techcorp.com"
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
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                  placeholder="San Francisco, CA or Remote"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Salary (raw)
              </label>
              <input
                type="text"
                name="salary_raw"
                value={formData.salary_raw}
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="e.g., $140,000 - $180,000 per year"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Job Description
              </label>
              <textarea
                name="job_description"
                value={formData.job_description}
                onChange={handleChange}
                rows="6"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="Full job description..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email Subject (if available)
              </label>
              <input
                type="text"
                name="email_subject"
                value={formData.email_subject}
                onChange={handleChange}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="Interview Invitation: Senior ML Engineer Position"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email Body (if available)
              </label>
              <textarea
                name="email_body"
                value={formData.email_body}
                onChange={handleChange}
                rows="4"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                placeholder="Dear Candidate, Thank you for applying..."
              />
            </div>

            <div className="flex gap-4">
              <button
                onClick={resetApp}
                className="flex-1 bg-gray-200 text-gray-700 py-4 rounded-xl font-semibold hover:bg-gray-300"
              >
                Reset
              </button>
              <button
                onClick={analyzeFraud}
                className="flex-1 bg-[#7C3AED] text-white font-bold py-4 rounded-xl"
              >
                Send to Predictor
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FraudDetectionApp;
