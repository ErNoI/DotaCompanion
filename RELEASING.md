# Releasing a new version

Pushing a version tag (like `v1.1.0`) starts a build on GitHub. It makes the
installer and puts it in a **draft** release. You check the draft and publish
it. Players with the app installed get the update automatically.

## 1. Make sure everything is committed and works

```
git status
npm run lint
npm run typecheck
npm test
```

`git status` should say "nothing to commit, working tree clean".

## 2. Pick the version number

The current version is `"version"` in `package.json`.

| What changed                     | Command             | Example       |
| -------------------------------- | ------------------- | ------------- |
| Only bug fixes                   | `npm version patch` | 1.1.0 → 1.1.1 |
| New features                     | `npm version minor` | 1.1.0 → 1.2.0 |
| Big changes, a whole new version | `npm version major` | 1.1.0 → 2.0.0 |

## 3. Bump, tag and push (the commands you always forget)

```
npm version minor
git push --follow-tags
```

`npm version` does three things in one go:

1. Changes the version in `package.json` and `package-lock.json`
2. Makes a commit with the new version number as its message
3. Makes the tag, e.g. `v1.2.0`

`git push --follow-tags` pushes the commit **and** the tag. The tag starts the
build.

## 4. Wait for the build

Open **Actions** on GitHub and wait for the **Release** run to turn green
(about 5–10 minutes).

If it fails, see [When something goes wrong](#when-something-goes-wrong).

## 5. Publish the draft

1. Open **Releases** on GitHub.
2. Find the **draft** for the new version. Check that it has the files:
   - `DotaCompanion-x.y.z.Setup.exe` (the installer people download)
   - `DotaCompanion-x.y.z-full.nupkg` and `RELEASES` (used by automatic updates;
     leave them there)
3. Click **Edit** (the pencil), write what's new, and click **Publish release**.

> ⚠️ Don't use the **"Draft a new release"** button. It makes a second, empty
> release without the installer. Always edit the draft the build made.

Done. Installed apps check for updates every hour and install the new version
the next time they start.

---

## When something goes wrong

### The build failed

Open the failed run in **Actions** and look at which step is red.

- **`npm ci`** failed: `package-lock.json` doesn't match `package.json`. Run
  `npm ci` on your PC to see the error, fix it, commit, and redo the tag (below).
- **Check** failed: lint, typecheck or a test fails. Fix it, commit, and redo
  the tag.
- **Tag matches package.json version** failed: the tag and `package.json`
  have different numbers. This can't happen if you use `npm version`.

### Redo a tag

A tag points to one commit. If you fixed something after tagging, move the
tag to the new commit. Replace `v1.2.0` with your version.

```
# Delete the tag on your PC and on GitHub
git tag -d v1.2.0
git push origin :refs/tags/v1.2.0

# Commit your fix, then tag again and push
git push
git tag v1.2.0
git push origin v1.2.0
```

If a release for that version already exists on GitHub (draft or published),
delete it first: open it under **Releases** and click the trash icon.

### Useful commands

```
git tag                    # list all tags
git log --oneline -5       # the last 5 commits
git show v1.2.0 --stat     # which commit a tag points to
```

### Test build without releasing

In **Actions**, pick **Release** → **Run workflow**. It builds the installer
and attaches it to the run (under **Artifacts**) without making a release.
