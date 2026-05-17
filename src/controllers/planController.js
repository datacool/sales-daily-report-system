'use strict';

const reportModel = require('../models/report');
const planModel = require('../models/plan');

// 허용된 우선순위 값
const VALID_PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

/**
 * 보고서 소유권 및 DRAFT 상태를 검증하는 공통 헬퍼.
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

  if (report.user_id !== req.user.user_id) {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: '접근 권한이 없습니다.' },
    });
    return null;
  }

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
 * POST /api/v1/reports/:reportId/plans
 * 내일 할 일 추가
 */
async function addPlan(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const { content, priority } = req.body;

  const details = [];
  if (!content) {
    details.push({ field: 'content', message: '내용을 입력해 주세요.' });
  } else if (content.length > 1000) {
    details.push({ field: 'content', message: '내용은 최대 1000자입니다.' });
  }
  if (!priority) {
    details.push({ field: 'priority', message: '우선순위를 선택해 주세요.' });
  } else if (!VALID_PRIORITIES.includes(priority)) {
    details.push({ field: 'priority', message: '유효하지 않은 우선순위 값입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  const row = await planModel.create({
    reportId: report.report_id,
    content,
    priority,
  });

  return res.status(201).json({
    success: true,
    data: {
      plan_id: row.plan_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      content: row.content,
      priority: row.priority,
      comments: [],
      created_at: row.created_at,
    },
  });
}

/**
 * PUT /api/v1/reports/:reportId/plans/:planId
 * 내일 할 일 수정
 */
async function updatePlan(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const planId = Number(req.params.planId);
  const existing = await planModel.findById(planId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  const { content, priority } = req.body;

  const details = [];
  if (!content) {
    details.push({ field: 'content', message: '내용을 입력해 주세요.' });
  } else if (content.length > 1000) {
    details.push({ field: 'content', message: '내용은 최대 1000자입니다.' });
  }
  if (!priority) {
    details.push({ field: 'priority', message: '우선순위를 선택해 주세요.' });
  } else if (!VALID_PRIORITIES.includes(priority)) {
    details.push({ field: 'priority', message: '유효하지 않은 우선순위 값입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  const row = await planModel.update(planId, { content, priority });

  return res.status(200).json({
    success: true,
    data: {
      plan_id: row.plan_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      content: row.content,
      priority: row.priority,
      comments: [],
      created_at: row.created_at,
    },
  });
}

/**
 * DELETE /api/v1/reports/:reportId/plans/:planId
 * 내일 할 일 삭제
 */
async function deletePlan(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const planId = Number(req.params.planId);
  const existing = await planModel.findById(planId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  await planModel.remove(planId);
  return res.status(200).json({ success: true, data: null });
}

module.exports = { addPlan, updatePlan, deletePlan };
