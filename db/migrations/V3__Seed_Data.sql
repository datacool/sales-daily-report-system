-- ============================================================
-- V3__Seed_Data.sql
-- 개발/테스트용 초기 데이터
-- ⚠️  DEVELOPMENT / TEST ONLY — DO NOT APPLY TO PRODUCTION
-- 비밀번호: Test1234! → bcrypt hash (cost=10)
-- ============================================================

-- ------------------------------------------------------------
-- 사용자 (테스트 명세서 §3 기준)
-- 삽입 순서: 자기참조 FK(manager_id) 제약 때문에
--            상급자(김팀장)를 먼저, 부하 직원은 이후에 삽입
-- ------------------------------------------------------------

-- [1단계] 상급자(MANAGER) 먼저 삽입
INSERT INTO `user`
  (`user_id`, `name`, `email`, `password_hash`, `role`, `department`, `manager_id`)
VALUES
  (3, '김팀장', 'manager@test.com',
   '$2b$10$ckIKXH0mQ9YSGBZckA8mKOxn7BCsghSsVj7YjalY66kkt1445ru5y',
   'MANAGER', '영업 1팀', NULL);

-- [2단계] 부하 직원(SALESPERSON) 삽입 — manager_id=3 참조 가능
INSERT INTO `user`
  (`user_id`, `name`, `email`, `password_hash`, `role`, `department`, `manager_id`)
VALUES
  (1, '홍길동', 'hong@test.com',
   '$2b$10$ckIKXH0mQ9YSGBZckA8mKOxn7BCsghSsVj7YjalY66kkt1445ru5y',
   'SALESPERSON', '영업 1팀', 3),
  (2, '이영업', 'lee@test.com',
   '$2b$10$ckIKXH0mQ9YSGBZckA8mKOxn7BCsghSsVj7YjalY66kkt1445ru5y',
   'SALESPERSON', '영업 1팀', 3);

-- AUTO_INCREMENT 오프셋을 시드 데이터 이후로 설정
ALTER TABLE `user` AUTO_INCREMENT = 100;

-- ------------------------------------------------------------
-- 고객 마스터 (테스트 명세서 §3 기준)
-- customer_id=10: (주)ABC상사
-- customer_id=11: XYZ코퍼레이션
-- ------------------------------------------------------------
INSERT INTO `customer`
  (`customer_id`, `company_name`, `contact_name`, `phone`, `email`, `address`, `industry`)
VALUES
  (10, '(주)ABC상사', '김철수', '02-1234-5678',
   'kim@abc.co.kr', '서울시 강남구 테헤란로 123', '제조업'),
  (11, 'XYZ코퍼레이션', '박영희', '031-9876-5432',
   'park@xyz.co.kr', '경기도 성남시 분당구 판교로 55', 'IT서비스');

ALTER TABLE `customer` AUTO_INCREMENT = 100;
