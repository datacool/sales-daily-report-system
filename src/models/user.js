'use strict';

const db = require('../config/database');

/**
 * 이메일로 사용자 조회 (로그인 시 사용)
 */
async function findByEmail(email) {
  const [rows] = await db.execute(
    'SELECT user_id, name, email, password_hash, role, department, manager_id FROM `user` WHERE email = ?',
    [email],
  );
  return rows[0] || null;
}

/**
 * user_id로 사용자 조회
 */
async function findById(userId) {
  const [rows] = await db.execute(
    'SELECT user_id, name, email, role, department, manager_id, created_at FROM `user` WHERE user_id = ?',
    [userId],
  );
  return rows[0] || null;
}

module.exports = { findByEmail, findById };
