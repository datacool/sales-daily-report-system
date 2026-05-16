from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.auth import get_current_user, require_manager
from app.database import get_db
from app.models.customer import Customer
from app.models.report import DailyReport, Plan, Problem, VisitRecord
from app.models.user import User
from app.schemas.report import (
    PlanCreateRequest,
    ProblemCreateRequest,
    ReportCreateRequest,
    ReportDetail,
    ReportListItem,
    VisitCreateRequest,
)

router = APIRouter(prefix="/reports", tags=["reports"])

# ---------- helpers ----------

def _get_report_or_404(report_id: int, db: Session) -> DailyReport:
    report = db.get(DailyReport, report_id)
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "보고서를 찾을 수 없습니다."},
        )
    return report


def _assert_owner_or_manager(report: DailyReport, current_user: User) -> None:
    if current_user.role == "MANAGER":
        return
    if report.user_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "접근 권한이 없습니다."},
        )


def _assert_draft_and_owner(report: DailyReport, current_user: User) -> None:
    if report.user_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "본인의 보고서만 수정할 수 있습니다."},
        )
    if report.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "DRAFT 상태의 보고서만 편집할 수 있습니다."},
        )


def _next_seq_no(db: Session, model, report_id: int) -> int:
    result = db.execute(
        select(func.coalesce(func.max(model.seq_no), 0)).where(model.report_id == report_id)
    ).scalar()
    return result + 1


def _load_report_detail(report_id: int, db: Session) -> DailyReport:
    stmt = (
        select(DailyReport)
        .where(DailyReport.report_id == report_id)
        .options(
            selectinload(DailyReport.user),
            selectinload(DailyReport.visit_records).selectinload(VisitRecord.customer),
            selectinload(DailyReport.problems).selectinload(Problem.comments).selectinload(
                __import__("app.models.comment", fromlist=["Comment"]).Comment.user
            ),
            selectinload(DailyReport.plans).selectinload(Plan.comments).selectinload(
                __import__("app.models.comment", fromlist=["Comment"]).Comment.user
            ),
        )
    )
    report = db.execute(stmt).scalar_one_or_none()
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "보고서를 찾을 수 없습니다."},
        )
    return report


# ---------- POST /reports ----------

@router.post("", status_code=status.HTTP_201_CREATED)
def create_report(
    body: ReportCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "SALESPERSON":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "영업 사원만 보고서를 생성할 수 있습니다."},
        )
    existing = (
        db.query(DailyReport)
        .filter(DailyReport.user_id == current_user.user_id, DailyReport.report_date == body.report_date)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DUPLICATE_ENTRY", "message": "해당 날짜의 보고서가 이미 존재합니다."},
        )
    report = DailyReport(user_id=current_user.user_id, report_date=body.report_date, status="DRAFT")
    db.add(report)
    db.commit()
    db.refresh(report)
    report = _load_report_detail(report.report_id, db)
    return {"success": True, "data": ReportDetail.model_validate(report).model_dump()}


# ---------- GET /reports ----------

@router.get("", status_code=status.HTTP_200_OK)
def list_reports(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    report_status: str | None = Query(default=None, alias="status"),
    user_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import date as date_cls
    import calendar

    today = date_cls.today()
    default_start = today.replace(day=1)

    q = db.query(DailyReport).options(selectinload(DailyReport.user))

    if current_user.role == "SALESPERSON":
        q = q.filter(DailyReport.user_id == current_user.user_id)
    else:
        # MANAGER: 팀원 전체 (자신의 부하 직원)
        if user_id is not None:
            q = q.filter(DailyReport.user_id == user_id)
        else:
            subordinate_ids = [
                u.user_id
                for u in db.query(User).filter(User.manager_id == current_user.user_id).all()
            ]
            subordinate_ids.append(current_user.user_id)
            q = q.filter(DailyReport.user_id.in_(subordinate_ids))

    q = q.filter(DailyReport.report_date >= (start_date or default_start))
    q = q.filter(DailyReport.report_date <= (end_date or today))

    if report_status:
        q = q.filter(DailyReport.status == report_status)

    total = q.count()
    reports = q.order_by(DailyReport.report_date.desc()).offset((page - 1) * per_page).limit(per_page).all()

    import math
    return {
        "success": True,
        "data": [ReportListItem.model_validate(r).model_dump() for r in reports],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total": total,
            "total_pages": math.ceil(total / per_page) if total else 0,
        },
    }


