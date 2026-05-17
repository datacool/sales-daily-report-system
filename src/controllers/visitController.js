'use strict';

const reportModel = require('../models/report');
const customerModel = require('../models/customer');
const visitModel = require('../models/visitRecord');

// 허용된 방문 목적 값
const VALID_PURPOSES = ['신규영업', '팔로업', '기타'];

/**
 * 보고서 소유권 및 DRAFT 상태를 검증하는 공통 헬퍼.
 * 조건 불충족 시 응답을 직접 보내고 null 반환.
 * 정상이면 report 객체 반환.
 */
async function guardDraftReport(req, res) {
  const reportId = Number(req.params.reportId);
  const report = await reportModel.findById(reportId);

  if (!report) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
    return null;
  }

  // 본인 보고서만 편집 가능
  if (report.user_id !== req.user.user_id) {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: '접근 권한이 없습니다.' },
    });
    return null;
  }

  // DRAFT 상태에서만 편집 가능
  if (report.status !== 'DRAFT') {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: '접근 권한이 없습니다.' },
    });
    return null;
  }

  return report;
}

/**
 * POST /api/v1/reports/:reportId/visits
 * 방문 기록 추가
 */
async function addVisit(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const { customer_id, visit_purpose, visit_content } = req.body;

  // 필드 유효성 검사
  const details = [];

  if (customer_id === undefined || customer_id === null || customer_id === '') {
    details.push({ field: 'customer_id', message: '고객사를 선택해 주세요.' });
  }
  if (!visit_purpose) {
    details.push({ field: 'visit_purpose', message: '방문 목적을 선택해 주세요.' });
  } else if (!VALID_PURPOSES.includes(visit_purpose)) {
    details.push({ field: 'visit_purpose', message: '유효하지 않은 방문 목적입니다.' });
  }
  if (!visit_content) {
    details.push({ field: 'visit_content', message: '방문 내용을 입력해 주세요.' });
  } else if (visit_content.length > 1000) {
    details.push({ field: 'visit_content', message: '방문 내용은 최대 1000자입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  // 고객사 존재 여부 확인
  const customer = await customerModel.findById(Number(customer_id));
  if (!customer) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: '입력값이 올바르지 않습니다.',
        details: [{ field: 'customer_id', message: '존재하지 않는 고객사입니다.' }],
      },
    });
  }

  const row = await visitModel.create({
    reportId: report.report_id,
    customerId: Number(customer_id),
    visitPurpose: visit_purpose,
    visitContent: visit_content,
  });

  return res.status(201).json({
    success: true,
    data: {
      visit_id: row.visit_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      customer: {
        customer_id: row.customer_id,
        company_name: row.company_name,
        contact_name: row.contact_name,
      },
      visit_purpose: row.visit_purpose,
      visit_content: row.visit_content,
      created_at: row.created_at,
    },
  });
}

/**
 * PUT /api/v1/reports/:reportId/visits/:visitId
 * 방문 기록 수정
 */
async function updateVisit(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const visitId = Number(req.params.visitId);
  const existing = await visitModel.findById(visitId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  const { customer_id, visit_purpose, visit_content } = req.body;

  const details = [];
  if (customer_id === undefined || customer_id === null || customer_id === '') {
    details.push({ field: 'customer_id', message: '고객사를 선택해 주세요.' });
  }
  if (!visit_purpose) {
    details.push({ field: 'visit_purpose', message: '방문 목적을 선택해 주세요.' });
  } else if (!VALID_PURPOSES.includes(visit_purpose)) {
    details.push({ field: 'visit_purpose', message: '유효하지 않은 방문 목적입니다.' });
  }
  if (!visit_content) {
    details.push({ field: 'visit_content', message: '방문 내용을 입력해 주세요.' });
  } else if (visit_content.length > 1000) {
    details.push({ field: 'visit_content', message: '방문 내용은 최대 1000자입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  // 고객사 존재 여부 확인
  const customer = await customerModel.findById(Number(customer_id));
  if (!customer) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: '입력값이 올바르지 않습니다.',
        details: [{ field: 'customer_id', message: '존재하지 않는 고객사입니다.' }],
      },
    });
  }

  const row = await visitModel.update(visitId, {
    customerId: Number(customer_id),
    visitPurpose: visit_purpose,
    visitContent: visit_content,
  });

  return res.status(200).json({
    success: true,
    data: {
      visit_id: row.visit_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      customer: {
        customer_id: row.customer_id,
        company_name: row.company_name,
        contact_name: row.contact_name,
      },
      visit_purpose: row.visit_purpose,
      visit_content: row.visit_content,
      created_at: row.created_at,
    },
  });
}

/**
 * DELETE /api/v1/reports/:reportId/visits/:visitId
 * 방문 기록 삭제
 */
async function deleteVisit(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const visitId = Number(req.params.visitId);
  const existing = await visitModel.findById(visitId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  await visitModel.remove(visitId);
  return res.status(200).json({ success: true, data: null });
}

module.exports = { addVisit, updateVisit, deleteVisit };
