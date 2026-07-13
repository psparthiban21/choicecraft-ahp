import { randomUUID } from "node:crypto";
import { comparisonsFromWeights, getTemplate } from "./templates.js";

const DEFAULT_TEMPLATE = getTemplate("general");

export function createEvaluation(input = {}) {
  const criteria = input.criteria ?? structuredClone(DEFAULT_TEMPLATE.criteria);
  const now = new Date().toISOString();
  return {
    id: input.id ?? randomUUID(),
    name: input.name?.trim() || "New AHP decision",
    objective: input.objective?.trim() || "Choose the best alternative using transparent criteria.",
    templateId: input.templateId ?? "general",
    status: "draft",
    criteria,
    gates: input.gates ?? structuredClone(DEFAULT_TEMPLATE.gates),
    comparisons: input.comparisons ?? comparisonsFromWeights(criteria),
    alternatives: input.alternatives ?? input.vendors ?? [],
    research: input.research ?? [],
    result: null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function createAlternative(input = {}, evaluation) {
  const gateResults = Object.fromEntries((evaluation.gates ?? []).map((gate) => [gate.id, false]));
  const scores = Object.fromEntries(evaluation.criteria.map((criterion) => [criterion.id, 50]));
  return {
    id: input.id ?? randomUUID(),
    name: input.name?.trim() || "New alternative",
    website: input.website?.trim() || "",
    details: input.details?.trim() || "",
    gateResults: input.gateResults ?? gateResults,
    scores: input.scores ?? scores,
  };
}

export function applyTemplate(evaluation, template) {
  const criteria = structuredClone(template.criteria);
  evaluation.templateId = template.id;
  evaluation.criteria = criteria;
  evaluation.gates = structuredClone(template.gates);
  evaluation.comparisons = comparisonsFromWeights(criteria);
  evaluation.result = null;
  evaluation.alternatives = evaluation.alternatives.map((alternative) => ({
    ...alternative,
    scores: Object.fromEntries(criteria.map((criterion) => [criterion.id, 50])),
    gateResults: Object.fromEntries(evaluation.gates.map((gate) => [gate.id, false])),
  }));
  return evaluation;
}

export function normalizeEvaluation(evaluation) {
  const isLegacy = !evaluation.alternatives && evaluation.vendors;
  return {
    ...evaluation,
    templateId: evaluation.templateId ?? "general",
    alternatives: evaluation.alternatives ?? evaluation.vendors ?? [],
    research: (evaluation.research ?? []).map((item) => ({
      ...item,
      alternativeId: item.alternativeId ?? item.vendorId,
      alternativeName: item.alternativeName ?? item.vendorName,
    })),
    result: isLegacy ? null : evaluation.result,
  };
}