# ---------- GET /reports/{id} ----------

@router.get("/{report_id}", status_code=status.HTTP_200_OK)
def get_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _load_report_detail(report_id, db)
    _assert_owner_or_manager(report, current_user)
    return {"success": True, "data": ReportDetail.model_validate(report).model_dump()}


# ---------- PATCH /reports/{id}/submit ----------

@router.patch("/{report_id}/submit", status_code=status.HTTP_200_OK)
def submit_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)

    if report.user_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "본인의 보고서만 제출할 수 있습니다."},
        )
    if report.status != "DRAFT":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_STATUS", "message": "DRAFT 상태의 보고서만 제출할 수 있습니다."},
        )

    # 제출 조건 검증
    errors = []
    visit_count = db.query(VisitRecord).filter(VisitRecord.report_id == report_id).count()
    problem_count = db.query(Problem).filter(Problem.report_id == report_id).count()
    plan_count = db.query(Plan).filter(Plan.report_id == report_id).count()

    if visit_count < 1:
        errors.append({"field": "visit_records", "message": "방문 기록을 1건 이상 입력해 주세요."})
    if problem_count < 1:
        errors.append({"field": "problems", "message": "과제/상담을 1건 이상 입력해 주세요."})
    if plan_count < 1:
        errors.append({"field": "plans", "message": "내일 할 일을 1건 이상 입력해 주세요."})

    if errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": "제출 조건을 충족하지 않습니다.", "details": errors},
        )

    report.status = "SUBMITTED"
    db.commit()
    db.refresh(report)
    return {"success": True, "data": {"report_id": report.report_id, "status": report.status, "updated_at": report.updated_at}}


# ---------- PATCH /reports/{id}/confirm ----------

@router.patch("/{report_id}/confirm", status_code=status.HTTP_200_OK)
def confirm_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_manager),
):
    report = _get_report_or_404(report_id, db)

    if report.status != "SUBMITTED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_STATUS", "message": "SUBMITTED 상태의 보고서만 확인완료 처리할 수 있습니다."},
        )

    report.status = "CONFIRMED"
    db.commit()
    db.refresh(report)
    return {"success": True, "data": {"report_id": report.report_id, "status": report.status, "updated_at": report.updated_at}}


# ---------- POST /reports/{id}/visits ----------

@router.post("/{report_id}/visits", status_code=status.HTTP_201_CREATED)
def add_visit(
    report_id: int,
    body: VisitCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    customer = db.get(Customer, body.customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": "입력값이 올바르지 않습니다.", "details": [{"field": "customer_id", "message": "존재하지 않는 고객사입니다."}]},
        )

    visit = VisitRecord(
        report_id=report_id,
        customer_id=body.customer_id,
        seq_no=_next_seq_no(db, VisitRecord, report_id),
        visit_purpose=body.visit_purpose,
        visit_content=body.visit_content,
    )
    db.add(visit)
    db.commit()
    db.refresh(visit)

    return {
        "success": True,
        "data": {
            "visit_id": visit.visit_id,
            "report_id": visit.report_id,
            "seq_no": visit.seq_no,
            "customer": {"customer_id": customer.customer_id, "company_name": customer.company_name, "contact_name": customer.contact_name},
            "visit_purpose": visit.visit_purpose,
            "visit_content": visit.visit_content,
            "created_at": visit.created_at,
        },
    }


# ---------- PUT /reports/{id}/visits/{visit_id} ----------

@router.put("/{report_id}/visits/{visit_id}", status_code=status.HTTP_200_OK)
def update_visit(
    report_id: int,
    visit_id: int,
    body: VisitCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    visit = db.get(VisitRecord, visit_id)
    if visit is None or visit.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "방문 기록을 찾을 수 없습니다."})

    customer = db.get(Customer, body.customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": "입력값이 올바르지 않습니다.", "details": [{"field": "customer_id", "message": "존재하지 않는 고객사입니다."}]},
        )

    visit.customer_id = body.customer_id
    visit.visit_purpose = body.visit_purpose
    visit.visit_content = body.visit_content
    db.commit()
    db.refresh(visit)

    return {
        "success": True,
        "data": {
            "visit_id": visit.visit_id,
            "report_id": visit.report_id,
            "seq_no": visit.seq_no,
            "customer": {"customer_id": customer.customer_id, "company_name": customer.company_name, "contact_name": customer.contact_name},
            "visit_purpose": visit.visit_purpose,
            "visit_content": visit.visit_content,
            "created_at": visit.created_at,
        },
    }


