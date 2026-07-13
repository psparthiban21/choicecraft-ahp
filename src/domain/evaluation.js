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
    setupDraft: input.setupDraft ?? null,
    result: null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

function uniqueId(value, used) {
  const base =
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || randomUUID();
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

export function applyApprovedSetup(evaluation, input) {
  const criterionIds = new Set();
  const criteria = input.criteria.map((item) => ({
    id: uniqueId(item.name, criterionIds),
    name: item.name.trim(),
    description: item.description?.trim() || "",
    category: item.category?.trim() || "General",
    suggestedWeight: Number(item.suggestedWeight),
  }));
  const total = criteria.reduce((sum, item) => sum + item.suggestedWeight, 0);
  const normalizedCriteria = criteria.map((item) => ({
    ...item,
    suggestedWeight: Number(((item.suggestedWeight / total) * 100).toFixed(2)),
  }));
  const gateIds = new Set();
  const gates = input.gates.map((item) => ({
    id: uniqueId(item.name, gateIds),
    name: item.name.trim(),
    required: item.required !== false,
  }));

  evaluation.templateId = "ai-assisted";
  evaluation.criteria = normalizedCriteria;
  evaluation.gates = gates;
  evaluation.comparisons = comparisonsFromWeights(normalizedCriteria);
  evaluation.alternatives = input.alternatives.map((item) =>
    createAlternative(
      {
        name: item.name,
        website: item.website,
        details: item.details || item.rationale,
      },
      evaluation,
    ),
  );
  evaluation.setupDraft = null;
  evaluation.result = null;
  evaluation.status = "draft";
  return evaluation;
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
  const alternatives = evaluation.alternatives ?? evaluation.vendors ?? [];
  const gates = evaluation.gates ?? [];
  const qualifiedCount = alternatives.filter((alternative) =>
    gates.every((gate) => !gate.required || alternative.gateResults?.[gate.id] === true),
  ).length;
  const isIncomplete = alternatives.length < 2 || qualifiedCount < 2;
  return {
    ...evaluation,
    templateId: evaluation.templateId ?? "general",
    alternatives,
    setupDraft: evaluation.setupDraft ?? null,
    research: (evaluation.research ?? []).map((item) => ({
      ...item,
      alternativeId: item.alternativeId ?? item.vendorId,
      alternativeName: item.alternativeName ?? item.vendorName,
    })),
    result: isLegacy || isIncomplete ? null : evaluation.result,
    status:
      isIncomplete && ["evaluated", "review-required"].includes(evaluation.status)
        ? "draft"
        : evaluation.status,
  };
}
