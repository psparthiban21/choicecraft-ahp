import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createDemoEvaluation } from "../src/demo.js";
import { MemoryEvaluationRepository } from "../src/repository/memory.js";

function fixture() {
  const evaluation = createDemoEvaluation();
  const repository = new MemoryEvaluationRepository([evaluation]);
  const config = loadConfig({
    OPENAI_MODEL_QUALITY: "quality-test",
    OPENAI_MODEL_BALANCED: "balanced-test",
    OPENAI_MODEL_ECONOMY: "economy-test",
  });
  const researchService = {
    enabled: true,
    async research({ vendor, model }) {
      return {
        id: "response-1",
        vendorId: vendor.id,
        vendorName: vendor.name,
        model,
        summary: "Evidence brief",
        sources: [{ title: "Source", url: "https://example.com" }],
        status: "pending-review",
        createdAt: new Date().toISOString(),
      };
    },
  };
  return {
    evaluation,
    repository,
    app: createApp({ repository, researchService, config }),
  };
}

test("reports health, readiness and safe client configuration", async () => {
  const { app } = fixture();
  await request(app).get("/healthz").expect(200, { status: "ok" });
  await request(app).get("/readyz").expect(200, { status: "ready" });
  const response = await request(app).get("/api/config").expect(200);
  assert.equal(response.body.aiEnabled, true);
  assert.equal(response.body.modelProfiles[0].model, "quality-test");
  assert.equal(response.body.openaiApiKey, undefined);
});

test("lists, creates, retrieves and updates evaluations", async () => {
  const { app } = fixture();
  const list = await request(app).get("/api/evaluations").expect(200);
  assert.equal(list.body.length, 1);
  assert.equal(list.body[0].vendorCount, 3);

  const created = await request(app)
    .post("/api/evaluations")
    .send({ name: "New procurement", objective: "Choose a vendor" })
    .expect(201);
  assert.equal(created.body.name, "New procurement");

  await request(app).get(`/api/evaluations/${created.body.id}`).expect(200);
  const updated = await request(app)
    .put(`/api/evaluations/${created.body.id}`)
    .send({ ...created.body, name: "Updated procurement", id: "cannot-change" })
    .expect(200);
  assert.equal(updated.body.name, "Updated procurement");
  assert.equal(updated.body.id, created.body.id);

  await request(app).get("/api/evaluations/00000000-0000-0000-0000-000000000000").expect(404);
});

test("adds a vendor and calculates a deterministic ranking", async () => {
  const { app, evaluation } = fixture();
  const vendor = await request(app)
    .post(`/api/evaluations/${evaluation.id}/vendors`)
    .send({ name: "Fourth Cloud", website: "https://example.com", details: "Candidate" })
    .expect(201);
  assert.equal(vendor.body.name, "Fourth Cloud");

  const result = await request(app).post(`/api/evaluations/${evaluation.id}/calculate`).expect(200);
  assert.equal(result.body.results.length, 4);
  assert.equal(result.body.isConsistent, true);
  assert.equal(result.body.results[0].vendorName, "Northstar Cloud");
});

test("runs AI research only through an allow-listed model profile", async () => {
  const { app, evaluation } = fixture();
  const vendorId = evaluation.vendors[0].id;
  const result = await request(app)
    .post(`/api/evaluations/${evaluation.id}/research`)
    .send({ vendorId, profileId: "balanced" })
    .expect(201);
  assert.equal(result.body.model, "balanced-test");
  assert.equal(result.body.status, "pending-review");

  await request(app)
    .post(`/api/evaluations/${evaluation.id}/research`)
    .send({ vendorId, profileId: "unapproved-model" })
    .expect(400);
});

test("returns validation and domain errors without leaking internals", async () => {
  const { app, evaluation } = fixture();
  await request(app).post("/api/evaluations").send({ name: "" }).expect(400);

  evaluation.comparisons = {};
  await request(app).put(`/api/evaluations/${evaluation.id}`).send(evaluation).expect(200);
  const response = await request(app)
    .post(`/api/evaluations/${evaluation.id}/calculate`)
    .expect(422);
  assert.match(response.body.error, /Missing comparison/);
});
