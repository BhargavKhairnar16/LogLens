import { useCallback, useEffect, useState } from "react";

const sampleLogs = [
  { timestamp: "2026-01-15T10:00:00Z", ip: "192.0.2.10", endpoint: "/api/login", status: 401, latencyMs: 120 },
  { timestamp: "2026-01-15T10:00:02Z", ip: "192.0.2.10", endpoint: "/api/login", status: 403, latencyMs: 180 },
  { timestamp: "2026-01-15T10:00:04Z", ip: "192.0.2.10", endpoint: "/api/login", status: 401, latencyMs: 140 },
  { timestamp: "2026-01-15T10:00:06Z", ip: "192.0.2.10", endpoint: "/api/login", status: 401, latencyMs: 130 },
  { timestamp: "2026-01-15T10:00:08Z", ip: "192.0.2.10", endpoint: "/api/login", status: 403, latencyMs: 160 },
  { timestamp: "2026-01-15T10:00:10Z", ip: "192.0.2.11", endpoint: "/api/reports", status: 500, latencyMs: 1450 },
  { timestamp: "2026-01-15T10:00:12Z", ip: "192.0.2.12", endpoint: "/api/dashboard", status: 200, latencyMs: 1300 },
  { timestamp: "2026-01-15T10:00:14Z", ip: "192.0.2.13", endpoint: "/api/search", status: 200, latencyMs: 1100 },
]
  .map((entry) => JSON.stringify(entry))
  .join("\n");

async function request(path, options) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }

  return payload;
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

