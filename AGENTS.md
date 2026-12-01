# CodeReview repository working agreement

Read team/00_队长从这里开始/00_先看我.md, your role's complete task and AI_INPUT_FILES.json before implementation.
Use product V3.1, CR-API-1.0 and schema4. The supplemental execution contract resolves shorthand in the older architecture text.
Work in the existing repository. A (or the leader’s preparation Codex) builds the shared G0 once. All four members, including D, start G1 from parallel-ready-v1; D implementation is not a prerequisite for other roles to start. Do not create a second Vue app.
Honor FILE_OWNERSHIP.json and component overrides. Propose changes outside your area instead of silently editing another member's implementation.
Workspace/persistence owns all stored data. Domain command handlers mutate only an injected draft, never localStorage or Pinia.
Implement all assigned P0 normal/error/empty states in the current phase, tests and handoff records. Don't stop after a UI mock or claim dependencies are connected when fake.
Do not generate videos, course reports, or the final README during this task.
Do not fake test results, AI responses, code correctness or member contributions. Browser-less tests are not browser QA.
