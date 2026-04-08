from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.api.deps import get_auth_context, get_db_session
from app.core.auth import AuthContext
from app.db.base import Base
from app.main import app


@pytest.fixture
def client(tmp_path) -> Generator[tuple[TestClient, dict[str, str]], None, None]:
    database_path = tmp_path / "test.db"
    engine = create_engine(
        f"sqlite:///{database_path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )
    Base.metadata.create_all(bind=engine)

    state = {
        "clerk_user_id": "user_alpha",
        "email": "alpha@example.com",
        "first_name": "Alpha",
        "last_name": "Clinician",
        "display_name": "Alpha Clinician",
    }

    def override_db_session():
        db_session = TestingSessionLocal()
        try:
            yield db_session
        finally:
            db_session.close()

    def override_auth_context() -> AuthContext:
        return AuthContext(
            clerk_user_id=state["clerk_user_id"],
            email=state["email"],
            first_name=state["first_name"],
            last_name=state["last_name"],
            display_name=state["display_name"],
            claims={},
        )

    app.dependency_overrides[get_db_session] = override_db_session
    app.dependency_overrides[get_auth_context] = override_auth_context

    with TestClient(app) as test_client:
        yield test_client, state

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
