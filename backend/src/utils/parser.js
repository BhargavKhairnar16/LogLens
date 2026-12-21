function toIsoTimestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseJsonLine(line) {
  if (!line.startsWith("{")) return null;

  try {
    const obj = JSON.parse(line);
    const rawLatency = obj.latencyMs ?? obj.latency;

    return {
      timestamp: toIsoTimestamp(obj.timestamp ?? obj.time),
      ip: typeof obj.ip === "string" ? obj.ip : "",
      endpoint: String(obj.endpoint ?? obj.path ?? ""),
      status: Number(obj.status) || 0,
      latencyMs:
        rawLatency === undefined || rawLatency === null
          ? null
          : Number(rawLatency),
      raw: line,
    };
  } catch {
    return null;
  }
}

function parseLogs(rawText = "") {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const entries = [];

  for (const line of lines) {
    const parsed = parseJsonLine(line);
    if (parsed) entries.push(parsed);
  }

  return {
    entries,
    totalLines: lines.length,
    parsedLines: entries.length,
    malformedLines: lines.length - entries.length,
  };
}

module.exports = { parseLogs };