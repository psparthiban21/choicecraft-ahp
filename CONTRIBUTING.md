# Contributing

## Development workflow

1. Create a branch from `main`.
2. Install dependencies with `npm ci`.
3. Make a focused change and add tests.
4. Run `npm run quality`.
5. Run `npm audit --audit-level=high`.
6. Build the image with `npm run docker:build` for runtime changes.

Do not combine AI-derived conclusions with the deterministic AHP module. Any calculation change must include a known-answer test and an explanation of its effect on existing evaluations.

## Commit style

Use concise imperative subjects, for example `Add sensitivity scenario validation`.
