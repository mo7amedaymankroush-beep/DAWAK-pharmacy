export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:5173/#pharmacy/1");
  await page
    .getByRole("heading", { name: "فرع دواك التجريبي - الحي السابع" })
    .waitFor();
  const browseButtons = await page
    .getByRole("button", { name: "تصفح المنتجات وأضف للسلة" })
    .count();
  const oldBrowseButtons = await page
    .getByRole("button", { name: "تصفح المنتجات" })
    .count();
  await page.getByRole("button", { name: "تصفح المنتجات وأضف للسلة" }).click();
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") ===
      "ابحث داخل مخزون الصيدلية",
  );
  const focusAndScroll = await page.evaluate(() => ({
    focused: document.activeElement?.getAttribute("aria-label"),
    panelTop: Math.round(
      document
        .querySelector("#pharmacy-inventory-panel")
        .getBoundingClientRect().top,
    ),
    viewport: innerHeight,
  }));
  const available = page.getByRole("button", { name: "إضافة للعربة" }).first();
  const availableState = await available.evaluate((button) => ({
    disabled: button.disabled,
    text: button.innerText,
    color: getComputedStyle(button).backgroundColor,
    bounds: (() => {
      const r = button.getBoundingClientRect();
      return {
        x: Math.round(r.x),
        y: Math.round(r.y),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    })(),
    cardHeight: Math.round(
      button.closest(".pharmacy-inventory-item").getBoundingClientRect().height,
    ),
    overflow: getComputedStyle(button.closest(".pharmacy-inventory-item"))
      .overflow,
  }));
  await available.click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("dawak-cart") || "[]").length > 0,
  );
  const unavailable = page.getByRole("button", { name: "غير متوفر" }).first();
  const unavailableState = await unavailable.evaluate((button) => ({
    disabled: button.disabled,
    color: getComputedStyle(button).backgroundColor,
    text: button.innerText,
  }));
  await page.screenshot({
    path: ".pharmacy-details-cta-fix-mobile.png",
    fullPage: true,
  });
  const storage = await page.evaluate(() => ({
    pharmacy: JSON.parse(
      localStorage.getItem("dawak-selected-pharmacy") || "null",
    ),
    cart: JSON.parse(localStorage.getItem("dawak-cart") || "[]"),
  }));
  return {
    browseButtons,
    oldBrowseButtons,
    focusAndScroll,
    availableState,
    unavailableState,
    storage,
  };
}
