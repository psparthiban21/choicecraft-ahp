import { randomUUID } from "node:crypto";

export const DEFAULT_CRITERIA = [
  { id: "security", name: "Security & compliance", description: "Controls, privacy and assurance" },
  { id: "technical", name: "Technical capability", description: "Architecture and service fit" },
  { id: "reliability", name: "Reliability", description: "Availability, resilience and recovery" },
  { id: "commercial", name: "Commercial value", description: "Risk-adjusted total cost" },
  { id: "operations", name: "Operations & support", description: "Support and manageability" },
  { id: "portability", name: "Portability", description: "Exit readiness and lock-in exposure" },
];

export const DEFAULT_GATES = [
  { id: "data-residency", name: "Required data residency", required: true },
  { id: "security-baseline", name: "Minimum security baseline", required: true },
  { id: "service-fit", name: "Mandatory service capability", required: true },
];

function defaultComparisons(criteria) {
  const comparisons = {};
  for (let row = 0; row < criteria.length; row += 1) {
    for (let column = row + 1; column < criteria.length; column += 1) {
      comparisons[`${criteria[row].id}:${criteria[column].id}`] = 1;
    }
  }
  return comparisons;
}

export function createEvaluation(input = {}) {
  const criteria = input.criteria ?? structuredClone(DEFAULT_CRITERIA);
  const now = new Date().toISOString();
  return {
    id: input.id ?? randomUUID(),
    name: input.name?.trim() || "Cloud vendor evaluation",
    objective:
      input.objective?.trim() || "Select the best-fit cloud vendor using auditable evidence.",
    status: "draft",
    criteria,
    gates: input.gates ?? structuredClone(DEFAULT_GATES),
    comparisons: input.comparisons ?? defaultComparisons(criteria),
    vendors: input.vendors ?? [],
    research: input.research ?? [],
    result: null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
}

export function createVendor(input = {}, evaluation) {
  const gateResults = Object.fromEntries((evaluation.gates ?? []).map((gate) => [gate.id, false]));
  const scores = Object.fromEntries(evaluation.criteria.map((criterion) => [criterion.id, 50]));
  return {
    id: input.id ?? randomUUID(),
    name: input.name?.trim() || "New vendor",
    website: input.website?.trim() || "",
    details: input.details?.trim() || "",
    gateResults: input.gateResults ?? gateResults,
    scores: input.scores ?? scores,
  };
}
