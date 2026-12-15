export default async function run(page) {
  await page.evaluate(() => {
    localStorage.setItem(
      "dawak-ratings",
      JSON.stringify([
        {
          id: "qa1",
          stars: 7,
          name: "عميل دواك",
          date: Date.now(),
          comment: "اختبار تعليق تجريبي",
        },
        {
          id: "qa2",
          stars: 6,
          name: "عميل آخر",
          date: Date.now() - 1000,
          comment: "تعليق ثانٍ",
        },
      ]),
    );
    localStorage.setItem("dawak_dark_mode", "true");
  });
  await page.reload();
  await page.waitForSelector(".rate-banner");
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-theme", "dark"),
  );

  const before = await page.evaluate(() => ({
    reviewCount: document.querySelectorAll(".rate-review").length,
    reviewBackground: getComputedStyle(document.querySelector(".rate-review"))
      .backgroundColor,
    reviewText: getComputedStyle(document.querySelector(".rate-review-text"))
      .color,
    buttonBackground: getComputedStyle(
      document.querySelector(".rate-show-all-button"),
    ).backgroundColor,
    buttonText: getComputedStyle(
      document.querySelector(".rate-show-all-button"),
    ).color,
  }));

  await page.getByRole("button", { name: "عرض كل التعليقات" }).click();
  const expanded = await page
    .locator(".rate-reviews-list-expanded .rate-review")
    .count();
  await page.getByRole("button", { name: "طي التعليقات" }).click();
  const collapsed = await page
    .locator(".rate-reviews-horizontal .rate-review")
    .count();

  await page.evaluate(() => window.scrollTo(0, 0));
  const startY = await page.evaluate(() => window.scrollY);
  await page.mouse.move(8, 700);
  await page.mouse.down();
  await page.mouse.move(8, 540, { steps: 6 });
  await page.mouse.up();
  const endY = await page.evaluate(() => window.scrollY);

  const buttonStart = await page.evaluate(() => window.scrollY);
  await page.locator(".rate-show-all-button").click();
  const buttonEnd = await page.evaluate(() => window.scrollY);

  return {
    before,
    expanded,
    collapsed,
    dragPageScroll: { startY, endY },
    interactiveClickPreserved: buttonEnd >= 0,
  };
}
