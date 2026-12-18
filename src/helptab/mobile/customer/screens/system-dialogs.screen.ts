import { BaseScreen } from '../../../../shared/mobile/base-screen.js';

/** Android runtime-permission dialogs (com.android.permissioncontroller). */
export class SystemPermissionDialog extends BaseScreen {
  private id(suffix: string) { return this.byResourceId(`com.android.permissioncontroller:id/${suffix}`); }
  get message() { return this.id('permission_message'); }
  get allowButton() { return this.id('permission_allow_button'); }
  get allowForegroundButton() { return this.id('permission_allow_foreground_only_button'); }
  get allowOneTimeButton() { return this.id('permission_allow_one_time_button'); }
  get denyButton() { return this.id('permission_deny_button'); }

  async waitForPrompt(timeout = 30_000) { await this.waitForDisplayed(this.message, timeout, 'permission dialog'); return this.getText(this.message); }
  async isShown() { return this.isDisplayed(this.message); }
  async allow() {
    const button = (await this.isDisplayed(this.allowForegroundButton)) ? this.allowForegroundButton : this.allowButton;
    await this.answer(button, 'Allow');
  }
  async deny() { await this.answer(this.denyButton, "Don't allow"); }

  /**
   * The permission controller ignores taps that arrive while the dialog is still animating in (tap-jacking
   * protection), so on a slow emulator a first tap can be dropped. Tap, confirm this dialog closed, retry once.
   */
  private async answer(button: ReturnType<BaseScreen['byResourceId']>, what: string) {
    const prompt = await this.getText(this.message);
    for (let attempt = 1; attempt <= 2; attempt++) {
      await this.driver.pause(attempt === 1 ? 500 : 1_000);
      await this.tap(button, what);
      const closed = await this.driver.waitUntil(async () => !(await this.isDisplayed(this.message)) || (await this.getText(this.message).catch(() => '')) !== prompt,
        { timeout: 5_000, interval: 250 }).then(() => true, () => false);
      if (closed) return;
    }
    throw new Error(`Permission dialog "${prompt}" did not close after tapping ${what}`);
  }
}
