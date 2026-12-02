# Changelog

All notable changes to TermGuru are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). Every version has a matching `vX.Y.Z` tag and GitHub release.

## [Unreleased]

## [0.5.0] - 2026-12-02

### Added

- `make` suggests targets after the first one too (`make up ci ca` → `cache`), skipping targets already on the line.
- `make` follows pattern rules that forward to another makefile, like `web.%:` running `$(MAKE) -C apps/web $*`: `web.…` appears as a row, and `make web.` lists `apps/web`'s targets as `web.build`, `web.test`, ….
- `make -C dir` lists the targets of `dir`'s makefile. Target descriptions also come from included makefiles and `# @command name  description` comments.

## [0.4.0] - 2026-11-25

### Added

- A ⏎ row on top of the popup runs the line as typed. It shows once the word at the cursor is finished: after a space, when the word matches a suggestion exactly, or after a `/` in a path. `make cu`, ↓ to `cu.p`, Return, Return runs `make cu.p`. Tab on the row still inserts the suggestion below it, and ↓ Return picks that suggestion. Clicking the row runs the line too (needs the Accessibility permission).

### Fixed

- Return after an accepted suggestion no longer inserts a longer history line instead of running the command.
- bash: after Return inserted a suggestion, the next key acted on the suggestions for the line before it, so a second Return could insert `cu.cu.p`.

## [0.3.3] - 2026-11-16

### Changed

- ↑ with the top suggestion selected closes the popup and goes to the shell's history (or its prefix search binding), so `git pull` ↑ ↑ walks matching commands again.
- Lines recalled from history with ↑/↓ no longer open the popup; it opens once you edit the line.
- Esc hides the popup until the line text changes, instead of until the cursor reaches another word.

## [0.3.2] - 2026-11-12

### Added

- MIT License.

### Changed

- Multi-word `make` targets use a dot instead of a dash: `make install.replace`, `make reset.accessibility`, `make test.unit`, `make test.integration` and `make release.dry.run`.

## [0.3.1] - 2026-11-11

### Added

- Command names, aliases, files and folders show icons from the MIT-licensed Material Icon Theme: tool logos for `docker`, `git`, `node`, `python3`, `cargo` and any other tool the theme has a logo for, and named folder icons such as `src/`, `docs/` and `.github/`. Light appearance uses the theme's light variants. Commands with no logo show their spec's own icon.
- `tgr complete --icons` prints the icon each row gets.
- `tgr status` shows whether the popup is visible.

### Fixed

- The popup no longer opens over a running command when a whole line arrives at once (an IDE plugin running a command, a paste ending in Return). It stayed on screen and ignored every key until the command finished.

## [0.3.0] - 2026-11-11

### Added

- Icons in the popup: the spec's own emoji, `fig://icon` types and `fig://template` color badges, and file-type icons for files and folders. Icons that specs load from the web are never fetched.
- The description can sit below the list instead of beside it: **Settings › General › Description panel**, or ⌘I while the popup shows (saved; needs the Accessibility permission).
- `cd`, `pushd` and other folder lists suggest `../`, `../../` and up to five parent levels, each with the folder it leads to.
- Spec support for `exclusiveOn` and `dependsOn` (conflicting options disappear, dependent ones wait for their option), generator `trigger` and `cache` (`ttl`, `stale-while-revalidate`), `filterTemplateSuggestions`, and the `help` and `history` templates.

### Changed

- Generators keep their results for the spec's own cache lifetime instead of a fixed 5 seconds, and generators with a `trigger` re-run only when it fires.
- Tab with no popup is documented: the shell's own completion (compinit, fzf-tab, bash's `complete`) runs.

## [0.2.4] - 2026-11-11

### Fixed

