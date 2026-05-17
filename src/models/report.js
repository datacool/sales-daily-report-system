'use strict';

const db = require('../config/database');

/**
 * report_id 로 보고서 조회
 * @param {number} reportId
 * @returns {Promise<object|null>}
 */
async function findById(reportId) {
  const [rows] = await db.execute(
    'SELECT report_id, user_id, report_date, status, created_at, updated_at FROM DAILY_REPORT WHERE report_id = ?',
    [reportId],
  );
  return rows[0] || null;
}

module.exports = { findById };
