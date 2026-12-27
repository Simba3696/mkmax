@AGENTS.md

## gstack

This project uses [gstack](https://github.com/garrytan/gstack), installed globally at `~/.claude/skills/gstack` with its full skill pack (`./setup --pack full`, run from Git Bash in that folder; `./setup --pack core` goes back to the 10 core skills). gstack has retired its investigate, security-audit, qa, qa-only and design-review skills: fix bugs directly, ask for a security review with `/review`, and test the running app or check how it looks yourself with `/browse`.

- Always use the gstack flow: `/gstack-ship` opens the pull request and `/land-and-deploy` lands it. Claude Code's built-in `/ship` is a different command (it commits, pushes, opens a pull request and watches it, but never merges); don't use it here, and never merge by hand.
- Use `/browse` for all web browsing. Never use `mcp__claude-in-chrome__*` tools.
- Pull requests run `.github/workflows/ci.yml` (lint, the unused-code check, tests and a build). Changes reach `main` only as a squash-merged pull request that is up to date with `main` and whose `check` passed (the owner can override on a pull request), and merging deploys. Nobody can push to `main` directly.
- Typical flow: shape the idea, review the plan before building (`/plan-eng-review`), review the diff before landing, test the running app with `/browse`, open the pull request, land it once `check` passes, and then confirm the deploy. Skill routing below lists the skills for the other steps.
- Merging into `main` deploys, so `/land-and-deploy` is a deploy. `/gstack-ship` and `/land-and-deploy` both need `npm run lint`, `npm run deadcode`, `npm test` and `npm run build` to pass first.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. Route only to skills in the session's available-skills list; answer directly for quick questions or small scoped edits.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- Strategy/scope → invoke /plan-ceo-review
- Architecture → invoke /plan-eng-review
- Design system/plan review → invoke /design-consultation or /plan-design-review
- Full review pipeline → invoke /autoplan
- QA/testing site behavior → run the app and use it with /browse, then report what you saw
- Code review/diff check → invoke /review
- Visual polish → open the page with /browse at desktop and phone width and fix what looks wrong
- Ship/PR → invoke /gstack-ship
- Merge/deploy → ask the user to type /land-and-deploy (only they can start it)
- Save progress → invoke /context-save; resume it → invoke /context-restore
- Author a backlog-ready spec/issue → invoke /spec
- MK Mobile patch notes → invoke /patch-notes
- Plan a change that touches more than one layer → invoke /design-note

## Health Stack

- typecheck: npx tsc --noEmit
- lint: npm run lint
- test: npm test
- deadcode: npm run deadcode
- gbrain: gbrain doctor --json

## Deploy Configuration (configured by /setup-deploy)
- Platform: GitHub Pages, built and published by GitHub Actions
- Production URL: https://simba3696.github.io/mkmax/
- Deploy workflow: .github/workflows/deploy.yml (on every push to main, and daily at 17:30 UTC; a pull request runs its build job only, which publishes nothing)
- Deploy status command: ok=0; SHA=${DEPLOY_SHA:-}; { [ -n "$SHA" ] || SHA=$(gh api 'repos/Simba3696/mkmax/actions/workflows/deploy.yml/runs?branch=main&per_page=20' --jq '[.workflow_runs[] | select(.event != "pull_request")][0].head_sha'); } && SHA=$(printf %s "$SHA" | tr -d '\r') && [ ${#SHA} = 40 ] && R=$(gh api "repos/Simba3696/mkmax/actions/workflows/deploy.yml/runs?head_sha=$SHA&per_page=20" --jq '[.workflow_runs[] | select(.event != "pull_request")][0] // {} | {status, conclusion}') && IDS=$(gh api "repos/Simba3696/mkmax/deployments?environment=github-pages&sha=$SHA&per_page=100" --jq '.[].id') && P=0 && ok=1 && for d in $(echo "$IDS" | tr -d '\r'); do S=$(gh api "repos/Simba3696/mkmax/deployments/$d/statuses?per_page=1" --jq '.[0].state') || { ok=0; break; }; [ "$(echo "$S" | tr -d '\r')" = success ] && P=$((P + 1)); done; [ "$ok" = 1 ] && jq -nc --arg sha "$SHA" --argjson run "$R" --argjson published "$P" '{head_sha: $sha, status: $run.status, conclusion: (if $published > 0 then "success" elif $run.conclusion == "cancelled" or $run.conclusion == "timed_out" then "cancelled" elif $run.status == "completed" then "failure" else null end), run_conclusion: $run.conclusion, published: $published}'
- Judge a deploy by this command, never by a run's own conclusion (`gh run view`, `gh run watch`). Set `DEPLOY_SHA` to the full 40-character commit being deployed (the merge or revert commit) first; any other length prints nothing and exits non-zero every time, so fix it rather than checking again; without it, the command checks the revision of the newest deploy run on `main`, which right after a merge is still the previous one. It counts that revision's GitHub Pages deployments that went live (`published`, found by the deploy job's `github-pages` environment): `conclusion` is `success` once one did, even while a later rebuild of it is still running; `failure` once its newest run has finished, not cancelled, and none did, so nothing for that revision is live; `cancelled` when its newest run was cancelled or timed out before any went live, usually because a newer merge's deploy replaced it (the deploy workflow cancels a run that's still going), which is never a reason to revert it: run the command again without `DEPLOY_SHA`; if it reports a different commit that contains this one (`git fetch origin main && git merge-base --is-ancestor <this> <newer>` succeeds), this revision goes live with that one, and whatever that one shows is that merge's result, not this one's; if it reports this same commit, or one that doesn't contain it, the run was cancelled by hand or timed out and nothing of this revision is live, so run the deploy again (`gh workflow run deploy.yml --ref main`) and check again; and `null` while its run hasn't started or is still going and none has gone live yet. A commit that never gets a deploy run that can publish (such as the pull request's own commit instead of the merge commit on `main`: a pull request's runs only build, and the command skips them) stays `null` too, so if it's still `null` after a few minutes, check the commit. If any GitHub call fails, it prints nothing and exits non-zero, which means unknown: check again. `run_conclusion: failure` with `conclusion: success` means the revision is live and its run went red anyway: either its catalog or event schedule download fell back (the run fails at its last job after publishing, so an older catalog or schedule shipped), or a later daily rebuild of it failed and the earlier publish is still being served. To say which, look at that run's failed job: `fallback` means a download fell back, `build` or `deploy` means a later rebuild failed. Count it as deployed and don't revert for it. It uses `gh api`, signed in, because polling a deploy makes more calls than GitHub allows without signing in.
- Merge method: squash
- Project type: web app (installable PWA)
- Post-deploy health check: curl -s -o /dev/null -w "%{http_code}" https://simba3696.github.io/mkmax/ (expect 200)

### Custom deploy hooks
- Pre-merge: npm run lint && npm run deadcode && npm test && npm run build
- Deploy trigger: automatic on push to main
- Deploy status: ok=0; SHA=${DEPLOY_SHA:-}; { [ -n "$SHA" ] || SHA=$(gh api 'repos/Simba3696/mkmax/actions/workflows/deploy.yml/runs?branch=main&per_page=20' --jq '[.workflow_runs[] | select(.event != "pull_request")][0].head_sha'); } && SHA=$(printf %s "$SHA" | tr -d '\r') && [ ${#SHA} = 40 ] && R=$(gh api "repos/Simba3696/mkmax/actions/workflows/deploy.yml/runs?head_sha=$SHA&per_page=20" --jq '[.workflow_runs[] | select(.event != "pull_request")][0] // {} | {status, conclusion}') && IDS=$(gh api "repos/Simba3696/mkmax/deployments?environment=github-pages&sha=$SHA&per_page=100" --jq '.[].id') && P=0 && ok=1 && for d in $(echo "$IDS" | tr -d '\r'); do S=$(gh api "repos/Simba3696/mkmax/deployments/$d/statuses?per_page=1" --jq '.[0].state') || { ok=0; break; }; [ "$(echo "$S" | tr -d '\r')" = success ] && P=$((P + 1)); done; [ "$ok" = 1 ] && jq -nc --arg sha "$SHA" --argjson run "$R" --argjson published "$P" '{head_sha: $sha, status: $run.status, conclusion: (if $published > 0 then "success" elif $run.conclusion == "cancelled" or $run.conclusion == "timed_out" then "cancelled" elif $run.status == "completed" then "failure" else null end), run_conclusion: $run.conclusion, published: $published}'
- Health check: curl -s -o /dev/null -w "%{http_code}" https://simba3696.github.io/mkmax/ (expect 200)

## GBrain Search Guidance (configured by /sync-gbrain)
<!-- gstack-gbrain-search-guidance:start -->

This worktree's pinned code source answered a source-scoped page read. This
does not verify semantic search or write availability. Prefer gbrain over Grep
when the question is semantic or when you don't know the exact identifier yet;
if a query fails, report that failure rather than assuming the index is healthy.

**This worktree is pinned to a worktree-scoped code source** via the
`.gbrain-source` file in the repo root (kubectl-style context).
`gbrain code-def`, `code-refs`, `code-callers`, `code-callees`, `search`, and
`query` from anywhere under this worktree route to that source by default —
no `--source` flag needed (gbrain >= 0.41.38.0; on older gbrain the call-graph
commands need `--source "$(cat .gbrain-source)"`). Conductor sibling worktrees
of the same repo each have their own pin and their own indexed pages, so
semantic results match the code on disk here.

Call-graph queries (`code-callers`/`code-callees`) also need the graph to be
built first. A `count: 0` has several causes, and only one is fixed by
`/sync-gbrain --dream` (or `--full`): the graph was never built. Check the others
first: the source may hold no code at all (`gbrain code-def <any-symbol>
--source <id>` answers `status: out_of_scope`), the symbol may be dotted (these
verbs take a bare name), or `--all-sources` was used. `--dream` also needs a
schema pack that extracts code symbols; on another pack it completes, the graph
stays empty and it reports a WARN. `code-def`/`code-refs` need the same
extraction.

Two indexed corpora available via the `gbrain` CLI:
- This worktree's code (auto-pinned via `.gbrain-source`).
- `~/.gstack/` curated memory (registered as `gstack-brain-<user>` source via
  the existing federation pipeline).

Prefer gbrain when:
- "Where is X handled?" / semantic intent, no exact string yet:
    `gbrain search "<terms>"` or `gbrain query "<question>"`
- "Where is symbol Y defined?" / symbol-based code questions:
    `gbrain code-def <symbol>` or `gbrain code-refs <symbol>`
- "What calls Y?" / "What does Y depend on?":
    `gbrain code-callers <symbol>` / `gbrain code-callees <symbol>`
- "What did we decide last time?" / past plans, retros, learnings:
    `gbrain search "<terms>" --source gstack-brain-<user>`

Grep is still right for known exact strings, regex, multiline patterns, and
file globs. Run `/sync-gbrain` after meaningful code changes; for ongoing
auto-sync across all worktrees, run `gbrain autopilot --install` once per
machine — gbrain's daemon handles incremental refresh on a schedule.

Safety: don't run `/sync-gbrain` while `gbrain autopilot` is active — the
orchestrator refuses destructive source ops when it detects a running autopilot
to avoid racing it. Prefer registering user repos with `gbrain sources
add --path <dir>` (no `--url`): URL-managed sources can auto-reclone, and the
sync code walk for them requires an explicit `--allow-reclone` opt-in.

<!-- gstack-gbrain-search-guidance:end -->
