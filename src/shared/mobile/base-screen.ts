import type { Browser } from './appium-driver.js';

const q = (s: string) => (s.includes("'") ? `concat('${s.split("'").join(`', "'", '`)}')` : `'${s}'`);

/**
 * Base Android screen object. Flutter exposes widgets to UiAutomator2 via its semantics tree:
 * visible text usually appears as `content-desc` (merged semantics) or `text` (EditText),
 * so locators match either attribute.
 */
export abstract class BaseScreen {
  constructor(protected readonly driver: Browser, protected readonly defaultTimeout = 20_000) {}

  byResourceId(id: string) { return this.driver.$(`android=new UiSelector().resourceId("${id}")`); }
  byText(text: string) { return this.driver.$(`//*[@text=${q(text)} or @content-desc=${q(text)} or @hint=${q(text)}]`); }
  byTextContains(text: string) { return this.driver.$(`//*[contains(@text, ${q(text)}) or contains(@content-desc, ${q(text)}) or contains(@hint, ${q(text)})]`); }
  allByTextContains(text: string) { return this.driver.$$(`//*[contains(@text, ${q(text)}) or contains(@content-desc, ${q(text)}) or contains(@hint, ${q(text)})]`); }
  byContentDesc(desc: string) { return this.driver.$(`//*[@content-desc=${q(desc)}]`); }
  byHint(hint: string) { return this.driver.$(`//android.widget.EditText[contains(@hint, ${q(hint)}) or contains(@text, ${q(hint)})]`); }
  editTexts() { return this.driver.$$('//android.widget.EditText'); }
  byClickableContains(text: string) {
    return this.driver.$(`//*[(@clickable='true') and (contains(@content-desc, ${q(text)}) or contains(@text, ${q(text)}) or .//*[contains(@content-desc, ${q(text)}) or contains(@text, ${q(text)})])]`);
  }

  async waitForDisplayed(el: ChainablePromiseElement, timeout = this.defaultTimeout, what = 'element') {
    await el.waitForDisplayed({ timeout, timeoutMsg: `${what} not displayed within ${timeout}ms` });
    return el;
  }
  async waitForText(text: string, timeout = this.defaultTimeout) { return this.waitForDisplayed(this.byTextContains(text), timeout, `text "${text}"`); }
  async waitForGone(text: string, timeout = this.defaultTimeout) {
    await this.byTextContains(text).waitForDisplayed({ timeout, reverse: true, timeoutMsg: `"${text}" still displayed after ${timeout}ms` });
  }

  async tap(el: ChainablePromiseElement, what = 'element') { await (await this.waitForDisplayed(el, this.defaultTimeout, what)).click(); }
  async tapText(text: string) { await this.tap(this.byClickableContains(text), `tappable "${text}"`); }

  /**
   * Types like a real user, through the IME (`adb shell input text`). Flutter's `onChanged` only fires
   * for IME input — Appium's setValue/keys use the accessibility "set text" action, which fills the
   * field but skips onChanged, leaving form validation stale. Requires Appium started with
   * `--allow-insecure uiautomator2:adb_shell` (see package.json "appium" script).
   */
  async type(el: ChainablePromiseElement, value: string) {
    const e = await this.waitForDisplayed(el);
    await e.click();
    await this.clearFocused(e);
    if (value.length) await this.imeText(value);
  }

  async clearFocused(e?: Awaited<ChainablePromiseElement>) {
    const current = e ? ((await e.getText()) ?? '') : '';
    const n = Math.max(current.length, 0) + 2;
    await this.driver.execute('mobile: shell', { command: 'input', args: ['keyevent', 'KEYCODE_MOVE_END'] });
    if (n > 2) await this.driver.execute('mobile: shell', { command: 'input', args: ['keyevent', ...Array(n).fill('KEYCODE_DEL')] });
  }

  async imeText(value: string) {
    // `input text` needs spaces as %s and shell metacharacters escaped
    const escaped = value.replace(/([\\'"`$&|;<>()*?!#~])/g, '\\$1').replace(/ /g, '%s');
    await this.driver.execute('mobile: shell', { command: 'input', args: ['text', escaped] });
  }

  async getText(el: ChainablePromiseElement) {
    const e = await this.waitForDisplayed(el);
    return (await e.getText()) || (await e.getAttribute('content-desc')) || '';
  }

  async isDisplayed(el: ChainablePromiseElement) { try { return await el.isDisplayed(); } catch { return false; } }
  async isTextDisplayed(text: string) { return this.isDisplayed(this.byTextContains(text)); }

  /** Visible text from the whole screen — useful for evidence and "must not appear" assertions. */
  async screenText(): Promise<string> {
    const src = await this.driver.getPageSource();
    const vals = [...src.matchAll(/(?:text|content-desc|hint)="([^"]+)"/g)].map((m) => m[1]);
    return [...new Set(vals)].join(' | ').replace(/&#10;/g, ' ');
  }

  async scrollToText(text: string, maxSwipes = 8) {
    for (let i = 0; i <= maxSwipes; i++) {
      if (await this.isTextDisplayed(text)) return this.byTextContains(text);
      await this.swipeUp();
    }
    throw new Error(`"${text}" not found after ${maxSwipes} swipes`);
  }

  async scrollToTextUp(text: string, maxSwipes = 6) {
    for (let i = 0; i <= maxSwipes; i++) {
      if (await this.isTextDisplayed(text)) return this.byTextContains(text);
      await this.swipeUp(-0.5);
    }
    throw new Error(`"${text}" not found after ${maxSwipes} swipes up`);
  }

  async swipeUp(fraction = 0.5) {
    const { width, height } = await this.driver.getWindowSize();
    const x = Math.round(width / 2);
    await this.driver.action('pointer', { parameters: { pointerType: 'touch' } })
      .move({ x, y: Math.round(height * 0.75) }).down()
      .move({ x, y: Math.round(height * (0.75 - fraction)), duration: 300 }).up().perform();
  }

  async back() { await this.driver.back(); }

  private static suppressed = new WeakMap<object, boolean>();
  private async softKeyboardSuppressed() {
    const cached = BaseScreen.suppressed.get(this.driver);
    if (cached !== undefined) return cached;
    const v = String(await this.driver.execute('mobile: shell', { command: 'settings', args: ['get', 'secure', 'show_ime_with_hard_keyboard'] })).trim();
    const hw = String(await this.driver.execute('mobile: shell', { command: 'dumpsys', args: ['input'] })).includes('KEYBOARD | ALPHAKEY');
    const result = v === '0' && hw;
    BaseScreen.suppressed.set(this.driver, result);
    return result;
  }
  /**
   * Hides the soft keyboard and waits until it is really gone. UiAutomator2 hides it with a Back key; while the IME
   * close animation runs, isKeyboardShown() still reports true, so a second call right after would send another
   * Back, which the Flutter activity receives and the app closes (seen on Windows/Gboard: CA-CAT login).
   */
  async hideKeyboard() {
    try {
      // With a hardware keyboard and the soft keyboard suppressed (prepare-emulator.sh), there is nothing on screen
      // to hide, but Gboard still reports "shown" for its suggestion strip, so hiding would just send Back and close the app.
      if (await this.softKeyboardSuppressed()) return;
      if (!(await this.driver.isKeyboardShown())) return;
      await this.driver.hideKeyboard();
      await this.driver.waitUntil(async () => !(await this.driver.isKeyboardShown()), { timeout: 5_000, interval: 250 });
    } catch { /* keyboard state not reported: nothing to hide */ }
  }
}

type ChainablePromiseElement = ReturnType<Browser['$']>;
