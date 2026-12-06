// Database queries for manager requirements, milestones, and client broadcasts.

const crypto = require('crypto');
const { pool } = require('../config/db');
const { mapRequirement } = require('../utils/managerHelpers');

const DEFAULT_MILESTONES = [
  'System Architecture Sign-Off',
  'Alpha Build Release',
];

const REQUIREMENT_SELECT = `
  SELECT r.id,
         r.code,
         r.client_email,
         r.author_email,
         r.title,
         r.deadline,
         r.lifecycle_state,
         c.name AS client_name
    FROM requirements r
    LEFT JOIN users c ON c.email = r.client_email
`;

async function hydrateRequirement(row) {
  const [milestones] = await pool.execute(
    `SELECT id, title, is_completed
       FROM milestones
      WHERE requirement_id = ?`,
    [row.id]
  );

  const [broadcasts] = await pool.execute(
    `SELECT b.id, b.author_email, u.name AS author_name, b.content, b.created_at
       FROM broadcasts b
       LEFT JOIN users u ON u.email = b.author_email
      WHERE b.requirement_id = ?
      ORDER BY b.created_at DESC`,
    [row.id]
  );

  const [replies] = await pool.execute(
    `SELECT r.id, r.author_email, u.name AS author_name, r.message, r.created_at
       FROM clarification_replies r
       LEFT JOIN users u ON u.email = r.author_email
      WHERE r.requirement_id = ?
      ORDER BY r.created_at DESC`,
    [row.id]
  );

  return mapRequirement(row, milestones, broadcasts, replies);
}

async function makeRequirementCode() {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = `REQ-${Math.floor(100 + Math.random() * 900)}`;
    const [rows] = await pool.execute(
      `SELECT 1 FROM requirements WHERE code = ? LIMIT 1`,
      [code]
    );
    if (rows.length === 0) return code;
  }

  return `REQ-${Date.now().toString().slice(-6)}`;
}

async function listManagerRequirements(authorEmail) {
  const [rows] = await pool.execute(
    `${REQUIREMENT_SELECT}
      WHERE r.author_email = ?
      ORDER BY r.id DESC`,
    [authorEmail]
  );

  const result = [];
  for (const row of rows) {
    result.push(await hydrateRequirement(row));
  }
  return result;
}

async function findRequirement(id) {
  const [rows] = await pool.execute(
    `${REQUIREMENT_SELECT}
      WHERE r.id = ?
      LIMIT 1`,
    [id]
  );

  if (!rows[0]) return null;
  return hydrateRequirement(rows[0]);
}

async function createRequirement({ authorEmail, clientEmail, title, deadline }) {
  const id = crypto.randomUUID();
  const code = await makeRequirementCode();

  await pool.execute(
    `INSERT INTO requirements
       (id, code, client_email, author_email, title, deadline, lifecycle_state)
     VALUES (?, ?, ?, ?, ?, ?, 'IN_PROGRESS')`,
    [id, code, clientEmail, authorEmail, title, deadline]
  );

  for (const milestoneTitle of DEFAULT_MILESTONES) {
    await addMilestone(id, milestoneTitle);
  }

  return findRequirement(id);
}

async function updateRequirementLifecycle(id, lifecycleState) {
  await pool.execute(
    `UPDATE requirements SET lifecycle_state = ? WHERE id = ?`,
    [lifecycleState, id]
  );
  return findRequirement(id);
}

async function removeRequirement(id) {
  await pool.execute(`DELETE FROM requirements WHERE id = ?`, [id]);
}

async function addMilestone(requirementId, title) {
  await pool.execute(
    `INSERT INTO milestones (id, requirement_id, title, is_completed)
     VALUES (?, ?, ?, 0)`,
    [crypto.randomUUID(), requirementId, title]
  );
  return findRequirement(requirementId);
}

async function toggleMilestone(requirementId, milestoneId) {
  await pool.execute(
    `UPDATE milestones
        SET is_completed = IF(is_completed = 1, 0, 1)
      WHERE id = ? AND requirement_id = ?`,
    [milestoneId, requirementId]
  );
  return findRequirement(requirementId);
}

async function removeMilestone(requirementId, milestoneId) {
  await pool.execute(
    `DELETE FROM milestones WHERE id = ? AND requirement_id = ?`,
    [milestoneId, requirementId]
  );
  return findRequirement(requirementId);
}

async function publishBroadcast({ requirementId, authorEmail, content }) {
  await pool.execute(
    `INSERT INTO broadcasts (id, requirement_id, author_email, content)
     VALUES (?, ?, ?, ?)`,
    [crypto.randomUUID(), requirementId, authorEmail, content]
  );
  return findRequirement(requirementId);
}

module.exports = {
  listManagerRequirements,
  findRequirement,
  createRequirement,
  updateRequirementLifecycle,
  removeRequirement,
  addMilestone,
  toggleMilestone,
  removeMilestone,
  publishBroadcast,
};
