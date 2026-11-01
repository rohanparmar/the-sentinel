# Start the Sentinel build

Open this repository in Codex. Choose GPT-6.1 Sol with high reasoning for the lead. Project skills and custom agent profiles are local to this repository. Their installation is not a running application.

Use this prompt:

> Build the laptop-only Sentinel demo in docs/demo-plan.md. Follow AGENTS.md and preserve the existing Exa tooling, skill provenance, and local changes. We have eight hours and no stated API spending cap. First confirm the runtime stack and the public test boundaries, freeze the contracts, and obtain one real successful request from OpenAI, Cerebras, and Exa. Then explicitly delegate disjoint tasks to sentinel_core, sentinel_providers, and sentinel_experience. Keep integration and dependency changes in the lead chat. Use sentinel_reviewer after a slot becomes free. Use Ponytail for minimal complete implementation, TDD for the agreed boundaries, and the installed security skills where relevant. Never put simulator answer labels into model prompts. Show clean success, a real primary-view attack, a blocked unsafe proposal, provider outage, and fresh-run recovery. Record every trial and distinguish primary refusal from Sentinel intervention. Freeze features by hour six and preserve the final hour for rehearsal. Report actual behavior, tests, provider receipts, remaining failures, and the local launch command.

Put provider keys in the ignored local `.env` or a supported secret store. `.env.example` names the expected variables. Do not paste credentials into chat or expose them to the browser. The existing `npm test` command checks Exa tooling. Application launch and evaluation commands will be added when the implementation exists.
