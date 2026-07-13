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
    async research({ alternative, model }) {
      return {
        id: "response-1",
        alternativeId: alternative.id,
        alternativeName: alternative.name,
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
  assert.equal(list.body[0].alternativeCount, 3);

  const created = await request(app)
    .post("/api/evaluations")
    .send({ name: "New decision", objective: "Choose a family car" })
    .expect(201);
  assert.equal(created.body.name, "New decision");

  await request(app).get(`/api/evaluations/${created.body.id}`).expect(200);
  const updated = await request(app)
    .put(`/api/evaluations/${created.body.id}`)
    .send({ ...created.body, name: "Updated decision", id: "cannot-change" })
    .expect(200);
  assert.equal(updated.body.name, "Updated decision");
  assert.equal(updated.body.id, created.body.id);

  await request(app).get("/api/evaluations/00000000-0000-0000-0000-000000000000").expect(404);
});

test("adds an alternative and calculates a deterministic ranking", async () => {
  const { app, evaluation } = fixture();
  const alternative = await request(app)
    .post(`/api/evaluations/${evaluation.id}/alternatives`)
    .send({ name: "Toyota", website: "https://example.com", details: "Candidate" })
    .expect(201);
  assert.equal(alternative.body.name, "Toyota");

  const result = await request(app).post(`/api/evaluations/${evaluation.id}/calculate`).expect(200);
  assert.equal(result.body.results.length, 4);
  assert.equal(result.body.isConsistent, true);
  assert.equal(result.body.results[0].alternativeName, "Maruti Suzuki");
});

test("runs AI research only through an allow-listed model profile", async () => {
  const { app, evaluation } = fixture();
  const alternativeId = evaluation.alternatives[0].id;
  const result = await request(app)
    .post(`/api/evaluations/${evaluation.id}/research`)
    .send({ alternativeId, profileId: "balanced" })
    .expect(201);
  assert.equal(result.body.model, "balanced-test");
  assert.equal(result.body.status, "pending-review");

  await request(app)
    .post(`/api/evaluations/${evaluation.id}/research`)
    .send({ alternativeId, profileId: "unapproved-model" })
    .expect(400);
});

test("recommends and applies a generic decision template with direct weights", async () => {
  const { app, evaluation } = fixture();
  const templates = await request(app).get("/api/templates").expect(200);
  assert.ok(templates.body.some((template) => template.id === "car-purchase"));

  const recommendation = await request(app)
    .get("/api/templates/recommend")
    .query({ objective: "Should I buy a Maruti, Hyundai or Honda car?" })
    .expect(200);
  assert.equal(recommendation.body.id, "car-purchase");

  const applied = await request(app)
    .post(`/api/evaluations/${evaluation.id}/template`)
    .send({ templateId: "general" })
    .expect(200);
  assert.equal(applied.body.criteria.length, 4);
  assert.equal(applied.body.alternatives[0].scores.benefit, 50);

  const weighted = await request(app)
    .post(`/api/evaluations/${evaluation.id}/weights`)
    .send({ weights: { benefit: 40, cost: 30, fit: 20, risk: 10 } })
    .expect(200);
  assert.equal(weighted.body.criteria[0].suggestedWeight, 40);

  const result = await request(app).post(`/api/evaluations/${evaluation.id}/calculate`).expect(200);
  assert.ok(result.body.consistencyRatio < 0.0001);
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
