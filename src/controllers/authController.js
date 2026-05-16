'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../models/user');
const { revokeToken } = require('../middleware/auth');

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev-secret';
const JWT_EXPIRES_IN = () => Number(process.env.JWT_EXPIRES_IN) || 86400;

/**
 * POST /api/v1/auth/login
 * 이메일+비밀번호 검증 후 JWT 발급
 */
async function login(req, res) {
  const { email, password } = req.body;

  // 필수 항목 유효성 검사
  const details = [];
  if (!email) details.push({ field: 'email', message: '이메일을 입력해 주세요.' });
  if (!password) details.push({ field: 'password', message: '비밀번호를 입력해 주세요.' });
  if (details.length > 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: '입력값이 올바르지 않습니다.', details },
    });
  }

  const user = await userModel.findByEmail(email);

  // 사용자 미존재 또는 비밀번호 불일치 — 보안상 동일 메시지 반환
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: '이메일 또는 비밀번호가 올바르지 않습니다.' },
    });
  }

  const payload = {
    user_id: user.user_id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
  };

  const expiresIn = JWT_EXPIRES_IN();
  const access_token = jwt.sign(payload, JWT_SECRET(), { expiresIn });

  return res.status(200).json({
    success: true,
    data: {
      access_token,
      token_type: 'Bearer',
      expires_in: expiresIn,
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
      },
    },
  });
}

/**
 * POST /api/v1/auth/logout
 * 토큰을 블랙리스트에 등록하여 이후 사용 불가 처리
 */
async function logout(req, res) {
  revokeToken(req.token);
  return res.status(200).json({ success: true, data: null });
}

module.exports = { login, logout };
