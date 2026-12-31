# Battle test

Records real bugs in real apps, then replays each one 20 times without the app.

```sh
blood build relive.main -o build/relive
node battle/run.mjs                              # every app
node battle/run.mjs sample-cart --replays=5      # one app, fewer replays
```

You need Docker and Node 22 or newer. Results and recordings go to `build/battle/<app>/`.

## How it works

1. The app starts from its Docker image, in the version that has the bug.
2. `relive record` runs next to it. A script acts as the user, with real mouse and key events.
3. The recording must contain the bug, or the app counts as failed.
4. The app is removed. The recording is replayed in a container that has no network.

An app passes only if every replay exits 0. The run also prints how long recording and replaying take,
the size of the file and the most memory relive used, without Chrome.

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
| `steps(user)` | What the user does. See `user.mjs` |
| `bug` | Text that is among the errors or on the final page only when the bug happened |
