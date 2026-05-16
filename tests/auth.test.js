'use strict';

/**
 * 인증 테스트 (AUTH-001 ~ AUTH-006)
 * test_specification.md §4 기준
 *
 * DB 없이 실행 가능하도록 userModel 을 Jest mock 으로 대체한다.
 */

process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '86400';

jest.mock('../src/models/user');

const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const userModel = require('../src/models/user');
const { blacklist } = require('../src/middleware/auth');

// 테스트용 bcrypt 해시 (Test1234!)
let PASSWORD_HASH;

beforeAll(async () => {
  PASSWORD_HASH = await bcrypt.hash('Test1234!', 10);
});

beforeEach(() => {
  // 블랙리스트 초기화
  blacklist.clear();
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// AUTH-001: 정상 로그인
// ---------------------------------------------------------------------------
describe('AUTH-001: 유효한 자격증명으로 로그인 성공', () => {
  test('200 응답, access_token 및 user 정보 반환', async () => {
    userModel.findByEmail.mockResolvedValue({
      user_id: 1,
      name: '홍길동',
      email: 'hong@test.com',
      password_hash: PASSWORD_HASH,
      role: 'SALESPERSON',
      department: '영업 1팀',
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'hong@test.com', password: 'Test1234!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.access_token).toBeDefined();
    expect(res.body.data.token_type).toBe('Bearer');
    expect(res.body.data.expires_in).toBe(86400);
    expect(res.body.data.user.email).toBe('hong@test.com');
    expect(res.body.data.user.role).toBe('SALESPERSON');
  });
});

// ---------------------------------------------------------------------------
// AUTH-002: 잘못된 비밀번호
// ---------------------------------------------------------------------------
describe('AUTH-002: 잘못된 비밀번호로 로그인 실패', () => {
  test('401 응답, UNAUTHORIZED 코드 반환', async () => {
    userModel.findByEmail.mockResolvedValue({
      user_id: 1,
      email: 'hong@test.com',
      password_hash: PASSWORD_HASH,
      role: 'SALESPERSON',
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'hong@test.com', password: 'WrongPass!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ---------------------------------------------------------------------------
// AUTH-003: 미등록 이메일
// ---------------------------------------------------------------------------
describe('AUTH-003: 미등록 이메일로 로그인 실패', () => {
  test('401 응답, UNAUTHORIZED 코드 반환', async () => {
    userModel.findByEmail.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@test.com', password: 'Test1234!' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ---------------------------------------------------------------------------
// AUTH-004: 필수 항목 누락
// ---------------------------------------------------------------------------
describe('AUTH-004: 이메일 누락 시 로그인 실패', () => {
  test('400 응답, VALIDATION_ERROR 및 field=email 반환', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ password: 'Test1234!' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('email');
  });
});

// ---------------------------------------------------------------------------
// AUTH-005: 토큰 없이 보호된 API 접근
// ---------------------------------------------------------------------------
describe('AUTH-005: 인증 토큰 없이 보호된 API 접근 실패', () => {
  test('401 응답, UNAUTHORIZED 코드 반환', async () => {
    // logout 엔드포인트는 authenticateToken 미들웨어가 걸려 있음
    const res = await request(app)
      .post('/api/v1/auth/logout');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ---------------------------------------------------------------------------
// AUTH-006: 로그아웃 후 토큰 무효화
// ---------------------------------------------------------------------------
describe('AUTH-006: 로그아웃 후 토큰 무효화', () => {
  test('로그아웃 성공 후 동일 토큰으로 재요청 시 401', async () => {
    // 유효한 토큰 직접 생성
    const token = jwt.sign(
      { user_id: 1, name: '홍길동', email: 'hong@test.com', role: 'SALESPERSON' },
      'test-secret',
      { expiresIn: 86400 },
    );

    // 1) 로그아웃
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    // 2) 블랙리스트에 등록된 토큰으로 재접근
    const retryRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(retryRes.status).toBe(401);
    expect(retryRes.body.error.code).toBe('UNAUTHORIZED');
  });
});
