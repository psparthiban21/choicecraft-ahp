# ChoiceCraft AHP Decision Studio

ChoiceCraft is a generic, auditable Analytic Hierarchy Process (AHP) tool for comparing cars, homes, vendors, software, candidates, locations, projects, or any other decision with multiple alternatives. AI and web research can propose a starting structure, but a manager must approve every input. Ranking, consistency, and sensitivity calculations are deterministic.

This portable release uses **k3d only**. Docker Compose is not part of the supported installation path.

## What the tool does

- Asks clarifying questions before the evaluation starts.
- Suggests editable alternatives, criteria, subcriteria, mandatory constraints, weight ranges, scoring guidance, assumptions, confidence, and evidence links.
- Marks all AI suggestions as pending until a manager accepts, edits, or rejects them.
- Supports direct percentage weights and AHP pairwise comparisons.
- Blocks calculation until at least two qualified alternatives exist.
- Produces a ranked result, AHP consistency ratio, and sensitivity scenarios.
- Keeps OpenAI optional; a labelled curated fallback works without an API key.
- Stores evaluations in a persistent PostgreSQL volume inside local k3d.

## Requirements

A laptop needs:

- macOS, Linux, or Windows 11 with PowerShell 7+.
- Docker Desktop or Docker Engine running.
- k3d, kubectl, Git, and curl.
- At least 2 GB memory available to Docker and approximately 5 GB free disk for tools, images, and data.
- Internet access for first-time image/tool downloads and optional AI/web research.
- An OpenAI API key only when live AI research is required.

Node.js is **not** required to run the portable k3d release. It is required only for source-level development and automated tests. Detailed prerequisite commands are in [Installation](docs/installation.md).

## One-command installation

Clone the repository and enter it:

```bash
git clone https://github.com/psparthiban21/choicecraft-ahp.git
cd choicecraft-ahp
```

On macOS or Linux:

```bash
sh scripts/install.sh
```

