# LogLens
 
A full-stack MERN log analyzer that ingests JSON/NDJSON server logs, flags anomalies using deterministic rules, stores run history in MongoDB, and generates plain-English summaries powered by the Google Gemini API (with a graceful fallback if the AI service is unavailable).
 
---
 
## Features & Functionality
 
- **JSON / NDJSON Log Parsing:** Ingests pasted server logs (one JSON object per line) or built-in sample data (`sample-logs.ndjson`).
- **Rule-Based Anomaly Detection:**
  - `SERVER_ERROR_SPIKE`: detects elevated 5xx server error rates.
  - `BRUTE_FORCE_AUTH`: flags repeated failed authentication attempts (401/403) from the same IP.
  - `HIGH_LATENCY`: highlights slow requests exceeding the latency threshold (`>= 1000ms`).
- **AI-Powered Summaries (Privacy-Friendly):** Sends only the computed stats and the detected anomalies list (never the raw logs) to the Google Gemini API for a plain-English explanation. If Gemini is unavailable or unconfigured, the analysis is still saved with `summaryAvailable: false`.
- **Persistent Run History:** Saves every analysis in MongoDB (`analyses` collection via Mongoose) so past runs can be revisited or deleted.
- **Dashboard UI:** React + Vite interface with summary stat cards, severity-coded anomaly cards (`low`, `med`, `high`, `critical`), raw evidence snippets, a history sidebar and a one-click **Load sample** button.
 
---
 
## Technologies Used
 
- **Frontend:** React, Vite (with `/api` dev proxy to `localhost:5000`)
- **Backend:** Node.js, Express
- **Database:** MongoDB, Mongoose
- **AI:** Google Gemini API (`@google/generative-ai`)
- **Testing:** Node.js built-in test runner (`node --test`)
- **AI Dev Tool:** Code0 VS Code Extension
 
---
 
## Application Architecture
 
```text
React + Vite Frontend (port 5173)
        |  (/api proxy)
        v
Node.js + Express Backend (port 5000)
        |-- utils/parser.js            (validates & normalizes JSON/NDJSON lines)
        |-- utils/detector.js          (deterministic anomaly rules)
        |-- services/geminiService.js  (AI summary + outage fallback)
        |-- controllers/               (request handling & CRUD)
        '-- models/Analysis.js         (MongoDB: loglens.analyses)
```
 
### Project Structure
 
```text
loglens/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                        # MongoDB connection
│   │   ├── controllers/
│   │   │   ├── analysisController.js        # CRUD & analysis flow
│   │   │   └── analysisController.test.js   # 8 Node built-in tests
│   │   ├── models/
│   │   │   └── Analysis.js                  # Mongoose schema (analyses)
│   │   ├── routes/
│   │   │   └── analysisRoutes.js            # /api/analyses routes
│   │   ├── services/
│   │   │   └── geminiService.js             # Gemini summary & fallback
│   │   ├── utils/
│   │   │   ├── detector.js                  # 3 anomaly rules
│   │   │   └── parser.js                    # JSON-lines parser
│   │   └── server.js                        # Entry point (port 5000)
│   ├── .env.example
│   ├── package-lock.json
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js                       # Dev proxy configuration
│   ├── package-lock.json
│   └── package.json
├── screenshots/
│   ├── 1.png
│   ├── 2.png
│   └── 3.png
├── sample-logs.ndjson                       # 170 sample JSON-lines log entries
└── .gitignore
```
 
---
 
## Sample Log Format
 
Each line must be a valid JSON object. For example:
 
```json
{"timestamp":"2026-12-21T09:14:03.412Z","ip":"203.0.113.42","endpoint":"/api/v1/orders","status":500,"latencyMs":1842}
```
 
`parser.js` accepts both `timestamp`/`time`, `endpoint`/`path` and `latencyMs`/`latency`. Malformed non-empty lines are counted and skipped without crashing the run.
 
---
 
## Detection Rules
 
| Rule | What it flags |
| :--- | :--- |
| `SERVER_ERROR_SPIKE` | An elevated number of 5xx responses in the log |
| `BRUTE_FORCE_AUTH` | Repeated 401/403 responses from the same IP |
| `HIGH_LATENCY` | Requests with latency of `>= 1000ms` |
 
## Detection Rules

| Rule | Trigger Condition | Severity Levels |
| :--- | :--- | :--- |
| `SERVER_ERROR_SPIKE` | `>= 5` server errors (`status >= 500`) **or** error rate `>= 10%` | `high` (default), `critical` if error rate `>= 25%` |
| `BRUTE_FORCE_AUTH` | `>= 5` failed auth requests (`401` or `403`) from the same IP | `high` (default), `critical` if `>= 10` attempts |
| `HIGH_LATENCY` | `>= 3` slow requests with `latencyMs >= 1000` | `med` (default), `high` if `>= 10` slow requests |

