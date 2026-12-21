const mongoose = require("mongoose");
const Analysis = require("../models/Analysis");
const { analyzeLogs } = require("../utils/detector");
const { parseLogs } = require("../utils/parser");
const { generateSummary } = require("../services/geminiService");

const createAnalysisReadController = ({ AnalysisModel = Analysis } = {}) => {
  const listAnalyses = async (_req, res, next) => {
    try {
      const analyses = await AnalysisModel.find().sort({ createdAt: -1 });
      return res.status(200).json({ analyses });
    } catch (error) {
      return next(error);
    }
  };

  const getAnalysisById = async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: "Invalid analysis ID" });
      }

      const analysis = await AnalysisModel.findById(req.params.id);
      if (!analysis) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      return res.status(200).json({ analysis });
    } catch (error) {
      return next(error);
    }
  };

  const deleteAnalysisById = async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: "Invalid analysis ID" });
      }

      const analysis = await AnalysisModel.findByIdAndDelete(req.params.id);
      if (!analysis) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      return res.status(200).json({ analysis });
    } catch (error) {
      return next(error);
    }
  };

  return { listAnalyses, getAnalysisById, deleteAnalysisById };
};

const createAnalysisController = ({
  AnalysisModel = Analysis,
  analyzeLogsFn = analyzeLogs,
  generateSummaryFn = generateSummary,
  logger = console,
  parseLogsFn = parseLogs,
} = {}) => {
  return async (req, res, next) => {
    const { sourceName, logText } = req.body || {};

    if (
      typeof sourceName !== "string" ||
      !sourceName.trim() ||
      typeof logText !== "string"
    ) {
      return res.status(400).json({
        error: "sourceName and logText are required strings",
      });
    }

    try {
      const parsed = parseLogsFn(logText);
      const { stats, anomalies } = analyzeLogsFn(parsed.entries);
      let aiSummary = "";
      let summaryAvailable = true;

      try {
        aiSummary = await generateSummaryFn({ stats, anomalies });
      } catch (error) {
        summaryAvailable = false;
        logger.error("Gemini summary unavailable:", error.message);
      }

      const analysis = new AnalysisModel({
        sourceName: sourceName.trim(),
        totalLines: parsed.totalLines,
        parsedLines: parsed.parsedLines,
        malformedLines: parsed.malformedLines,
        stats,
        aiSummary,
        anomalies,
      });

      await analysis.save();
      return res.status(201).json({ analysis, summaryAvailable });
    } catch (error) {
      return next(error);
    }
  };
};

module.exports = { createAnalysisController, createAnalysisReadController };
