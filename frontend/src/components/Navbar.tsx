"use client";

import React from "react";
import { Briefcase, FileText, Newspaper, Building2, BarChart3, LogIn, LogOut, UserCheck, Radar } from "lucide-react";
import { User } from "@/lib/api";

export type ActiveTab = "jobs" | "candidate" | "employer" | "ingestion" | "stats";

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  user: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export default function Navbar({
  activeTab,
  setActiveTab,
  user,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: "jobs", label: "İş İlanları", icon: <Briefcase className="w-4 h-4" /> },
    { id: "candidate", label: "CV & Uyarılar", icon: <FileText className="w-4 h-4" /> },
    { id: "employer", label: "İşveren Paneli", icon: <Building2 className="w-4 h-4" /> },
    { id: "ingestion", label: "Haber & Veri", icon: <Newspaper className="w-4 h-4" /> },
    { id: "stats", label: "Analitik", icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <button
          onClick={() => setActiveTab("jobs")}
          className="flex items-center gap-3 text-left group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm shadow-blue-600/20 transition-transform duration-200 group-hover:scale-105">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                KariyerRadar
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Canlı
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Çok Kaynaklı İlan, Haber Çıkarımı & CV Eşleştirme
            </p>
          </div>
        </button>

        <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/80 p-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all duration-200 ${
                  active
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 ring-1 ring-slate-200/80">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>{user.ad_soyad}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700 shadow-sm">
                  {user.rol === "isveren" ? "İşveren" : user.rol === "aday" ? "Aday" : "Yönetici"}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-red-600 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                Çıkış
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:from-blue-700 hover:to-indigo-700 transition-all"
            >
              <LogIn className="h-4 w-4" />
              Giriş / Kayıt
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
