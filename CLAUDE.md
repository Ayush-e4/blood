# relive

Records a bug in a local web app and replays it in a fresh Chrome. Written in Blood.

## Rules

- `ROADMAP.md` sets the order of work. Read it first, and do only the current step.
- No file over 300 lines. `scripts/check-lines.sh` enforces it; split files by job.
  Only `LICENSE` and `package.lock` are exempt.
- Never commit to `main`. Branch, open a pull request, wait for CI, then merge.
- One change per pull request, with tests in the same pull request.
- Run `sh scripts/check.sh` before every push.

## Layout

- `src/main.blood`: entry point only
- `src/cli/`: command line
- `src/<area>/`: one folder and one namespace (`relive.<area>`) per area
- `*_tests.blood`: tests, next to the code they cover
- `scripts/`: checks used locally and in CI
- `battle/`: records and replays bugs in real apps, in Docker. Not part of CI.

## Blood

- The version is pinned in `package.blood` and `.github/workflows/ci.yml`. Change both together.
- Look things up with `blood guide <topic>`; the language is pre-alpha and changes often.
- `caps` in `package.blood` limits what the program can touch. There is no `.Net`: Chrome is
  controlled through a private pipe, so relive never opens a port.
