"""
일일 보고서 API 테스트 — RPT-001 ~ RPT-012
test_specification.md 참조
"""

from datetime import date

import pytest

from app.models import DailyReport, Plan, Problem, VisitRecord
from tests.conftest import auth_headers, login, make_customer, make_manager, make_user


# ──────────────────────────────────────────────────
# 공통 fixture
# ──────────────────────────────────────────────────

@pytest.fixture()
def manager(db):
    mgr = make_manager(db)
    db.commit()
    return mgr


@pytest.fixture()
def salesperson(db, manager):
    sp = make_user(db, manager_id=manager.user_id)
    db.commit()
    return sp


@pytest.fixture()
def salesperson2(db, manager):
    sp2 = make_user(db, name="이영업", email="lee@test.com", manager_id=manager.user_id)
    db.commit()
    return sp2


@pytest.fixture()
def sp_token(client, salesperson):
    return login(client, salesperson.email)


@pytest.fixture()
def mgr_token(client, manager):
    return login(client, manager.email)


@pytest.fixture()
def customer(db):
    c = make_customer(db)
    db.commit()
    return c


def _create_draft(client, token):
    resp = client.post(
        "/api/v1/reports",
        json={"report_date": str(date.today())},
        headers=auth_headers(token),
    )
    assert resp.status_code == 201
    return resp.json()["data"]


def _add_visit(client, token, report_id, customer_id):
    return client.post(
        f"/api/v1/reports/{report_id}/visits",
        json={"customer_id": customer_id, "visit_purpose": "신규영업", "visit_content": "미팅 진행"},
        headers=auth_headers(token),
    )


def _add_problem(client, token, report_id):
    return client.post(
        f"/api/v1/reports/{report_id}/problems",
        json={"content": "가격 조건 확인 필요", "status": "OPEN"},
        headers=auth_headers(token),
    )


def _add_plan(client, token, report_id):
    return client.post(
        f"/api/v1/reports/{report_id}/plans",
        json={"content": "재방문 및 견적서 제출", "priority": "HIGH"},
        headers=auth_headers(token),
    )


def _fill_report(client, token, report_id, customer_id):
    _add_visit(client, token, report_id, customer_id)
    _add_problem(client, token, report_id)
    _add_plan(client, token, report_id)


# ──────────────────────────────────────────────────
# RPT-001: 보고서 신규 생성
# ──────────────────────────────────────────────────

def test_rpt_001_create_report(client, salesperson, sp_token):
    resp = client.post(
        "/api/v1/reports",
        json={"report_date": str(date.today())},
        headers=auth_headers(sp_token),
    )
    assert resp.status_code == 201
    data = resp.json()["data"]
    assert data["status"] == "DRAFT"
    assert data["user"]["user_id"] == salesperson.user_id
    assert data["visit_records"] == []
    assert data["problems"] == []
    assert data["plans"] == []


# ──────────────────────────────────────────────────
# RPT-002: 동일 날짜 보고서 중복 생성 실패
# ──────────────────────────────────────────────────

def test_rpt_002_duplicate_report(client, salesperson, sp_token):
    _create_draft(client, sp_token)
    resp = client.post(
        "/api/v1/reports",
        json={"report_date": str(date.today())},
        headers=auth_headers(sp_token),
    )
    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "DUPLICATE_ENTRY"


# ──────────────────────────────────────────────────
# RPT-003: 영업 사원 본인 보고서만 조회
# ──────────────────────────────────────────────────

def test_rpt_003_list_own_reports_only(client, db, salesperson, salesperson2, sp_token, customer):
    # salesperson 보고서 생성
    _create_draft(client, sp_token)

    # salesperson2 보고서 직접 삽입 (다른 사람)
    r2 = DailyReport(user_id=salesperson2.user_id, report_date=date.today(), status="DRAFT")
    db.add(r2)
    db.commit()

    resp = client.get("/api/v1/reports", headers=auth_headers(sp_token))
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert all(item["user"]["user_id"] == salesperson.user_id for item in data)
    assert all(item["user"]["user_id"] != salesperson2.user_id for item in data)


# ──────────────────────────────────────────────────
# RPT-004: 상급자 팀 전체 보고서 조회
# ──────────────────────────────────────────────────

def test_rpt_004_manager_sees_all_team_reports(client, db, salesperson, salesperson2, manager, mgr_token):
    r1 = DailyReport(user_id=salesperson.user_id, report_date=date.today(), status="DRAFT")
    r2 = DailyReport(user_id=salesperson2.user_id, report_date=date.today(), status="SUBMITTED")
    db.add_all([r1, r2])
    db.commit()

    resp = client.get("/api/v1/reports", headers=auth_headers(mgr_token))
    assert resp.status_code == 200
    user_ids = {item["user"]["user_id"] for item in resp.json()["data"]}
    assert salesperson.user_id in user_ids
    assert salesperson2.user_id in user_ids


# ──────────────────────────────────────────────────
# RPT-005: status 필터 조회
# ──────────────────────────────────────────────────