function HistorySidebar({ analyses, activeId, onSelect, onDelete }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#" aria-label="LogLens home">
        <span className="brand-mark">L</span>
        <span>LogLens</span>
      </a>
      <div className="history-heading">
        <h2>History</h2>
        <span className="history-count">{analyses.length}</span>
      </div>
      {analyses.length === 0 ? (
        <p className="history-empty">Your saved analyses will appear here.</p>
      ) : (
        <ul className="history-list">
          {analyses.map((item) => (
            <li
              className={`history-item ${activeId === item._id ? "active" : ""}`}
              key={item._id}
            >
              <button
                className="history-select"
                onClick={() => onSelect(item._id)}
                type="button"
              >
                <span className="history-source">{item.sourceName}</span>
                <span className="history-meta">
                  {formatDate(item.createdAt)}
                </span>
                <span className="history-meta">
                  {item.anomalies?.length || 0} anomalies
                </span>
              </button>
              <button
                aria-label={`Delete ${item.sourceName}`}
                className="delete-button"
                onClick={() => onDelete(item._id)}
                type="button"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="sidebar-footnote">Log insights, made clear.</p>
    </aside>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <article className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className={accent ? "stat-value accent" : "stat-value"}>
        {value}
      </strong>
    </article>
  );
}

export default function App() {
  const [analyses, setAnalyses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [sourceName, setSourceName] = useState("pasted-logs");
  const [logText, setLogText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refreshAnalyses = useCallback(async () => {
    const data = await request("/api/analyses");
    setAnalyses(data.analyses);
  }, []);

  useEffect(() => {
    refreshAnalyses().catch((requestError) => setError(requestError.message));
  }, [refreshAnalyses]);

  const selectAnalysis = async (id) => {
    setError("");
    try {
      const { analysis } = await request(`/api/analyses/${id}`);
      setSelected(analysis);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteAnalysis = async (id) => {
    setError("");
    try {
      await request(`/api/analyses/${id}`, { method: "DELETE" });
      if (selected?._id === id) setSelected(null);
      await refreshAnalyses();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const analyze = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { analysis } = await request("/api/analyses", {
        method: "POST",
        body: JSON.stringify({ sourceName, logText }),
      });
      setSelected(analysis);
      await refreshAnalyses();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const stats = selected?.stats || {};

  return (
    <div className="app-shell">
      <HistorySidebar
        analyses={analyses}
        activeId={selected?._id}
        onSelect={selectAnalysis}
        onDelete={deleteAnalysis}
      />
      <main className="main-panel">
        <header className="page-header">
          <div>
            <p className="eyebrow">LOG ANALYSIS</p>
            <h1>Understand what’s happening.</h1>
            <p className="page-subtitle">
              Paste your JSON logs and let LogLens surface the signal.
            </p>
          </div>
          <span className="status-pill">
            <span className="status-dot" />
            Analysis workspace
          </span>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button
              aria-label="Dismiss error"
              onClick={() => setError("")}
              type="button"
            >
              ×
            </button>
          </div>
        )}

        <section className="panel input-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">NEW ANALYSIS</p>
              <h2>Bring your logs</h2>
            </div>
            <span className="format-tag">JSON Lines</span>
          </div>
          <form onSubmit={analyze}>
            <label className="field-label" htmlFor="source-name">
              Source name
            </label>
            <input
              id="source-name"
              onChange={(event) => setSourceName(event.target.value)}
              placeholder="e.g. api-production"
              required
              value={sourceName}
            />
            <div className="log-label-row">
              <label className="field-label" htmlFor="log-text">
                Log entries
              </label>
              <button
                className="text-button"
                onClick={() => setLogText(sampleLogs)}
                type="button"
              >
                Load sample
              </button>
            </div>
            <textarea
              id="log-text"
              onChange={(event) => setLogText(event.target.value)}
              placeholder={'{"timestamp":"2026-01-15T10:00:00Z","ip":"192.0.2.1","status":200,"latencyMs":120}'}
              required
              rows={7}
              value={logText}
            />
            <div className="form-footer">
              <span className="helper-text">
                One JSON object per line · {logText.split(/\r?\n/).filter(Boolean).length} lines
              </span>
              <button className="primary-button" disabled={loading} type="submit">
                {loading ? (
                  <>
                    <span className="spinner" /> Analyzing…
                  </>
                ) : (
                  "Analyze Logs"
                )}
              </button>
            </div>
          </form>
        </section>

        {selected ? (
          <>
            <section className="results-section">
              <div className="section-heading results-heading">
                <div>
                  <p className="eyebrow">ANALYSIS RESULTS</p>
                  <h2>{selected.sourceName}</h2>
                </div>
                <span className="result-date">{formatDate(selected.createdAt)}</span>
              </div>
              <div className="stats-grid">
                <StatCard label="Total requests" value={stats.totalRequests ?? 0} />
                <StatCard label="Error rate" value={`${stats.errorRate ?? 0}%`} accent />
                <StatCard label="5xx errors" value={stats.serverErrorCount ?? 0} />
                <StatCard label="Slow requests" value={stats.slowRequestCount ?? 0} />
              </div>
            </section>

            <section className="panel summary-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">AI OVERVIEW</p>
                  <h2>Summary</h2>
                </div>
                <span className="sparkle">✳</span>
              </div>
              {selected.aiSummary ? (
                <p className="summary-text">{selected.aiSummary}</p>
              ) : (
                <p className="summary-unavailable">
                  Summary unavailable. Analysis saved successfully.
                </p>
              )}
            </section>

            <section className="panel anomalies-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">DETECTED PATTERNS</p>
                  <h2>Anomalies</h2>
                </div>
                <span className="history-count">
                  {selected.anomalies?.length || 0}
                </span>
              </div>
              {!selected.anomalies?.length ? (
                <p className="no-anomalies">No anomalies detected</p>
              ) : (
                <div className="anomaly-list">
                  {selected.anomalies.map((anomaly, index) => (
                    <article
                      className="anomaly-card"
                      key={`${anomaly.type}-${anomaly.ip}-${index}`}
                    >
                      <div className="anomaly-topline">
                        <span
                          className={`severity-badge severity-${anomaly.severity}`}
                        >
                          {anomaly.severity}
                        </span>
                        <span className="anomaly-type">{anomaly.type}</span>
                        <span className="anomaly-count">
                          {anomaly.count} events
                        </span>
                      </div>
                      <h3>{anomaly.title}</h3>
                      <p className="anomaly-description">
                        {anomaly.description}
                      </p>
                      {anomaly.evidence && (
                        <pre className="evidence">{anomaly.evidence}</pre>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="results-placeholder">
            <span className="placeholder-icon">⌁</span>
            <p>Your analysis will appear here</p>
            <span>Paste logs above or choose a saved run from your history.</span>
          </div>
        )}
      </main>
    </div>
  );
}
