'use strict';

const db = require('../config/database');

/**
 * customer_id 로 고객 조회 (방문 기록 추가 시 유효성 검사에 사용)
 * @param {number} customerId
 * @returns {Promise<object|null>}
 */
async function findById(customerId) {
  const [rows] = await db.execute(
    'SELECT customer_id, company_name, contact_name FROM CUSTOMER WHERE customer_id = ?',
    [customerId],
  );
  return rows[0] || null;
}

module.exports = { findById };
