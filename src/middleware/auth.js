'use strict';

const jwt = require('jsonwebtoken');

// 로그아웃된 토큰을 보관하는 인메모리 블랙리스트
// 운영 환경에서는 Redis 등으로 교체 권장
const blacklist = new Set();

/**
 * 토큰을 블랙리스트에 추가 (로그아웃 시 호출)
 */
function revokeToken(token) {
  blacklist.add(token);
}

/**
 * JWT 검증 미들웨어
 * Authorization: Bearer <token> 헤더를 파싱하여 req.user 에 페이로드를 주입한다.
 * 토큰 없음 또는 만료 시 401 반환.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: '인증 토큰이 없습니다.' },
    });
  }

  if (blacklist.has(token)) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: '만료된 토큰입니다. 다시 로그인하세요.' },
    });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    req.user = payload;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: '유효하지 않거나 만료된 토큰입니다.' },
    });
  }
}

module.exports = { authenticateToken, revokeToken, blacklist };
