from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    ad_soyad = Column(String(150), nullable=False)
    eposta = Column(String(255), unique=True, index=True, nullable=False)
    sifre_ozeti = Column(String(255), nullable=False)
    rol = Column(String(32), nullable=False, default="aday")  # aday | isveren | yonetici
    sirket_adi = Column(String(200), nullable=True)
    sirket_aciklamasi = Column(Text, nullable=True)
    sirket_web = Column(String(255), nullable=True)
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    posted_jobs = relationship("Job", back_populates="employer")
    applications = relationship("Application", back_populates="candidate", cascade="all, delete-orphan")
    alerts = relationship("SavedAlert", back_populates="user", cascade="all, delete-orphan")


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    kullanici_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    dosya_yolu = Column(String(500), nullable=False)
    orijinal_dosya_adi = Column(String(255), nullable=False)
    cikarilan_beceriler = Column(JSON, default=list, nullable=False)
    yabanci_diller = Column(JSON, default=list, nullable=False)
    egitim_duzeyi = Column(String(120), nullable=True)
    gecmis_unvanlar = Column(JSON, default=list, nullable=False)
    deneyim_yili = Column(Float, default=0.0, nullable=False)
    ham_metin = Column(Text, nullable=True)
    guncelleme_tarihi = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="resumes")
    applications = relationship("Application", back_populates="resume")


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    baslik = Column(String(255), nullable=False, index=True)
    sirket_adi = Column(String(200), nullable=False, index=True)
    sehir = Column(String(100), nullable=False, index=True)
    ilce = Column(String(100), nullable=True)
    calisma_modeli = Column(String(50), nullable=False, default="ofis", index=True)  # uzaktan | hibrit | ofis
    sektor = Column(String(120), nullable=True, index=True)
    departman = Column(String(120), nullable=True)
    deneyim_yili = Column(Integer, default=0, nullable=False)
    aciklama = Column(Text, nullable=False)
    aranan_nitelikler = Column(Text, nullable=True)
    gerekli_beceriler = Column(JSON, default=list, nullable=False)
    maas_araligi = Column(String(120), nullable=True)
    basvuru_yontemi = Column(String(255), nullable=True)
    son_basvuru_tarihi = Column(DateTime(timezone=True), nullable=True)

    kaynak_tipi = Column(String(32), nullable=False, default="isveren", index=True)  # isveren | site | haber
    kaynak_adi = Column(String(150), nullable=True)
    kaynak_url = Column(String(500), nullable=True)
    ek_kaynaklar = Column(JSON, default=list, nullable=False)  # Deduplicated source links
    dogrulanmis_ilan = Column(Boolean, default=False, nullable=False)
    haber_etiketleri = Column(JSON, default=dict, nullable=True)  # alim_sayisi, brans, egitim_sarti

    isveren_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    yayin_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    durum = Column(String(32), default="aktif", nullable=False, index=True)  # aktif | pasif

    employer = relationship("User", back_populates="posted_jobs")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")
    news_items = relationship("NewsRaw", back_populates="job")


class NewsRaw(Base):
    __tablename__ = "news_raw"

    id = Column(Integer, primary_key=True, index=True)
    haber_kaynagi = Column(String(150), nullable=False)
    haber_basligi = Column(String(350), nullable=False)
    haber_metni = Column(Text, nullable=False)
    haber_url = Column(String(500), unique=True, nullable=False)
    analiz_durumu = Column(String(40), default="beklemede", nullable=False, index=True)  # beklemede | islendi | ilan_olusturuldu | alakasiz
    cikarilan_veri = Column(JSON, default=dict, nullable=True)
    iliskili_ilan_id = Column(Integer, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True)
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    job = relationship("Job", back_populates="news_items")


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    ilan_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    aday_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ozgecmis_id = Column(Integer, ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    uyum_skoru = Column(Float, default=0.0, nullable=False)
    notlar = Column(Text, nullable=True)
    durum = Column(String(40), default="Inceleniyor", nullable=False)  # Inceleniyor | Mulakat | Olumlu | Olumsuz
    basvuru_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    job = relationship("Job", back_populates="applications")
    candidate = relationship("User", back_populates="applications")
    resume = relationship("Resume", back_populates="applications")


class SavedAlert(Base):
    __tablename__ = "saved_alerts"

    id = Column(Integer, primary_key=True, index=True)
    kullanici_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ad = Column(String(150), nullable=False)
    filtre_json = Column(JSON, default=dict, nullable=False)
    cv_eslesme_aktif = Column(Boolean, default=False, nullable=False)
    min_uyum_skoru = Column(Float, default=50.0, nullable=False)
    aktif = Column(Boolean, default=True, nullable=False)
    son_bildirilen_ilan_idleri = Column(JSON, default=list, nullable=False)
    son_kontrol_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="alerts")


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id = Column(Integer, primary_key=True, index=True)
    kullanici_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    uyari_id = Column(Integer, ForeignKey("saved_alerts.id", ondelete="CASCADE"), nullable=True)
    eposta = Column(String(255), nullable=False)
    konu = Column(String(255), nullable=False)
    icerik = Column(Text, nullable=False)
    eslesen_ilan_sayisi = Column(Integer, default=0, nullable=False)
    gonderim_durumu = Column(String(40), default="simule_edildi", nullable=False)  # gonderildi | simule_edildi | hata
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class SavedJob(Base):
    __tablename__ = "saved_jobs"

    id = Column(Integer, primary_key=True, index=True)
    kullanici_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ilan_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class FeedSource(Base):
    __tablename__ = "feed_sources"

    id = Column(Integer, primary_key=True, index=True)
    kaynak_adi = Column(String(150), nullable=False)
    url = Column(String(500), unique=True, nullable=False)
    tip = Column(String(32), default="haber_rss", nullable=False)  # rss | haber_rss
    aktif = Column(Boolean, default=True, nullable=False)
    son_tarama_tarihi = Column(DateTime(timezone=True), nullable=True)
    olusturma_tarihi = Column(DateTime(timezone=True), default=utc_now, nullable=False)
