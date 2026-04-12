import { createWorker } from "tesseract.js";
import Tesseract from "tesseract.js";
async function preprocessImage(file, maxWidth = 1600) {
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

        const imgData = ctx.getImageData(0, 0, cw, ch);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i],
            g = d[i + 1],
            b = d[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          d[i] = d[i + 1] = d[i + 2] = lum > 230 ? 255 : lum;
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

function parseJobFieldsFromText(text) {
  const t = (text || "").replace(/\r/g, "\n");
  const lines = t
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = t.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/i);
  const application_email = emailMatch ? emailMatch[0] : "";

  const companyHint = lines.find(
    (l) =>
      /\b(Ltd|Pvt|Private|Inc|LLC|LLP|Corporation|Corp|Technologies|Solutions|Systems|Enterprises|Company|Co\.)\b/i
  );
  const company_name = companyHint || lines[0] || "";

  const titleHint = lines.find(
    (l) =>
      /\b(Developer|Engineer|Manager|Designer|Scientist|Analyst|Lead|Full Stack|Backend|Frontend|SDE|SDET)\b/i
  );
  const job_title = titleHint || lines[0] || "";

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

const extractFromImage = async (file) => {
  if (!file) return;
  setLoading(true);

  try {
    const preview = await preprocessImage(file, 1400);
    setImagePreview(preview);

    const worker = createWorker({
      logger: (m) => {
        if (m.status === "recognizing text" && m.progress) {
          setOcrProgress(Math.round(m.progress * 100));
        } else if (m.status) {
          setOcrStage(m.status);
        }
      },
    });

    await worker.load();
    await worker.loadLanguage("eng");
    await worker.initialize("eng");

    const { data } = await worker.recognize(preview);

    await worker.terminate();

    const ocrText = data?.text || "";

    const parsed = parseJobFieldsFromText(ocrText);

    setFormData((prev) => ({
      ...prev,
      job_title: prev.job_title || parsed.job_title,
      job_description: prev.job_description || parsed.job_description,
      company_name: prev.company_name || parsed.company_name,
      application_email: prev.application_email || parsed.application_email,
      ocr_raw: parsed.raw_text,
    }));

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
