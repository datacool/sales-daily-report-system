from sqlalchemy import DateTime, Enum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "user"

    user_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(50))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(Enum("SALESPERSON", "MANAGER"))
    department: Mapped[str | None] = mapped_column(String(100))
    manager_id: Mapped[int | None] = mapped_column(ForeignKey("user.user_id"))
    created_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    manager: Mapped["User | None"] = relationship("User", remote_side="User.user_id", foreign_keys=[manager_id])
    reports: Mapped[list["DailyReport"]] = relationship("DailyReport", back_populates="user")  # noqa: F821
