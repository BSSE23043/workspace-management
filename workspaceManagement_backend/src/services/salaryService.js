const { pool } = require('../config/db');
const crypto = require('crypto');

const toApiConfig = (rows) => {
  const companyWide = {};
  const overrides = {};
  for (const r of rows) {
    const cfg = {
      baseSalary: Number(r.base_salary),
      workingDaysPerPeriod: r.working_days_per_month,
      deductionPerAbsentDay: Number(r.rate_absent),
    };
    if (r.user_email) {
      overrides[r.user_email] = cfg;
    } else {
      Object.assign(companyWide, cfg);
    }
  }
  return { companyWide, overrides };
};

const findUserByEmail = async (email) => {
  const [rows] = await pool.execute(
    `SELECT email, name, role, company_id, is_active
       FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  return rows[0] || null;
};

const loadSalaryConfig = async (companyId) => {
  const [rows] = await pool.execute(
    `SELECT user_email, base_salary, working_days_per_month, rate_absent
       FROM salary_configs WHERE company_id = ?`,
    [companyId]
  );
  return toApiConfig(rows);
};

const saveSalaryConfig = async ({ companyId, userEmail = null, config }) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [existingRows] = await connection.execute(
      `SELECT id FROM salary_configs
        WHERE company_id = ? AND user_email <=> ?
        LIMIT 1 FOR UPDATE`,
      [companyId, userEmail]
    );

    if (existingRows.length > 0) {
      await connection.execute(
        `UPDATE salary_configs
            SET base_salary = ?, working_days_per_month = ?, rate_absent = ?
          WHERE id = ?`,
        [
          config.baseSalary,
          config.workingDaysPerPeriod,
          config.deductionPerAbsentDay,
          existingRows[0].id,
        ]
      );
    } else {
      await connection.execute(
        `INSERT INTO salary_configs
          (id, company_id, user_email, base_salary, working_days_per_month, rate_absent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          companyId,
          userEmail,
          config.baseSalary,
          config.workingDaysPerPeriod,
          config.deductionPerAbsentDay,
        ]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return loadSalaryConfig(companyId);
};

module.exports = { findUserByEmail, loadSalaryConfig, saveSalaryConfig };
