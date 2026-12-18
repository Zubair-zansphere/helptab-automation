import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

export class TechnicianTrackingScreen extends BaseScreen {
  get title() { return this.byContentDesc('Live Tracking'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.title, timeout, 'Live Tracking'); }
}

export class JobProgressScreen extends BaseScreen {
  get title() { return this.byContentDesc('Job in Progress'); }
  async waitForScreen(timeout = 20_000) { await this.waitForDisplayed(this.title, timeout, 'Job in Progress'); }
}
