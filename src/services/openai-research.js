import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { recommendTemplate } from "../domain/templates.js";

const clarificationResponseSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        label: z.string().min(1).max(160),
        helpText: z.string().max(300),
        placeholder: z.string().max(200),
        required: z.boolean(),
      }),
    )
    .min(3)
    .max(8),
});

const suggestionResponseSchema = z.object({
  summary: z.string().min(1).max(1200),
  assumptions: z.array(z.string().min(1).max(300)).max(10),
  alternatives: z
    .array(
      z.object({
        name: z.string().min(1).max(160),
        website: z.string().max(500),
        details: z.string().max(1000),
        rationale: z.string().min(1).max(1000),
        confidence: z.enum(["high", "medium", "low"]),
        sourceUrls: z.array(z.string().url()).max(8),
      }),
    )
    .min(2)
    .max(12),
  criteria: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        category: z.string().min(1).max(100),
        description: z.string().min(1).max(500),
        suggestedWeight: z.number().min(1).max(100),
        minimumWeight: z.number().min(0).max(100),
        maximumWeight: z.number().min(1).max(100),
        rationale: z.string().min(1).max(1000),
        confidence: z.enum(["high", "medium", "low"]),
        sourceUrls: z.array(z.string().url()).max(8),
      }),
    )
    .min(2)
    .max(12),
  gates: z.array(
    z.object({
      name: z.string().min(1).max(160),
      rationale: z.string().min(1).max(700),
      required: z.boolean(),
      sourceUrls: z.array(z.string().url()).max(8),
    }),
  ),
  scoringGuidance: z.array(
    z.object({
      criterionName: z.string().min(1).max(100),
      guidance: z.string().min(1).max(800),
    }),
  ),
});

const FALLBACK_QUESTIONS = [
  {
    id: "budget",
    label: "What budget or cost boundary must the decision respect?",
    helpText: "Include currency, total cost horizon and any hard maximum.",
    placeholder: "Example: ₹1.5 crore including registration",
    required: true,
  },
  {
    id: "location",
    label: "Which locations, markets or service areas are acceptable?",
    helpText: "List preferred and excluded locations or geographic constraints.",
    placeholder: "Example: North or East Bangalore within 45 minutes of work",
    required: false,
  },
  {
    id: "timeframe",
    label: "What is the required decision and availability timeframe?",
    helpText: "Include purchase, delivery, implementation or joining dates.",
    placeholder: "Example: Decide in 60 days; ready within 12 months",
    required: true,
  },
  {
    id: "requirements",
    label: "Which outcomes or user requirements matter most?",
    helpText: "Describe capacity, features, family or business needs.",
    placeholder: "Example: Family of four, remote-work room and good schools",
    required: true,
  },
  {
    id: "horizon",
    label: "What ownership, investment or operating horizon should be used?",
    helpText: "This helps separate immediate cost from long-term value.",
    placeholder: "Example: Live there for at least 10 years",
    required: false,
  },
  {
    id: "risk",
    label: "Which risks are unacceptable or need special attention?",
    helpText: "Consider legal, safety, delivery, vendor and financial risks.",
    placeholder: "Example: Avoid title uncertainty and major construction delay",
    required: false,
  },
];

function collectCitations(response) {
  const sources = new Map();
  for (const item of response.output ?? []) {
    for (const content of item.content ?? []) {
      for (const annotation of content.annotations ?? []) {
        const citation = annotation.url_citation ?? annotation;
        if (citation.url) {
          sources.set(citation.url, {
            url: citation.url,
            title: citation.title || citation.url,
          });
        }
      }
    }
  }
  for (const item of response.output ?? []) {
    for (const source of item.action?.sources ?? []) {
      if (source.url)
        sources.set(source.url, { url: source.url, title: source.title || source.url });
    }
  }
  return [...sources.values()];
}

function fallbackSuggestions(evaluation) {
  const template = recommendTemplate(evaluation.objective);
  const alternatives =
    evaluation.alternatives.length >= 2
      ? evaluation.alternatives.map((item) => ({
          name: item.name,
          website: item.website || "",
          details: item.details || "",
          rationale: "Existing manager-provided alternative retained for review.",
          confidence: "medium",
          sourceUrls: [],
        }))
      : ["Alternative A", "Alternative B"].map((name) => ({
          name,
          website: "",
          details: "Rename and describe this placeholder before approval.",
          rationale: "Fallback placeholder because AI research was unavailable.",
          confidence: "low",
          sourceUrls: [],
        }));
  return {
    summary: `Curated ${template.name} fallback. Replace placeholders and verify all assumptions before applying.`,
    assumptions: ["Live AI research was unavailable; no web evidence was collected."],
    alternatives,
    criteria: template.criteria.map((item) => ({
      name: item.name,
      category: "General",
      description: item.description,
      suggestedWeight: item.suggestedWeight,
      minimumWeight: Math.max(0, item.suggestedWeight - 5),
      maximumWeight: Math.min(100, item.suggestedWeight + 5),
      rationale: "Curated template starting point; manager validation required.",
      confidence: "low",
      sourceUrls: [],
    })),
    gates: template.gates.map((item) => ({
      name: item.name,
      rationale: "Curated template constraint; confirm applicability.",
      required: item.required,
      sourceUrls: [],
    })),
    scoringGuidance: template.criteria.map((item) => ({
      criterionName: item.name,
      guidance: "Define a documented 0–100 rubric before scoring alternatives.",
    })),
    sources: [],
    mode: "fallback",
    warning: "OpenAI was unavailable, so ChoiceCraft used a curated local template.",
    status: "pending-manager-approval",
    createdAt: new Date().toISOString(),
  };
}

