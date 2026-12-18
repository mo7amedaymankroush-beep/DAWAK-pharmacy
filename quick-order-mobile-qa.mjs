export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:5173");
  await page
    .getByRole("button", { name: "اطلب من أقرب صيدلية" })
    .first()
    .waitFor();
  const home = await page.evaluate(() => ({
    viewport: innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    heroRow: (() => {
      const r = document.querySelector(".hero-quick-order-row");
      return r
        ? {
            width: Math.round(r.getBoundingClientRect().width),
            button: Math.round(
              r.querySelector("button").getBoundingClientRect().width,
            ),
            textVisible:
              getComputedStyle(r.querySelector("p")).display !== "none",
          }
        : null;
    })(),
    navButton: (() => {
      const b = document.querySelector(".nav-quick-order");
      return b
        ? {
            width: Math.round(b.getBoundingClientRect().width),
            visible: getComputedStyle(b).display !== "none",
          }
        : null;
    })(),
  }));
  await page
    .getByRole("button", { name: "اطلب من أقرب صيدلية" })
    .first()
    .click();
  await page.getByRole("heading", { name: "اختر أقرب صيدلية لك" }).waitFor();
  await page.screenshot({ path: ".quick-order-mobile-qa.png", fullPage: true });
  const quick = await page.evaluate(() => ({
    viewport: innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    gridColumns: getComputedStyle(document.querySelector(".quick-order-grid"))
      .gridTemplateColumns,
    cards: document.querySelectorAll(".quick-order-card").length,
  }));
  return { home, quick };
}
