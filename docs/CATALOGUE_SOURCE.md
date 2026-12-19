# Git-native catalogue source

**Scope.** Contributor and operator procedure for the Git-authored catalogue in `catalogue/` (issues #35 and #41–#43, [`ADR-ARCH-116`](decisions/ADR-ARCH-116-git-native-catalogue.md)): layout, fortnightly research/reconciliation, scoring-data authoring, import, compile, release record, corrections, the static release on Pages, the app cutover, and rollback. The schema and payload contracts are owned by ADR-ARCH-116 §4–§7; validation rules and severities are owned by the shared audit ([`CATALOGUE_AUDIT.md`](CATALOGUE_AUDIT.md)). **The live app (v3.6, issue #43) reads the static release; [`SPEC.md`](SPEC.md) describes that runtime.** Apps Script `action=data` and the frozen Sheet are no longer read; they remain only as the cutover rollback route ([Cutover](#cutover)).

**Update this document when** the source layout, review/evidence protocol, scoring-data authoring guidance, commands, correction procedure, release/deployment procedure, budget or migration status changes.

## Layout

| Path | Role |
|---|---|
| `catalogue/source/*.json`, `catalogue/source/matchups/{5v5,3v3,FLEET}.json` | Authoring input (ADR-ARCH-116 §4): one row per line, `"schema": 1`. `units`, `counters` and matchup `defences` must stay sorted by ID/name (code-unit order). The importer also sorts defence teams and compositions by defence then mode. |
| `catalogue/release.json` | Catalogue version and canonical checksum of the compiled seven-key payload (ADR §7). CI fails if it does not match the source. |
| `catalogue/corrections/*.json` | Explicit correction lists. Historical schema 1 records migration corrections C1–C5. Current schema 2 change sets bind exact rows, compiled impact, provenance and an owner decision to one `main` commit/release baseline. |
| `catalogue/IMPORT_REPORT.md` | Generated record of the migration import: provenance, counts, checksums and parity, plus the defects carried verbatim. |

Generated delivery files (`catalogue/current.json`, `catalogue/manifest.json`, `catalogue/releases/*.json`) exist only in the Pages artifact. They are never committed and never read as input.

## Ship crew metadata

`catalogue/source/ship-pilots.json` is authored alongside ship unit definitions; [ADR-ARCH-116 §4–§5](decisions/ADR-ARCH-116-git-native-catalogue.md#4-canonical-authoring-schema-cataloguesource-schema-1) owns its row schema, validation and optional compiled `pilotIds` contract. New ships require an evidenced crew row. Older sources with no crew file remain readable with unknown crew; explicit empty crew means a pilotless hull. The ordinary import, compile, release and restore commands preserve this distinction.

The mapping is extracted from the game's `crew[].unitId` metadata, not ship names. Its source is the community mirror of raw game definitions [`swgoh-utils/gamedata`, commit `82cd9ca01b9ef296ba386155237d25bf0f5aa2d3`](https://github.com/swgoh-utils/gamedata/tree/82cd9ca01b9ef296ba386155237d25bf0f5aa2d3), game version `0.40.6:tAj6zvcnT7GKXm7VxX_QIQ` (observed 27 October 2026). The compressed [`units.json.br`](https://github.com/swgoh-utils/gamedata/blob/82cd9ca01b9ef296ba386155237d25bf0f5aa2d3/units.json.br) has SHA-256 `c26aeb663afae0194e7f9f145a5217c1189de2611b2074da6e89eb4afd318ed9`. For each of the 70 catalogue hulls, join its `externalId` to game `baseId`, require matching crew across all seven rarity definitions, then join each crew `unitId` to a canonical character's `externalId`. Keep every crew member, including multi-crew hulls; preserve empty `crew` arrays. Never infer a missing match. Repeating this extraction against a new pinned game-data version is the maintenance procedure; review the mapping diff and run the ordinary compile/release gates before merging. Game metadata establishes crew identity, not whether a reinforcement participated in a battle.

## Commands

```bash
npm run catalogue:compile                           # compile + shared rule set (parity gate: report only)
npm run catalogue:compile -- --gate release         # exit 1 on any blocking or owner-approval finding
npm run catalogue:compile -- --gate release --base-ref <ref>   # also check counter Notes added/changed versus <ref> (CI on pull requests)
npm run catalogue:compile -- --compare <action-data.json>   # exact canonical parity with a capture
npm run catalogue:release                           # record version/checksum (bumps only if the checksum changed)
npm run catalogue:release -- --check                # verify release.json (CI)
npm run catalogue:corrections -- <list.json>        # check every correction applies and what it resolves
npm run catalogue:corrections -- <list.json> --preview <id>   # complete source + compiled-payload preview
npm run catalogue:corrections -- <list.json> --apply <id> [--apply <id>...]   # APPROVED corrections only; several ids = one atomic group
npm run catalogue:corrections -- <list.json> --record-approval <id> --decision <url> --decided-at <ISO>
npm run catalogue:corrections -- <list.json> --rebaseline   # revalidate unchanged approved content on fresh main
npm run catalogue:import -- <snapshot-dir>          # migration import (see below)
npm run catalogue:ledger                            # releases recorded on main; fails on a reused/decreasing version
npm run catalogue:site -- --out <dir>               # build and verify the complete Pages artifact (CI, deploy)
npm run catalogue:guard -- --site <dir> --url <pages url>        # pre-deploy live check
npm run catalogue:verify-live -- --site <dir> --url <pages url>  # post-deploy live check
npm run catalogue:restore -- --version <N>          # rollback: restore release N's source
```

The compiler, validator and release builder use only Node built-ins and `git`: no `npm ci`, database or credentials. Only `guard` and `verify-live` use the network (HTTPS to Pages). The ledger, site build and restore need full Git history (`git fetch --unshallow` in a shallow clone).

## Migration baseline

Catalogue version 1 is the **unmodified** import of the read-only snapshot `data/snapshots/20261010T070702Z`. The Sheet was confirmed unchanged at 12:44 UTC the same day, and its compiled checksum equals the live `action=data` capture (`IMPORT_REPORT.md`). The import refuses rather than lose data:
- when the Sheet, `Code.gs` emulation and capture disagree;
- when Apps Script would silently skip rows or drop roles;
- when it would synthesise placeholder counters;
- when a mode cannot be represented.

Known defects were carried verbatim into version 1, and the unchanged release validator rejects it. The owner then approved corrections C1–C5 in `catalogue/corrections/2026-10-10-baseline.json`. Each is applied in its own commit with its own release record, versions 2–6. The current source passes the release gate.

Tests enforce that:
- the committed source equals the import plus only `APPROVED` corrections;
- the compiled payload differs from the live capture by exactly the declared paths of those corrections;
- `release.json` advances one version per applied correction.

So no undeclared edit can land during migration.

The Sheet was the migration authority and remains a frozen rollback baseline. Since the v3.6 cutover, `catalogue/source/` on `main` is the authoring authority; the Sheet and Apps Script `action=data` are not review inputs and must not be queried or edited for catalogue maintenance.

## Routine authoring

For agreed additions, amendments and retirements within the current data model, edit Git source directly. The owner's instruction can specify the changes or accept an existing recommendation. No issue, correction file, approval comment or independent review is required by this procedure. Respect repository protections and explicit task limits.

1. Start from current main and check the release record. Reconcile existing identities, exact members, shared references and pending work. Reuse agreed gameplay decisions. Resolve mechanical conflicts yourself. Escalate material ambiguity, scoring-rule changes or unsupported behaviour.
2. Edit only the relevant source rows. Follow the scoring and Notes guidance below. Compare compiled output with the baseline, including shared definitions and other modes. Resolve unexpected changes before proceeding.
3. Run `npm run catalogue:release` once for changed content, then `npm run catalogue:release -- --check`, `npm run catalogue:compile -- --gate release --base-ref origin/main`, `npm run check` and `npm test`. Verify one version increment for changed content. Do not publish a no-op.
4. Open one PR summarising the agreed changes, evidence or rationale, limitations and checks. Review the diff and CI. If main advances, refresh and repeat affected checks. Merge when authorised and required checks pass.
5. When LIVE is authorised, check the release includes only authorised changes, follow the Pages procedure below and verify the deployed commit, version and checksum. Report the result and any unresolved limitations.

The fortnightly report format applies to scheduled research. Routine edits can use the agreed conversation and PR directly.

## Applying an approved counter change set

The following correction and Catalogue Direct procedures are retained for existing runs and historical reproducibility. Their approval requirements apply only to those routes. Do not start them for routine edits.

Schema 1 is retained only so the migration corrections remain reproducible. Proposals on this route use correction schema 2 (`gac-catalogue-change-set:v1`). The contract reuses the correction list and source compiler; it is not another catalogue or publisher.

Each document records the proposal issue/PR and an exact baseline `{commit, catalogueVersion, checksum}`. Each proposal records its stable ID, disposition, rationale, evidence and limitations; affected references; expected 5v5, 3v3 and FLEET/Counters/Round/scoring/strategic-reserve impact; and every expected compiled payload path. Every source change has a file, stable row key, operation, and exact endpoints: Add is `before: "ABSENT"`, Retire is `after: "REMOVE"`, and Amend contains both complete rows. Array order is data and must be present exactly in those rows.

The preview prints the complete before/after rows and every field-level difference in the compiled seven-key payload, plus a generated **content checksum** over the proposal ID, its exact ordered changes and its `expectedPayloadPaths`. The checksum is machine evidence, not a decision: the owner makes one meaningful **content decision** (Approved/Rejected/Deferred on the exact rows and effect, in plain English) and never copies, reads or signs a digest. Content approval is distinct from merge and from `Deploy Pages Live`; it authorises only that exact change in a branch/PR. An approval is valid only when:

- `status` is `APPROVED`;
- `approval.reference` links to the exact owner's GitHub issue body, issue comment or PR review that explicitly records the decision, and `approval.decidedAt` is its UTC time;
- `approval.contentChecksum` equals the checksum the tooling computes for the stored content. It is written by `--record-approval`, not by hand.

Editing any `before`/`after` row or `expectedPayloadPaths` after approval fails validation and needs a new owner decision. The checksum excludes the baseline, so a moved `main` alone does not invalidate it. Approvals recorded before #68 carry a baseline-bound `changeSetChecksum` and still verify; `--rebaseline` migrates them. A topic, report, issue assignment or PR is not implicit approval. Pending, rejected and deferred proposals can be previewed but never applied.

Minimal pending proposal shape (replace every placeholder; rows are complete source rows, not fragments):

```json
{
  "schema": 2,
  "contract": "gac-catalogue-change-set:v1",
  "issue": "https://github.com/nimbrethil81/gac-helper/issues/NN",
  "baseline": {
    "commit": "<40-hex origin/main SHA>",
    "catalogueVersion": 6,
    "checksum": "sha256:<64 hex>"
  },
  "corrections": [{
    "id": "CR-YYYY-MM-DD-NN-P01",
    "status": "PENDING_OWNER_APPROVAL",
    "disposition": "AMEND",
    "title": "Concise proposal title",
    "rationale": "Why the exact change is proposed.",
    "approval": null,
    "provenance": {
      "evidence": [{
        "url": "https://...",
        "publisher": "...",
        "publishedOrObservedAt": "YYYY-MM-DD",
        "accessedAt": "YYYY-MM-DD",
        "supports": "Exact claim supported."
      }],
      "conditions": "Mode, lineups, omicrons, datacron and game version.",
      "confidence": "High | Medium | Low, with reasoning.",
      "limitations": "Unknowns and contrary evidence, or None."
    },
    "affectedReferences": [{
      "file": "matchups/5v5.json",
      "stableKey": { "mode": "5v5", "defence": "Exact Defence Name" },
      "effect": "Exact changed or checked consequence."
    }],
    "runtimeImpact": {
      "5v5": "...", "3v3": "none", "FLEET": "none",
      "counters": "...", "roundAvailability": "none",
      "scoring": "none", "strategicReserve": "none"
    },
    "expectedPayloadPaths": ["payload[\"counters\"][\"5v5\"][\"Exact Defence Name\"][0][\"notes\"]"],
    "changes": [{
      "file": "matchups/5v5.json",
      "operation": "AMEND",
      "stableKey": { "mode": "5v5", "defence": "Exact Defence Name" },
      "before": { "defence": "Exact Defence Name", "counters": [{ "counterId": "EXACT_COUNTER_ID", "tier": "A", "bannerScore": 62, "undersize": 0, "notes": "Old note" }] },
      "after": { "defence": "Exact Defence Name", "counters": [{ "counterId": "EXACT_COUNTER_ID", "tier": "A", "bannerScore": 62, "undersize": 0, "notes": "New note" }] }
    }]
  }]
}
```

After the owner's explicit decision, record it with `npm run catalogue:corrections -- <file> --record-approval <proposal-id> --decision <issue-body-comment-or-review URL> --decided-at <ISO UTC>`. The URL must include the exact GitHub anchor (`#issue-…`, `#issuecomment-…` or `#pullrequestreview-…`) for the text that records the decision. This sets the status, stores the link and date, and generates `contentChecksum`. Never run it for content the owner has not explicitly approved.

### Compare → preview → apply

1. Fetch `main`, confirm `catalogue:release -- --check` and `catalogue:compile -- --gate release`, and record the full `origin/main` SHA plus `catalogue/release.json` in the schema-2 file. Work from that exact commit. Do not use the frozen Sheet, Apps Script `action=data` or an old review as the baseline.
2. Describe one proposal as one coherent set of source changes. Include all dependent rows or list them under `affectedReferences` with `effect: "none — checked"`. Scoring and board-configuration files are refused by this counter workflow; they need their own approved scope and scoring review. A pending draft may start with `expectedPayloadPaths: []`; preview prints the paths to copy into the file. An approved proposal may not leave this list empty.
3. Run `npm run catalogue:corrections -- <file> --preview <proposal-id>`, fill any draft payload paths it reports, then run preview again. The command refuses malformed source, missing/duplicate IDs, overlapping stable keys, stale/ambiguous `before` rows, unexpected Add presence, candidate defence aliases, broken references, a release-gate failure, or any compiled path not declared in `expectedPayloadPaths`. Review the printed source and seven-key payload diff before approval.
4. After the owner approves the exact content and posts the decision, run `--record-approval` as above. Create a dedicated branch at the still-current baseline and run `npm run catalogue:corrections -- <file> --apply <proposal-id>`. Repeat `--apply` to apply several separately approved proposals as one **group**: each must be `APPROVED`, none may overlap another, and the combined source must pass the release gate and change exactly the union of the declared `expectedPayloadPaths`. A group is applied whole or not at all, and unapproved proposals are never pulled in. Apply refuses `main`, detached HEAD, a moved `origin/main`, a moved HEAD, a changed release/source baseline, tracked catalogue edits, and any status other than `APPROVED`. It stages the complete source in a temporary directory and swaps it only after the coherent result passes; it does not update `release.json`, commit, merge or deploy. Repeating an already completed exact apply is a no-op; extra changes make it fail.
5. Run `npm run catalogue:release`. A real content change must create exactly one higher version; a no-op stays on the same version. Then run:

   ```bash
   npm run catalogue:compile -- --gate release
   npm run catalogue:release -- --check
   npm run catalogue:ledger
   npm run catalogue:site -- --out "$(mktemp -d)/site"
   node --test tests/catalogue-source.test.js tests/catalogue-corrections.test.js tests/catalogue-release.test.js
   npm run check
   npm test
   ```

   The schema-2 preview's exact `expectedPayloadPaths` comparison proves that all other matchups, definitions, defence compositions, scores, aliases and lookup order are unchanged. Relevant app regression tests still cover Round, availability and all three modes.
6. Before committing or opening the PR, fetch `origin/main` again. If its SHA is no longer the recorded baseline, switch to fresh `main` and run `npm run catalogue:corrections -- <file> --rebaseline`, then repeat the preview and checks. Rebaseline moves the baseline automatically only when every proposal's `before` rows still match, its approved content and `expectedPayloadPaths` are identical, the combined release gate passes and nothing is already applied. No new owner approval is requested. Otherwise it stops with `OWNER DECISION NEEDED` and the plain-English reason, and the agent asks the owner for a new decision. Also stop and ask in plain words if the implementation materially differs from what was approved, unrelated changes appear, identity or evidence is ambiguous, or more scope is needed. Also stop and ask if provenance is missing or validation cannot be made to pass safely. Never ask the owner to approve a digest. Commit the approved proposal(s) of one validated group, the schema-2 file, source and new `release.json` together; keep per-proposal IDs, decision links and dates in the PR description for audit.
7. Once every check passes, push the branch and open the PR to `main` straight away. The owner's content decision (step 4) already authorises the change, so **do not ask permission to commit, push or open the PR and do not request a second approval**: the PR is the owner's review checkpoint for the implementation. The PR description carries a readable change summary, links to the content decisions and the generated content checksum, affected modes and identities, the preview/check and test results, and any residual risks or known unrelated failures. Opening it does not authorise merging, changing `main` or deploying: the owner reviews and merges, and only the owner's later manual **Deploy Pages Live** run from `main` can publish. Review comments, CI fixes and refinements that stay inside the approved scope update the same branch without further permission; a change to the approved content or scope stops for a new plain-English owner decision.

### ChatGPT → Catalogue Direct (one content decision)

`Catalogue Direct` is a restricted alternative to the manual steps above. It uses the same schema-2 correction engine and existing release gates, and only reads pending proposals already reviewed and merged into `main`. A proposal PR contains data only, stays **PENDING_OWNER_APPROVAL**, and must avoid auto-close keywords in its title/body. Merging a proposal is preparation, not content approval or implementation. The route accepts one proposal per correction file; split groups through the normal reviewed authoring route when necessary. No PR-head code or workflow is executed with write credentials.

1. ChatGPT fetches current `main`, prepares exact rows, evidence and complete expected compiled paths, and opens a **proposal** PR using its authenticated GitHub connector. After ordinary review/merge, the owner posts on the proposal's issue:
   `/catalogue preview catalogue/corrections/YYYY-MM-DD-description.json CR-YYYY-MM-DD-NN-P01`
2. The newly created comment runs trusted default-branch code with read-only repository permissions. The workflow verifies the owner's fixed numeric GitHub identity and current admin permission against GitHub, fetches fresh `main`, safely rebaselines through the existing engine, and previews from the exact commit. Its Actions summary and immutable `catalogue-preview` artifact contain all source endpoints, compiled field differences, full evidence/rationale, baseline and generated identity. Review both the complete proposal and machine output. The run must finish successfully.
3. For approval the owner posts the exact command displayed in that preview, `/catalogue approve RUN_ID`, on the same issue. This is the single content decision: it explicitly approves the complete frozen preview for that run. The owner need not copy or sign a checksum. Rejection/deferral means leave the proposal unapplied and record the plain-English decision on the issue; the automation accepts only the exact approval command. This v1 route requires the owner to post directly on GitHub; ChatGPT consent, bot comments, labels, merge actions and old approval links cannot substitute for authenticated approval.
4. Apply authenticates the new unedited comment again, verifies preview run/actor/repository/workflow/main ancestry and successful first attempt, downloads the immutable artifact, and compares the **entire proposal**, including evidence, with fresh main. Only baseline metadata can change. The engine revalidates exact before rows and compiled paths, and orchestration compares every compiled before/after value with the frozen preview before recording the original comment anchor/time, applying atomically and generating exactly one next release. Local syntax, full tests, baseline, release gate/check, ledger and Pages artifact gates must all pass before publication. A second authentication and fresh-main check immediately precede publishing the dedicated `catalogue-direct/PROPOSAL_ID` branch. Preview/release failure, API permission denial or a moved main stops publication.
5. ChatGPT uses its authenticated GitHub connector to open the distinct **implementation** PR from that branch. The workflow summary supplies the exact preview, decision, checksum and paths for the PR description; attach the successful Actions gate results too. Reuse an existing implementation PR. A `GITHUB_TOKEN` push suppresses normal workflow triggers, so this workflow deliberately does not open a bot PR. Verify normal **CI** actually runs and succeeds for the PR's exact head SHA; missing/failed CI blocks review/merge. Required independent review remains separate from content approval. The workflow cannot merge, close issues or deploy; manual **Deploy Pages Live** remains the release route after separately authorised merge/deployment.

Only exact newly created issue comments from `nimbrethil81` (numeric ID `291301639`, GitHub User, current repository admin) are accepted. Edited comments, replayed/outdated events (over 24 hours), PR comments, rerun attempts, expired artifacts (14 days), invalid commands and ambiguous identities fail closed. An expired preview requires another preview and fresh content decision. New schema/scoring/board/app/workflow changes require normal coding-agent scoping. No secrets or external service are added. The branch push uses an absent-branch lease; duplicate events cannot overwrite an existing branch, bump twice or create duplicate PRs. A repeat delivery stops with the existing branch name for inspection/reuse. If an incomplete run failed before publication, follow the recovery procedure below; do not delete a published branch to replay approval.

**Failure/recovery:** before the branch push no remote catalogue state changes. Inspect the stopped run and correct the underlying input/permission/gate; do not weaken checks. Safe unrelated main drift is handled by the existing rebaseline command without another routine content approval. Changed evidence/rows/identities/effects, an overlapping source change, unverified approval or failed gate requires a new owner decision or coding-agent investigation. If main moves during validation, the run is left unpublished. An operator can use the existing manual authoring procedure with the same authenticated original decision and frozen preview, rebaseline and compare the full compiled before/after effects; identical content/evidence/effects needs no second approval. A new preview and owner decision is required only if those effects or approved content materially change. After publication, fix the same reviewed implementation branch through the ordinary workflow; material content changes require another content decision. Abandoning a branch has no live effect. After merge, use the ordinary forward-version rollback below if necessary.

**Trigger/permission verification:** GitHub issue-comment creation is the supported fallback when connected ChatGPT tools cannot dispatch workflows. The owner posts the two commands directly; no general dispatch or extra token is assumed. Repository Actions policy, collaborator-permission API access, artifact download, branch write rights, actual comment delivery and authenticated PR CI triggering must be demonstrated on the merged trusted workflow. Local fixtures and implementation PR CI do not establish that hosted route works. If any permission cannot be verified, stop with the API/run evidence; use the existing manually authenticated authoring procedure instead.

The historical #172 pending-pilot description in #176 is superseded by current main: its correction is already approved/applied, with the separate owner decision recorded in the correction file, and its issue is closed. Do not reopen, reapply or manufacture another pilot approval. A fresh pending proposal is needed to exercise the hosted workflow after it is merged. Simple exact-row corrections such as #171 and #169 use the same generic command/file contract once their proposals and evidence are ready; #170's unresolved undersize/model decision remains outside this route. No live or device verification is implied by local/PR checks.

### Publish verification and recovery

Before an authorised publish, rerun the release gate, release check, ledger and site build on `main`. The owner then runs **Deploy Pages Live**. Its guard checks the live transition against the uploaded artifact before deployment. Post-deploy verification pins the deployed commit, pointer, manifest, version, checksum and every retained release byte. Smoke-check the app's Counters and Round behaviour for 5v5, 3v3 and FLEET plus offline availability. Apps Script `action=data` parity is not a publication test.

- **Before merge or after failed PR checks:** no live state changed. Fix the branch or abandon it; never amend `main` or deploy the failed branch.
- **Failed deploy verification:** this is not an automatic undo. Inspect/re-run `catalogue:verify-live`; if the artifact is correct but Pages was stale, redeploy the same reviewed `main`. Do not claim success from the upload step alone.
- **Bad live release:** choose only a previous-good version shown by `npm run catalogue:ledger`. On a fresh branch from current `main`, run `npm run catalogue:restore -- --version <N>`, then `npm run catalogue:release` to record the restored checksum under a new higher version. Run all checks, open a PR, obtain owner review/merge, manually deploy, and verify live. Restore refuses migration-only v1–v5 or any other version absent from `main`'s first-parent ledger, and refuses a historical source that fails today's gate.

Catalogue release, restore and deployment never rewrite browser-local roster, round, used-team, banner or defence-snapshot state.

## Fortnightly counter review

This is the manual, read-only research and reconciliation procedure for 5v5, 3v3 and FLEET (issue #35). It produces a review report and individually reviewable proposals; it does **not** edit catalogue source, approve a proposal, open an authoring PR, merge, or deploy. The application workflow for an explicitly approved proposal is separate work in #36.

### Authority and baseline

Run the review from a fresh checkout of `main`. Give it an immutable review ID (for example `CR-2026-10-24-01`) and a UTC evidence cut-off, then record:

```bash
git fetch origin main
git switch --detach origin/main
git rev-parse HEAD
cat catalogue/release.json
npm run catalogue:release -- --check
npm run catalogue:compile -- --gate release
```

The report's authoring baseline is that full commit SHA plus the version and checksum in `catalogue/release.json`. Read the current `catalogue/source/*.json` files, including all three matchup files, rather than an earlier report or migration snapshot. The compiler and shared audit are the validation authority; do not create a parallel schema or rule set.

Also fetch the public Pages `catalogue/current.json` and `catalogue/manifest.json` and record the current version, checksum and `deployedCommit`. Classify deployment status explicitly:

- **Deployed baseline** — the live pointer version/checksum equals `release.json`. The manifest commit may be older than `main` after non-catalogue commits; record both commits rather than treating them as equal.
- **Committed, not deployed** — `main` has a different release version or checksum from the live pointer. Reconcile against `main`, but name the live release separately in every runtime-impact statement.
- **Deployment unknown** — either live file could not be read or they disagree. Record the error and do not call `main` or a cached value “live”.

The frozen Sheet, migration snapshots and Apps Script `action=data` are rollback/history material only. Do not query or update them, compare current proposals to them, or repeat migration corrections C1–C5 as outstanding work. Release v6 already contains the approved `Gungan`/`Gungans`, `Any`/`ANY`, Grand Inquisitor duplicate and missing-unit fixes; only fresh regression evidence can justify reopening one.

### Select coverage

Every run records what was examined in each of 5v5, 3v3 and FLEET, even when a mode produces no proposal. Spend the review budget in this order:

1. game additions, reworks, new or changed omicrons, and defences with no usable counter;
2. matchups with weak, stale or conflicting evidence, then `strategicReserve` counters and `EXTREME`/`HIGH` threats whose errors affect allocation or battle order most;
3. a rotating sample of mature matchups, using the previous reports' coverage/history so they are not always the same rows.

#### Missing-defence discovery pass

Screening existing matchups cannot find a defence that has no row at all, so every run, in all three modes, also looks for credible defences that are **absent** from `matchups/{mode}.json`. The pass is bounded: it adds no in-depth matchup research of its own and no shadow master list of defences.

1. **Find candidates** from dated, accessible sources: recently introduced or reworked GAC squads/fleets, game-eligible fleet capital ships and distinctive defensive archetypes, and external evidence of meaningful GAC defensive use. The game's unit registry alone does not establish a viable defence, and a playable leader or capital ship is not a mandatory row.
2. **Compare** each candidate with the exact existing **defence name + mode** in each mode's matchup file. Attacking `Counter_ID` identity and defensive matchup identity are separate: an attacking `EXECUTRIX` counter does not make an Executrix defence present, and `EXECUTOR` is a different defence; likewise GL Pirate King Hondo versus ordinary Hondo. Record each result as one of:
   - **Absent candidate** — no row under any confirmed identity;
   - **Existing under confirmed identity** — already present (name the exact defence + mode);
   - **Needs identity resolution** — more than one mapping is plausible (see [Reconcile identities](#reconcile-identities-and-fields)); never auto-create a row;
   - **No change** — examined, not credible or not relevant.
3. **Bound the effort.** FLEET: cross-check the known GAC capital-ship defences against the FLEET defence list each run. 5v5 and 3v3: prioritise new or reworked threats plus a rotating external sample taken from previous reports' coverage; an exhaustive scan of every possible squad is not required.
4. **Log each material Absent candidate as research backlog** in the report: mode, exact sourced identity, relevance, evidence/source/date, confirmed absence from the current source, confidence, priority, and the matchup evidence still needed. Observing a defence never implies a counter, tier or banner score.
5. **Promote** only the highest-priority candidates to detailed matchup research, inside the existing research budget. They become Add proposals only when GAC-specific attacking evidence meets the [Proposal contract](#proposal-contract). The cap of 10 owner-approval-ready Add/Amend/Retire proposals per run is unchanged, and zero is valid. Unresearched candidates carry forward without an approval request and are never presented as verified counters; check earlier reports so a discovery is not repeated.
6. **Report blocked access.** If evidence access prevents a meaningful check, say which check and why.

Before researching a candidate, search current source and unresolved/recent reports by stable row key and proposed before/after. Continue an existing finding when the evidence or requested change is the same; do not emit a fresh duplicate each cycle. A reviewed item may end as **Add**, **Amend**, **Retire**, **No change**, or **Needs identity resolution**. “No change” is a useful result, not a failed review.

### Evidence policy

Every used source must have a link that was opened successfully during the run, a publisher, publication or observation date, the date accessed, and a short statement of what it actually supports. A search result, inaccessible page, title alone, or remembered claim is not usable evidence. Do not bypass access or scraping restrictions.

| Evidence | Required treatment |
|---|---|
| Game release, new unit/ship, rework or omicron | Prefer first-party game announcements or mechanically authoritative game data. Record effective version/date and the exact mechanic changed. Separate confirmed behaviour from preview text. |
| Matchup or battle result | It must be GAC evidence. Record 5v5/3v3/FLEET, attack and exact defence lineups as far as known, leader, relevant omicrons, datacron, outcome/attempt and banners, date range and sample count. Deduplicate reposted or overlapping samples. TW-only results are not GAC evidence. |
| Aggregated statistics | Record population, filters, date window, mode, sample size and statistic definition. Check that the source is currently accessible and permits the way it is being used. Do not turn an unfiltered win rate into a lineup-specific claim. |
| Video, guide or expert report | Record the demonstrated lineup, game version/date, conditions and number of shown battles. Disclose the publisher's stated affiliations, sponsorship or other apparent conflict; distinguish demonstration from a representative sample. |
| Datacron evidence | Record set, level/mechanics, season and expiry. Treat it as conditional and time-limited; do not make a permanent base-matchup claim from a datacron-only result. Flag the row for expiry review. |

Keep evidence for the three modes separate: 5v5 does not establish 3v3, either squad mode does not establish FLEET, and TW does not establish GAC. Note material unknowns such as relics, mods, abilities, turn order, player skill, opponent quality, cleanup state, preloaded turn meter, selection bias, survivor/publication bias, small samples and patch lag. Contradictory evidence stays visible.

Assign **High**, **Medium** or **Low** confidence as a reasoned summary, never directly from one win-rate threshold. High confidence normally needs current, mode-correct, reproducible evidence from more than one independent source or a suitably large and well-defined sample. Medium has useful but limited or partly conflicting support. Low is sparse, conditional, newly released or materially biased. Keep the confidence assessment in research and correction provenance. Propose a scored counter only when the evidence supports reliable full-clear use and the proposed tier and banner estimate. Keep candidates with insufficient support in research, outside the catalogue. The owner's exact-content approval still applies.

### Reconcile identities and fields

Resolve an attacking counter by `Counter_ID`, and its members by `Character_ID`; verify any roster-import mapping against a sourced `External_ID`. Resolve a defence only by its **exact displayed name plus mode**, with confirmed composition, omicron and datacron context. `ANY` is an existing consumer wildcard, not permission to merge modes.

- Never create or infer a `Defence_Team_ID`, infer identity from a leader, normalise plurals, rename automatically, or merge modes.
- External “Reva” may resolve to counter `REVA`, whose member is `THIRD_SISTER`; “Gungans” may resolve to `GUNGANS`, led by member `BOSS_NASS`. These display/identity differences are valid.
- Names that differ only between modes are not automatically one defence. For example, 3v3 `Geonosian` became `Geonosians` only through the owner-approved rename in `CR-2026-10-10-03-P01` (#56). Preserve valid defence-only and partial/flexible compositions.
- If more than one identity is plausible, stop at **Needs identity resolution**. List candidate exact name+mode or IDs, the evidence for each, and the specific owner/source question needed to resolve it. It is not a write-ready proposal.

For every resolved finding, compare all relevant source rows, not just the initially noticed field:

| Source | Stable row key | Reconcile | Meaningful downstream effect |
|---|---|---|---|
| `matchups/{mode}.json` | mode + exact `defence` + `counterId` | authored counter order, `tier`, `bannerScore`, `undersize`, `notes` | Counters ordering/detail; allocation reliability and expected banners; First Attack/Battle Order advice |
| `counters.json` | `id` (`Counter_ID`) | name, ordered required/recommended `Character_ID`s, `strategicReserve` | counter display; roster availability and unit exclusivity; hidden-board reserve strategy |
| `units.json` | `id` (`Character_ID`) | name, unit type, sourced `externalId` | roster import mapping and squad/FLEET validity |
| `defence-teams.json` | exact `defence` + mode | `threat`, notes | Round Battle Order fragility; `ANY` fallback only where explicitly authored |
| `defence-compositions.json` | exact `defence` + mode | ordered member IDs, including intentionally incomplete sets | My Board/defence snapshot unit commitment and availability |

If a finding changes scoring data or its interpretation, stop and request a separately scoped scoring review (see [Scoring data authoring](#scoring-data-authoring)); do not smuggle it into a counter proposal. Check whether an apparently new attacker is merely the same attacking archetype under another name or a lineup variant already represented by a `Counter_ID`. Prefer amending the existing identity when that identity is confirmed; do not add a redundant counter just to repeat a matchup. Cross-file consequences must be one identified change set and must list every dependent row.

### Proposal contract

Give each resolved result its own stable proposal ID under the review ID. An **Add**, **Amend** or **Retire** recommendation is eligible for owner consideration only when it contains all of the following:

- disposition and concise rationale;
- exact `catalogue/source/` file path and stable row key; for a matchup, also its intended authored position;
- exact expected before row, or the literal `ABSENT` for an Add;
- exact proposed after row, or the literal `REMOVE` for a Retire; retain meaningful array/member order;
- base commit SHA and release version/checksum (the source revision being reconciled);
- evidence links with publication/observation dates and access dates;
- applicable mode, lineup, omicron, datacron and other conditions;
- confidence, limitations and unresolved contrary evidence;
- expected Counters, Round/availability, scoring and strategic-reserve impact, including “none” where checked;
- every dependent file/row for a cross-file change.

A **No change** result has the same ID, baseline, stable row key or bounded question, evidence, confidence and limitations. Record the confirmed current row(s), state why they remain suitable, and set runtime/strategic-reserve impact to “none — source unchanged.” It carries no source diff and needs no application. **Needs identity resolution** uses the identity questions above instead of before/after rows and cannot be approved for application.

Approval is the specific identified change set, not the topic or whole report. Record the owner's explicit **Approved**, **Rejected** or **Deferred** decision with date and link; any alteration to the expected before/after or dependent rows needs renewed approval. Research, owner content approval, Git authoring and opening the PR, owner merge, and manual production deployment are separate steps. Only content approval, owner merge and manual deployment are owner gates: once content is approved and the checks pass, the agent opens the PR without further consent (#74). #35 itself grants none of authoring, merge or deployment.

### Report template

Store or post the report where its links and decision history remain reviewable; do not put personal roster or ally-code data in public Git or issues. Use this shape (omit no heading; use `None` where genuinely empty):

```markdown
# Counter review CR-YYYY-MM-DD-NN
- Review date (UTC):
- Evidence cut-off (UTC):
- Base main commit:
- Base release: vN / sha256:...
- Live deployment: Deployed baseline | Committed, not deployed | Unknown
- Live pointer: vN / sha256:...
- Live deployedCommit:
- Modes covered: 5v5 (...); 3v3 (...); FLEET (...)
- Previous report(s) checked for duplicates:

## Coverage and evidence
- Priority changes/releases examined:
- Unreliable/high-impact rows examined:
- Mature rotation examined:
- Missing-defence discovery: sources considered; FLEET capital-ship cross-check; 5v5/3v3 new/rework/rotation passes; candidates (Absent candidate | Existing under confirmed identity | Needs identity resolution | No change); carried-forward backlog; why none promoted; access blocks
- Sources and access/limitations:

## Findings and proposals
### CR-YYYY-MM-DD-NN-P01 — Add | Amend | Retire | No change
- Question/rationale:
- File and stable row key:
- Intended authored position:
- Expected before: `ABSENT` or exact JSON
- Proposed after: exact JSON or `REMOVE` (same as before for No change)
- Source revision: commit; release version/checksum
- Evidence: URL — publisher — published/observed — accessed — supports
- Conditions: mode; lineups; omicrons; datacron season/expiry; game version
- Confidence and limitations:
- Dependent rows/files:
- Runtime impact: Counters; Round/availability; scoring; strategic reserve
- Decision: Pending | Approved | Rejected | Deferred — date — owner link

### CR-YYYY-MM-DD-NN-I01 — Needs identity resolution
- Observation and candidate identities:
- Evidence/limitations:
- Exact question(s) to resolve:

## Missing-defence backlog (not approval-ready; counts against no cap)
- Bnn — mode; exact sourced defence; evidence/source/date; absent from source (commit); confidence; priority; evidence still required

## Deferred questions
- Question — owner/evidence needed — revisit trigger/date

## Decision/history (chronological)
- YYYY-MM-DD — review opened from commit/release/live deployment
- YYYY-MM-DD — proposal/identity result added, superseded or closed (link and reason)
- YYYY-MM-DD — owner decision recorded (link)
```

Before handing off, re-read each proposed before row from the recorded commit, confirm all three modes have a recorded coverage result, run the shared release gate without modifying source, and check that the history links any superseded proposal rather than duplicating it. A later source change makes the proposal stale: re-reconcile it against fresh `main` and obtain the owner's content approval for the resulting exact change set before it is applied (#36, simplified by #68).

Reports are kept in [`reviews/`](reviews/), one `CR-…` file per review; the latest one is the history to check for duplicates. Recurring execution is currently a manual trigger only: no scheduled task is active, and any future schedule needs the owner's chosen day/time and a verified route (issue #37). A manual "Run a GAC counter review" follows this procedure, including the missing-defence pass. Editing this document cannot change a separately stored scheduled-task prompt: if one is ever created, the owner must ask for its stored instructions to be updated to cite this section. The first pilot is [`CR-2026-10-10-01`](reviews/CR-2026-10-10-01.md).

## Counter Notes (GAC-NOTES1 — Tactical Notes Only)

A counter `notes` value is player-facing tactical copy, not a research or process record. Leave it **empty** unless one specific, actionable instruction or necessary game condition materially helps a player use the counter or avoid a known failure and is not apparent from the lineup, tier or other fields. When evidenced, that can be target priority, turn order, an indispensable unit or omicron, a pertinent datacron mechanic, or the battle purpose and weakened-state condition of a SETUP/CLEANUP step. Write one sentence, normally at most 120 characters; this is an editorial target, not a hard cap.

Never put in Notes: owner/user approval or acceptance, "provisional" status, research provenance, citations or URLs, historical sample sizes or win rates, scoring/tier/banner justification, generic uncertainty or implementation commentary. Record that information in the correction's provenance or supporting research and issue history.

| Entry kind | `notes` |
|---|---|
| Ordinary scored counter | Optional; absent or empty compiles to `""`. |
| `SETUP` / `CLEANUP` step | Required and non-blank (purpose and critical condition), never ranked or allocated. |

**Enforcement is on the note diff, not on all Notes.** The compiler's shared audit (`auditSource(..., { baseline })`) compares each counter note with the authoritative baseline and examines only notes that are new or changed. Unchanged legacy Notes are neither checked nor silently altered when an unrelated field is amended; legacy cleanup needs separately approved exact-content corrections. The check runs in:

- schema-2 correction preview, apply, rebaseline and Catalogue Direct, against the source the proposal applies to;
- pull-request CI, through `npm run catalogue:compile -- --gate release --base-ref origin/<base>`, against the base branch (direct source edits).

| Finding | Severity | Meaning |
|---|---|---|
| `NOTE_PROCESS_COMMENTARY` | blocking | Clear process/research wording (approval status, "provisional", URLs, historical/research/evidence commentary, sample sizes or win rates, banner/tier justification, issue/PR references). The diagnostic quotes the match; reword, or move the content to the proposal's provenance or leave Notes empty. |
| `NOTE_LENGTH` | warning | More than 120 characters. Not a refusal: the reviewer decides whether every clause is tactically useful. |
| `NOTE_UNCERTAINTY` | warning | Generic uncertainty wording rather than an instruction. Reviewer decision. |

Warnings appear in the compile output and the correction preview. The checks are pattern-based and cannot judge tactical utility; that remains the reviewer's decision. Other Notes (`defence-teams.json`, `scoring.json`, battle feedback, research evidence) are out of scope.

## Scoring data authoring

Scoring authority is split, with one home per fact: `catalogue/source/scoring.json` owns the banner constants; `app.js` (`scoreRule`, `battleBestCase`, `remainingBannersForBoard`) owns the arithmetic; `tests/scoring-rules.test.js` pins the expected ceilings and bonus arithmetic; [`SPEC.md`](SPEC.md#69-points-to-win) describes how the app uses them; unresolved real-battle evidence is tracked in [`ROADMAP.md`](../ROADMAP.md#real-battle-scoring-validation). Change a scoring row only through a separately scoped, evidenced scoring change that updates the regression tests in the same pull request — never inside a counter proposal and never on assumption.

**Ordinary scored rows.** `bannerScore` and `undersize` own non-overlapping parts of the counter's value.

- `bannerScore` is the expected **full-squad, first-attempt, clean-clear** result. Place it against the meaning ladder for its mode in `catalogue/source/score-meanings.json` (the flawless value at the top of each ladder is that mode's clean full-squad ceiling). It is an estimate of a typical clear, not a guarantee.
- Never bake attempt state into `bannerScore`: a second- or third-attempt win is worth less, but the app applies that from the board's Battles count at runtime.
- Never bake undersizing into `bannerScore`. `undersize` is the most units the counter can deliberately leave empty from a full squad **and still win cleanly** (`0` = field the full squad); it must leave at least one unit fielded. Under the current scoring each deliberately empty eligible slot trades the three per-unit bonuses (surviving, full health, full protection) for one unused-slot bonus, a net **+1 banner** in a flawless win, so the app reads `bannerScore + undersize` as the achievable best. Author `undersize` only from evidence that the reduced line-up actually wins; mathematical upside alone is not evidence.
- Fleet: `bannerScore` assumes a full fleet behind a **7★** capital ship (73 is the flawless first-attempt top of the ladder). `undersize` counts **reinforcement slots** left empty, at most 3 so it holds behind any 5★–7★ capital ship; the app never adds it to fleet ranking and only adds it in the Last Battle advisor once the player gives their capital ship's stars. Never count an empty starting slot, and do not raise a fleet `undersize` on the strength of the unused-slot arithmetic alone.

**Fixed undersized squads.** Add `lineup: "FIXED"` to a scored 3v3 or 5v5 matchup whose evidence supports a specific undersized attack. Use a shared definition only if its ordered `required[]` already names exactly that attack, leader first, with `recommended: []`. The release gate rejects full-sized or larger squads, empty squads, duplicate or non-character members, tactical roles, Fleet and nonzero `undersize`. Author `bannerScore` as the expected first-attempt clean clear for those members, including the lineup's empty slots. The format's full-squad meaning ladder applies to ordinary rows. Fixed estimates are bounded by the flawless ceiling for the authored squad size.

For schema-2 proposals, include `lineup` in the complete matchup row and check the compiled value in the exact preview. Include any distinct definition as its own source change when needed. Before publishing the first FIXED catalogue, verify the deployed app supports the release contract in [ADR-ARCH-116 §5](decisions/ADR-ARCH-116-git-native-catalogue.md#5-generated-actiondata-compatibility-contract). A client that still runs the old shell rejects that pointer and uses any compatible cached catalogue it has.

**Tactical steps (`role`).** Use `role: "SETUP"` for a counter whose evidenced purpose is to weaken a defence for a later attack (remove defenders, wear down health or protection) and `role: "CLEANUP"` for a counter evidenced to win only against a defence an earlier battle has already weakened. Author only `counterId`, `role` and `notes`: never give a tactical step a `tier`, `bannerScore` or `undersize`, since nothing about it is a first-attempt clean clear. The notes are required and tactical: what the step achieves and the exact weakened state a cleanup depends on, never evidence counts or approval history. Append tactical steps after a defence's one-shot counters, setup before cleanup. A counter that later proves to win fresh becomes an ordinary scored row through a new proposal.

**Unit-count rows.** `OWN_UNITS` (the attacker's units earning per-unit bonuses) and `ENEMY_UNITS` (enemy units defeated in a clean clear) are separate inputs so the model never assumes the two sides match. Squad formats rely on the app's format fallbacks (5 for 5v5, 3 for 3v3); the authored `FLEET` rows are 7, matching the published 7-member Fleet scoring table. An explicit row overrides the fallback, so any row added must equal the format's real count.

### Fleet slot rules

The fleet slot model in [`SPEC.md`](SPEC.md#69-points-to-win) rests on this evidence (reviewed 11 October 2026, issue #86). "Attack" is the player's own fleet (unused-slot and per-unit banners); "defence" is the fleet being attacked (defeated-enemy banners).

| Source (date) | Side | What it establishes | Certainty |
|---|---|---|---|
| [swgoh.wiki GAC banner tables](https://swgoh.wiki/wiki/Grand_Arena_Championships) (edited 13 Apr 2025) | Attack and defence | Per-battle values; Fleet table of 7 scoring members, 73 full to 79 with one member; defeated enemies "includes unset". Does not say which ships the 7 are. | Community table — theoretical ladder |
| [Developer Q&A, GAC changes](https://devtrackers.gg/swgoh/p/26058815-developer-q-amp-a-grand-arena-championship-changes-12-02) (2 Dec 2021) | Defence | Unsummoned reinforcements and unused reinforcement slots, "due to low-star capital ships or otherwise", count as defeated enemies; 3 starters + 4 reinforcement slots = the full 7; defeating a capital ship earns no defeated-enemy banner. Its 6★ example has one slot lost to capital stars. | Official — resolves `ENEMY_UNITS` = 7 |
| [Content update](https://devtrackers.gg/swgoh/p/b9c9a2c2-content-update-06-16-2021) (16 Jun 2021) | Attack | Fixed the 4th reinforcement slot staying locked after first attacking with a capital ship below 7★. Confirms the 4th slot is locked below 7★; does not change scoring. | Official |
| [Trello bug](https://devtrackers.gg/swgoh/p/64267b90-players-can-set-extra-reinforcements-in-fleet-battles-in-grand-arena) (2020) | Attack | Setting 4 reinforcements behind a 5★ capital ship was a bug, not the rule. | Official bug tracker |
| [EA forum: fleet banners not awarded](https://forums.ea.com/discussions/swgoh-technical-issues-en/gac-did-not-award-correct-fleet-banners/10828863) and related threads (2020–2021) | Attack | A locked 4th reinforcement slot (5★ or 6★ capital ship) earns **no** unused-slot banners even when the victory breakdown shows them. Read via search excerpts; the forum refuses direct access. | Staff reply, excerpt only |

**Derived rules.** The 7 attack scoring slots are 3 starting + 4 reinforcement slots, and the capital ship earns no per-unit banners: a 7★ line-up is 8 ships, the scoring table has 7 members, the defence side officially excludes the capital ship, and an unlocked 4th reinforcement slot scores. An empty unlocked reinforcement slot earns `UNUSED_SLOT`; a locked one earns nothing.

**Still unconfirmed** (tracked in [`ROADMAP.md`](../ROADMAP.md#real-battle-scoring-validation)): that the attacking capital ship earns no per-unit banners (inferred above, not stated by EA); whether an empty starting slot earns `UNUSED_SLOT`; whether a reinforcement brought but never called in earns its per-unit banners; and how many slots a capital ship below 5★ locks.

## Static release on Pages

`Deploy Pages Live` (manual `workflow_dispatch`, `main` only, one run at a time) builds the catalogue into the same allow-listed artifact as the app. Nothing is published by a merge, schedule or bot.

The build job uploads an artifact named for its attempt. A retry of the deploy job reuses that upload while it is retained. A full rerun builds and uploads a new artifact.

### Artifact

| Path | Content |
|---|---|
| `index.html`, `app.js`, `app-updates.js`, `styles.css`, `manifest.json`, `service-worker.js`, `icon-192.png`, `icon-512.png` | App shell. The allow-list lives in `PAGES_APP_FILES` in `scripts/app-shell-lib.js`. |
| `app-build.json` | Generated `gac-app-build:v1` metadata with the human version, SHA-256 build ID and the byte count and SHA-256 for each emitted shell asset. The ID uses ordered source paths and bytes plus the build recipe version, so catalogue-only and docs-only commits preserve it. The builder then stamps the ID into the shell and hashes the emitted assets. |
| `catalogue/releases/{N}-{12 hex}.json` | Immutable release file (ADR §5): the seven keys plus `release` `{contract, sourceSchema, catalogueVersion, checksum}`, written as compact JSON with keys sorted recursively. Its bytes depend only on the version and the payload. |
| `catalogue/current.json` | Pointer (ADR §7): `pointerSchema`, `contract`, `catalogueVersion`, `checksum`, `path`, `bytes`. Depends only on the current release. |
| `catalogue/manifest.json` | Deployment record with the `deployedCommit`, the `current` release, and each served release with its `bytes`, file `sha256` and `sourceCommit`. `sourceCommit` is the first `main` commit that recorded the release. |

The build refuses a non-empty output directory. After writing, it re-reads the artifact and fails unless:
- the file set is exactly the allow-list;
- the app build ID reproduces from the shell inputs, and the emitted assets match their lengths and hashes;
- every release file matches its manifest bytes and hash;
- every release file passes the release gate again;
- the pointer names the highest version;
- the budget below holds.

No source, `release.json`, corrections, snapshots, scripts, tests or docs are included.

### Release ledger and retention

The ledger is every `catalogue/release.json` state on the first-parent history of `main`, which is every catalogue `main` could have deployed. Versions must strictly increase, and a version never names two checksums. A checksum may reappear under a higher version (a rollback). The deployed release must be the committed `release.json`, must be the highest version, and must equal the compiled source.

Each deployment replaces the whole Pages site, so nothing from an earlier deployment is assumed to survive. The build job reconstructs from Git:
- the current release;
- up to four earlier releases that still compile to their recorded checksum and pass the current release gate.

A rebuilt file is byte-identical to the one served before. Older releases are no longer served but stay restorable from Git. The ledger starts at v6: versions 1–5 were recorded inside the #41 PR, never on `main`'s first-parent history, and failed the gate. v7 is the first schema-2 change set (`CR-2026-10-10-03-P01`, #56).

### Deployment checks

1. **Preflight** (before upload): the catalogue tests run, then `catalogue:site` builds the artifact. Either failing stops the run. This covers invalid schema, broken identity references, a failing release gate, a corrupted or stale `release.json` checksum, undeclared drift between source and `release.json`, ledger violations, corrupted written files, files outside the allow-list and the budget.
2. **Guard** (before deployment): checks the downloaded build artifact against the live `catalogue/manifest.json`. A 404 means a first deployment. The run is refused if:
   - the live current version is higher than the build's;
   - the live version names a different checksum;
   - a live release file differs from its rebuilt bytes;
   - the live site cannot be read.
3. **Verify** (after deploy) polls the live shell, build metadata and catalogue files every 20 s for up to 15 min. Fresh root and `index.html` requests must both match the built HTML. The run compares each file to the artifact, re-verifies the current catalogue release and reports the app build ID. On timeout it names the mismatched files. The published site remains available after a failed verify. Re-run `catalogue:verify-live` later or redeploy.

### Behaviour

| Situation | Result |
|---|---|
| Same catalogue release redeployed (for example after an app-only merge) | Catalogue release files and pointer are byte-identical. The catalogue manifest records the deployed commit. The guard reports `same-release`, and the app skips re-downloading the catalogue payload. |
| Changed catalogue content | A new `release.json` version (from `catalogue:release`) gets a new release file and a moved pointer. Earlier releases stay served within retention. |
| Source changed without `catalogue:release` | CI and the deploy preflight fail with "Undeclared catalogue change". |
| Stale pointer or out-of-order run | The guard refuses any build older than the live version. Concurrent runs are serialised by the `pages-live` group. A client holding an older pointer still finds a retained release file instead of a 404. |
| Pages/CDN still serving old files after deploy | Verify keeps polling, then fails. It never reports success early. |
| Rollback | See below. The rollback gets a new, higher version with the earlier checksum. Versions never decrease. |

### Deploying

1. Merge the reviewed catalogue PR. CI has run the release gate, the ledger and the full artifact build.
2. The owner runs **Actions → Deploy Pages Live → Run workflow** on `main`.
3. Check the run's summary lines: the guard's transition (`v5 → v6`), and verify's version, checksum and deployed commit.

### Rolling back

To restore a previously approved release N (repeatable, and tested in `tests/catalogue-release.test.js`):

1. On a branch from current `main`, run `npm run catalogue:restore -- --version N`. This writes release N's exact committed source back into `catalogue/source/`. It refuses if N is not on `main`'s first-parent history, or if N no longer compiles to its checksum or passes today's gate. A historical release containing retired provisional rows remains verifiable, but `restore` requires a prior-good v1 release for publication.
2. Run `npm run catalogue:release`. It records N's checksum under a new, higher version.
3. Commit, open a PR, and let CI run. The owner merges.
4. Run `Deploy Pages Live`. The guard reports `vCurrent → vNew`, and verify confirms that the live pointer names the new version with N's checksum.

Rolling back the cutover itself (restoring the Apps Script loader in the app) is covered in [Cutover](#cutover).

### Performance budget

The budget is enforced by `catalogue:site` (`BUDGET` in `scripts/catalogue-release-lib.js`). Measurements for v6 were taken on 2026-10-10 with Node 22. Transferred sizes are local gzip/brotli estimates; live transfer sizes are measured at cutover (ADR §10).

| Item | Budget | v6 raw | gzip -9 | brotli |
|---|---|---|---|---|
| `current.json` (same-version launch: the only request) | ≤ 1 KiB | 241 B | 188 B | 162 B |
| Release file (changed-version launch) | ≤ 256 KiB | 85,520 B | 13,707 B | 11,320 B |
| `manifest.json` (not fetched by the app) | ≤ 4 KiB | 692 B | 334 B | 282 B |
| Whole `catalogue/` directory | ≤ 1.5 MiB | 86,453 B | — | — |
| Reference: Apps Script `action=data` capture (2026-10-10) | — | 85,241 B | 13,157 B | — |

The release file is the same size as today's `action=data` (+0.3%). It costs one extra pointer request of about 240 B, and a same-version launch saves the whole payload download. The client checksum work at cutover is parsing the release and hashing the 141,327-byte canonical seven-key JSON. That takes about 4 ms per release in Node 22 on the build container; `crypto.subtle` timing on iPhone Safari is a cutover measurement.

## Cutover

App v3.6 (#43) loads the catalogue from `catalogue/current.json` and the release file it names, not from Apps Script `action=data`. Loading, the `catalogueCache:v2` migration and the service-worker bypass follow ADR-ARCH-116 §8 with the refinements in §12. Roster import is unchanged: it still goes through Apps Script `action=roster`, which calls Comlink.

**Deployment.** The cutover went live with the 2026-10-10 `Deploy Pages Live` run of `a52fbfc`. App and catalogue ship in the same artifact, so the site is never half-switched. Already-installed apps pick up v3.6 on a later launch. Pages serves the shell with a 10-minute HTTP cache, and the bumped service worker (`swgoh-shell-v20`) takes over once old app windows close. Until then the old worker passes catalogue requests straight to the network without caching them, so v3.6 still works under it.

**After deploying.**
1. Check that the run's verify step names the expected catalogue version and checksum.
2. On a device, confirm the footer reads `v3.6` and the Counters screen loads.
3. Relaunch while offline: the app must render from its saved catalogue and show the quiet status line.

**Rolling back the cutover** (tested end to end in a browser for #43):
1. On a branch from current `main`, `git revert` the #43 merge commit. This restores the Apps Script loader in `app.js` and gives `service-worker.js` new bytes, so installed apps update. Keep the catalogue source, `release.json` and the workflow as they are.
2. Open a PR, let CI run, and merge.
3. Run `Deploy Pages Live`. The static catalogue stays published and is ignored again.

v3.6 never writes or removes `catalogueCache:v1`, except to make room when storing v2 would exceed the storage quota. The reverted app therefore finds its last Apps Script catalogue and works offline straight away. Saved roster, round, banner and template state is shared by both versions and is never changed by a catalogue change. The rolled-back app serves the frozen Sheet, so any Git-only catalogue releases are lost on that path (ADR §9). Do not edit or decommission the Sheet or Apps Script `action=data` while this rollback must stay available.

## Limitations

- Finding locations from the shared rule set name payload paths (for example `counters["3v3"]["Grand Inquisitor"][1]`), not source line numbers.
- Time to first render and refresh, and iPhone Safari and installed-PWA behaviour, are measured per deployment. The #43 pull request records the pre-cutover measurements and which device checks the owner still has to make.
- The guard and verify steps need the live Pages site to be reachable. If it is not, the run fails closed.
