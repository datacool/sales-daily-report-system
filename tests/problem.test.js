'use strict';

/**
 * 과제/상담 테스트 (PRB-001 ~ PRB-003)
 * test_specification.md §8 기준
 *
 * DB 없이 실행 가능하도록 모든 모델을 Jest mock 으로 대체한다.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '86400';

jest.mock('../src/models/report');
jest.mock('../src/models/problem');

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const reportModel = require('../src/models/report');
const problemModel = require('../src/models/problem');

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
// PRB-001: 과제/상담 추가 정상
// ---------------------------------------------------------------------------
describe('PRB-001: 과제/상담 추가 성공', () => {
  test('201 응답, status=OPEN, comments=[]', async () => {
    problemModel.create.mockResolvedValue({
      problem_id: 301,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 가격 조건 확인 필요',
      status: 'OPEN',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .post('/api/v1/reports/101/problems')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({ content: 'ABC상사 가격 조건 확인 필요', status: 'OPEN' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('OPEN');
    expect(res.body.data.comments).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// PRB-002: 과제 상태 수정 (OPEN → IN_PROGRESS)
// ---------------------------------------------------------------------------
describe('PRB-002: 과제 상태 OPEN → IN_PROGRESS 수정 성공', () => {
  test('200 응답, status=IN_PROGRESS', async () => {
    problemModel.findById.mockResolvedValue({
      problem_id: 301,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 가격 조건 확인 필요',
      status: 'OPEN',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    problemModel.update.mockResolvedValue({
      problem_id: 301,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 가격 조건 확인 필요',
      status: 'IN_PROGRESS',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .put('/api/v1/reports/101/problems/301')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({ content: 'ABC상사 가격 조건 확인 필요', status: 'IN_PROGRESS' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('IN_PROGRESS');
  });
});

// ---------------------------------------------------------------------------
// PRB-003: 과제/상담 삭제
// ---------------------------------------------------------------------------
describe('PRB-003: 과제/상담 삭제 성공', () => {
  test('200 응답', async () => {
    problemModel.findById.mockResolvedValue({
      problem_id: 301,
      report_id: 101,
      seq_no: 1,
      content: 'ABC상사 가격 조건 확인 필요',
      status: 'OPEN',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    problemModel.remove.mockResolvedValue();

    const res = await request(app)
      .delete('/api/v1/reports/101/problems/301')
      .set('Authorization', `Bearer ${salespersonToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeNull();
  });
});
