from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = "sqlite:///./student_os.db"
# check_same_thread=False in SQLite when working
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    """A dependency that opens a DB connection for each request and automatically closes it upon completion"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()