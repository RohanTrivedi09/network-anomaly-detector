import { Cell, Pie, PieChart, Tooltip } from "recharts";

const severityOrder = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "NORMAL"];
const severityColors = {
  CRITICAL: "var(--critical)",
  HIGH: "var(--high)",
  MEDIUM: "var(--medium)",
  LOW: "var(--low)",
  NORMAL: "var(--normal)",
};

export default function SeverityBreakdown({ alerts, selectedSeverity, onSelectSeverity }) {
  const counts = severityOrder.map((severity) => ({
    name: severity,
    value: alerts.filter((alert) => alert.severity === severity).length,
  }));
  const hasAlerts = counts.some((entry) => entry.value > 0);

  return (
    <section className="card breakdown-card">
      <div className="card-header">
        <div>
          <p className="eyebrow">Severity Mix</p>
          <h3>Alert distribution</h3>
        </div>
      </div>

      <div className="breakdown-content">
        <div className="breakdown-chart">
          {!hasAlerts ? (
            <div className="empty-state">
              <span>No severity data yet</span>
            </div>
          ) : (
            <>
              <PieChart width={130} height={130}>
                <Pie
                  data={counts}
                  dataKey="value"
                  nameKey="name"
                  cx={65}
                  cy={65}
                  innerRadius={45}
                  outerRadius={60}
                  paddingAngle={3}
                >
                  {counts.map((entry) => (
                    <Cell key={entry.name} fill={severityColors[entry.name]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "rgba(11, 17, 32, 0.95)",
                    border: "1px solid var(--border)",
                    borderRadius: "6px",
                    color: "var(--text-primary)",
                    fontSize: "11px",
                    fontFamily: "monospace",
                  }}
                />
              </PieChart>
              <div className="breakdown-chart-center">
                <span className="breakdown-chart-val">{alerts.length}</span>
                <span className="breakdown-chart-lbl">Alerts</span>
              </div>
            </>
          )}
        </div>

        <div className="breakdown-legend">
          {counts.map((entry) => (
            <div
              className={`legend-row ${selectedSeverity === entry.name ? "active" : ""}`}
              key={entry.name}
              onClick={() => onSelectSeverity(selectedSeverity === entry.name ? null : entry.name)}
            >
              <span className="legend-label">
                <span className="legend-dot" style={{ backgroundColor: severityColors[entry.name] }} />
                {entry.name}
              </span>
              <strong>{entry.value}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
