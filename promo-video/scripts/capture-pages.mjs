import puppeteer from "puppeteer-core";
import path from "node:path";
import fs from "node:fs";

const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE_URL = process.env.CAPTURE_URL || "https://hirelensats.vercel.app";
const OUT_DIR = path.resolve(process.cwd(), "public/assets/captures");

fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForPageReady(page) {
  await page.evaluate(async () => {
    await document.fonts?.ready;
  });
  await new Promise((r) => setTimeout(r, 900));
}

async function setTheme(page, theme) {
  await page.evaluate((target) => {
    localStorage.setItem("theme", target);
    const root = document.documentElement;
    if (target === "dark") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
  }, theme);
  await new Promise((r) => setTimeout(r, 500));
}

async function main() {
  console.log(`Capturing 2x Retina screenshots from ${BASE_URL} -> ${OUT_DIR}`);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

    // 1. Landing Page — Light Hero & Full Scroll
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle2", timeout: 45000 });
    await setTheme(page, "light");
    await waitForPageReady(page);

    await page.screenshot({
      path: path.join(OUT_DIR, "landing-hero-light.png"),
      fullPage: false,
    });
    console.log("Saved landing-hero-light.png");

    // Tall capture for PageCam smooth scroll moves
    const scrollHeight = await page.evaluate(() =>
      Math.min(document.documentElement.scrollHeight, 3600)
    );
    await page.screenshot({
      path: path.join(OUT_DIR, "landing-full-light.png"),
      clip: { x: 0, y: 0, width: 1440, height: scrollHeight },
    });
    console.log(`Saved landing-full-light.png (1440x${scrollHeight} @2x)`);

    // Bento features section capture
    const featuresY = await page.evaluate(() => {
      const el =
        document.querySelector("#features") ||
        document.querySelector("section:nth-of-type(2)");
      if (!el) return 820;
      const rect = el.getBoundingClientRect();
      return Math.max(0, Math.round(rect.top + window.scrollY - 64));
    });
    await page.evaluate((y) => window.scrollTo(0, y), featuresY);
    await new Promise((r) => setTimeout(r, 700));
    await page.screenshot({
      path: path.join(OUT_DIR, "landing-bento-light.png"),
      fullPage: false,
    });
    console.log(`Saved landing-bento-light.png (y=${featuresY})`);

    // 2. Landing Page — Dark Hero
    await page.evaluate(() => window.scrollTo(0, 0));
    await setTheme(page, "dark");
    await new Promise((r) => setTimeout(r, 600));
    await page.screenshot({
      path: path.join(OUT_DIR, "landing-hero-dark.png"),
      fullPage: false,
    });
    console.log("Saved landing-hero-dark.png");

    await page.screenshot({
      path: path.join(OUT_DIR, "landing-full-dark.png"),
      clip: { x: 0, y: 0, width: 1440, height: scrollHeight },
    });
    console.log("Saved landing-full-dark.png");

    // 3. Guest Trial Page (/try) — Light & Dark
    await page.goto(`${BASE_URL}/try`, { waitUntil: "networkidle2", timeout: 45000 });
    await setTheme(page, "light");
    await waitForPageReady(page);
    await page.screenshot({
      path: path.join(OUT_DIR, "try-light.png"),
      fullPage: false,
    });
    console.log("Saved try-light.png");

    await setTheme(page, "dark");
    await new Promise((r) => setTimeout(r, 500));
    await page.screenshot({
      path: path.join(OUT_DIR, "try-dark.png"),
      fullPage: false,
    });
    console.log("Saved try-dark.png");

    // 4. Login split screen capture (bonus context cutout)
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle2", timeout: 45000 });
    await setTheme(page, "dark");
    await waitForPageReady(page);
    await page.screenshot({
      path: path.join(OUT_DIR, "login-dark.png"),
      fullPage: false,
    });
    console.log("Saved login-dark.png");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});
