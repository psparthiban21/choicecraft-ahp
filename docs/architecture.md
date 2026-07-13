# Architecture

## Decision boundary

ChoiceCraft keeps probabilistic assistance separate from deterministic decision logic:

```text
Decision objective --> AI clarification --> web-researched setup draft
                                                |
                                                v
                               manager accept/reject/edit approval
                                                |
                                                v
Approved alternatives + criteria + constraints + weight ranges
                                                |
                                                v
Reviewed evidence --> qualification gates --> deterministic AHP
                                                |
                                                v
                                      ranking + sensitivity
```

OpenAI asks clarification questions and uses web search to propose a structured setup. The draft includes alternatives, criteria grouped as subcriteria, mandatory constraints, weight ranges, scoring guidance, assumptions, confidence and source links. It is stored as `pending-manager-approval` and does not change active AHP inputs. Only the explicit approval endpoint converts accepted items into a neutral starting structure.

Approved weights create reciprocal comparisons; approved alternatives start with neutral scores; approved mandatory gates start unconfirmed. OpenAI cannot write final scores, pairwise judgments, rankings or results. If OpenAI fails or is not configured, the service returns a labelled curated fallback rather than pretending web research succeeded.

## Suggested weights and AHP

Each curated or approved setup supplies human-readable criteria and suggested percentage weights. When direct weights are applied, ChoiceCraft creates the reciprocal comparison value `wᵢ / wⱼ` for each criterion pair. This produces a mathematically consistent AHP matrix. The user may then refine individual pairwise judgments through the Saaty-style comparison screen.

The AHP engine calculates geometric-mean priorities, `lambda max`, the Consistency Index and the Consistency Ratio using the Random Index table. Mandatory constraints are evaluated before weighted scores, so an ineligible alternative cannot compensate through another criterion. Calculation requires at least two alternatives and at least two alternatives that pass all mandatory constraints.

## Runtime components

| Component          | Responsibility                                                 |
| ------------------ | -------------------------------------------------------------- |
| Browser UI         | AI setup review, templates, judgments, scoring and results     |
| Express API        | Validation, approval orchestration and safe model-profile list |
| Template library   | Curated fallback starters and objective keyword recommendation |
| AHP domain module  | Matrix, priorities, consistency, ranking and sensitivity       |
| Research service   | Structured Responses API, web search, citations and fallback   |
| PostgreSQL         | Decisions, pending setup drafts and research artifacts         |
| Kubernetes ingress | Local k3d entry point                                          |

## Production roadmap

Before production use, add OIDC/RBAC, immutable audit events, signed exports, evidence approval, multi-reviewer aggregation, encrypted backups, TLS, external secrets, network policies, accessibility testing and formal threat modeling.
