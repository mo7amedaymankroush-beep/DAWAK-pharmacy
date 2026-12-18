export default async function run(page) {
  const button = page.locator('.hero-quick-order');
  const before = await page.evaluate(() => {
    const btn = document.querySelector('.hero-quick-order').getBoundingClientRect();
    const lang = document.querySelector('.nav-lang-toggle').getBoundingClientRect();
    return { buttonCenter: btn.left + btn.width / 2, englishCenter: lang.left + lang.width / 2 };
  });
  await button.dispatchEvent('mousedown', { button: 0 });
  await page.waitForTimeout(250);
  const early = await page.evaluate(() => ({ route: location.hash, overlay: !!document.querySelector('.lightning-screen-overlay'), charging: !!document.querySelector('.quick-order-charge-ring') }));
  await button.dispatchEvent('mouseup', { button: 0 });
  await button.dispatchEvent('click');
  await page.waitForTimeout(250);
  const quickClickRoute = await page.evaluate(() => location.hash);
  await page.goto('http://localhost:5198/');
  await page.waitForSelector('.hero-quick-order');
  await page.locator('.hero-quick-order').dispatchEvent('mousedown', { button: 0 });
  await page.waitForTimeout(1050);
  const charged = await page.evaluate(() => ({ route: location.hash, overlay: !!document.querySelector('.lightning-screen-overlay'), rays: document.querySelectorAll('.lightning-beam > path').length }));
  await page.locator('.hero-quick-order').dispatchEvent('mouseup', { button: 0 });
  await page.waitForTimeout(100);
  const arrived = await page.evaluate(() => ({ route: location.hash, afterglow: document.querySelector('.lightning-screen-overlay')?.className || null, token: sessionStorage.getItem('dawak-quick-order-lightning') }));
  await page.waitForTimeout(850);
  const faded = await page.evaluate(() => ({ overlay: !!document.querySelector('.lightning-screen-overlay'), route: location.hash }));
  return { alignment: before, earlyRelease: early, quickClickRoute, charged, arrived, faded };
}
