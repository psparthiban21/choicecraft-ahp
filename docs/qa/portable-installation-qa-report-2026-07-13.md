# Portable installation QA report — 2026-07-13

## Scope

Portable, k3d-only local installation; `.env` configuration; memory-conscious Kubernetes resources; macOS/Linux and Windows scripts; verification; persistence; backup/restore; and safe upgrade.

## Environment

- Host: macOS local workstation
- Docker Server: 29.5.2
- k3d: 5.9.0
- k3s: 1.35.5-k3s1
- kubectl client: 1.34.1
- Node.js test runtime: project-supported Node 24 image/local runtime
- Test cluster: `choicecraft-portable-qa` on port 18080, deleted after QA
- Existing `vendorlens` cluster and decision data: preserved

The clean-laptop path was simulated with a new isolated cluster, new namespace, new PostgreSQL volume, new locally built image, and no OpenAI key. Windows runtime execution was not available on this macOS host; every PowerShell script passed the PowerShell 7.5 parser in a read-only container and a matching CI parse gate was added.

## Results

| Gate                          | Result                        | Evidence                                                                        |
| ----------------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| POSIX syntax and shellcheck   | Pass                          | All `scripts/*.sh` and `scripts/lib/*.sh` clean                                 |
| PowerShell static quality     | Pass with platform limitation | All scripts passed PowerShell 7.5 parsing; CI parser gate added                 |
| Automated application quality | Pass                          | 20/20 tests                                                                     |
| Coverage                      | Pass                          | 96.37% lines, 93.10% functions, 74.15% branches                                 |
| Formatting and ESLint         | Pass                          | No findings                                                                     |
| Dependency audit              | Pass                          | Zero vulnerabilities reported by `npm audit --audit-level=high`                 |
| Production image              | Pass                          | Node 24 Alpine multi-stage image built and imported                             |
| Clean cluster topology        | Pass                          | 1/1 server, 0/0 agents, load balancer enabled                                   |
| Kubernetes rollout            | Pass                          | PostgreSQL and ChoiceCraft available                                            |
| Persistence                   | Pass                          | PVC bound; QA evaluation survived PostgreSQL restart                            |
| Endpoint verification         | Pass                          | `/healthz`, `/readyz`, `/api/evaluations`                                       |
| Backup                        | Pass                          | Non-empty timestamped `pg_dump` SQL created                                     |
| Restore                       | Pass                          | SQL applied with `ON_ERROR_STOP`; application restarted and data verified       |
| Safe upgrade                  | Pass                          | Pre-upgrade backup, rebuild/import, reapply, rollout, verifier                  |
| Resource policy               | Pass                          | Requests/limits present; combined workload limit 448 MiB                        |
| Original installation         | Pass                          | Original app still answered at `http://localhost:8080/healthz` after QA cleanup |

## Defect found and resolved

The first clean-volume run failed because dropping all Linux capabilities from the official PostgreSQL container prevented its entrypoint from setting required volume ownership. The capability drop was removed from PostgreSQL while `allowPrivilegeEscalation: false` and resource limits remain. A second fresh-cluster run passed.

During deliberate PostgreSQL restart and application rollout, the ingress briefly returned 502/503/504 while endpoints recycled. The verification script's bounded retry policy recovered and completed successfully. The application pod restarts when an idle PostgreSQL connection is terminated, then reconnects; this is acceptable for local QA but should be replaced with graceful pool error handling before production multi-user use.

## Memory evidence

| Workload    | CPU request | Memory request | CPU limit | Memory limit |
| ----------- | ----------: | -------------: | --------: | -----------: |
| ChoiceCraft |         25m |         48 MiB |      300m |      192 MiB |
| PostgreSQL  |         25m |         64 MiB |      300m |      256 MiB |

Metrics Server is intentionally disabled. Consequently, live `kubectl top` measurements are unavailable by design; declared limits and successful constrained rollout are the release evidence.

## Release decision

**Conditional pass for portable QA use on macOS/Linux.** The k3d install, persistence, backup/restore, upgrade, application tests, and original-cluster preservation gates pass. Before declaring native Windows installation generally available, execute `scripts/install.ps1`, `verify-install.ps1`, backup/restore, and upgrade on a clean Windows 11 laptop with PowerShell 7 and record the evidence.

GitHub publication is a separate distribution gate and remains blocked until the repository owner authenticates GitHub CLI or provides an authenticated publishing session.
