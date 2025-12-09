import JobFraudDetection from "./pages/Fraud";
import Home from "./pages/Home";
import CheckJob from "./pages/CheckJob";
import Layout from "./components/Layout";
import Input from "./pages/Input";
import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import FraudDetectionApp from "./pages/FraudDetection";
import ImageFraudDetectionApp from "./pages/ImageFraudDetection";
const App = () => {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/checkjob" element={<CheckJob />} />
            <Route path="/fraud" element={<JobFraudDetection />} />
            <Route path="/input" element={<Input />} />
            <Route path="/detection" element={<FraudDetectionApp />} />
            <Route
              path="/imagedetection"
              element={<ImageFraudDetectionApp />}
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
};

export default App;
