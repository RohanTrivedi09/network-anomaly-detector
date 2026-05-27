import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function parseTimestamp(timestamp) {
  const value = String(timestamp ?? "");
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatTimeLabel(timestamp) {
  const value = String(timestamp ?? "");
  const timeMatch = value.match(/(?:T|\s)(\d{2}:\d{2}:\d{2})/);
  if (timeMatch) {
    return timeMatch[1];
  }

  const parsed = parseTimestamp(value);
  if (!parsed) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(parsed));
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;
  if (!point) {
    return null;
  }

  return (
    <div className="timeline-tooltip">
      <strong>Timestamp: {label}</strong>
      <span>
        Ensemble Score: <strong>{point.ensemble_score.toFixed(3)}</strong>
      </span>
      <span>
        ISO Forest: <strong>{point.iso_score.toFixed(3)}</strong>
      </span>
      <span>
        LSTM Neural: <strong>{point.lstm_score.toFixed(3)}</strong>
      </span>
      <span>
        Severity:{" "}
        <strong style={{ color: `var(--${String(point.severity).toLowerCase()})` }}>
          {point.severity}
        </strong>
      </span>
      <span>
        Predicted: <strong>{point.predicted === 1 ? "ANOMALY (1)" : "NORMAL (0)"}</strong>
      </span>
    </div>
  );
}

export default function AnomalyTimeline({ alerts }) {
  const [showEnsemble, setShowEnsemble] = useState(true);
  const [showISO, setShowISO] = useState(false);
  const [showLSTM, setShowLSTM] = useState(false);
  const [viewRange, setViewRange] = useState(50);

  const chartData = [...alerts]
    .sort((a, b) => parseTimestamp(a.timestamp) - parseTimestamp(b.timestamp))
    .slice(-viewRange)
    .map((alert) => ({
      ...alert,
      timeLabel: formatTimeLabel(alert.timestamp),
    }));

  return (
    <section className="card timeline-card">
      <div className="card-header">
        <div>
          <p className="eyebrow">Anomaly Timeline</p>
          <h3>Anomalous activity over time</h3>
        </div>
      </div>

      <div className="chart-controls">
        <div className="chart-checkboxes">
          <label className="checkbox-label" style={{ "--accent-color": "#38bdf8" }}>
            <input
              type="checkbox"
              checked={showEnsemble}
              onChange={(e) => setShowEnsemble(e.target.checked)}
            />
            <span>Ensemble</span>
          </label>
          <label className="checkbox-label" style={{ "--accent-color": "#a855f7" }}>
            <input
              type="checkbox"
              checked={showISO}
              onChange={(e) => setShowISO(e.target.checked)}
            />
            <span>ISO Forest</span>
          </label>
          <label className="checkbox-label" style={{ "--accent-color": "#10b981" }}>
            <input
              type="checkbox"
              checked={showLSTM}
              onChange={(e) => setShowLSTM(e.target.checked)}
            />
            <span>LSTM Neural</span>
          </label>
        </div>

        <div className="chart-range-buttons">
          {[30, 50, 100].map((range) => (
            <button
              key={range}
              className={`range-btn ${viewRange === range ? "active" : ""}`}
              onClick={() => setViewRange(range)}
            >
              {range} pts
            </button>
          ))}
        </div>
      </div>

      <div className="chart-wrap">
        {!chartData.length ? (
          <div className="empty-state">
            <span>Timeline will appear when alerts arrive</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 10, left: -25, bottom: 0 }}>
              <CartesianGrid stroke="rgba(56, 189, 248, 0.05)" strokeDasharray="3 3" />
              <XAxis dataKey="timeLabel" tick={{ fill: "#64748b", fontSize: 10 }} tickLine={false} />
              <YAxis domain={[0, 1]} tick={{ fill: "#64748b", fontSize: 10 }} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: "rgba(56, 189, 248, 0.15)", strokeWidth: 1 }} />
              <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 10, marginTop: 10 }} />
              <ReferenceLine
                y={0.8}
                stroke="var(--critical)"
                strokeDasharray="4 4"
                label={{
                  value: "Critical Threshold",
                  fill: "var(--critical)",
                  fontSize: 9,
                  position: "insideTopRight",
                  dy: -8,
                }}
              />
              {showEnsemble && (
                <Line
                  type="monotone"
                  dataKey="ensemble_score"
                  name="Ensemble Score"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              )}
              {showISO && (
                <Line
                  type="monotone"
                  dataKey="iso_score"
                  name="ISO Forest Score"
                  stroke="#a855f7"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              )}
              {showLSTM && (
                <Line
                  type="monotone"
                  dataKey="lstm_score"
                  name="LSTM Neural Score"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
