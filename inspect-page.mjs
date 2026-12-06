import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });

  const info = await page.evaluate(() => {
    const navbar = document.querySelector(".navbar");
    const footer = document.querySelector(".dawak-footer");
    const rateBanner = document.querySelector(".rate-banner");
    const pharmacyCta = document.querySelector(".pharmacy-cta");
    const pharmacyCtaContent = document.querySelector(".pharmacy-cta-content");

    const getBox = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        className: el.className,
        x: Math.round(r.x),
        width: Math.round(r.width),
        right: Math.round(r.right),
        maxWidth: style.maxWidth,
        marginLeft: style.marginLeft,
        marginRight: style.marginRight,
        paddingLeft: style.paddingLeft,
        paddingRight: style.paddingRight,
      };
    };

    // Find all sections or card groups in main
    const sections = Array.from(
      document.querySelectorAll("main > *, .app-shell > *"),
    ).map((el) => {
      const r = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        tag: el.tagName,
        className: el.className,
        x: Math.round(r.x),
        width: Math.round(r.width),
        maxWidth: style.maxWidth,
        textPreview: (el.innerText || "").slice(0, 50).replace(/\n/g, " "),
      };
    });

    return {
      navbar: getBox(navbar),
      footer: getBox(footer),
      rateBanner: getBox(rateBanner),
      pharmacyCta: getBox(pharmacyCta),
      pharmacyCtaContent: getBox(pharmacyCtaContent),
      sections,
    };
  });

  console.log(JSON.stringify(info, null, 2));
  await browser.close();
}

main().catch(console.error);
