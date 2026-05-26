-- ============================================================
-- V2__Add_Indexes.sql
-- 성능 최적화를 위한 인덱스 추가
--
-- [주의] InnoDB는 FOREIGN KEY 선언 시 대상 컬럼에 인덱스가 없으면
--        자동으로 인덱스를 생성합니다(V1의 FK 제약에서 이미 생성됨).
--        따라서 단일 FK 컬럼 인덱스는 아래에서 제외하였습니다.
--        (idx_visit_customer, idx_comment_problem, idx_comment_plan,
--         idx_comment_user, idx_user_manager → FK 자동 인덱스와 중복)
-- ============================================================

-- DAILY_REPORT: 상태별 조회, 날짜 범위 단독 조회
-- (user_id, report_date) 복합 인덱스는 V1의 UNIQUE KEY uq_user_date 가 담당
CREATE INDEX `idx_report_status` ON `daily_report` (`status`);
CREATE INDEX `idx_report_date`   ON `daily_report` (`report_date`);

-- VISIT_RECORD: 보고서별 순번 정렬 (복합 인덱스 — FK 자동 인덱스 대체)
CREATE INDEX `idx_visit_report_seq`   ON `visit_record` (`report_id`, `seq_no`);

-- PROBLEM: 보고서별 순번 정렬 (복합), 상태별 조회
CREATE INDEX `idx_problem_report_seq` ON `problem` (`report_id`, `seq_no`);
CREATE INDEX `idx_problem_status`     ON `problem` (`status`);

-- PLAN: 보고서별 순번 정렬 (복합), 우선순위별 조회
CREATE INDEX `idx_plan_report_seq`    ON `plan` (`report_id`, `seq_no`);
CREATE INDEX `idx_plan_priority`      ON `plan` (`priority`);

-- CUSTOMER: LIKE '%keyword%' 는 B-Tree 풀스캔이므로 FULLTEXT 인덱스로 대체
CREATE FULLTEXT INDEX `ftidx_customer_search`
  ON `customer` (`company_name`, `contact_name`);

-- USER: 역할별 조회 (상급자별 부하 조회는 fk_user_manager 자동 인덱스 사용)
CREATE INDEX `idx_user_role` ON `user` (`role`);
