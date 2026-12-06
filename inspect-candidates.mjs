import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });

  const threeCardCandidates = await page.evaluate(() => {
    const results = [];
    // Check all elements in DOM
    const all = document.querySelectorAll("*");
    for (const el of all) {
      const children = Array.from(el.children);
      // If it has 3 children, or if it has a grid/flex of 3 items
      if (children.length === 3) {
        const text = el.innerText?.slice(0, 80).replace(/\n/g, " ");
        const r = el.getBoundingClientRect();
        if (r.width > 200 && r.height > 50) {
          results.push({
            tag: el.tagName,
            className: el.className,
            parentClass: el.parentElement?.className,
            width: Math.round(r.width),
            height: Math.round(r.height),
            x: Math.round(r.x),
            maxWidth: window.getComputedStyle(el).maxWidth,
            childClasses: children.map((c) => c.className),
            childTags: children.map((c) => c.tagName),
            text,
          });
        }
      }
    }
    return results;
  });

  console.log(
    "Found candidates:",
    JSON.stringify(threeCardCandidates, null, 2),
  );
  await browser.close();
}

main().catch(console.error);
