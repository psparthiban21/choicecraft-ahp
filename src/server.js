import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDemoEvaluation } from "./demo.js";
import { normalizeEvaluation } from "./domain/evaluation.js";
import { MemoryEvaluationRepository } from "./repository/memory.js";
import { PostgresEvaluationRepository } from "./repository/postgres.js";
import { createOpenAIResearchService } from "./services/openai-research.js";

const config = loadConfig();
const repository = config.databaseUrl
  ? new PostgresEvaluationRepository(config.databaseUrl)
  : new MemoryEvaluationRepository();

await repository.init();
const existingEvaluations = await repository.list();
for (const existing of existingEvaluations) {
  const normalized = normalizeEvaluation(existing);
  if (JSON.stringify(normalized) !== JSON.stringify(existing)) await repository.save(normalized);
}
if (!existingEvaluations.some((evaluation) => evaluation.name === "Family car purchase")) {
  await repository.save(createDemoEvaluation());
}

const researchService = createOpenAIResearchService({
  apiKey: config.openaiApiKey,
  webSearch: config.openaiWebSearch,
});
const app = createApp({ repository, researchService, config });
const server = app.listen(config.port, "0.0.0.0", () => {
  console.info(`ChoiceCraft AHP is listening on http://localhost:${config.port}`);
});

async function shutdown(signal) {
  console.info(`${signal} received; shutting down.`);
  server.close(async () => {
    await repository.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
