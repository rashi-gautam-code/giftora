from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Group(Base):
    __tablename__ = "groups"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    budget: Mapped[int] = mapped_column(Integer)                        # in rupees
    invite_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    admin_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    is_drawn: Mapped[bool] = mapped_column(Boolean, default=False)      # pairs decided yet?
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    members: Mapped[list["Member"]] = relationship(back_populates="group")


class Member(Base):
    __tablename__ = "members"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id"))
    name: Mapped[str] = mapped_column(String(50))
    secret_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    address: Mapped[str | None] = mapped_column(Text)
    receiver_id: Mapped[int | None] = mapped_column(ForeignKey("members.id"))
    has_spun: Mapped[bool] = mapped_column(Boolean, default=False)
    gift_sent: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    group: Mapped["Group"] = relationship(back_populates="members")
    wishes: Mapped[list["Wish"]] = relationship(back_populates="member")


class Wish(Base):
    __tablename__ = "wishes"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"))
    title: Mapped[str] = mapped_column(String(150))
    link: Mapped[str | None] = mapped_column(String(500))
    price: Mapped[int] = mapped_column(Integer)

    member: Mapped["Member"] = relationship(back_populates="wishes")