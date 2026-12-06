const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const salaryController = require('../controllers/salaryController');

const router = express.Router();
router.get('/', asyncHandler(salaryController.getSalaryConfig));
router.put('/company', asyncHandler(salaryController.updateCompanySalaryConfig));
router.put(
  '/employees/:userEmail',
  asyncHandler(salaryController.updateEmployeeSalaryOverride)
);
module.exports = router;
