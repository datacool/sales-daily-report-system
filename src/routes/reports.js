'use strict';

const { Router } = require('express');
const { authenticateToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { addVisit, updateVisit, deleteVisit } = require('../controllers/visitController');
const { addProblem, updateProblem, deleteProblem } = require('../controllers/problemController');
const { addPlan, updatePlan, deletePlan } = require('../controllers/planController');

const router = Router();

// 모든 보고서 서브라우트는 인증 필요
router.use(authenticateToken);

// ---------------------------------------------------------------------------
// 방문 기록 (Visit Records) - SALESPERSON 전용
// ---------------------------------------------------------------------------
router.post('/:reportId/visits', requireRole('SALESPERSON'), addVisit);
router.put('/:reportId/visits/:visitId', requireRole('SALESPERSON'), updateVisit);
router.delete('/:reportId/visits/:visitId', requireRole('SALESPERSON'), deleteVisit);

// ---------------------------------------------------------------------------
// 과제/상담 (Problems) - SALESPERSON 전용
// ---------------------------------------------------------------------------
router.post('/:reportId/problems', requireRole('SALESPERSON'), addProblem);
router.put('/:reportId/problems/:problemId', requireRole('SALESPERSON'), updateProblem);
router.delete('/:reportId/problems/:problemId', requireRole('SALESPERSON'), deleteProblem);

// ---------------------------------------------------------------------------
// 내일 할 일 (Plans) - SALESPERSON 전용
// ---------------------------------------------------------------------------
router.post('/:reportId/plans', requireRole('SALESPERSON'), addPlan);
router.put('/:reportId/plans/:planId', requireRole('SALESPERSON'), updatePlan);
router.delete('/:reportId/plans/:planId', requireRole('SALESPERSON'), deletePlan);

module.exports = router;
