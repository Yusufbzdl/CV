from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.database import get_db
from app.models import User
from app.schemas import CompanyProfileUpdate, TokenResponse, UserLogin, UserOut, UserRegister

router = APIRouter(prefix="/api/auth", tags=["Kimlik Doğrulama"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.eposta == payload.eposta.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Bu e-posta adresi zaten kayıtlı.")

    if payload.rol == "isveren" and not payload.sirket_adi:
        raise HTTPException(status_code=400, detail="İşveren kaydı için şirket adı zorunludur.")

    user = User(
        ad_soyad=payload.ad_soyad.strip(),
        eposta=payload.eposta.lower().strip(),
        sifre_ozeti=hash_password(payload.sifre),
        rol=payload.rol,
        sirket_adi=payload.sirket_adi.strip() if payload.sirket_adi else None,
        sirket_aciklamasi=payload.sirket_aciklamasi,
        sirket_web=payload.sirket_web,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.rol)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.eposta == payload.eposta.lower().strip()).first()
    if not user or not verify_password(payload.sifre, user.sifre_ozeti):
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")

    token = create_access_token(user.id, user.rol)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.put("/company-profile", response_model=UserOut)
def update_company_profile(
    payload: CompanyProfileUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.rol not in ("isveren", "yonetici"):
        raise HTTPException(status_code=403, detail="Yalnızca işverenler firma profilini güncelleyebilir.")
    user.sirket_adi = payload.sirket_adi.strip()
    user.sirket_aciklamasi = payload.sirket_aciklamasi
    user.sirket_web = payload.sirket_web
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)
