import React, { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { Search, Shield, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
const Home = () => {
  const [openFaq, setOpenFaq] = useState(null);
  const [floatY, setFloatY] = useState(0);
  const navigate = useNavigate();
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
      icon: <Search className="h-10 w-10 mb-4 " />,
      title: "AI-Powered Analysis",
      description:
        "Our advanced AI scans job postings in real-time, analyzing patterns, keywords, and red flags to identify potential scams before you apply.",
    },
    {
      icon: <Shield className="h-10 w-10 mb-4" />,
      title: "Verified Employers",
      description:
        "Access our database of verified employers and companies. We cross-reference job listings with legitimate business registrations and reviews.",
    },
    {
      icon: <AlertTriangle className="h-10 w-10 mb-4" />,
      title: "Instant Risk Alerts",
      description:
        "Get immediate warnings about suspicious postings with detailed explanations of potential fraud indicators and safety recommendations.",
    },
  ];
  const steps = [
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
    <div className="min-h-screen">
      {/* Hero Section */}
      <section
        id="home"
        className="mx-auto px-4 sm:px-8  pb-12 sm:pt-32 sm:pb-16  md:pb-24 overflow-hidden bg-gradient-to-b from-purple-50 to-white"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center max-w-7xl mx-auto">
          <div className="text-center md:text-left order-2 md:order-1">
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-4">
              Protect Yourself From{" "}
              <span className="text-[#7C3AED]">Job Scams</span>
              <br />
              Find Safe Opportunities.
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-gray-600 max-w-xl mx-auto md:mx-0 mb-6 sm:mb-8">
              Our AI-powered platform analyzes job postings to detect fraud,
              verify employers, and keep you safe from scammers. Search with
              confidence and land legitimate opportunities.
            </p>
            <button
              className="inline-block bg-[#7C3AED] text-white font-bold py-3 px-6 sm:px-8 rounded-lg text-base sm:text-lg shadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 hover:bg-[#6D28D9] 
            transform hover:-translate-y-1 transition-all duration-300"
              onClick={() => navigate("/detection")}
            >
              Check a Job Posting
            </button>
          </div>

          <div className="relative w-full max-w-full mx-auto top-10 order-1 md:order-2">
            <div
              className="relative w-full hover:scale-101 hover:transform hover:transition-transform hover:duration-50 cursor-grab"
              style={{
                transform: `translateY(${floatY}px)`,
              }}
            >
              <img
                src="/fraud.png"
                alt="Job Scam Protection"
                className="w-full h-auto rounded-2xl "
              />
            </div>
          </div>
        </div>
      </section>
      {/* Features Section */}
      <section id="features" className="py-16 md:py-24 bg-gray-50">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
              Our <span className="text-[#7C3AED]">Features</span>
            </h2>
            <p className="text-xl text-gray-600 mt-4 max-w-2xl mx-auto">
              Advanced Comprehensive fraud detection technology powered by
              machine learning to keep you safe from employment scams.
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

      {/* How To Use Section */}
      <section id="how-to-use" className="py-16 md:py-24 bg-white">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
              Get Started in 3 Easy Steps
            </h2>
            <p className="text-xl text-gray-600 mt-4 max-w-2xl mx-auto">
              From setup to success in just a few minutes.
            </p>
          </div>

          <div className="relative">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-16 relative">
              {steps.map((step, index) => (
                <div key={index} className="relative">
                  <div className="text-center">
                    <div className="flex items-center justify-center w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full mx-auto mb-6 text-white text-2xl font-bold shadow-lg">
                      {step.num}
                    </div>
                    <h3 className="text-2xl font-bold text-slate-900 mb-4">
                      {step.title}
                    </h3>
                    <p className="text-slate-600 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>

                  {index < step.length - 1 && (
                    <div className="hidden md:block absolute top-10 left-full w-full h-0.5  transform -translate-x-10 translate-y-0.5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-16 md:py-24 bg-gray-50">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
              Frequently Asked Questions
            </h2>
            <p className="text-xl text-gray-600 mt-4 max-w-2xl mx-auto">
              Have questions? We've got answers.
            </p>
          </div>

          <div className="max-w-3xl mx-auto space-y-4">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm"
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full flex justify-between items-center p-5 text-left font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-gray-500 transition-transform duration-300 ${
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
    </div>
  );
};

export default Home;
