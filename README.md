# ChoiceCraft

ChoiceCraft is a generic, audit-oriented Analytic Hierarchy Process (AHP) decision studio. Describe a decision, use an AI-guided setup wizard or curated template, approve editable alternatives and criteria, adjust percentage weights, and calculate a transparent ranking.

Examples include:

- Should we buy a Maruti Suzuki, Hyundai or Honda?
- Which software platform should we select?
- Which candidate best fits a role?
- Where should we locate an office or facility?
- Which project should receive funding first?

OpenAI-assisted setup and web research are optional. The LLM asks clarification questions and proposes source-backed alternatives, criteria, subcriteria, constraints, weight ranges and scoring guidance. Every proposal remains pending manager approval. The LLM never calculates rankings or silently changes scores; the AHP engine remains deterministic and independently tested.

## Functional workflow

1. State what you want to decide.
2. Start AI decision setup and choose an administrator-approved model profile.
3. Answer the clarification questions that affect scope and constraints.
4. Review source-backed alternatives, criteria, subcriteria, constraints, weight ranges and scoring guidance.
5. Accept, reject or edit every proposed item and explicitly apply the approved setup.
6. Adjust percentage weights and refine pairwise judgments when required.
7. Confirm that at least two alternatives pass all mandatory constraints.
8. Score each alternative from 0–100 using reviewed evidence.
9. Calculate the deterministic ranking, consistency ratio and sensitivity scenarios.
10. Review the result and document the final human decision.

If OpenAI is unavailable, the wizard uses a clearly labelled curated fallback. The existing template library remains available from the Overview screen.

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

The OpenAI API key remains server-side. AI outputs are validated against strict structured schemas before the manager-review screen renders them.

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

The automated gate enforces ESLint, Prettier, unit and API tests, mocked structured AI responses, fallback behavior, at least 80% line/function coverage and 70% branch coverage. GitHub Actions also audits dependencies and builds the production image.

See [Testing](docs/testing.md), [Architecture](docs/architecture.md), [Security](SECURITY.md), and [Contributing](CONTRIBUTING.md).

## Important limitation

ChoiceCraft supports structured thinking; it does not make the decision. Suggested criteria and weights are starting points, AI research can be incomplete, and a responsible human must validate evidence, scores, consistency, sensitivity and the final rationale.

This QA release has no authentication or authorization. Do not expose it to an untrusted network or use confidential information until the production controls described in [Security](SECURITY.md) are implemented.

## License

MIT. See [LICENSE](LICENSE).
