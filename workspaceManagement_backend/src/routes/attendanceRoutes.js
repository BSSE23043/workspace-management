const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const asyncHandler = require('../utils/asyncHandler');
const attendanceController = require('../controllers/attendanceController');

// Ensure the uploads directory exists.
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'selfies');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Multer config: store selfie images under uploads/selfies/ with a unique filename.
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `selfie-${uniqueSuffix}${ext}`);
  },
});
const upload = multer({ storage });

const router = express.Router();
router.get('/company', asyncHandler(attendanceController.listCompanyAttendance));
router.post(
  '/company/non-attendance',
  asyncHandler(attendanceController.markAttendanceAsNonAttendance)
);
router.get('/photos/:attendanceId', asyncHandler(attendanceController.getAttendancePhoto));
router.get('/status', asyncHandler(attendanceController.getStatus));
router.post('/check-in', asyncHandler(attendanceController.checkIn));
router.post('/check-out', asyncHandler(attendanceController.checkOut));
router.post(
  '/check-in/selfie',
  upload.single('selfie'),
  asyncHandler(attendanceController.checkInWithSelfie)
);
router.post(
  '/check-out/selfie',
  upload.single('selfie'),
  asyncHandler(attendanceController.checkOutWithSelfie)
);
router.get('/', asyncHandler(attendanceController.listMyAttendance));
module.exports = router;
