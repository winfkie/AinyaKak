"use client";

import { useState } from "react";
import { Play, X } from "lucide-react";

interface InstagramReelsShowcaseProps {
  reels?: string[];
}

const DEFAULT_REELS = [
  "/reels/pethron-roni-20s-logo-baru.mp4",
  "/reels/PethronPromo.mp4",
];

export default function InstagramReelsShowcase({ reels = DEFAULT_REELS }: InstagramReelsShowcaseProps) {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});

  const list = reels.length > 0 ? reels : DEFAULT_REELS;
  const slots = [0, 1].map((idx) => list[idx] ?? null);

  return (
    <section className="mx-auto w-full max-w-6xl border-t border-line px-4 py-16 sm:px-6 lg:py-24">
      <div className="flex flex-col items-center text-center">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Intip alurnya di{" "}
          <span className="font-editorial font-normal text-sky-dark">@pethron.pitch</span>
        </h2>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-slate">
          Nggak mau ketinggalan update dari kami? Stay tuned di @pethron.pitch.
        </p>

        <div className="mt-10 grid w-full max-w-md grid-cols-2 gap-4 sm:max-w-lg sm:gap-6">
          {slots.map((videoSrc, index) => {
            const hasFailed = videoSrc ? failedVideos[videoSrc] : true;
            return videoSrc && !hasFailed ? (
              <button
                key={videoSrc}
                type="button"
                onClick={() => setActiveVideo(videoSrc)}
                className="group relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-line bg-ink/5 text-left shadow-sm transition hover:scale-[1.02] hover:shadow-md"
              >
                <video
                  src={videoSrc}
                  muted
                  playsInline
                  preload="metadata"
                  onError={() => {
                    setFailedVideos((prev) => ({ ...prev, [videoSrc]: true }));
                  }}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-ink/25 transition group-hover:bg-ink/35">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-ink shadow-md transition group-hover:scale-110">
                    <Play className="h-5 w-5 fill-current pl-0.5" />
                  </span>
                </div>
              </button>
            ) : (
              <div
                key={`placeholder-${index}`}
                className="flex aspect-[9/16] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas p-4 text-center"
              >
                <span className="text-xs font-medium text-slate">
                  Belum ada video di public/reels
                </span>
              </div>
            );
          })}
        </div>

        <a
          href="https://instagram.com/pethron.pitch"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:bg-ink-hover"
        >
          Lihat konten di Instagram
        </a>
      </div>

      {activeVideo ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup pemutar video"
            onClick={() => setActiveVideo(null)}
            className="absolute inset-0 bg-ink/70 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-sm overflow-hidden rounded-3xl bg-black shadow-2xl">
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Tutup"
              className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
            >
              <X className="h-5 w-5" />
            </button>
            <video
              src={activeVideo}
              controls
              playsInline
              autoPlay
              className="aspect-[9/16] w-full bg-black object-contain"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
