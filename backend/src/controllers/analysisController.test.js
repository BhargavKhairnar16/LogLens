const assert = require("node:assert/strict");
const test = require("node:test");
const {
  createAnalysisController,
  createAnalysisReadController,
} = require("./analysisController");

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const createModel = (saved) =>
  class {
    constructor(document) {
      Object.assign(this, document);
    }

    async save() {
      saved.push(this);
    }
  };

const logText = [
  JSON.stringify({ status: 200, ip: "192.0.2.1" }),
  JSON.stringify({ status: 500, ip: "192.0.2.2" }),
].join("\n");

test("valid request is analyzed, summarized, and persisted", async () => {
  const saved = [];
  const controller = createAnalysisController({
    AnalysisModel: createModel(saved),
    generateSummaryFn: async () => "One server error was detected.",
  });
  const res = createResponse();
  let nextError;

  await controller(
    { body: { sourceName: "  sample.log ", logText } },
    res,
    (error) => {
      nextError = error;
    },
  );

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.summaryAvailable, true);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].sourceName, "sample.log");
  assert.equal(saved[0].totalLines, 2);
  assert.equal(saved[0].parsedLines, 2);
  assert.equal(saved[0].malformedLines, 0);
  assert.equal(saved[0].aiSummary, "One server error was detected.");
  assert.equal(saved[0].anomalies[0].type, "SERVER_ERROR_SPIKE");
});

test("Gemini outage still persists analysis without a summary", async () => {
  const saved = [];
  const loggedErrors = [];
  const controller = createAnalysisController({
    AnalysisModel: createModel(saved),
    generateSummaryFn: async () => {
      throw new Error("Gemini unavailable");
    },
    logger: {
      error: (...args) => loggedErrors.push(args),
    },
  });
  const res = createResponse();

  await controller(
    { body: { sourceName: "sample.log", logText } },
    res,
    (error) => {
      throw error;
    },
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.summaryAvailable, false);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].aiSummary, "");
  assert.equal(saved[0].parsedLines, 2);
  assert.equal(loggedErrors.length, 1);
});

test("invalid request is rejected without persistence", async () => {
  const saved = [];
  const controller = createAnalysisController({
    AnalysisModel: createModel(saved),
    generateSummaryFn: async () => "unused",
  });
  const res = createResponse();

  await controller({ body: { sourceName: " ", logText: 123 } }, res, () => {
    throw new Error("next should not be called");
  });

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    error: "sourceName and logText are required strings",
  });
  assert.equal(saved.length, 0);
});

test("saved analyses can be listed newest first", async () => {
  const analyses = [{ _id: "analysis-1" }];
  const AnalysisModel = {
    find() {
      return {
        sort: async (sortOrder) => {
          assert.deepEqual(sortOrder, { createdAt: -1 });
          return analyses;
        },
      };
    },
  };
  const { listAnalyses } = createAnalysisReadController({ AnalysisModel });
  const res = createResponse();

  await listAnalyses({}, res, (error) => {
    throw error;
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { analyses });
});

test("analysis can be retrieved by valid ID", async () => {
  const analysis = { _id: "507f1f77bcf86cd799439011" };
  const AnalysisModel = {
    findById: async (id) => {
      assert.equal(id, analysis._id);
      return analysis;
    },
  };
  const { getAnalysisById } = createAnalysisReadController({ AnalysisModel });
  const res = createResponse();

  await getAnalysisById(
    { params: { id: analysis._id } },
    res,
    (error) => {
      throw error;
    },
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { analysis });
});

test("invalid and missing analysis IDs return client and not-found errors", async () => {
  const AnalysisModel = { findById: async () => null };
  const { getAnalysisById } = createAnalysisReadController({ AnalysisModel });
  const invalidRes = createResponse();
  const missingRes = createResponse();

  await getAnalysisById(
    { params: { id: "invalid" } },
    invalidRes,
    (error) => {
      throw error;
    },
  );
  await getAnalysisById(
    { params: { id: "507f1f77bcf86cd799439011" } },
    missingRes,
    (error) => {
      throw error;
    },
  );

  assert.equal(invalidRes.statusCode, 400);
  assert.deepEqual(invalidRes.body, { error: "Invalid analysis ID" });
  assert.equal(missingRes.statusCode, 404);
  assert.deepEqual(missingRes.body, { error: "Analysis not found" });
});

test("analysis can be deleted by valid ID", async () => {
  const analysis = { _id: "507f1f77bcf86cd799439011" };
  const AnalysisModel = {
    findByIdAndDelete: async (id) => {
      assert.equal(id, analysis._id);
      return analysis;
    },
  };
  const { deleteAnalysisById } = createAnalysisReadController({ AnalysisModel });
  const res = createResponse();

  await deleteAnalysisById(
    { params: { id: analysis._id } },
    res,
    (error) => {
      throw error;
    },
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { analysis });
});

test("deleting an unknown analysis returns not found", async () => {
  const AnalysisModel = { findByIdAndDelete: async () => null };
  const { deleteAnalysisById } = createAnalysisReadController({ AnalysisModel });
  const res = createResponse();

  await deleteAnalysisById(
    { params: { id: "507f1f77bcf86cd799439011" } },
    res,
    (error) => {
      throw error;
    },
  );

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { error: "Analysis not found" });
});
