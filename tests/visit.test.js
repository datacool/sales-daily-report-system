'use strict';

/**
 * 방문 기록 테스트 (VIS-001 ~ VIS-006)
 * test_specification.md §7 기준
 *
 * DB 없이 실행 가능하도록 모든 모델을 Jest mock 으로 대체한다.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '86400';

jest.mock('../src/models/report');
jest.mock('../src/models/customer');
jest.mock('../src/models/visitRecord');

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const reportModel = require('../src/models/report');
const customerModel = require('../src/models/customer');
const visitModel = require('../src/models/visitRecord');

// 테스트용 SALESPERSON 토큰 (user_id: 1)
const salespersonToken = jwt.sign(
  { user_id: 1, name: '홍길동', email: 'hong@test.com', role: 'SALESPERSON' },
  'test-secret',
  { expiresIn: 86400 },
);

// 사전 설정: 보고서 기본 mock (DRAFT, 소유자: user_id=1)
const mockDraftReport = {
  report_id: 101,
  user_id: 1,
  report_date: '2026-05-14',
  status: 'DRAFT',
};

// 고객 mock 데이터
const mockCustomer = {
  customer_id: 10,
  company_name: '(주)ABC상사',
  contact_name: '김철수',
};

beforeEach(() => {
  jest.clearAllMocks();
  // 기본 report mock — 각 테스트에서 필요에 따라 override
  reportModel.findById.mockResolvedValue(mockDraftReport);
  // 고객 ID 10은 유효, 9999는 미등록
  customerModel.findById.mockImplementation((id) =>
    id === 10 ? Promise.resolve(mockCustomer) : Promise.resolve(null),
  );
});

// ---------------------------------------------------------------------------
// VIS-001: 방문 기록 추가 정상
// ---------------------------------------------------------------------------
describe('VIS-001: DRAFT 보고서에 방문 기록 추가 성공', () => {
  test('201 응답, seq_no=1, customer_id=10, visit_purpose=신규영업', async () => {
    visitModel.create.mockResolvedValue({
      visit_id: 201,
      report_id: 101,
      seq_no: 1,
      customer_id: 10,
      company_name: '(주)ABC상사',
      contact_name: '김철수',
      visit_purpose: '신규영업',
      visit_content: '제품 소개 미팅 진행',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .post('/api/v1/reports/101/visits')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        customer_id: 10,
        visit_purpose: '신규영업',
        visit_content: '제품 소개 미팅 진행',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.seq_no).toBe(1);
    expect(res.body.data.customer.customer_id).toBe(10);
    expect(res.body.data.visit_purpose).toBe('신규영업');
  });
});

// ---------------------------------------------------------------------------
// VIS-002: 방문 기록 2번째 추가 시 seq_no 자동 증가
// ---------------------------------------------------------------------------
describe('VIS-002: 두 번째 방문 기록 추가 시 seq_no=2', () => {
  test('201 응답, seq_no=2', async () => {
    visitModel.create.mockResolvedValue({
      visit_id: 202,
      report_id: 101,
      seq_no: 2,
      customer_id: 10,
      company_name: '(주)ABC상사',
      contact_name: '김철수',
      visit_purpose: '팔로업',
      visit_content: '계약 조건 협의',
      created_at: '2026-05-14T11:00:00.000Z',
    });

    const res = await request(app)
      .post('/api/v1/reports/101/visits')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        customer_id: 10,
        visit_purpose: '팔로업',
        visit_content: '계약 조건 협의',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.seq_no).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// VIS-003: 방문 기록 수정
// ---------------------------------------------------------------------------
describe('VIS-003: 방문 기록 수정 성공', () => {
  test('200 응답, visit_purpose=팔로업, visit_content=수정된 방문 내용', async () => {
    // 기존 방문 기록 존재 mock
    visitModel.findById.mockResolvedValue({
      visit_id: 201,
      report_id: 101,
      seq_no: 1,
      customer_id: 10,
      company_name: '(주)ABC상사',
      contact_name: '김철수',
      visit_purpose: '신규영업',
      visit_content: '제품 소개 미팅 진행',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    visitModel.update.mockResolvedValue({
      visit_id: 201,
      report_id: 101,
      seq_no: 1,
      customer_id: 10,
      company_name: '(주)ABC상사',
      contact_name: '김철수',
      visit_purpose: '팔로업',
      visit_content: '수정된 방문 내용',
      created_at: '2026-05-14T10:00:00.000Z',
    });

    const res = await request(app)
      .put('/api/v1/reports/101/visits/201')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        customer_id: 10,
        visit_purpose: '팔로업',
        visit_content: '수정된 방문 내용',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.visit_purpose).toBe('팔로업');
    expect(res.body.data.visit_content).toBe('수정된 방문 내용');
  });
});

// ---------------------------------------------------------------------------
// VIS-004: 방문 기록 삭제
// ---------------------------------------------------------------------------
describe('VIS-004: 방문 기록 삭제 성공', () => {
  test('200 응답', async () => {
    visitModel.findById.mockResolvedValue({
      visit_id: 201,
      report_id: 101,
      seq_no: 1,
      customer_id: 10,
      company_name: '(주)ABC상사',
      contact_name: '김철수',
      visit_purpose: '신규영업',
      visit_content: '제품 소개 미팅 진행',
      created_at: '2026-05-14T10:00:00.000Z',
    });
    visitModel.remove.mockResolvedValue();

    const res = await request(app)
      .delete('/api/v1/reports/101/visits/201')
      .set('Authorization', `Bearer ${salespersonToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// VIS-005: 존재하지 않는 고객사 ID로 추가 실패
// ---------------------------------------------------------------------------
describe('VIS-005: 미등록 고객사 ID로 방문 기록 추가 실패', () => {
  test('400 응답, VALIDATION_ERROR, field=customer_id', async () => {
    const res = await request(app)
      .post('/api/v1/reports/101/visits')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        customer_id: 9999,
        visit_purpose: '신규영업',
        visit_content: '내용',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('customer_id');
  });
});

// ---------------------------------------------------------------------------
// VIS-006: 방문 내용 최대 길이 초과 실패
// ---------------------------------------------------------------------------
describe('VIS-006: 방문 내용 1001자 입력 시 실패', () => {
  test('400 응답, VALIDATION_ERROR, field=visit_content', async () => {
    const longContent = 'a'.repeat(1001);

    const res = await request(app)
      .post('/api/v1/reports/101/visits')
      .set('Authorization', `Bearer ${salespersonToken}`)
      .send({
        customer_id: 10,
        visit_purpose: '신규영업',
        visit_content: longContent,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('visit_content');
  });
});
