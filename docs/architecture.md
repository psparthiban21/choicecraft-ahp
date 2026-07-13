# Architecture

## Decision boundary

VendorLens separates probabilistic assistance from deterministic decision logic:

```text
Manager input + approved evidence
             |
             v
Mandatory gates --> deterministic AHP weights --> deterministic weighted scores
             ^                                      |
             |                                      v
OpenAI research --> pending human review       ranking + sensitivity
```

OpenAI is used only to discover and summarize vendor evidence. Research output is stored with the selected model, source links, time and review state. It does not write scores, gate outcomes, pairwise comparisons or results.

## Runtime components

| Component          | Responsibility                                             |
| ------------------ | ---------------------------------------------------------- |
| Browser UI         | Evaluation workflow, human judgments and results           |
| Express API        | Validation, orchestration and safe configuration exposure  |
| AHP domain module  | Pairwise matrix, geometric-mean priorities, CR and ranking |
| Research service   | OpenAI Responses API with optional web search              |
| PostgreSQL         | Evaluation documents and research artifacts                |
| Kubernetes ingress | Local k3d entry point                                      |

The persistence model stores each evaluation as a JSONB document. This is suitable for a single-team pilot because an evaluation can be versioned and exported as one aggregate. A production release should move high-volume evidence and immutable audit events into normalized tables.

## AHP implementation

For an `n × n` positive reciprocal comparison matrix, VendorLens calculates row geometric means and normalizes them to obtain the priority vector. It estimates `lambda max`, the Consistency Index, and the Consistency Ratio using Saaty’s Random Index table.

Mandatory gates are applied before the weighted score. A failed vendor is never allowed to compensate through another criterion.

## OpenAI boundary

The API key is read only on the server. Browser requests select a friendly profile ID; the server maps it to an administrator-controlled model ID. Research uses the Responses API and, when enabled, the built-in `web_search` tool. Source annotations are retained when the API returns them.

## Production roadmap

Before production procurement use, add:

1. OIDC authentication and organization-level RBAC.
2. Immutable append-only audit events and signed exports.
3. Malware-scanned document ingestion and private file search.
4. Criterion-specific scoring rubrics and evidence approval workflow.
5. Multi-reviewer judgment aggregation and conflict resolution.
6. Encrypted backups, recovery tests and retention controls.
7. Network policies, TLS, external secrets and managed PostgreSQL.
8. Accessibility audit and browser automation tests.
9. Formal threat modeling and penetration testing.
