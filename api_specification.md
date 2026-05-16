# 영업 일일 보고 시스템 API 명세서

**버전:** 1.0  
**작성일:** 2026-05-14  
**Base URL:** `https://api.sales-report.example.com/api/v1`

---

## 목차

1. [공통 사항](#1-공통-사항)
2. [인증 API](#2-인증-api)
3. [대시보드 API](#3-대시보드-api)
4. [일일 보고서 API](#4-일일-보고서-api)
5. [방문 기록 API](#5-방문-기록-api)
6. [과제/상담 API](#6-과제상담-api)
7. [내일 할 일 API](#7-내일-할-일-api)
8. [댓글 API](#8-댓글-api)
9. [고객 마스터 API](#9-고객-마스터-api)
10. [사용자 관리 API](#10-사용자-관리-api)

---

## 1. 공통 사항

### 인증

모든 API (로그인 제외)는 요청 헤더에 JWT 토큰을 포함해야 합니다.

```
Authorization: Bearer {access_token}
```

### 공통 응답 구조

**성공**
```json
{
  "success": true,
  "data": { ... }
}
```

**목록 조회 성공**
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

**실패**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "입력값이 올바르지 않습니다.",
    "details": [
      { "field": "email", "message": "이메일 형식이 올바르지 않습니다." }
    ]
  }
}
```

### HTTP 상태 코드

| 코드 | 의미                              |
|-----|----------------------------------|
| 200 | 성공                              |
| 201 | 생성 성공                         |
| 400 | 잘못된 요청 (유효성 검사 실패 등)   |
| 401 | 인증 실패 (토큰 없음 또는 만료)     |
| 403 | 권한 없음                         |
| 404 | 리소스 없음                       |
| 409 | 충돌 (중복 데이터 등)              |
| 500 | 서버 오류                         |

### 공통 에러 코드

| 에러 코드              | 설명                        |
|----------------------|-----------------------------|
| `UNAUTHORIZED`       | 인증 토큰 없음 또는 만료       |
| `FORBIDDEN`          | 접근 권한 없음               |
| `NOT_FOUND`          | 리소스를 찾을 수 없음         |
| `VALIDATION_ERROR`   | 입력값 유효성 검사 실패        |
| `DUPLICATE_ENTRY`    | 중복 데이터                  |
| `INVALID_STATUS`     | 허용되지 않는 상태 전이       |
| `INTERNAL_ERROR`     | 서버 내부 오류               |

---

## 2. 인증 API

### 2-1. 로그인

```
POST /auth/login
```

**Request Body**

| 필드명   | 타입   | 필수 | 설명   |
|---------|------|-----|------|
| email    | string | ○ | 이메일 |
| password | string | ○ | 비밀번호 |

```json
{
  "email": "hong@example.com",
  "password": "P@ssw0rd!"
}
```

**Response `200`**

```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "Bearer",
    "expires_in": 86400,
    "user": {
      "user_id": 1,
      "name": "홍길동",
      "email": "hong@example.com",
      "role": "SALESPERSON",
      "department": "영업 1팀"
    }
  }
}
```

**Response `401`**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "이메일 또는 비밀번호가 올바르지 않습니다."
  }
}
```

---

### 2-2. 로그아웃

```
POST /auth/logout
```

**Response `200`**
```json
{
  "success": true,
  "data": null
}
```

---

## 3. 대시보드 API

### 3-1. 대시보드 통계 조회

```
GET /dashboard
```

**Response `200` (영업 사원)**

```json
{
  "success": true,
  "data": {
    "monthly_report_count": 22,
    "unsubmitted_dates": ["2026-05-10", "2026-05-11"],
    "recent_reports": [
      {
        "report_id": 101,
        "report_date": "2026-05-14",
        "status": "DRAFT"
      },
      {
        "report_id": 100,
        "report_date": "2026-05-13",
        "status": "SUBMITTED"
      }
    ]
  }
}
```

**Response `200` (상급자)**

```json
{
  "success": true,
  "data": {
    "team_report_today": {
      "submitted": 5,
      "total": 8
    },
    "unread_comment_requests": 3,
    "recent_reports": [
      {
        "report_id": 101,
        "report_date": "2026-05-14",
        "user_name": "홍길동",
        "status": "SUBMITTED"
      }
    ]
  }
}
```

---

## 4. 일일 보고서 API

### 4-1. 보고서 목록 조회

```
GET /reports
```

**Query Parameters**

| 파라미터명   | 타입   | 필수 | 기본값     | 설명                                     |
|------------|------|-----|----------|----------------------------------------|
| start_date | date | -  | 당월 1일   | 조회 시작일 (YYYY-MM-DD)                  |
| end_date   | date | -  | 오늘      | 조회 종료일 (YYYY-MM-DD)                  |
| status     | string | - | -        | `DRAFT` / `SUBMITTED` / `CONFIRMED`    |
| user_id    | int  | -  | -        | 담당자 ID (상급자만 사용 가능)             |
| page       | int  | -  | 1        | 페이지 번호                              |
| per_page   | int  | -  | 20       | 페이지당 건수 (최대 100)                  |

**Response `200`**

```json
{
  "success": true,
  "data": [
    {
      "report_id": 101,
      "report_date": "2026-05-14",
      "status": "DRAFT",
      "user": {
        "user_id": 1,
        "name": "홍길동"
      },
      "created_at": "2026-05-14T09:00:00Z",
      "updated_at": "2026-05-14T15:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 45,
    "total_pages": 3
  }
}
```

---

### 4-2. 보고서 상세 조회

```
GET /reports/{report_id}
```

**Path Parameters**

| 파라미터명   | 타입 | 설명       |
|------------|-----|----------|
| report_id  | int | 보고서 ID  |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "report_id": 101,
    "report_date": "2026-05-14",
    "status": "SUBMITTED",
    "user": {
      "user_id": 1,
      "name": "홍길동",
      "department": "영업 1팀"
    },
    "visit_records": [
      {
        "visit_id": 201,
        "seq_no": 1,
        "customer": {
          "customer_id": 10,
          "company_name": "(주)ABC상사",
          "contact_name": "김철수"
        },
        "visit_purpose": "신규영업",
        "visit_content": "제품 소개 미팅 진행. 다음 주 재방문 예정.",
        "created_at": "2026-05-14T10:00:00Z"
      }
    ],
    "problems": [
      {
        "problem_id": 301,
        "seq_no": 1,
        "content": "ABC상사 가격 조건 최종 확인 필요",
        "status": "OPEN",
        "comments": [
          {
            "comment_id": 401,
            "user": {
              "user_id": 2,
              "name": "김팀장"
            },
            "content": "영업팀 가격 정책 문서 참고하여 진행하세요.",
            "created_at": "2026-05-14T18:30:00Z",
            "updated_at": "2026-05-14T18:30:00Z"
          }
        ],
        "created_at": "2026-05-14T10:00:00Z"
      }
    ],
    "plans": [
      {
        "plan_id": 501,
        "seq_no": 1,
        "content": "ABC상사 재방문 및 견적서 제출",
        "priority": "HIGH",
        "comments": [],
        "created_at": "2026-05-14T10:00:00Z"
      }
    ],
    "created_at": "2026-05-14T09:00:00Z",
    "updated_at": "2026-05-14T16:00:00Z"
  }
}
```

---

### 4-3. 보고서 신규 생성

```
POST /reports
```

**권한:** 영업 사원

**Request Body**

| 필드명       | 타입   | 필수 | 설명                                  |
|------------|------|-----|-------------------------------------|
| report_date | date | ○  | 보고 일자 (YYYY-MM-DD). 당일만 허용     |

```json
{
  "report_date": "2026-05-14"
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "report_id": 101,
    "report_date": "2026-05-14",
    "status": "DRAFT",
    "user": {
      "user_id": 1,
      "name": "홍길동"
    },
    "visit_records": [],
    "problems": [],
    "plans": [],
    "created_at": "2026-05-14T09:00:00Z",
    "updated_at": "2026-05-14T09:00:00Z"
  }
}
```

**Response `409`**
```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_ENTRY",
    "message": "해당 날짜의 보고서가 이미 존재합니다."
  }
}
```

---

### 4-4. 보고서 제출

```
PATCH /reports/{report_id}/submit
```

**권한:** 영업 사원 (본인 보고서만)

> 방문 기록, 과제/상담, 내일 할 일이 각 1건 이상 있어야 제출 가능합니다.

**Response `200`**

```json
{
  "success": true,
  "data": {
    "report_id": 101,
    "status": "SUBMITTED",
    "updated_at": "2026-05-14T17:00:00Z"
  }
}
```

**Response `400`**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "제출 조건을 충족하지 않습니다.",
    "details": [
      { "field": "visit_records", "message": "방문 기록을 1건 이상 입력해 주세요." }
    ]
  }
}
```

---

### 4-5. 보고서 확인완료 처리

```
PATCH /reports/{report_id}/confirm
```

**권한:** 상급자

**Response `200`**

```json
{
  "success": true,
  "data": {
    "report_id": 101,
    "status": "CONFIRMED",
    "updated_at": "2026-05-14T18:00:00Z"
  }
}
```

---

## 5. 방문 기록 API

### 5-1. 방문 기록 추가

```
POST /reports/{report_id}/visits
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명          | 타입   | 필수 | 설명                              |
|---------------|------|-----|----------------------------------|
| customer_id    | int  | ○  | 고객사 ID                         |
| visit_purpose  | string | ○ | `신규영업` / `팔로업` / `기타`     |
| visit_content  | string | ○ | 방문 내용 (최대 1000자)            |

```json
{
  "customer_id": 10,
  "visit_purpose": "신규영업",
  "visit_content": "제품 소개 미팅 진행. 다음 주 재방문 예정."
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "visit_id": 201,
    "report_id": 101,
    "seq_no": 1,
    "customer": {
      "customer_id": 10,
      "company_name": "(주)ABC상사",
      "contact_name": "김철수"
    },
    "visit_purpose": "신규영업",
    "visit_content": "제품 소개 미팅 진행. 다음 주 재방문 예정.",
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 5-2. 방문 기록 수정

```
PUT /reports/{report_id}/visits/{visit_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명          | 타입   | 필수 | 설명                           |
|---------------|------|-----|-------------------------------|
| customer_id    | int  | ○  | 고객사 ID                      |
| visit_purpose  | string | ○ | `신규영업` / `팔로업` / `기타`  |
| visit_content  | string | ○ | 방문 내용 (최대 1000자)         |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "visit_id": 201,
    "report_id": 101,
    "seq_no": 1,
    "customer": {
      "customer_id": 10,
      "company_name": "(주)ABC상사",
      "contact_name": "김철수"
    },
    "visit_purpose": "팔로업",
    "visit_content": "수정된 방문 내용.",
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 5-3. 방문 기록 삭제

```
DELETE /reports/{report_id}/visits/{visit_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Response `200`**

```json
{
  "success": true,
  "data": null
}
```

---

## 6. 과제/상담 API

### 6-1. 과제/상담 추가

```
POST /reports/{report_id}/problems
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명   | 타입   | 필수 | 설명                            |
|--------|------|-----|-------------------------------|
| content | string | ○ | 내용 (최대 1000자)               |
| status  | string | ○ | `OPEN` / `IN_PROGRESS` / `CLOSED` |

```json
{
  "content": "ABC상사 가격 조건 최종 확인 필요",
  "status": "OPEN"
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "problem_id": 301,
    "report_id": 101,
    "seq_no": 1,
    "content": "ABC상사 가격 조건 최종 확인 필요",
    "status": "OPEN",
    "comments": [],
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 6-2. 과제/상담 수정

```
PUT /reports/{report_id}/problems/{problem_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명   | 타입   | 필수 | 설명                             |
|--------|------|-----|--------------------------------|
| content | string | ○ | 내용 (최대 1000자)                |
| status  | string | ○ | `OPEN` / `IN_PROGRESS` / `CLOSED` |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "problem_id": 301,
    "report_id": 101,
    "seq_no": 1,
    "content": "ABC상사 가격 조건 최종 확인 필요",
    "status": "IN_PROGRESS",
    "comments": [],
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 6-3. 과제/상담 삭제

```
DELETE /reports/{report_id}/problems/{problem_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Response `200`**

```json
{
  "success": true,
  "data": null
}
```

---

## 7. 내일 할 일 API

### 7-1. 내일 할 일 추가

```
POST /reports/{report_id}/plans
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명     | 타입   | 필수 | 설명                       |
|----------|------|-----|--------------------------|
| content   | string | ○ | 내용 (최대 1000자)          |
| priority  | string | ○ | `HIGH` / `MEDIUM` / `LOW` |

```json
{
  "content": "ABC상사 재방문 및 견적서 제출",
  "priority": "HIGH"
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "plan_id": 501,
    "report_id": 101,
    "seq_no": 1,
    "content": "ABC상사 재방문 및 견적서 제출",
    "priority": "HIGH",
    "comments": [],
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 7-2. 내일 할 일 수정

```
PUT /reports/{report_id}/plans/{plan_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Request Body**

| 필드명    | 타입   | 필수 | 설명                       |
|---------|------|-----|--------------------------|
| content  | string | ○ | 내용 (최대 1000자)          |
| priority | string | ○ | `HIGH` / `MEDIUM` / `LOW` |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "plan_id": 501,
    "report_id": 101,
    "seq_no": 1,
    "content": "ABC상사 재방문 및 견적서 제출",
    "priority": "MEDIUM",
    "comments": [],
    "created_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 7-3. 내일 할 일 삭제

```
DELETE /reports/{report_id}/plans/{plan_id}
```

**권한:** 영업 사원 (본인의 DRAFT 보고서만)

**Response `200`**

```json
{
  "success": true,
  "data": null
}
```

---

## 8. 댓글 API

### 8-1. 과제/상담에 댓글 등록

```
POST /reports/{report_id}/problems/{problem_id}/comments
```

**권한:** 상급자

**Request Body**

| 필드명   | 타입   | 필수 | 설명              |
|--------|------|-----|-----------------|
| content | string | ○ | 댓글 내용 (최대 500자) |

```json
{
  "content": "영업팀 가격 정책 문서 참고하여 진행하세요."
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "comment_id": 401,
    "problem_id": 301,
    "plan_id": null,
    "user": {
      "user_id": 2,
      "name": "김팀장"
    },
    "content": "영업팀 가격 정책 문서 참고하여 진행하세요.",
    "created_at": "2026-05-14T18:30:00Z",
    "updated_at": "2026-05-14T18:30:00Z"
  }
}
```

---

### 8-2. 내일 할 일에 댓글 등록

```
POST /reports/{report_id}/plans/{plan_id}/comments
```

**권한:** 상급자

**Request Body**

| 필드명   | 타입   | 필수 | 설명               |
|--------|------|-----|------------------|
| content | string | ○ | 댓글 내용 (최대 500자) |

```json
{
  "content": "견적서 제출 전 팀장 검토 받고 제출하세요."
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "comment_id": 402,
    "problem_id": null,
    "plan_id": 501,
    "user": {
      "user_id": 2,
      "name": "김팀장"
    },
    "content": "견적서 제출 전 팀장 검토 받고 제출하세요.",
    "created_at": "2026-05-14T18:35:00Z",
    "updated_at": "2026-05-14T18:35:00Z"
  }
}
```

---

### 8-3. 댓글 수정

```
PUT /comments/{comment_id}
```

**권한:** 상급자 (본인 댓글만)

**Request Body**

| 필드명   | 타입   | 필수 | 설명              |
|--------|------|-----|-----------------|
| content | string | ○ | 댓글 내용 (최대 500자) |

**Response `200`**

```json
{
  "success": true,
  "data": {
    "comment_id": 401,
    "content": "수정된 댓글 내용입니다.",
    "updated_at": "2026-05-14T19:00:00Z"
  }
}
```

---

### 8-4. 댓글 삭제

```
DELETE /comments/{comment_id}
```

**권한:** 상급자 (본인 댓글만)

**Response `200`**

```json
{
  "success": true,
  "data": null
}
```

---

## 9. 고객 마스터 API

### 9-1. 고객 목록 조회

```
GET /customers
```

**Query Parameters**

| 파라미터명 | 타입   | 필수 | 설명              |
|---------|------|-----|-----------------|
| keyword | string | - | 회사명 또는 담당자명 검색 |
| industry | string | - | 업종 필터         |
| page    | int  | -  | 페이지 번호 (기본: 1)  |
| per_page | int | -  | 페이지당 건수 (기본: 20) |

**Response `200`**

```json
{
  "success": true,
  "data": [
    {
      "customer_id": 10,
      "company_name": "(주)ABC상사",
      "contact_name": "김철수",
      "phone": "02-1234-5678",
      "email": "kim@abc.co.kr",
      "industry": "제조업",
      "created_at": "2026-01-10T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 80,
    "total_pages": 4
  }
}
```

---

### 9-2. 고객 상세 조회

```
GET /customers/{customer_id}
```

**Response `200`**

```json
{
  "success": true,
  "data": {
    "customer_id": 10,
    "company_name": "(주)ABC상사",
    "contact_name": "김철수",
    "phone": "02-1234-5678",
    "email": "kim@abc.co.kr",
    "address": "서울시 강남구 테헤란로 123",
    "industry": "제조업",
    "created_at": "2026-01-10T00:00:00Z",
    "updated_at": "2026-03-15T00:00:00Z"
  }
}
```

---

### 9-3. 고객 등록

```
POST /customers
```

**권한:** 상급자

**Request Body**

| 필드명        | 타입   | 필수 | 설명             |
|-------------|------|-----|----------------|
| company_name | string | ○ | 회사명 (최대 100자, 중복 불가) |
| contact_name | string | ○ | 담당자명 (최대 50자) |
| phone        | string | ○ | 연락처           |
| email        | string | - | 이메일           |
| address      | string | - | 주소 (최대 200자)  |
| industry     | string | - | 업종            |

```json
{
  "company_name": "(주)NEW상사",
  "contact_name": "이영수",
  "phone": "02-9999-8888",
  "email": "lee@new.co.kr",
  "address": "서울시 서초구 반포대로 55",
  "industry": "IT서비스"
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "customer_id": 11,
    "company_name": "(주)NEW상사",
    "contact_name": "이영수",
    "phone": "02-9999-8888",
    "email": "lee@new.co.kr",
    "address": "서울시 서초구 반포대로 55",
    "industry": "IT서비스",
    "created_at": "2026-05-14T10:00:00Z",
    "updated_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 9-4. 고객 수정

```
PUT /customers/{customer_id}
```

**권한:** 상급자

**Request Body** — 9-3과 동일

**Response `200`** — 9-3 data 구조와 동일

---

## 10. 사용자 관리 API

### 10-1. 사용자 목록 조회

```
GET /users
```

**권한:** 상급자

**Query Parameters**

| 파라미터명 | 타입   | 필수 | 설명              |
|---------|------|-----|-----------------|
| role    | string | - | `SALESPERSON` / `MANAGER` |
| page    | int  | -  | 페이지 번호 (기본: 1) |
| per_page | int | -  | 페이지당 건수 (기본: 20) |

**Response `200`**

```json
{
  "success": true,
  "data": [
    {
      "user_id": 1,
      "name": "홍길동",
      "email": "hong@example.com",
      "role": "SALESPERSON",
      "department": "영업 1팀",
      "manager": {
        "user_id": 2,
        "name": "김팀장"
      },
      "created_at": "2026-01-01T00:00:00Z"
    },
    {
      "user_id": 2,
      "name": "김팀장",
      "email": "kim@example.com",
      "role": "MANAGER",
      "department": "영업 1팀",
      "manager": null,
      "created_at": "2026-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 10,
    "total_pages": 1
  }
}
```

---

### 10-2. 사용자 상세 조회

```
GET /users/{user_id}
```

**권한:** 상급자 (본인 정보는 모든 역할 조회 가능)

**Response `200`**

```json
{
  "success": true,
  "data": {
    "user_id": 1,
    "name": "홍길동",
    "email": "hong@example.com",
    "role": "SALESPERSON",
    "department": "영업 1팀",
    "manager": {
      "user_id": 2,
      "name": "김팀장"
    },
    "created_at": "2026-01-01T00:00:00Z",
    "updated_at": "2026-03-01T00:00:00Z"
  }
}
```

---

### 10-3. 사용자 등록

```
POST /users
```

**권한:** 상급자

**Request Body**

| 필드명     | 타입   | 필수 | 설명                          |
|----------|------|-----|------------------------------|
| name      | string | ○ | 이름 (최대 50자)               |
| email     | string | ○ | 이메일 (중복 불가)              |
| password  | string | ○ | 비밀번호 (8자 이상, 영문+숫자+특수문자) |
| role      | string | ○ | `SALESPERSON` / `MANAGER`    |
| department | string | - | 부서 (최대 100자)              |
| manager_id | int  | - | 상급자 user_id                |

```json
{
  "name": "박영업",
  "email": "park@example.com",
  "password": "P@ssw0rd!",
  "role": "SALESPERSON",
  "department": "영업 1팀",
  "manager_id": 2
}
```

**Response `201`**

```json
{
  "success": true,
  "data": {
    "user_id": 3,
    "name": "박영업",
    "email": "park@example.com",
    "role": "SALESPERSON",
    "department": "영업 1팀",
    "manager": {
      "user_id": 2,
      "name": "김팀장"
    },
    "created_at": "2026-05-14T10:00:00Z",
    "updated_at": "2026-05-14T10:00:00Z"
  }
}
```

---

### 10-4. 사용자 수정

```
PUT /users/{user_id}
```

**권한:** 상급자

**Request Body** — password 제외하고 10-3과 동일

> 비밀번호 변경은 별도 엔드포인트(`PATCH /users/{user_id}/password`)로 분리 권장

**Response `200`** — 10-3 data 구조와 동일

---

## API 엔드포인트 요약

| 메서드   | 엔드포인트                                              | 설명             | 권한         |
|--------|------------------------------------------------------|----------------|------------|
| POST   | `/auth/login`                                        | 로그인            | 전체         |
| POST   | `/auth/logout`                                       | 로그아웃           | 인증 사용자   |
| GET    | `/dashboard`                                         | 대시보드 통계 조회   | 인증 사용자   |
| GET    | `/reports`                                           | 보고서 목록 조회    | 인증 사용자   |
| POST   | `/reports`                                           | 보고서 생성        | 영업 사원    |
| GET    | `/reports/{report_id}`                               | 보고서 상세 조회   | 인증 사용자   |
| PATCH  | `/reports/{report_id}/submit`                        | 보고서 제출        | 영업 사원    |
| PATCH  | `/reports/{report_id}/confirm`                       | 보고서 확인완료     | 상급자       |
| POST   | `/reports/{report_id}/visits`                        | 방문 기록 추가     | 영업 사원    |
| PUT    | `/reports/{report_id}/visits/{visit_id}`             | 방문 기록 수정     | 영업 사원    |
| DELETE | `/reports/{report_id}/visits/{visit_id}`             | 방문 기록 삭제     | 영업 사원    |
| POST   | `/reports/{report_id}/problems`                      | 과제/상담 추가     | 영업 사원    |
| PUT    | `/reports/{report_id}/problems/{problem_id}`         | 과제/상담 수정     | 영업 사원    |
| DELETE | `/reports/{report_id}/problems/{problem_id}`         | 과제/상담 삭제     | 영업 사원    |
| POST   | `/reports/{report_id}/plans`                         | 내일 할 일 추가   | 영업 사원    |
| PUT    | `/reports/{report_id}/plans/{plan_id}`               | 내일 할 일 수정   | 영업 사원    |
| DELETE | `/reports/{report_id}/plans/{plan_id}`               | 내일 할 일 삭제   | 영업 사원    |
| POST   | `/reports/{report_id}/problems/{problem_id}/comments` | 과제에 댓글 등록  | 상급자       |
| POST   | `/reports/{report_id}/plans/{plan_id}/comments`       | 계획에 댓글 등록  | 상급자       |
| PUT    | `/comments/{comment_id}`                             | 댓글 수정        | 상급자(본인)  |
| DELETE | `/comments/{comment_id}`                             | 댓글 삭제        | 상급자(본인)  |
| GET    | `/customers`                                         | 고객 목록 조회    | 인증 사용자   |
| GET    | `/customers/{customer_id}`                           | 고객 상세 조회    | 인증 사용자   |
| POST   | `/customers`                                         | 고객 등록        | 상급자       |
| PUT    | `/customers/{customer_id}`                           | 고객 수정        | 상급자       |
| GET    | `/users`                                             | 사용자 목록 조회  | 상급자       |
| GET    | `/users/{user_id}`                                   | 사용자 상세 조회  | 상급자/본인   |
| POST   | `/users`                                             | 사용자 등록      | 상급자       |
| PUT    | `/users/{user_id}`                                   | 사용자 수정      | 상급자       |
