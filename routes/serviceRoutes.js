const express = require('express');
const router = express.Router();
const {
  getAllServices,
  getActiveServices,
  getByCategory,
  getServiceById,
  createService,
  updateService,
  toggleServiceStatus,
  deleteService,
  getClothTypes
} = require('../controllers/serviceController');
const { auth, roleAuth } = require('../middleware/auth');

router.use(auth);

router.get('/', getAllServices);
router.get('/active', getActiveServices);
router.get('/cloth-types', getClothTypes);
router.get('/category/:category', getByCategory);
router.get('/:id', getServiceById);
router.post('/', roleAuth('admin', 'manager'), createService);
router.put('/:id', roleAuth('admin', 'manager'), updateService);
router.patch('/:id/toggle', roleAuth('admin', 'manager'), toggleServiceStatus);
router.delete('/:id', roleAuth('admin'), deleteService);

module.exports = router;
