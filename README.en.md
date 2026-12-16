# TikTok Mini Games · 0.2.0

[简体中文](README.md)

Enable the plugin in a general OhMyGame project and tell the Agent what you need.

> Adapt this game to TikTok Mini Games, build with its engine and test it in TikTok DevTool.

The [Skill](skills/tiktok-minigame/SKILL.md) guides the Agent to integrate Native Runtime APIs in source, build a separate game directory and verify the requested changes. Existing exports can go directly to debugging. Ask for a build only or a read-only inspection to limit the scope.

The Agent uses the project’s engine task first. For Creator 3.8 projects without one, the optional build helper invokes the local editor and outputs `build/tiktok/<batch>/game`. Use the engine exporters for Unity and LayaAir. Web projects require migration. A Web ZIP cannot be submitted directly.

No login is required for a local Creator build. Sign in to [TikTok DevTool](https://developers.tiktok.com/docs/en/debug-your-mini-game), authorize the test account in Developer Portal, then scan the Client preview QR code on a phone. Tell the Agent which action failed and share redacted diagnostics. There is no automatic upload, submission or publication.

## Test coverage for 0.2.0

**Verified locally.** On macOS, Cocos Creator 3.8.8 built a new 2D sample and a sample with an existing project configuration and a customized SDK. Both passed all five static checks in `@ttmg/cli` 0.5.6. SDK callback tests used mock data.

**Still unverified.** Interactive debugging in TikTok DevTool and device tests on iOS and Android are pending. This includes startup, login, ads, payments and revisit rewards. Full builds on Windows and exports from Unity and LayaAir also remain untested.

## Project configuration

Enable the plugin to get started. No plugin settings are required. The Agent reuses the game’s TikTok build configuration and SDK customizations and checks the project for a public game ID or Client Key when needed. Never provide secrets.

## License

This independent community plugin is available under the [MIT License](LICENSE). The TikTok trademark belongs to its respective owner.
