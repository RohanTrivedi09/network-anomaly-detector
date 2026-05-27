import { useState, useEffect } from "react";

function getDeterministicMetadata(alert) {
  if (!alert) return null;
  let hash = 0;
  const str = alert.timestamp + alert.ensemble_score;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);

  const ipSrc = `192.168.1.${(hash % 220) + 12}`;
  const ipDst = `10.0.80.${(hash % 250) + 2}`;
  
  const protocols = ["TCP/TLS v1.3", "UDP/QUIC", "TCP/HTTP", "UDP/DNS", "TCP/SSH"];
  const protocol = protocols[hash % protocols.length];
  
  const srcPort = (hash % 64000) + 1024;
  const dstPorts = [443, 80, 53, 22, 8080];
  const dstPort = dstPorts[hash % dstPorts.length];
  
  const flagsList = ["SYN", "ACK, PSH", "SYN, ACK", "ACK, FIN", "RST"];
  const flags = flagsList[hash % flagsList.length];
  
  const packetSize = Math.round(((alert.ensemble_score ?? 0) * 1400) + 64) + " B";
  
  return { ipSrc, ipDst, protocol, srcPort, dstPort, flags, packetSize };
}

function formatTime(timestamp) {
  return String(timestamp ?? "").slice(11, 19) || String(timestamp ?? "");
}

