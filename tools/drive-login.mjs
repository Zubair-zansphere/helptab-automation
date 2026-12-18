// Diagnostic: drives welcome → login → Continue and prints what happens (not part of the suite).
import { remote } from 'webdriverio';
const d = await remote({ hostname: '127.0.0.1', port: 4723, logLevel: 'error', capabilities: {
  platformName: 'Android', 'appium:automationName': 'UiAutomator2', 'appium:udid': 'emulator-5554',
  'appium:appPackage': 'com.fixhub.fixhub_customer', 'appium:appActivity': '.MainActivity', 'appium:noReset': false } });
const x = (t) => d.$(`//*[contains(@content-desc,"${t}") or contains(@text,"${t}")]`);
try {
  await x('Get Started').waitForDisplayed({ timeout: 30000 }); await x('Get Started').click();
  const e = await d.$('//android.widget.EditText'); await e.waitForDisplayed(); await e.click();
  await d.execute("mobile: shell", { command: "input", args: ["text", `diag.${Date.now()}@example.test`] });
  if (await d.isKeyboardShown()) await d.hideKeyboard();
  const btn = await x('Continue'); console.log('Continue attrs', await btn.getAttribute('clickable'), await btn.getAttribute('enabled'), JSON.stringify(await btn.getLocation()), JSON.stringify(await btn.getSize()));
  await d.execute("mobile: shell", { command: "input", args: ["tap", "540", "2010"] });
  for (let i = 0; i < 12; i++) { await d.pause(300); const s = await d.getPageSource(); const t = [...new Set([...s.matchAll(/(?:content-desc|text)="([^"]+)"/g)].map(m => m[1]))].join(" | "); console.log(`t+${(i+1)*4}s:`, t.slice(0, 200)); }
  const src = await d.getPageSource();
  console.log('SCREEN:', [...new Set([...src.matchAll(/(?:content-desc|text|hint)="([^"]+)"/g)].map(m => m[1]))].join(' | ').slice(0, 600));
} finally { await d.deleteSession(); }
