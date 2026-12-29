import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "WebGIS Ekonomi Klaten & Indikator Strategis Solo Raya — BPS Klaten";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #06101C 0%, #0F3D6E 60%, #07192D 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top BPS Tri-Color Ribbon */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", height: 10, width: 110, borderRadius: 99, overflow: "hidden" }}>
            <div style={{ flex: 1, background: "#0093DD" }} />
            <div style={{ flex: 1, background: "#68B92E" }} />
            <div style={{ flex: 1, background: "#F7941D" }} />
          </div>
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#7DD3FC",
              letterSpacing: "0.06em",
            }}
          >
            BPS KABUPATEN KLATEN · BAGIAN IPDS
          </span>
        </div>

        {/* Center Title */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            WebGIS Ekonomi Klaten &amp; Indikator Solo Raya
          </div>
          <div
            style={{
              fontSize: 26,
              color: "#CBD5E1",
              lineHeight: 1.4,
              maxWidth: 960,
            }}
          >
            Observatorium 14 Indikator Strategis BPS (Auto-Sync Web API RI) &amp;
            Pemetaan Spasial LBS/GEOINT 26 Kecamatan Kabupaten Klaten.
          </div>
        </div>

        {/* Bottom Stats Pills */}
        <div style={{ display: "flex", gap: 18 }}>
          {[
            { label: "7 Kab/Kota Solo Raya", bg: "#005BAA" },
            { label: "14 Indikator Resmi BPS", bg: "#16A34A" },
            { label: "26 Kecamatan · 292 Titik", bg: "#EA580C" },
          ].map((b) => (
            <div
              key={b.label}
              style={{
                padding: "12px 22px",
                borderRadius: 12,
                background: b.bg,
                fontSize: 20,
                fontWeight: 700,
                color: "#FFFFFF",
              }}
            >
              {b.label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
