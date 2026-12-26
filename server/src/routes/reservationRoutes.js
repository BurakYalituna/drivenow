const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const c = require('../controllers/reservationController');

router.use(authenticate, authorize('customer'));

router.get('/me', c.mine);
router.post('/', validate(schemas.createReservation), c.create);
router.post('/:id/pay', validate(schemas.idParam, 'params'), validate(schemas.payReservation), c.pay);
router.patch('/:id/cancel', validate(schemas.idParam, 'params'), c.cancel);
router.post('/:id/review', validate(schemas.idParam, 'params'), validate(schemas.review), c.review);

module.exports = router;
