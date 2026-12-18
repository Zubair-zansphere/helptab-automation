import { test, expect } from '@helptab/fixtures/test-fixtures.js';
import { tc } from '@helptab/test-data/test-case.js';
import { PILOT_SCOPE, dayFromToday, pilotAddress } from '@helptab/test-data/helptab-test-data.js';
import { countBookingsForCustomerEmail } from '@helptab/support/test-db.js';

/**
 * Booking: address, slot, availability, review.
 * Address / booking preconditions are created through the customer API (minted token) after the UI login,
 * then the app is restarted so it re-fetches them. Another customer's booking for the only seeded
 * technician is created through the API to make "Tech A booked for the slot" true (@api-driven).
 */
const TOMORROW = () => dayFromToday(1);
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test.describe('Customer booking flow', () => {
  test(...tc('CA-BKG-001'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    await bookingFlow.addAddress({ label: 'Office', line1: '7 Paper Mills Rd', isDefault: false });
    const home = await bookingFlow.addAddress({ label: 'Home', line1: pilotAddress().line1, isDefault: true });
    await app.restart();
    await app.home.waitForScreen();
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.waitForText(home.line1);
    expect(await app.selectAddress.isTextDisplayed('Default'), 'Default badge on Home').toBe(true);
    // no extra taps: the default address is already selected, so Continue is enabled
    expect(await app.selectAddress.isContinueEnabled(), 'default address preselected').toBe(true);
  });

  test(...tc('CA-BKG-002'), async ({ customerApp: app, testCustomer, authenticateCustomer, helptabCustomerApi }) => {
    await app.onboard(testCustomer.email);
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.openAddForm();
    await app.addAddress.waitForScreen();
    await app.addAddress.fill({ label: 'Home', line1: '45 Kolathur West', line2: 'Kolathur', city: 'Chennai', state: 'Tamil Nadu', pincode: PILOT_SCOPE.pincode });
    await app.addAddress.save();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.waitForText('45 Kolathur West');
    await authenticateCustomer();
    const saved = (await helptabCustomerApi.listAddresses()).data as any;
    const list = Array.isArray(saved) ? saved : saved?.items ?? saved?.data ?? [];
    expect(list.map((a: any) => a.line1), 'address saved on the backend').toContain('45 Kolathur West');
  });

  test(...tc('CA-BKG-003'), async ({ customerApp: app, testCustomer, authenticateCustomer, helptabCustomerApi }) => {
    await app.onboard(testCustomer.email);
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.openAddForm();
    await app.addAddress.waitForScreen();
    await app.addAddress.fill({ label: 'Work', line1: '1 Parrys Corner', line2: 'George Town', city: 'Chennai', state: 'Tamil Nadu', pincode: PILOT_SCOPE.unsupportedPincode });
    await app.addAddress.save();
    await app.addAddress.waitForText(`does not serve pincode ${PILOT_SCOPE.unsupportedPincode}`);
    expect(await app.selectSlot.isShown(), 'cannot continue to a slot').toBe(false);
    await authenticateCustomer();
    const saved = (await helptabCustomerApi.listAddresses()).data as any;
    const list = Array.isArray(saved) ? saved : saved?.items ?? saved?.data ?? [];
    expect(list.filter((a: any) => a.pincode === PILOT_SCOPE.unsupportedPincode), 'non-serviceable address not usable/saved').toHaveLength(0);
  });

  test(...tc('CA-BKG-004'), async ({ customerApp: app, testCustomer }) => {
    await app.onboard(testCustomer.email);
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.openAddForm();
    await app.addAddress.waitForScreen();
    await app.addAddress.fill({ label: 'Home', line2: 'Kolathur', city: 'Chennai', state: 'Tamil Nadu', pincode: PILOT_SCOPE.pincode });
    await app.addAddress.save();
    await app.addAddress.scrollToTextUp('Flat / House No.');
    await app.addAddress.waitForText('Required');
    expect(await app.addAddress.isShown(), 'save blocked — still on the form').toBe(true);
  });

  test(...tc('CA-BKG-005'), async ({ customerApp: app, testCustomer, authenticateCustomer, helptabCustomerApi }) => {
    await app.onboard(testCustomer.email);
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    // Workbook: "Add new address opens". The app shows the empty state with an Add Address action.
    const formOpened = await app.addAddress.isShown();
    test.info().annotations.push({ type: 'observed', description: formOpened ? 'form opened directly' : 'empty state shown first' });
    if (!formOpened) {
      expect(await app.selectAddress.isDisplayed(app.selectAddress.emptyState), 'prompted: no saved addresses').toBe(true);
      await app.selectAddress.openAddForm();
    }
    await app.addAddress.waitForScreen();
    await app.addAddress.fill({ label: 'Home', line1: pilotAddress().line1, line2: 'Kolathur', city: 'Chennai', state: 'Tamil Nadu', pincode: PILOT_SCOPE.pincode });
    await app.addAddress.save();
    await app.selectAddress.waitForText(pilotAddress().line1);
    await authenticateCustomer();
    const saved = (await helptabCustomerApi.listAddresses()).data as any;
    const list = Array.isArray(saved) ? saved : saved?.items ?? saved?.data ?? [];
    expect(list, 'one address saved').toHaveLength(1);
    expect(list[0].isDefault, 'first saved address becomes default').toBe(true);
  });

  test(...tc('CA-BKG-006'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow, helptabCustomerApi }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    const fan = await helptabCustomerApi.findService(PILOT_SCOPE.service);
    const day = await bookingFlow.firstFreeDay();
    const apiSlots = (await helptabCustomerApi.availableSlots(fan.id, PILOT_SCOPE.pincode, isoDate(day))).data as any;
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.selectAddress(address.line1);
    await app.selectAddress.continueToSlot();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(day);
    const shown = await app.selectSlot.slotLabels();
    expect(shown.length, 'availability returned slots for tomorrow').toBeGreaterThan(0);
    test.info().annotations.push({ type: 'availability', description: JSON.stringify({ api: apiSlots, shown }) });
    const slot = await app.selectSlot.selectFirstAvailableSlot();
    await app.selectSlot.confirm();
    await app.summary.waitForScreen();
    expect(await app.summary.section('Scheduled For'), 'Review booking shows the checked slot').toContain(slot.split('\n')[0]);
  });

  test(...tc('CA-BKG-007'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.selectAddress(address.line1);
    await app.selectAddress.continueToSlot();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(TOMORROW());
    expect(await app.selectSlot.isConfirmEnabled(), 'Continue blocked without a slot').toBe(false);
    await app.selectSlot.confirm().catch(() => undefined); // tapping a disabled button does nothing
    expect(await app.summary.isShown(), 'Review booking not opened').toBe(false);
    expect(await app.payment.isShown(), 'no payment started').toBe(false);
    expect(await countBookingsForCustomerEmail(testCustomer.email), 'no booking created').toBe(0);
  });

  test(...tc('CA-BKG-008', '@api-driven'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow, blockingBooking }) => {
    const blocked = await blockingBooking(); // the only technician is booked for this slot
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.selectAddress(address.line1);
    await app.selectAddress.continueToSlot();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(blocked.date);
    const slot = (await app.selectSlot.slotLabels()).find((s) => s.label === blocked.label);
    test.info().annotations.push({ type: 'blocked-slot', description: `${blocked.label} on ${blocked.date.toDateString()}: ${JSON.stringify(slot)}` });
    if (slot?.available) {
      await app.selectSlot.tap(app.selectSlot.slot(blocked.label), blocked.label);
      await app.selectSlot.confirm();
    }
    await app.selectSlot.waitForText('No Technicians Available', 30_000);
    expect(await app.summary.isShown(), 'Review booking not offered').toBe(false);
    expect(await app.payment.isShown(), 'payment not offered').toBe(false);
  });

  test(...tc('CA-BKG-009', '@api-driven'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow, blockingBooking }) => {
    const blocked = await blockingBooking();
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.openService(PILOT_SCOPE.category, PILOT_SCOPE.service);
    await app.serviceDetail.bookNow();
    await app.selectAddress.waitForScreen();
    await app.selectAddress.selectAddress(address.line1);
    await app.selectAddress.continueToSlot();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(blocked.date);
    const slot = (await app.selectSlot.slotLabels()).find((s) => s.label === blocked.label);
    if (slot?.available) {
      await app.selectSlot.tap(app.selectSlot.slot(blocked.label), blocked.label);
      await app.selectSlot.confirm();
    }
    await app.selectSlot.waitForText('No Technicians Available', 30_000);
    await app.selectSlot.tapText('Choose another slot');
    await app.selectSlot.waitForScreen();
    const other = (await app.selectSlot.slotLabels()).find((s) => s.available && s.label !== blocked.label);
    if (!other) throw new Error('No other free slot on the blocked day');
    await app.selectSlot.tap(app.selectSlot.slot(other.label), other.label);
    await app.selectSlot.confirm();
    await app.summary.waitForScreen();
    expect(await app.summary.section('Scheduled For'), 'Review booking shows the new slot').toContain(other.label);
  });

  test(...tc('CA-BKG-010'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow, helptabCustomerApi }) => {
    const fan = await helptabCustomerApi.findService(PILOT_SCOPE.service);
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    const day = await bookingFlow.firstFreeDay();
    const slot = await app.goToReview({ category: PILOT_SCOPE.category, service: PILOT_SCOPE.service, addressLine1: address.line1, date: day });
    expect(await app.summary.section('Service Details')).toContain(PILOT_SCOPE.service);
    const scheduled = await app.summary.section('Scheduled For');
    expect(scheduled).toContain(slot.split('\n')[0]);
    expect(scheduled).toContain(String(day.getDate()));
    expect(await app.summary.section('Address')).toContain(address.line1);
    expect(await app.summary.isDisplayed(app.summary.contactField), 'contact shown').toBe(true);
    expect(await app.summary.section('Payment Summary')).toContain(`₹${Number((fan as any).basePrice)}`);
    // "with Edit options": schedule, address and contact must each be editable from Review booking
    expect(await app.summary.editOptionCount(), 'Edit/Change options for schedule, address, contact').toBeGreaterThanOrEqual(3);
  });

  test(...tc('CA-BKG-011'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.goToReview({ category: PILOT_SCOPE.category, service: PILOT_SCOPE.service, addressLine1: address.line1, date: await bookingFlow.firstFreeDay() });
    await app.summary.scrollToText('Contact Number', 4);
    await app.summary.enterContact('987654321'); // 9 digits
    await app.summary.proceedToPay();
    await app.driver.pause(2_000);
    expect(await app.payment.isShown(), 'Proceed to pay blocked').toBe(false);
    expect(await app.summary.isShown(), 'still on Review booking').toBe(true);
    expect(await app.summary.screenText(), 'format error shown').toMatch(/valid|10.digit|invalid/i);
    expect(await countBookingsForCustomerEmail(testCustomer.email), 'no booking/payment started').toBe(0);
  });

  test(...tc('CA-BKG-012', '@api-driven'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow, blockingBooking }) => {
    const blocked = await blockingBooking();
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.goToReview({ category: PILOT_SCOPE.category, service: PILOT_SCOPE.service, addressLine1: address.line1, date: blocked.date });
    // Edit on the schedule section
    await app.summary.editSchedule();
    await app.selectSlot.waitForScreen();
    await app.selectSlot.selectDate(blocked.date);
    const slot = (await app.selectSlot.slotLabels()).find((s) => s.label === blocked.label);
    if (slot?.available) {
      await app.selectSlot.tap(app.selectSlot.slot(blocked.label), blocked.label);
      await app.selectSlot.confirm();
    }
    await app.selectSlot.waitForText('No Technicians Available', 30_000);
    expect(await countBookingsForCustomerEmail(testCustomer.email), 'old slot not charged / no booking').toBe(0);
  });

  test(...tc('CA-BKG-013'), async ({ customerApp: app, testCustomer, authenticateCustomer, bookingFlow }) => {
    await app.onboard(testCustomer.email);
    await authenticateCustomer();
    const address = await bookingFlow.addAddress();
    await app.restart();
    await app.home.waitForScreen();
    await app.goToReview({ category: PILOT_SCOPE.category, service: PILOT_SCOPE.service, addressLine1: address.line1, date: await bookingFlow.firstFreeDay() });
    let text = await app.summary.screenText();
    await app.summary.swipeUp(); text += ' ' + (await app.summary.screenText());
    expect(text).not.toMatch(/photo|video|upload|describe (the|your) issue|issue description/i);
    const fields = await app.summary.editTexts().length;
    expect(fields, 'only the contact input').toBeLessThanOrEqual(1);
  });
});
