# Network Anomaly Detection Dashboard

This project turns the exported `network_alerts.csv` from the completed ML pipeline into a live SOC-style monitoring dashboard.

## Structure

```text
network-anomaly-detector/
├── backend/
│   ├── main.py
│   ├── data_loader.py
│   ├── requirements.txt
│   └── network_alerts.csv
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Features

- FastAPI backend with REST endpoints for alerts and aggregate stats
- WebSocket stream that replays alerts every 2 seconds by cycling through the CSV
- React + Vite frontend with a dark SOC dashboard theme
- Recharts-based anomaly timeline and severity breakdown
- Live threat score and rolling alert feed derived from a single alert state array

## Data

Replace `backend/network_alerts.csv` with the real CSV exported from the notebook. The repository currently includes a header-only placeholder so the folder structure is complete.

Expected CSV columns:

```text
timestamp, iso_score, lstm_score, ensemble_score, predicted, true_label, severity
```

## Run

### Backend

```bash
cd backend
pip install -r requirements.txt
# place network_alerts.csv in backend/ folder
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# opens at http://localhost:5173
```

## API

- `GET /api/alerts` returns the latest 200 alerts as JSON
- `GET /api/stats` returns aggregate metrics for the CSV
- `WS /ws/live` sends the latest 50 alerts on connect, then one replayed alert every 2 seconds
