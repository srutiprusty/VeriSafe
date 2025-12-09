// scrape-server.js
// Improved scraper that returns a cleaned jobDescription (filters out related-job blocks / UI noise).
// npm i express axios jsdom @mozilla/readability cheerio cors
const express = require("express");
const axios = require("axios");
const { JSDOM } = require("jsdom");
const { Readability } = require("@mozilla/readability");
const cheerio = require("cheerio");
const cors = require("cors");

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(cors());

/* ---------- Helpers ---------- */

function extractEmails(text) {
  const re = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi;
  const matches = text.match(re);
  return matches ? Array.from(new Set(matches)) : [];
}

function extractSalaryHints(text) {
  const re =
    /(\£|\$|€|₹)?\s?[\d]{1,3}(?:[,\d]{0,3})?(?:\s?[-to]+\s?(\£|\$|€|₹)?\s?[\d]{1,3}(?:[,\d]{0,3})?)(?:\s?(?:per|\/)\s?(year|annum|month|yr|pa|pm))?|(?:₹\s?[\d,]+)/gi;
  const matches = text.match(re);
  return matches ? Array.from(new Set(matches)) : [];
}

function guessCompanyFromDom($, pageUrl) {
  const ogSite = $('meta[property="og:site_name"]').attr("content") || "";
  const titleTag = $("title").text() || "";
  let hostname = "";
  try {
    const parsed = new URL(pageUrl);
    hostname = parsed.hostname.replace(/^www\./i, "");
  } catch (e) {
    hostname = "";
  }
  return { ogSite, titleTag, hostname };
}

/* Remove obvious UI/noise lines and collapse repetitive job cards etc. */
function removeNoiseLines(raw) {
  if (!raw) return "";
  // normalize whitespace
  let t = raw.replace(/\r/g, "\n");
  // remove sequences like "Similar jobs", "People also viewed", "Similar Searches", "See who you know"
  t = t.replace(
    /(Similar jobs|People also viewed|Similar Searches|See who you know|People also viewed|People also viewed:)/gi,
    ""
  );
  // remove referral UI lines
  t = t.replace(/Referrals increase your chances.*?See who you know/gi, "");
  // remove "X open jobs", "Explore More" lines
  t = t.replace(/\b\d{1,3}(?:,\d{3})?\s+open jobs\b/gi, "");
  // remove repeated job card blocks that include "ago" timestamps (e.g., "1 month ago", "2 weeks ago")
  t = t.replace(
    /\b\d+\s+(?:month|months|week|weeks|day|days|hour|hours|minute|minutes)\s+ago\b/gi,
    ""
  );
  // remove 'People also viewed' sections or 'Similar Searches' headings and following short lines
  t = t.replace(/(People also viewed|Similar Searches)[\s\S]{0,200}/gi, "");
  // collapse multiple newlines
  t = t.replace(/\n{3,}/g, "\n\n");
  // trim
  return t.trim();
}

/* Score paragraphs and pick the useful ones */
function pickBestParagraphs(text, maxChars = 3000) {
  if (!text) return "";
  // Split into paragraphs (>=2 newlines) and also fallback to splitting by single newlines when text is continuous
  let paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) {
    paragraphs = text
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);
  }

  const keywords = [
    "responsibilit",
    "requirement",
    "qualification",
    "what you will",
    "what you'll",
    "what we are looking",
    "skills",
    "about the role",
    "about the company",
    "benefit",
    "salary",
    "compensation",
    "apply",
    "how to apply",
    "job description",
    "you will",
    "we are looking",
    "responsibilities",
    "perks",
    "eligibility",
  ];

  // Score paragraphs by length and presence of keywords
  const scored = paragraphs.map((p) => {
    const lenScore = Math.min(p.length, 2000); // larger paragraphs get more weight
    const kwScore = keywords.reduce(
      (acc, kw) => acc + (p.toLowerCase().includes(kw) ? 30 : 0),
      0
    );
    // penalize if paragraph looks like repeated job cards (many short titles separated by newlines)
    const shortLineCount = p
      .split("\n")
      .filter((l) => l.trim().length < 80 && l.trim().length > 0).length;
    const repeatPenalty = shortLineCount > 3 ? 0.5 : 1;
    const finalScore = (lenScore + kwScore) * repeatPenalty;
    return { p, score: finalScore };
  });

  // sort by score desc
  scored.sort((a, b) => b.score - a.score);

  // pick top paragraph(s) and then append any paragraphs containing keywords up to maxChars
  let result = "";
  if (scored.length > 0) {
    result += scored[0].p;
  }

  // gather other keyword-rich paragraphs (excluding the one we already picked)
  for (let i = 1; i < scored.length; i++) {
    const para = scored[i].p;
    const hasKw = keywords.some((kw) => para.toLowerCase().includes(kw));
    if (hasKw) {
      if ((result + "\n\n" + para).length > maxChars) break;
      result += "\n\n" + para;
    }
  }

  // If the best paragraph is still too short (like a single line), try to append the next longest paragraphs until we reach a decent size
  let idx = 1;
  while (result.length < 400 && idx < scored.length) {
    if ((result + "\n\n" + scored[idx].p).length > maxChars) break;
    result += "\n\n" + scored[idx].p;
    idx++;
  }

  // Final cleanup: remove any leftover UI phrases
  result = removeNoiseLines(result);

  // Trim to maxChars
  if (result.length > maxChars) {
    result = result.slice(0, maxChars) + "...";
  }

  return result.trim();
}

