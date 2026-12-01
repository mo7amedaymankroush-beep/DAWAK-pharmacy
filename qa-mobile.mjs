export default async function run(page) {
  const results = {};

  // موبايل: لا شارة مكرّرة
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForSelector(".navbar");
  await page.evaluate(() => {
    Array.from(document.querySelectorAll(".product-add-button"))[0]?.click();
  });
  await page.waitForTimeout(400);
  results.mobile = await page.evaluate(() => {
    const btn = document.querySelector(".navbar .cart-button");
    const badge = btn?.querySelector(".cart-badge");
    const after = getComputedStyle(btn, "::after");
    return {
      badgeText: badge?.textContent,
      badgeColor: badge ? getComputedStyle(badge).color : null,
      afterContent: after.content,
      afterBg: after.backgroundColor,
    };
  });
  const mbox = await page.locator(".navbar .cart-button").boundingBox();
  await page.screenshot({
    path: ".qa-mobile-cart.png",
    clip: {
      x: mbox.x - 20,
      y: mbox.y - 20,
      width: mbox.width + 40,
      height: mbox.height + 40,
    },
    scale: "device",
  });

  return results;
}
