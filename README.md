# VendorLens

VendorLens is a functional, audit-oriented cloud vendor evaluation application. It combines mandatory procurement gates, Analytic Hierarchy Process (AHP) weighting, evidence-based vendor scoring, sensitivity checks, and optional OpenAI-assisted web research.

The LLM does **not** calculate or alter the ranking. It prepares cited evidence for human review; the AHP engine is deterministic and independently tested.

## What works

- Create and maintain multiple cloud procurement evaluations.
- Qualify vendors using mandatory pass/fail gates.
- Capture Saaty-scale pairwise criteria judgments.
- Calculate criteria weights and the AHP consistency ratio.
- Score vendors on a transparent 0–100 rubric.
- Disqualify vendors that fail mandatory gates before ranking.
- Rank qualified vendors and run simple weight sensitivity scenarios.
- Research vendors through the OpenAI Responses API and built-in web search.
- Choose an administrator-approved Quality, Balanced, or Economy model profile.
- Persist evaluations in PostgreSQL.
- Run locally with Node, Docker Compose, or k3d.

## Quick start without containers

Node 22 or newer is required. Without `DATABASE_URL`, the server uses in-memory storage and loads a demonstration evaluation.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To enable AI research, create a local environment file and export the key before starting:

```bash
cp .env.example .env
export OPENAI_API_KEY="your-key"
npm run dev
```

The application never sends the API key to the browser.

## Run with Docker Compose

```bash
docker compose up --build
```

This starts VendorLens and PostgreSQL at [http://localhost:3000](http://localhost:3000). Set `OPENAI_API_KEY` in your shell if research should be enabled.

## Run on k3d

Prerequisites: Docker, k3d and kubectl.

```bash
npm run k3d:up
```

Open [http://localhost:8080](http://localhost:8080). The script:

1. Creates a `vendorlens` k3d cluster when required.
2. Builds and imports the local container image.
3. Creates the Kubernetes secret from environment variables.
4. Deploys PostgreSQL, VendorLens, services and ingress.
5. Waits for both deployments to become ready.

To enable OpenAI research:

```bash
OPENAI_API_KEY="your-key" npm run k3d:up
```

To remove the cluster:

```bash
npm run k3d:down
```

## Model selection

The browser displays friendly model profiles, but their model IDs are controlled by server configuration:

| Profile  | Environment variable    | Default purpose                |
| -------- | ----------------------- | ------------------------------ |
| Quality  | `OPENAI_MODEL_QUALITY`  | Complex research and synthesis |
| Balanced | `OPENAI_MODEL_BALANCED` | Normal vendor research         |
| Economy  | `OPENAI_MODEL_ECONOMY`  | Cost-sensitive extraction      |

This allow-list prevents arbitrary model IDs from being submitted by a browser. For formal procurement runs, pin model IDs according to your organization’s reproducibility policy.

## Quality gates

Run every local gate with:

```bash
npm run quality
```

The gate requires:

- ESLint with zero errors
- Prettier formatting compliance
- Unit and API integration tests
- At least 80% line coverage
- At least 80% function coverage
- At least 70% branch coverage

GitHub Actions also runs `npm audit --audit-level=high` and builds the production container. See [Testing and QA](docs/testing.md).

## Architecture

The application is deliberately small for QA and pilot usage:

- `public/`: responsive browser UI
- `src/app.js`: HTTP API and validation boundary
- `src/domain/ahp.js`: pure deterministic AHP and sensitivity calculations
- `src/services/openai-research.js`: optional OpenAI Responses API integration
- `src/repository/`: PostgreSQL and in-memory repository implementations
- `k8s/`: k3d-compatible Kubernetes resources
- `test/`: domain and API integration tests

Read [Architecture](docs/architecture.md), [Security](SECURITY.md), and [Contributing](CONTRIBUTING.md) before extending it.

## Procurement limitations

VendorLens supports a decision; it does not replace legal, security, finance, architecture or procurement approval. AI research can be incomplete or wrong. A manager must verify evidence, approve scores, review consistency and document the final rationale.

The current QA release intentionally omits enterprise identity, role-based access control, document upload, immutable audit events and formal report signing. These are listed in the architecture roadmap and are required before production use.

## License

MIT. See [LICENSE](LICENSE).