# ---------- DELETE /reports/{id}/visits/{visit_id} ----------

@router.delete("/{report_id}/visits/{visit_id}", status_code=status.HTTP_200_OK)
def delete_visit(
    report_id: int,
    visit_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    visit = db.get(VisitRecord, visit_id)
    if visit is None or visit.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "방문 기록을 찾을 수 없습니다."})

    db.delete(visit)
    db.commit()
    return {"success": True, "data": None}


# ---------- POST /reports/{id}/problems ----------

@router.post("/{report_id}/problems", status_code=status.HTTP_201_CREATED)
def add_problem(
    report_id: int,
    body: ProblemCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    problem = Problem(
        report_id=report_id,
        seq_no=_next_seq_no(db, Problem, report_id),
        content=body.content,
        status=body.status,
    )
    db.add(problem)
    db.commit()
    db.refresh(problem)
    return {"success": True, "data": {"problem_id": problem.problem_id, "report_id": problem.report_id, "seq_no": problem.seq_no, "content": problem.content, "status": problem.status, "comments": [], "created_at": problem.created_at}}


# ---------- PUT /reports/{id}/problems/{problem_id} ----------

@router.put("/{report_id}/problems/{problem_id}", status_code=status.HTTP_200_OK)
def update_problem(
    report_id: int,
    problem_id: int,
    body: ProblemCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    problem = db.get(Problem, problem_id)
    if problem is None or problem.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "과제/상담을 찾을 수 없습니다."})

    problem.content = body.content
    problem.status = body.status
    db.commit()
    db.refresh(problem)
    return {"success": True, "data": {"problem_id": problem.problem_id, "report_id": problem.report_id, "seq_no": problem.seq_no, "content": problem.content, "status": problem.status, "comments": [], "created_at": problem.created_at}}


# ---------- DELETE /reports/{id}/problems/{problem_id} ----------

@router.delete("/{report_id}/problems/{problem_id}", status_code=status.HTTP_200_OK)
def delete_problem(
    report_id: int,
    problem_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    problem = db.get(Problem, problem_id)
    if problem is None or problem.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "과제/상담을 찾을 수 없습니다."})

    db.delete(problem)
    db.commit()
    return {"success": True, "data": None}


# ---------- POST /reports/{id}/plans ----------

@router.post("/{report_id}/plans", status_code=status.HTTP_201_CREATED)
def add_plan(
    report_id: int,
    body: PlanCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    plan = Plan(
        report_id=report_id,
        seq_no=_next_seq_no(db, Plan, report_id),
        content=body.content,
        priority=body.priority,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return {"success": True, "data": {"plan_id": plan.plan_id, "report_id": plan.report_id, "seq_no": plan.seq_no, "content": plan.content, "priority": plan.priority, "comments": [], "created_at": plan.created_at}}


# ---------- PUT /reports/{id}/plans/{plan_id} ----------

@router.put("/{report_id}/plans/{plan_id}", status_code=status.HTTP_200_OK)
def update_plan(
    report_id: int,
    plan_id: int,
    body: PlanCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    plan = db.get(Plan, plan_id)
    if plan is None or plan.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "내일 할 일을 찾을 수 없습니다."})

    plan.content = body.content
    plan.priority = body.priority
    db.commit()
    db.refresh(plan)
    return {"success": True, "data": {"plan_id": plan.plan_id, "report_id": plan.report_id, "seq_no": plan.seq_no, "content": plan.content, "priority": plan.priority, "comments": [], "created_at": plan.created_at}}


# ---------- DELETE /reports/{id}/plans/{plan_id} ----------

@router.delete("/{report_id}/plans/{plan_id}", status_code=status.HTTP_200_OK)
def delete_plan(
    report_id: int,
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = _get_report_or_404(report_id, db)
    _assert_draft_and_owner(report, current_user)

    plan = db.get(Plan, plan_id)
    if plan is None or plan.report_id != report_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "내일 할 일을 찾을 수 없습니다."})

    db.delete(plan)
    db.commit()
    return {"success": True, "data": None}
