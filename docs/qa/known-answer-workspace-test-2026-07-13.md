# Known-answer workspace test

**Date:** 13 July 2026  
**Environment:** Local k3d at `http://localhost:8080`  
**Evaluation:** QA · Engineering laptop selection  
**Question:** Which laptop should a software engineering manager choose: MacBook Air, Dell XPS, or Lenovo ThinkPad?  
**Result:** Pass

## Known inputs

| Criterion      | Weight | MacBook Air | Dell XPS | Lenovo ThinkPad |
| -------------- | -----: | ----------: | -------: | --------------: |
| Performance    |    30% |          95 |       90 |              85 |
| Portability    |    20% |          90 |       80 |              75 |
| Battery life   |    20% |          95 |       75 |              80 |
| Total cost     |    20% |          65 |       70 |              80 |
| Serviceability |    10% |          60 |       75 |              90 |

All alternatives passed the required budget and 30-day availability gates.

## Expected and actual ranking

| Rank | Alternative     | Expected | Actual | Result |
| ---: | --------------- | -------: | -----: | ------ |
|    1 | MacBook Air     |     84.5 |   84.5 | Pass   |
|    2 | Lenovo ThinkPad |     81.5 |   81.5 | Pass   |
|    3 | Dell XPS        |     79.5 |   79.5 | Pass   |

The reciprocal matrix produced a 0.00% consistency ratio. Five sensitivity scenarios rendered.

## Workspace results

| Workspace            | Evidence                                                                | Result |
| -------------------- | ----------------------------------------------------------------------- | ------ |
| Overview             | Three alternatives, five criteria and ten required judgments            | Pass   |
| AI decision setup    | Stage 1 loaded with three approved model profiles; no paid request made | Pass   |
| Criteria and weights | Five editable criteria totaling 100%                                    | Pass   |
| Alternatives         | Three alternatives, six checked gates and three Eligible statuses       | Pass   |
| Pairwise judgments   | Ten populated reciprocal comparisons                                    | Pass   |
| Alternative scoring  | Three cards and fifteen matching range/numeric score pairs              | Pass   |
| Results              | Expected ranking, quality gate and five sensitivity scenarios           | Pass   |
| AI research          | Three alternatives, three model profiles and enabled research action    | Pass   |

## Additional checks

- Automated suite: 20 of 20 tests passed.
- Coverage: 96.37% lines, 93.10% functions and 74.15% branches.
- Health and readiness smoke tests passed.
- Mobile width 390px produced no horizontal overflow.
- Browser console reported no errors or warnings.
- The paid OpenAI research action was not executed.

## Conclusion

All workspaces operated correctly for the known-answer evaluation. The evaluation remains available in the application for manager review.
