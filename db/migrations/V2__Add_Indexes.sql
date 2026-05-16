-- ============================================================
-- V2__Add_Indexes.sql
-- 성능 최적화를 위한 인덱스 추가
-- ============================================================

-- DAILY_REPORT: 상태별 조회, 날짜 범위 조회
CREATE INDEX `idx_report_status`      ON `daily_report` (`status`);
CREATE INDEX `idx_report_date`        ON `daily_report` (`report_date`);
CREATE INDEX `idx_report_user_date`   ON `daily_report` (`user_id`, `report_date` DESC);

-- VISIT_RECORD: 보고서별 순번 정렬
CREATE INDEX `idx_visit_report_seq`   ON `visit_record` (`report_id`, `seq_no`);
CREATE INDEX `idx_visit_customer`     ON `visit_record` (`customer_id`);

-- PROBLEM: 보고서별 순번 정렬, 상태별 조회
CREATE INDEX `idx_problem_report_seq` ON `problem` (`report_id`, `seq_no`);
CREATE INDEX `idx_problem_status`     ON `problem` (`status`);

-- PLAN: 보고서별 순번 정렬, 우선순위별 조회
CREATE INDEX `idx_plan_report_seq`    ON `plan` (`report_id`, `seq_no`);
CREATE INDEX `idx_plan_priority`      ON `plan` (`priority`);

-- COMMENT: problem/plan별 댓글 조회, 작성자별 조회
CREATE INDEX `idx_comment_problem`    ON `comment` (`problem_id`);
CREATE INDEX `idx_comment_plan`       ON `comment` (`plan_id`);
CREATE INDEX `idx_comment_user`       ON `comment` (`user_id`);

-- CUSTOMER: 회사명 검색 (LIKE '%keyword%' 는 풀스캔이므로 FULLTEXT 추가)
CREATE FULLTEXT INDEX `ftidx_customer_search`
  ON `customer` (`company_name`, `contact_name`);

-- USER: 역할별 조회, 상급자별 부하 조회
CREATE INDEX `idx_user_role`       ON `user` (`role`);
CREATE INDEX `idx_user_manager`    ON `user` (`manager_id`);
