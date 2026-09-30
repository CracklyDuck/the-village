# The Village

A Fabric modpack for Minecraft, distributed with [packwiz](https://packwiz.infra.link/).
The installer sets up Fabric, creates a separate game folder, and keeps your
mods in sync with this repository.

Two versions are available:

| Pack | Minecraft | Mods | Notes |
|---|---|---|---|
| `latest` | 26.3 | 29 | The current Minecraft version. A few mods are missing because they have not updated yet. |
| `full` | 26.2 | 33 | One version behind, but the complete mod list. |

If you are unsure, pick **`latest`**. The main reason to pick `full` is Bobby
and Voxy, which extend render distance and have no 26.3 builds yet. Better
Mount HUD and Particle Rain are also `full`-only for now.

---

## Installing

**1. Download the installer**

[**Download the-village.bat**](https://CracklyDuck.github.io/the-village/the-village.bat)

Or, from PowerShell:

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/CracklyDuck/the-village/main/the-village.bat" -OutFile "$HOME\Downloads\the-village.bat"
```

> Your browser will probably warn you about downloading a `.bat` file, and
> Windows may show a SmartScreen prompt when you run it. That is expected for
> any batch file — choose **Keep** and then **More info → Run anyway**.

**2. Run it**

Double-click the file. It asks which version you want:

```
Which version of The Village do you want?

   [1] latest  -  Minecraft 26.3
   [2] full    -  Minecraft 26.2
```

Press Enter for `latest`, or type `2` for `full`.

**3. Open the Minecraft launcher**

The installer prints which profile to select, for example **The Village 26.3**.
Pick it in the launcher and play.

### Requirements

- Java, any version from 8 up. The installer checks this for you.
  Get it from [Adoptium](https://adoptium.net/) if you don't have it.
  (Minecraft itself needs Java 21, but the launcher supplies its own.)
- The official Minecraft launcher, already signed in.

### Updating

Run the installer again. It re-syncs your mods to whatever the pack currently
contains — adding, updating and removing as needed.

### A note on switching versions

Both packs install into the same folder, `%APPDATA%\.the-village`. That means
switching between `latest` and `full` re-syncs the mods, which is fine and
expected.

Your **worlds** are shared too, and that is not automatically safe. A world
created in 26.3 and then opened in 26.2 is a version downgrade; Minecraft will
warn you, and it can corrupt chunks. If you plan to play both versions, keep
separate worlds.

---

## Maintaining

Everything below is for whoever maintains the pack.

### Layout

```
the-village/
├── the-village.bat            installer; stays at repo root
├── README.md
├── .gitattributes             "* -text" - must stay ASCII, see below
├── .github/
│   ├── scripts/               notifier and pack verification
│   └── workflows/
├── full/                      26.2 pack root
└── latest/                    26.3 pack root
```

Each pack folder is a complete packwiz pack: `pack.toml`, `index.toml`,
`mods/`, `resourcepacks/`, `shaderpacks/`. The installer builds its URL as
`https://CracklyDuck.github.io/the-village/<variant>/pack.toml`, so a new
variant is just a new folder.

### Routine changes

Always run packwiz from inside a pack folder, not the repo root:

```powershell
cd full                          # or: cd latest
packwiz modrinth install <mod>   # add
packwiz remove <mod>             # remove
packwiz update <mod>             # update one
packwiz update --all             # update everything - see the Sodium note
packwiz refresh                  # always, before committing
```

`packwiz refresh` rewrites `index.toml` and the index hash in `pack.toml`.
Forgetting it publishes a pack whose hashes don't match its files, and every
player's install fails.

### Sodium is pinned on `full` — do not let it update

`full` is held at **Sodium 0.9.1** because 0.9.2 is incompatible with the Iris
build available for 26.2. `packwiz update --all` **will** bump it and break
shaders for everyone on that pack.

When updating `full`, either update mods individually, or decline the Sodium
update when prompted. Re-pin by editing `full/mods/sodium.pw.toml` directly:
version ID `2Yom1N68`.

The pin also holds back **Sodium add-ons** that require a newer Sodium.
Reese's Sodium Options 2.2.4 requires exactly Sodium 0.9.2, so `full` stays on
Reese's 2.2.3. Updating it would stop the game launching with a dependency
error. Before updating any Sodium add-on on `full`, check what Sodium version it
requires.

Iris declares `sodium: 0.9.x` in both 1.11.2 and 1.11.4, even though 1.11.2
broke with 0.9.2 in practice. The metadata can't tell you whether a newer Iris
fixed it. Only launching the game with shaders can.

`latest` is a different situation: 26.3 only ever had Sodium 0.9.2, paired with
a newer Iris that handles it. No pin there.

### Announcing updates to Discord

Notifications are opt-in. A normal push sends nothing.

Add a marker to the commit subject:

```
git commit -m "Bumped latest to 26.4 [notify]"            # red, required to join
git commit -m "Shader pack refresh [notify-optional]"     # green, optional
git commit -m "Fixed a typo"                              # silent
```

The announcement text is the subject with the marker removed, and the pack is
inferred from which folders the push touched. Pushing several commits at once
diffs across the whole range, so the marker commit does not need to be the one
that changed the files.

For full control — custom wording, or pinging `@everyone` — use
**Actions → Discord notify → Run workflow** instead. Push-triggered runs never
ping, so a commit message cannot alert the whole server by accident.

Needs a `DISCORD_WEBHOOK` repository secret.

### Pack verification

`.github/workflows/verify-packs.yml` runs on every push touching a pack and
checks that each pack's index hash is current, that every indexed file exists
and still matches its hash, and that nothing on disk is missing from the index.

Run it yourself before committing:

```powershell
node .github/scripts/verify-packs.js
```

This exists because the `full/` resource packs once vanished from disk
unnoticed; committing that would have broken resource packs for every player.

### `.gitattributes` must stay ASCII

It contains `* -text`, which stops Git rewriting line endings. It was once
saved as UTF-16 by PowerShell, which Git cannot parse, so the rule silently did
nothing.

PowerShell 5.1's `>` and `Set-Content` default to UTF-16 or ANSI. When writing
a config file any other tool has to read, pass `-Encoding utf8` explicitly.

### Things the installer deliberately does not do

- **Set `javaArgs`.** Writing it replaces the whole string, wiping the
  launcher's GC tuning and overriding any heap size a player chose. Memory is
  left to the launcher.
- **Launch Minecraft.** It prints which profile to pick and stops.
- **Use a separate game folder per variant.** All variants share
  `%APPDATA%\.the-village` by design.

### GitHub Pages lag

Pages takes a few minutes to rebuild after a push. Until it does, the installer
serves the previous version. During a rebuild `pack.toml` and `index.toml` can
briefly come from different builds, and since `pack.toml` carries the index
hash, a mismatch makes packwiz fail outright. If someone reports an install
error immediately after a push, retrying a minute later usually fixes it.
