import js from "@eslint/js";

export default [
  {
    ignores: ["node_modules/**", "coverage/**", "public/vendor/**"],
  },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        Buffer: "readonly",
        clearTimeout: "readonly",
        console: "readonly",
        document: "readonly",
        encodeURIComponent: "readonly",
        fetch: "readonly",
        FormData: "readonly",
        HTMLElement: "readonly",
        localStorage: "readonly",
        NodeJS: "readonly",
        process: "readonly",
        setTimeout: "readonly",
        structuredClone: "readonly",
        URL: "readonly",
        window: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
    },
  },
];
