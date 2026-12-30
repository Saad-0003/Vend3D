# Coverage report

## Phase 34

All 553 Vitest tests passed in 86 files. The scope remains libraries, stores and server actions. Component and browser behavior is evaluated separately in the [workspace verification report](workspaces.md#phase-34).

| Metric | Phase 17 | Phase 34 covered | Phase 34 | Target |
| --- | ---: | ---: | ---: | ---: |
| Statements | 82.44% | 2684 / 2950 | 90.98% | 85% |
| Branches | 71.42% | 1705 / 2043 | 83.45% | 80% |
| Functions | 85.43% | 725 / 780 | 92.94% | 90% |
| Lines | 85.07% | 2298 / 2465 | 93.22% | 90% |

## Earlier baselines

Phase 17 passed 518 Vitest tests in 75 files. The configured scope includes libraries, stores and server actions. Phase 6 measured 456 tests in 63 files. The original pre-enhancement line baseline was 73.22%.

| Metric | Phase 6 | Phase 17 covered | Phase 17 | Target |
| --- | ---: | ---: | ---: | ---: |
| Statements | 72.09% | 2334 / 2831 | 82.44% | 80% |
| Branches | 63.77% | 1367 / 1914 | 71.42% | 70% |
| Functions | 78.69% | 645 / 755 | 85.43% | 85% |
| Lines | 73.58% | 2030 / 2386 | 85.07% | 80% |

Run `npm run test:coverage -- --pool=threads --maxWorkers=3 --coverage.reporter=text-summary --coverage.reporter=lcov --coverage.reporter=html`. No exclusions were added. These follow-up goals exceed the original 70% line requirement.

Browser rendering is measured separately. The 98 public Playwright checks cover two engines. The server action tests use mock data and cannot verify deployed database policies, email delivery, storage or real account isolation. See [verification and release checks](excellence.md).
