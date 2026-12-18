import { test, expect } from '@helptab/fixtures/test-fixtures.js';
import { tc } from '@helptab/test-data/test-case.js';
import { PILOT_SCOPE } from '@helptab/test-data/helptab-test-data.js';
import type { HelpTabApiClient } from '@helptab/api/clients/helptab-api.client.js';

/**
 * Home, Category & Service.
 * The app has no sub-category layer: Electrical opens its list of sub-services directly. The workbook's
 * "six sub-categories" are therefore checked against the six active Electrical sub-services the Admin
 * configured (names come from the catalogue API, the source of truth). Admin-side preconditions are set
 * through the Admin API (which also invalidates the backend's catalogue cache) and restored afterwards.
 */
const categoryItems = async (api: HelpTabApiClient) => {
  const res = await api.listCategories();
  const d = res.data as any;
  return (Array.isArray(d) ? d : d?.items ?? d?.data ?? []) as { id: string; name: string; isActive?: boolean }[];
};
const electricalServices = async (api: HelpTabApiClient) => {
  const cats = await categoryItems(api);
  const electrical = cats.find((c) => c.name === PILOT_SCOPE.category);
  if (!electrical) throw new Error('Electrical category is not active in the catalogue');
  return (await api.listServices()).filter((s: any) => (s.categoryId ?? s.category?.id) === electrical.id);
};