def test_rpt_005_filter_by_status(client, db, salesperson, sp_token, customer):
    draft = _create_draft(client, sp_token)
    _fill_report(client, sp_token, draft["report_id"], customer.customer_id)
    client.patch(f"/api/v1/reports/{draft['report_id']}/submit", headers=auth_headers(sp_token))

    resp = client.get("/api/v1/reports?status=SUBMITTED", headers=auth_headers(sp_token))
    assert resp.status_code == 200
    items = resp.json()["data"]
    assert all(item["status"] == "SUBMITTED" for item in items)
    assert not any(item["status"] == "DRAFT" for item in items)


# ──────────────────────────────────────────────────
# RPT-006: 보고서 상세 조회 (하위 항목 포함)
# ──────────────────────────────────────────────────

def test_rpt_006_get_report_detail(client, salesperson, sp_token, customer):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _fill_report(client, sp_token, rid, customer.customer_id)

    resp = client.get(f"/api/v1/reports/{rid}", headers=auth_headers(sp_token))
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert len(data["visit_records"]) == 1
    assert len(data["problems"]) == 1
    assert len(data["plans"]) == 1
    assert "comments" in data["problems"][0]
    assert "comments" in data["plans"][0]


# ──────────────────────────────────────────────────
# RPT-007: 보고서 제출 — 정상
# ──────────────────────────────────────────────────

def test_rpt_007_submit_success(client, sp_token, customer):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _fill_report(client, sp_token, rid, customer.customer_id)

    resp = client.patch(f"/api/v1/reports/{rid}/submit", headers=auth_headers(sp_token))
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "SUBMITTED"


# ──────────────────────────────────────────────────
# RPT-008: 방문 기록 없어서 제출 실패
# ──────────────────────────────────────────────────

def test_rpt_008_submit_fail_no_visit(client, sp_token):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _add_problem(client, sp_token, rid)
    _add_plan(client, sp_token, rid)

    resp = client.patch(f"/api/v1/reports/{rid}/submit", headers=auth_headers(sp_token))
    assert resp.status_code == 400
    err = resp.json()["error"]
    assert err["code"] == "VALIDATION_ERROR"
    fields = [d["field"] for d in err["details"]]
    assert "visit_records" in fields


# ──────────────────────────────────────────────────
# RPT-009: 상급자 확인완료 처리
# ──────────────────────────────────────────────────

def test_rpt_009_confirm_by_manager(client, sp_token, mgr_token, customer):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _fill_report(client, sp_token, rid, customer.customer_id)
    client.patch(f"/api/v1/reports/{rid}/submit", headers=auth_headers(sp_token))

    resp = client.patch(f"/api/v1/reports/{rid}/confirm", headers=auth_headers(mgr_token))
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "CONFIRMED"


# ──────────────────────────────────────────────────
# RPT-010: 영업 사원 확인완료 시 권한 오류
# ──────────────────────────────────────────────────

def test_rpt_010_confirm_by_salesperson_forbidden(client, sp_token, customer):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _fill_report(client, sp_token, rid, customer.customer_id)
    client.patch(f"/api/v1/reports/{rid}/submit", headers=auth_headers(sp_token))

    resp = client.patch(f"/api/v1/reports/{rid}/confirm", headers=auth_headers(sp_token))
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"


# ──────────────────────────────────────────────────
# RPT-011: SUBMITTED 보고서 편집 불가
# ──────────────────────────────────────────────────

def test_rpt_011_edit_submitted_report_forbidden(client, sp_token, customer):
    draft = _create_draft(client, sp_token)
    rid = draft["report_id"]
    _fill_report(client, sp_token, rid, customer.customer_id)
    client.patch(f"/api/v1/reports/{rid}/submit", headers=auth_headers(sp_token))

    resp = _add_visit(client, sp_token, rid, customer.customer_id)
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"


# ──────────────────────────────────────────────────
# RPT-012: 기간 필터 조회
# ──────────────────────────────────────────────────

def test_rpt_012_filter_by_date_range(client, db, salesperson, sp_token):
    from datetime import timedelta

    today = date.today()
    old_report = DailyReport(
        user_id=salesperson.user_id,
        report_date=today - timedelta(days=40),
        status="CONFIRMED",
    )
    db.add(old_report)
    db.commit()

    _create_draft(client, sp_token)

    start = today.replace(day=1)
    resp = client.get(
        f"/api/v1/reports?start_date={start}&end_date={today}",
        headers=auth_headers(sp_token),
    )
    assert resp.status_code == 200
    items = resp.json()["data"]
    assert all(item["report_date"][:7] == str(today)[:7] for item in items)
    assert not any(item["report_date"] == str(today - timedelta(days=40)) for item in items)


# ──────────────────────────────────────────────────
# PERM-001: 다른 영업 사원 보고서 상세 접근 차단
# ──────────────────────────────────────────────────

def test_perm_001_salesperson_cannot_read_others_report(client, db, salesperson, salesperson2, sp_token):
    r2 = DailyReport(user_id=salesperson2.user_id, report_date=date.today(), status="DRAFT")
    db.add(r2)
    db.commit()

    resp = client.get(f"/api/v1/reports/{r2.report_id}", headers=auth_headers(sp_token))
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"
