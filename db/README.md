# DB 마이그레이션

영업 일일 보고 시스템의 데이터베이스 스키마 및 마이그레이션 파일입니다.  
[Flyway](https://flywaydb.org/) 명명 규칙을 따릅니다.

## 디렉토리 구조

```
db/
├── migrations/
│   ├── V1__Initial_Schema.sql   # 전체 테이블 DDL
│   ├── V2__Add_Indexes.sql      # 성능 최적화 인덱스
│   └── V3__Seed_Data.sql        # 개발/테스트용 초기 데이터
└── README.md
```

## ER 다이어그램 요약

```
USER ──< DAILY_REPORT ──< VISIT_RECORD >── CUSTOMER
                     ──< PROBLEM      ──< COMMENT
                     ──< PLAN         ──< COMMENT
USER (self-ref: manager_id)
USER ──< COMMENT
```

## 테이블 목록

| 테이블        | 설명                     | 주요 제약                               |
|-------------|--------------------------|---------------------------------------|
| `user`      | 사용자 (영업 사원/상급자)  | email UNIQUE, manager_id 자기참조 FK   |
| `customer`  | 고객 마스터               | company_name UNIQUE                   |
| `daily_report` | 일일 보고서            | (user_id, report_date) UNIQUE         |
| `visit_record` | 방문 기록              | seq_no로 표시 순서 제어                 |
| `problem`   | 과제/상담                 | status: OPEN/IN_PROGRESS/CLOSED       |
| `plan`      | 내일 할 일               | priority: HIGH/MEDIUM/LOW             |
| `comment`   | 댓글                     | CHECK: problem_id XOR plan_id         |

## Flyway 설정

`flyway.conf` 또는 `application.yml` 에 아래 설정을 추가하세요.

```properties
# flyway.conf
flyway.url=jdbc:mysql://localhost:3306/sales_report?useSSL=false&serverTimezone=UTC
flyway.user=your_db_user
flyway.password=your_db_password
flyway.locations=filesystem:db/migrations
flyway.baselineOnMigrate=true
```

```yaml
# application.yml (Spring Boot)
spring:
  flyway:
    enabled: true
    locations: classpath:db/migrations
    baseline-on-migrate: true
```

## 마이그레이션 실행

```bash
# Flyway CLI
flyway -url=jdbc:mysql://localhost:3306/sales_report \
       -user=root -password=secret \
       -locations=filesystem:db/migrations \
       migrate

# Maven
mvn flyway:migrate

# Gradle
./gradlew flywayMigrate
```

## 테스트 데이터 (V3 시드)

| user_id | 이름   | 이메일              | 역할         | 비밀번호    |
|---------|------|---------------------|------------|-----------|
| 1       | 홍길동 | hong@test.com       | SALESPERSON | Test1234! |
| 2       | 이영업 | lee@test.com        | SALESPERSON | Test1234! |
| 3       | 김팀장 | manager@test.com    | MANAGER     | Test1234! |

| customer_id | 회사명         | 담당자 |
|-------------|--------------|------|
| 10          | (주)ABC상사   | 김철수 |
| 11          | XYZ코퍼레이션  | 박영희 |

## 설계 포인트

- **1인 1일 1건**: `daily_report(user_id, report_date)` UNIQUE 제약
- **상급자 계층**: `user.manager_id` 자기참조 FK
- **댓글 대상 XOR**: `comment` 테이블 CHECK 제약으로 `problem_id`/`plan_id` 중 하나만 허용
- **CASCADE 전략**: 보고서 삭제 시 하위 visit_record/problem/plan/comment 도 연쇄 삭제
- **시드 데이터 분리**: V3는 개발/테스트 환경에서만 적용 (운영 배포 시 제외)
