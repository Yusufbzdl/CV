"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Newspaper, Play, Rss, Sparkles, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface FeedSourceItem {
  id: number;
  kaynak_adi: string;
  url: string;
  tip: string;
  aktif: boolean;
  son_tarama_tarihi?: string | null;
}

interface NewsRawItem {
  id: number;
  haber_kaynagi: string;
  haber_basligi: string;
  haber_url: string;
  analiz_durumu: string;
  iliskili_ilan_id?: number | null;
  cikarilan_veri?: {
    is_relevant?: boolean;
    alim_sayisi?: number;
    brans?: string;
    sehir?: string;
    egitim_sarti?: string;
  } | null;
}

export default function IngestionPanel() {
  const [rawNews, setRawNews] = useState<NewsRawItem[]>([]);
  const [newsFilter, setNewsFilter] = useState<string>("Tumu");
  const [sources, setSources] = useState<FeedSourceItem[]>([]);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual news ingestion form
  const [haberKaynagi, setHaberKaynagi] = useState("Ekonomi Ajansı");
  const [haberBasligi, setHaberBasligi] = useState("");
  const [haberUrl, setHaberUrl] = useState("");
  const [haberMetni, setHaberMetni] = useState("");

  // RSS form
  const [rssKaynak, setRssKaynak] = useState("");
  const [rssUrl, setRssUrl] = useState("");
  const [rssTip, setRssTip] = useState<"rss" | "haber_rss">("haber_rss");

  const loadRawNews = useCallback(async () => {
    try {
      const [newsData, srcData] = await Promise.all([
        apiFetch<NewsRawItem[]>("/api/ingestion/news-raw"),
        apiFetch<FeedSourceItem[]>("/api/ingestion/sources"),
      ]);
      setRawNews(newsData);
      setSources(srcData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Haberler yüklenemedi.");
    }
  }, []);

  useEffect(() => {
    loadRawNews();
  }, [loadRawNews]);

  const handleNewsIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResultMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ status: string; job_id?: number }>("/api/ingestion/news", {
        method: "POST",
        body: JSON.stringify({
          haber_kaynagi: haberKaynagi,
          haber_basligi: haberBasligi,
          haber_metni: haberMetni,
          haber_url: haberUrl,
        }),
      });
      setResultMsg(`Haber işlendi: ${res.status}${res.job_id ? ` (İlan #${res.job_id})` : ""}`);
      setHaberBasligi("");
      setHaberUrl("");
      setHaberMetni("");
      await loadRawNews();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Haber işlenemedi.");
    }
  };

  const handleRssIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResultMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ created: number; merged: number; skipped: number }>(
        "/api/ingestion/rss",
        {
          method: "POST",
          body: JSON.stringify({ kaynak_adi: rssKaynak, url: rssUrl, tip: rssTip }),
        }
      );
      setResultMsg(
        `RSS taraması tamamlandı: ${res.created} yeni ilan, ${res.merged} tekilleştirildi, ${res.skipped} atlandı.`
      );
      await loadRawNews();
    } catch (err) {
      setError(err instanceof Error ? err.message : "RSS taraması başarısız.");
    }
  };

  const handleSaveSource = async () => {
    if (!rssKaynak.trim() || !rssUrl.trim()) return;
    setError(null);
    try {
      await apiFetch("/api/ingestion/sources", {
        method: "POST",
        body: JSON.stringify({ kaynak_adi: rssKaynak, url: rssUrl, tip: rssTip }),
      });
      setResultMsg("RSS kaynağı periyodik tarama listesine kaydedildi.");
      await loadRawNews();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaynak kaydedilemedi.");
    }
  };

  const handleScanAllSources = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ scanned_sources: number; created: number; merged: number }>(
        "/api/ingestion/sources/scan-all",
        { method: "POST" }
      );
      setResultMsg(
        `${res.scanned_sources} aktif kaynak tarandı: ${res.created} yeni ilan, ${res.merged} tekilleştirildi.`
      );
      await loadRawNews();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Toplu tarama başarısız.");
    }
  };

  return (
    <div className="space-y-6">
      {resultMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {resultMsg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* NLP News Extraction */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Haberden İş Çıkarım Modülü (NLP)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            &quot;Yeni fabrika yatırımı&quot;, &quot;personel alımı&quot; veya &quot;kamu alım duyurusu&quot; içeren haber metinlerini analiz edip otomatik ilan kartına dönüştürür ve tekilleştirir.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setHaberKaynagi("Sanayi ve Ekonomi");
                setHaberBasligi("Eskişehir'de Yeni Fabrika Yatırımı: 180 Personel Alımı");
                setHaberUrl(`https://ekonomi.example.com/eskisehir-180-personel-${Date.now()}`);
                setHaberMetni(
                  "Anadolu Havacılık Sanayi A.Ş., Eskişehir Organize Sanayi Bölgesi'nde kuracağı yeni üretim tesisi için 180 personel alımı yapacağını duyurdu. Makine mühendisi, CNC operatörü ve elektrik teknisyeni kadroları için lisans ve meslek lisesi mezunu adaylar başvurabilecek."
                );
              }}
              className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 border border-amber-200"
            >
              Örnek: Fabrika Yatırımı
            </button>
            <button
              type="button"
              onClick={() => {
                setHaberKaynagi("Kamu Bülteni");
                setHaberBasligi("İzmir'de Kamu Alım Duyurusu: 60 Yazılım ve Sistem Uzmanı");
                setHaberUrl(`https://kamu.example.com/izmir-60-uzman-${Date.now()}`);
                setHaberMetni(
                  "Ege Dijital Hizmetler Kurumu, İzmir merkez birimlerinde görevlendirilmek üzere 60 bilişim personeli alımı için kamu alım duyurusu yayımladı. Python, React, PostgreSQL, Docker ve Linux bilen lisans mezunu adaylar aranmaktadır."
                );
              }}
              className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100 border border-blue-200"
            >
              Örnek: Kamu Alım Duyurusu
            </button>
          </div>
          <form onSubmit={handleNewsIngest} className="space-y-3">
            <input
              required
              value={haberKaynagi}
              onChange={(e) => setHaberKaynagi(e.target.value)}
              placeholder="Haber Kaynağı (ör. Ekonomi Gazetesi)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={haberBasligi}
              onChange={(e) => setHaberBasligi(e.target.value)}
              placeholder="Haber Başlığı"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={haberUrl}
              onChange={(e) => setHaberUrl(e.target.value)}
              placeholder="Haber URL (ör. https://ornek.com/haber-1)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={4}
              value={haberMetni}
              onChange={(e) => setHaberMetni(e.target.value)}
              placeholder="Haber metnini yapıştırın (ör. X A.Ş. İzmir'de 80 mühendis ve teknisyen alımı yapacak...)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Haberi Analiz Et ve İlan Çıkar
            </button>
          </form>
        </section>

        {/* RSS Feed Ingestion */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Rss className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Otomatik İlan & Haber RSS Beslemesi
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            İzin verilen kariyer siteleri veya haber RSS akışlarından düzenli veri çekip standart şemaya dönüştürür.
          </p>
          <form onSubmit={handleRssIngest} className="space-y-3">
            <input
              required
              value={rssKaynak}
              onChange={(e) => setRssKaynak(e.target.value)}
              placeholder="Kaynak Adı"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={rssUrl}
              onChange={(e) => setRssUrl(e.target.value)}
              placeholder="RSS / Atom Feed URL"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={rssTip}
              onChange={(e) => setRssTip(e.target.value as "rss" | "haber_rss")}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="haber_rss">Haber RSS (NLP Analizli)</option>
              <option value="rss">Kariyer Sitesi İlan RSS</option>
            </select>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Şimdi Tara
              </button>
              <button
                type="button"
                onClick={handleSaveSource}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Kaynağı Kaydet
              </button>
            </div>
          </form>

          {sources.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Kayıtlı Periyodik Kaynaklar ({sources.length})
                </span>
                <button
                  type="button"
                  onClick={handleScanAllSources}
                  className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Play className="h-3 w-3" /> Tümünü Tara
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {sources.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <div className="truncate pr-2">
                      <span className="font-medium text-slate-800">{s.kaynak_adi}</span>
                      <span className="ml-1.5 text-slate-400">({s.tip})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/ingestion/sources/${s.id}/toggle`, { method: "PATCH" });
                          await loadRawNews();
                        }}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          s.aktif ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {s.aktif ? "Aktif" : "Pasif"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/ingestion/sources/${s.id}`, { method: "DELETE" });
                          await loadRawNews();
                        }}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Raw News Log */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Newspaper className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-900">
              Ham Haberler ve NLP Çıkarım Kayıtları (news_raw)
            </h2>
          </div>
          <div className="flex gap-1.5">
            {["Tumu", "ilan_olusturuldu", "alakasiz"].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setNewsFilter(f)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  newsFilter === f
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f === "Tumu" ? "Tümü" : f === "ilan_olusturuldu" ? "İlan Oluşturulan" : "Alakasız"}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {rawNews
            .filter((item) => newsFilter === "Tumu" || item.analiz_durumu === newsFilter)
            .map((item) => (
            <div key={item.id} className="p-3.5 text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{item.haber_basligi}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {item.analiz_durumu}
                </span>
              </div>
              <div className="text-xs text-slate-500">
                {item.haber_kaynagi} •{" "}
                <a href={item.haber_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                  {item.haber_url}
                </a>
              </div>
              {item.cikarilan_veri?.is_relevant && (
                <div className="text-xs text-amber-800 bg-amber-50 rounded px-2.5 py-1 inline-block mt-1">
                  Branş: {item.cikarilan_veri.brans} • Şehir: {item.cikarilan_veri.sehir}
                  {item.cikarilan_veri.alim_sayisi ? ` • Alım: ${item.cikarilan_veri.alim_sayisi} kişi` : ""}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