test.describe('Customer home, category & service', () => {
  test(...tc('CA-CAT-001'), async ({ customerApp: app, testCustomer, helptabApi, helptabAdminApi }) => {
    const active = (await categoryItems(helptabApi)).map((c) => c.name);
    const inactive = (await helptabAdminApi.adminListCategories()).filter((c) => c.isActive === false).map((c) => c.name as string);
    expect(active, 'zone configured with Electrical only').toEqual([PILOT_SCOPE.category]);
    expect(inactive.length, 'other categories exist but are inactive').toBeGreaterThan(0);

    await app.onboard(testCustomer.email);
    // the category grid loads after the search bar (Home's ready marker)
    await app.home.waitForDisplayed(app.home.categoryTile(PILOT_SCOPE.category), 20_000, 'Electrical listed');
    const screen = await app.home.screenText();
    for (const name of inactive) expect(screen, `inactive category "${name}" hidden`).not.toContain(name);
  });

  test(...tc('CA-CAT-002'), async ({ customerApp: app, testCustomer, helptabApi }) => {
    const services = await electricalServices(helptabApi);
    expect(services, 'six active Electrical sub-services configured').toHaveLength(6);

    await app.onboard(testCustomer.email);
    await app.home.openCategory(PILOT_SCOPE.category);
    await app.categoryServices.waitForScreen(services[0].name);
    for (const s of services) {
      await app.categoryServices.scrollToText(s.name, 4);
      expect(await app.categoryServices.serviceCardText(s.name), `${s.name} shown with its name`).toContain(s.name);
      expect(await app.categoryServices.hasIcon(s.name), `${s.name} shown with an icon`).toBe(true);
    }
  });

  test(...tc('CA-CAT-003'), async ({ customerApp: app, testCustomer, helptabApi }) => {
    const fan = await helptabApi.findService(PILOT_SCOPE.service);
    await app.onboard(testCustomer.email);
    await app.home.openCategory(PILOT_SCOPE.category);
    await app.categoryServices.waitForScreen(PILOT_SCOPE.service);
    const card = await app.categoryServices.serviceCardText(PILOT_SCOPE.service);
    expect(card).toContain(PILOT_SCOPE.service);
    const description = String((fan as any).description ?? '');
    expect(description, 'Admin configured a description').not.toBe('');
    expect(card, 'description shown').toContain(description.slice(0, 20));
    expect(await app.categoryServices.hasIcon(PILOT_SCOPE.service), 'icon shown').toBe(true);
    // The price must equal what the Admin configured (source of truth). The workbook's Rs 249 differs from
    // the configured catalogue price; that data mismatch is recorded, not asserted (see helptab-test-data.ts).
    const configured = Number((fan as any).basePrice);
    if (configured !== PILOT_SCOPE.documentedBasePrice) {
      test.info().annotations.push({ type: 'data-mismatch', description: `Workbook Rs ${PILOT_SCOPE.documentedBasePrice}; Admin-configured Rs ${configured}` });
    }
    expect(card, 'Admin-configured base price shown').toContain(`₹${configured}`);
  });

  test(...tc('CA-CAT-004'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart(); // re-fetch addresses
    await app.home.waitForScreen();
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    expect(await app.serviceDetail.isTextDisplayed(PILOT_SCOPE.service), 'service detail is Fan Repair').toBe(true);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.selectAddress(address.line1);
    await app.selectAddress.continueToSlot();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(await bookingFlow.firstFreeDay());
    await app.selectSlot.selectFirstAvailableSlot();
    await app.selectSlot.confirm();
    await app.summary.waitForScreen();
    expect(await app.summary.section('Service Details'), 'service locked on Review Booking').toContain(PILOT_SCOPE.service);
  });

  test(...tc('CA-CAT-005'), async ({ customerApp: app, testCustomer, helptabApi, helptabAdminApi }) => {
    const fan = await helptabApi.findService(PILOT_SCOPE.service);
    const other = (await electricalServices(helptabApi)).find((s) => s.name !== PILOT_SCOPE.service)!;
    await helptabAdminApi.adminUpdateService(fan.id, { isActive: false });
    try {
      await app.onboard(testCustomer.email);
      await app.home.openCategory(PILOT_SCOPE.category);
      await app.categoryServices.waitForScreen(other.name);
      expect(await app.categoryServices.screenText(), 'Fan Repair not listed').not.toContain(PILOT_SCOPE.service);
    } finally {
      await helptabAdminApi.adminUpdateService(fan.id, { isActive: true });
    }
  });

  test(...tc('CA-CAT-006'), async ({ customerApp: app, testCustomer, helptabApi, helptabAdminApi }) => {
    // Precondition "a sub-category with no active services": the catalogue has no Doorbell entry, so an
    // inactive category with no services is switched on for the duration of the test.
    const services = await helptabApi.listServices();
    const empty = (await helptabAdminApi.adminListCategories())
      .find((c) => c.isActive === false && !services.some((s: any) => (s.categoryId ?? s.category?.id) === c.id));
    if (!empty) throw new Error('No category without services available for the empty-state precondition');
    await helptabAdminApi.adminUpdateCategory(empty.id, { isActive: true });
    try {
      await app.onboard(testCustomer.email);
      await app.home.waitForDisplayed(app.home.categoryTile(empty.name), 20_000, `${empty.name} tile`);
      await app.home.openCategory(empty.name);
      await app.categoryServices.waitForText('No services available');
      expect(await app.categoryServices.isTextDisplayed('Services for this category will be available soon'), 'clear empty message').toBe(true);
    } finally {
      await helptabAdminApi.adminUpdateCategory(empty.id, { isActive: false });
    }
  });

  test(...tc('CA-CAT-007'), async ({ customerApp: app, testCustomer, helptabApi }) => {
    const services = await electricalServices(helptabApi);
    const last = services[services.length - 1].name;
    await app.onboard(testCustomer.email);
    await app.home.openCategory(PILOT_SCOPE.category);
    await app.categoryServices.waitForScreen(services[0].name);
    await app.categoryServices.scrollToText(last, 4);
    const before = await app.categoryServices.elementTop(last);
    await app.categoryServices.openService(last);
    await app.serviceDetail.waitForScreen();

    await app.serviceDetail.back();
    await app.categoryServices.waitForScreen(last);
    expect(await app.categoryServices.elementTop(last), 'service list scroll position kept').toBe(before);

    await app.categoryServices.back();
    await app.home.waitForScreen();
    expect(await app.home.isDisplayed(app.home.categoryTile(PILOT_SCOPE.category)), 'back on categories').toBe(true);
  });

  test(...tc('CA-CAT-008', '@device'), async ({ customerApp: app, device, testCustomer }) => {
    await app.onboard(testCustomer.email);
    await device.setNetworkProfile('lte', 'lte'); // emulator 4G/LTE shaping
    try {
      const t0 = Date.now();
      await app.home.openCategory(PILOT_SCOPE.category);
      await app.categoryServices.waitForScreen(PILOT_SCOPE.service, 10_000);
      const categoryMs = Date.now() - t0;

      const t1 = Date.now();
      await app.categoryServices.openService(PILOT_SCOPE.service);
      await app.serviceDetail.waitForDisplayed(app.serviceDetail.byTextContains(PILOT_SCOPE.service), 10_000, 'Fan Repair detail');
      const serviceMs = Date.now() - t1;

      test.info().annotations.push({ type: 'timing', description: `Electrical list ${categoryMs} ms; Fan Repair ${serviceMs} ms (incl. Appium round-trips)` });
      expect(categoryMs, 'Electrical list within 2 s').toBeLessThanOrEqual(2_000);
      expect(serviceMs, 'Fan Repair within 2 s').toBeLessThanOrEqual(2_000);
    } finally {
      await device.setNetworkProfile('full', 'none');
    }
  });

  test(...tc('CA-CAT-009'), async ({ customerApp: app, testCustomer, helptabApi }) => {
    const fan = await helptabApi.findService(PILOT_SCOPE.service);
    await app.onboard(testCustomer.email);
    await app.home.openCategory(PILOT_SCOPE.category);
    await app.categoryServices.waitForScreen(PILOT_SCOPE.service);
    const listText = await app.categoryServices.screenText();
    await app.categoryServices.openService(PILOT_SCOPE.service);
    await app.serviceDetail.waitForScreen();
    const detailText = await app.serviceDetail.screenText();
    for (const [where, text] of [['service list', listText], ['service detail', detailText]] as const) {
      expect(text, `${where}: Admin base price shown`).toContain(`₹${Number((fan as any).basePrice)}`);
      expect(text, `${where}: labelled 'Base price'`).toMatch(/Base price/i);
      expect(text, `${where}: no 'Starting price' wording`).not.toMatch(/Starting (price|at)/i);
    }
  });
});
