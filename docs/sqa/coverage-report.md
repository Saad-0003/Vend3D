# Coverage report

The UI enhancement run used `npm run test:coverage -- --pool=threads --maxWorkers=3`. All 456 tests passed in 63 files. The configured scope covers libraries, stores and server actions. The baseline before UI work was 73.22% lines.

| Metric | Covered | Percentage |
| --- | ---: | ---: |
| Statements | 1883 / 2612 | 72.09% |
| Branches | 1090 / 1709 | 63.77% |
| Functions | 569 / 723 | 78.69% |
| Lines | 1613 / 2192 | 73.58% |

The 70% line target passed. Mocked service tests cannot establish that real account, payment simulation and administrative flows work together. See [integration gaps](mega-ui.md).
