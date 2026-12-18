export default async function run(page) {
  await page.goto("http://localhost:5173/#quick-order", {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.classList.add("dark-mode");
  });
  await page.waitForSelector(".quick-order-page");
  await page.waitForTimeout(900);
  const quick = await page.evaluate(() => {
    const selectors = [
      ".quick-order-page",
      ".quick-order-location",
      ".quick-order-back",
      ".quick-order-outline",
      ".quick-order-card",
      ".quick-order-smart",
      ".quick-order-manual select",
    ];
    return Object.fromEntries(
      selectors.map((selector) => {
        const element = document.querySelector(selector);
        if (!element) return [selector, null];
        const style = getComputedStyle(element);
        return [
          selector,
          {
            background: style.backgroundColor,
            color: style.color,
            borderColor: style.borderColor,
          },
        ];
      }),
    );
  });
  await page.screenshot({
    path: ".qa-quick-order-dark-audit.png",
    fullPage: true,
  });
  await page.goto("http://localhost:5173/#pharmacy/1", {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.classList.add("dark-mode");
  });
  await page.waitForSelector(".pharmacy-details-page");
  await page.waitForTimeout(900);
  const pharmacy = await page.evaluate(() => {
    const selectors = [
      ".pharmacy-details-page",
      ".pharmacy-details-hero",
      ".pharmacy-back-button",
      ".pharmacy-fact-badge",
      ".pharmacy-inventory-section",
      ".pharmacy-inventory-item",
      ".pharmacy-inventory-search",
    ];
    return Object.fromEntries(
      selectors.map((selector) => {
        const element = document.querySelector(selector);
        if (!element) return [selector, null];
        const style = getComputedStyle(element);
        return [
          selector,
          {
            background: style.backgroundColor,
            color: style.color,
            borderColor: style.borderColor,
          },
        ];
      }),
    );
  });
  await page.screenshot({
    path: ".qa-pharmacy-dark-audit.png",
    fullPage: true,
  });
  return { quick, pharmacy };
}
