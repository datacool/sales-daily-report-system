'use strict';

const db = require('../config/database');

/**
 * 같은 보고서 내 다음 seq_no 산출 (MAX + 1)
 */
async function nextSeqNo(reportId) {
  const [rows] = await db.execute(
    'SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM PLAN WHERE report_id = ?',
    [reportId],
  );
  return rows[0].next_seq;
}

/**
 * 내일 할 일 추가
 */
async function create({ reportId, content, priority }) {
  const seqNo = await nextSeqNo(reportId);
  const [result] = await db.execute(
    'INSERT INTO PLAN (report_id, seq_no, content, priority) VALUES (?, ?, ?, ?)',
    [reportId, seqNo, content, priority],
  );
  return findById(result.insertId);
}

/**
 * plan_id 로 내일 할 일 조회
 */
async function findById(planId) {
  const [rows] = await db.execute(
    'SELECT plan_id, report_id, seq_no, content, priority, created_at FROM PLAN WHERE plan_id = ?',
    [planId],
  );
  return rows[0] || null;
}

/**
 * 내일 할 일 수정
 */
async function update(planId, { content, priority }) {
  await db.execute(
    'UPDATE PLAN SET content = ?, priority = ? WHERE plan_id = ?',
    [content, priority, planId],
  );
  return findById(planId);
}

/**
 * 내일 할 일 삭제
 */
async function remove(planId) {
  await db.execute('DELETE FROM PLAN WHERE plan_id = ?', [planId]);
}

module.exports = { create, findById, update, remove };