export default function AlertFeed({ 
  alerts, 
  selectedSeverityFilter, 
  onSelectSeverityFilter,
  selectedAlert,
  onSelectAlert,
  onClearAlerts
}) {
  const [isPaused, setIsPaused] = useState(false);
  const [frozenAlerts, setFrozenAlerts] = useState(alerts);
  const [searchText, setSearchText] = useState("");

  // Sync frozenAlerts when streaming is active
  useEffect(() => {
    if (!isPaused) {
      setFrozenAlerts(alerts);
    }
  }, [alerts, isPaused]);

  // Calculate new alerts waiting in buffer
  const getPendingCount = () => {
    if (!isPaused || !frozenAlerts.length || !alerts.length) return 0;
    const newestFrozenTime = new Date(frozenAlerts[0].timestamp).getTime();
    return alerts.filter(a => new Date(a.timestamp).getTime() > newestFrozenTime).length;
  };
  const pendingCount = getPendingCount();

  const handleResume = () => {
    setIsPaused(false);
    setFrozenAlerts(alerts);
  };

  const handlePauseToggle = () => {
    if (isPaused) {
      handleResume();
    } else {
      setIsPaused(true);
    }
  };

  const filterPills = ["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW", "NORMAL"];

  const filteredAlerts = frozenAlerts.filter(alert => {
    // Severity filter (synced globally)
    if (selectedSeverityFilter && alert.severity !== selectedSeverityFilter) {
      return false;
    }
    
    // Keyword search
    if (searchText) {
      const text = searchText.toLowerCase();
      const meta = getDeterministicMetadata(alert);
      const timeMatch = alert.timestamp.toLowerCase().includes(text);
      const ipSrcMatch = meta.ipSrc.toLowerCase().includes(text);
      const ipDstMatch = meta.ipDst.toLowerCase().includes(text);
      const protoMatch = meta.protocol.toLowerCase().includes(text);
      const sevMatch = alert.severity.toLowerCase().includes(text);
      return timeMatch || ipSrcMatch || ipDstMatch || protoMatch || sevMatch;
    }
    
    return true;
  });

  const inspectorMeta = selectedAlert ? getDeterministicMetadata(selectedAlert) : null;

  return (
    <section className="card feed-card">
      <div className="card-header">
        <div>
          <p className="eyebrow">Live Log Feed</p>
          <h3>Network Log Auditor</h3>
        </div>
        <div className="feed-header-actions">
          {/* Pause / Resume Stream Button */}
          <button 
            className={`btn-icon ${isPaused ? "active" : ""}`} 
            onClick={handlePauseToggle}
            title={isPaused ? "Resume Live Stream" : "Pause Live Stream"}
          >
            {isPaused ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16"/>
                <rect x="14" y="4" width="4" height="16"/>
              </svg>
            )}
          </button>

          {/* Clear Feed Button */}
          <button 
            className="btn-icon" 
            onClick={onClearAlerts}
            title="Clear Feed Log"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="feed-controls">
        <div className="feed-search-wrap">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="feed-search-icon">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text"
            className="feed-search-input"
            placeholder="Search timestamp, IP, protocol..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <div className="feed-filter-pills">
          {filterPills.map(pill => {
            const val = pill === "ALL" ? null : pill;
            const active = selectedSeverityFilter === val;
            return (
              <button
                key={pill}
                className={`filter-pill filter-pill-${pill.toLowerCase()} ${active ? "active" : ""}`}
                onClick={() => onSelectSeverityFilter(val)}
              >
                {pill}
              </button>
            );
          })}
        </div>
      </div>

      {/* Paused alert notifications banner */}
      {isPaused && pendingCount > 0 && (
        <div className="paused-alert-banner">
          <span>{pendingCount} new packets cached in buffer</span>
          <button onClick={handleResume}>Resume</button>
        </div>
      )}

      <div className="alert-feed">
        {!filteredAlerts.length && (
          <div className="empty-state">
            <span>No alerts match your filter criteria</span>
          </div>
        )}

        {filteredAlerts.slice(0, 50).map((alert, index) => {
          const scorePercent = Math.round((alert.ensemble_score ?? 0) * 100);
          const meta = getDeterministicMetadata(alert);
          const isSelected = selectedAlert && 
            selectedAlert.timestamp === alert.timestamp && 
            selectedAlert.ensemble_score === alert.ensemble_score;

          return (
            <article 
              className={`alert-row severity-${alert.severity.toLowerCase()} ${isSelected ? "selected" : ""}`} 
              key={`${alert.timestamp}-${index}`}
              onClick={() => onSelectAlert(alert)}
            >
              <div className="alert-meta">
                <span className="alert-time">
                  {formatTime(alert.timestamp)} • {meta.protocol}
                </span>
                <span className="severity-badge">
                  {alert.severity}
                </span>
              </div>

              <div className="alert-scorebar">
                <div className="alert-scorebar-track">
                  <div
                    className="alert-scorebar-fill"
                    style={{ 
                      width: `${scorePercent}%`, 
                      backgroundColor: `var(--${alert.severity.toLowerCase()})` 
                    }}
                  />
                </div>
                <span className="alert-score-percent" style={{ color: `var(--${alert.severity.toLowerCase()})` }}>
                  {scorePercent}%
                </span>
              </div>

              <div className="alert-scores">
                <span>SRC {meta.ipSrc}:{meta.srcPort}</span>
                <span>DST {meta.ipDst}</span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Network Detail Inspector Slide-Over Panel */}
      {selectedAlert && inspectorMeta && (
        <div className="detail-inspector">
          <div className="inspector-header">
            <h4>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--accent)" }}>
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="9" x2="12.01" y2="9"/>
              </svg>
              Packet Audit
            </h4>
            <button className="inspector-close-btn" onClick={() => onSelectAlert(null)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div className="inspector-content">
            {/* Anomaly Level Warning Message */}
            <div className={`inspector-anomaly-indicator ${selectedAlert.severity === "NORMAL" ? "normal-status" : ""}`}>
              <div className="indicator-icon">
                {selectedAlert.severity === "NORMAL" ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                )}
              </div>
              <div className="indicator-text">
                <p>{selectedAlert.severity} SEVERITY LOGGED</p>
                <p>
                  {selectedAlert.severity === "CRITICAL" && "Immediate system isolation recommended. Packet logs indicate highly erratic neural signatures match known malicious Command & Control beacons."}
                  {selectedAlert.severity === "HIGH" && "Elevated security threat alert. Network traffic density spikes align with abnormal port scanning signature metrics."}
                  {selectedAlert.severity === "MEDIUM" && "Suspect system activity flagged. Network baseline deviation observed. Recommend continuous logging monitoring."}
                  {selectedAlert.severity === "LOW" && "Minor network deviation logged. System continues to conform within standard operating tolerances."}
                  {selectedAlert.severity === "NORMAL" && "System telemetry healthy. Logged transaction conforms to general network traffic baselines."}
                </p>
              </div>
            </div>

            {/* Spec Sheet Table */}
            <div className="inspector-section">
              <h5>Socket Specifications</h5>
              <div className="inspector-spec-grid">
                <span className="spec-label">Source Host</span>
                <span className="spec-value">{inspectorMeta.ipSrc}</span>

                <span className="spec-label">Destination Host</span>
                <span className="spec-value">{inspectorMeta.ipDst}</span>

                <span className="spec-label">Protocol Type</span>
                <span className="spec-value">{inspectorMeta.protocol}</span>

                <span className="spec-label">Source Port</span>
                <span className="spec-value">{inspectorMeta.srcPort}</span>

                <span className="spec-label">Destination Port</span>
                <span className="spec-value">{inspectorMeta.dstPort}</span>

                <span className="spec-label">TCP Handshake Flag</span>
                <span className="spec-value">{inspectorMeta.flags}</span>

                <span className="spec-label">Packet Payload</span>
                <span className="spec-value">{inspectorMeta.packetSize}</span>

                <span className="spec-label">Logged Timestamp</span>
                <span className="spec-value" style={{ fontSize: "10px" }}>{selectedAlert.timestamp}</span>
              </div>
            </div>

            {/* Score Gauges */}
            <div className="inspector-section">
              <h5>Algorithmic Breakdown</h5>
              <div className="inspector-gauge-row">
                <div className="inspector-gauge-card" style={{ "--gauge-card-color": "var(--accent)" }}>
                  <span>Ensemble</span>
                  <strong>{Math.round(selectedAlert.ensemble_score * 100)}%</strong>
                  <div className="inspector-threat-bar">
                    <div className="inspector-threat-bar-fill" style={{ width: `${selectedAlert.ensemble_score * 100}%` }} />
                  </div>
                </div>

                <div className="inspector-gauge-card" style={{ "--gauge-card-color": "var(--accent-secondary)" }}>
                  <span>ISO Forest</span>
                  <strong>{Math.round(selectedAlert.iso_score * 100)}%</strong>
                  <div className="inspector-threat-bar">
                    <div className="inspector-threat-bar-fill" style={{ width: `${selectedAlert.iso_score * 100}%` }} />
                  </div>
                </div>

                <div className="inspector-gauge-card" style={{ "--gauge-card-color": "var(--low)" }}>
                  <span>LSTM Neural</span>
                  <strong>{Math.round(selectedAlert.lstm_score * 100)}%</strong>
                  <div className="inspector-threat-bar">
                    <div className="inspector-threat-bar-fill" style={{ width: `${selectedAlert.lstm_score * 100}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
