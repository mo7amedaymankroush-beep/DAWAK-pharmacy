export default async function run(page, ui) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
  await page.waitForTimeout(1800);

  const gap = await page.evaluate(() => {
    const row = document.querySelector(".hero .dw-input-row");
    const line = document.querySelector(".hero-compliance");
    const rr = row.getBoundingClientRect();
    const lr = line.getBoundingClientRect();
    return {
      inputRowBottom: Math.round(rr.bottom),
      lineTop: Math.round(lr.top),
      gapPx: Math.round(lr.top - rr.bottom),
      text: line.textContent.trim(),
      centered: Math.abs(lr.left + lr.width / 2 - window.innerWidth / 2) < 12,
    };
  });

  const hero = await page.$(".hero-copy");
  await hero.screenshot({ path: "d-hero-light.png" });

  await page.locator(".nav-theme-toggle").click();
  await page.waitForTimeout(1200);
  const heroDark = await page.$(".hero-copy");
  await heroDark.screenshot({ path: "d-hero-dark.png" });
  const darkStyle = await page.evaluate(() => {
    const el = document.querySelector(".hero-compliance");
    const s = getComputedStyle(el);
    return {
      color: s.color,
      bg: s.backgroundColor,
      border: s.borderTopColor,
      icon: getComputedStyle(el.querySelector("svg")).color,
    };
  });
  await page.locator(".nav-theme-toggle").click();
  await page.waitForTimeout(700);

  return { gap, darkStyle, errors };
}
