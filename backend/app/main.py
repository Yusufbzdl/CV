from datetime import datetime, timezone
from contextlib import asynccontextmanager
from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import FeedSource, User
from app.routers import (
    alerts_router,
    auth_router,
    employer_router,
    ingestion_router,
    jobs_router,
    resumes_router,
    stats_router,
)
from app.seed import seed_initial_data
from app.services.alert_service import evaluate_user_alerts
from app.services.ingestion_service import ingest_rss_feed

settings = get_settings()
scheduler = BackgroundScheduler()


def _scheduled_alert_job() -> None:
    db = SessionLocal()
    try:
        candidates = db.query(User).filter(User.rol == "aday").all()
        for candidate in candidates:
            evaluate_user_alerts(db, candidate)
    finally:
        db.close()


def _scheduled_feed_job() -> None:
    db = SessionLocal()
    try:
        sources = db.query(FeedSource).filter(FeedSource.aktif.is_(True)).all()
        now = datetime.now(timezone.utc)
        for src in sources:
            try:
                ingest_rss_feed(db, src.kaynak_adi, src.url, tip=src.tip)
                src.son_tarama_tarihi = now
                db.commit()
            except Exception:
                db.rollback()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()

    if settings.scheduler_enabled:
        scheduler.add_job(_scheduled_alert_job, "interval", minutes=60, id="smart_alerts_job", replace_existing=True)
        scheduler.add_job(_scheduled_feed_job, "interval", minutes=120, id="feed_ingestion_job", replace_existing=True)
        scheduler.start()

    yield

    if scheduler.running:
        scheduler.shutdown(wait=False)


app = FastAPI(
    title="Çok Kaynaklı İş İlanı ve Haber Tabanlı Kariyer Platformu API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(jobs_router.router)
app.include_router(employer_router.router)
app.include_router(resumes_router.router)
app.include_router(ingestion_router.router)
app.include_router(alerts_router.router)
app.include_router(stats_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
