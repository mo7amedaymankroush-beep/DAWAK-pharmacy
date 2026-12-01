import { chromium } from "playwright";

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  // 1. فتح التطبيق (سنستخدم المعاينة أو dev server إن كان يعمل، أو نتحقق من الملفات)
  console.log("Playwright script ready");
  await browser.close();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
