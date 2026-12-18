"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Briefcase, FileText, GitMerge, Newspaper, Send } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface PlatformStats {
  toplam_aktif_ilan: number;
  kaynak_dagilimi: Record<string, number>;
  calisma_modeli_dagilimi: Record<string, number>;
  toplam_ham_haber: number;
  tekillestirilen_ek_kaynak: number;
  toplam_basvuru: number;
  toplam_ozgecmis: number;
  populer_beceriler: Array<{ beceri: string; sayi: number }>;
}

export default function StatsPanel() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<PlatformStats>("/api/stats")
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : "İstatistikler yüklenemedi."));
  }, []);

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        İstatistikler yükleniyor...
      </div>
    );
  }

  const maxSkillCount = Math.max(1, ...(stats.populer_beceriler.map((s) => s.sayi)));

  const cards = [
    { label: "Aktif İş İlanı", value: stats.toplam_aktif_ilan, icon: <Briefcase className="h-5 w-5 text-blue-600" /> },
    { label: "Analiz Edilen Haber", value: stats.toplam_ham_haber, icon: <Newspaper className="h-5 w-5 text-amber-600" /> },
    { label: "Tekilleştirilen Kaynak", value: stats.tekillestirilen_ek_kaynak, icon: <GitMerge className="h-5 w-5 text-emerald-600" /> },
    { label: "Toplam Başvuru", value: stats.toplam_basvuru, icon: <Send className="h-5 w-5 text-indigo-600" /> },
    { label: "Yüklenen CV", value: stats.toplam_ozgecmis, icon: <FileText className="h-5 w-5 text-purple-600" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{c.label}</span>
              {c.icon}
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">En Çok Aranan Beceriler</h2>
          </div>
          {stats.populer_beceriler.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz beceri verisi yok.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.populer_beceriler.map((item) => (
                <div key={item.beceri} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span className="uppercase">{item.beceri}</span>
                    <span>{item.sayi} ilan</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${Math.round((item.sayi / maxSkillCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Kaynak ve Çalışma Modeli Dağılımı</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 space-y-2">
              <div className="text-xs font-semibold uppercase text-slate-500">Kaynak Türleri</div>
              <div className="flex justify-between text-sm">
                <span>Doğrudan İşveren</span>
                <strong>{stats.kaynak_dagilimi.isveren || 0}</strong>
              </div>
              <div className="flex justify-between text-sm">
                <span>Haber Kaynaklı Fırsat</span>
                <strong>{stats.kaynak_dagilimi.haber || 0}</strong>
              </div>
              <div className="flex justify-between text-sm">
                <span>İlan Siteleri</span>
                <strong>{stats.kaynak_dagilimi.site || 0}</strong>
              </div>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 space-y-2">
              <div className="text-xs font-semibold uppercase text-slate-500">Çalışma Modelleri</div>
              <div className="flex justify-between text-sm">
                <span>Uzaktan</span>
                <strong>{stats.calisma_modeli_dagilimi.uzaktan || 0}</strong>
              </div>
              <div className="flex justify-between text-sm">
                <span>Hibrit</span>
                <strong>{stats.calisma_modeli_dagilimi.hibrit || 0}</strong>
              </div>
              <div className="flex justify-between text-sm">
                <span>Ofis</span>
                <strong>{stats.calisma_modeli_dagilimi.ofis || 0}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
