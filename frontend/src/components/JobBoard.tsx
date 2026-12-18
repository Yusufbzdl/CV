"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  BellPlus,
  Bookmark,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Filter,
  MapPin,
  Newspaper,
  RotateCcw,
  Search,
  Sparkles,
  CheckCircle2,
  X,
} from "lucide-react";
import { apiFetch, Application, Job, User } from "@/lib/api";

interface JobBoardProps {
  token: string | null;
  user: User | null;
  onRequireAuth: () => void;
  onNavigateTab: (tab: "candidate" | "employer" | "ingestion") => void;
}

const WORK_MODEL_LABEL: Record<string, string> = {
  uzaktan: "Uzaktan",
  hibrit: "Hibrit",
  ofis: "Ofis",
};

export default function JobBoard({
  token,
  user,
  onRequireAuth,
  onNavigateTab,
}: JobBoardProps) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyMsg, setApplyMsg] = useState<string | null>(null);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<number>>(new Set());
  const [savedJobIds, setSavedJobIds] = useState<Set<number>>(new Set());

  // Detail & Apply modal
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [applyNote, setApplyNote] = useState("");
  const [applying, setApplying] = useState(false);

  // Filters
  const [q, setQ] = useState("");
  const [sehir, setSehir] = useState("");
  const [ilce, setIlce] = useState("");
  const [calismaModeli, setCalismaModeli] = useState("");
  const [kaynakTipi, setKaynakTipi] = useState("");
  const [sektor, setSektor] = useState("");
  const [maxDeneyim, setMaxDeneyim] = useState("");
  const [yayinGun, setYayinGun] = useState("");
  const [sirala, setSirala] = useState("en_yeni");
  const [useCv, setUseCv] = useState(false);

  const fetchMyApplications = useCallback(async () => {
    if (!token || user?.rol !== "aday") {
      setAppliedJobIds(new Set());
      setSavedJobIds(new Set());
      return;
    }
    try {
      const [apps, saved] = await Promise.all([
        apiFetch<Application[]>("/api/jobs/my/applications", {}, token),
        apiFetch<Job[]>("/api/jobs/my/saved", {}, token),
      ]);
      setAppliedJobIds(new Set(apps.map((a) => a.ilan_id)));
      setSavedJobIds(new Set(saved.map((j) => j.id)));
    } catch {
      // ignore
    }
  }, [token, user]);

  const toggleSaveJob = async (jobId: number) => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    if (user.rol !== "aday") return;
    const isSaved = savedJobIds.has(jobId);
    try {
      await apiFetch(
        `/api/jobs/${jobId}/save`,
        { method: isSaved ? "DELETE" : "POST" },
        token
      );
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(jobId);
        else next.add(jobId);
        return next;
      });
    } catch {
      // ignore
    }
  };

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (sehir.trim()) params.set("sehir", sehir.trim());
      if (ilce.trim()) params.set("ilce", ilce.trim());
      if (calismaModeli) params.set("calisma_modeli", calismaModeli);
      if (kaynakTipi) params.set("kaynak_tipi", kaynakTipi);
      if (sektor.trim()) params.set("sektor", sektor.trim());
      if (maxDeneyim !== "") params.set("max_deneyim", maxDeneyim);
      if (yayinGun) params.set("yayin_gun", yayinGun);
      if (sirala) params.set("sirala", sirala);
      if (useCv) params.set("use_cv", "true");
      params.set("page", String(page));
      params.set("page_size", String(pageSize));

      const res = await apiFetch<{ items: Job[]; total: number }>(
        `/api/jobs?${params.toString()}`,
        {},
        token
      );
      setJobs(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "İlanlar yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [q, sehir, ilce, calismaModeli, kaynakTipi, sektor, maxDeneyim, yayinGun, sirala, useCv, page, token]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    fetchMyApplications();
  }, [fetchMyApplications]);

  const resetFilters = () => {
    setQ("");
    setSehir("");
    setIlce("");
    setCalismaModeli("");
    setKaynakTipi("");
    setSektor("");
    setMaxDeneyim("");
    setYayinGun("");
    setSirala("en_yeni");
    setUseCv(false);
    setPage(1);
  };

  const handleSaveSearchAsAlert = async () => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    if (user.rol !== "aday") {
      setApplyMsg("Akıllı uyarı kaydetmek için Aday hesabı ile giriş yapın.");
      return;
    }
    const filtre_json: Record<string, string> = {};
    if (q.trim()) filtre_json.q = q.trim();
    if (sehir.trim()) filtre_json.sehir = sehir.trim();
    if (calismaModeli) filtre_json.calisma_modeli = calismaModeli;
    if (kaynakTipi) filtre_json.kaynak_tipi = kaynakTipi;
    const alertTitle = [q.trim(), sehir.trim(), kaynakTipi].filter(Boolean).join(" • ") || "Genel İlan Uyarısı";
    try {
      await apiFetch(
        "/api/alerts",
        {
          method: "POST",
          body: JSON.stringify({
            ad: alertTitle,
            filtre_json,
            cv_eslesme_aktif: useCv,
            min_uyum_skoru: 50,
          }),
        },
        token
      );
      setApplyMsg(`"${alertTitle}" akıllı uyarı olarak kaydedildi!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uyarı kaydedilemedi.");
    }
  };

  const handleApply = async (jobId: number, note?: string) => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    if (user.rol !== "aday") {
      setApplyMsg("Başvuru yapmak için Aday hesabı ile giriş yapmalısınız.");
      return;
    }
    setApplying(true);
    setApplyMsg(null);
    setError(null);
    try {
      await apiFetch(
        `/api/jobs/${jobId}/apply`,
        { method: "POST", body: JSON.stringify({ notlar: note?.trim() || null }) },
        token
      );
      setApplyMsg("Başvurunuz başarıyla alındı!");
      setAppliedJobIds((prev) => new Set(prev).add(jobId));
      setSelectedJob(null);
      setApplyNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Başvuru gönderilemedi.");
    } finally {
      setApplying(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-200 ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Yapay Zeka Destekli Çok Kaynaklı Kariyer Ekosistemi
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              Sadece İlan Panolarını Değil, İstihdam Haberlerini de Yakalayın
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Doğrudan işveren ilanları, açık kariyer akışları ve ekonomi/sanayi haberlerinden NLP ile çıkarılan{" "}
              <span className="text-amber-300 font-semibold">erken aşama işe alım fırsatları</span> tek merkezde.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onNavigateTab("candidate")}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-blue-50 transition"
            >
              <FileText className="h-4 w-4 text-blue-600" />
              CV Yükle & Eşleş
            </button>
            <button
              onClick={() => {
                setKaynakTipi("haber");
                setPage(1);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30 transition"
            >
              <Newspaper className="h-4 w-4" />
              Haber Fırsatlarını Gör
            </button>
            <button
              onClick={() => onNavigateTab("employer")}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/20 hover:bg-white/20 transition"
            >
              <Building2 className="h-4 w-4" />
              İlan Yayınla
            </button>
          </div>
        </div>
      </section>

      {/* Search & Filter Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Gelişmiş Arama ve CV Eşleştirme
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setKaynakTipi(kaynakTipi === "haber" ? "" : "haber");
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                kaynakTipi === "haber"
                  ? "bg-amber-100 text-amber-900 ring-1 ring-amber-300"
                  : "bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-800"
              }`}
            >
              <Newspaper className="h-3.5 w-3.5" />
              Yalnızca Haber Duyuruları
            </button>
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sıfırla
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Pozisyon, beceri veya şirket..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition"
            />
          </div>

          <input
            type="text"
            value={sehir}
            onChange={(e) => {
              setSehir(e.target.value);
              setPage(1);
            }}
            placeholder="Şehir (ör. İstanbul)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <input
            type="text"
            value={ilce}
            onChange={(e) => {
              setIlce(e.target.value);
              setPage(1);
            }}
            placeholder="İlçe (ör. Kadıköy)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <select
            value={calismaModeli}
            onChange={(e) => {
              setCalismaModeli(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white"
          >
            <option value="">Tüm Çalışma Modelleri</option>
            <option value="uzaktan">Uzaktan</option>
            <option value="hibrit">Hibrit</option>
            <option value="ofis">Ofis</option>
          </select>

          <select
            value={kaynakTipi}
            onChange={(e) => {
              setKaynakTipi(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white"
          >
            <option value="">Tüm Kaynaklar</option>
            <option value="isveren">Doğrudan İşveren</option>
            <option value="site">İlan Sitesi</option>
            <option value="haber">Haber Duyurusu</option>
          </select>

          <input
            type="text"
            value={sektor}
            onChange={(e) => {
              setSektor(e.target.value);
              setPage(1);
            }}
            placeholder="Sektör (ör. Bilişim)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <input
            type="number"
            min={0}
            max={30}
            value={maxDeneyim}
            onChange={(e) => {
              setMaxDeneyim(e.target.value);
              setPage(1);
            }}
            placeholder="Maks. Deneyim (Yıl)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />

          <select
            value={yayinGun}
            onChange={(e) => {
              setYayinGun(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white"
          >
            <option value="">Tüm Tarihler</option>
            <option value="1">Son 24 Saat</option>
            <option value="7">Son 7 Gün</option>
            <option value="30">Son 30 Gün</option>
          </select>

          <label className="flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 text-sm font-semibold text-purple-900 cursor-pointer hover:bg-purple-100/70 transition">
            <input
              type="checkbox"
              checked={useCv}
              onChange={(e) => {
                setUseCv(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded text-purple-600"
            />
            <Sparkles className="h-4 w-4 text-purple-600" />
            CV Uyumuyla Sırala
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Toplam <strong className="text-slate-800">{total}</strong> aktif ilan listeleniyor
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sirala}
              onChange={(e) => {
                setSirala(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="en_yeni">Sırala: En Yeni</option>
              <option value="uyum_skoru">Sırala: CV Uyumu</option>
              <option value="deneyim_artan">Sırala: Deneyim (Artan)</option>
              <option value="deneyim_azalan">Sırala: Deneyim (Azalan)</option>
            </select>
            <button
              type="button"
              onClick={handleSaveSearchAsAlert}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
            >
              <BellPlus className="h-3.5 w-3.5" />
              Bu Aramayı Uyarı Yap
            </button>
          </div>
        </div>
      </section>

      {applyMsg && (
        <div className="animate-fade-in-up flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {applyMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <p className="text-base font-semibold text-slate-700">Uygun İlan Bulunamadı</p>
          <p className="text-sm text-slate-500">Filtreleri genişleterek veya sıfırlayarak yeniden deneyebilirsiniz.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {jobs.map((job) => {
            const isApplied = appliedJobIds.has(job.id);
            const leftBorder =
              job.kaynak_tipi === "isveren"
                ? "border-l-4 border-l-emerald-500"
                : job.kaynak_tipi === "haber"
                ? "border-l-4 border-l-amber-500"
                : "border-l-4 border-l-blue-500";

            return (
              <article
                key={job.id}
                className={`rounded-2xl border border-slate-200 ${leftBorder} bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setSelectedJob(job)}
                        className="text-left text-lg font-bold text-slate-900 hover:text-blue-700 transition"
                      >
                        {job.baslik}
                      </button>

                      {job.dogrulanmis_ilan && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Doğrulanmış İlan
                        </span>
                      )}

                      {job.kaynak_tipi === "haber" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                          <Newspaper className="h-3.5 w-3.5" />
                          Haber Kaynaklı Fırsat
                        </span>
                      )}

                      {job.kaynak_tipi === "site" && (
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                          İlan Sitesi
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {job.sirket_adi}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {job.sehir}
                        {job.ilce ? ` / ${job.ilce}` : ""}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {WORK_MODEL_LABEL[job.calisma_modeli] || job.calisma_modeli}
                      </span>
                      {job.deneyim_yili > 0 && (
                        <span className="text-xs font-medium text-slate-500">
                          Min. {job.deneyim_yili} yıl deneyim
                        </span>
                      )}
                      {job.maas_araligi && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {job.maas_araligi}
                        </span>
                      )}
                    </div>
                  </div>

                  {job.uyum_skoru !== null && job.uyum_skoru !== undefined && (
                    <div className="rounded-xl bg-gradient-to-br from-purple-50 to-indigo-50 px-4 py-2 text-center ring-1 ring-purple-200 shadow-sm">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700">
                        CV Uyumu
                      </div>
                      <div className="text-xl font-extrabold text-purple-900">%{job.uyum_skoru}</div>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {job.aciklama}
                </p>

                {job.haber_etiketleri && (job.haber_etiketleri.alim_sayisi || job.haber_etiketleri.egitim_sarti) && (
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-amber-900 bg-amber-50/80 rounded-xl p-2.5 border border-amber-200/70">
                    {job.haber_etiketleri.alim_sayisi && (
                      <span>
                        <strong>Alım Sayısı:</strong> {job.haber_etiketleri.alim_sayisi} kişi
                      </span>
                    )}
                    {job.haber_etiketleri.egitim_sarti && (
                      <span>
                        <strong>Eğitim Şartı:</strong> {job.haber_etiketleri.egitim_sarti}
                      </span>
                    )}
                    {job.haber_etiketleri.brans && (
                      <span>
                        <strong>Branş:</strong> {job.haber_etiketleri.brans}
                      </span>
                    )}
                  </div>
                )}

                {job.gerekli_beceriler.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.gerekli_beceriler.map((skill) => {
                      const matched = job.eslesen_beceriler?.includes(skill.toLowerCase());
                      return (
                        <span
                          key={skill}
                          className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${
                            matched
                              ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {skill}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="text-xs text-slate-500 space-y-1">
                    <div>
                      <strong>Kaynak:</strong> {job.kaynak_adi || "Platform"}
                      {job.kaynak_url && (
                        <a
                          href={job.kaynak_url}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                        >
                          Orijinal Bağlantı <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    {job.ek_kaynaklar && job.ek_kaynaklar.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-600">Tekilleştirilmiş Ek Kaynaklar:</span>
                        {job.ek_kaynaklar.map((src, idx) =>
                          src.kaynak_url ? (
                            <a
                              key={idx}
                              href={src.kaynak_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {src.kaynak_adi}
                            </a>
                          ) : (
                            <span key={idx}>{src.kaynak_adi}</span>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleSaveJob(job.id)}
                      className={`rounded-xl border p-2 transition ${
                        savedJobIds.has(job.id)
                          ? "border-amber-300 bg-amber-50 text-amber-600"
                          : "border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50"
                      }`}
                      title={savedJobIds.has(job.id) ? "Favorilerden Kaldır" : "İlanı Kaydet"}
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setSelectedJob(job)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      Detaylar
                    </button>

                    {job.kaynak_tipi === "isveren" ? (
                      isApplied ? (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Başvuruldu
                        </span>
                      ) : (
                        <button
                          onClick={() => handleApply(job.id)}
                          className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition"
                        >
                          Hemen Başvur
                        </button>
                      )
                    ) : job.kaynak_url ? (
                      <a
                        href={job.kaynak_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
                      >
                        Kaynağa Git & Başvur
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" /> Önceki
              </button>
              <span className="text-xs font-medium text-slate-600">
                Sayfa {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                Sonraki <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Job Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="animate-modal-pop max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">{selectedJob.baslik}</h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  {selectedJob.sirket_adi} • {selectedJob.sehir}
                  {selectedJob.ilce ? ` / ${selectedJob.ilce}` : ""} •{" "}
                  {WORK_MODEL_LABEL[selectedJob.calisma_modeli] || selectedJob.calisma_modeli}
                </p>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              <h4 className="font-bold text-slate-900">İş Tanımı</h4>
              <p className="whitespace-pre-wrap">{selectedJob.aciklama}</p>
            </div>

            {selectedJob.aranan_nitelikler && (
              <div className="space-y-1 text-sm text-slate-700">
                <h4 className="font-bold text-slate-900">Aranan Nitelikler</h4>
                <p>{selectedJob.aranan_nitelikler}</p>
              </div>
            )}

            {selectedJob.uyum_skoru !== null && selectedJob.uyum_skoru !== undefined && (
              <div className="rounded-xl bg-purple-50 p-3.5 text-xs text-purple-900 space-y-1.5 border border-purple-200">
                <div className="font-bold text-sm">CV Eşleşme Özeti: %{selectedJob.uyum_skoru}</div>
                {selectedJob.eslesen_beceriler.length > 0 && (
                  <div>
                    <strong>Eşleşen Beceriler:</strong> {selectedJob.eslesen_beceriler.join(", ")}
                  </div>
                )}
                {selectedJob.eksik_beceriler.length > 0 && (
                  <div>
                    <strong>Eksik Beceriler:</strong> {selectedJob.eksik_beceriler.join(", ")}
                  </div>
                )}
              </div>
            )}

            {selectedJob.kaynak_tipi === "isveren" && !appliedJobIds.has(selectedJob.id) && (
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <textarea
                  rows={2}
                  value={applyNote}
                  onChange={(e) => setApplyNote(e.target.value)}
                  placeholder="İşverene ön yazı / not (isteğe bağlı)..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  disabled={applying}
                  onClick={() => handleApply(selectedJob.id, applyNote)}
                  className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {applying ? "Gönderiliyor..." : "Başvuruyu Tamamla"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
