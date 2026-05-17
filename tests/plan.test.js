'use strict';

/**
 * 내일 할 일 테스트 (PLN-001 ~ PLN-003)
 * test_specification.md §9 기준
 *
 * DB 없이 실행 가능하도록 모든 모델을 Jest mock 으로 대체한다.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '86400';

jest.mock('../src/models/report');
jest.mock('../src/models/plan');

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const reportModel = require('../src/models/report');
const planModel = require('../src/models/plan');

// 테스트용 SALESPERSON 토큰 (user_id: 1)
const salespersonToken = jwt.sign(
  { user_id: 1, name: '홍길동', email: 'hong@test.com', role: 'SALESPERSON' },
  'test-secret',
  { expiresIn: 86400 },
);

const mockDraftReport = {
  report_id: 101,
  user_id: 1,
  report_date: '2026-05-14',
  status: 'DRAFT',
};

beforeEach(() => {
  jest.clearAllMocks();
  reportModel.findById.mockResolvedValue(mockDraftReport);
});

// ---------------------------------------------------------------------------
// PLN-001: 내일 할 일 추가 정상
// ---------------------------------------------------------------------------
describe('PLN-001: 내일 할 일 추가 성공', () => {
  test('201 응답, priority=HIGH, comments=[]', async () => {
    planModel.create.mockResolvedValue({
      plan_id: 501,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 재방문 및 견적서 제출',
      priority: 'HIGH',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .post('/api/v1/reports/101/plans')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({ content: 'ABC상사 재방문 및 견적서 제출', priority: 'HIGH' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.priority).toBe('HIGH');
    expect(res.body.data.comments).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// PLN-002: 내일 할 일 우선순위 수정 (HIGH → MEDIUM)
// ---------------------------------------------------------------------------
describe('PLN-002: 내일 할 일 우선순위 HIGH → MEDIUM 수정 성공', () => {
  test('200 응답, priority=MEDIUM', async () => {
    planModel.findById.mockResolvedValue({
      plan_id: 501,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 재방문 및 견적서 제출',
      priority: 'HIGH',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    planModel.update.mockResolvedValue({
      plan_id: 501,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 재방문 및 견적서 제출',
      priority: 'MEDIUM',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .put('/api/v1/reports/101/plans/501')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({ content: 'ABC상사 재방문 및 견적서 제출', priority: 'MEDIUM' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.priority).toBe('MEDIUM');
  });
});

// ---------------------------------------------------------------------------
// PLN-003: 내일 할 일 삭제
// ---------------------------------------------------------------------------
describe('PLN-003: 내일 할 일 삭제 성공', () => {
  test('200 응답', async () => {
    planModel.findById.mockResolvedValue({
      plan_id: 501,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 재방문 및 견적서 제출',
      priority: 'HIGH',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    planModel.remove.mockResolvedValue();

    const res = await request(app)
      .delete('/api/v1/reports/101/plans/501')
      .set('Authorization', `Bearer ${salespersonToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeNull();
  });
});
