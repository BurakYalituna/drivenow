// Pure price rules (no database) so they are easy to unit test.
const { daysBetween } = require('../utils/dates');

// FR-09: total = number of rental days x daily rate of the category
function calculatePrice(startDate, endDate, dailyRate) {
  const days = daysBetween(startDate, endDate);
  if (days < 1) throw new Error('Rental must be at least one day.');
  return { days, total: Math.round(days * dailyRate * 100) / 100 };
}

// FR-19: extra fee for every day the car is returned late
function calculateLateFee(plannedEndDate, actualReturnDate, dailyRate) {
  const lateDays = Math.max(0, daysBetween(plannedEndDate, actualReturnDate));
  return { lateDays, fee: Math.round(lateDays * dailyRate * 100) / 100 };
}

// Simulated payment provider. No real money is charged and the card
// number is never stored, only the last 4 digits.
// Test card 4000 0000 0000 0002 is always declined (like Stripe test cards).
function chargeCard(card, amount) {
  if (card.cardNumber === '4000000000000002') {
    return { success: false, reason: 'Your card was declined by the bank.' };
  }
  return { success: true, last4: card.cardNumber.slice(-4), amount };
}

module.exports = { calculatePrice, calculateLateFee, chargeCard };
