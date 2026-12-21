const { GoogleGenerativeAI } = require("@google/generative-ai");

const generateSummary = async ({ stats, anomalies }) => {
  const { GEMINI_API_KEY } = process.env;

  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });

  const result = await model.generateContent([
    "Explain this log analysis in concise, plain language. Summarize the key metrics, describe each detected anomaly and its evidence, and do not claim facts not present in the data.",
    JSON.stringify({ stats, anomalies }),
  ]);
  const summary = result.response.text().trim();

  if (!summary) {
    throw new Error("Gemini returned an empty summary");
  }

  return summary;
};

module.exports = { generateSummary };
