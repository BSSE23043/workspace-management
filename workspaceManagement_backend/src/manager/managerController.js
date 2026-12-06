// Request handling for the manager portal.
// Each function validates the input, calls managerService, and sends JSON.

const HttpError = require('../utils/httpError');
const managerService = require('./managerService');
const {
  LIFECYCLE_STATES,
  cleanEmail,
  cleanText,
  isValidDate,
} = require('./managerHelpers');

// ---------------------------------------------------------------------------
// Small checks used by more than one handler
// ---------------------------------------------------------------------------

async function requireManager(email) {
  const manager = await managerService.findUser(email);
  if (!manager) {
    throw new HttpError(404, `No user found with email ${email}`);
  }
  return manager;
}

async function requireRequirement(id) {
  const requirement = await managerService.findRequirement(id);
  if (!requirement) {
    throw new HttpError(404, `Requirement ${id} was not found`);
  }
  return requirement;
}

// ---------------------------------------------------------------------------
// Requirements
// ---------------------------------------------------------------------------

async function listRequirements(req, res) {
  const authorEmail = cleanEmail(req.query.authorEmail);
  if (!authorEmail) {
    throw new HttpError(400, 'authorEmail query parameter is required');
  }

  await requireManager(authorEmail);
  const data = await managerService.listManagerRequirements(authorEmail);
  res.json({ data });
}

async function createRequirement(req, res) {
  const authorEmail = cleanEmail(req.body?.authorEmail);
  const clientEmail = cleanEmail(req.body?.clientEmail);
  const title = cleanText(req.body?.title);
  const deadline = req.body?.deadline || null;

  if (!authorEmail) throw new HttpError(400, 'authorEmail is required');
  if (!clientEmail) throw new HttpError(400, 'clientEmail is required');
  if (!title) throw new HttpError(400, 'title is required');
  if (deadline && !isValidDate(deadline)) {
    throw new HttpError(400, 'deadline must be a valid date (YYYY-MM-DD)');
  }

  await requireManager(authorEmail);

  const client = await managerService.findUser(clientEmail);
  if (!client) {
    throw new HttpError(404, `No user found with email ${clientEmail}`);
  }
  if (client.role !== 'CLIENT') {
    throw new HttpError(400, 'clientEmail must belong to a CLIENT user');
  }

  const data = await managerService.createRequirement({
    authorEmail,
    clientEmail,
    title,
    deadline,
  });

  res.status(201).json({ data });
}

async function updateRequirement(req, res) {
  const { id } = req.params;
  const lifecycleState = cleanText(req.body?.lifecycleState);

  if (!LIFECYCLE_STATES.includes(lifecycleState)) {
    throw new HttpError(
      400,
      `lifecycleState must be one of ${LIFECYCLE_STATES.join(', ')}`
    );
  }

  await requireRequirement(id);
  const data = await managerService.updateRequirementLifecycle(
    id,
    lifecycleState
  );
  res.json({ data });
}

async function removeRequirement(req, res) {
  const { id } = req.params;

  await requireRequirement(id);
  await managerService.removeRequirement(id);

  res.json({ data: { id, deleted: true } });
}

async function addMilestone(req, res) {
  const { id } = req.params;
  const title = cleanText(req.body?.title);

  if (!title) throw new HttpError(400, 'title is required');

  await requireRequirement(id);
  const data = await managerService.addMilestone(id, title);
  res.status(201).json({ data });
}

async function toggleMilestone(req, res) {
  const { id, milestoneId } = req.params;

  await requireRequirement(id);
  const data = await managerService.toggleMilestone(id, milestoneId);
  res.json({ data });
}

async function removeMilestone(req, res) {
  const { id, milestoneId } = req.params;

  await requireRequirement(id);
  const data = await managerService.removeMilestone(id, milestoneId);
  res.json({ data });
}

async function publishBroadcast(req, res) {
  const { id } = req.params;
  const authorEmail = cleanEmail(req.body?.authorEmail);
  const content = cleanText(req.body?.content);

  if (!authorEmail) throw new HttpError(400, 'authorEmail is required');
  if (!content) throw new HttpError(400, 'content is required');

  await requireManager(authorEmail);
  await requireRequirement(id);

  const data = await managerService.publishBroadcast({
    requirementId: id,
    authorEmail,
    content,
  });

  res.status(201).json({ data });
}

// ---------------------------------------------------------------------------
// Team leave requests
// ---------------------------------------------------------------------------

async function listTeamLeaves(req, res) {
  const managerEmail = cleanEmail(req.query.managerEmail);
  if (!managerEmail) {
    throw new HttpError(400, 'managerEmail query parameter is required');
  }

  await requireManager(managerEmail);
  const data = await managerService.listTeamLeaves(managerEmail);
  res.json({ data });
}

async function decideLeave(req, res, status) {
  const { id } = req.params;
  const managerEmail = cleanEmail(req.body?.managerEmail);
  const comment = cleanText(req.body?.comment);

  if (!managerEmail) {
    throw new HttpError(400, 'managerEmail is required');
  }
  if (!comment) {
    throw new HttpError(400, 'A review comment is required');
  }

  await requireManager(managerEmail);

  const leave = await managerService.findTeamLeave(id, managerEmail);
  if (!leave) {
    throw new HttpError(
      404,
      'Leave request not found for a member of this manager team'
    );
  }
  if (leave.status !== 'PENDING') {
    throw new HttpError(409, `This leave request is already ${leave.status}`);
  }

  const data = await managerService.decideLeave({
    leaveId: id,
    managerEmail,
    status,
    comment,
  });

  res.json({ data });
}

const approveLeave = (req, res) => decideLeave(req, res, 'APPROVED');
const rejectLeave = (req, res) => decideLeave(req, res, 'REJECTED');

// ---------------------------------------------------------------------------
// Team attendance
// ---------------------------------------------------------------------------

async function listTeamAttendance(req, res) {
  const managerEmail = cleanEmail(req.query.managerEmail);
  if (!managerEmail) {
    throw new HttpError(400, 'managerEmail query parameter is required');
  }

  await requireManager(managerEmail);

  let date = req.query.date;
  if (!date) {
    date = await managerService.getToday();
  } else if (!isValidDate(date)) {
    throw new HttpError(400, 'date must be a valid date (YYYY-MM-DD)');
  }

  const data = await managerService.listTeamAttendance(managerEmail, date);
  res.json({ data });
}

module.exports = {
  listRequirements,
  createRequirement,
  updateRequirement,
  removeRequirement,
  addMilestone,
  toggleMilestone,
  removeMilestone,
  publishBroadcast,
  listTeamLeaves,
  approveLeave,
  rejectLeave,
  listTeamAttendance,
};
