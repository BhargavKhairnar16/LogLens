function analyzeLogs(entries = []) {
  const totalRequests = entries.length;
  const anomalies = [];

  // filter
  const serverErrors = entries.filter((e) => e.status >= 500);
  const slowRequests = entries.filter((e) => e.latencyMs !== null && e.latencyMs >= 1000);
  const authFails = entries.filter((e) => e.status === 401 || e.status === 403);

  // stats
  const errorRate = totalRequests
    ? Number(((serverErrors.length / totalRequests) * 100).toFixed(2))
    : 0;

  const stats = {
    totalRequests,
    errorRate,
    serverErrorCount: serverErrors.length,
    slowRequestCount: slowRequests.length,
  };

  // rule1
  if (serverErrors.length >= 5 || errorRate >= 10) {
    anomalies.push({
      type: "SERVER_ERROR_SPIKE",
      severity: errorRate >= 25 ? "critical" : "high",
      title: `Server error spike (${errorRate}%)`,
      description: `Found ${serverErrors.length} 5xx errors out of ${totalRequests} requests.`,
      ip: "",
      count: serverErrors.length,
      evidence: serverErrors[0]?.raw || "",
    });
  }

  // rule2
  const failCountByIp = {};
  for (const entry of authFails) {
    if (!entry.ip) continue;
    failCountByIp[entry.ip] = (failCountByIp[entry.ip] || 0) + 1;
  }

  for (const [ip, count] of Object.entries(failCountByIp)) {
    if (count >= 5) {
      const sample = authFails.find((e) => e.ip === ip)?.raw || "";
      anomalies.push({
        type: "BRUTE_FORCE_AUTH",
        severity: count >= 10 ? "critical" : "high",
        title: `Brute-force auth from ${ip}`,
        description: `${ip} had ${count} failed (401/403) requests.`,
        ip,
        count,
        evidence: sample,
      });
    }
  }

  // rule3
  if (slowRequests.length >= 3) {
    anomalies.push({
      type: "HIGH_LATENCY",
      severity: slowRequests.length >= 10 ? "high" : "med",
      title: `High latency (${slowRequests.length} slow requests)`,
      description: `${slowRequests.length} requests took 1000ms or longer.`,
      ip: "",
      count: slowRequests.length,
      evidence: slowRequests[0]?.raw || "",
    });
  }

  return { stats, anomalies };
}

module.exports = { analyzeLogs };