import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { AhpValidationError, rankVendors, sensitivityScenarios } from "./domain/ahp.js";
import { createEvaluation, createVendor } from "./domain/evaluation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(__dirname, "../public");

const createEvaluationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  objective: z.string().trim().max(2000).optional(),
});

const vendorSchema = z.object({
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
  vendorId: z.string().min(1),
  profileId: z.string().min(1),
});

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

  app.get(
    "/api/evaluations",
    asyncRoute(async (_request, response) => {
      const evaluations = await repository.list();
      response.json(
        evaluations.map(({ id, name, objective, status, vendors, updatedAt }) => ({
          id,
          name,
          objective,
          status,
          vendorCount: vendors.length,
          updatedAt,
        })),
      );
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
    "/api/evaluations/:id/vendors",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const input = vendorSchema.parse(request.body);
      const vendor = createVendor(input, evaluation);
      evaluation.vendors.push(vendor);
      await repository.save(evaluation);
      return response.status(201).json(vendor);
    }),
  );

  app.post(
    "/api/evaluations/:id/calculate",
    asyncRoute(async (request, response) => {
      const evaluation = await repository.get(request.params.id);
      if (!evaluation) return response.status(404).json({ error: "Evaluation not found." });
      const result = rankVendors(evaluation);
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
      const vendor = evaluation.vendors.find((item) => item.id === input.vendorId);
      if (!vendor) return response.status(404).json({ error: "Vendor not found." });
      const profile = config.modelProfiles.find((item) => item.id === input.profileId);
      if (!profile) return response.status(400).json({ error: "Unknown model profile." });
      const research = await researchService.research({ evaluation, vendor, model: profile.model });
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
