'use strict';

require('dotenv').config();

const express = require('express');
const authRouter = require('./routes/auth');
const reportsRouter = require('./routes/reports');

const app = express();

app.use(express.json());

// API 라우터
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/reports', reportsRouter);

// 404 핸들러
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: '요청한 리소스를 찾을 수 없습니다.' },
  });
});

// 전역 에러 핸들러
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: '일시적인 오류가 발생했습니다. 다시 시도해 주세요.' },
  });
});

module.exports = app;
