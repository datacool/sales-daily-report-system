'use strict';

const db = require('../config/database');

/**
 * 같은 보고서 내 다음 seq_no 산출 (MAX + 1)
 */
async function nextSeqNo(reportId) {
  const [rows] = await db.execute(
    'SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM PROBLEM WHERE report_id = ?',
    [reportId],
  );
  return rows[0].next_seq;
}

/**
 * 과제/상담 추가
 */
async function create({ reportId, content, status }) {
  const seqNo = await nextSeqNo(reportId);
  const [result] = await db.execute(
    'INSERT INTO PROBLEM (report_id, seq_no, content, status) VALUES (?, ?, ?, ?)',
    [reportId, seqNo, content, status],
  );
  return findById(result.insertId);
}

/**
 * problem_id 로 과제/상담 조회
 */
async function findById(problemId) {
  const [rows] = await db.execute(
    'SELECT problem_id, report_id, seq_no, content, status, created_at FROM PROBLEM WHERE problem_id = ?',
    [problemId],
  );
  return rows[0] || null;
}

/**
 * 과제/상담 수정
 */
async function update(problemId, { content, status }) {
  await db.execute(
    'UPDATE PROBLEM SET content = ?, status = ? WHERE problem_id = ?',
    [content, status, problemId],
  );
  return findById(problemId);
}

/**
 * 과제/상담 삭제
 */
async function remove(problemId) {
  await db.execute('DELETE FROM PROBLEM WHERE problem_id = ?', [problemId]);
}

module.exports = { create, findById, update, remove };
