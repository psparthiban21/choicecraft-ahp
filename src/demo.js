import { applyTemplate, createAlternative, createEvaluation } from "./domain/evaluation.js";
import { getTemplate } from "./domain/templates.js";

export function createDemoEvaluation() {
  const evaluation = applyTemplate(
    createEvaluation({
      name: "Family car purchase",
      objective:
        "Choose the best car brand for a family: Maruti Suzuki, Hyundai or Honda, with a focus on safety, ownership value and long-term reliability.",
    }),
    getTemplate("car-purchase"),
  );

  const alternatives = [
    createAlternative(
      {
        name: "Maruti Suzuki",
        website: "https://www.marutisuzuki.com/",
        details: "Broad service network, strong resale demand and competitive ownership cost.",
      },
      evaluation,
    ),
    createAlternative(
      {
        name: "Hyundai",
        website: "https://www.hyundai.com/in/en",
        details: "Strong feature packages, broad model choice and good cabin comfort.",
      },
      evaluation,
    ),
    createAlternative(
      {
        name: "Honda",
        website: "https://www.hondacarindia.com/",
        details: "Known for refined engines, reliability and comfortable driving dynamics.",
      },
      evaluation,
    ),
  ];

  const demoScores = [
    [76, 92, 85, 91, 78, 96, 94],
    [84, 80, 82, 79, 91, 84, 82],
    [86, 76, 92, 75, 88, 75, 78],
  ];
  alternatives.forEach((alternative, alternativeIndex) => {
    evaluation.gates.forEach((gate) => {
      alternative.gateResults[gate.id] = true;
    });
    evaluation.criteria.forEach((criterion, criterionIndex) => {
      alternative.scores[criterion.id] = demoScores[alternativeIndex][criterionIndex];
    });
  });
  evaluation.alternatives = alternatives;
  return evaluation;
}
