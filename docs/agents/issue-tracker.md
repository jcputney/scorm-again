# GitHub Issues

Use `gh` in this checkout for issues and specs. Before filing the first issue
of a session, run `gh repo view --json nameWithOwner`. If the result differs
from `jcputney/scorm-again`, confirm the target with the user.

## Working with issues

- Publish a ticket or spec with `gh issue create --title "..." --body "..."`.
  Use a heredoc for multiline text.
- Fetch a ticket with `gh issue view <n> --json number,title,body,labels,comments`.
- List open issues with `gh issue list --state open`. Filter with `--label` as needed.
- Change labels with `gh issue edit <n> --add-label "..."` or `--remove-label "..."`.
- Explain the resolution with `gh issue comment <n> --body "..."` before
  running `gh issue close <n>`.

## Relationships

Link a child with `gh issue edit <parent> --add-sub-issue <child>`.
If unavailable, put `Part of #<parent>` at the top of the child body.

Record dependencies with `gh issue edit <child> --add-blocked-by <blocker>`.
If unavailable, put `Blocked by: #<n>` at the top of the child body.
Work can start when all blockers are closed.

## Pull requests as a triage surface

**PRs as a request surface: no.**

Keep external pull requests out of the issue triage queue.
