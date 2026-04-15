import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from models import Base

# Default to a local file for dev. In production (Render), DATABASE_URL points
# to a SQLite file on a persistent disk (see render.yaml).
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./yt_finder.db")

# Ensure the parent directory for a SQLite file exists before SQLAlchemy opens it.
if DATABASE_URL.startswith("sqlite:///"):
    _path = DATABASE_URL.replace("sqlite:///", "", 1)
    if _path and not _path.startswith(":memory:"):
        _dir = os.path.dirname(_path)
        if _dir:
            os.makedirs(_dir, exist_ok=True)

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def create_tables():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
