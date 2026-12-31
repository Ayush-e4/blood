# Roadmap

One step at a time, in order. A step is finished when its check passes, not before.

- [x] **1. Try it on real apps.** Record and replay a bug in a React app, a Next.js app and a
  plain HTML app with full page loads.
  *Done when:* all three work, or we know exactly what stops them. Someone has also used the sample
  shop with a visible Chrome window.
  *Result:* all three work (React 19 with Vite 8, Next.js 16.5 in development, plain HTML). They are
  small apps made for this test. The visible window works too, but a script did the clicking, not a
  person.
- [x] **2. Make replays reliable.** Fix what step 1 finds, then control dates and timing. Random
  numbers are done, because Next.js needed them.
  *Done when:* each test bug repeats 20 times out of 20.
  *Result:* ten bugs, 20 out of 20 each on macOS. The test suite passed 66 times out of 66 on Linux.
- [ ] **3. Battle test, round 1.** Fix the two gaps found in step 2 (done), then record and replay real
  bugs in 20 popular open source apps of different kinds, in two batches of 10. The first batch is
  done, see [battle/README.md](battle/README.md). Use bugs that were already fixed: go back to the
  broken version of the app. Compare how the page ends up too, not only its errors. Run other
  people's code only in Docker containers that cannot reach our home folder or logins. Measure how
  often replays succeed, how much recording slows a page, replay time, file size and memory.
  *Done when:* every failure is fixed or listed as a known limit, and the measurements can be
  repeated with one command.
- [ ] **4. Make it easy to install.** One command, without needing Blood.
  *Done when:* someone new installs it and replays a file in under 2 minutes.
- [ ] **5. Launch.** A short video, a clear README and a post.
  *Done when:* it is posted and people can report problems.
- [ ] **6. Turn bugs into tests.** `relive test` repeats the steps on the live app to check that the
  bug is fixed.
  *Done when:* it fails on the broken sample shop and passes on a fixed one.

## Later

Not now, unless a step above proves one of these blocks normal apps.

- Server-sent events (WebSockets moved up: Next.js needs them to load in development)
- Extra tabs and file uploads
- Windows
- Editing and resending requests
- Hiding logins and keys automatically

### Battle test, later rounds

- **Round 2:** 30 apps, run automatically. Move on when at least 90% replay correctly.
- **Round 3:** 100 apps, repeated before each release. The success rate must not drop.

## How we work

1. One step at a time. Write a short plan first, then make small pull requests.
2. New ideas go under Later, not into the current step.
3. After three failed tries at the same problem, stop. Say what is wrong, then simplify it, skip it
   or change approach.
4. When the check passes, move on.
