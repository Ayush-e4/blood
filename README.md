# relive

Record a bug in your local web app, then replay it anywhere.

> "It works on my machine" is dead. Send the bug, not a screenshot.

```sh
relive record localhost:3000    # use your app until the bug happens, then close the tab
relive replay bug.relive        # watch it happen again, with your server off
```

One small program, written in [Blood](https://blood-lang.org). It runs on your computer, needs no
account, and never opens a network port. **Early and experimental.**

## How it works

`record` opens your app in a separate Chrome with an empty profile. It saves what you do, every
reply the page receives, any script errors (also those the page only logs) and what the page
showed last, all in one `.relive` file.

`replay` repeats those steps in a fresh Chrome and answers every request from the file. Whoever
opens it needs relive and Chrome, but not your server, database or code.

| Command | What it does |
|---|---|
| `relive record URL [FILE]` | Record a bug. The default file is `bug.relive`. |
| `relive replay [FILE]` | Replay it in a window. |
| `relive replay [FILE] --headless` | Replay without a window. The exit code says whether the bug happened again. |
| `relive show [FILE]` | List the steps, replies and errors in a file. |
| `relive doctor` | Check that Chrome works with relive. |

| Exit code | Meaning |
|---|---|
| 0 | Done. For `replay`: the bug happened again. |
| 1 | The replay ended differently. |
| 2 | The command line was wrong. |
| 3 | The recording has nothing to compare, so the replay proves nothing. |
| 4 | relive could not finish, for example because an element was not found. |

The bug happened again if there were the same script errors, pop-ups said the same, and the page ended
up the same. If a new error came after the last thing you did, that error is the bug: relive then lists
other differences on the page, but they do not change the exit code. An error that was already there
before is not new.

A recording may include logins and keys used in that session. Check it before posting it publicly.

## Build

You need [Blood](https://blood-lang.org) 0.0.28 and Google Chrome.

```sh
blood build relive.main -o build/relive
./build/relive doctor
```

Try it on the sample shop, which breaks when you apply the coupon `OLD`:

```sh
python3 examples/cart/server.py
./build/relive record localhost:3000
```

## Limits today

- Tested on macOS (Apple silicon) and Linux (x86-64), not on Windows
- Only script errors, pop-ups, text and form fields are compared, so wrong colors, images or layout are not
  detected
- The final page is not compared if the tab is closed within about a quarter of a second of the last
  step
- Going back to another site counts as something the user did, even if the page did it with a script
- Dates, time zones, languages and random numbers are not repeated inside workers
- Web components with a closed shadow root count as one element: a click inside is repeated at
  the same place, and typing inside is usually lost
- In rich text editors, text or files dropped with the mouse, pasted files, and undo or formatting from
  Chrome's own menu are not repeated. Shortcuts such as Cmd+B only work if the replay runs on the same
  kind of system as the recording.
- If something has another size in the replay, for example because of other fonts, a click on it is repeated
  at the same share of its width and height
- Dragging and clicks with the middle mouse button are not repeated
- Moving the mouse over something is only repeated if a click needs it, for example to open a menu. What
  is hidden by its size or by moving it out of sight, and not by `display`, `visibility` or `opacity`,
  does not count
- Frames that show another site are not recorded, and reach no server in a replay. Sandboxed
  frames get new random numbers
- WebSockets of workers and requests of shared workers are not repeated
- Replies that come piece by piece, such as the answer of a chat, are repeated piece by piece for `fetch`
  and server-sent events. `XMLHttpRequest` gets them as a whole at their end, or not at all if they never
  ended. While recording, pages, replies to workers and replies that tell their length are only shown once
  they are complete
- Server-sent events of workers, file uploads and extra tabs are not recorded
- Service workers are not installed, so bugs in offline modes and push messages cannot be recorded

## Contributing

Run `sh scripts/check.sh` before opening a pull request. The rules are in [CLAUDE.md](CLAUDE.md).

## License

Copyright (C) 2026 Ayush

relive is free software under the [GNU General Public License, version 3](LICENSE). You may use,
change and share it. If you share a changed version, you must share its source under the same
license. It comes with no warranty.
