const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const c = require('../controllers/userController');

router.use(authenticate);
router.get('/', c.me);
router.get('/export', c.exportData);
router.delete('/', c.deleteAccount);

module.exports = router;
