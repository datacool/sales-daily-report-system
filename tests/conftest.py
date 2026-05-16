"""
테스트용 인메모리 SQLite DB와 FastAPI TestClient를 제공합니다.
실제 MySQL 없이 모든 RPT-001~012 테스트를 실행할 수 있습니다.
"""

import bcrypt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models import Comment, Customer, DailyReport, Plan, Problem, User, VisitRecord

TEST_DB_URL = "sqlite://"  # in-memory


def _hash_pw(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


@pytest.fixture(scope="session")
def engine():
    eng = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})

    # SQLite does not enforce FK by default
    @event.listens_for(eng, "connect")
    def set_sqlite_pragma(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)


@pytest.fixture()
def db(engine):
    connection = engine.connect()
    transaction = connection.begin()
    Session = sessionmaker(bind=connection)
    session = Session()
    yield session
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture()
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


# ---------- seed helpers ----------

def make_user(db, name="홍길동", email="hong@test.com", role="SALESPERSON", manager_id=None):
    u = User(
        name=name,
        email=email,
        password_hash=_hash_pw("Test1234!"),
        role=role,
        department="영업 1팀",
        manager_id=manager_id,
    )
    db.add(u)
    db.flush()
    return u


def make_manager(db, name="김팀장", email="manager@test.com"):
    return make_user(db, name=name, email=email, role="MANAGER")


def make_customer(db, company_name="(주)ABC상사"):
    c = Customer(company_name=company_name, contact_name="김철수", phone="02-1234-5678")
    db.add(c)
    db.flush()
    return c


def login(client, email, password="Test1234!"):
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()["data"]["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
