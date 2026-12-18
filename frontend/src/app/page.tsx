"use client";

import React, { useEffect, useState } from "react";
import Navbar, { ActiveTab } from "@/components/Navbar";
import JobBoard from "@/components/JobBoard";
import CandidateCenter from "@/components/CandidateCenter";
import EmployerPanel from "@/components/EmployerPanel";
import IngestionPanel from "@/components/IngestionPanel";
import StatsPanel from "@/components/StatsPanel";
import AuthModal from "@/components/AuthModal";
import { User } from "@/lib/api";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("jobs");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("kariyer_token");
    const savedUser = localStorage.getItem("kariyer_user");
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser) as User);
      } catch {
        localStorage.removeItem("kariyer_token");
        localStorage.removeItem("kariyer_user");
      }
    }
  }, []);

  const handleAuthSuccess = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem("kariyer_token", newToken);
    localStorage.setItem("kariyer_user", JSON.stringify(newUser));
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("kariyer_token");
    localStorage.removeItem("kariyer_user");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main key={activeTab} className="animate-fade-in-up mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === "jobs" && (
          <JobBoard
            token={token}
            user={user}
            onRequireAuth={() => setAuthOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === "candidate" && (
          <CandidateCenter token={token} user={user} onRequireAuth={() => setAuthOpen(true)} />
        )}
        {activeTab === "employer" && (
          <EmployerPanel token={token} user={user} onRequireAuth={() => setAuthOpen(true)} />
        )}
        {activeTab === "ingestion" && <IngestionPanel />}
        {activeTab === "stats" && <StatsPanel />}
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div>
            <strong className="text-slate-700">KariyerRadar</strong> — Çok Kaynaklı İş İlanı ve Haber Tabanlı Kariyer Platformu
          </div>
          <div>
            Tüm harici ilan ve haberlerde kaynak atfı ve orijinal bağlantı yönlendirmesi uygulanır.
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
