from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth & User ---
class UserRegister(BaseModel):
    ad_soyad: str = Field(min_length=2, max_length=150)
    eposta: EmailStr
    sifre: str = Field(min_length=6, max_length=128)
    rol: str = Field(default="aday", pattern="^(aday|isveren)$")
    sirket_adi: Optional[str] = Field(default=None, max_length=200)
    sirket_aciklamasi: Optional[str] = None
    sirket_web: Optional[str] = None


class UserLogin(BaseModel):
    eposta: EmailStr
    sifre: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ad_soyad: str
    eposta: str
    rol: str
    sirket_adi: Optional[str] = None
    sirket_aciklamasi: Optional[str] = None
    sirket_web: Optional[str] = None
    olusturma_tarihi: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CompanyProfileUpdate(BaseModel):
    sirket_adi: str = Field(min_length=2, max_length=200)
    sirket_aciklamasi: Optional[str] = None
    sirket_web: Optional[str] = None


# --- Jobs ---
class JobCreate(BaseModel):
    baslik: str = Field(min_length=3, max_length=255)
    sirket_adi: Optional[str] = Field(default=None, max_length=200)
    sehir: str = Field(min_length=2, max_length=100)
    ilce: Optional[str] = Field(default=None, max_length=100)
    calisma_modeli: str = Field(default="ofis", pattern="^(uzaktan|hibrit|ofis)$")
    sektor: Optional[str] = Field(default=None, max_length=120)
    departman: Optional[str] = Field(default=None, max_length=120)
    deneyim_yili: int = Field(default=0, ge=0, le=50)
    aciklama: str = Field(min_length=10)
    aranan_nitelikler: Optional[str] = None
    gerekli_beceriler: list[str] = Field(default_factory=list)
    maas_araligi: Optional[str] = Field(default=None, max_length=120)
    basvuru_yontemi: Optional[str] = Field(default="Platform üzerinden başvuru", max_length=255)
    son_basvuru_tarihi: Optional[datetime] = None


class JobUpdate(BaseModel):
    baslik: Optional[str] = Field(default=None, min_length=3, max_length=255)
    sehir: Optional[str] = Field(default=None, min_length=2, max_length=100)
    ilce: Optional[str] = None
    calisma_modeli: Optional[str] = Field(default=None, pattern="^(uzaktan|hibrit|ofis)$")
    sektor: Optional[str] = None
    departman: Optional[str] = None
    deneyim_yili: Optional[int] = Field(default=None, ge=0, le=50)
    aciklama: Optional[str] = None
    aranan_nitelikler: Optional[str] = None
    gerekli_beceriler: Optional[list[str]] = None
    maas_araligi: Optional[str] = None
    basvuru_yontemi: Optional[str] = None
    son_basvuru_tarihi: Optional[datetime] = None
    durum: Optional[str] = Field(default=None, pattern="^(aktif|pasif)$")


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    baslik: str
    sirket_adi: str
    sehir: str
    ilce: Optional[str] = None
    calisma_modeli: str
    sektor: Optional[str] = None
    departman: Optional[str] = None
    deneyim_yili: int
    aciklama: str
    aranan_nitelikler: Optional[str] = None
    gerekli_beceriler: list[str] = []
    maas_araligi: Optional[str] = None
    basvuru_yontemi: Optional[str] = None
    son_basvuru_tarihi: Optional[datetime] = None
    kaynak_tipi: str
    kaynak_adi: Optional[str] = None
    kaynak_url: Optional[str] = None
    ek_kaynaklar: list[dict[str, Any]] = []
    dogrulanmis_ilan: bool
    haber_etiketleri: Optional[dict[str, Any]] = None
    isveren_id: Optional[int] = None
    yayin_tarihi: datetime
    durum: str
    uyum_skoru: Optional[float] = None
    eslesen_beceriler: list[str] = []
    eksik_beceriler: list[str] = []


class JobListResponse(BaseModel):
    items: list[JobOut]
    total: int
    page: int
    page_size: int


# --- Applications ---
class ApplicationCreate(BaseModel):
    ozgecmis_id: Optional[int] = None
    notlar: Optional[str] = None


class ApplicationStatusUpdate(BaseModel):
    durum: str = Field(pattern="^(Inceleniyor|Mulakat|Olumlu|Olumsuz)$")


class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ilan_id: int
    aday_id: int
    ozgecmis_id: Optional[int] = None
    uyum_skoru: float
    notlar: Optional[str] = None
    durum: str
    basvuru_tarihi: datetime
    aday_adi: Optional[str] = None
    aday_eposta: Optional[str] = None
    ilan_baslik: Optional[str] = None
    sirket_adi: Optional[str] = None
    aday_beceriler: list[str] = []


# --- Resumes ---
class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kullanici_id: int
    orijinal_dosya_adi: str
    cikarilan_beceriler: list[str]
    yabanci_diller: list[str]
    egitim_duzeyi: Optional[str] = None
    gecmis_unvanlar: list[str]
    deneyim_yili: float
    guncelleme_tarihi: datetime


# --- News & Ingestion ---
class NewsIngestItem(BaseModel):
    haber_kaynagi: str = Field(min_length=2, max_length=150)
    haber_basligi: str = Field(min_length=5, max_length=350)
    haber_metni: str = Field(min_length=20)
    haber_url: str = Field(min_length=5, max_length=500)


class FeedSourceItem(BaseModel):
    kaynak_adi: str
    url: str
    tip: str = Field(default="rss", pattern="^(rss|haber_rss)$")


class NewsRawOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    haber_kaynagi: str
    haber_basligi: str
    haber_url: str
    analiz_durumu: str
    cikarilan_veri: Optional[dict[str, Any]] = None
    iliskili_ilan_id: Optional[int] = None
    olusturma_tarihi: datetime


# --- Smart Alerts ---
class AlertCreate(BaseModel):
    ad: str = Field(min_length=2, max_length=150)
    filtre_json: dict[str, Any] = Field(default_factory=dict)
    cv_eslesme_aktif: bool = False
    min_uyum_skoru: float = Field(default=50.0, ge=0.0, le=100.0)


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ad: str
    filtre_json: dict[str, Any]
    cv_eslesme_aktif: bool
    min_uyum_skoru: float
    aktif: bool
    son_kontrol_tarihi: datetime
    olusturma_tarihi: datetime


class NotificationLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uyari_id: Optional[int] = None
    eposta: str
    konu: str
    icerik: str
    eslesen_ilan_sayisi: int
    gonderim_durumu: str
    olusturma_tarihi: datetime


class FeedSourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    kaynak_adi: str
    url: str
    tip: str
    aktif: bool
    son_tarama_tarihi: Optional[datetime] = None
    olusturma_tarihi: datetime


class PlatformStatsOut(BaseModel):
    toplam_aktif_ilan: int
    kaynak_dagilimi: dict[str, int]
    calisma_modeli_dagilimi: dict[str, int]
    toplam_ham_haber: int
    tekillestirilen_ek_kaynak: int
    toplam_basvuru: int
    toplam_ozgecmis: int
    populer_beceriler: list[dict[str, Any]]
