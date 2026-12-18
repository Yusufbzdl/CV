import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth import require_candidate
from app.config import get_settings
from app.database import get_db
from app.models import Resume, User
from app.schemas import ResumeOut
from app.services.cv_parser import extract_text_from_file, parse_cv_text

router = APIRouter(prefix="/api/resumes", tags=["Özgeçmiş (CV) Yönetimi"])
settings = get_settings()

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


@router.post("/upload", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    original_name = file.filename or "ozgecmis.pdf"
    suffix = Path(original_name).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Desteklenmeyen dosya türü. Lütfen PDF, DOCX veya TXT yükleyin.",
        )

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Dosya boyutu 10 MB sınırını aşamaz.")

    safe_filename = f"user_{user.id}_{uuid.uuid4().hex}{suffix}"
    target_path = settings.upload_path / safe_filename
    target_path.write_bytes(content)

    try:
        raw_text = extract_text_from_file(target_path)
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"CV okunamadı: {exc}") from exc

    parsed = parse_cv_text(raw_text)

    resume = Resume(
        kullanici_id=user.id,
        dosya_yolu=str(target_path),
        orijinal_dosya_adi=original_name,
        cikarilan_beceriler=parsed["cikarilan_beceriler"],
        yabanci_diller=parsed["yabanci_diller"],
        egitim_duzeyi=parsed["egitim_duzeyi"],
        gecmis_unvanlar=parsed["gecmis_unvanlar"],
        deneyim_yili=parsed["deneyim_yili"],
        ham_metin=raw_text,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return ResumeOut.model_validate(resume)


@router.get("", response_model=list[ResumeOut])
def list_my_resumes(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Resume)
        .filter(Resume.kullanici_id == user.id)
        .order_by(Resume.guncelleme_tarihi.desc())
        .all()
    )
    return [ResumeOut.model_validate(r) for r in rows]


@router.delete("/{resume_id}", status_code=status.HTTP_200_OK)
def delete_resume(
    resume_id: int,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    resume = db.get(Resume, resume_id)
    if not resume or resume.kullanici_id != user.id:
        raise HTTPException(status_code=404, detail="Özgeçmiş bulunamadı.")
    Path(resume.dosya_yolu).unlink(missing_ok=True)
    db.delete(resume)
    db.commit()
    return {"message": "Özgeçmiş silindi.", "id": resume_id}
