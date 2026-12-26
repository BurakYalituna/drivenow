const router = require('express').Router();
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const c = require('../controllers/vehicleController');

router.get('/vehicles', validate(schemas.vehicleSearch, 'query'), c.search);
router.get('/vehicles/:id', validate(schemas.idParam, 'params'), c.getById);
router.get('/branches', c.branches);
router.get('/categories', c.categories);

module.exports = router;
