# Digital Transaction Fraud Pattern Analyzer

A full-stack, explainable digital payment fraud detection and investigation workbench combining **8 modular behavioral/graph rule detectors**, **unsupervised Isolation Forest**, **class-balanced Random Forest**, and **NetworkX fraud-ring analysis**.

> **Synthetic Dataset Notice**: All bundled transactions, user accounts, device/IP identifiers, and fraud labels are synthetically generated (`backend/data_generator.py`) for academic evaluation and demonstration.

---

## Architecture Overview

```mermaid
flowchart LR
    UI["React + Vite + Tailwind CSS + Recharts"] -->|REST + JWT Bearer| API["FastAPI REST API (/docs)"]
    API --> AUTH["bcrypt + JWT RBAC (Admin / Analyst)"]
    API --> ORCH["Scoring & Explainability Orchestrator"]
    ORCH --> REG["Auto-Discovered Detector Registry (8 Rules)"]
    ORCH --> ML["Isolation Forest + Balanced Random Forest"]
    ORCH --> NX["NetworkX User-Device-IP Graph"]
    API --> DB[("SQLite via SQLAlchemy ORM")]
```

---

## Folder Structure

```text
├── backend/
│   ├── main.py                 # FastAPI app, CORS, OpenAPI /docs, exception handlers
│   ├── config.py               # Environment config, upload limits, CSV schema rules
│   ├── database.py             # SQLAlchemy engine, WAL pragmas, get_db dependency
│   ├── models.py               # ORM tables (users, transactions, detection_results, alerts, detector_configs, model_runs)
│   ├── schemas.py              # Pydantic v2 validation & serialization models
│   ├── auth.py                 # bcrypt hashing, HS256 JWT, role guards, ID masking
│   ├── data_generator.py       # 30,000-row synthetic generator + CSV validator + live generator
│   ├── scoring.py              # Hybrid 0–100 risk scorer + plain-English explainer
│   ├── services.py             # DB persistence, evaluation metrics, tuning diagnostics
│   ├── seed.py                 # One-command DB init, demo users, ML training & scoring
│   ├── detectors/
│   │   ├── base.py             # BaseDetector & DetectorResult interface
│   │   ├── registry.py         # pkgutil auto-discovery of detector modules
│   │   ├── velocity.py         # Sliding-window user/device transaction burst detector
│   │   ├── amount_anomaly.py   # Robust Median/MAD Z-score + Tukey IQR outlier detector
│   │   ├── structuring.py      # Repeated near-threshold smurfing detector (< ₹50,000)
│   │   ├── impossible_travel.py# Haversine great-circle travel speed detector
│   │   ├── shared_device_ip.py # Multi-account device/IP sharing detector
│   │   ├── odd_hour.py         # Off-peak night activity vs user baseline ratio
│   │   ├── card_testing.py     # Micro-probe burst followed by high-value cash-out
│   │   └── ring_mule.py        # NetworkX connected-component & merchant fan-in detector
│   ├── ml/
│   │   └── pipeline.py         # Stratified 75/25 split, Isolation Forest, Balanced RF, feature attribution
│   └── routers/                # Modular FastAPI endpoints (auth, transactions, alerts, cases, graph, models, settings)
├── src/                        # React + TypeScript + Tailwind v4 + Recharts frontend
├── tests/
│   └── test_detectors.py       # pytest unit tests for all 8 detectors, scorer & CSV validator
├── docs/
│   ├── PROJECT_REPORT.md       # Academic project report
│   ├── VIVA_QA.md              # 25 viva examination questions & concise answers
│   └── PRESENTATION_OUTLINE.md # 12-slide presentation deck & live demo script
├── server.ts                   # Unified preview gateway (spawns FastAPI + Vite on port 3000)
└── .env.example                # Environment variable template
```

---

## Setup & Running Locally (Normal Laptop)

### 1. Install Backend Dependencies & Seed the Database

```bash
python -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
python -m backend.seed
```

### 2. Run Backend (One Command)

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

OpenAPI interactive Swagger docs are available at `http://127.0.0.1:8000/docs`.

### 3. Run Frontend (One Command)

```bash
npm install
npm run dev:frontend
```

*(Alternatively, `npm run dev` launches both FastAPI and Vite together behind port `3000` via `server.ts`.)*

### Demo Credentials

- **Analyst**: `analyst` / `analyst123`
- **Admin**: `admin` / `admin123` (unlocks Settings & Threshold Re-Scoring)

---

## Running Automated Tests

```bash
pytest -v
```

---

## Modular Detector Descriptions

1. **Velocity (`velocity.py`)**: Binary-search sliding window (`10 min`) counting transactions per `user_id` and `device_id`.
2. **Amount Anomaly (`amount_anomaly.py`)**: Robust Modified Z-Score (Median & MAD to avoid outlier masking) combined with Tukey's IQR upper fence (`Q3 + 2.5×IQR`).
3. **Structuring (`structuring.py`)**: Detects repeated transactions within 24h clustered in the `90%–99.9%` band below the `₹50,000` reporting limit.
4. **Impossible Travel (`impossible_travel.py`)**: Haversine great-circle distance divided by elapsed time between consecutive user transactions (`> 800 km/h` across `>= 250 km`).
5. **Shared Device / IP (`shared_device_ip.py`)**: Flags devices (`>= 3` accounts) or IP addresses (`>= 4` accounts) reused across distinct users.
6. **Odd-Hour Activity (`odd_hour.py`)**: Flags `00:00–05:00` high-value payments when the user's historical night ratio is low (`<= 28%`).
7. **Card Testing (`card_testing.py`)**: Detects `>= 2` micro-probes (`<= ₹150`) within 20 minutes preceding a large purchase (`>= ₹8,000`).
8. **Ring / Mule Graph (`ring_mule.py`)**: Builds a NetworkX User–Device–IP graph, detecting shared bridge participation inside `>= 4`-account clusters or `>= 3`-account merchant fan-in.

---

## How to Add a New Detector

Adding a new rule requires **only one new file** inside `backend/detectors/` (zero changes to `scoring.py`, `seed.py`, or routers):

1. Create `backend/detectors/my_new_rule.py`.
2. Subclass `BaseDetector` from `backend.detectors.base`, define `key`, `display_name`, `description`, `default_weight`, and `default_params`, and implement `detect(self, df, params) -> DetectorResult`.
3. Restart FastAPI—`discover_detectors()` automatically imports, registers, exposes it in Admin Settings, and includes its scores and signal features in scoring!
