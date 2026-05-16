from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Comment(Base):
    __tablename__ = "comment"

    comment_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    problem_id: Mapped[int | None] = mapped_column(ForeignKey("problem.problem_id"))
    plan_id: Mapped[int | None] = mapped_column(ForeignKey("plan.plan_id"))
    user_id: Mapped[int] = mapped_column(ForeignKey("user.user_id"))
    content: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    user: Mapped["User"] = relationship("User")  # noqa: F821
    problem: Mapped["Problem | None"] = relationship(  # noqa: F821
        "Problem", foreign_keys=[problem_id], back_populates="comments"
    )
    plan: Mapped["Plan | None"] = relationship(  # noqa: F821
        "Plan", foreign_keys=[plan_id], back_populates="comments"
    )
