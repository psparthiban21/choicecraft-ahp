import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { AhpValidationError, rankAlternatives, sensitivityScenarios } from "./domain/ahp.js";
import { applyTemplate, createAlternative, createEvaluation } from "./domain/evaluation.js";
import {
  comparisonsFromWeights,
  DECISION_TEMPLATES,
  getTemplate,
  recommendTemplate,
} from "./domain/templates.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(__dirname, "../public");

const createEvaluationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  objective: z.string().trim().max(2000).optional(),
});

const alternativeSchema = z.object({
  name: z.string().trim().min(1).max(160),
  website: z
    .union([
      z.literal(""),
      z
        .string()
        .trim()
        .url()
        .max(500)
        .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
          message: "Website must use HTTP or HTTPS.",
        }),
    ])
    .optional()
    .default(""),
  details: z.string().trim().max(5000).optional().default(""),
});

const researchSchema = z.object({
  alternativeId: z.string().min(1),
  profileId: z.string().min(1),
});

const templateSchema = z.object({ templateId: z.string().min(1) });
const directWeightsSchema = z.object({ weights: z.record(z.number().positive().max(100)) });

function asyncRoute(handler) {
  return (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next);
}

export function createApp({ repository, researchService, config }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
        },
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/healthz", (_request, response) => response.json({ status: "ok" }));
  app.get(
    "/readyz",
    asyncRoute(async (_request, response) => {
      await repository.list();
      response.json({ status: "ready" });
    }),
  );

  app.get("/api/config", (_request, response) => {
    response.json({
      aiEnabled: researchService.enabled,
      modelProfiles: config.modelProfiles,
    });
  });

  app.get("/api/templates", (_request, response) => response.json(DECISION_TEMPLATES));

  app.get(
    "/api/evaluations",
    asyncRoute(async (_request, response) => {
      const evaluations = await repository.list();
      response.json(
        evaluations.map(({ id, name, objective, status, alternatives = [], updatedAt }) => ({
          id,
          name,
          objective,
          status,
          alternativeCount: alternatives.length,
          updatedAt,
        })),
      );
    }),
  );

  app.get(
    "/api/templates/recommend",
    asyncRoute(async (request, response) => {
      response.json(recommendTemplate(String(request.query.objective ?? "")));
    }),
  );

  app.post(
    "/api/evaluations",
    asyncRoute(async (request, response) => {
      const input = createEvaluationSchema.parse(request.body);
      const saved = await repository.save(createEvaluation(input));
      response.status(201).json(saved);
    }),
  );

  app.get(
    "/api/evaluations/:id",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      return response.json(evaluation);
    }),
  );

  app.put(
    "/api/evaluations/:id",
    asyncRoute(async (request, response) => {
      const current = await repository.get(request.params.id);
      if (!current) return response.status(404).json({ error: "Evaluation not found." });
      const updated = {
        ...current,
        ...request.body,
        id: current.id,
        createdAt: current.createdAt,
      };
      return response.json(await repository.save(updated));
    }),
  );

  app.post(
    "/api/evaluations/:id/alternatives",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const input = alternativeSchema.parse(request.body);
      const alternative = createAlternative(input, evaluation);
      evaluation.alternatives.push(alternative);
      await repository.save(evaluation);
      return response.status(201).json(alternative);
    }),
  );

  app.post(
    "/api/evaluations/:id/template",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const { templateId } = templateSchema.parse(request.body);
      const template = getTemplate(templateId);
      if (!template) return response.status(400).json({ error: "Unknown decision template." });
      return response.json(await repository.save(applyTemplate(evaluation, template)));
    }),
  );

  app.post(
    "/api/evaluations/:id/weights",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const { weights } = directWeightsSchema.parse(request.body);
      const missing = evaluation.criteria.find((criterion) => !weights[criterion.id]);
      if (missing)
        return response.status(400).json({ error: `Weight required for ${missing.name}.` });
      const total = evaluation.criteria.reduce((sum, criterion) => sum + weights[criterion.id], 0);
      evaluation.criteria = evaluation.criteria.map((criterion) => ({
        ...criterion,
        suggestedWeight: Number(((weights[criterion.id] / total) * 100).toFixed(2)),
      }));
      evaluation.comparisons = comparisonsFromWeights(evaluation.criteria);
      evaluation.result = null;
      return response.json(await repository.save(evaluation));
    }),
  );

  app.post(
    "/api/evaluations/:id/calculate",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const result = rankAlternatives(evaluation);
      result.sensitivity = sensitivityScenarios(evaluation, result);
      evaluation.result = result;
      evaluation.status = result.isConsistent ? "evaluated" : "review-required";
      await repository.save(evaluation);
      return response.json(result);
    }),
  );

  app.post(
    "/api/evaluations/:id/research",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const input = researchSchema.parse(request.body);
      const alternative = evaluation.alternatives.find((item) => item.id === input.alternativeId);
      if (!alternative) return response.status(404).json({ error: "Alternative not found." });
      const profile = config.modelProfiles.find((item) => item.id === input.profileId);
      if (!profile) return response.status(400).json({ error: "Unknown model profile." });
      const research = await researchService.research({
        evaluation,
        alternative,
        model: profile.model,
      });
      evaluation.research.unshift(research);
      await repository.save(evaluation);
      return response.status(201).json(research);
    }),
  );

  app.use(express.static(publicDirectory, { extensions: ["html"] }));
  app.get("/{*path}", (_request, response) =>
    response.sendFile(path.join(publicDirectory, "index.html")),
  );

  app.use((error, _request, response, _next) => {
    if (error instanceof z.ZodError) {
      return response.status(400).json({ error: "Invalid request.", details: error.issues });
    }
    if (error instanceof AhpValidationError) {
      return response.status(422).json({ error: error.message });
    }
    console.error(error);
    return response.status(500).json({ error: error.message || "Unexpected server error." });
  });

  return app;
}
