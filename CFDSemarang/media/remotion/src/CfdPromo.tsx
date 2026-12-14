import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";

export const cfdPromoSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  cta: z.string(),
  finalText: z.string(),
});

const QR_SRC = staticFile("qr-cfdsemarang.svg");
const QR_LABEL = "cfdsemarang.aidanrn06.workers.dev";
const SHOTS = [
  { src: staticFile("assets/flow/shot-01-hook.mp4"), from: 0, duration: 2, text: "CAR FREE DAY SEMARANG", sub: "Lapak UMKM CFD Semarang", fit: "cover" as const, startFrom: 0 },
  { src: staticFile("assets/flow/shot-02-umkm.mp4"), from: 2, duration: 4, text: "Jualan di CFD? Bisa banget.", sub: "Rame pengunjung, peluang UMKM", fit: "cover" as const, startFrom: 0 },
  { src: staticFile("assets/flow/shot-03-site-date.mp4"), from: 6, duration: 4, text: "Pilih Minggu", sub: "Booking online tanpa ribet", fit: "contain" as const, startFrom: 0 },
  { src: staticFile("assets/flow/shot-04-spot-map.mp4"), from: 10, duration: 9, text: "Pilih Lapak 3x3 m", sub: "Lihat peta, pilih lapak, lalu pesan sampai selesai", fit: "contain" as const, startFrom: 60 },
];

const ShotOverlay: React.FC<{ text: string; sub: string }> = ({ text, sub }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(17,17,17,0.15) 0%, rgba(17,17,17,0.1) 45%, rgba(17,17,17,0.72) 100%)" }} />
      <AbsoluteFill style={{ justifyContent: "flex-end", padding: "70px 56px 180px", opacity: enter, transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px)` }}>
        <div style={{ fontSize: 24, letterSpacing: 3, color: "#F9D908", marginBottom: 14, fontWeight: 700 }}>CFD SEMARANG</div>
        <div style={{ fontSize: 68, lineHeight: 1.08, fontWeight: 800, textShadow: "0 8px 30px rgba(0,0,0,.45)" }}>{text}</div>
        <div style={{ fontSize: 34, marginTop: 16, color: "#f2f2f2", textShadow: "0 4px 16px rgba(0,0,0,.45)" }}>{sub}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const CfdPromo: React.FC<z.infer<typeof cfdPromoSchema>> = ({ finalText }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const finalStart = 19 * fps;
  const finalProgress = interpolate(frame, [finalStart, finalStart + 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const finalY = interpolate(finalProgress, [0, 1], [60, 0]);
  const qrScale = interpolate(spring({ frame: Math.max(0, frame - finalStart - 6), fps, config: { damping: 200 } }), [0, 1], [0.9, 1]);

  return (
    <AbsoluteFill style={{ background: "#111", color: "#fff", fontFamily: "Arial, sans-serif" }}>
      {SHOTS.map((shot) => (
        <Sequence key={shot.src} from={shot.from * fps} durationInFrames={shot.duration * fps}>
          <AbsoluteFill style={{ background: "#111" }}>
            <OffthreadVideo
              src={shot.src}
              startFrom={shot.startFrom}
              style={{ width: "100%", height: "100%", objectFit: shot.fit, background: "#111" }}
              muted
            />
            <ShotOverlay text={shot.text} sub={shot.sub} />
          </AbsoluteFill>
        </Sequence>
      ))}

      {frame >= finalStart ? (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 72, textAlign: "center", opacity: finalProgress, background: "linear-gradient(180deg, #D63426 0%, #111 55%, #111 100%)" }}>
          <div style={{ transform: `translateY(${finalY}px)`, width: "100%" }}>
            <div style={{ fontSize: 28, letterSpacing: 4, color: "#F9D908", marginBottom: 24 }}>CFD SEMARANG</div>
            <h1 style={{ fontSize: 64, lineHeight: 1.1, margin: "0 auto 36px", maxWidth: 900, whiteSpace: "pre-wrap" }}>{finalText}</h1>
            <div style={{ display: "inline-block", background: "#fff", padding: 24, borderRadius: 32, boxShadow: "0 18px 60px rgba(0,0,0,0.35)", transform: `scale(${qrScale})` }}>
              <Img src={QR_SRC} alt="QR code ke situs CFDSemarang" style={{ width: 520, height: 520, display: "block" }} />
            </div>
            <div style={{ marginTop: 28, fontSize: 30, color: "#f2f2f2", letterSpacing: 0.5 }}>Scan untuk booking</div>
            <div style={{ marginTop: 8, fontSize: 24, color: "#F9D908", wordBreak: "break-all" }}>{QR_LABEL}</div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
