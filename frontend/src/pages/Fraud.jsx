import React, { useState, useEffect } from "react";
import {
  ChevronDown,
  Shield,
  AlertTriangle,
  Search,
  CheckCircle,
} from "lucide-react";

// Icon Components
const LogoIcon = () => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M16 3.5C9.09644 3.5 3.5 9.09644 3.5 16C3.5 22.9036 9.09644 28.5 16 28.5C22.9036 28.5 28.5 22.9036 28.5 16C28.5 14.993 28.3588 14.0149 28.093 13.093"
      stroke="#DC2626"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 9L16 16L21 21"
      stroke="white"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const JobFraudDetection = () => {
  const [openFaq, setOpenFaq] = useState(null);
  const [floatY, setFloatY] = useState(0);

  // Floating animation for hero visual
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

  const features = [
    {
      icon: <Search className="h-10 w-10 mb-4 text-red-600" />,
      title: "AI-Powered Analysis",
      description:
        "Our advanced AI scans job postings in real-time, analyzing patterns, keywords, and red flags to identify potential scams before you apply.",
    },
    {
      icon: <Shield className="h-10 w-10 mb-4 text-red-600" />,
      title: "Verified Employers",
      description:
        "Access our database of verified employers and companies. We cross-reference job listings with legitimate business registrations and reviews.",
    },
    {
      icon: <AlertTriangle className="h-10 w-10 mb-4 text-red-600" />,
      title: "Instant Risk Alerts",
      description:
        "Get immediate warnings about suspicious postings with detailed explanations of potential fraud indicators and safety recommendations.",
    },
  ];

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

  const toggleFaq = (index) => setOpenFaq(openFaq === index ? null : index);

  return (
    <div className="bg-white min-h-screen">
      {/* Hero Section */}
      <section
        id="home"
        className="mx-auto px-6 pt-32 pb-16 md:pt-48 md:pb-24 overflow-hidden bg-gradient-to-b from-red-50 to-white"
      >
        <div className="grid md:grid-cols-2 gap-12 items-center max-w-7xl mx-auto">
          <div className="text-center md:text-left">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-4">
              Protect Yourself From
              <br />
              <span className="text-red-600">Job Scams</span>
              <br />
              Find Safe Opportunities.
            </h1>
            <p className="text-lg md:text-xl text-gray-600 max-w-xl mx-auto md:mx-0 mb-8">
              Our AI-powered platform analyzes job postings to detect fraud,
              verify employers, and keep you safe from scammers. Search with
              confidence and land legitimate opportunities.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start">
              <button className="inline-block bg-red-600 text-white font-bold py-3 px-8 rounded-lg text-lg shadow-lg shadow-red-500/30 hover:shadow-xl hover:shadow-red-500/40 hover:bg-red-700 transform hover:-translate-y-1 transition-all duration-300">
                Check a Job Posting
              </button>
              <button className="inline-block bg-white text-red-600 border-2 border-red-600 font-bold py-3 px-8 rounded-lg text-lg hover:bg-red-50 transform hover:-translate-y-1 transition-all duration-300">
                Learn More
              </button>
            </div>
          </div>

          <div className="relative w-full max-w-md mx-auto h-80 md:h-96">
            <div
              className="relative w-full h-full"
              style={{ transform: `translateY(${floatY}px)` }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-red-200/60 to-transparent rounded-2xl transform -rotate-3"></div>
              <div className="absolute inset-0 bg-white border border-gray-200 rounded-2xl p-6 flex flex-col shadow-2xl transform rotate-1 transition-transform duration-500 hover:rotate-0">
                <div className="flex-shrink-0 flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-red-600" />
                    <span className="text-sm font-semibold text-gray-700">
                      Fraud Scanner
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    Real-time Analysis
                  </div>
                </div>
                <div className="flex-grow bg-gradient-to-br from-gray-50 to-red-50/30 rounded-lg p-4 overflow-hidden">
                  <div className="space-y-3">
                    {/* Analyzing animation */}
                    <div className="bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                        <span className="text-xs font-medium text-gray-600">
                          Analyzing posting...
                        </span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-yellow-500 rounded-full animate-pulse"
                          style={{ width: "60%" }}
                        ></div>
                      </div>
                    </div>

                    {/* Risk indicators */}
                    <div className="space-y-2">
                      <div className="flex items-start gap-2 text-xs">
                        <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-600">
                          Suspicious salary range detected
                        </span>
                      </div>
                      <div className="flex items-start gap-2 text-xs">
                        <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-600">Company verified</span>
                      </div>
                      <div className="flex items-start gap-2 text-xs">
                        <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-600">
                          Contact info flagged
                        </span>
                      </div>
                    </div>

                    {/* Risk score */}
                    <div className="bg-white rounded-lg p-3 border-2 border-red-200">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold text-gray-700">
                          Risk Score
                        </span>
                        <span className="text-lg font-bold text-red-600">
                          68/100
                        </span>
                      </div>
                      <span className="text-xs text-red-600 font-medium">
                        ⚠️ High Risk - Proceed with Caution
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 bg-white border-y border-gray-200">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl md:text-4xl font-bold text-red-600 mb-2">
                500K+
              </div>
              <div className="text-sm md:text-base text-gray-600">
                Scams Detected
              </div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-red-600 mb-2">
                2M+
              </div>
              <div className="text-sm md:text-base text-gray-600">
                Users Protected
              </div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-red-600 mb-2">
                98%
              </div>
              <div className="text-sm md:text-base text-gray-600">
                Accuracy Rate
              </div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-red-600 mb-2">
                24/7
              </div>
              <div className="text-sm md:text-base text-gray-600">
                Protection
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 md:py-24 bg-gray-50">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
              How We <span className="text-red-600">Protect You</span>
            </h2>
            <p className="text-lg text-gray-600 mt-4 max-w-2xl mx-auto">
              Advanced AI technology combined with human expertise to keep you
              safe from employment scams.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-white p-8 rounded-2xl border border-gray-200 text-center transform hover:-translate-y-2 transition-transform duration-300 shadow-lg hover:shadow-xl"
              >
                <div className="flex justify-center">{feature.icon}</div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Warning Signs Section */}
      <section className="py-16 md:py-24 bg-white">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
              Common Job Scam Red Flags
            </h2>
            <p className="text-lg text-gray-600 mt-4 max-w-2xl mx-auto">
              Learn to spot these warning signs before it's too late.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[
              {
                title: "Upfront Payment Requests",
                desc: "Legitimate employers never ask for money for training, equipment, or background checks.",
              },
              {
                title: "Too Good to Be True Salary",
                desc: "Unrealistic pay for minimal work or experience is a classic scam indicator.",
              },
              {
                title: "Vague Job Description",
                desc: "Scammers avoid specifics about duties, qualifications, or company details.",
              },
              {
                title: "Pressure to Act Fast",
                desc: "Creating urgency to prevent you from researching or thinking critically.",
              },
              {
                title: "Personal Info Requests",
                desc: "Asking for SSN, bank details, or copies of ID before a formal offer.",
              },
              {
                title: "Unprofessional Communication",
                desc: "Poor grammar, generic emails, or communication only through messaging apps.",
              },
            ].map((warning, index) => (
              <div
                key={index}
                className="flex gap-4 p-4 bg-red-50 rounded-lg border border-red-200"
              >
                <AlertTriangle className="h-6 w-6 text-red-600 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">
                    {warning.title}
                  </h3>
                  <p className="text-sm text-gray-600">{warning.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How To Use Section */}
      <section id="how-to-use" className="py-16 md:py-24 bg-gray-50">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
              Get Protected in 3 Simple Steps
            </h2>
            <p className="text-lg text-gray-600 mt-4 max-w-2xl mx-auto">
              Start verifying job postings in seconds.
            </p>
          </div>

          <div className="relative">
            <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-gray-200"></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-16 relative">
              {[
                {
                  num: 1,
                  title: "Submit Job Details",
                  desc: "Copy and paste the job posting URL or description into our analyzer.",
                },
                {
                  num: 2,
                  title: "AI Analysis",
                  desc: "Our system scans for fraud patterns, verifies company info, and checks red flags.",
                },
                {
                  num: 3,
                  title: "Get Your Report",
                  desc: "Receive a detailed risk assessment with safety recommendations and next steps.",
                },
              ].map((step) => (
                <div key={step.num} className="text-center z-10">
                  <div className="flex justify-center items-center mx-auto mb-4 w-16 h-16 bg-red-600 text-white text-2xl font-bold rounded-full border-4 border-white shadow-lg">
                    {step.num}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">
                    {step.title}
                  </h3>
                  <p className="text-gray-600">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 md:py-24 bg-white">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
              Frequently Asked Questions
            </h2>
            <p className="text-lg text-gray-600 mt-4 max-w-2xl mx-auto">
              Everything you need to know about staying safe while job hunting.
            </p>
          </div>

          <div className="max-w-3xl mx-auto space-y-4">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden shadow-sm"
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full flex justify-between items-center p-5 text-left font-semibold text-gray-900 hover:bg-gray-100 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-gray-500 transition-transform duration-300 flex-shrink-0 ml-4 ${
                      openFaq === index ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ${
                    openFaq === index
                      ? "max-h-96 opacity-100"
                      : "max-h-0 opacity-0"
                  }`}
                >
                  <div className="p-5 pt-0 text-gray-600">{faq.a}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 md:py-20 bg-gradient-to-br from-red-600 to-red-700">
        <div className="container mx-auto px-6 max-w-4xl text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Don't Be a Victim of Job Fraud
          </h2>
          <p className="text-lg md:text-xl text-red-100 mb-8 max-w-2xl mx-auto">
            Join millions of job seekers who trust our platform to verify
            opportunities and stay safe online.
          </p>
          <button className="inline-block bg-white text-red-600 font-bold py-4 px-10 rounded-lg text-lg shadow-xl hover:shadow-2xl hover:bg-gray-50 transform hover:-translate-y-1 transition-all duration-300">
            Start Checking Jobs Now - It's Free
          </button>
        </div>
      </section>
    </div>
  );
};

export default JobFraudDetection;
