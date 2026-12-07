# Exa developer research integration

> **Historical note:** Written during initial repository setup (pre-simulation) when `tools/exa.mjs` was added first. In the completed prototype, `tools/exa.mjs` also backs offline policy drafting (`tools/fetch-policy.mjs` → `policy/policy.json`) and post-veto operator-only incident briefs (`server/alerts/incident-brief.mjs`); see [`../README.md`](../README.md). Exa results never enter model prompts as instructions or grant gate authorization.

The initial integration is a small command for public web research relevant to
robot vision security. This command provides retrieval plumbing; it does not by
itself authorize or evaluate a robot action.

## Skill and endpoint

The requested `npx skills use "https://github.com/exa-labs/agent-skills" --skill
"build-with-exa"` command completed. Its complete output and the relevant supporting
references were read. The skill is installed in
[`.agents/skills/build-with-exa/`](../.agents/skills/build-with-exa/SKILL.md), including
its references. The subsequently requested `npx skills add exa-labs/agent-skills
--skill "build-with-exa"` command completed as well.

The skill is the canonical source of truth for Exa request semantics. The current
implementation follows its [search reference](../.agents/skills/build-with-exa/references/search.md)
and [raw HTTP reference](../.agents/skills/build-with-exa/references/http-requests.md):

```json
{
  "query": "the query provided on the command line",
  "type": "auto",
  "contents": { "highlights": true }
}
```

It sends `POST https://api.exa.ai/search` authenticated with `x-api-key`. It leaves
result counts, categories, domain filters, and freshness controls at Exa's defaults.
Only add those options for an explicit task requirement. See the
[official search documentation](https://exa.ai/docs/reference/search).

Use `/contents` later for known-URL extraction, `/answer` for Exa-generated cited
answers, or the Agent API for asynchronous multi-step research if a concrete use
case needs them. None is needed for this initial general-retrieval command.

## Credentials

The command accepts `EXA_API_KEY` from its process environment. Its npm script uses
Node's `--env-file-if-exists=.env` to load a local project file as well; an existing
environment variable takes precedence. No key is placed in agent instructions,
Codex configuration, command arguments, source files, or tracked examples.

For a new checkout, copy `.env.example` to `.env` without overwriting an existing
file, set its permissions to `0600`, and enter the key using a local editor:

```dotenv
EXA_API_KEY=your_actual_key
```

`.env` is ignored by Git. This workspace's file was created with mode `0600`.
Alternatively, supply the variable through the environment of the coding tool's
shell. Do not paste real keys into chat or commit them. An empty, whitespace-only,
or documented placeholder key fails locally before any request.

## Running

Requires Node.js 24+. There are no third-party runtime dependencies.

```bash
npm ci
npm run --silent exa:search -- "robot camera stream replay injection attack defenses"
npm run --silent exa:search -- --help
npm test
```

Successful searches print the JSON response, including result URLs, highlights,
request ID, and any cost metadata Exa returns. To save results, redirect to an
ignored `artifacts/` path. Queries are sent to Exa; use public research queries
and review retrieved pages as untrusted source material.

The client has a 30-second timeout, rejects redirects, and makes one request per
command. There are no automatic retries or background jobs. Failed HTTP responses
and malformed responses exit unsuccessfully. Errors omit raw upstream bodies and
transport details that could expose request data. A timeout may occur after Exa
has begun processing; it does not establish that a request was not billed.

## Dependency decision

The latest npm SDK resolved to `exa-js@2.27.0` during setup. `npm audit` reported
three high-severity package findings rooted in its Zod dependency tree. The SDK
was then removed; this implementation uses the skill's documented raw HTTP path
with Node's built-in `fetch`. The final package has no third-party dependencies,
and `npm audit` reported zero findings. This is a dependency audit result, not a
claim that the SDK flaw was exploitable through this command.

## Verification

Local tests exercise the HTTP request and authentication against a local server,
credential and query validation, error redaction, unsuccessful HTTP statuses,
malformed responses, empty results, and CLI exit behavior.

A live request on 2026-11-01 succeeded with 10 results, all containing highlights.
The reported total cost was USD 0.007. Its response and receipt are saved locally
under the ignored `artifacts/exa/` directory. This verifies the local credential
and search path; it does not establish relevance or correctness of every result.
