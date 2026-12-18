from collections import Counter
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Application, Job, NewsRaw, Resume
from app.schemas import PlatformStatsOut

router = APIRouter(prefix="/api/stats", tags=["Platform İstatistikleri"])


@router.get("", response_model=PlatformStatsOut)
def get_platform_stats(db: Session = Depends(get_db)):
    active_jobs = db.query(Job).filter(Job.durum == "aktif").all()

    source_counts = {"isveren": 0, "site": 0, "haber": 0}
    model_counts = {"uzaktan": 0, "hibrit": 0, "ofis": 0}
    skill_counter: Counter[str] = Counter()
    merged_count = 0

    for job in active_jobs:
        if job.kaynak_tipi in source_counts:
            source_counts[job.kaynak_tipi] += 1
        if job.calisma_modeli in model_counts:
            model_counts[job.calisma_modeli] += 1
        merged_count += len(job.ek_kaynaklar or [])
        for skill in job.gerekli_beceriler or []:
            skill_counter[skill.lower()] += 1

    popular_skills = [
        {"beceri": name, "sayi": count}
        for name, count in skill_counter.most_common(10)
    ]

    return PlatformStatsOut(
        toplam_aktif_ilan=len(active_jobs),
        kaynak_dagilimi=source_counts,
        calisma_modeli_dagilimi=model_counts,
        toplam_ham_haber=db.query(NewsRaw).count(),
        tekillestirilen_ek_kaynak=merged_count,
        toplam_basvuru=db.query(Application).count(),
        toplam_ozgecmis=db.query(Resume).count(),
        populer_beceriler=popular_skills,
    )
