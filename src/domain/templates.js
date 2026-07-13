export const DECISION_TEMPLATES = [
  {
    id: "general",
    name: "General balanced decision",
    description: "A neutral starting point for most compare-and-select decisions.",
    keywords: [],
    criteria: [
      {
        id: "benefit",
        name: "Overall benefit",
        description: "Expected value and positive outcomes",
        suggestedWeight: 30,
      },
      {
        id: "cost",
        name: "Cost",
        description: "Purchase, implementation and ongoing cost",
        suggestedWeight: 25,
      },
      {
        id: "fit",
        name: "Fit",
        description: "Alignment with needs and preferences",
        suggestedWeight: 25,
      },
      {
        id: "risk",
        name: "Risk",
        description: "Uncertainty and potential negative outcomes",
        suggestedWeight: 20,
      },
    ],
    gates: [{ id: "mandatory-fit", name: "Meets mandatory requirements", required: true }],
  },
  {
    id: "car-purchase",
    name: "Car purchase",
    description: "Compare manufacturers or models for a personal or family vehicle.",
    keywords: ["car", "vehicle", "maruti", "hyundai", "honda", "suv", "sedan"],
    criteria: [
      {
        id: "safety",
        name: "Safety",
        description: "Safety features and independent crash performance",
        suggestedWeight: 25,
      },
      {
        id: "ownership-cost",
        name: "Total ownership cost",
        description: "Price, insurance, maintenance and depreciation",
        suggestedWeight: 20,
      },
      {
        id: "reliability",
        name: "Reliability",
        description: "Expected dependability and build quality",
        suggestedWeight: 20,
      },
      {
        id: "efficiency",
        name: "Fuel efficiency",
        description: "Real-world mileage or energy efficiency",
        suggestedWeight: 10,
      },
      {
        id: "comfort",
        name: "Comfort & practicality",
        description: "Space, ride quality, features and daily usability",
        suggestedWeight: 10,
      },
      {
        id: "service",
        name: "Service network",
        description: "Service reach, turnaround and parts availability",
        suggestedWeight: 10,
      },
      {
        id: "resale",
        name: "Resale value",
        description: "Expected market value when sold",
        suggestedWeight: 5,
      },
    ],
    gates: [
      { id: "budget", name: "Within maximum budget", required: true },
      { id: "availability", name: "Available in required location and timeframe", required: true },
    ],
  },
  {
    id: "software",
    name: "Software or platform selection",
    description: "Compare applications, SaaS products, platforms or technical solutions.",
    keywords: ["software", "platform", "application", "saas", "tool", "technology"],
    criteria: [
      {
        id: "functional-fit",
        name: "Functional fit",
        description: "Coverage of required capabilities",
        suggestedWeight: 25,
      },
      {
        id: "security",
        name: "Security & privacy",
        description: "Controls, data protection and assurance",
        suggestedWeight: 20,
      },
      {
        id: "tco",
        name: "Total cost",
        description: "License, implementation and operating cost",
        suggestedWeight: 15,
      },
      {
        id: "integration",
        name: "Integration",
        description: "Compatibility with the current environment",
        suggestedWeight: 10,
      },
      {
        id: "usability",
        name: "Usability",
        description: "Ease of use, adoption and accessibility",
        suggestedWeight: 10,
      },
      {
        id: "reliability",
        name: "Reliability",
        description: "Availability, support and recovery",
        suggestedWeight: 10,
      },
      {
        id: "future-fit",
        name: "Future fit & exit",
        description: "Roadmap, portability and lock-in exposure",
        suggestedWeight: 10,
      },
    ],
    gates: [
      { id: "mandatory-functions", name: "Meets mandatory functions", required: true },
      { id: "compliance", name: "Meets compliance baseline", required: true },
    ],
  },
  {
    id: "hiring",
    name: "Candidate selection",
    description: "Compare candidates using an explicit role-specific rubric.",
    keywords: ["hire", "hiring", "candidate", "employee", "recruit"],
    criteria: [
      {
        id: "competence",
        name: "Role competence",
        description: "Knowledge and skills needed for the role",
        suggestedWeight: 30,
      },
      {
        id: "problem-solving",
        name: "Problem solving",
        description: "Reasoning and judgment in realistic situations",
        suggestedWeight: 20,
      },
      {
        id: "experience",
        name: "Relevant experience",
        description: "Evidence from comparable responsibilities",
        suggestedWeight: 20,
      },
      {
        id: "communication",
        name: "Communication",
        description: "Clarity, listening and stakeholder alignment",
        suggestedWeight: 15,
      },
      {
        id: "learning",
        name: "Learning agility",
        description: "Ability to adapt and grow",
        suggestedWeight: 10,
      },
      {
        id: "values",
        name: "Values alignment",
        description: "Alignment with documented organizational values",
        suggestedWeight: 5,
      },
    ],
    gates: [
      { id: "eligibility", name: "Meets mandatory eligibility requirements", required: true },
    ],
  },
  {
    id: "location",
    name: "Location or site selection",
    description: "Compare cities, offices, homes, facilities or project sites.",
    keywords: ["location", "city", "site", "office", "house", "home", "facility"],
    criteria: [
      {
        id: "access",
        name: "Accessibility",
        description: "Travel time, transport and connectivity",
        suggestedWeight: 20,
      },
      {
        id: "cost",
        name: "Total cost",
        description: "Acquisition, rent, taxes and operating cost",
        suggestedWeight: 20,
      },
      {
        id: "suitability",
        name: "Suitability",
        description: "Fit with space, capacity and usage needs",
        suggestedWeight: 20,
      },
      {
        id: "risk",
        name: "Risk & resilience",
        description: "Safety, environmental and continuity risks",
        suggestedWeight: 15,
      },
      {
        id: "ecosystem",
        name: "Local ecosystem",
        description: "Talent, services, suppliers or amenities",
        suggestedWeight: 15,
      },
      {
        id: "future",
        name: "Future potential",
        description: "Growth, flexibility and resale potential",
        suggestedWeight: 10,
      },
    ],
    gates: [{ id: "legal", name: "Meets legal and mandatory site conditions", required: true }],
  },
];

export function comparisonsFromWeights(criteria) {
  const comparisons = {};
  for (let left = 0; left < criteria.length; left += 1) {
    for (let right = left + 1; right < criteria.length; right += 1) {
      const leftWeight = Number(criteria[left].suggestedWeight ?? 1);
      const rightWeight = Number(criteria[right].suggestedWeight ?? 1);
      comparisons[`${criteria[left].id}:${criteria[right].id}`] = leftWeight / rightWeight;
    }
  }
  return comparisons;
}

export function recommendTemplate(objective = "") {
  const normalized = objective.toLowerCase();
  return (
    DECISION_TEMPLATES.find((template) =>
      template.keywords.some((keyword) => normalized.includes(keyword)),
    ) ?? DECISION_TEMPLATES[0]
  );
}

export function getTemplate(id) {
  return DECISION_TEMPLATES.find((template) => template.id === id);
}
