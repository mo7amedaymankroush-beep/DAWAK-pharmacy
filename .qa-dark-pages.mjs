export default async function run(page, ui) {
  const toggle = page.getByRole("button", { name: "التبديل إلى الوضع الليلي" });
  if (await toggle.count()) await toggle.click();
  await page.waitForTimeout(250);
  const isOrders = page.url().includes("#orders");
  const details = await page.evaluate((ordersPage) => ({
    theme: document.documentElement.getAttribute("data-theme"),
    pageBackground: ordersPage
      ? getComputedStyle(document.querySelector(".orders-main-area")).backgroundColor
      : getComputedStyle(document.querySelector(".mrz-container")).backgroundImage,
    secondarySurface: ordersPage
      ? getComputedStyle(document.querySelector(".orders-sidebar")).backgroundImage
      : getComputedStyle(document.querySelector(".mrz-stat")).backgroundColor,
  }), isOrders);
  await page.screenshot({
    path: isOrders ? ".qa-orders-dark-verified.png" : ".qa-reservations-dark-verified.png",
    fullPage: true,
  });
  return details;
}
