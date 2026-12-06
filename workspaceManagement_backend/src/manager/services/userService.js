// Simple user lookup queries shared by manager endpoints.

const { pool } = require('../../config/db');

async function findUser(email) {
  const [rows] = await pool.execute(
    `SELECT email, name, role
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

module.exports = { findUser };
