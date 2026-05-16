'use strict';

const ROLES = {
  SALESPERSON: 'SALESPERSON',
  MANAGER: 'MANAGER',
};

/**
 * 역할 검사 미들웨어 팩토리
 * authenticateToken 이후에 사용해야 한다 (req.user 필요).
 *
 * @param {...string} allowedRoles - 접근 허용 역할 목록
 * @returns Express 미들웨어
 *
 * 사용 예:
 *   router.post('/customers', authenticateToken, requireRole('MANAGER'), handler)
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: '접근 권한이 없습니다.' },
      });
    }

    next();
  };
}

module.exports = { requireRole, ROLES };