export function createOpenAIResearchService(config = {}) {
  const apiKey = config.apiKey ?? process.env.OPENAI_API_KEY;
  const enabled = Boolean(config.client || apiKey);
  const client = config.client ?? (enabled ? new OpenAI({ apiKey }) : null);

  return {
    enabled,
    async clarify({ evaluation, model }) {
      if (!client) {
        return {
          questions: FALLBACK_QUESTIONS,
          mode: "fallback",
          warning: "OpenAI is unavailable; using the standard clarification checklist.",
        };
      }
      try {
        const response = await client.responses.parse({
          model,
          input: `Create 3 to 8 concise clarification questions needed before researching alternatives for this decision:\n\nDecision name: ${evaluation.name}\nObjective: ${evaluation.objective}\n\nAsk only questions that materially affect alternatives, mandatory constraints, criteria, weight ranges or scoring guidance. Do not suggest or rank alternatives yet.`,
          text: { format: zodTextFormat(clarificationResponseSchema, "ahp_clarification") },
        });
        return { ...response.output_parsed, mode: "ai", warning: "" };
      } catch {
        return {
          questions: FALLBACK_QUESTIONS,
          mode: "fallback",
          warning: "AI clarification failed; using the standard clarification checklist.",
        };
      }
    },
    async suggest({ evaluation, answers, model }) {
      if (!client) return fallbackSuggestions(evaluation);
      try {
        const answeredContext = Object.entries(answers)
          .map(([key, value]) => `${key}: ${value || "not supplied"}`)
          .join("\n");
        const response = await client.responses.parse({
          model,
          input: `Research and propose an editable starting structure for an Analytic Hierarchy Process decision.\n\nDecision name: ${evaluation.name}\nObjective: ${evaluation.objective}\nClarification answers:\n${answeredContext}\n\nUse current authoritative primary sources and reputable independent evidence. Suggest at least two real alternatives when the scope is sufficiently specific. Propose criteria grouped by category, mandatory constraints, percentage weight ranges and a 0–100 scoring approach. Suggested weights should total approximately 100. Put URLs supporting each suggestion in sourceUrls. Clearly state assumptions and uncertainty. Do not rank alternatives, choose a winner or invent scores. Everything is pending manager approval.`,
          tools: config.webSearch === false ? [] : [{ type: "web_search" }],
          include: ["web_search_call.action.sources"],
          text: { format: zodTextFormat(suggestionResponseSchema, "ahp_setup_suggestions") },
        });
        return {
          ...response.output_parsed,
          sources: collectCitations(response),
          mode: "ai-web-research",
          warning: "",
          status: "pending-manager-approval",
          createdAt: new Date().toISOString(),
        };
      } catch {
        return fallbackSuggestions(evaluation);
      }
    },
    async research({ evaluation, alternative, model }) {
      if (!client) {
        throw new Error("OpenAI research is not configured. Set OPENAI_API_KEY on the server.");
      }
      const criteria = evaluation.criteria.map((item) => item.name).join(", ");
      const prompt = `Research the alternative below for an Analytic Hierarchy Process decision.\n\nAlternative: ${alternative.name}\nWebsite: ${alternative.website || "not supplied"}\nDecision-maker notes: ${alternative.details || "none"}\nEvaluation objective: ${evaluation.objective}\nCriteria: ${criteria}\n\nUse authoritative primary sources and reputable independent evidence where possible. Clearly separate verified facts from inference and opinion. Identify missing evidence and conflicting claims. Return a concise decision brief with sections: Executive summary, Evidence by criterion, Risks and gaps, Questions to resolve. Cite every web-derived material claim.`;

      const response = await client.responses.create({
        model,
        input: prompt,
        tools: config.webSearch === false ? [] : [{ type: "web_search" }],
      });

      return {
        id: response.id,
        alternativeId: alternative.id,
        alternativeName: alternative.name,
        model,
        summary: response.output_text,
        sources: collectCitations(response),
        status: "pending-review",
        createdAt: new Date().toISOString(),
      };
    },
  };
}
