export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    databaseUrl: env.DATABASE_URL || "",
    openaiApiKey: env.OPENAI_API_KEY || "",
    openaiWebSearch: env.OPENAI_WEB_SEARCH !== "false",
    modelProfiles: [
      {
        id: "quality",
        label: "Quality",
        description: "Complex research and final synthesis",
        model: env.OPENAI_MODEL_QUALITY || "gpt-5.6",
      },
      {
        id: "balanced",
        label: "Balanced",
        description: "Routine alternative research",
        model: env.OPENAI_MODEL_BALANCED || "gpt-5.6-terra",
      },
      {
        id: "economy",
        label: "Economy",
        description: "Cost-sensitive extraction",
        model: env.OPENAI_MODEL_ECONOMY || "gpt-5.6-luna",
      },
    ],
  };
}
