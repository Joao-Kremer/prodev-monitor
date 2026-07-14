# Contributing to ProdevMonitor

Thanks for wanting to help! ProdevMonitor is intentionally tiny and dependency-free — please keep it that way.

## Ground rules

- **No runtime dependencies.** The statusline runs on every render; it must stay fast and self-contained (pure Node).
- **Keep rendering pure.** All logic in `lib/statusline.mjs` is side-effect-free and unit-tested. I/O stays in `statusline.mjs` and `scripts/`.
- **Everything degrades gracefully.** Any field from the session JSON can be missing — never throw.
- **Sanitize external input.** Strings from stdin flow through `sanitize()` before rendering.

## Project layout

```
lib/statusline.mjs      pure rendering functions (exported, tested)
statusline.mjs          thin stdin → stdout entry point
scripts/config.mjs      shared settings/state logic
scripts/install.mjs     explicit enable
scripts/uninstall.mjs   remove + opt-out
scripts/ensure-statusline.mjs   SessionStart auto-enable hook
test/                   unit + integration tests
```

## Running tests

```
npm test
```

Uses Node's built-in test runner (`node --test`) — Node 18+ required. Integration tests run the scripts against an isolated temporary `HOME`, so they never touch your real `~/.claude`.

## Making a change

1. Add or update tests alongside your change — new gauges, formatting, or install behavior all deserve coverage.
2. Run `npm test` and make sure everything passes.
3. If you change the visible output, update the examples in `README.md`.
4. Add a `CHANGELOG.md` entry under an `Unreleased` heading.
5. Open a PR against `main`. CI must be green (tests on Node 18/20/22 + manifest validation).

## Commit style

Short, imperative, English (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`). One logical change per commit.
