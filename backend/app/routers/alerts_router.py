from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_candidate
from app.database import get_db
from app.models import NotificationLog, SavedAlert, User
from app.schemas import AlertCreate, AlertOut, NotificationLogOut
from app.services.alert_service import evaluate_user_alerts

router = APIRouter(prefix="/api/alerts", tags=["Akıllı Uyarılar"])


@router.get("", response_model=list[AlertOut])
def list_alerts(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SavedAlert)
        .filter(SavedAlert.kullanici_id == user.id)
        .order_by(SavedAlert.olusturma_tarihi.desc())
        .all()
    )
    return [AlertOut.model_validate(a) for a in rows]


@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    alert = SavedAlert(
        kullanici_id=user.id,
        ad=payload.ad.strip(),
        filtre_json=payload.filtre_json,
        cv_eslesme_aktif=payload.cv_eslesme_aktif,
        min_uyum_skoru=payload.min_uyum_skoru,
        aktif=True,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return AlertOut.model_validate(alert)


@router.delete("/{alert_id}", status_code=status.HTTP_200_OK)
def delete_alert(
    alert_id: int,
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    alert = db.get(SavedAlert, alert_id)
    if not alert or alert.kullanici_id != user.id:
        raise HTTPException(status_code=404, detail="Uyarı bulunamadı.")
    db.delete(alert)
    db.commit()
    return {"message": "Uyarı silindi."}


@router.post("/check", response_model=list[NotificationLogOut])
def trigger_alert_check(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    logs = evaluate_user_alerts(db, user)
    return [NotificationLogOut.model_validate(l) for l in logs]


@router.get("/notifications", response_model=list[NotificationLogOut])
def list_notifications(
    user: User = Depends(require_candidate),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(NotificationLog)
        .filter(NotificationLog.kullanici_id == user.id)
        .order_by(NotificationLog.olusturma_tarihi.desc())
        .limit(50)
        .all()
    )
    return [NotificationLogOut.model_validate(r) for r in rows]
