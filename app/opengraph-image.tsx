import { ImageResponse } from "next/og";

export const alt = "Open Brain - live RAG portfolio demo";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(135deg, #07111f 0%, #102a5c 58%, #0b1020 100%)",
          color: "white",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            fontSize: 28,
            opacity: 0.88,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              border: "1px solid rgba(255,255,255,0.35)",
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
            }}
          >
            OB
          </div>
          Open Brain
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, lineHeight: 0.95, fontWeight: 760, maxWidth: 900 }}>
            Watch RAG happen in real time.
          </div>
          <div style={{ fontSize: 30, lineHeight: 1.35, maxWidth: 860, opacity: 0.82 }}>
            Speak or type. See retrieval, ranking, and citations live.
          </div>
        </div>
        <div style={{ fontSize: 24, opacity: 0.78 }}>
          Built by Ben Tzion Elchonen with Convex, Claude, and OpenAI embeddings.
        </div>
      </div>
    ),
    size,
  );
}
