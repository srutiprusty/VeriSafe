import React, { useState } from "react";
import { Menu, X, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Shield } from "lucide-react";
import { useEffect } from "react";
const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  return (
    <nav
      className={`fixed w-full z-50 transition-all duration-300 ${
        isScrolled ? "bg-white/90 backdrop-blur-md shadow-lg" : "bg-transparent"
      }`}
    >
      <div className="mx-auto px-4 sm:px-6 ">
        <div className="flex items-center justify-between h-16">
          <div
            className="flex items-center space-x-2"
            onClick={() => navigate("/")}
          >
            <img
              src="/logo.png"
              alt="Logo"
              className="h-16 w-16 cursor-pointer object-cover"
            />
            <span className="text-4xl font-bold bg-gray-900 bg-clip-text text-transparent">
              Veri
              <span className="bg-[#7C3AED] bg-clip-text text-transparent">
                Safe
              </span>
            </span>
          </div>

          <div className="hidden md:block">
            <div className="flex items-center space-x-8">
              <a
                href="#features"
                className="text-slate-700 hover:text-[#7C3AED] transition-colors font-medium"
              >
                Features
              </a>
              <a
                href="#how-to-use"
                className="text-slate-700 hover:text-[#7C3AED] transition-colors font-medium"
              >
                How It Works
              </a>
              <a
                href="#faq"
                className="text-slate-700 hover:text-[#7C3AED] transition-colors font-medium"
              >
                Faq
              </a>
              <button
                className="bg-[#7C3AED] hover:bg-[#6D28D9] hover:transition-all text-white px-6 py-2 rounded-lg font-semibold "
                onClick={() => nagigate("/signup")}
              >
                Get Started
              </button>
            </div>
          </div>

          <button
            className="md:hidden"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white border-t shadow-lg">
          <div className="px-2 pt-2 pb-3 space-y-1">
            <a
              href="#features"
              className="block px-3 py-2 text-slate-700 hover:text-[#7C3AED]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="block px-3 py-2 text-slate-700 hover:text-[#7C3AED]"
            >
              How It Works
            </a>
            <a
              href="#about"
              className="block px-3 py-2 text-slate-700 hover:text-[#7C3AED]"
            >
              About
            </a>
            <button
              className="w-full text-left bg-[#7C3AED] text-white px-3 py-2 rounded-lg font-semibold"
              onClick={() => navigate("/signup")}
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
