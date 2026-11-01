# Project agent skills

These nine skills are installed in `.agents/skills/` for project-local discovery.
They provide development workflows; they are not runtime robot protections.
They will be available to compatible agents on the next turn.

| Skill | Source | Why it fits Sentinel |
| --- | --- | --- |
| `security-threat-model` | [OpenAI](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/security-threat-model) | Identify attacker capabilities, assets, trust boundaries, abuse paths, and mitigations before designing the stream and command paths. |
| `sharp-edges` | [Trail of Bits](https://github.com/trailofbits/skills/tree/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/sharp-edges/skills/sharp-edges) | Review security APIs and configuration for dangerous defaults, empty keys, ambiguous timeout values, bypass options, and silent failures. |
| `property-based-testing` | [Trail of Bits](https://github.com/trailofbits/skills/tree/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/property-based-testing/skills/property-based-testing) | Exercise parsers and state invariants over generated inputs and event sequences, including ordering and replay edge cases. |
| `build-with-exa` | [Exa Labs](https://github.com/exa-labs/agent-skills/tree/aa6d5e6f7315b215c20bf15930367d61f86cc268/skills/build-with-exa) | Canonical Exa API instructions for the requested developer research integration. See [Exa setup](exa.md). |
| `cerebras-api` | [diskd-ai (community)](https://github.com/diskd-ai/cerebras-api/tree/2592e9a0c6a7dd699c9ba4ad3d29814d725871ae) | User-requested Cerebras API, streaming, tool calling, and structured-output guidance. Verify its model IDs and options against current official documentation before use. |

## Implementation additions

The laptop demo setup adds a focused subset from the requested Ponytail and
Matt Pocock libraries. These are repository-local skill files. No plugin hooks,
auto-update mechanism, telemetry collector, or global configuration was installed.

| Skill | Use in Sentinel |
| --- | --- |
| `ponytail` | Keep each increment minimal and complete; reuse platform features and the existing Exa helper. Never cut a security boundary to reduce code. |
| `tdd` | Exercise the agreed public gate, provider, and browser contracts one behavior at a time. Includes its testing and mocking references. |
| `codebase-design` | Keep the command gate and provider interfaces small, explicit, and testable. Includes design references; optional parallel design exploration is not required for this sprint. |
| `diagnosing-bugs` | Reproduce provider, timing, and integration failures before fixing them. Includes a human-assisted loop template, which was inspected but not executed. |

Source revisions: Ponytail `96608e078b2d5ea607c5c3b8b5a54d1c1fba6846`;
Matt Pocock `4ae2317ddb22b046e26455e4f9c9b3aaaf62212d`. Skill content is
unchanged upstream content with the relevant MIT license copied into each folder.
All new files are included in `skills-provenance.json`.

Start with the bounded plan in [demo-plan.md](demo-plan.md) and launch prompt in
[START.md](START.md). `tdd` asks for agreement on test boundaries: settle these at
kickoff using the plan, then follow them. `diagnosing-bugs` can pause when no
reproduction is possible; it is for diagnosis, not a mandatory phase for every edit.
Ponytail may remain active in a session; the project constraints in AGENTS.md still apply.

Defer `wayfinder`, `triage`, `implement-spec`, and the full interview workflow until
the project needs them. `grill-with-docs` calls sibling skills, so installing its
small entrypoint alone would be incomplete. `prototype` is explicitly throwaway
work and should not be mistaken for the evidence-bearing live demo. These decisions
are task-fit judgments, not measured comparisons of agent performance.

## Applying the skills

For an explicit threat-modeling task, read
[`security-threat-model/SKILL.md`](../.agents/skills/security-threat-model/SKILL.md).
With the current empty scaffold, architectural details remain assumptions until
the platform and design are specified.

For security API and configuration review, read
[`sharp-edges/SKILL.md`](../.agents/skills/sharp-edges/SKILL.md).
The upstream skill mentions a companion agent; this installation includes the
skill and its references, not that separate agent. Its documented review workflow
can be followed in the current agent context.

For Exa integration work, read
[`build-with-exa/SKILL.md`](../.agents/skills/build-with-exa/SKILL.md) and resolve
references relative to that directory. It was explicitly requested after the
security-skill comparison; the three security skills remain the core set.

For Cerebras integration work, read
[`cerebras-api/SKILL.md`](../.agents/skills/cerebras-api/SKILL.md). This is a
community-maintained skill, not an official Cerebras skill. Its upstream model
examples include IDs its own deprecation notice marks for retirement. Check
[official Cerebras documentation](https://inference-docs.cerebras.ai/) and the
account's supported-model list before using those examples. No Cerebras SDK,
credential, or runtime integration is configured by installing this skill.

For property testing, read
[`property-based-testing/SKILL.md`](../.agents/skills/property-based-testing/SKILL.md).
Useful candidate invariants include: rejected frames never refresh the last
trusted observation; a stale verdict never authorizes a command; and recovery
cannot bypass the defined latch policy. Select the testing library once the
runtime is chosen. Generated input tests complement crash injection, timing
measurements, real-camera tests, and physical validation.

## Selection and deferred additions

An [online comparison dated 2026-11-01](skill-selection-review.md) rechecked the
installed set against robotics, vision, code review, static analysis, and fuzzing
alternatives. The recommendation remains to keep these three as the minimal core,
then add a domain skill when the platform is selected. This is a fit assessment,
not a measured ranking of agent performance on Sentinel tasks.

The selection prioritizes source maintainers and relevance over install counts.
The skills were inspected before installation using the skill-installer helper.
No upstream scripts were executed, and no global skill installation was changed.

Defer ROS 2, OpenCV/GStreamer, Jetson, and language-specific skills until those
technologies are selected. Add static analysis or fuzzing workflows when there
are concrete parsers, native dependencies, and CI targets to analyze. Generic web
security skills are lower priority until a web service becomes part of the design.
None of these installed skills supplies robotics-specific safety assurance.

## Provenance and maintenance

Installed on 2026-11-01 from these exact upstream revisions:

- `openai/skills`: `49f948faa9258a0c61caceaf225e179651397431`.
- `trailofbits/skills`: `2be6433b39e009cd2b6fd3be1895f6b1faa5af9a`.
- `exa-labs/agent-skills`: `aa6d5e6f7315b215c20bf15930367d61f86cc268`.
- `diskd-ai/cerebras-api`: `2592e9a0c6a7dd699c9ba4ad3d29814d725871ae`.

[`skills-provenance.json`](skills-provenance.json) records source paths and SHA-256
checksums for every vendored file. Upstream content is unchanged; the Trail of
Bits repository license was copied into each of its two skill directories.
The Exa repository's MIT license was copied into its skill directory. The requested
`npx skills add exa-labs/agent-skills --skill "build-with-exa"` command also completed;
its source record is retained in the root `skills-lock.json`.
The Cerebras community skill was installed with
`npx skills add diskd-ai/cerebras-api --skill "cerebras-api"`; its source record is
also retained there. Its inspected upstream repository does not declare a license,
so the provenance record leaves its license unspecified.
OpenAI's skill includes its Apache-2.0 license; Trail of Bits provides
CC-BY-SA-4.0. Those notices apply to the respective vendored materials.

For an update, inspect the new upstream revision and relevant references in a
temporary directory, review the diff, retain attribution and license files, and
update the pinned revision and checksums together. Do not silently follow `main`
or overwrite local changes. Keep this small set checked into the repository so
each checkout uses the same instructions.
