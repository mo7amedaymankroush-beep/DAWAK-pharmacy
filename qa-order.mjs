export default async function run(page, ui) {
  const result = { step: "start" };
  try {
    await page.goto("http://localhost:5199/#products");
    await page.waitForTimeout(1200);
    await page.locator(".product-card-open").first().click();
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: "pd-top.png" });
    result.layout = await page.evaluate(() => {
      const grid = document.querySelector(".pd-top-grid");
      if (!grid) return null;
      const cs = getComputedStyle(grid);
      return {
        cols: cs.gridTemplateColumns.split(" ").length,
        template: cs.gridTemplateColumns,
      };
    });
    result.specChips = await page.locator(".pd-spec-chip").count();
    result.altRows = await page.locator(".pd-alt-quick-row").count();
    result.qty = await page.locator(".pd-qty-row").count();
    return result;
  } catch (err) {
    return { ...result, error: String((err && err.message) || err) };
  }
}
