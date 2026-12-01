export default async function run(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForSelector(".navbar");

  await page.evaluate(() => {
    Array.from(document.querySelectorAll(".product-add-button"))[0]?.click();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    Array.from(document.querySelectorAll(".product-add-button"))[0]?.click();
  });
  await page.waitForTimeout(400);

  const box = await page.locator(".nav-actions").boundingBox();
  await page.screenshot({
    path: ".qa-actions-light.png",
    clip: {
      x: box.x - 20,
      y: box.y - 20,
      width: box.width + 40,
      height: box.height + 40,
    },
    scale: "device",
  });

  const sbox = await page.locator(".nav-search").boundingBox();
  await page.screenshot({
    path: ".qa-search-light.png",
    clip: {
      x: sbox.x - 10,
      y: sbox.y - 10,
      width: sbox.width + 20,
      height: sbox.height + 20,
    },
    scale: "device",
  });

  await page.evaluate(() =>
    document.querySelector(".nav-theme-toggle").click(),
  );
  await page.waitForTimeout(1400);

  const box2 = await page.locator(".nav-actions").boundingBox();
  await page.screenshot({
    path: ".qa-actions-dark.png",
    clip: {
      x: box2.x - 20,
      y: box2.y - 20,
      width: box2.width + 40,
      height: box2.height + 40,
    },
    scale: "device",
  });

  return {
    cartCount: await page.evaluate(
      () => document.querySelector(".cart-button .cart-badge")?.textContent,
    ),
  };
}
