/* -------------------------Procedure---------------------------- */
/* Add these imports at the top of your file */
import { createWorker } from "tesseract.js";
import Tesseract from "tesseract.js";
/* --- Helper: preprocess image via canvas to improve OCR --- */
async function preprocessImage(file, maxWidth = 1600) {
  // returns dataURL of processed image
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.onload = () => {
        // scale down if too large
        const scale = Math.min(1, maxWidth / img.width);
        const cw = Math.round(img.width * scale);
        const ch = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");

        // draw and apply simple preprocessing: white background, grayscale
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);

        // optional: convert to grayscale to help OCR
        const imgData = ctx.getImageData(0, 0, cw, ch);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i],
            g = d[i + 1],
            b = d[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          d[i] = d[i + 1] = d[i + 2] = lum > 230 ? 255 : lum; // threshold bright backgrounds
        }
        ctx.putImageData(imgData, 0, 0);

        resolve(canvas.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* --- Helper: lightweight parsing heuristics --- */
function parseJobFieldsFromText(text) {
  // normalize
  const t = (text || "").replace(/\r/g, "\n");
  const lines = t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // email regex
  const emailMatch = t.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/i);
  const application_email = emailMatch ? emailMatch[0] : "";

  // company heuristics: lines that contain Ltd / Pvt / Inc / LLC / Co / Solutions / Technologies
  const companyHint = lines.find(
    (l) =>
      /\b(Ltd|Pvt|Private|Inc|LLC|LLP|Corporation|Corp|Technologies|Solutions|Systems|Enterprises|Company|Co\.)\b/i
  );
  const company_name = companyHint || lines[0] || "";

  // job title heuristics: lines that are short and contain dev/engineer/manager/designer/data/scientist
  const titleHint = lines.find(
    (l) =>
      /\b(Developer|Engineer|Manager|Designer|Scientist|Analyst|Lead|Full Stack|Backend|Frontend|SDE|SDET)\b/i
  );
  const job_title = titleHint || lines[0] || "";

  // job description: pick the largest continuous paragraph (or full text)
  const paragraphs = t
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const job_description =
    paragraphs.sort((a, b) => b.length - a.length)[0] || t;

  return {
    job_title,
    company_name,
    application_email,
    job_description,
    raw_text: t,
  };
}

/* --- Main extractFromImage implementation using Tesseract --- */
/* inside your component, replace extractFromImage(file) with this version */
const extractFromImage = async (file) => {
  if (!file) return;
  setLoading(true);

  try {
    // preview
    const preview = await preprocessImage(file, 1400);
    setImagePreview(preview);

    // create worker
    const worker = createWorker({
      logger: (m) => {
        // m.progress is between 0-1, type indicates stage
        if (m.status === "recognizing text" && m.progress) {
          // show as percent
          setOcrProgress(Math.round(m.progress * 100));
        } else if (m.status) {
          // you may also show stages: "loading tesseract core", "initializing", etc.
          setOcrStage(m.status);
        }
      },
    });

    await worker.load();
    await worker.loadLanguage("eng");
    await worker.initialize("eng");

    // if you want speed/quality tradeoffs: setParameters
    // await worker.setParameters({ tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@.-,()/$% " });

    // Recognize the preprocessed data URL
    const { data } = await worker.recognize(preview);

    await worker.terminate();

    const ocrText = data?.text || "";

    // parse heuristics
    const parsed = parseJobFieldsFromText(ocrText);

    // now populate formData: use setFormData in your component
    setFormData((prev) => ({
      ...prev,
      // map to your CSV-style keys
      job_title: prev.job_title || parsed.job_title,
      job_description: prev.job_description || parsed.job_description,
      company_name: prev.company_name || parsed.company_name,
      application_email: prev.application_email || parsed.application_email,
      // optionally keep raw OCR text for debugging
      ocr_raw: parsed.raw_text,
    }));

    // switch UI to manual edit mode
    setMode("manual");
  } catch (err) {
    console.error("OCR failed:", err);
    alert(
      "Failed to extract text from image. Try a clearer image or use the URL/manual input."
    );
  } finally {
    setLoading(false);
    setOcrProgress(0);
    setOcrStage("");
  }
};
