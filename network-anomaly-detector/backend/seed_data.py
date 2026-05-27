from __future__ import annotations

import argparse
import csv
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path


OUTPUT_PATH = Path(__file__).resolve().parent / "network_alerts.csv"
FIELDNAMES = [
    "timestamp",
    "iso_score",
    "lstm_score",
    "ensemble_score",
    "predicted",
    "true_label",
    "severity",
]

NORMAL_COUNT = 1000
ANOMALY_COUNT = 100


def clip_score(value: float) -> float:
    return max(0.0, min(1.0, value))


def ensemble_score(iso_score: float, lstm_score: float) -> float:
    return (0.4 * iso_score) + (0.6 * lstm_score)


def severity_for_score(score: float) -> str:
    if score >= 0.9:
        return "CRITICAL"
    if score >= 0.8:
        return "HIGH"
    if score >= 0.7:
        return "MEDIUM"
    return "LOW"


def make_normal_row(timestamp: datetime, rng: random.Random) -> dict[str, str | int | float]:
    iso_score = clip_score(rng.gauss(0.2, 0.05))
    lstm_score = clip_score(rng.gauss(0.18, 0.05))
    score = ensemble_score(iso_score, lstm_score)
    return {
        "timestamp": timestamp.isoformat(),
        "iso_score": round(iso_score, 4),
        "lstm_score": round(lstm_score, 4),
        "ensemble_score": round(score, 4),
        "predicted": 0,
        "true_label": 0,
        "severity": "NORMAL",
    }


def make_anomaly_row(timestamp: datetime, rng: random.Random) -> dict[str, str | int | float]:
    iso_score = clip_score(rng.gauss(0.78, 0.12))
    lstm_score = clip_score(rng.gauss(0.82, 0.1))
    score = ensemble_score(iso_score, lstm_score)

    if score < 0.55:
        boost = 0.55 - score
        lstm_score = clip_score(lstm_score + boost)
        score = ensemble_score(iso_score, lstm_score)

    return {
        "timestamp": timestamp.isoformat(),
        "iso_score": round(iso_score, 4),
        "lstm_score": round(lstm_score, 4),
        "ensemble_score": round(score, 4),
        "predicted": 1,
        "true_label": 1,
        "severity": severity_for_score(score),
    }


def generate_rows(seed: int) -> list[dict[str, str | int | float]]:
    rng = random.Random(seed)
    start_time = datetime.now(timezone.utc) - timedelta(seconds=(NORMAL_COUNT + ANOMALY_COUNT) * 15)
    rows: list[dict[str, str | int | float]] = []

    for index in range(NORMAL_COUNT):
        timestamp = start_time + timedelta(seconds=index * 15)
        rows.append(make_normal_row(timestamp, rng))

    anomaly_indices = sorted(rng.sample(range(NORMAL_COUNT, NORMAL_COUNT + ANOMALY_COUNT), k=ANOMALY_COUNT))
    for offset, index in enumerate(anomaly_indices):
        timestamp = start_time + timedelta(seconds=index * 15)
        rows.append(make_anomaly_row(timestamp, rng))

    rows.sort(key=lambda row: str(row["timestamp"]))
    return rows


def write_rows(rows: list[dict[str, str | int | float]], output_path: Path) -> None:
    with output_path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(rows)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed synthetic network anomaly alert data.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducible output.")
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH, help="Destination CSV path.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    rows = generate_rows(seed=args.seed)
    write_rows(rows, output_path=args.output)
    print(f"Wrote {len(rows)} rows to {args.output}")


if __name__ == "__main__":
    main()
