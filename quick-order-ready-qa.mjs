export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: (_success, error) => error({ code: 1, message: 'denied' }) },
    });
  });
  await page.goto('http://localhost:5173/#quick-order');
  await page.getByRole('heading', { name: 'اختر أقرب صيدلية لك' }).waitFor();
  await page.waitForSelector('.quick-order-card');
  await page.screenshot({ path: '.quick-order-mobile-ready.png', fullPage: true });
  return await page.evaluate(() => ({
    cards: document.querySelectorAll('.quick-order-card').length,
    width: innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    listVisible: document.querySelector('.quick-order-card')?.getBoundingClientRect().height > 0,
    gpsFallbackVisible: !!document.querySelector('.quick-order-manual'),
    scrollForPage: document.documentElement.scrollHeight,
  }));
}
