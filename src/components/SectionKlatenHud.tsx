import React from "react";

/**
 * Clean Klaten Heritage Backdrop — subtle regal Wayang Gunungan watermarks
 * & Batik Kawung corner ornaments framing sections without clutter.
 */
export default function SectionKlatenHud({
  theme = "light",
}: {
  theme?: "light" | "dark";
}) {
  const strokeMain = theme === "dark" ? "#7DD3FC" : "#0F3D6E";
  const strokeGold = theme === "dark" ? "#FBBF24" : "#855828";
  const fillTint = theme === "dark" ? "#38BDF8" : "#0F3D6E";
  const gununganOp = theme === "dark" ? 0.15 : 0.12;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Top-Left Batik Kawung Rosette Anchor */}
      <svg
        width="260"
        height="260"
        viewBox="-130 -130 260 260"
        className="absolute -left-10 top-6 h-56 w-56 sm:h-64 sm:w-64"
      >
        <g
          transform="scale(2.4)"
          fill="none"
          stroke={strokeMain}
          strokeWidth="0.9"
          opacity={gununganOp * 0.9}
        >
          <ellipse cx="0" cy="-16" rx="7.5" ry="13" fill={fillTint} fillOpacity="0.14" />
          <ellipse cx="0" cy="16" rx="7.5" ry="13" fill={fillTint} fillOpacity="0.14" />
          <ellipse cx="-16" cy="0" rx="13" ry="7.5" fill={fillTint} fillOpacity="0.14" />
          <ellipse cx="16" cy="0" rx="13" ry="7.5" fill={fillTint} fillOpacity="0.14" />
          <circle cx="0" cy="0" r="4" />
        </g>
      </svg>

      {/* Right-Edge Large Wayang Gunungan Watermark */}
      <svg
        width="440"
        height="580"
        viewBox="-160 -240 320 480"
        className="absolute -right-24 top-1/2 -translate-y-1/2 h-[420px] w-[320px] sm:h-[540px] sm:w-[400px]"
      >
        <g
          transform="scale(2.6)"
          stroke={strokeMain}
          strokeWidth="0.95"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={gununganOp}
        >
          <path
            d="M0 -84 C-9 -64 -18 -54 -28 -44 C-22 -42 -20 -36 -25 -30 C-38 -20 -48 -4 -52 14 C-56 34 -46 56 -32 66 C-26 70 -20 68 -16 62 L-14 74 H-3 V60 H3 V74 H14 L16 62 C20 68 26 70 32 66 C46 56 56 34 52 14 C48 -4 38 -20 25 -30 C20 -36 22 -42 28 -44 C18 -54 9 -64 0 -84 Z"
            fill={fillTint}
            fillOpacity="0.2"
          />
          <path d="M0 -84 C-4 -74 -4 -66 0 -60 C4 -66 4 -74 0 -84 Z" fill="none" />
          <path d="M-3 56 V-46 M3 56 V-46" fill="none" />
          <path d="M-3 -34 C-14 -42 -22 -36 -18 -26 C-14 -20 -8 -24 -3 -22" fill="none" />
          <path d="M3 -34 C14 -42 22 -36 18 -26 C14 -20 8 -24 3 -22" fill="none" />
          <path d="M-3 -12 C-22 -24 -40 -8 -36 12 C-33 24 -20 28 -14 20 C-10 14 -16 6 -22 10" fill="none" />
          <path d="M3 -12 C22 -24 40 -8 36 12 C33 24 20 28 14 20 C10 14 16 6 22 10" fill="none" />
          <path d="M-3 18 C-18 14 -38 26 -34 44 C-31 54 -18 56 -12 46" fill="none" />
          <path d="M3 18 C18 14 38 26 34 44 C31 54 18 56 12 46" fill="none" />
          <path d="M-22 58 C-14 44 -6 44 0 54 C6 44 14 44 22 58 C12 62 -12 62 -22 58 Z" fill="none" />
        </g>
      </svg>

      {/* Bottom-Left Secondary Wayang Gunungan Silhouette */}
      <svg
        width="320"
        height="400"
        viewBox="-150 -200 300 400"
        className="absolute -left-20 bottom-6 h-[290px] w-[230px] sm:h-[360px] sm:w-[280px]"
      >
        <g
          transform="rotate(-8) scale(2.05)"
          stroke={strokeGold}
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={gununganOp * 0.9}
        >
          <path
            d="M0 -84 C-9 -64 -18 -54 -28 -44 C-22 -42 -20 -36 -25 -30 C-38 -20 -48 -4 -52 14 C-56 34 -46 56 -32 66 C-26 70 -20 68 -16 62 L-14 74 H-3 V60 H3 V74 H14 L16 62 C20 68 26 70 32 66 C46 56 56 34 52 14 C48 -4 38 -20 25 -30 C20 -36 22 -42 28 -44 C18 -54 9 -64 0 -84 Z"
            fill={strokeGold}
            fillOpacity="0.14"
          />
          <path d="M0 56 V-46" fill="none" />
          <path d="M0 -12 C-20 -22 -36 -6 -32 12 C-28 24 -16 26 -12 18" fill="none" />
          <path d="M0 -12 C20 -22 36 -6 32 12 C28 24 16 26 12 18" fill="none" />
          <path d="M-20 58 C-12 44 -5 44 0 53 C5 44 12 44 20 58 Z" fill="none" />
        </g>
      </svg>
    </div>
  );
}
