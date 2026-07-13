import assert from "node:assert/strict";
import test from "node:test";
import { createEvaluation } from "../src/domain/evaluation.js";
import { createOpenAIResearchService } from "../src/services/openai-research.js";

test("uses explicit manager-review fallbacks when OpenAI is unavailable", async () => {
  const service = createOpenAIResearchService({ apiKey: "" });
  const evaluation = createEvaluation({
    name: "House decision",
    objective: "Should I buy a plotted property or apartment in Bangalore?",
  });

  assert.equal(service.enabled, false);
  const clarification = await service.clarify({ evaluation, model: "unused" });
  assert.equal(clarification.mode, "fallback");
  assert.ok(clarification.questions.length >= 3);

  const suggestions = await service.suggest({
    evaluation,
    answers: { budget: "₹1.5 crore" },
    model: "unused",
  });
  assert.equal(suggestions.mode, "fallback");
  assert.equal(suggestions.status, "pending-manager-approval");
  assert.equal(suggestions.alternatives.length, 2);
  assert.ok(suggestions.criteria.length >= 2);
  assert.deepEqual(suggestions.sources, []);
});

test("uses structured mocked responses and web search without a live paid call", async () => {
  const calls = [];
  const client = {
    responses: {
      async parse(input) {
        calls.push(input);
        if (calls.length === 1) {
          return {
            output_parsed: {
              questions: [
                { id: "budget", label: "Budget?", helpText: "", placeholder: "", required: true },
                {
                  id: "location",
                  label: "Location?",
                  helpText: "",
                  placeholder: "",
                  required: false,
                },
                { id: "risk", label: "Risk?", helpText: "", placeholder: "", required: false },
              ],
            },
            output: [],
          };
        }
        return {
          output_parsed: {
            summary: "Source-backed mock setup",
            assumptions: ["Availability must be verified."],
            alternatives: [
              {
                name: "Apartment",
                website: "https://example.com/apartment",
                details: "Managed property",
                rationale: "Lower maintenance",
                confidence: "medium",
                sourceUrls: ["https://example.com/source"],
              },
              {
                name: "Plot",
                website: "https://example.com/plot",
                details: "Independent land",
                rationale: "Greater control",
                confidence: "medium",
                sourceUrls: ["https://example.com/source"],
              },
            ],
            criteria: [
              {
                name: "Cost",
                category: "Financial",
                description: "Total cost",
                suggestedWeight: 55,
                minimumWeight: 45,
                maximumWeight: 65,
                rationale: "Budget fit",
                confidence: "high",
                sourceUrls: [],
              },
              {
                name: "Fit",
                category: "Use",
                description: "Lifestyle fit",
                suggestedWeight: 45,
                minimumWeight: 35,
                maximumWeight: 55,
                rationale: "Daily experience",
                confidence: "medium",
                sourceUrls: [],
              },
            ],
            gates: [],
            scoringGuidance: [],
          },
          output: [
            {
              action: {
                sources: [{ url: "https://example.com/source", title: "Mock source" }],
              },
            },
          ],
        };
      },
    },
  };
  const service = createOpenAIResearchService({ client, webSearch: true });
  const evaluation = createEvaluation({
    name: "House decision",
    objective: "Should I buy a plotted property or apartment in Bangalore?",
  });

  const clarification = await service.clarify({ evaluation, model: "mock-model" });
  const suggestions = await service.suggest({
    evaluation,
    answers: { budget: "₹1.5 crore" },
    model: "mock-model",
  });

  assert.equal(clarification.mode, "ai");
  assert.equal(suggestions.mode, "ai-web-research");
  assert.equal(suggestions.sources[0].url, "https://example.com/source");
  assert.deepEqual(calls[1].tools, [{ type: "web_search" }]);
  assert.equal(calls[1].text.format.type, "json_schema");
});
