from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class RunCreate(BaseModel):
    topic: str
    language: str  # turkish / english / both


class KeywordUpdate(BaseModel):
    keyword: Optional[str] = None
    approved: Optional[bool] = None


class KeywordCreate(BaseModel):
    keyword: str


class KeywordOut(BaseModel):
    id: int
    run_id: int
    keyword: str
    approved: bool
    source: str

    class Config:
        from_attributes = True


class VideoResultOut(BaseModel):
    id: int
    run_id: int
    keyword_id: Optional[int]
    title: Optional[str]
    url: str
    channel_name: Optional[str]
    channel_url: Optional[str]
    source_keyword: Optional[str]

    class Config:
        from_attributes = True


class ChannelResultOut(BaseModel):
    id: int
    run_id: int
    channel_name: Optional[str]
    channel_url: str
    source_keyword: Optional[str]

    class Config:
        from_attributes = True


class RunOut(BaseModel):
    id: int
    topic: str
    language: str
    status: str
    created_at: datetime
    updated_at: datetime
    keywords: List[KeywordOut] = []
    video_results: List[VideoResultOut] = []
    channel_results: List[ChannelResultOut] = []

    class Config:
        from_attributes = True


class RunListOut(BaseModel):
    id: int
    topic: str
    language: str
    status: str
    created_at: datetime
    updated_at: datetime
    keyword_count: int = 0
    result_count: int = 0

    class Config:
        from_attributes = True
