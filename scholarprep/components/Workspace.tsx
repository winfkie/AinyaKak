"use client";

import { useEffect, useState } from "react";
import { EssayScorer } from "./EssayScorer";
import { InterviewSim } from "./InterviewSim";
import { IconFileText, IconMessages } from "./icons";

type TabId = "essay" | "interview";

const HASH_BY_TAB: Record<TabId, string> = { essay: "#workspace", interview: "#wawancara" };

function tabFromHash(): TabId | null {
  if (typeof window === "undefined") return null;
  if (window.location.hash === HASH_BY_TAB.interview) return "interview";
  if (window.location.hash === HASH_BY_TAB.essay) return "essay";
  return null;
}

const TABS = [
  {
    id: "essay" as const,
    label: "Cek Skor Esai",
    short: "Skor Esai",
    icon: IconFileText,
    hint: "Skor 0-100 · 2 ringkasan gratis",
  },
  {
    id: "interview" as const,
    label: "Simulasi Wawancara",
    short: "Wawancara",
    icon: IconMessages,
    hint: "2 pertanyaan gratis · lanjut 7 + laporan",
  },
];

export function Workspace() {
  const [tab, setTab] = useState<TabId>("essay");
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];

  useEffect(() => {
    const fromHash = tabFromHash();
    if (fromHash) setTab(fromHash);
    function onHash() {
      const next = tabFromHash();
      if (next) setTab(next);
    }
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function selectTab(next: TabId) {
    setTab(next);
    const hash = HASH_BY_TAB[next];
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }
  }

  return (
    <div id="workspace" className="scroll-mt-24">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Fitur ScholarPrep"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200/80 bg-white/85 p-1.5 shadow-sm backdrop-blur sm:inline-flex sm:w-auto"
        >
          {TABS.map((item) => {
            const isActive = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`tab-${item.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${item.id}`}
                onClick={() => selectTab(item.id)}
                className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition sm:justify-start ${
                  isActive
                    ? "bg-gradient-to-b from-[#2749A3] to-[#1B3378] text-white shadow-navy"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-white" : "text-navy"}`} />
                <span className="sm:hidden">{item.short}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        <p className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
          {active.hint}
        </p>
      </div>

      <div
        role="tabpanel"
        id="panel-essay"
        aria-labelledby="tab-essay"
        className={tab === "essay" ? "animate-fade-in" : "hidden"}
      >
        <EssayScorer />
      </div>

      <div
        role="tabpanel"
        id="panel-interview"
        aria-labelledby="tab-interview"
        className={tab === "interview" ? "animate-fade-in" : "hidden"}
      >
        <InterviewSim />
      </div>
    </div>
  );
}
