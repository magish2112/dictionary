from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
import enum
import os
from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import create_engine, Column, Integer, String, Enum, DateTime, func, Index
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in environment")

engine = create_engine(DATABASE_URL, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()

class WordStatus(str, enum.Enum):
    draft = "draft"
    community_verified = "community_verified"
    expert_verified = "expert_verified"
    rejected = "rejected"

class Word(Base):
    __tablename__ = "words"
    id = Column(Integer, primary_key=True, index=True)
    word_text = Column(String, unique=True, index=True, nullable=False)
    meaning_ru = Column(String, nullable=False)
    status = Column(Enum(WordStatus), nullable=False, default=WordStatus.draft)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index('ix_words_word_text', 'word_text'),
    )

# Pydantic schemas
class WordCreate(BaseModel):
    word_text: str
    meaning_ru: str

class WordOut(BaseModel):
    id: int
    word_text: str
    meaning_ru: str
    status: WordStatus
    created_at: str

    class Config:
        orm_mode = True

class StatusUpdate(BaseModel):
    status: WordStatus

app = FastAPI(title="Живой словарь ингушского языка (MVP)")

# CORS
origins = ["http://localhost:3000"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.on_event("startup")
def on_startup():
    # Create tables if they don't exist (for development simplicity)
    Base.metadata.create_all(bind=engine)

@app.post("/words", response_model=WordOut)
def create_word(payload: WordCreate, db: Session = Depends(get_db)):
    existing = db.query(Word).filter(Word.word_text == payload.word_text).first()
    if existing:
        raise HTTPException(status_code=400, detail="Word already exists")
    word = Word(word_text=payload.word_text, meaning_ru=payload.meaning_ru, status=WordStatus.draft)
    db.add(word)
    db.commit()
    db.refresh(word)
    return word

@app.get("/words", response_model=List[WordOut])
def list_words(status: Optional[WordStatus] = None, db: Session = Depends(get_db)):
    q = db.query(Word).order_by(Word.created_at.desc())
    if status:
        q = q.filter(Word.status == status)
    return q.all()

@app.patch("/words/{word_id}/status", response_model=WordOut)
def update_status(word_id: int, payload: StatusUpdate, db: Session = Depends(get_db)):
    word = db.query(Word).filter(Word.id == word_id).first()
    if not word:
        raise HTTPException(status_code=404, detail="Word not found")
    word.status = payload.status
    db.add(word)
    db.commit()
    db.refresh(word)
    return word
