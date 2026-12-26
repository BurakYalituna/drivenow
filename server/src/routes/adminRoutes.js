const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const s = require('../validators/schemas');
const c = require('../controllers/adminController');

// Every route below requires a logged-in administrator (RBAC)
router.use(authenticate, authorize('admin'));
const idp = validate(s.idParam, 'params');

router.get('/stats', c.dashboard);

router.get('/vehicles', c.listVehicles);
router.post('/vehicles', validate(s.vehicle), c.createVehicle);
router.put('/vehicles/:id', idp, validate(s.vehicle), c.updateVehicle);
router.patch('/vehicles/:id/status', idp, validate(s.vehicleStatus), c.setVehicleStatus);
router.get('/vehicles/:id/maintenance', idp, c.listMaintenance);
router.post('/vehicles/:id/maintenance', idp, validate(s.maintenance), c.addMaintenance);
router.patch('/vehicles/:id/maintenance/finish', idp, c.finishMaintenance);

router.get('/branches', c.listBranches);
router.post('/branches', validate(s.branch), c.createBranch);
router.put('/branches/:id', idp, validate(s.branch), c.updateBranch);
router.post('/categories', validate(s.category), c.createCategory);
router.put('/categories/:id', idp, validate(s.category), c.updateCategory);

router.get('/reservations', validate(s.reservationSearch, 'query'), c.searchReservations);
router.patch('/reservations/:id/checkout', idp, validate(s.checkOut), c.checkOut);
router.patch('/reservations/:id/checkin', idp, validate(s.checkIn), c.checkIn);
router.patch('/reservations/:id/cancel', idp, c.cancelNoShow);

module.exports = router;
