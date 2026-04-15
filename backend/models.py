from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime

Base = declarative_base()


class Run(Base):
    __tablename__ = "runs"

    id = Column(Integer, primary_key=True, index=True)
    topic = Column(String, nullable=False)
    language = Column(String, nullable=False)  # turkish / english / both
    status = Column(String, default="pending")  # pending/keywords_ready/searching/done/failed
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    keywords = relationship("Keyword", back_populates="run", cascade="all, delete-orphan")
    video_results = relationship("VideoResult", back_populates="run", cascade="all, delete-orphan")
    channel_results = relationship("ChannelResult", back_populates="run", cascade="all, delete-orphan")


class Keyword(Base):
    __tablename__ = "keywords"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("runs.id"), nullable=False)
    keyword = Column(String, nullable=False)
    approved = Column(Boolean, default=True)
    source = Column(String, default="ai")  # ai / manual

    run = relationship("Run", back_populates="keywords")
    video_results = relationship("VideoResult", back_populates="keyword")


class VideoResult(Base):
    __tablename__ = "video_results"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("runs.id"), nullable=False)
    keyword_id = Column(Integer, ForeignKey("keywords.id"), nullable=True)
    title = Column(String, nullable=True)
    url = Column(String, nullable=False)
    channel_name = Column(String, nullable=True)
    channel_url = Column(String, nullable=True)
    source_keyword = Column(String, nullable=True)

    run = relationship("Run", back_populates="video_results")
    keyword = relationship("Keyword", back_populates="video_results")


class ChannelResult(Base):
    __tablename__ = "channel_results"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("runs.id"), nullable=False)
    channel_name = Column(String, nullable=True)
    channel_url = Column(String, nullable=False)
    source_keyword = Column(String, nullable=True)

    run = relationship("Run", back_populates="channel_results")