- The word after a redirection (`>`, `>>`, `>|`, `<`, `<>`, `&>`, `2>` and the like) lists files instead of the command's options, with or without a space before it. Heredocs, here-strings and fd copies such as `2>&1` get no suggestions, and the redirection no longer hides the command's own completions: `make 2>&1 -` lists `make` options again.
- zsh in vi mode: Esc hides the popup and enters command mode in one press, the popup hides in command mode, and Esc acts after 100 ms instead of 400 ms while the popup shows when `KEYTIMEOUT` is at its default. A custom `KEYTIMEOUT` or Esc binding is kept.
- bash in vi mode (`set -o vi`): the popup works in insert mode, and Esc hides it and enters movement mode.

## [0.2.3] - 2026-11-10

### Fixed

- The app's Diagnostics tab no longer reports "tgr not on PATH" when new shells get `~/.local/bin` from the TermGuru line; the app itself runs with macOS's bare `PATH`.

## [0.2.2] - 2026-11-10

### Fixed

- No autocomplete and no `tgr` command when `~/.local/bin` is not on `PATH`, as on a stock Mac: the shell line now adds it. Run `Scripts/install.sh` or `tgr install` to update the line in `~/.zshrc` and `~/.bashrc`.

## [0.2.1] - 2026-11-10

### Added

- Your own completion specs: drop `<command>.js` into `~/.config/term-guru/specs` and run `tgr rescan`. They override the bundled ones.
- `Resources/custom-specs` for hand-written specs that ship with TermGuru.
- Completions for `tgr` itself, generated from the CLI at build time, including shell names for `tgr init` and alias names for `tgr alias rm`.
- `tgr specs --source` shows which directory each spec loads from; `tgr alias list --names` prints only names.

## [0.2.0] - 2026-11-10

### Added

- Updates from release tags: the app checks for a newer `vX.Y.Z` tag, offers **Update to X.Y.Z…** in the menu bar, then fetches the source, rebuilds, reinstalls and restarts. `tgr update` does the same from a terminal.
- **Settings › General › Updates** with a switch for the automatic check and a *Check Now* button.
- `tgr doctor` reports when a newer release is available.

### Changed

- `make update` runs `tgr update` instead of `git pull`.

## [0.1.2] - 2026-11-10

### Added

- App icon, generated by `make icon` from `Scripts/make-icon.swift`.

### Changed

- Menu bar icon matches the app icon instead of the `</>` symbol.

## [0.1.1] - 2026-11-10

### Fixed

- Build failed on machines with only the Command Line Tools (no Xcode) on the macOS 27 SDK.

### Added

- `Makefile` with shortcuts for building, installing, restarting, testing and releasing.

### Changed

- Return inserts the highlighted suggestion without pressing ↑/↓ first. It still runs the line as typed when the current word is empty or already complete.

## [0.1.0] - 2026-11-10

### Added

- Autocomplete popup at the terminal caret with a Liquid Glass list and description panel.
- zsh and bash 4+ integration: Tab inserts, ↑/↓ select, Esc hides.
- Suggestions from Fig completion specs (subcommands, options, arguments, generators) mixed with aliases, shell history, PATH commands and files.
- JetBrains caret plugin for PhpStorm, IntelliJ IDEA and other JetBrains IDEs; Accessibility-based caret lookup for other terminals.
- Setting for Return on a selected suggestion: insert it or run it. ⌘Return always runs it.
- `tgr` CLI: `doctor`, `rescan`, `alias`, `install`, `uninstall`, `settings`, `status`, `start`, `stop`, `restart`, `logs`, `specs`, `complete`.
- Settings window (General, Aliases, Diagnostics) and menu bar item.

[Unreleased]: https://github.com/MasterRO94/term-guru/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/MasterRO94/term-guru/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/MasterRO94/term-guru/compare/v0.3.3...v0.4.0
[0.3.3]: https://github.com/MasterRO94/term-guru/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/MasterRO94/term-guru/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/MasterRO94/term-guru/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/MasterRO94/term-guru/compare/v0.2.4...v0.3.0
[0.2.4]: https://github.com/MasterRO94/term-guru/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/MasterRO94/term-guru/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/MasterRO94/term-guru/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/MasterRO94/term-guru/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/MasterRO94/term-guru/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/MasterRO94/term-guru/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/MasterRO94/term-guru/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/MasterRO94/term-guru/releases/tag/v0.1.0
