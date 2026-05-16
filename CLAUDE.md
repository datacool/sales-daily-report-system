# 영업 일일 보고 시스템

**버전:** 1.0  
**작성일:** 2026-05-14

---

## 시스템 개요

영업 사원이 매일 방문 고객과 업무 내용을 보고하고, 상급자가 피드백을 남기는 영업 일일 보고 시스템.

---

## 문서 목록

### 1. 요구사항 정의 & ER 다이어그램

본 CLAUDE.md 하단 [요구사항 정의](#요구사항-정의) 섹션에 직접 기재.

### 2. 화면 정의서

경로: @screen_definition.md

### 3. API 명세서

경로: @api_specification.md

### 4. 테스트 명세서

경로: @test_specification.md

---

## 요구사항 정의

### 기능 요구사항

| 번호 | 기능             | 설명                                                                 |
|----|----------------|----------------------------------------------------------------------|
| F1 | 사용자 관리        | 영업 사원 / 상급자 역할 구분. 상급자-부하 계층 구조 지원                 |
| F2 | 고객 마스터 관리   | 고객사 정보 관리. 등록·수정은 상급자만 가능                              |
| F3 | 일일 보고서 관리   | 1인 1일 1건. 상태: DRAFT → SUBMITTED → CONFIRMED                      |
| F4 | 방문 기록 관리    | 보고서당 복수 행 추가 가능. DRAFT 상태에서만 편집 가능                   |
| F5 | 과제/상담 관리    | 보고서당 복수 행. 상태: OPEN / IN_PROGRESS / CLOSED                   |
| F6 | 내일 할 일 관리   | 보고서당 복수 행. 우선순위: HIGH / MEDIUM / LOW                        |
| F7 | 댓글 기능         | 상급자만 과제/상담·내일 할 일 항목에 댓글 등록 가능. 본인 댓글만 수정·삭제 가능 |

### 비기능 요구사항

| 항목     | 내용                                           |
|--------|----------------------------------------------|
| 인증    | JWT 기반. 토큰 만료 시 재로그인 필요              |
| 권한 제어 | SALESPERSON / MANAGER 역할 기반 접근 제어       |
| 제출 조건 | 방문 기록·과제/상담·내일 할 일 각 1건 이상 있어야 제출 가능 |

---

## ER 다이어그램

```mermaid
erDiagram
    USER {
        int user_id PK
        string name
        string email
        string password_hash
        string role "SALESPERSON / MANAGER"
        string department
        int manager_id FK "상급자(자기참조)"
        datetime created_at
    }

    CUSTOMER {
        int customer_id PK
        string company_name
        string contact_name
        string phone
        string email
        string address
        string industry
        datetime created_at
        datetime updated_at
    }

    DAILY_REPORT {
        int report_id PK
        int user_id FK
        date report_date
        string status "DRAFT / SUBMITTED / CONFIRMED"
        datetime created_at
        datetime updated_at
    }

    VISIT_RECORD {
        int visit_id PK
        int report_id FK
        int customer_id FK
        int seq_no "순번"
        string visit_purpose
        text visit_content
        datetime created_at
    }

    PROBLEM {
        int problem_id PK
        int report_id FK
        int seq_no "순번"
        text content
        string status "OPEN / IN_PROGRESS / CLOSED"
        datetime created_at
    }

    PLAN {
        int plan_id PK
        int report_id FK
        int seq_no "순번"
        text content
        string priority "HIGH / MEDIUM / LOW"
        datetime created_at
    }

    COMMENT {
        int comment_id PK
        int problem_id FK "nullable"
        int plan_id FK "nullable"
        int user_id FK
        text content
        datetime created_at
        datetime updated_at
    }

    USER ||--o{ DAILY_REPORT : "작성한다"
    USER ||--o{ USER : "관리한다(상급자)"
    USER ||--o{ COMMENT : "작성한다"
    CUSTOMER ||--o{ VISIT_RECORD : "방문 기록된다"
    DAILY_REPORT ||--o{ VISIT_RECORD : "포함한다"
    DAILY_REPORT ||--o{ PROBLEM : "포함한다"
    DAILY_REPORT ||--o{ PLAN : "포함한다"
    PROBLEM ||--o{ COMMENT : "받는다"
    PLAN ||--o{ COMMENT : "받는다"
```

### 테이블 설계 포인트

| 항목 | 내용 |
|------|------|
| `USER.manager_id` | 자기참조 FK로 상급자-부하 계층 표현 |
| `DAILY_REPORT` | `(user_id, report_date)` UNIQUE 제약 → 1인 1일 1건 보장 |
| `VISIT_RECORD.seq_no` | 같은 보고서 내 방문 순번 (화면 표시 순서 제어) |
| `COMMENT` | `problem_id`, `plan_id` 중 하나만 값을 가짐 (CHECK 제약 권장) |
| `PROBLEM.status` | 미처리/처리중/해결 상태로 과제 추적 가능 |
