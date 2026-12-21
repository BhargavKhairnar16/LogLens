require("dotenv").config();

const cors = require("cors");
const express = require("express");
const connectDB = require("./config/db");
const analysisRoutes = require("./routes/analysisRoutes");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use("/api/analyses", analysisRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

const startServer = async () => {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`LogLens API listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start LogLens API:", error);
    process.exitCode = 1;
  }
};

startServer();
