const express = require("express");
const {
  createAnalysisController,
  createAnalysisReadController,
} = require("../controllers/analysisController");

const router = express.Router();

const { listAnalyses, getAnalysisById, deleteAnalysisById } =
  createAnalysisReadController();

router.post("/", createAnalysisController());
router.get("/", listAnalyses);
router.get("/:id", getAnalysisById);
router.delete("/:id", deleteAnalysisById);

module.exports = router;
