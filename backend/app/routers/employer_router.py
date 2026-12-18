from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_employer
from app.database import get_db
from app.models import Application, Job, Resume, User
from app.schemas import ApplicationOut, ApplicationStatusUpdate, JobCreate, JobOut, JobUpdate
from app.services.cv_parser import extract_skills_from_text

router = APIRouter(prefix="/api/employer", tags=["İşveren Paneli"])


@router.get("/jobs", response_model=list[JobOut])
def list_employer_jobs(
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    jobs = (
        db.query(Job)
        .filter(Job.isveren_id == user.id)
        .order_by(Job.yayin_tarihi.desc())
        .all()
    )
    return [JobOut.model_validate(j) for j in jobs]


@router.post("/jobs", response_model=JobOut, status_code=status.HTTP_201_CREATED)
def create_employer_job(
    payload: JobCreate,
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    company_name = (payload.sirket_adi or user.sirket_adi or "").strip()
    if not company_name:
        raise HTTPException(status_code=400, detail="Şirket adı belirtilmelidir.")

    skills = [s.strip() for s in payload.gerekli_beceriler if s.strip()]
    if not skills:
        skills = extract_skills_from_text(
            f"{payload.baslik} {payload.aciklama} {payload.aranan_nitelikler or ''}"
        )
    job = Job(
        baslik=payload.baslik.strip(),
        sirket_adi=company_name,
        sehir=payload.sehir.strip(),
        ilce=payload.ilce.strip() if payload.ilce else None,
        calisma_modeli=payload.calisma_modeli,
        sektor=payload.sektor.strip() if payload.sektor else None,
        departman=payload.departman.strip() if payload.departman else None,
        deneyim_yili=payload.deneyim_yili,
        aciklama=payload.aciklama.strip(),
        aranan_nitelikler=payload.aranan_nitelikler,
        gerekli_beceriler=skills,
        maas_araligi=payload.maas_araligi,
        basvuru_yontemi=payload.basvuru_yontemi,
        son_basvuru_tarihi=payload.son_basvuru_tarihi,
        kaynak_tipi="isveren",
        kaynak_adi=company_name,
        dogrulanmis_ilan=True,
        isveren_id=user.id,
        durum="aktif",
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return JobOut.model_validate(job)


@router.put("/jobs/{job_id}", response_model=JobOut)
def update_employer_job(
    job_id: int,
    payload: JobUpdate,
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job or (job.isveren_id != user.id and user.rol != "yonetici"):
        raise HTTPException(status_code=404, detail="İlan bulunamadı veya yetkiniz yok.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(job, field, value)

    if not job.gerekli_beceriler:
        job.gerekli_beceriler = extract_skills_from_text(
            f"{job.baslik} {job.aciklama} {job.aranan_nitelikler or ''}"
        )

    db.commit()
    db.refresh(job)
    return JobOut.model_validate(job)


@router.delete("/jobs/{job_id}", status_code=status.HTTP_200_OK)
def deactivate_employer_job(
    job_id: int,
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job or (job.isveren_id != user.id and user.rol != "yonetici"):
        raise HTTPException(status_code=404, detail="İlan bulunamadı veya yetkiniz yok.")

    job.durum = "pasif"
    db.commit()
    return {"message": "İlan yayından kaldırıldı.", "id": job_id}


@router.get("/jobs/{job_id}/applications", response_model=list[ApplicationOut])
def list_job_applications(
    job_id: int,
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if not job or (job.isveren_id != user.id and user.rol != "yonetici"):
        raise HTTPException(status_code=404, detail="İlan bulunamadı veya yetkiniz yok.")

    apps = (
        db.query(Application)
        .filter(Application.ilan_id == job_id)
        .order_by(Application.uyum_skoru.desc(), Application.basvuru_tarihi.desc())
        .all()
    )
    results = []
    for app_row in apps:
        candidate = db.get(User, app_row.aday_id)
        resume = db.get(Resume, app_row.ozgecmis_id) if app_row.ozgecmis_id else None
        out = ApplicationOut.model_validate(app_row)
        out.aday_adi = candidate.ad_soyad if candidate else None
        out.aday_eposta = candidate.eposta if candidate else None
        out.ilan_baslik = job.baslik
        out.sirket_adi = job.sirket_adi
        out.aday_beceriler = resume.cikarilan_beceriler if resume else []
        results.append(out)
    return results


@router.patch("/applications/{application_id}/status", response_model=ApplicationOut)
def update_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    user: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    app_row = db.get(Application, application_id)
    if not app_row:
        raise HTTPException(status_code=404, detail="Başvuru bulunamadı.")

    job = db.get(Job, app_row.ilan_id)
    if not job or (job.isveren_id != user.id and user.rol != "yonetici"):
        raise HTTPException(status_code=403, detail="Bu başvuruyu güncelleme yetkiniz yok.")

    app_row.durum = payload.durum
    db.commit()
    db.refresh(app_row)

    candidate = db.get(User, app_row.aday_id)
    out = ApplicationOut.model_validate(app_row)
    out.aday_adi = candidate.ad_soyad if candidate else None
    out.aday_eposta = candidate.eposta if candidate else None
    out.ilan_baslik = job.baslik
    out.sirket_adi = job.sirket_adi
    return out
