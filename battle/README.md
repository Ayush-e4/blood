# Battle test

Records real bugs in real apps, then replays each one 20 times without the app.

```sh
blood build relive.main -o build/relive
node battle/run.mjs                              # every app
node battle/run.mjs sample-cart --replays=5      # one app, fewer replays
```

You need Docker and Node 22 or newer. Results and recordings go to `build/battle/<app>/`.

## Results

First batch, 31 December 2026, on Linux with 12 processor cores. **All 200 replays showed the recorded
bug.** Two apps were tested at a time and the computer had other work to do, so the slowdowns are rough.

| App | Kind of app | Replays | Replay time | File | Memory | Page load | Recording adds |
|---|---|---|---|---|---|---|---|
| Aspire dashboard | Blazor | 20/20 | 1.2 s | 1.4 MB | 9 MB | 101 ms | 21 ms |
| Gitea | Go templates, Vue | 20/20 | 4.8 s | 4.1 MB | 20 MB | 69 ms | 46 ms |
| Kanboard | PHP, full page loads | 20/20 | 4.1 s | 3.3 MB | 18 MB | 75 ms | 50 ms |
| Keycloak | React, separate login page | 20/20 | 6.5 s | 11.8 MB | 41 MB | 215 ms | 82 ms |
| Livebook | Phoenix LiveView | 20/20 | 2.6 s | 3.4 MB | 19 MB | 129 ms | 67 ms |
| Mealie | Nuxt, Vuetify | 20/20 | 5.7 s | 4.7 MB | 22 MB | 701 ms | 118 ms |
| Memos | React, protobuf replies | 20/20 | 5.6 s | 9.3 MB | 36 MB | 125 ms | 70 ms |
| Qdrant | React | 20/20 | 2.3 s | 7.8 MB | 48 MB | 324 ms | 321 ms |
| Uptime Kuma | Vue, all data over Socket.IO | 20/20 | 8.6 s | 3.1 MB | 19 MB | 182 + 19 ms | 998 - 18 ms |
| Vault | Ember | 20/20 | 2.7 s | 10.1 MB | 48 MB | 486 ms | not clear, too much noise |

Uptime Kuma can be set up only once, so each of its visits had a new server (see `once` below).

What failed at first, and was fixed in relive:

| Found with | Problem |
|---|---|
| Livebook | Cookies set by the server were missing from the replay |
| Memos | Menus that open when the mouse button goes down were not recorded |
| Mealie, Uptime Kuma | Errors that the app catches and only logs did not count |
| Mealie | Forms sent with `FormData` never matched the recording |
| Uptime Kuma | Socket.IO addresses never matched the recording |
| Keycloak | On a busy computer, clicks came before the page had shown what it got |

## How it works

1. The app starts from its Docker image, in the version that has the bug.
2. `relive record` runs next to it. A script acts as the user, with real mouse and key events.
3. The recording must contain the bug, or the app counts as failed.
4. The user does the steps again and again for about 30 seconds, with and without relive by turns, to
   see how much recording slows the app down.
5. The app is removed. The recording is replayed in a container that has no network.

An app passes only if every replay exits 0. The run also prints how long recording and replaying take,
the size of the file and the most memory relive used, without Chrome.

## How much recording slows an app down

```
slowdown: load 14.7 ms + 2.6 ms (1.4 to 4.0), reactions (2) 2.3 ms + 0.2 ms (-0.5 to 0.8, so only noise)
```

- **load** is the time from opening the page until it stops changing. **reactions** is the time from
  each click or key until the page stops changing, added up. The number in brackets is how many
  actions changed the page. The page itself keeps the time, so the pauses in `user.mjs` do not count.
- The first number is without relive, the second is what recording adds. Both are medians.
- The range is where the true addition most likely is. If it includes 0, the difference is no larger
  than the noise. Other work on the computer makes the range wider.

Two Chromes are open side by side, started with the same flags. relive records one of them. They
visit the app by turns, each time like a first visit, with no cookies, storage or cache. The Chrome
without relive may use its cache during a visit, and relive turns the cache off. That is on purpose:
the user pays for it too.

Some steps work only once on a running app, such as its first setup. Such an app has `once: true`. It
gets a new server for every visit, set up by the same `prepare`. All of them start before the first
visit, so none is still starting while the time counts. The address stays the same: `servers.mjs`
leads it to the next server. Every server is visited only once, so it answers as slowly as after a
start. That is so with and without relive, but the times are not comparable with those of other apps.

Every visit is in `result.json`, with how busy the computer was. This part never makes an app fail. It
says "not measured" if the steps fail when repeated, or if the page never stops changing. It does not see
changes inside a canvas or an iframe, or changes that begin more than 0.3 seconds after the last one
without a request.

## What the apps can reach

The apps are other people's code, so they run apart from this computer. They have no internet and no
files from here, except the sample shop's own folder. The container that records and replays can only
read `battle/` and the relive program, and write to `build/battle/<app>/`.

## Adding an app

Copy `apps/sample-cart.mjs` and change it:

| Field | Meaning |
|---|---|
| `title`, `link` | The app, and the report of the bug |
| `image`, `env`, `command`, `port` | How to start the broken version |
| `path` | The page to open. Default: `/` |
| `prepare(url)` | Optional. Sets up the app before recording, such as creating a user |
| `steps(user)` | What the user does. See `user.mjs`. It is repeated on the same running app, unless `once` is set |
| `once` | Optional. `true` if the steps work only once on a running app |
| `bug` | Text that is among the errors or on the final page only when the bug happened |
