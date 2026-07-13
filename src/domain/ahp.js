const RANDOM_INDEX = {
  1: 0,
  2: 0,
  3: 0.58,
  4: 0.9,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
  11: 1.51,
  12: 1.48,
  13: 1.56,
  14: 1.57,
  15: 1.59,
};

export class AhpValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "AhpValidationError";
  }
}

export function buildPairwiseMatrix(criteria, comparisons = {}) {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    throw new AhpValidationError("At least one criterion is required.");
  }

  return criteria.map((row, rowIndex) =>
    criteria.map((column, columnIndex) => {
      if (rowIndex === columnIndex) return 1;
      const direct = comparisons[`${row.id}:${column.id}`];
      const inverse = comparisons[`${column.id}:${row.id}`];
      const value = direct ?? (inverse ? 1 / Number(inverse) : undefined);
      if (!Number.isFinite(Number(value)) || Number(value) <= 0) {
        throw new AhpValidationError(`Missing comparison between ${row.name} and ${column.name}.`);
      }
      return Number(value);
    }),
  );
}

export function calculatePriorities(matrix) {
  const size = matrix.length;
  if (!size || matrix.some((row) => row.length !== size)) {
    throw new AhpValidationError("The pairwise matrix must be non-empty and square.");
  }
  if (matrix.some((row) => row.some((value) => !Number.isFinite(value) || value <= 0))) {
    throw new AhpValidationError("Pairwise values must be positive finite numbers.");
  }

  const geometricMeans = matrix.map((row) =>
    Math.exp(row.reduce((sum, value) => sum + Math.log(value), 0) / size),
  );
  const total = geometricMeans.reduce((sum, value) => sum + value, 0);
  const weights = geometricMeans.map((value) => value / total);
  const weightedSums = matrix.map((row) =>
    row.reduce((sum, value, index) => sum + value * weights[index], 0),
  );
  const lambdaMax =
    weightedSums.reduce((sum, value, index) => sum + value / weights[index], 0) / size;
  const consistencyIndex = size <= 2 ? 0 : (lambdaMax - size) / (size - 1);
  const randomIndex = RANDOM_INDEX[size] ?? 1.59;
  const consistencyRatio = randomIndex === 0 ? 0 : consistencyIndex / randomIndex;

  return {
    weights,
    lambdaMax,
    consistencyIndex: Math.max(0, consistencyIndex),
    consistencyRatio: Math.max(0, consistencyRatio),
    isConsistent: consistencyRatio <= 0.1,
  };
}

export function rankAlternatives(evaluation) {
  if (!Array.isArray(evaluation.alternatives) || evaluation.alternatives.length < 2) {
    throw new AhpValidationError("At least two alternatives are required before calculation.");
  }
  const qualifiedCount = evaluation.alternatives.filter((alternative) =>
    (evaluation.gates ?? []).every(
      (gate) => !gate.required || alternative.gateResults?.[gate.id] === true,
    ),
  ).length;
  if (qualifiedCount < 2) {
    throw new AhpValidationError(
      "At least two alternatives must pass all mandatory constraints before calculation.",
    );
  }
  const matrix = buildPairwiseMatrix(evaluation.criteria, evaluation.comparisons);
  const priorities = calculatePriorities(matrix);
  const results = evaluation.alternatives
    .map((alternative) => {
      const disqualifyingGates = (evaluation.gates ?? []).filter(
        (gate) => gate.required && alternative.gateResults?.[gate.id] !== true,
      );
      const qualified = disqualifyingGates.length === 0;
      const weightedScore = qualified
        ? evaluation.criteria.reduce((sum, criterion, index) => {
            const score = Number(alternative.scores?.[criterion.id] ?? 0);
            if (!Number.isFinite(score) || score < 0 || score > 100) {
              throw new AhpValidationError(
                `${alternative.name}'s ${criterion.name} score must be between 0 and 100.`,
              );
            }
            return sum + priorities.weights[index] * score;
          }, 0)
        : 0;
      return {
        alternativeId: alternative.id,
        alternativeName: alternative.name,
        qualified,
        failedGates: disqualifyingGates.map((gate) => gate.name),
        score: weightedScore,
      };
    })
    .sort((a, b) => Number(b.qualified) - Number(a.qualified) || b.score - a.score)
    .map((result, index) => ({ ...result, rank: result.qualified ? index + 1 : null }));

  return {
    criteria: evaluation.criteria.map((criterion, index) => ({
      ...criterion,
      weight: priorities.weights[index],
    })),
    consistencyRatio: priorities.consistencyRatio,
    isConsistent: priorities.isConsistent,
    results,
    calculatedAt: new Date().toISOString(),
  };
}

export function sensitivityScenarios(evaluation, baseResult) {
  if (evaluation.criteria.length < 2) return [];
  const scenarios = [];
  evaluation.criteria.forEach((criterion, index) => {
    const weights = baseResult.criteria.map((item) => item.weight);
    const increased = Math.min(0.8, weights[index] * 1.2);
    const remainder = 1 - increased;
    const otherTotal = 1 - weights[index];
    const adjusted = weights.map((weight, currentIndex) =>
      currentIndex === index ? increased : (weight / otherTotal) * remainder,
    );
    const leader = evaluation.alternatives
      .filter((alternative) =>
        (evaluation.gates ?? []).every(
          (gate) => !gate.required || alternative.gateResults?.[gate.id] === true,
        ),
      )
      .map((alternative) => ({
        name: alternative.name,
        score: evaluation.criteria.reduce(
          (sum, item, criterionIndex) =>
            sum + adjusted[criterionIndex] * Number(alternative.scores?.[item.id] ?? 0),
          0,
        ),
      }))
      .sort((a, b) => b.score - a.score)[0];
    scenarios.push({
      criterionId: criterion.id,
      criterionName: criterion.name,
      adjustedWeight: increased,
      leader: leader?.name ?? null,
      leaderScore: leader?.score ?? null,
    });
  });
  return scenarios;
}
