-- ============================================================
-- V1__Initial_Schema.sql
-- 영업 일일 보고 시스템 초기 스키마
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------
-- USER
-- role: SALESPERSON / MANAGER
-- manager_id: 자기참조 FK (상급자-부하 계층)
-- ------------------------------------------------------------
CREATE TABLE `user` (
  `user_id`       INT          NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(50)  NOT NULL,
  `email`         VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role`          ENUM('SALESPERSON', 'MANAGER') NOT NULL,
  `department`    VARCHAR(100)     NULL,
  `manager_id`    INT              NULL,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_user_email` (`email`),
  CONSTRAINT `fk_user_manager`
    FOREIGN KEY (`manager_id`) REFERENCES `user` (`user_id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- CUSTOMER
-- company_name: 중복 불가
-- ------------------------------------------------------------
CREATE TABLE `customer` (
  `customer_id`   INT          NOT NULL AUTO_INCREMENT,
  `company_name`  VARCHAR(100) NOT NULL,
  `contact_name`  VARCHAR(50)  NOT NULL,
  `phone`         VARCHAR(20)  NOT NULL,
  `email`         VARCHAR(255)     NULL,
  `address`       VARCHAR(200)     NULL,
  `industry`      VARCHAR(100)     NULL,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`),
  UNIQUE KEY `uq_customer_company_name` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- DAILY_REPORT
-- status: DRAFT → SUBMITTED → CONFIRMED
-- (user_id, report_date) UNIQUE → 1인 1일 1건 보장
-- ------------------------------------------------------------
CREATE TABLE `daily_report` (
  `report_id`   INT  NOT NULL AUTO_INCREMENT,
  `user_id`     INT  NOT NULL,
  `report_date` DATE NOT NULL,
  `status`      ENUM('DRAFT', 'SUBMITTED', 'CONFIRMED') NOT NULL DEFAULT 'DRAFT',
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`report_id`),
  UNIQUE KEY `uq_user_date` (`user_id`, `report_date`),
  CONSTRAINT `fk_report_user`
    FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- VISIT_RECORD
-- seq_no: 같은 보고서 내 방문 순번 (화면 표시 순서)
-- visit_purpose: 신규영업 / 팔로업 / 기타
-- ------------------------------------------------------------
CREATE TABLE `visit_record` (
  `visit_id`      INT          NOT NULL AUTO_INCREMENT,
  `report_id`     INT          NOT NULL,
  `customer_id`   INT          NOT NULL,
  `seq_no`        INT          NOT NULL DEFAULT 1,
  `visit_purpose` ENUM('신규영업', '팔로업', '기타') NOT NULL,
  `visit_content` VARCHAR(1000) NOT NULL,
  `created_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`visit_id`),
  CONSTRAINT `fk_visit_report`
    FOREIGN KEY (`report_id`) REFERENCES `daily_report` (`report_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_visit_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `customer` (`customer_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- PROBLEM (과제/상담)
-- status: OPEN / IN_PROGRESS / CLOSED
-- ------------------------------------------------------------
CREATE TABLE `problem` (
  `problem_id` INT          NOT NULL AUTO_INCREMENT,
  `report_id`  INT          NOT NULL,
  `seq_no`     INT          NOT NULL DEFAULT 1,
  `content`    VARCHAR(1000) NOT NULL,
  `status`     ENUM('OPEN', 'IN_PROGRESS', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`problem_id`),
  CONSTRAINT `fk_problem_report`
    FOREIGN KEY (`report_id`) REFERENCES `daily_report` (`report_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- PLAN (내일 할 일)
-- priority: HIGH / MEDIUM / LOW
-- ------------------------------------------------------------
CREATE TABLE `plan` (
  `plan_id`    INT          NOT NULL AUTO_INCREMENT,
  `report_id`  INT          NOT NULL,
  `seq_no`     INT          NOT NULL DEFAULT 1,
  `content`    VARCHAR(1000) NOT NULL,
  `priority`   ENUM('HIGH', 'MEDIUM', 'LOW') NOT NULL DEFAULT 'MEDIUM',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`plan_id`),
  CONSTRAINT `fk_plan_report`
    FOREIGN KEY (`report_id`) REFERENCES `daily_report` (`report_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- COMMENT
-- problem_id / plan_id 중 하나만 값을 가짐 (CHECK 제약)
-- 상급자(MANAGER)만 등록 가능 — 애플리케이션 레이어에서 보장
-- ------------------------------------------------------------
CREATE TABLE `comment` (
  `comment_id` INT      NOT NULL AUTO_INCREMENT,
  `problem_id` INT          NULL,
  `plan_id`    INT          NULL,
  `user_id`    INT         NOT NULL,
  `content`    VARCHAR(500) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`comment_id`),
  CONSTRAINT `chk_comment_target` CHECK (
    (`problem_id` IS NOT NULL AND `plan_id` IS NULL) OR
    (`problem_id` IS NULL     AND `plan_id` IS NOT NULL)
  ),
  CONSTRAINT `fk_comment_problem`
    FOREIGN KEY (`problem_id`) REFERENCES `problem` (`problem_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_comment_plan`
    FOREIGN KEY (`plan_id`) REFERENCES `plan` (`plan_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_comment_user`
    FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
