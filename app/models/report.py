from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DailyReport(Base):
    __tablename__ = "daily_report"
    __table_args__ = (UniqueConstraint("user_id", "report_date", name="uq_user_date"),)

    report_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.user_id"))
    report_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Enum("DRAFT", "SUBMITTED", "CONFIRMED"), default="DRAFT")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    user: Mapped["User"] = relationship("User", back_populates="reports")  # noqa: F821
    visit_records: Mapped[list["VisitRecord"]] = relationship(
        "VisitRecord", back_populates="report", order_by="VisitRecord.seq_no"
    )
    problems: Mapped[list["Problem"]] = relationship(
        "Problem", back_populates="report", order_by="Problem.seq_no"
    )
    plans: Mapped[list["Plan"]] = relationship(
        "Plan", back_populates="report", order_by="Plan.seq_no"
    )


class VisitRecord(Base):
    __tablename__ = "visit_record"

    visit_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("daily_report.report_id"))
    customer_id: Mapped[int] = mapped_column(ForeignKey("customer.customer_id"))
    seq_no: Mapped[int] = mapped_column(Integer)
    visit_purpose: Mapped[str] = mapped_column(String(50))
    visit_content: Mapped[str] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    report: Mapped["DailyReport"] = relationship("DailyReport", back_populates="visit_records")
    customer: Mapped["Customer"] = relationship("Customer")  # noqa: F821


class Problem(Base):
    __tablename__ = "problem"

    problem_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("daily_report.report_id"))
    seq_no: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(String(1000))
    status: Mapped[str] = mapped_column(Enum("OPEN", "IN_PROGRESS", "CLOSED"), default="OPEN")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    report: Mapped["DailyReport"] = relationship("DailyReport", back_populates="problems")
    comments: Mapped[list["Comment"]] = relationship(  # noqa: F821
        "Comment",
        primaryjoin="Comment.problem_id == Problem.problem_id",
        back_populates="problem",
        order_by="Comment.created_at",
    )


class Plan(Base):
    __tablename__ = "plan"

    plan_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("daily_report.report_id"))
    seq_no: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(String(1000))
    priority: Mapped[str] = mapped_column(Enum("HIGH", "MEDIUM", "LOW"), default="MEDIUM")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    report: Mapped["DailyReport"] = relationship("DailyReport", back_populates="plans")
    comments: Mapped[list["Comment"]] = relationship(  # noqa: F821
        "Comment",
        primaryjoin="Comment.plan_id == Plan.plan_id",
        back_populates="plan",
        order_by="Comment.created_at",
    )
