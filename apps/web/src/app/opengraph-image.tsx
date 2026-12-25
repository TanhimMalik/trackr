import { ImageResponse } from "next/og";

export const alt = "Callback: see where every job application stands";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#10151a";
const QUIET = "#535d66";
const RED = "#cf2a0a";

const STAGES = [
  { label: "Applied", width: 330, height: 8, color: "#aeb6bc" },
  { label: "Assessment", width: 260, height: 14, color: "#77828b" },
  { label: "Interview", width: 250, height: 24, color: "#38434c" },
  { label: "Offer", width: 180, height: 34, color: "#08794a" },
];

/** The preview shown when a Callback link is shared. */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#eceeef",
        color: INK,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <svg width="64" height="64" viewBox="0 0 16 16">
          <path fill="#77828b" d="M0 7h6v2H0z" />
          <path fill={INK} d="M6 5h6v6H6z" />
          <path fill={RED} d="M13.5 2.5h1.7v11h-1.7z" />
        </svg>
        <span style={{ fontSize: 44, fontWeight: 600 }}>Callback</span>
        <span style={{ fontSize: 32, color: QUIET }}>
          Job application tracker
        </span>
      </div>
      <span
        style={{
          maxWidth: 800,
          fontSize: 66,
          fontWeight: 600,
          letterSpacing: -1,
        }}
      >
        See where every job application stands.
      </span>
      <div style={{ display: "flex", alignItems: "flex-end" }}>
        {STAGES.map((stage) => (
          <div
            key={stage.label}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 14,
              width: stage.width,
            }}
          >
            <span style={{ fontSize: 28, color: QUIET }}>{stage.label}</span>
            <div style={{ display: "flex", alignItems: "center", height: 60 }}>
              <div
                style={{
                  width: "100%",
                  height: stage.height,
                  background: stage.color,
                }}
              />
            </div>
          </div>
        ))}
        <div style={{ width: 8, height: 60, background: RED }} />
      </div>
    </div>,
    size,
  );
}
