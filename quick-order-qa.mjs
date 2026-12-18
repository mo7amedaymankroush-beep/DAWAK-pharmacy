export default async function run(page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition(success, error) { error({ code: 1, message: 'denied' }); } },
    });
  });
  await page.goto('http://localhost:5173');
  await page.getByRole('button', { name: 'اطلب من أقرب صيدلية' }).first().click();
  await page.waitForURL('**/#quick-order');
  await page.getByRole('heading', { name: 'اختر أقرب صيدلية لك' }).waitFor();
  await page.getByRole('button', { name: 'عرض الصيدليات القريبة' }).waitFor();
  await page.getByLabel('المحافظة').selectOption('القاهرة');
  await page.getByLabel('المنطقة / المدينة').selectOption('مدينة نصر');
  await page.getByRole('button', { name: 'عرض الصيدليات القريبة' }).click();
  await page.getByRole('article').first().waitFor();
  const options = await page.locator('.quick-order-card').count();
  await page.getByRole('button', { name: 'الاختيار التلقائي الذكي' }).click();
  await page.waitForURL('**/#pharmacy/*');
  await page.getByText('الصيدلية المختارة لطلبك').waitFor();
  await page.getByRole('button', { name: 'أضف إلى السلة' }).first().click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('dawak-cart') || '[]').length > 0);
  const state = await page.evaluate(() => ({
    hash: location.hash,
    pharmacy: JSON.parse(localStorage.getItem('dawak-selected-pharmacy') || 'null'),
    location: JSON.parse(localStorage.getItem('dawak-pharmacy-location-choice') || 'null'),
    cart: JSON.parse(localStorage.getItem('dawak-cart') || '[]'),
    badge: document.querySelector('.quick-pharmacy-selection-banner')?.innerText || ''
  }));
  return { options, state, console: 'flow finished' };
}
