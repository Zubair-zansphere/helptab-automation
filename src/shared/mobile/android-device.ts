import type { Browser } from './appium-driver.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Device-level controls (adb / emulator console) for resilience and permission scenarios. */
export class AndroidDevice {
  constructor(private readonly driver: Browser, private readonly udid: string) {}

  adb(...args: string[]) { return run('adb', ['-s', this.udid, ...args], { timeout: 60_000 }).then((r) => r.stdout.trim()); }
  shell(cmd: string) { return this.driver.execute('mobile: shell', { command: cmd.split(' ')[0], args: cmd.split(' ').slice(1) }) as Promise<string>; }

  /** Emulator only: sets GPS position. */
  async setGeo(lat: number, lng: number) { await this.adb('emu', 'geo', 'fix', String(lng), String(lat)); }
  async setLocationServices(on: boolean) { await this.adb('shell', 'cmd', 'location', 'set-location-enabled', String(on)); }
  async setNetwork(on: boolean) {
    await this.adb('shell', 'svc', 'wifi', on ? 'enable' : 'disable');
    await this.adb('shell', 'svc', 'data', on ? 'enable' : 'disable');
  }
  /** Emulator only: network shaping profile, e.g. ('lte','lte') for 4G or ('full','none') to reset. */
  async setNetworkProfile(speed: string, delay: string) { await this.adb('emu', 'network', 'speed', speed); await this.adb('emu', 'network', 'delay', delay); }
  async setDarkMode(on: boolean) { await this.adb('shell', 'cmd', 'uimode', 'night', on ? 'yes' : 'no'); }
  async setFontScale(scale: number) { await this.adb('shell', 'settings', 'put', 'system', 'font_scale', String(scale)); }
  async setScreenSize(size?: string) { await this.adb('shell', 'wm', 'size', size ?? 'reset'); }
  async setScreenDensity(dpi?: number) { await this.adb('shell', 'wm', 'density', dpi ? String(dpi) : 'reset'); }
  async gsmCall(number: string) { await this.adb('emu', 'gsm', 'call', number); }
  async gsmCancel(number: string) { await this.adb('emu', 'gsm', 'cancel', number); }

  async background(seconds: number) { await this.driver.execute('mobile: backgroundApp', { seconds }); }
  async terminate(pkg: string) { await this.driver.execute('mobile: terminateApp', { appId: pkg }); }
  async activate(pkg: string) { await this.driver.execute('mobile: activateApp', { appId: pkg }); }
  async appState(pkg: string) { return this.driver.execute('mobile: queryAppState', { appId: pkg }) as Promise<number>; }
  async grant(pkg: string, permission: string) { await this.adb('shell', 'pm', 'grant', pkg, permission); }
  async revoke(pkg: string, permission: string) { await this.adb('shell', 'pm', 'revoke', pkg, permission).catch(() => undefined); }
  async openNotifications() { await this.driver.execute('mobile: openNotifications', {}); }
}
