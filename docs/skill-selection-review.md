# Agent skill selection review

Reviewed online on 2026-11-01 against Sentinel's stated goal: protecting robot
vision streams from interception and tampering. The repository currently contains
documentation and skills, with no selected middleware, runtime, camera protocol,
deployment hardware, or implemented defense.

## Decision

Keep `security-threat-model`, `sharp-edges`, and `property-based-testing` as the
minimal core. They cover complementary design and verification tasks without
committing the project to a vendor or middleware. No additional skills were
installed during this review.

This is a recommendation based on inspected instructions, scope, source, and
dependencies. No controlled comparison has measured whether these skills improve
Sentinel task outcomes. Calling any set universally "best" would exceed that
evidence. Robot integration and adversarial vision evaluation remain domain gaps.

## Installed core

| Skill and primary source | Assessment | Decision |
| --- | --- | --- |
| [OpenAI security-threat-model](https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/security-threat-model/SKILL.md) | Explicit attacker capabilities, assets, boundaries, abuse paths, assumptions, and mitigations. Direct fit for deciding where stream authenticity and action authorization must be enforced. It requires an explicit threat-modeling task; installing it does not produce a threat model. | Keep. |
| [Trail of Bits sharp-edges](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/sharp-edges/skills/sharp-edges/SKILL.md) | Targets dangerous defaults, ambiguous timeout values, configuration cliffs, and silent verification failures. Complements implementation review rather than replacing it. | Keep. |
| [Trail of Bits property-based-testing](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/property-based-testing/skills/property-based-testing/SKILL.md) | Addresses generated input domains, invariants, weak assertions, and vacuous tests. Suitable for replay/session state and input-validation properties once implementation exists; does not replace fuzzing or physical fault tests. | Keep. |

## Alternatives and additions

| Candidate and primary source | Relevant findings | Installation condition |
| --- | --- | --- |
| [ROS 2 Engineering Skills](https://github.com/dbwls99706/ros2-engineering-skills/blob/f0de84dfedd67b067ccc6d2851e681529606930c/SKILL.md) | Community-maintained, with targeted references for DDS/SROS2, security enclaves, camera pipelines, QoS, timing, tests, runtime provenance, and stop paths. Distinguishes software evidence from hardware claims. Includes scripts and optional client hooks that require separate inspection before installation. | First domain candidate if ROS 2 is selected. Verify its references against the actual ROS distribution and middleware. |
| [NVIDIA deepstream-dev](https://github.com/NVIDIA/skills/blob/25340619336e89bcc40365c28bfe9e790430468e/skills/deepstream-dev/SKILL.md) | Vendor-authored instructions for pyservicemaker, GStreamer-based DeepStream pipelines, memory handling, and inference integration. Requires its reference documents and specifies SDK/platform versions. It is pipeline engineering guidance, not an interception defense. | Add if DeepStream is selected and its target versions match. |
| [NVIDIA jetson-video-pipeline](https://github.com/NVIDIA/skills/blob/25340619336e89bcc40365c28bfe9e790430468e/skills/jetson-video-pipeline/SKILL.md) | Handles Video Codec SDK/PyNvVideoCodec workflows and artifact evidence. Explicitly excludes capture-only, transport-only, AI-only, and glass-to-glass latency tasks. Execution also depends on sibling setup/recipe/benchmark skills for relevant stages. | Only for a concrete supported codec task; not the default skill for a robot's entire vision pipeline. |
| [Trail of Bits differential-review](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/differential-review/skills/differential-review/SKILL.md) | Security-focused change review with history, callers, tests, and attack scenarios. Its exclusions explicitly include greenfield code. References companion agents and additional skills; a bare skill copy is not the whole plugin. | Add after an implementation baseline exists, for security-sensitive changes. |
| [Trail of Bits Semgrep](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/static-analysis/skills/semgrep/SKILL.md) | Language-aware static scans with scripts, ruleset selection, telemetry controls, and explicit scan-plan approval. Requires actual code and tool availability; not a stream-security specialist. | Evaluate with the implementation language and CI plan. |
| [Trail of Bits harness-writing](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/testing-handbook-skills/skills/harness-writing/SKILL.md) | Specifically covers C/C++ and Rust fuzz entrypoints, structured inputs, determinism, and reproducible crashes. Its "harness" is a fuzzing entrypoint, not a complete robot attack simulator. | Add for native parsers or protocol boundaries with a chosen fuzzer. |
| [Trail of Bits mutation-testing](https://github.com/trailofbits/skills/blob/2be6433b39e009cd2b6fd3be1895f6b1faa5af9a/plugins/mutation-testing/skills/mutation-testing/SKILL.md) | Configures mewt/muton campaigns and distinguishes survivors, equivalent mutations, timeouts, and testing gaps. Useful for checking whether tests detect broken controls, but introduces a tool-specific workflow. | Evaluate after executable security tests exist. |
| [OpenAI security-best-practices](https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/security-best-practices/SKILL.md) | Supports Python, JavaScript/TypeScript, and Go. Much of the routing concerns application frameworks; it is not a C++/Rust or robot-transport security guide. | Consider for a supported-language service or control-plane API. |
| [Roboflow computer-vision-skills](https://github.com/roboflow/computer-vision-skills) | First-party Roboflow data, model, evaluation, inference, and API workflows, including a platform connection. Useful if we adopt that product, but does not directly cover stream trust or command authorization. | Add only if Roboflow becomes part of the project. |
| [Robotics Agent Skills: robotics-security](https://github.com/arpitg1304/robotics-agent-skills/blob/main/skills/robotics-security/SKILL.md) | Covers relevant SROS2, hardening, segmentation, and secrets topics. Also contains deployment-specific system recipes, including firewall flushing and package removal examples. Those recipes need platform review before use. | Optional reference if ROS 2 is chosen; prefer one coherent ROS skill rather than overlapping packs by default. |
| [ros2-skill](https://github.com/adityakamath/ros2-skill) | Focuses on operating ROS 2 robots through rclpy-backed agent commands and live introspection. This is a different capability from implementing a stream defense. | Defer unless agent-operated robot tooling is explicitly needed. |

The OpenAI and Trail of Bits pinned revisions above were unchanged from the
installed core when rechecked. NVIDIA and ROS engineering revisions identify the
source inspected during this review; they are recommendations, not installed
dependencies. Sources linked at `main` may change.

## Evaluation before expanding the set

When a runnable baseline exists, compare the baseline agent and each proposed
skill on the same bounded Sentinel tasks: session/replay handling, stale verdict
rejection, restart recovery, parser edge cases, and security-change review. Keep
the code state, model configuration, prompt, and time budget comparable. Score
observable correctness and regressions, not self-reported skill use or the volume
of generated code. Include known broken controls to check that evaluations can
fail. Use task results to justify adding, replacing, or removing skills.
