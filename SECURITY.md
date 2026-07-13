# Security policy

## Supported version

This repository is a QA/pilot release. Only the latest commit on `main` is supported.

## Reporting vulnerabilities

Do not open a public issue for a suspected vulnerability. Contact the repository owner privately with reproduction steps, affected commit and impact.

## Security boundaries

- `OPENAI_API_KEY` remains server-side and is injected through environment or Kubernetes Secret.
- Browser clients can choose only configured model profiles.
- Mandatory decision constraints are deterministic and cannot be overridden by AI output.
- Helmet supplies baseline response headers and a restrictive content security policy.
- Request bodies are size-limited and public creation inputs are schema-validated.
- The production image runs as a non-root user; Kubernetes drops Linux capabilities.

## Not production-ready

This QA version has no authentication or authorization. Anyone who can reach the service can read and edit evaluations. Do not expose it to an untrusted network or use it with confidential decision information. Production deployment requires OIDC/RBAC, TLS, network policy, external secret management, immutable audit history, backup controls and a completed threat model.
