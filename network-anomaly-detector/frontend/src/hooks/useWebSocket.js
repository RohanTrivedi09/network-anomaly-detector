import { useEffect, useRef, useState } from "react";

const MAX_ALERTS = 200;

function getTimestampMs(timestamp) {
  const value = String(timestamp ?? "");
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeAlert(alert) {
  return {
    timestamp: String(alert.timestamp ?? ""),
    iso_score: Number(alert.iso_score ?? 0),
    lstm_score: Number(alert.lstm_score ?? 0),
    ensemble_score: Number(alert.ensemble_score ?? 0),
    severity: String(alert.severity ?? "NORMAL").toUpperCase(),
    predicted: Number(alert.predicted ?? 0),
  };
}

function getAlertKey(alert) {
  return [
    alert.timestamp,
    alert.iso_score,
    alert.lstm_score,
    alert.ensemble_score,
    alert.severity,
    alert.predicted,
  ].join("|");
}

function mergeAlerts(previous, incoming) {
  const mergedByKey = new Map();
  const seen = new Set();

  for (const alert of [...incoming, ...previous]) {
    const key = getAlertKey(alert);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    mergedByKey.set(key, alert);
  }

  return [...mergedByKey.values()]
    .sort((a, b) => getTimestampMs(b.timestamp) - getTimestampMs(a.timestamp))
    .slice(0, MAX_ALERTS);
}

export default function useWebSocket() {
  const [alerts, setAlerts] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef(null);
  const wsRef = useRef(null);

  useEffect(() => {
    let isActive = true;

    async function loadInitialAlerts() {
      try {
        const response = await fetch("/api/alerts");
        if (!response.ok) {
          throw new Error(`Failed to load alerts: ${response.status}`);
        }
        const data = await response.json();
        if (!isActive || !Array.isArray(data)) {
          return;
        }
        setAlerts((previous) => mergeAlerts(previous, data.map(normalizeAlert)));
        setLastUpdate(new Date());
      } catch (error) {
        console.error(error);
      }
    }

    loadInitialAlerts();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const connect = () => {
      const socket = new WebSocket(`${window.location.origin.replace(/^http/, "ws")}/ws/live`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (!isMounted) {
          return;
        }
        reconnectAttemptRef.current = 0;
        setIsConnected(true);
      };

      socket.onmessage = (event) => {
        if (!isMounted) {
          return;
        }

        try {
          const payload = JSON.parse(event.data);
          const incoming = Array.isArray(payload)
            ? payload.map(normalizeAlert)
            : [normalizeAlert(payload)];

          setAlerts((previous) => mergeAlerts(previous, incoming));
          setLastUpdate(new Date());
        } catch (error) {
          console.error("Failed to parse websocket payload", error);
        }
      };

      socket.onclose = () => {
        if (!isMounted) {
          return;
        }
        setIsConnected(false);
        const attempt = reconnectAttemptRef.current + 1;
        reconnectAttemptRef.current = attempt;
        const delay = Math.min(5000, 1000 * 2 ** (attempt - 1));
        reconnectTimeoutRef.current = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connect();

    return () => {
      isMounted = false;
      setIsConnected(false);
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return { alerts, isConnected, lastUpdate };
}
