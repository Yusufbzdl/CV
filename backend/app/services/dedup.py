from difflib import SequenceMatcher
import re
from typing import Optional
from sqlalchemy.orm import Session

from app.models import Job
from app.services.cv_parser import tr_lower


def _normalize(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9ğüşıöç\s]", " ", tr_lower(text or ""))
    return re.sub(r"\s+", " ", cleaned).strip()


def _similarity(a: str, b: str) -> float:
    na, nb = _normalize(a), _normalize(b)
    if not na or not nb:
        return 0.0
    return SequenceMatcher(None, na, nb).ratio()


def find_duplicate_job(
    db: Session,
    baslik: str,
    sirket_adi: str,
    sehir: str,
    kaynak_url: Optional[str] = None,
) -> Optional[Job]:
    if kaynak_url:
        exact_url_job = db.query(Job).filter(Job.kaynak_url == kaynak_url).first()
        if exact_url_job:
            return exact_url_job

    candidates = db.query(Job).filter(Job.durum == "aktif").all()
    for existing in candidates:
        title_sim = _similarity(baslik, existing.baslik)
        company_sim = _similarity(sirket_adi, existing.sirket_adi)
        city_sim = _similarity(sehir, existing.sehir)

        if title_sim >= 0.82 and company_sim >= 0.75 and (
            city_sim >= 0.70 or "türkiye" in tr_lower(sehir) or "türkiye" in tr_lower(existing.sehir)
        ):
            return existing
    return None


def merge_duplicate_source(
    db: Session,
    existing_job: Job,
    kaynak_tipi: str,
    kaynak_adi: str,
    kaynak_url: Optional[str],
) -> Job:
    sources = list(existing_job.ek_kaynaklar or [])
    new_entry = {
        "kaynak_tipi": kaynak_tipi,
        "kaynak_adi": kaynak_adi,
        "kaynak_url": kaynak_url,
    }
    already_listed = any(
        s.get("kaynak_url") == kaynak_url and s.get("kaynak_adi") == kaynak_adi
        for s in sources
    )
    if not already_listed and kaynak_url != existing_job.kaynak_url:
        sources.append(new_entry)
        existing_job.ek_kaynaklar = sources
        db.commit()
        db.refresh(existing_job)
    return existing_job
