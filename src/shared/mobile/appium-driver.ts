import { remote } from 'webdriverio';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Logger } from '../utils/logger.js';

export type Browser = WebdriverIO.Browser;

export interface AndroidSessionOptions {
  appiumUrl: string;
  udid: string;
  app?: string;
  appPackage: string;
  appActivity: string;
  /** false = clear app data at session start (independent tests). */
  noReset?: boolean;
  autoGrantPermissions?: boolean;
  extraCaps?: Record<string, unknown>;
}

/** Manages one Appium UiAutomator2 session against an Android device/emulator. */
export class AppiumDriver {
  private browser?: Browser;
  private readonly log = new Logger('appium');
  constructor(private readonly opts: AndroidSessionOptions) {}

  get driver(): Browser {
    if (!this.browser) throw new Error('Appium session not started');
    return this.browser;
  }

  async start(): Promise<Browser> {
    const url = new URL(this.opts.appiumUrl);
    this.log.info(`starting session on ${this.opts.udid}`);
    this.browser = await remote({
      hostname: url.hostname,
      port: Number(url.port || 4723),
      path: url.pathname === '/' ? '/' : url.pathname,
      logLevel: 'error',
      connectionRetryTimeout: 240_000,
      connectionRetryCount: 1,
      capabilities: {
        platformName: 'Android',
        'appium:automationName': 'UiAutomator2',
        'appium:udid': this.opts.udid,
        ...(this.opts.app ? { 'appium:app': this.opts.app } : {}),
        'appium:appPackage': this.opts.appPackage,
        'appium:appActivity': this.opts.appActivity,
        'appium:appWaitActivity': '*',
        'appium:noReset': this.opts.noReset ?? false,
        'appium:fullReset': false,
        'appium:autoGrantPermissions': this.opts.autoGrantPermissions ?? false,
        'appium:newCommandTimeout': 300,
        'appium:disableWindowAnimation': true,
        'appium:uiautomator2ServerLaunchTimeout': 120_000,
        'appium:adbExecTimeout': 60_000,
        'appium:settings[waitForIdleTimeout]': 0,
        ...this.opts.extraCaps,
      } as WebdriverIO.Capabilities,
    });
    return this.browser;
  }

  async saveScreenshot(path: string) {
    if (!this.browser) return;
    mkdirSync(dirname(path), { recursive: true });
    await this.browser.saveScreenshot(path);
  }

  async savePageSource(path: string) {
    if (!this.browser) return;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, await this.browser.getPageSource());
  }

  async quit() {
    if (!this.browser) return;
    try { await this.browser.deleteSession(); } catch (e) { this.log.warn('deleteSession failed', String(e)); }
    this.browser = undefined;
  }
}
