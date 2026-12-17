import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
          borderRadius: "8px",
        }}
      >
        <svg width="24" height="24" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M8 28C12 24 16 32 20 28" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" />
          <path d="M8 20C14 14 20 26 26 20" stroke="#84CC16" strokeWidth="4" strokeLinecap="round" />
          <path d="M8 12C16 4 24 20 32 12" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