On Windows PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install.ps1
```

The installer creates `.env` from `.env.example`, verifies requirements, builds the local image, creates a memory-conscious single-server k3d cluster, deploys PostgreSQL and ChoiceCraft, and runs installation checks. Open [http://localhost:8080](http://localhost:8080).

To enable OpenAI, edit `.env` before rerunning the installer:

```dotenv
OPENAI_API_KEY=your-api-key
```

Never commit `.env`. The key remains server-side in a Kubernetes Secret and is not sent to the browser.

## How to perform a decision

### 1. Create the evaluation

Select **New evaluation** and write a specific question. A useful form is: “Which alternative should we select for this purpose, within these constraints, by this date?” Add the decision objective and select an available template only if it is relevant.

Example: “Should our family buy a Maruti, Hyundai, or Honda for city use within a ₹15 lakh budget?”

### 2. Run AI decision setup

Open **AI decision setup**, choose the administrator-approved Quality, Balanced, or Economy model profile, and request clarification questions. Answer important facts such as budget, location, timeframe, users, mandatory features, risk tolerance, and evidence date.

Request suggestions. Review the proposed:

- alternatives;
- criteria and subcriteria;
- mandatory qualification gates;
- weight ranges and scoring guidance;
- assumptions, confidence, explanations, and source links.

Every suggestion begins as **Pending manager approval**. Accept, reject, or edit each item, then explicitly apply only the approved setup. AI does not calculate the winning alternative.

### 3. Review criteria and weights

Open **Criteria & weights**. Remove duplicate or irrelevant criteria, make descriptions measurable, and ensure the weights reflect the decision objective. Direct weights must total 100%. If using pairwise weighting, complete all comparisons and review the consistency ratio.

### 4. Review alternatives and mandatory gates

Open **Alternatives**. Confirm names and descriptions, then mark each mandatory constraint with evidence. Examples include budget ceiling, required availability, compliance, location, or delivery date. An alternative failing a mandatory gate is excluded from ranking. At least two alternatives must qualify.

### 5. Complete pairwise judgments

Open **Pairwise judgments** and compare criteria using the AHP importance scale. Judge one pair at a time based on the decision objective. A consistency ratio below 10% is a common review target; a higher value should trigger reconsideration rather than automatic acceptance.

### 6. Score alternatives

Open **Alternative scoring**. Score every qualified alternative from 0–100 against each criterion using the documented scoring guidance and reviewed evidence. Use the same scale for all alternatives. AI research may collect evidence, but the manager owns the score.

### 7. Calculate and challenge the result

Open **Results** and calculate. Review:

- ranked alternatives and weighted totals;
- excluded alternatives and failed gates;
- pairwise consistency;
- sensitivity scenarios showing whether reasonable weight changes alter the winner.

If the result is unstable, improve evidence, reconsider weights, or document why the uncertainty is acceptable. Record the final human decision and rationale outside the tool when governance requires formal approval.

## Daily operations

| Task                          | macOS/Linux                              | Windows PowerShell                                   |
| ----------------------------- | ---------------------------------------- | ---------------------------------------------------- |
| Verify                        | `sh scripts/verify-install.sh`           | `.\scripts\verify-install.ps1`                       |
| Backup                        | `sh scripts/backup.sh`                   | `.\scripts\backup.ps1`                               |
| Restore                       | `sh scripts/restore.sh backups/file.sql` | `.\scripts\restore.ps1 -BackupFile backups\file.sql` |
| Upgrade safely                | `sh scripts/upgrade.sh`                  | `.\scripts\upgrade.ps1`                              |
| Stop and delete local cluster | `sh scripts/k3d-down.sh`                 | `.\scripts\k3d-down.ps1`                             |

Deleting the cluster also deletes its local persistent volume. Back up first. See [Backup and upgrade](docs/backup-and-upgrade.md).

## Memory optimization

The installer creates one k3s server and no separate agent, disables the optional metrics server, and deploys one application pod plus one PostgreSQL pod. Container limits are:

| Workload                       | Request |   Limit |
| ------------------------------ | ------: | ------: |
| ChoiceCraft                    |  48 MiB | 192 MiB |
| PostgreSQL                     |  64 MiB | 256 MiB |
| Combined application workloads | 112 MiB | 448 MiB |

PostgreSQL is tuned for local use (`shared_buffers=32MB`, `max_connections=30`). k3s, the k3d load balancer, Docker, image builds, and the host OS consume additional memory, so the combined 448 MiB limit is not the whole-machine requirement.

## Configuration

Copy `.env.example` to `.env`. Supported values are:

| Variable                | Default          | Purpose                                                         |
| ----------------------- | ---------------- | --------------------------------------------------------------- |
| `K3D_CLUSTER_NAME`      | `choicecraft`    | Local cluster name                                              |
| `K3D_HTTP_PORT`         | `8080`           | Browser port                                                    |
| `POSTGRES_USER`         | `ahp`            | Local database user                                             |
| `POSTGRES_PASSWORD`     | change-me value  | Local database password; use letters, numbers, `.`, `_`, or `-` |
| `OPENAI_API_KEY`        | empty            | Enables live AI suggestions and web research                    |
| `OPENAI_MODEL_QUALITY`  | packaged default | Quality profile model                                           |
| `OPENAI_MODEL_BALANCED` | packaged default | Balanced profile model                                          |
| `OPENAI_MODEL_ECONOMY`  | packaged default | Economy profile model                                           |

Environment variables passed by the operator override `.env`. Rerun the installer after changes. Existing OpenAI credentials are preserved when redeploying with an empty key.

## Quality gates and reports

Developers with Node.js 22+ can run:

```bash
npm ci
npm run quality
npm audit --audit-level=high
npm run docker:build
sh scripts/verify-install.sh
```

The gate includes linting, formatting, unit/API tests, mocked AI schemas and fallbacks, coverage thresholds, image build, Kubernetes rollout, persistent-volume checks, and endpoint smoke tests. Reports are in [docs/qa](docs/qa), including the [portable installation QA report](docs/qa/portable-installation-qa-report-2026-07-13.md).

## Security and scope

This is a local QA release with no login, role-based access, encryption-at-rest management, or multi-user authorization. Do not expose port 8080 to an untrusted network or enter confidential information. See [Security](SECURITY.md), [Architecture](docs/architecture.md), [Testing](docs/testing.md), and [Contributing](CONTRIBUTING.md).

ChoiceCraft supports structured thinking; it does not make the decision. Managers remain responsible for evidence, assumptions, judgments, scores, consistency, sensitivity, and final approval.

## License

MIT. See [LICENSE](LICENSE).
