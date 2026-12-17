# TikTok Mini Games · 0.3.0

[简体中文](README.md)

An OhMyGame v3 community plugin (`omg-plugin.json`) for adapting games to TikTok Mini Games (Native Runtime), detecting native exports, running official `ttmg check` diagnostics, and debugging in TikTok DevTool.

> Adapt this game to TikTok Mini Games, build with its engine and test it in TikTok DevTool.

The [Skill](skills/tiktok-minigame/SKILL.md) guides the Agent to integrate Native Runtime APIs in source, build a separate game directory and verify the requested changes. Existing exports can go directly to debugging. Ask for a build only or a read-only inspection to limit the scope.

## Install & enable

```sh
# Install from GitHub or the OhMyGame v3 Discover index
omg plugin add wan88888/tiktok-minigame

# Star in your game project to activate the bundled Skill
omg plugin star tiktok-minigame
```

You can also install from **Plugins › Discover** in the OhMyGame UI, or from a local folder (`omg plugin add ./tiktok-minigame` / `omg plugin dev ./tiktok-minigame`).

## Built-in commands

```sh
# Check local ttmg CLI availability, Cocos Creator version, and TikTok Mini Game build directories
omg tiktok-minigame status

# Sanity-check essential Native Runtime files and run official `ttmg check` (--mode ai for Creator, --mode unity for Unity)
omg tiktok-minigame check [folder] [--mode default|ai|unity]
```

If `ttmg` is installed at a custom path, configure it via CLI or the plugin Settings drawer:

```sh
omg plugin program tiktok-minigame ttmg /path/to/ttmg
```

## Build & verification

The Agent uses the project’s engine task first. For Creator 3.8 projects without one, the optional build helper invokes the local editor and outputs `build/tiktok/<batch>/game`. Use the engine exporters for Unity and LayaAir. Web projects require migration. A Web ZIP cannot be submitted directly.

No login is required for a local Creator build or `omg tiktok-minigame status`. Sign in to [TikTok DevTool](https://developers.tiktok.com/docs/en/debug-your-mini-game), authorize the test account in Developer Portal, then scan the Client preview QR code on a phone. Tell the Agent which action failed and share redacted diagnostics. There is no automatic upload, submission or publication.

## Test coverage

**Verified locally.** For 0.2.0 on macOS, Cocos Creator 3.8.8 built a new 2D sample and a sample with an existing project configuration and a customized SDK; both passed all five static checks in `@ttmg/cli` 0.5.6, and SDK callback tests used mock data. For 0.3.0, OhMyGame v3 manifest validation, installation/catalog loading, and automated tests covering `status` and `check` passed locally.

**Still unverified.** Interactive debugging in TikTok DevTool, live `@ttmg/cli` runs against a real project, and device tests on iOS and Android are pending (including startup, login, ads, payments and revisit rewards). Full builds on Windows and exports from Unity and LayaAir also remain untested.

## Project configuration

No secrets are required. `omg tiktok-minigame check` uses the local `@ttmg/cli` (`npm install -g @ttmg/cli`). The Agent reuses the game’s TikTok build configuration and SDK customizations and checks the project for a public game ID or Client Key when needed. Never provide secrets.

## License

This independent community plugin is available under the [MIT License](LICENSE). The TikTok trademark belongs to its respective owner.
