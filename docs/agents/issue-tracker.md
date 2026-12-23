# GitHub Issues

Use `gh` for issues and specs in `jcputney/scorm-again`. Pass
`--repo jcputney/scorm-again` to every `gh issue` command. Do not rely on
`GH_REPO` or the checkout's remote to pick the repository: `gh repo view`
reports the checkout's remote even when `GH_REPO` sends issue commands
somewhere else.

## Working with issues

- Publish a ticket or spec with
  `gh issue create --repo jcputney/scorm-again --title "..." --body "..."`.
  Use a heredoc for multiline text.
- Fetch a ticket with
  `gh issue view <n> --repo jcputney/scorm-again --json number,title,body,labels,comments,blockedBy`.
  Older `gh` releases reject `blockedBy` and lack `--add-blocked-by` (2.108.0
  has both). If `gh` rejects the field, upgrade `gh` instead of dropping it.
- List open issues with `gh issue list --repo jcputney/scorm-again --state open`.
  Filter with `--label` as needed.
- Change labels with `gh issue edit <n> --repo jcputney/scorm-again --add-label "..."`
  or `--remove-label "..."`.
- Explain the resolution with `gh issue comment <n> --repo jcputney/scorm-again --body "..."`
  before running `gh issue close <n> --repo jcputney/scorm-again`.

## Relationships

Link a child with `gh issue edit <parent> --repo jcputney/scorm-again --add-sub-issue <child>`.
If unavailable, put `Part of #<parent>` at the top of the child body.

Record dependencies with `gh issue edit <child> --repo jcputney/scorm-again --add-blocked-by <blocker>`.
If unavailable, put `Blocked by: #<n>` at the top of the child body.
Work can start when all blockers are closed. Check both places: the
`blockedBy` field from `gh issue view`, and any `Blocked by:` line in the
body. Look up the state of each blocker you find.

## Pull requests as a triage surface

**PRs as a request surface: no.**

Keep external pull requests out of the issue triage queue.
