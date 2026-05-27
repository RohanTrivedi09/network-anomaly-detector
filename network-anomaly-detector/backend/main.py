from __future__ import annotations

import asyncio
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from data_loader import get_stats, load_alerts, stream_generator


BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "network_alerts.csv"

app = FastAPI(title="Network Anomaly Detector API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _current_frame():
    return load_alerts(CSV_PATH)


@app.get("/api/alerts")
async def get_alerts():
    df = _current_frame()
    alerts = df.tail(200).to_dict(orient="records")
    return list(reversed(alerts))


@app.get("/api/stats")
async def get_alert_stats():
    df = _current_frame()
    return get_stats(df)


@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket):
    await websocket.accept()
    df = _current_frame()
    initial_alerts = df.tail(50).to_dict(orient="records")
    await websocket.send_json(list(reversed(initial_alerts)))

    stream = stream_generator(df)
    try:
        while True:
            await asyncio.sleep(2)
            await websocket.send_json(next(stream))
    except WebSocketDisconnect:
        return