/* master cleaning: takes rawText (from Readability or full HTML text) and returns cleaned description */
function cleanJobDescription(rawText, fullHtmlForSelectors = "") {
  if (!rawText) return "";

  // first remove obvious noisy fragments
  let t = removeNoiseLines(rawText);

  // Some pages include job listings inline; if the text contains many repeated job titles,
  // we further reduce noise by removing blocks that look like "Similar jobs" or job cards.
  // Heuristic: if there are many short repeated title-like lines, keep only largest paragraphs.
  const cleaned = pickBestParagraphs(t, 5000); // allow bigger output on server; we trim later
  return cleaned;
}

/* ---------- Main endpoint ---------- */

app.post("/api/scrape", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "Missing url field" });

    // fetch page
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; JobScraper/1.0; +https://example/)",
      },
      timeout: 20000,
    });

    const html = response.data;
    const dom = new JSDOM(html, { url }); // readability needs a full DOM
    const reader = new Readability(dom.window.document);
    const article = reader.parse() || { title: "", textContent: "" };

    const $ = cheerio.load(html);

    // raw text from readability (best-effort extracting main article content)
    const mainText = (article.textContent || "").trim();

    // fallback meta description
    const metaDescription = $('meta[name="description"]').attr("content") || "";

    // try other candidate selectors for explicit job description blocks
    const candidateSelectors = [
      "div.job-description",
      "section.job-description",
      "div[class*='job-desc']",
      "div[class*='description']",
      "div[id*='job']",
      ".job__description",
      ".jd", // some sites
      ".description__text",
      "#job-description",
      ".posting__description",
      ".jobCard",
    ];

    let extraText = "";
    for (const sel of candidateSelectors) {
      const el = $(sel);
      if (el && el.text && el.text().trim().length > extraText.length) {
        extraText = el.text().trim();
      }
    }

    // combine best sources
    const rawCombined = (mainText || extraText || metaDescription || "").trim();

    // clean the combined raw text to remove similar-jobs noise, timestamps etc.
    const cleanedDescription = cleanJobDescription(rawCombined, html);

    // heuristics: title, company, emails, salary
    const firstH1 = $("h1").first().text().trim();
    const ogTitle = $('meta[property="og:title"]').attr("content") || "";
    const jobTitle = article.title || ogTitle || firstH1 || "";

    const emails = extractEmails(html + " " + mainText + " " + metaDescription);
    const salaryHints = extractSalaryHints(
      html + " " + mainText + " " + metaDescription
    );

    const { ogSite, titleTag, hostname } = guessCompanyFromDom($, url);
    const companyFromMeta =
      $('meta[name="author"]').attr("content") ||
      $('meta[property="og:site_name"]').attr("content") ||
      "";

    // find canonical or host
    const canonical = $('link[rel="canonical"]').attr("href") || "";
    const companyWebsite = canonical || `https://${hostname}`;

    // attempt to find application email, prefer job/career/hr-like addresses
    let applicationEmail = "";
    if (emails.length) {
      applicationEmail =
        emails.find((e) =>
          /career|jobs|hr|recruit|talent|apply|hiring/i.test(e)
        ) || emails[0];
    }

    // logo
    let logo =
      $('meta[property="og:image"]').attr("content") ||
      $('link[rel="icon"]').attr("href") ||
      $('link[rel="shortcut icon"]').attr("href") ||
      $("img[src*='logo']").first().attr("src") ||
      "";

    if (logo && logo.startsWith("/")) {
      try {
        const parsed = new URL(url);
        logo = parsed.origin + logo;
      } catch (e) {}
    }

    const salary = salaryHints.length ? salaryHints[0] : "";

    const result = {
      jobTitle: jobTitle || "",
      jobDescription: cleanedDescription || "",
      companyName: companyFromMeta || ogSite || hostname || "",
      companyDomain: hostname || "",
      companyWebsite,
      logo,
      applicationEmail,
      emails,
      salaryHints,
      salary,
      rawHtmlSnippet: (cleanedDescription || "").slice(0, 500),
      fullText: cleanedDescription || "",
      scrapedAt: new Date().toISOString(),
    };

    return res.json({ success: true, scraped: result });
  } catch (err) {
    console.error("Scrape error:", err && err.message ? err.message : err);
    return res
      .status(500)
      .json({ success: false, error: "Failed to scrape URL" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Scrape server running on ${PORT}`));
