from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.auth import get_current_user_optional, require_candidate
from app.database import get_db
from app.models import Application, Job, Resume, SavedJob, User
from app.schemas import ApplicationCreate, ApplicationOut, JobListResponse, JobOut
from app.services.matcher import compute_job_match

router = APIRouter(prefix="/api/jobs", tags=["İş İlanları ve Arama"])


@router.get("", response_model=JobListResponse)
def search_jobs(
    q: Optional[str] = Query(default=None, description="Anahtar kelime araması"),
    sehir: Optional[str] = Query(default=None),
    ilce: Optional[str] = Query(default=None),
    calisma_modeli: Optional[str] = Query(default=None, pattern="^(uzaktan|hibrit|ofis)$"),
    sektor: Optional[str] = Query(default=None),
    min_deneyim: Optional[int] = Query(default=None, ge=0),
    max_deneyim: Optional[int] = Query(default=None, ge=0),
    kaynak_tipi: Optional[str] = Query(default=None, pattern="^(isveren|site|haber)$"),
    yayin_gun: Optional[int] = Query(default=None, ge=1, le=365),
    use_cv: bool = Query(default=False, description="CV ile akıllı sıralama"),
    sirala: str = Query(default="en_yeni", pattern="^(en_yeni|uyum_skoru|deneyim_artan|deneyim_azalan)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    if min_deneyim is not None and max_deneyim is not None and min_deneyim > max_deneyim:
        raise HTTPException(
            status_code=400,
            detail="Minimum deneyim yılı maksimum deneyim yılından büyük olamaz.",
        )

    query = db.query(Job).filter(Job.durum == "aktif")

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Job.baslik.ilike(term),
                Job.sirket_adi.ilike(term),
                Job.aciklama.ilike(term),
                Job.aranan_nitelikler.ilike(term),
                Job.sektor.ilike(term),
            )
        )

    if sehir and sehir.strip():
        query = query.filter(Job.sehir.ilike(f"%{sehir.strip()}%"))
    if ilce and ilce.strip():
        query = query.filter(Job.ilce.ilike(f"%{ilce.strip()}%"))
    if calisma_modeli:
        query = query.filter(Job.calisma_modeli == calisma_modeli)
    if sektor and sektor.strip():
        query = query.filter(Job.sektor.ilike(f"%{sektor.strip()}%"))
    if min_deneyim is not None:
        query = query.filter(Job.deneyim_yili >= min_deneyim)
    if max_deneyim is not None:
        query = query.filter(Job.deneyim_yili <= max_deneyim)
    if kaynak_tipi:
        query = query.filter(Job.kaynak_tipi == kaynak_tipi)
    if yayin_gun is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=yayin_gun)
        query = query.filter(Job.yayin_tarihi >= cutoff)

    all_matching = query.order_by(Job.yayin_tarihi.desc()).all()

    latest_resume: Optional[Resume] = None
    if current_user:
        latest_resume = (
            db.query(Resume)
            .filter(Resume.kullanici_id == current_user.id)
            .order_by(Resume.guncelleme_tarihi.desc())
            .first()
        )

    job_outs: list[JobOut] = []
    for job in all_matching:
        out = JobOut.model_validate(job)
        if latest_resume:
            match = compute_job_match(latest_resume, job)
            out.uyum_skoru = match["uyum_skoru"]
            out.eslesen_beceriler = match["eslesen_beceriler"]
            out.eksik_beceriler = match["eksik_beceriler"]
        job_outs.append(out)

    if use_cv or sirala == "uyum_skoru":
        if latest_resume:
            job_outs.sort(key=lambda item: (item.uyum_skoru or 0.0, item.yayin_tarihi), reverse=True)
    elif sirala == "deneyim_artan":
        job_outs.sort(key=lambda item: (item.deneyim_yili, item.yayin_tarihi))
    elif sirala == "deneyim_azalan":
        job_outs.sort(key=lambda item: (item.deneyim_yili, item.yayin_tarihi), reverse=True)

    total = len(job_outs)
    start = (page - 1) * page_size
    end = start + page_size
    return JobListResponse(items=job_outs[start:end], total=total, page=page, page_size=page_size)


