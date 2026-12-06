// Every manager-only endpoint is listed here.
// Base path: /api/manager

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('./managerController');

const router = express.Router();

// Requirements
router.get('/requirements', asyncHandler(controller.listRequirements));
router.post('/requirements', asyncHandler(controller.createRequirement));
router.patch('/requirements/:id', asyncHandler(controller.updateRequirement));
router.delete('/requirements/:id', asyncHandler(controller.removeRequirement));

// Milestones
router.post(
  '/requirements/:id/milestones',
  asyncHandler(controller.addMilestone)
);
router.patch(
  '/requirements/:id/milestones/:milestoneId',
  asyncHandler(controller.toggleMilestone)
);
router.delete(
  '/requirements/:id/milestones/:milestoneId',
  asyncHandler(controller.removeMilestone)
);

// Client broadcasts
router.post(
  '/requirements/:id/broadcasts',
  asyncHandler(controller.publishBroadcast)
);

// Team leave requests
router.get('/leaves', asyncHandler(controller.listTeamLeaves));
router.patch('/leaves/:id/approve', asyncHandler(controller.approveLeave));
router.patch('/leaves/:id/reject', asyncHandler(controller.rejectLeave));

// Team attendance
router.get('/attendance', asyncHandler(controller.listTeamAttendance));

module.exports = router;
