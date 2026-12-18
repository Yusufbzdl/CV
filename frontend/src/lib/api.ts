const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface User {
  id: number;
  ad_soyad: string;
  eposta: string;
  rol: "aday" | "isveren" | "yonetici";
  sirket_adi?: string | null;
  sirket_aciklamasi?: string | null;
  sirket_web?: string | null;
}

export interface Job {
  id: number;
  baslik: string;
  sirket_adi: string;
  sehir: string;
  ilce?: string | null;
  calisma_modeli: "uzaktan" | "hibrit" | "ofis";
  sektor?: string | null;
  departman?: string | null;
  deneyim_yili: number;
  aciklama: string;
  aranan_nitelikler?: string | null;
  gerekli_beceriler: string[];
  maas_araligi?: string | null;
  basvuru_yontemi?: string | null;
  kaynak_tipi: "isveren" | "site" | "haber";
  kaynak_adi?: string | null;
  kaynak_url?: string | null;
  ek_kaynaklar: Array<{ kaynak_tipi: string; kaynak_adi: string; kaynak_url?: string }>;
  dogrulanmis_ilan: boolean;
  haber_etiketleri?: {
    etiket?: string;
    alim_sayisi?: number;
    brans?: string;
    egitim_sarti?: string;
  } | null;
  yayin_tarihi: string;
  durum: string;
  uyum_skoru?: number | null;
  eslesen_beceriler: string[];
  eksik_beceriler: string[];
}

export interface Resume {
  id: number;
  orijinal_dosya_adi: string;
  cikarilan_beceriler: string[];
  yabanci_diller: string[];
  egitim_duzeyi?: string | null;
  gecmis_unvanlar: string[];
  deneyim_yili: number;
  guncelleme_tarihi: string;
}

export interface Application {
  id: number;
  ilan_id: number;
  aday_id: number;
  uyum_skoru: number;
  notlar?: string | null;
  durum: "Inceleniyor" | "Mulakat" | "Olumlu" | "Olumsuz";
  basvuru_tarihi: string;
  aday_adi?: string | null;
  aday_eposta?: string | null;
  ilan_baslik?: string | null;
  sirket_adi?: string | null;
  aday_beceriler: string[];
}

export interface SavedAlert {
  id: number;
  ad: string;
  filtre_json: Record<string, string>;
  cv_eslesme_aktif: boolean;
  min_uyum_skoru: number;
  aktif: boolean;
  son_kontrol_tarihi: string;
}

export interface NotificationLog {
  id: number;
  eposta: string;
  konu: string;
  icerik: string;
  eslesen_ilan_sayisi: number;
  gonderim_durumu: string;
  olusturma_tarihi: string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    let message = "İstek başarısız oldu.";
    try {
      const data = await res.json();
      message = data.detail || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}
