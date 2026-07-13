# ChoiceCraft

ChoiceCraft is a generic, audit-oriented Analytic Hierarchy Process (AHP) decision studio. Describe a decision, choose a suggested criteria template, adjust percentage weights from friendly dropdowns, compare alternatives, and calculate a transparent ranking.

Examples include:

- Should we buy a Maruti Suzuki, Hyundai or Honda?
- Which software platform should we select?
- Which candidate best fits a role?
- Where should we locate an office or facility?
- Which project should receive funding first?

OpenAI-assisted web research is optional. The LLM discovers and summarizes evidence; it never changes constraints, weights, scores or rankings. The AHP engine remains deterministic and independently tested.

## Functional workflow

1. State what you want to decide.
2. Ask ChoiceCraft to recommend a template from the decision text.
3. Select and apply suggested criteria.
4. Adjust suggested percentage weights using dropdowns.
5. Apply the weights to create a perfectly consistent reciprocal AHP matrix.
6. Add alternatives and confirm mandatory constraints.
7. Refine pairwise judgments when required.
8. Score each alternative from 0–100 using reviewed evidence.
9. Calculate the ranking, consistency ratio and sensitivity scenarios.
10. Review the result and document the final human decision.

Built-in templates currently cover general decisions, car purchases, software/platform selection, candidate selection and location/site selection. Criteria names and descriptions remain editable.

## Quick start

Node 22 or newer is required. Without `DATABASE_URL`, ChoiceCraft uses in-memory storage and loads the Maruti–Hyundai–Honda demonstration.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To enable OpenAI research:

```bash
export OPENAI_API_KEY="your-key"
npm run dev
```

The OpenAI API key remains server-side.

## Docker Compose

```bash
docker compose up --build
```

This starts ChoiceCraft and PostgreSQL at [http://localhost:3000](http://localhost:3000).

## k3d

Prerequisites: Docker, k3d and kubectl.

```bash
npm run k3d:up
```

Open [http://localhost:8080](http://localhost:8080). To enable AI research:

```bash
OPENAI_API_KEY="your-key" npm run k3d:up
```

Remove the local cluster with `npm run k3d:down`.

## OpenAI model profiles

The browser exposes friendly, administrator-controlled profiles:

| Profile  | Environment variable    | Purpose                        |
| -------- | ----------------------- | ------------------------------ |
| Quality  | `OPENAI_MODEL_QUALITY`  | Complex research and synthesis |
| Balanced | `OPENAI_MODEL_BALANCED` | Routine alternative research   |
| Economy  | `OPENAI_MODEL_ECONOMY`  | Cost-sensitive extraction      |

The allow-list prevents browser clients from submitting arbitrary model IDs. Formal decision runs should pin model IDs according to organizational reproducibility policy.

## Quality gates

```bash
npm run quality
npm audit --audit-level=high
npm run docker:build
```

The automated gate enforces ESLint, Prettier, unit and API tests, at least 80% line/function coverage and 70% branch coverage. GitHub Actions also audits dependencies and builds the production image.

See [Testing](docs/testing.md), [Architecture](docs/architecture.md), [Security](SECURITY.md), and [Contributing](CONTRIBUTING.md).

## Important limitation

ChoiceCraft supports structured thinking; it does not make the decision. Suggested criteria and weights are starting points, AI research can be incomplete, and a responsible human must validate evidence, scores, consistency, sensitivity and the final rationale.

This QA release has no authentication or authorization. Do not expose it to an untrusted network or use confidential information until the production controls described in [Security](SECURITY.md) are implemented.

## License

MIT. See [LICENSE](LICENSE).
