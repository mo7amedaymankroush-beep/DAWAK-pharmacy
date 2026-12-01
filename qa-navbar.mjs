export default async function run(page, ui) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForSelector(".navbar", { timeout: 15000 });

  const results = {};

  // 1) «طلباتي» بدون أيقونة
  results.ordersLinkSvgCount = await page.evaluate(() => {
    const link = document.querySelector(".navbar a[href='#orders']");
    return {
      svgs: link ? link.querySelectorAll("svg").length : -1,
      text: link ? link.innerText.trim() : "",
    };
  });

  // 2) زر البحث الجديد
  results.searchBtn = await page.evaluate(() => {
    const b = document.querySelector(".navbar .nav-search-submit");
    if (!b) return null;
    const cs = getComputedStyle(b);
    return {
      text: b.innerText.trim(),
      bg: cs.backgroundImage,
      color: cs.color,
      shadow: cs.boxShadow,
    };
  });

  // 3) أضف منتجًا للسلة ثم اختبر الشارة
  await page.evaluate(() => {
    const btn = Array.from(
      document.querySelectorAll(".product-add-button"),
    ).find((n) => n.offsetParent !== null);
    btn?.click();
  });
  await page.waitForTimeout(500);
  results.badgeAfterAdd = await page.evaluate(() => {
    const b = document.querySelector(".navbar .cart-button .cart-badge");
    if (!b) return null;
    const cs = getComputedStyle(b);
    return {
      text: b.textContent.trim(),
      bg: cs.backgroundColor,
      color: cs.color,
      pos: cs.position,
    };
  });

  // 4) الانتقال لتبويب المنتجات ثم الضغط على زر البحث في النافبار
  await page.evaluate(() => {
    document.querySelector(".nav-links a[href='#products']").click();
  });
  await page.waitForTimeout(600);
  results.hashBeforeSearch = await page.evaluate(() => location.hash);
  await page.evaluate(() => {
    document.querySelector(".nav-search-submit").click();
  });
  await page.waitForTimeout(1200);
  results.homeHash = await page.evaluate(() => location.hash);
  results.focusAfterNavSearch = await page.evaluate(() => {
    const input = document.querySelector(".hero .dw-input-row input");
    return {
      focused: document.activeElement === input,
      placeholder: input?.placeholder,
    };
  });
  await page.screenshot({
    path: ".qa-navbar-light.png",
    clip: { x: 0, y: 0, width: 1440, height: 130 },
  });

  // 5) الوضع الليلي
  await page.evaluate(() =>
    document.querySelector(".nav-theme-toggle").click(),
  );
  await page.waitForTimeout(1200);
  results.dark = await page.evaluate(() => {
    const b = document.querySelector(".navbar .nav-search-submit");
    const badge = document.querySelector(".navbar .cart-button .cart-badge");
    return {
      theme: document.documentElement.getAttribute("data-theme"),
      searchBg: b ? getComputedStyle(b).backgroundImage : null,
      searchColor: b ? getComputedStyle(b).color : null,
      badgeBg: badge ? getComputedStyle(badge).backgroundColor : null,
    };
  });
  await page.screenshot({
    path: ".qa-navbar-dark.png",
    clip: { x: 0, y: 0, width: 1440, height: 130 },
  });

  return results;
}
