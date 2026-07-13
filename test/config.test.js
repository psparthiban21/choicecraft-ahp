import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/config.js";
import { createOpenAIResearchService } from "../src/services/openai-research.js";

test("loads safe defaults and supports configuration overrides", () => {
  const defaults = loadConfig({});
  assert.equal(defaults.port, 3000);
  assert.equal(defaults.openaiWebSearch, true);
  assert.equal(defaults.modelProfiles.length, 3);

  const configured = loadConfig({
    PORT: "4000",
    DATABASE_URL: "postgres://db",
    OPENAI_WEB_SEARCH: "false",
    OPENAI_MODEL_ECONOMY: "economy-custom",
  });
  assert.equal(configured.port, 4000);
  assert.equal(configured.databaseUrl, "postgres://db");
  assert.equal(configured.openaiWebSearch, false);
  assert.equal(configured.modelProfiles[2].model, "economy-custom");
});

test("keeps AI research disabled without a server API key", async () => {
  const service = createOpenAIResearchService({ apiKey: "" });
  assert.equal(service.enabled, false);
  await assert.rejects(() => service.research({}), /OpenAI research is not configured/);
});
