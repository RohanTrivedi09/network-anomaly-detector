from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Generator

import pandas as pd


CSV_COLUMNS = [
    "timestamp",
    "iso_score",
    "lstm_score",
    "ensemble_score",
    "predicted",
    "true_label",
    "severity",
]

SEVERITY_ORDER = ["NORMAL", "LOW", "MEDIUM", "HIGH", "CRITICAL"]


def _empty_alerts_frame() -> pd.DataFrame:
    return pd.DataFrame(columns=CSV_COLUMNS)


def load_alerts(path: str | Path) -> pd.DataFrame:
    csv_path = Path(path)
    if not csv_path.exists() or csv_path.stat().st_size == 0:
        return _empty_alerts_frame()

    df = pd.read_csv(csv_path)
    for column in CSV_COLUMNS:
        if column not in df.columns:
            df[column] = None

    df = df[CSV_COLUMNS].copy()

    numeric_columns = ["iso_score", "lstm_score", "ensemble_score"]
    for column in numeric_columns:
        df[column] = pd.to_numeric(df[column], errors="coerce").fillna(0.0)

    for column in ["predicted", "true_label"]:
        df[column] = pd.to_numeric(df[column], errors="coerce").fillna(0).astype(int)

    df["timestamp"] = df["timestamp"].astype(str)
    df["severity"] = df["severity"].fillna("NORMAL").astype(str).str.upper()
    return df


def get_stats(df: pd.DataFrame) -> Dict[str, float | int]:
    if df.empty:
        return {
            "total_alerts": 0,
            "critical_count": 0,
            "high_count": 0,
            "avg_ensemble_score": 0.0,
            "uptime_seconds": 0,
        }

    timestamps = pd.to_datetime(df["timestamp"], errors="coerce", utc=True)
    valid_timestamps = timestamps.dropna()

    if valid_timestamps.empty:
        uptime_seconds = 0
    else:
        uptime_seconds = int((valid_timestamps.max() - valid_timestamps.min()).total_seconds())

    return {
        "total_alerts": int(len(df)),
        "critical_count": int((df["severity"] == "CRITICAL").sum()),
        "high_count": int((df["severity"] == "HIGH").sum()),
        "avg_ensemble_score": round(float(df["ensemble_score"].mean()), 4),
        "uptime_seconds": uptime_seconds,
    }


def _fallback_alert() -> Dict[str, float | int | str]:
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "iso_score": 0.0,
        "lstm_score": 0.0,
        "ensemble_score": 0.0,
        "severity": "NORMAL",
        "predicted": 0,
    }


def stream_generator(df: pd.DataFrame) -> Generator[Dict[str, float | int | str], None, None]:
    if df.empty:
        while True:
            yield _fallback_alert()

    while True:
        for row in df.itertuples(index=False):
            yield {
                "timestamp": str(row.timestamp),
                "iso_score": float(row.iso_score),
                "lstm_score": float(row.lstm_score),
                "ensemble_score": float(row.ensemble_score),
                "severity": str(row.severity),
                "predicted": int(row.predicted),
            }
