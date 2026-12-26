// Unit tests for the price rules (run with: npm test)
const test = require('node:test');
const assert = require('node:assert');
const { calculatePrice, calculateLateFee, chargeCard } = require('../src/services/pricingService');

test('FR-09: total price = days x daily rate', () => {
  assert.deepStrictEqual(calculatePrice('2026-12-22', '2026-12-25', 900), { days: 3, total: 2700 });
});

test('price works across month and year boundaries', () => {
  assert.strictEqual(calculatePrice('2026-12-30', '2027-01-02', 1200).days, 3);
});

test('FR-10: return date must be after pick-up date', () => {
  assert.throws(() => calculatePrice('2026-12-25', '2026-12-25', 900));
});

test('FR-19: late fee for each extra day', () => {
  assert.deepStrictEqual(calculateLateFee('2026-12-20', '2026-12-22', 1800), { lateDays: 2, fee: 3600 });
  assert.deepStrictEqual(calculateLateFee('2026-12-20', '2026-12-19', 1800), { lateDays: 0, fee: 0 });
});

test('payment: test decline card is rejected, others keep only last 4 digits', () => {
  assert.strictEqual(chargeCard({ cardNumber: '4000000000000002' }, 100).success, false);
  assert.deepStrictEqual(chargeCard({ cardNumber: '4242424242424242' }, 100), { success: true, last4: '4242', amount: 100 });
});
