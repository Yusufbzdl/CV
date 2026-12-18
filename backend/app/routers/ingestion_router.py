from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import FeedSource, NewsRaw
from app.schemas import FeedSourceItem, FeedSourceOut, NewsIngestItem, NewsRawOut
from app.services.ingestion_service import ingest_news_article, ingest_rss_feed

router = APIRouter(prefix="/api/ingestion", tags=["Veri Toplama ve Haberden İş Çıkarma"])


@router.post("/news")
def ingest_news(payload: NewsIngestItem, db: Session = Depends(get_db)):
    return ingest_news_article(
        db=db,
        haber_kaynagi=payload.haber_kaynagi,
        haber_basligi=payload.haber_basligi,
        haber_metni=payload.haber_metni,
        haber_url=payload.haber_url,
    )


@router.post("/rss")
def ingest_rss(payload: FeedSourceItem, db: Session = Depends(get_db)):
    return ingest_rss_feed(
        db=db,
        kaynak_adi=payload.kaynak_adi,
        feed_url=payload.url,
        tip=payload.tip,
    )


@router.get("/news-raw", response_model=list[NewsRawOut])
def list_raw_news(db: Session = Depends(get_db)):
    rows = db.query(NewsRaw).order_by(NewsRaw.olusturma_tarihi.desc()).limit(100).all()
    return [NewsRawOut.model_validate(r) for r in rows]


@router.get("/sources", response_model=list[FeedSourceOut])
def list_feed_sources(db: Session = Depends(get_db)):
    rows = db.query(FeedSource).order_by(FeedSource.olusturma_tarihi.desc()).all()
    return [FeedSourceOut.model_validate(r) for r in rows]


@router.post("/sources", response_model=FeedSourceOut, status_code=status.HTTP_201_CREATED)
def create_feed_source(payload: FeedSourceItem, db: Session = Depends(get_db)):
    existing = db.query(FeedSource).filter(FeedSource.url == payload.url.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Bu RSS kaynağı zaten kayıtlı.")
    source = FeedSource(
        kaynak_adi=payload.kaynak_adi.strip(),
        url=payload.url.strip(),
        tip=payload.tip,
        aktif=True,
    )
    db.add(source)
    db.commit()
    db.refresh(source)
    return FeedSourceOut.model_validate(source)


@router.patch("/sources/{source_id}/toggle", response_model=FeedSourceOut)
def toggle_feed_source(source_id: int, db: Session = Depends(get_db)):
    source = db.get(FeedSource, source_id)
    if not source:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı.")
    source.aktif = not source.aktif
    db.commit()
    db.refresh(source)
    return FeedSourceOut.model_validate(source)


@router.delete("/sources/{source_id}", status_code=status.HTTP_200_OK)
def delete_feed_source(source_id: int, db: Session = Depends(get_db)):
    source = db.get(FeedSource, source_id)
    if not source:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı.")
    db.delete(source)
    db.commit()
    return {"message": "Kaynak silindi."}


@router.post("/sources/scan-all")
def scan_all_active_sources(db: Session = Depends(get_db)):
    sources = db.query(FeedSource).filter(FeedSource.aktif.is_(True)).all()
    total_created = 0
    total_merged = 0
    total_skipped = 0
    now = datetime.now(timezone.utc)

    for src in sources:
        res = ingest_rss_feed(db, src.kaynak_adi, src.url, tip=src.tip)
        total_created += res["created"]
        total_merged += res["merged"]
        total_skipped += res["skipped"]
        src.son_tarama_tarihi = now

    db.commit()
    return {
        "scanned_sources": len(sources),
        "created": total_created,
        "merged": total_merged,
        "skipped": total_skipped,
    }
