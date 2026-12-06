const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const taskController = require('../controllers/taskController');

const router = express.Router();

router.get('/', asyncHandler(taskController.listTasks));
router.get('/:id', asyncHandler(taskController.getTask));
router.post('/', asyncHandler(taskController.createTask));
router.patch('/:id', asyncHandler(taskController.updateTask));
router.patch('/:id/status', asyncHandler(taskController.updateTaskStatus));
router.patch('/:id/milestone-sync', asyncHandler(taskController.toggleMilestoneSync));
router.post('/:id/logs', asyncHandler(taskController.addTaskLog));

module.exports = router;
