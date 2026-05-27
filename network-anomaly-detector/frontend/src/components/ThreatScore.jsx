import { useEffect, useRef, useState } from "react";

const THREAT_COLORS = {
  green: "#10b981",
  yellow: "#eab308",
  orange: "#f97316",
  red: "#ef4444",
};

function getThreatColor(value) {
  if (value > 85) return THREAT_COLORS.red;
  if (value >= 65) return THREAT_COLORS.orange;
  if (value >= 40) return THREAT_COLORS.yellow;
  return THREAT_COLORS.green;
}

function getSeverityBadgeStyles(severity) {
  const s = String(severity ?? "NORMAL").toUpperCase();
  switch (s) {
    case "CRITICAL":
      return {
        "--color-badge": "var(--critical)",
        "--bg-badge": "rgba(239, 68, 68, 0.06)",
        "--glow-badge": "rgba(239, 68, 68, 0.35)",
        "--glow-badge-10": "rgba(239, 68, 68, 0.1)",
      };
    case "HIGH":
      return {
        "--color-badge": "var(--high)",
        "--bg-badge": "rgba(249, 115, 22, 0.06)",
        "--glow-badge": "rgba(249, 115, 22, 0.35)",
        "--glow-badge-10": "rgba(249, 115, 22, 0.1)",
      };
    case "MEDIUM":
      return {
        "--color-badge": "var(--medium)",
        "--bg-badge": "rgba(234, 179, 8, 0.06)",
        "--glow-badge": "rgba(234, 179, 8, 0.35)",
        "--glow-badge-10": "rgba(234, 179, 8, 0.1)",
      };
    case "LOW":
      return {
        "--color-badge": "var(--low)",
        "--bg-badge": "rgba(16, 185, 129, 0.06)",
        "--glow-badge": "rgba(16, 185, 129, 0.35)",
        "--glow-badge-10": "rgba(16, 185, 129, 0.1)",
      };
    default:
      return {
        "--color-badge": "var(--normal)",
        "--bg-badge": "rgba(100, 116, 139, 0.06)",
        "--glow-badge": "rgba(100, 116, 139, 0.15)",
        "--glow-badge-10": "rgba(100, 116, 139, 0.05)",
      };
  }
}

export default function ThreatScore({ alert }) {
  const targetScore = Math.round((alert?.ensemble_score ?? 0) * 100);
  const [displayScore, setDisplayScore] = useState(targetScore);
  const frameRef = useRef(null);

  useEffect(() => {
    const start = displayScore;
    const difference = targetScore - start;
    const duration = 500;
    const startedAt = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - (1 - progress) ** 3; // Ease out cubic
      setDisplayScore(Math.round(start + difference * eased));
      if (progress < 1) {
        frameRef.current = window.requestAnimationFrame(tick);
      }
    };

    frameRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
      }
    };
  }, [targetScore]);

  const color = getThreatColor(displayScore);
  const severity = alert?.severity ?? "NORMAL";
  const isoScore = alert?.iso_score ?? 0;
  const lstmScore = alert?.lstm_score ?? 0;

  // SVG Gauge calculations (radius = 56, circumference = 351.86)
  const radius = 56;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayScore / 100) * circumference;

  return (
    <section className="card threat-card">
      <p className="eyebrow">Threat Level</p>
      
      <div className="threat-gauge-wrap">
        <svg className="threat-gauge-svg">
          <circle
            className="threat-gauge-bg"
            cx="70"
            cy="70"
            r={radius}
            strokeWidth={strokeWidth}
          />
          <circle
            className="threat-gauge-fill"
            cx="70"
            cy="70"
            r={radius}
            strokeWidth={strokeWidth}
            stroke={color}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <div className="threat-gauge-content">
          <span className="threat-gauge-score" style={{ color }}>
            {displayScore}
          </span>
          <span className="threat-gauge-label">Score</span>
        </div>
      </div>

      <div className="threat-meta-pills">
        <div 
          className="threat-status-badge" 
          style={getSeverityBadgeStyles(severity)}
        >
          {severity}
        </div>
        
        <div className="threat-stats-mini">
          <div className="mini-stat-item">
            <span>ISO Score</span>
            <span>{isoScore.toFixed(3)}</span>
          </div>
          <div className="mini-stat-item" style={{ textAlign: "right" }}>
            <span>LSTM Score</span>
            <span>{lstmScore.toFixed(3)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
