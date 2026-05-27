import { useState } from "react";
import AlertFeed from "./components/AlertFeed";
import AnomalyTimeline from "./components/AnomalyTimeline";
import DeviceStatsBar from "./components/DeviceStatsBar";
import SeverityBreakdown from "./components/SeverityBreakdown";
import ThreatScore from "./components/ThreatScore";
import useWebSocket from "./hooks/useWebSocket";

function getDerivedStats(alerts) {
  if (!alerts.length) {
    return {
      totalAlerts: 0,
      criticalCount: 0,
      highCount: 0,
      avgScore: 0,
      uptimeSeconds: 0,
    };
  }

  const timestamps = alerts
    .map((alert) => new Date(alert.timestamp).getTime())
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);

  const avgScore = alerts.reduce((sum, alert) => sum + alert.ensemble_score, 0) / alerts.length;
  const uptimeSeconds =
    timestamps.length > 1 ? Math.max(0, Math.round((timestamps[timestamps.length - 1] - timestamps[0]) / 1000)) : 0;

  return {
    totalAlerts: alerts.length,
    criticalCount: alerts.filter((alert) => alert.severity === "CRITICAL").length,
    highCount: alerts.filter((alert) => alert.severity === "HIGH").length,
    avgScore,
    uptimeSeconds,
  };
}

export default function App() {
  const { alerts, isConnected, lastUpdate } = useWebSocket();
  const [severityFilter, setSeverityFilter] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [clearedTime, setClearedTime] = useState(null);

  // Filter alerts based on clear actions
  const activeAlerts = clearedTime
    ? alerts.filter((a) => new Date(a.timestamp).getTime() > clearedTime.getTime())
    : alerts;

  // Default to the latest active alert if no alert is manually clicked/selected
  const displayAlert = selectedAlert ?? activeAlerts[0] ?? null;
  const stats = getDerivedStats(activeAlerts);

  const handleClearAlerts = () => {
    setClearedTime(new Date());
    setSelectedAlert(null);
  };

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">Network Anomaly Detection Dashboard</p>
          <h1>NetRadar</h1>
        </div>

        <div className="status-cluster">
          <div className={`status-pill ${isConnected ? "connected" : "disconnected"}`}>
            <span className="status-dot" />
            {isConnected ? "Live stream connected" : "Reconnecting stream"}
          </div>
          <span className="status-timestamp">
            Last update {lastUpdate ? lastUpdate.toLocaleTimeString() : "waiting"}
          </span>
        </div>
      </header>

      <DeviceStatsBar stats={stats} />

      <section className="main-grid">
        <div className="left-column">
          <AnomalyTimeline alerts={activeAlerts} />
          <SeverityBreakdown 
            alerts={activeAlerts} 
            selectedSeverity={severityFilter}
            onSelectSeverity={setSeverityFilter}
          />
        </div>

        <div className="right-column">
          <ThreatScore alert={displayAlert} />
          <AlertFeed 
            alerts={activeAlerts} 
            selectedSeverityFilter={severityFilter}
            onSelectSeverityFilter={setSeverityFilter}
            selectedAlert={selectedAlert}
            onSelectAlert={setSelectedAlert}
            onClearAlerts={handleClearAlerts}
          />
        </div>
      </section>
    </main>
  );
}
