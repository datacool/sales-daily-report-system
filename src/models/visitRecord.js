'use strict';

const db = require('../config/database');

/**
 * 같은 보고서 내 다음 seq_no 산출 (MAX + 1)
 * 기존 행이 없으면 1 반환.
 */
async function nextSeqNo(reportId) {
  const [rows] = await db.execute(
    'SELECT COALESCE(MAX(seq_no), 0) + 1 AS next_seq FROM VISIT_RECORD WHERE report_id = ?',
    [reportId],
  );
  return rows[0].next_seq;
}

/**
 * 방문 기록 추가
 */
async function create({ reportId, customerId, visitPurpose, visitContent }) {
  const seqNo = await nextSeqNo(reportId);
  const [result] = await db.execute(
    'INSERT INTO VISIT_RECORD (report_id, customer_id, seq_no, visit_purpose, visit_content) VALUES (?, ?, ?, ?, ?)',
    [reportId, customerId, seqNo, visitPurpose, visitContent],
  );
  return findById(result.insertId);
}

/**
 * visit_id + report_id 로 방문 기록 조회 (소속 보고서 확인 포함)
 */
async function findById(visitId) {
  const [rows] = await db.execute(
    `SELECT vr.visit_id, vr.report_id, vr.seq_no, vr.visit_purpose, vr.visit_content,
            vr.created_at, c.customer_id, c.company_name, c.contact_name
     FROM VISIT_RECORD vr
     JOIN CUSTOMER c ON c.customer_id = vr.customer_id
     WHERE vr.visit_id = ?`,
    [visitId],
  );
  return rows[0] || null;
}

/**
 * 방문 기록 수정
 */
async function update(visitId, { customerId, visitPurpose, visitContent }) {
  await db.execute(
    'UPDATE VISIT_RECORD SET customer_id = ?, visit_purpose = ?, visit_content = ? WHERE visit_id = ?',
    [customerId, visitPurpose, visitContent, visitId],
  );
  return findById(visitId);
}

/**
 * 방문 기록 삭제
 */
async function remove(visitId) {
  await db.execute('DELETE FROM VISIT_RECORD WHERE visit_id = ?', [visitId]);
}

module.exports = { create, findById, update, remove };
