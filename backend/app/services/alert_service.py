from datetime import datetime, timezone
from email.message import EmailMessage
import smtplib
from typing import Optional
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Job, NotificationLog, Resume, SavedAlert, User
from app.services.cv_parser import tr_lower
from app.services.matcher import compute_job_match

settings = get_settings()


def _send_email_or_simulate(to_email: str, subject: str, body: str) -> str:
    if settings.smtp_host and settings.smtp_user and settings.smtp_password:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.smtp_from
            msg["To"] = to_email
            msg.set_content(body)
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
                server.starttls()
                server.login(settings.smtp_user, settings.smtp_password)
                server.send_message(msg)
            return "gonderildi"
        except Exception:
            return "hata"
    return "simule_edildi"


def _job_matches_filter(job: Job, filtre: dict) -> bool:
    q = tr_lower((filtre.get("q") or "").strip())
    if q:
        haystack = tr_lower(f"{job.baslik} {job.sirket_adi} {job.aciklama} {job.sektor or ''}")
        if q not in haystack:
            return False

    sehir = tr_lower((filtre.get("sehir") or "").strip())
    if sehir and sehir not in tr_lower(job.sehir or ""):
        return False

    calisma_modeli = tr_lower((filtre.get("calisma_modeli") or "").strip())
    if calisma_modeli and job.calisma_modeli != calisma_modeli:
        return False

    kaynak_tipi = tr_lower((filtre.get("kaynak_tipi") or "").strip())
    if kaynak_tipi and job.kaynak_tipi != kaynak_tipi:
        return False

    return True


def evaluate_user_alerts(db: Session, user: User) -> list[NotificationLog]:
    alerts = (
        db.query(SavedAlert)
        .filter(SavedAlert.kullanici_id == user.id, SavedAlert.aktif.is_(True))
        .all()
    )
    latest_resume: Optional[Resume] = (
        db.query(Resume)
        .filter(Resume.kullanici_id == user.id)
        .order_by(Resume.guncelleme_tarihi.desc())
        .first()
    )

    created_logs: list[NotificationLog] = []
    now = datetime.now(timezone.utc)

    for alert in alerts:
        already_notified = set(alert.son_bildirilen_ilan_idleri or [])
        active_jobs = db.query(Job).filter(Job.durum == "aktif").order_by(Job.yayin_tarihi.desc()).all()
        matched_jobs: list[tuple[Job, Optional[float]]] = []

        for job in active_jobs:
            if job.id in already_notified:
                continue
            if not _job_matches_filter(job, alert.filtre_json or {}):
                continue
            if alert.cv_eslesme_aktif and latest_resume:
                score = compute_job_match(latest_resume, job)["uyum_skoru"]
                if score >= alert.min_uyum_skoru:
                    matched_jobs.append((job, score))
            else:
                matched_jobs.append((job, None))

        alert.son_kontrol_tarihi = now
        if matched_jobs:
            alert.son_bildirilen_ilan_idleri = sorted(already_notified | {job.id for job, _ in matched_jobs})
            lines = []
            for job, score in matched_jobs[:10]:
                score_str = f" (Uyum: %{score})" if score is not None else ""
                lines.append(f"- {job.baslik} | {job.sirket_adi} ({job.sehir}){score_str}")
            body = (
                f"Merhaba {user.ad_soyad},\n\n"
                f"'{alert.ad}' akıllı uyarınız için {len(matched_jobs)} eşleşen ilan bulundu:\n\n"
                + "\n".join(lines)
            )
            subject = f"[Kariyer Platformu] {alert.ad}: {len(matched_jobs)} Yeni Eşleşen İlan"
            status_str = _send_email_or_simulate(user.eposta, subject, body)
            log = NotificationLog(
                kullanici_id=user.id,
                uyari_id=alert.id,
                eposta=user.eposta,
                konu=subject,
                icerik=body,
                eslesen_ilan_sayisi=len(matched_jobs),
                gonderim_durumu=status_str,
            )
            db.add(log)
            created_logs.append(log)

    db.commit()
    for log in created_logs:
        db.refresh(log)
    return created_logs
