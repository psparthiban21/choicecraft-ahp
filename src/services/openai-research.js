import OpenAI from "openai";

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
  return [...sources.values()];
}

export function createOpenAIResearchService(config = {}) {
  const apiKey = config.apiKey ?? process.env.OPENAI_API_KEY;
  const enabled = Boolean(apiKey);
  const client = enabled ? new OpenAI({ apiKey }) : null;

  return {
    enabled,
    async research({ evaluation, vendor, model }) {
      if (!client) {
        throw new Error("OpenAI research is not configured. Set OPENAI_API_KEY on the server.");
      }
      const criteria = evaluation.criteria.map((item) => item.name).join(", ");
      const prompt = `Research the cloud vendor below for a procurement evaluation.

Vendor: ${vendor.name}
Website: ${vendor.website || "not supplied"}
Manager notes: ${vendor.details || "none"}
Evaluation objective: ${evaluation.objective}
Criteria: ${criteria}

Use primary vendor documentation, independent assurance registries, regulators, and recognized standards bodies where possible. Clearly separate verified facts from inference. Identify missing evidence and conflicting claims. Return a concise procurement brief with sections: Executive summary, Evidence by criterion, Risks and gaps, Questions for the vendor. Cite every web-derived material claim.`;

      const response = await client.responses.create({
        model,
        input: prompt,
        tools: config.webSearch === false ? [] : [{ type: "web_search" }],
      });

      return {
        id: response.id,
        vendorId: vendor.id,
        vendorName: vendor.name,
        model,
        summary: response.output_text,
        sources: collectCitations(response),
        status: "pending-review",
        createdAt: new Date().toISOString(),
      };
    },
  };
}
