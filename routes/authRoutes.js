const express = require('express');
const router = express.Router();
const {
  register,
  login,
  refreshToken,
  logout,
  getCurrentUser,
  updateProfile,
  changePassword
} = require('../controllers/authController');
const { auth, roleAuth } = require('../middleware/auth');

// Public routes
router.post('/login', login);
router.post('/refresh-token', refreshToken);

// Protected routes
router.post('/register', auth, roleAuth('admin'), register);
router.post('/logout', auth, logout);
router.get('/me', auth, getCurrentUser);
router.put('/me', auth, updateProfile);
router.put('/change-password', auth, changePassword);

module.exports = router;
