import { createEvaluation, createVendor } from "./domain/evaluation.js";

export function createDemoEvaluation() {
  const evaluation = createEvaluation({
    name: "Customer platform cloud procurement",
    objective:
      "Select a resilient public cloud for a customer-facing platform while protecting regulated data and controlling five-year total cost.",
  });

  const vendors = [
    createVendor(
      {
        name: "Northstar Cloud",
        website: "https://example.com/northstar",
        details: "Strong security controls and multi-region architecture.",
      },
      evaluation,
    ),
    createVendor(
      {
        name: "BluePeak Compute",
        website: "https://example.com/bluepeak",
        details: "Competitive pricing and responsive enterprise support.",
      },
      evaluation,
    ),
    createVendor(
      {
        name: "Cirrus Systems",
        website: "https://example.com/cirrus",
        details: "Portable platform with a smaller regional footprint.",
      },
      evaluation,
    ),
  ];

  const demoScores = [
    [92, 86, 91, 68, 84, 72],
    [80, 83, 85, 91, 90, 78],
    [76, 79, 74, 82, 73, 94],
  ];
  vendors.forEach((vendor, vendorIndex) => {
    evaluation.gates.forEach((gate) => {
      vendor.gateResults[gate.id] = true;
    });
    evaluation.criteria.forEach((criterion, criterionIndex) => {
      vendor.scores[criterion.id] = demoScores[vendorIndex][criterionIndex];
    });
  });
  evaluation.vendors = vendors;

  evaluation.comparisons = {
    "security:technical": 2,
    "security:reliability": 2,
    "security:commercial": 3,
    "security:operations": 4,
    "security:portability": 4,
    "technical:reliability": 1,
    "technical:commercial": 2,
    "technical:operations": 3,
    "technical:portability": 3,
    "reliability:commercial": 2,
    "reliability:operations": 3,
    "reliability:portability": 3,
    "commercial:operations": 2,
    "commercial:portability": 2,
    "operations:portability": 1,
  };
  return evaluation;
}
