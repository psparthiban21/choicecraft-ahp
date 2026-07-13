import assert from "node:assert/strict";
import test from "node:test";
import {
  AhpValidationError,
  buildPairwiseMatrix,
  calculatePriorities,
  rankAlternatives,
  sensitivityScenarios,
} from "../src/domain/ahp.js";
import { createAlternative, createEvaluation } from "../src/domain/evaluation.js";

test("calculates equal priorities for an equal comparison matrix", () => {
  const result = calculatePriorities([
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1],
  ]);
  assert.deepEqual(
    result.weights.map((weight) => Number(weight.toFixed(6))),
    [0.333333, 0.333333, 0.333333],
  );
  assert.equal(result.consistencyRatio, 0);
  assert.equal(result.isConsistent, true);
});

test("calculates expected priorities from a consistent reciprocal matrix", () => {
  const result = calculatePriorities([
    [1, 2, 4],
    [0.5, 1, 2],
    [0.25, 0.5, 1],
  ]);
  assert.deepEqual(
    result.weights.map((weight) => Number(weight.toFixed(3))),
    [0.571, 0.286, 0.143],
  );
  assert.ok(result.consistencyRatio < 0.001);
});

test("builds reciprocal values and rejects missing comparisons", () => {
  const criteria = [
    { id: "a", name: "A" },
    { id: "b", name: "B" },
  ];
  assert.deepEqual(buildPairwiseMatrix(criteria, { "a:b": 5 }), [
    [1, 5],
    [0.2, 1],
  ]);
  assert.throws(() => buildPairwiseMatrix(criteria, {}), AhpValidationError);
  assert.throws(() => calculatePriorities([[1, 2]]), AhpValidationError);
  assert.throws(
    () =>
      calculatePriorities([
        [1, 0],
        [1, 1],
      ]),
    AhpValidationError,
  );
});

test("ranks eligible alternatives and disqualifies failed mandatory gates", () => {
  const evaluation = createEvaluation({
    criteria: [
      { id: "quality", name: "Quality" },
      { id: "cost", name: "Cost" },
    ],
    comparisons: { "quality:cost": 2 },
    gates: [{ id: "legal", name: "Legal", required: true }],
  });
  const alpha = createAlternative({ name: "Alpha" }, evaluation);
  const beta = createAlternative({ name: "Beta" }, evaluation);
  alpha.gateResults.legal = true;
  beta.gateResults.legal = false;
  alpha.scores = { quality: 80, cost: 70 };
  beta.scores = { quality: 100, cost: 100 };
  evaluation.alternatives = [alpha, beta];

  const result = rankAlternatives(evaluation);
  assert.equal(result.results[0].alternativeName, "Alpha");
  assert.equal(result.results[0].qualified, true);
  assert.equal(result.results[1].qualified, false);
  assert.deepEqual(result.results[1].failedGates, ["Legal"]);
  assert.equal(result.criteria.reduce((sum, item) => sum + item.weight, 0).toFixed(6), "1.000000");

  const scenarios = sensitivityScenarios(evaluation, result);
  assert.equal(scenarios.length, 2);
  assert.equal(scenarios[0].leader, "Alpha");
});

test("rejects alternative scores outside the approved 0 to 100 range", () => {
  const evaluation = createEvaluation({
    criteria: [{ id: "quality", name: "Quality" }],
    gates: [],
  });
  const alternative = createAlternative({ name: "Invalid" }, evaluation);
  alternative.scores.quality = 101;
  evaluation.alternatives = [alternative];
  assert.throws(() => rankAlternatives(evaluation), AhpValidationError);
});

test("returns no sensitivity scenarios for a single criterion", () => {
  const evaluation = createEvaluation({
    criteria: [{ id: "quality", name: "Quality" }],
    gates: [],
  });
  const result = rankAlternatives(evaluation);
  assert.deepEqual(sensitivityScenarios(evaluation, result), []);
});
