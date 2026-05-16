from datetime import date, datetime

from pydantic import BaseModel, field_validator


# ---------- nested ----------

class UserBrief(BaseModel):
    user_id: int
    name: str

    model_config = {"from_attributes": True}


class CustomerBrief(BaseModel):
    customer_id: int
    company_name: str
    contact_name: str

    model_config = {"from_attributes": True}


class CommentOut(BaseModel):
    comment_id: int
    user: UserBrief
    content: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class VisitRecordOut(BaseModel):
    visit_id: int
    seq_no: int
    customer: CustomerBrief
    visit_purpose: str
    visit_content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ProblemOut(BaseModel):
    problem_id: int
    seq_no: int
    content: str
    status: str
    comments: list[CommentOut]
    created_at: datetime

    model_config = {"from_attributes": True}


class PlanOut(BaseModel):
    plan_id: int
    seq_no: int
    content: str
    priority: str
    comments: list[CommentOut]
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------- report ----------

class ReportListItem(BaseModel):
    report_id: int
    report_date: date
    status: str
    user: UserBrief
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ReportDetail(BaseModel):
    report_id: int
    report_date: date
    status: str
    user: UserBrief
    visit_records: list[VisitRecordOut]
    problems: list[ProblemOut]
    plans: list[PlanOut]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ---------- request ----------

class ReportCreateRequest(BaseModel):
    report_date: date

    @field_validator("report_date")
    @classmethod
    def must_be_today(cls, v: date) -> date:
        from datetime import date as date_cls
        if v != date_cls.today():
            raise ValueError("당일 날짜만 보고서를 작성할 수 있습니다.")
        return v


# ---------- visit ----------

VALID_PURPOSES = {"신규영업", "팔로업", "기타"}


class VisitCreateRequest(BaseModel):
    customer_id: int
    visit_purpose: str
    visit_content: str

    @field_validator("visit_purpose")
    @classmethod
    def validate_purpose(cls, v: str) -> str:
        if v not in VALID_PURPOSES:
            raise ValueError(f"visit_purpose는 {VALID_PURPOSES} 중 하나여야 합니다.")
        return v

    @field_validator("visit_content")
    @classmethod
    def validate_content_len(cls, v: str) -> str:
        if len(v) > 1000:
            raise ValueError("방문 내용은 최대 1000자입니다.")
        return v


# ---------- problem ----------

VALID_PROBLEM_STATUSES = {"OPEN", "IN_PROGRESS", "CLOSED"}


class ProblemCreateRequest(BaseModel):
    content: str
    status: str = "OPEN"

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v not in VALID_PROBLEM_STATUSES:
            raise ValueError(f"status는 {VALID_PROBLEM_STATUSES} 중 하나여야 합니다.")
        return v

    @field_validator("content")
    @classmethod
    def validate_content_len(cls, v: str) -> str:
        if len(v) > 1000:
            raise ValueError("내용은 최대 1000자입니다.")
        return v


# ---------- plan ----------

VALID_PRIORITIES = {"HIGH", "MEDIUM", "LOW"}


class PlanCreateRequest(BaseModel):
    content: str
    priority: str = "MEDIUM"

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: str) -> str:
        if v not in VALID_PRIORITIES:
            raise ValueError(f"priority는 {VALID_PRIORITIES} 중 하나여야 합니다.")
        return v

    @field_validator("content")
    @classmethod
    def validate_content_len(cls, v: str) -> str:
        if len(v) > 1000:
            raise ValueError("내용은 최대 1000자입니다.")
        return v