All rules are plain JavaScript checks (filtering, counting, and threshold comparisons) with no machine learning, so every flagged anomaly links directly back to a sample raw log line as evidence.
 
All rules are plain JavaScript checks (counting and comparison) with no machine learning, so every result can be traced to specific log lines.
 
---
 
## Setup & Installation
 
### Prerequisites
 
- Node.js (v18+ recommended)
- MongoDB running locally on `127.0.0.1:27017`
- A Google Gemini API key (optional: the app saves analyses gracefully if omitted)
 
### 1. Clone the repository
 
```bash
git clone https://github.com/BhargavKhairnar16/LogLens.git
cd LogLens
```
 
### 2. Backend Setup
 
```bash
cd backend
npm install
```
 
Copy `backend/.env.example` to `backend/.env` and fill in your values:
 
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/loglens
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
 
### 3. Frontend Setup
 
Open a new terminal from the repo root:
 
```bash
cd frontend
npm install
```
 
---
 
## Running the Application
 
1. **Start MongoDB** (make sure it is listening on `127.0.0.1:27017`).
2. **Start the backend** (from `backend/`):
 
   ```bash
   npm start
   ```
 
   The API runs at `http://localhost:5000` (health check: `GET /api/health`).
 
3. **Start the frontend** (from `frontend/`):
 
   ```bash
   npm run dev
   ```
 
   The dashboard opens at `http://localhost:5173`. Requests to `/api/*` are proxied to `http://localhost:5000` via Vite.
 
### API Endpoints
 
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health check |
| `GET` | `/api/analyses` | List all saved analyses (newest first) |
| `GET` | `/api/analyses/:id` | Retrieve a specific analysis (400 invalid ID, 404 not found) |
| `POST` | `/api/analyses` | Accepts `{ sourceName, logText }`, parses logs, detects anomalies, generates a summary and saves |
| `DELETE` | `/api/analyses/:id` | Delete a saved analysis (400 invalid ID, 404 not found) |
 
---
 
## Screenshots
 
### 1. Log Input & Analysis Workspace
 
Paste JSON/NDJSON logs (or click **Load sample**) and run an analysis while viewing saved runs in the sidebar.
 
![LogLens Input Workspace](./screenshots/1.png)
 
### 2. Key Metrics & AI Overview
 
Displays total requests, error rate, 5xx errors, slow requests and the plain-English Gemini summary.
 
![LogLens Metrics and AI Overview](./screenshots/2.png)
 
### 3. Detected Anomalies & Evidence
 
Breaks down flagged patterns (`SERVER_ERROR_SPIKE`, `BRUTE_FORCE_AUTH`, `HIGH_LATENCY`) with severity tags, event counts and raw log evidence.
 
![LogLens Detected Anomalies](./screenshots/3.png)
 
 
## AI Development Experience

I used **Code0** as an AI-assisted development tool throughout the build to turn implementation ideas into working code, map integration points across the React and Express codebase, and speed up testing and repository organization. I reviewed, tested, and adjusted generated changes before integrating them.

Specific tasks where I used Code0:

1. **Mongoose schema design:** created the `Analysis` model (`analyses` collection) with timestamps, mixed stats, and anomaly subdocuments enforcing severity enums.
2. **Backend API & outage handling:** implemented the Express CRUD routes (`POST`, `GET`, `GET /:id`, `DELETE /:id`), Gemini summary integration with graceful fallback (`summaryAvailable: false`), and 8 controller tests.
3. **React + Vite frontend:** scaffolded the dashboard under `frontend/` matching exact backend endpoints and response fields, including the Vite `/api` dev proxy, stats cards, anomaly badges, and history sidebar.
4. **Sample data generation:** created `sample-logs.ndjson` (170 JSON-lines entries) covering all three anomaly rules for repeatable end-to-end testing.
5. **Git hygiene & commit organization:** configured `.gitignore` to exclude secrets and build artifacts and split the work into four structured commits on `main`.

 
## Testing & Verification

- **Backend tests:** Run `node --test` inside `backend/` (8/8 passing — covers validation, CRUD, error codes, and Gemini-outage fallback).
- **End-to-end:** Tested `sample-logs.ndjson` (170 lines) against the running backend and MongoDB (2.94% error rate, 5 server errors, 4 slow requests, 3 anomalies).
- **Frontend build:** `npm --prefix frontend run build` succeeds cleanly.
 
---
 
## Known Limitations
 
- **Limited anomaly rules:** Implements 3 deterministic rules (`SERVER_ERROR_SPIKE`, `BRUTE_FORCE_AUTH`, `HIGH_LATENCY`).
- **Limited input format:** Only accepts structured JSON/NDJSON log lines (one JSON object per line). Plain-text, Apache/Nginx and syslog formats are not supported.
- **Hard-coded thresholds:** Anomaly thresholds (such as the 1000ms latency cutoff) are set in `utils/detector.js` rather than being configurable per request or user.
- **Paste-only input :** Logs must be pasted into the textarea (no file upload).

 