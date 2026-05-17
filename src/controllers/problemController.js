'use strict';

const reportModel = require('../models/report');
const problemModel = require('../models/problem');

// 허용된 과제 상태 값
const VALID_STATUSES = ['OPEN', 'IN_PROGRESS', 'CLOSED'];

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
 * POST /api/v1/reports/:reportId/problems
 * 과제/상담 추가
 */
async function addProblem(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const { content, status } = req.body;

  const details = [];
  if (!content) {
    details.push({ field: 'content', message: '내용을 입력해 주세요.' });
  } else if (content.length > 1000) {
    details.push({ field: 'content', message: '내용은 최대 1000자입니다.' });
  }
  if (!status) {
    details.push({ field: 'status', message: '상태를 선택해 주세요.' });
  } else if (!VALID_STATUSES.includes(status)) {
    details.push({ field: 'status', message: '유효하지 않은 상태 값입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  const row = await problemModel.create({
    reportId: report.report_id,
    content,
    status,
  });

  return res.status(201).json({
    success: true,
    data: {
      problem_id: row.problem_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      content: row.content,
      status: row.status,
      comments: [],
      created_at: row.created_at,
    },
  });
}

/**
 * PUT /api/v1/reports/:reportId/problems/:problemId
 * 과제/상담 수정
 */
async function updateProblem(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const problemId = Number(req.params.problemId);
  const existing = await problemModel.findById(problemId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  const { content, status } = req.body;

  const details = [];
  if (!content) {
    details.push({ field: 'content', message: '내용을 입력해 주세요.' });
  } else if (content.length > 1000) {
    details.push({ field: 'content', message: '내용은 최대 1000자입니다.' });
  }
  if (!status) {
    details.push({ field: 'status', message: '상태를 선택해 주세요.' });
  } else if (!VALID_STATUSES.includes(status)) {
    details.push({ field: 'status', message: '유효하지 않은 상태 값입니다.' });
  }

  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  const row = await problemModel.update(problemId, { content, status });

  return res.status(200).json({
    success: true,
    data: {
      problem_id: row.problem_id,
      report_id: row.report_id,
      seq_no: row.seq_no,
      content: row.content,
      status: row.status,
      comments: [],
      created_at: row.created_at,
    },
  });
}

/**
 * DELETE /api/v1/reports/:reportId/problems/:problemId
 * 과제/상담 삭제
 */
async function deleteProblem(req, res) {
  const report = await guardDraftReport(req, res);
  if (!report) return;

  const problemId = Number(req.params.problemId);
  const existing = await problemModel.findById(problemId);

  if (!existing || existing.report_id !== report.report_id) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: '리소스를 찾을 수 없습니다.' },
    });
  }

  await problemModel.remove(problemId);
  return res.status(200).json({ success: true, data: null });
}

module.exports = { addProblem, updateProblem, deleteProblem };
