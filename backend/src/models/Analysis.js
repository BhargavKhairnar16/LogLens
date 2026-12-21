const mongoose = require("mongoose");

const anomalySchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    severity: {
      type: String,
      enum: ["low", "med", "high", "critical"],
      required: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    ip: { type: String, default: "" },
    count: { type: Number, default: 0 },
    evidence: { type: String, default: "" },
  },
  { _id: false },
);

const analysisSchema = new mongoose.Schema(
  {
    sourceName: { type: String, required: true },
    totalLines: { type: Number, default: 0 },
    parsedLines: { type: Number, default: 0 },
    malformedLines: { type: Number, default: 0 },
    stats: { type: mongoose.Schema.Types.Mixed, default: {} },
    aiSummary: { type: String, default: "" },
    anomalies: { type: [anomalySchema], default: [] },
  },
  {
    collection: "analyses",
    timestamps: true,
  },
);

module.exports = mongoose.model("Analysis", analysisSchema);