@router.get("/my/saved", response_model=list[JobOut])
def list_saved_jobs(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    saved_rows = (
        db.query(SavedJob)
        .filter(SavedJob.kullanici_id == user.id)
        .order_by(SavedJob.olusturma_tarihi.desc())
        .all()
    )
    results: list[JobOut] = []
    for row in saved_rows:
        job = db.get(Job, row.ilan_id)
        if job and job.durum == "aktif":
            results.append(JobOut.model_validate(job))
    return results


@router.post("/{job_id}/save", status_code=status.HTTP_201_CREATED)
def save_job(
    job_id: int,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job or job.durum != "aktif":
        raise HTTPException(status_code=404, detail="Aktif iş ilanı bulunamadı.")
    existing = (
        db.query(SavedJob)
        .filter(SavedJob.kullanici_id == user.id, SavedJob.ilan_id == job_id)
        .first()
    )
    if existing:
        return {"message": "İlan zaten kaydedilmiş.", "ilan_id": job_id}
    db.add(SavedJob(kullanici_id=user.id, ilan_id=job_id))
    db.commit()
    return {"message": "İlan favorilere kaydedildi.", "ilan_id": job_id}


@router.delete("/{job_id}/save", status_code=status.HTTP_200_OK)
def unsave_job(
    job_id: int,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(SavedJob)
        .filter(SavedJob.kullanici_id == user.id, SavedJob.ilan_id == job_id)
        .first()
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Kayıtlı ilan bulunamadı.")
    db.delete(existing)
    db.commit()
    return {"message": "İlan favorilerden kaldırıldı.", "ilan_id": job_id}


@router.get("/{job_id}", response_model=JobOut)
def get_job_detail(
    job_id: int,
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="İlan bulunamadı.")

    out = JobOut.model_validate(job)
    if current_user:
        latest_resume = (
            db.query(Resume)
            .filter(Resume.kullanici_id == current_user.id)
            .order_by(Resume.guncelleme_tarihi.desc())
            .first()
        )
        if latest_resume:
            match = compute_job_match(latest_resume, job)
            out.uyum_skoru = match["uyum_skoru"]
            out.eslesen_beceriler = match["eslesen_beceriler"]
            out.eksik_beceriler = match["eksik_beceriler"]
    return out


@router.post("/{job_id}/apply", response_model=ApplicationOut, status_code=status.HTTP_201_CREATED)
def apply_to_job(
    job_id: int,
    payload: ApplicationCreate,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job or job.durum != "aktif":
        raise HTTPException(status_code=404, detail="Aktif iş ilanı bulunamadı.")

    existing = (
        db.query(Application)
        .filter(Application.ilan_id == job_id, Application.aday_id == user.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Bu ilana zaten başvurdunuz.")

    resume: Optional[Resume] = None
    if payload.ozgecmis_id:
        resume = db.get(Resume, payload.ozgecmis_id)
        if not resume or resume.kullanici_id != user.id:
            raise HTTPException(status_code=404, detail="Seçilen özgeçmiş bulunamadı.")
    else:
        resume = (
            db.query(Resume)
            .filter(Resume.kullanici_id == user.id)
            .order_by(Resume.guncelleme_tarihi.desc())
            .first()
        )

    score = 0.0
    if resume:
        score = compute_job_match(resume, job)["uyum_skoru"]

    application = Application(
        ilan_id=job_id,
        aday_id=user.id,
        ozgecmis_id=resume.id if resume else None,
        uyum_skoru=score,
        notlar=payload.notlar,
        durum="Inceleniyor",
    )
    db.add(application)
    db.commit()
    db.refresh(application)

    out = ApplicationOut.model_validate(application)
    out.aday_adi = user.ad_soyad
    out.aday_eposta = user.eposta
    out.ilan_baslik = job.baslik
    out.sirket_adi = job.sirket_adi
    out.aday_beceriler = resume.cikarilan_beceriler if resume else []
    return out


@router.get("/my/applications", response_model=list[ApplicationOut])
def my_applications(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    apps = (
        db.query(Application)
        .filter(Application.aday_id == user.id)
        .order_by(Application.basvuru_tarihi.desc())
        .all()
    )
    results = []
    for app_row in apps:
        job = db.get(Job, app_row.ilan_id)
        out = ApplicationOut.model_validate(app_row)
        out.aday_adi = user.ad_soyad
        out.aday_eposta = user.eposta
        out.ilan_baslik = job.baslik if job else None
        out.sirket_adi = job.sirket_adi if job else None
        results.append(out)
    return results
