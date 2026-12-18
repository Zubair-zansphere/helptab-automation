// Diagnostic explorer (not part of the suite): login → notification prompt → location → home, dumping each screen.
import { remote } from 'webdriverio';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import pg from 'pg';
const secret = readFileSync('.env.test','utf8').match(/HELPTAB_JWT_ACCESS_SECRET=(.*)/)[1];
const mint = (sub) => { const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'); const n=Math.floor(Date.now()/1000); const h=b({alg:'HS256',typ:'JWT'}), p=b({sub,iat:n,exp:n+600}); return `${h}.${p}.${createHmac('sha256',secret).update(h+'.'+p).digest('base64url')}`; };
const EMAIL = `explore.${Date.now()}@example.test`;
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const d = await remote({ hostname: '127.0.0.1', port: 4723, logLevel: 'error', capabilities: {
  platformName: 'Android', 'appium:automationName': 'UiAutomator2', 'appium:udid': 'emulator-5554',
  'appium:appPackage': 'com.fixhub.fixhub_customer', 'appium:appActivity': '.MainActivity', 'appium:noReset': false } });
const ex = (t) => d.$(`//*[@content-desc="${t}"]`);
const x = (t) => d.$(`//*[contains(@content-desc,"${t}") or contains(@text,"${t}") or contains(@hint,"${t}")]`);
const sh = (...a) => d.execute('mobile: shell', { command: a[0], args: a.slice(1) });
let n = 0;
const dump = async (name) => { const s = await d.getPageSource(); writeFileSync(`${out}/${String(++n).padStart(2,'0')}-${name}.xml`, s); await d.saveScreenshot(`${out}/${String(n).padStart(2,'0')}-${name}.png`);
  console.log(name, '=>', [...new Set([...s.matchAll(/(?:content-desc|text|hint)="([^"]+)"/g)].map(m => m[1]))].filter(v=>v!=='false'&&v!=='true').join(' | ').slice(0, 400)); };
const tapWhen = async (t, ms = 20000) => { await x(t).waitForDisplayed({ timeout: ms }); await x(t).click(); };
try {
  await tapWhen('Get Started', 30000);
  const e = await d.$('//android.widget.EditText'); await e.waitForDisplayed(); await e.click();
  await sh('input', 'text', EMAIL); if (await d.isKeyboardShown()) await d.hideKeyboard();
  await tapWhen('Continue'); await d.pause(1500); await dump('otp');
  const allow = d.$('android=new UiSelector().resourceId("com.android.permissioncontroller:id/permission_allow_button")'); await allow.waitForDisplayed({ timeout: 30000 }); await dump('notif-prompt'); await allow.click();
  await d.pause(3000); await dump('after-notif');
  await tapWhen('Enter manually').catch(async () => tapWhen('Enter Location Manually'));
  await d.pause(2000); await dump('set-location');
  const pin = await d.$('//android.widget.EditText'); await pin.click(); await sh('input', 'text', '600099'); if (await d.isKeyboardShown()) await d.hideKeyboard();
  await d.pause(2500); await dump('pincode-typed');
  await tapWhen('Choose your location').catch(() => {}); await d.pause(5000); await dump('after-pincode');
  await d.pause(4000); await dump('home');
  const step = async (label, name, wait = 3000) => { await tapWhen(label); await d.pause(wait); await dump(name); };
  await ex('Electrical').click(); await d.pause(3000); await dump('electrical');
  await step('Fan Repair', 'fan-detail');
  for (let i = 0; i < 3 && !(await x('Book Now').isDisplayed().catch(() => false)); i++) await sh('input', 'swipe', '540', '1800', '540', '700', '300');
  await step('Book Now', 'address-step', 4000);
  const db = new pg.Client({ connectionString: 'postgresql://fixhub@localhost:5432/fixhub_dev' }); await db.connect();
  const uid = (await db.query('select id from users where email=$1', [EMAIL])).rows[0].id; await db.end();
  const r = await fetch('http://localhost:3000/api/v1/customers/addresses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + mint(uid) },
    body: JSON.stringify({ label: 'Home', line1: '12 Kolathur Main Rd', city: 'Chennai', state: 'Tamil Nadu', pincode: '600099', latitude: 13.1236, longitude: 80.2117, isDefault: true }) });
  console.log('address api', r.status);
  await d.execute('mobile: terminateApp', { appId: 'com.fixhub.fixhub_customer' }); await d.execute('mobile: activateApp', { appId: 'com.fixhub.fixhub_customer' });
  await x('Search for services').waitForDisplayed({ timeout: 45000 }); await dump('home-after-restart');
  await ex('Electrical').click(); await d.pause(2500); await step('Fan Repair', 'fan-detail-2');
  for (let i = 0; i < 3 && !(await x('Book Now').isDisplayed().catch(() => false)); i++) await sh('input', 'swipe', '540', '1800', '540', '700', '300');
  await step('Book Now', 'address-step-2', 5000);
  await x('12 Kolathur Main Rd').click(); await d.pause(1000);
  await step('Continue to Time Slot', 'slot', 6000);
  const tomorrow = new Date(Date.now() + 86400000).getDate();
  await d.$(`//*[contains(@content-desc,"\n${tomorrow}") or contains(@content-desc,"&#10;${tomorrow}")]`).click().catch(async () => { await d.$(`//*[contains(@content-desc,"${tomorrow}")][@clickable="true"]`).click(); });
  await d.pause(3000); await dump('slot-tomorrow');
  const slotEl = await d.$('//*[(contains(@content-desc,"AM - ") or contains(@content-desc,"PM - ")) and not(contains(@content-desc,"Unavailable"))]'); await slotEl.click(); await d.pause(1500); await dump('slot-selected');
  await step('Confirm & Continue', 'summary', 6000);
  for (let i = 0; i < 2; i++) await sh('input', 'swipe', '540', '1800', '540', '900', '300');
  await dump('summary-bottom');
  await step('Proceed to Pay', 'payment', 8000);
} catch (err) { console.log('STOPPED:', err.message.split('\n')[0]); await dump('stopped'); }
finally { await d.deleteSession(); }
