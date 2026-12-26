// All input schemas in one place (Zod). Every endpoint that accepts data
// validates it here first: types, lengths and formats.
const { z } = require('zod');

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates must be in YYYY-MM-DD format.');
const id = z.coerce.number().int().positive();
const text = (min, max, label) =>
  z.string({ required_error: `${label} is required.` })
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

// Luhn check: the standard checksum used by real card numbers
function luhn(num) {
  let sum = 0;
  let double = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i]);
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

const payment = z.object({
  cardHolder: text(3, 100, 'Card holder name'),
  cardNumber: z.string().transform((s) => s.replace(/\s/g, ''))
    .refine((s) => /^\d{16}$/.test(s), 'Card number must have 16 digits.'),
    // Demo mode: any 16-digit number is accepted (no Luhn check).
  // Demo mode: only the MM/YY shape is checked, not whether the date is real.
  expiry: z.string().regex(/^\d{2}\/\d{2}$/, 'Expiry must be in MM/YY format.'),
  cvc: z.string().regex(/^\d{3}$/, 'CVC must be 3 digits.'),
});

const password = z.string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must contain a letter.')
  .regex(/\d/, 'Password must contain a number.');

module.exports = {
  idParam: z.object({ id }),

  register: z.object({
    fullName: text(3, 100, 'Full name'),
    email: z.string().email('Please enter a valid e-mail address.').max(120).transform((s) => s.toLowerCase()),
    phone: z.string().regex(/^\+?[0-9 ]{10,16}$/, 'Please enter a valid phone number.'),
    password,
    driverLicenseNo: z.string().regex(/^[A-Za-z0-9-]{5,30}$/, 'Driving license number must be 5-30 letters or digits.'),
    marketingOptIn: z.boolean().optional().default(false),
  }).strict(),

  login: z.object({
    email: z.string().email('Please enter a valid e-mail address.').max(120).transform((s) => s.toLowerCase()),
    password: z.string().min(1, 'Password is required.').max(72),
  }).strict(),

  vehicleSearch: z.object({
    branchId: id.optional(),
    categoryId: id.optional(),
    transmission: z.enum(['manual', 'automatic']).optional(),
    fuelType: z.enum(['gasoline', 'diesel', 'hybrid', 'electric']).optional(),
    maxPrice: z.coerce.number().positive().max(100000).optional(),
    startDate: dateStr.optional(),
    endDate: dateStr.optional(),
  }).refine((q) => (!q.startDate && !q.endDate) || (q.startDate && q.endDate),
    'Please choose both a pick-up and a return date.'),

  createReservation: z.object({
    vehicleId: id,
    startDate: dateStr,
    endDate: dateStr,
    returnBranchId: id,
    payment,
  }).strict(),

  payReservation: z.object({ payment }).strict(),

  review: z.object({
    rating: z.coerce.number().int().min(1, 'Rating must be 1-5.').max(5, 'Rating must be 1-5.'),
    comment: text(3, 500, 'Comment'),
  }).strict(),

  // ---------- admin ----------
  vehicle: z.object({
    categoryId: id,
    branchId: id,
    plate: z.string().regex(/^[0-9]{2} ?[A-Za-z]{1,3} ?[0-9]{2,4}$/, 'Plate must look like 58 ABC 123.')
      .transform((s) => s.toUpperCase()),
    brand: text(2, 40, 'Brand'),
    model: text(1, 40, 'Model'),
    year: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
    fuelType: z.enum(['gasoline', 'diesel', 'hybrid', 'electric']),
    transmission: z.enum(['manual', 'automatic']),
    seats: z.coerce.number().int().min(2).max(9),
    mileage: z.coerce.number().int().min(0).max(2000000),
    imageUrl: z.string().url('Image URL is not valid.').max(500).optional().or(z.literal('')),
  }).strict(),

  vehicleStatus: z.object({ status: z.enum(['available', 'inactive']) }).strict(),

  branch: z.object({
    name: text(2, 80, 'Branch name'),
    city: text(2, 50, 'City'),
    address: text(5, 200, 'Address'),
    phone: z.string().regex(/^\+?[0-9 ]{10,16}$/, 'Please enter a valid phone number.'),
    isActive: z.boolean().optional().default(true),
  }).strict(),

  category: z.object({
    name: text(2, 40, 'Category name'),
    dailyRate: z.coerce.number().positive('Daily rate must be positive.').max(100000),
  }).strict(),

  checkOut: z.object({ pickupMileage: z.coerce.number().int().min(0).max(2000000) }).strict(),

  checkIn: z.object({
    returnMileage: z.coerce.number().int().min(0).max(2000000),
    returnDate: dateStr.optional(),
  }).strict(),

  maintenance: z.object({
    serviceDate: dateStr,
    description: text(3, 500, 'Description'),
    cost: z.coerce.number().min(0).max(1000000),
  }).strict(),

  reservationSearch: z.object({
    q: z.string().max(60).optional(),
    status: z.enum(['pending', 'confirmed', 'active', 'completed', 'cancelled']).optional(),
    date: dateStr.optional(),
  }),
};
