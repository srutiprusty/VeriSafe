// scrape-server.js
// Simple scraping endpoint that extracts job fields from a job posting URL.
// Run: npm install express axios jsdom @mozilla/readability cheerio cors
// Then: node scrape-server.js

const express = require("express");
const axios = require("axios");
const { JSDOM } = require("jsdom");
const { Readability } = require("@mozilla/readability");
const cheerio = require("cheerio");
const cors = require("cors");
const urlLib = require("url");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(cors()); // allow all origins for dev. tighten for prod.

function extractEmails(text) {
  const re = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi;
  const matches = text.match(re);
  return matches ? Array.from(new Set(matches)) : [];
}

// naive salary detector (USD, INR, ranges, yearly/monthly)
function extractSalaryHints(text) {
  const re =
    /(\£|\$|€)?\s?[\d]{1,3}(?:[,\d]{0,3})?(?:\s?[-to]+\s?(\£|\$|€)?\s?[\d]{1,3}(?:[,\d]{0,3})?)(?:\s?(?:per|\/)\s?(year|annum|month|month|yr|pa|pm))?|(?:₹\s?[\d,]+)/gi;
  const matches = text.match(re);
  return matches ? Array.from(new Set(matches)) : [];
}

// attempt to find company domain/name from URL / og:site_name / meta
function guessCompanyFromDom($, pageUrl) {
  const ogSite = $('meta[property="og:site_name"]').attr("content") || "";
  const titleTag = $("title").text() || "";
  // fallback to hostname
  let hostname = "";
  try {
    const parsed = new URL(pageUrl);
    hostname = parsed.hostname.replace(/^www\./i, "");
  } catch (e) {
    hostname = "";
  }
  return { ogSite, titleTag, hostname };
}

app.post("/api/scrape", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "Missing url field" });

    // fetch the page
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; JobScraper/1.0; +https://yourapp.example/)",
      },
      timeout: 15_000,
    });

    const html = response.data;
    const dom = new JSDOM(html, { url }); // important for Readability relative links
    const reader = new Readability(dom.window.document);
    const article = reader.parse() || { title: "", textContent: "" };

    const $ = cheerio.load(html);

    // main text (Readability) and fallback to meta description
    const mainText = (article.textContent || "").trim();
    const metaDescription = $('meta[name="description"]').attr("content") || "";
    const ogTitle = $('meta[property="og:title"]').attr("content") || "";
    const ogSiteImage = $('meta[property="og:image"]').attr("content") || "";

    // find emails in page
    const emails = extractEmails(html + " " + mainText + " " + metaDescription);

    // salary hints
    const salaryHints = extractSalaryHints(
      html + " " + mainText + " " + metaDescription
    );

    // company hints
    const { ogSite, titleTag, hostname } = guessCompanyFromDom($, url);

    // Try to extract first H1 or company name-like element
    const firstH1 = $("h1").first().text().trim();
    const companyFromMeta =
      $('meta[name="author"]').attr("content") ||
      $('meta[property="og:site_name"]').attr("content") ||
      "";

    // company logo: look for img with domain or og:image
    let logo =
      ogSiteImage ||
      $('link[rel="icon"]').attr("href") ||
      $('link[rel="shortcut icon"]').attr("href") ||
      $("img[src*='logo']").first().attr("src") ||
      "";

    // normalize logo to absolute URL if relative
    if (logo && logo.startsWith("/")) {
      try {
        const parsed = new URL(url);
        logo = parsed.origin + logo;
      } catch {}
    }

    // Extract some candidate fields using selectors common on job pages
    const selectors = [
      "div.job-description",
      "div.job-desc",
      "section.job-description",
      ".description",
      ".job__description",
      "#job-description",
      ".jobposting",
    ];
    let extraText = "";
    for (const sel of selectors) {
      const el = $(sel);
      if (el && el.text().trim().length > extraText.length) {
        extraText = el.text().trim();
      }
    }

    // combine best text
    const bestText = mainText || extraText || metaDescription || "";

    // heuristics for job title: Readability title, og:title, h1
    const jobTitle = article.title || ogTitle || firstH1 || titleTag || "";

    // attempt to find salary within bestText
    const salary = salaryHints.length ? salaryHints[0] : "";

    // attempt to find application email (prefer emails containing careers/jobs/hr)
    let applicationEmail = "";
    if (emails.length) {
      applicationEmail =
        emails.find((e) => /career|jobs|hr|recruit|talent|apply/i.test(e)) ||
        emails[0];
    }

    // find company website (prefer canonical or domain)
    const canonical = $('link[rel="canonical"]').attr("href") || "";
    const companyWebsite = canonical || `https://${hostname}`;

    // build structured response
    const result = {
      jobTitle: jobTitle,
      jobDescription: bestText,
      companyName: companyFromMeta || ogSite || hostname,
      companyDomain: hostname,
      companyWebsite,
      logo,
      applicationEmail,
      emails,
      salaryHints,
      salary,
      rawHtmlSnippet: bestText.slice(0, 500),
      fullText: bestText,
    };

    return res.json({ success: true, scraped: result });
  } catch (err) {
    console.error("Scrape error:", err.message);
    return res
      .status(500)
      .json({ success: false, error: "Failed to scrape URL" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Scrape server running on ${PORT}`));
