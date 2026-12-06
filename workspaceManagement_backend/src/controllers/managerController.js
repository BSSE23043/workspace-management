// Request handling for the manager portal.
// Each function validates the input, calls managerService, and sends JSON.

const HttpError = require('../utils/httpError');
const managerService = require('../services/managerService');
const {
  LIFECYCLE_STATES,
  cleanEmail,
  cleanText,
  isValidDate,
  teamAttendanceToCsv,
} = require('../utils/managerHelpers');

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

async function exportTeamAttendance(req, res) {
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

  const rows = await managerService.listTeamAttendanceReport(
    managerEmail,
    date
  );
  const csv = teamAttendanceToCsv(rows);
  res
    .type('text/csv')
    .set('Content-Disposition', `attachment; filename="team-attendance-${date}.csv"`)
    .send(csv);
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
  listTeamAttendance,
  exportTeamAttendance,
};
