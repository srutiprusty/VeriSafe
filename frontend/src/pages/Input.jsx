import React, { useState, useEffect, useRef } from "react";
import {
  Shield,
  AlertTriangle,
  Search,
  CheckCircle,
  Upload,
  Link as LinkIcon,
  FileText,
  Camera,
  Loader,
  X,
  AlertCircle,
  DollarSign,
  Building,
  MapPin,
} from "lucide-react";

const Input = () => {
  const [openFaq, setOpenFaq] = useState(null);
  const [floatY, setFloatY] = useState(0);
  const [darkMode, setDarkMode] = useState(false);

  // Analysis states
  const [activeTab, setActiveTab] = useState("url"); // url, image, manual
  const [jobUrl, setJobUrl] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Manual input states
  const [manualData, setManualData] = useState({
    title: "",
    company: "",
    location: "",
    salary: "",
    description: "",
    requirements: "",
    benefits: "",
  });

  const fileInputRef = useRef(null);

  // Floating animation
  useEffect(() => {
    let frame = 0;
    const animate = () => {
      frame += 0.02;
      setFloatY(Math.sin(frame) * 5);
      requestAnimationFrame(animate);
    };
    const animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, []);

  // Simulated OCR extraction from image
  const extractFromImage = async (file) => {
    setIsAnalyzing(true);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);

    // Simulate OCR processing
    await new Promise((resolve) => setTimeout(resolve, 2500));

    const mockExtracted = {
      title: "Senior Software Engineer",
      company: "Tech Innovations Inc.",
      location: "Remote (USA)",
      salary: "$150,000 - $200,000 per year",
      description:
        "We are seeking an experienced Senior Software Engineer to join our growing team. You'll work on cutting-edge projects using React, Node.js, and cloud technologies.",
      requirements:
        "5+ years experience, BS in Computer Science, Strong problem-solving skills",
      benefits: "Health insurance, 401k matching, Flexible hours, Remote work",
    };

    setExtractedData(mockExtracted);
    setIsAnalyzing(false);
  };

  // Simulated URL scraping
  const scrapeJobUrl = async (url) => {
    setIsAnalyzing(true);

    // Simulate web scraping
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const mockExtracted = {
      title: "Marketing Manager",
      company: "Global Marketing Solutions",
      location: "New York, NY",
      salary: "$80,000 - $100,000",
      description:
        "Lead our marketing team in developing and executing strategic campaigns. Must have experience in digital marketing and team management.",
      requirements:
        "7+ years marketing experience, Leadership skills, Analytics expertise",
      benefits:
        "Health & dental insurance, PTO, Professional development budget",
    };

    setExtractedData(mockExtracted);
    setIsAnalyzing(false);
  };

  // ML-based fraud detection
  /*  const analyzeFraud = async (data) => {
    setIsAnalyzing(true);

    // Simulate ML analysis
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Fraud detection logic simulation
    const indicators = [];
    let riskScore = 0;

    // Check for suspicious patterns
    if (
      data.salary &&
      (data.salary.includes("$10,000+") || data.salary.includes("unlimited"))
    ) {
      indicators.push({
        type: "high",
        text: "Unrealistic salary promises detected",
      });
      riskScore += 25;
    }

    if (data.description && data.description.length < 100) {
      indicators.push({
        type: "medium",
        text: "Vague or minimal job description",
      });
      riskScore += 15;
    }

    if (
      data.requirements &&
      data.requirements.toLowerCase().includes("no experience")
    ) {
      indicators.push({
        type: "low",
        text: "No experience required for high-paying role",
      });
      riskScore += 10;
    }

    if (
      data.description &&
      (data.description.includes("pay upfront") ||
        data.description.includes("investment required"))
    ) {
      indicators.push({
        type: "critical",
        text: "Payment or investment requirement detected",
      });
      riskScore += 40;
    }

    if (!data.company || data.company.length < 3) {
      indicators.push({
        type: "high",
        text: "Company information missing or suspicious",
      });
      riskScore += 20;
    }

    // Add some positive indicators
    if (indicators.length === 0) {
      indicators.push({ type: "safe", text: "Company information verified" });
      indicators.push({
        type: "safe",
        text: "Salary range is realistic for the role",
      });
      indicators.push({
        type: "safe",
        text: "Detailed job description provided",
      });
      riskScore = 15;
    }

    const result = {
      riskScore: Math.min(riskScore, 100),
      riskLevel:
        riskScore > 60
          ? "High Risk"
          : riskScore > 35
          ? "Medium Risk"
          : "Low Risk",
      indicators,
      jobData: data,
      timestamp: new Date().toLocaleString(),
    };

    setAnalysisResult(result);
    setIsAnalyzing(false);
  }; */

  const analyzeFraud = async (data) => {
    try {
      setIsAnalyzing(true);

      const res = await fetch("http://localhost:5000/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          job_title: data.title,
          job_description: data.description,
          company_name: data.company,
          salary: data.salary,
          location: data.location,
        }),
      });

      const result = await res.json();

      // Map backend response → your UI format
      setAnalysisResult({
        riskScore: Math.round(result.job_fraud_probability * 100),
        riskLevel:
          result.job_fraud_probability > 0.6
            ? "High Risk"
            : result.job_fraud_probability > 0.35
              ? "Medium Risk"
              : "Low Risk",
        indicators: [{ type: "info", text: result.final_recommendation }],
        jobData: data,
        timestamp: new Date().toLocaleString(),
      });
    } catch (err) {
      console.error(err);
      alert("Backend error");
    } finally {
      setIsAnalyzing(false);
    }
  };
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      extractFromImage(file);
    }
  };

  const handleUrlSubmit = () => {
    if (jobUrl.trim()) {
      scrapeJobUrl(jobUrl);
    }
  };

  const handleManualSubmit = () => {
    analyzeFraud(manualData);
  };

  const handleAnalyzeExtracted = () => {
    if (extractedData) {
      analyzeFraud(extractedData);
    }
  };

  const resetAnalysis = () => {
    setAnalysisResult(null);
    setExtractedData(null);
    setSelectedImage(null);
    setImagePreview(null);
    setJobUrl("");
    setManualData({
      title: "",
      company: "",
      location: "",
      salary: "",
      description: "",
      requirements: "",
      benefits: "",
    });
  };

  const toggleFaq = (index) => setOpenFaq(openFaq === index ? null : index);
  const toggleTheme = () => setDarkMode(!darkMode);

  const faqs = [
    {
      q: "How does the fraud detection work?",
      a: "Our AI system analyzes thousands of data points including job descriptions, salary ranges, company information, contact details, and historical fraud patterns. It compares postings against known scam characteristics and provides a risk score with specific red flags identified.",
    },
    {
      q: "What are common signs of job scams?",
      a: "Warning signs include: requests for upfront payment, promises of unrealistic salaries, vague job descriptions, pressure to act quickly, unprofessional communication, requests for personal banking information, and interviews conducted solely through messaging apps.",
    },
    {
      q: "Is the service free to use?",
      a: "Yes! Our basic fraud detection service is completely free. We believe everyone deserves protection from job scams. Premium features include detailed company background checks, real-time monitoring of multiple job boards, and priority support.",
    },
    {
      q: "Can I report a suspicious job posting?",
      a: "Absolutely! We encourage users to report suspicious listings. Your reports help improve our AI model and protect other job seekers. Each report is reviewed by our team and added to our fraud database if verified.",
    },
  ];

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="bg-white dark:bg-gray-900 min-h-screen transition-colors duration-300">
        <section className="py-8 bg-white dark:bg-gray-900 transition-colors duration-300">
          <div className="container mx-auto px-6 max-w-6xl">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl shadow-xl p-8 border border-gray-200 dark:border-gray-700 transition-colors duration-300">
              {/* Tab Navigation */}
              <div className="flex flex-wrap gap-2 mb-8 border-b border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => setActiveTab("url")}
                  className={`flex items-center gap-2 px-6 py-3 font-semibold transition-all ${
                    activeTab === "url"
                      ? "text-red-600 dark:text-red-500 border-b-2 border-red-600 dark:border-red-500"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  <LinkIcon className="h-5 w-5" />
                  Paste URL
                </button>
                <button
                  onClick={() => setActiveTab("image")}
                  className={`flex items-center gap-2 px-6 py-3 font-semibold transition-all ${
                    activeTab === "image"
                      ? "text-red-600 dark:text-red-500 border-b-2 border-red-600 dark:border-red-500"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  <Camera className="h-5 w-5" />
                  Upload Image
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={`flex items-center gap-2 px-6 py-3 font-semibold transition-all ${
                    activeTab === "manual"
                      ? "text-red-600 dark:text-red-500 border-b-2 border-red-600 dark:border-red-500"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                  }`}
                >
                  <FileText className="h-5 w-5" />
                  Manual Entry
                </button>
              </div>

              {/* URL Input Tab */}
              {activeTab === "url" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Job Posting URL
                    </label>
                    <div className="flex gap-3">
                      <input
                        type="url"
                        value={jobUrl}
                        onChange={(e) => setJobUrl(e.target.value)}
                        placeholder="https://example.com/job-posting"
                        className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white transition-colors"
                      />
                      <button
                        onClick={handleUrlSubmit}
                        disabled={!jobUrl.trim() || isAnalyzing}
                        className="px-6 py-3 bg-red-600 dark:bg-red-500 text-white font-semibold rounded-lg hover:bg-red-700 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                      >
                        {isAnalyzing ? (
                          <Loader className="h-5 w-5 animate-spin" />
                        ) : (
                          <Search className="h-5 w-5" />
                        )}
                        Analyze
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Image Upload Tab */}
              {activeTab === "image" && (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-12 text-center cursor-pointer hover:border-red-500 dark:hover:border-red-500 transition-all bg-white dark:bg-gray-700"
                  >
                    {imagePreview ? (
                      <div className="relative">
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="max-h-64 mx-auto rounded-lg"
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setImagePreview(null);
                            setSelectedImage(null);
                            setExtractedData(null);
                          }}
                          className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-full hover:bg-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Upload className="h-12 w-12 mx-auto text-gray-400 dark:text-gray-500 mb-4" />
                        <p className="text-gray-600 dark:text-gray-300 font-medium mb-2">
                          Click to upload job posting screenshot
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          PNG, JPG up to 10MB
                        </p>
                      </>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
              )}

              {/* Manual Entry Tab */}
              {activeTab === "manual" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Job Title *
                      </label>
                      <input
                        type="text"
                        value={manualData.title}
                        onChange={(e) =>
                          setManualData({
                            ...manualData,
                            title: e.target.value,
                          })
                        }
                        placeholder="e.g., Senior Software Engineer"
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Company Name *
                      </label>
                      <input
                        type="text"
                        value={manualData.company}
                        onChange={(e) =>
                          setManualData({
                            ...manualData,
                            company: e.target.value,
                          })
                        }
                        placeholder="e.g., Tech Corp Inc."
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Location
                      </label>
                      <input
                        type="text"
                        value={manualData.location}
                        onChange={(e) =>
                          setManualData({
                            ...manualData,
                            location: e.target.value,
                          })
                        }
                        placeholder="e.g., Remote, New York, NY"
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Salary Range
                      </label>
                      <input
                        type="text"
                        value={manualData.salary}
                        onChange={(e) =>
                          setManualData({
                            ...manualData,
                            salary: e.target.value,
                          })
                        }
                        placeholder="e.g., $80,000 - $120,000"
                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Job Description *
                    </label>
                    <textarea
                      value={manualData.description}
                      onChange={(e) =>
                        setManualData({
                          ...manualData,
                          description: e.target.value,
                        })
                      }
                      placeholder="Detailed job description..."
                      rows={4}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Requirements
                    </label>
                    <textarea
                      value={manualData.requirements}
                      onChange={(e) =>
                        setManualData({
                          ...manualData,
                          requirements: e.target.value,
                        })
                      }
                      placeholder="Skills and qualifications required..."
                      rows={3}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Benefits
                    </label>
                    <textarea
                      value={manualData.benefits}
                      onChange={(e) =>
                        setManualData({
                          ...manualData,
                          benefits: e.target.value,
                        })
                      }
                      placeholder="Benefits offered..."
                      rows={2}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  <button
                    onClick={handleManualSubmit}
                    disabled={
                      !manualData.title ||
                      !manualData.company ||
                      !manualData.description ||
                      isAnalyzing
                    }
                    className="w-full px-6 py-3 bg-red-600 dark:bg-red-500 text-white font-semibold rounded-lg hover:bg-red-700 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    {isAnalyzing ? (
                      <Loader className="h-5 w-5 animate-spin" />
                    ) : (
                      <Shield className="h-5 w-5" />
                    )}
                    Analyze for Fraud
                  </button>
                </div>
              )}

              {/* Extracted Data Display */}
              {extractedData && !analysisResult && (
                <div className="mt-8 p-6 bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      Extracted Job Details
                    </h3>
                    <button
                      onClick={handleAnalyzeExtracted}
                      disabled={isAnalyzing}
                      className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 transition-all flex items-center gap-2"
                    >
                      {isAnalyzing ? (
                        <Loader className="h-4 w-4 animate-spin" />
                      ) : (
                        <Shield className="h-4 w-4" />
                      )}
                      Analyze
                    </button>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex gap-3">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 min-w-[100px]">
                        Title:
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">
                        {extractedData.title}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 min-w-[100px]">
                        Company:
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">
                        {extractedData.company}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 min-w-[100px]">
                        Location:
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">
                        {extractedData.location}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 min-w-[100px]">
                        Salary:
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">
                        {extractedData.salary}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span className="font-semibold text-gray-700 dark:text-gray-300 min-w-[100px]">
                        Description:
                      </span>
                      <span className="text-gray-600 dark:text-gray-400">
                        {extractedData.description}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Analysis Results */}
              {analysisResult && (
                <div className="mt-8 space-y-6">
                  {/* Risk Score Card */}
                  <div
                    className={`p-6 rounded-lg border-2 ${
                      analysisResult.riskScore > 60
                        ? "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-800"
                        : analysisResult.riskScore > 35
                          ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-800"
                          : "bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-800"
                    } transition-colors`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-2xl font-bold text-gray-900 dark:text-white">
                        Risk Assessment
                      </h3>
                      <div className="text-right">
                        <div className="text-4xl font-bold text-red-600 dark:text-red-500">
                          {analysisResult.riskScore}/100
                        </div>
                        <div
                          className={`text-sm font-semibold ${
                            analysisResult.riskScore > 60
                              ? "text-red-600 dark:text-red-500"
                              : analysisResult.riskScore > 35
                                ? "text-yellow-600 dark:text-yellow-500"
                                : "text-green-600 dark:text-green-500"
                          }`}
                        >
                          {analysisResult.riskLevel}
                        </div>
                      </div>
                    </div>

                    {/* Risk Indicators */}
                    <div className="space-y-2">
                      {analysisResult.indicators.map((indicator, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          {indicator.type === "critical" && (
                            <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                          )}
                          {indicator.type === "high" && (
                            <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                          )}
                          {indicator.type === "medium" && (
                            <AlertCircle className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                          )}
                          {indicator.type === "low" && (
                            <AlertCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                          )}
                          {indicator.type === "safe" && (
                            <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                          )}
                          <span className="text-gray-700 dark:text-gray-300">
                            {indicator.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Job Details Card */}
                  <div className="p-6 bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600 transition-colors">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                      Analyzed Job Details
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-start gap-3">
                        <FileText className="h-5 w-5 text-gray-400 mt-1" />
                        <div>
                          <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                            Title
                          </div>
                          <div className="text-gray-900 dark:text-white">
                            {analysisResult.jobData.title}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <Building className="h-5 w-5 text-gray-400 mt-1" />
                        <div>
                          <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                            Company
                          </div>
                          <div className="text-gray-900 dark:text-white">
                            {analysisResult.jobData.company}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <MapPin className="h-5 w-5 text-gray-400 mt-1" />
                        <div>
                          <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                            Location
                          </div>
                          <div className="text-gray-900 dark:text-white">
                            {analysisResult.jobData.location || "Not specified"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <DollarSign className="h-5 w-5 text-gray-400 mt-1" />
                        <div>
                          <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                            Salary
                          </div>
                          <div className="text-gray-900 dark:text-white">
                            {analysisResult.jobData.salary || "Not specified"}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4">
                      <div className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">
                        Description
                      </div>
                      <p className="text-gray-700 dark:text-gray-300 text-sm">
                        {analysisResult.jobData.description}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button
                      onClick={resetAnalysis}
                      className="flex-1 px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-all"
                    >
                      Analyze Another Job
                    </button>
                    <button className="flex-1 px-6 py-3 bg-red-600 dark:bg-red-500 text-white font-semibold rounded-lg hover:bg-red-700 dark:hover:bg-red-600 transition-all">
                      Report This Posting
                    </button>
                  </div>

                  <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    Analysis completed at {analysisResult.timestamp}
                  </div>
                </div>
              )}

              {/* Loading State */}
              {isAnalyzing && !analysisResult && (
                <div className="mt-8 p-12 text-center">
                  <Loader className="h-12 w-12 animate-spin text-red-600 dark:text-red-500 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    {activeTab === "image"
                      ? "Extracting text from image..."
                      : activeTab === "url"
                        ? "Scraping job details..."
                        : "Analyzing for fraud patterns..."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Input;
