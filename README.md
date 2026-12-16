# TikTok Mini Games · 0.2.0

[English](README.en.md)

在 OhMyGame 的通用项目中启用插件，直接对 Agent 说。

> 把当前游戏适配到 TikTok Mini Games，用原引擎构建，再用官方 DevTool 验证。

[Skill](skills/tiktok-minigame/SKILL.md) 会指导 Agent 修改游戏源码、接入海外 SDK、构建独立的小游戏目录，并针对这次改动验证。已有包可以直接排错。只想打包时说「沿用当前配置重新构建 TikTok 版」，只想检查时说「只检查这个导出目录，不改代码」。

## 构建与验证

- 优先复用项目已有的引擎任务。Creator 3.8 工程没有专用任务时，Agent 可使用随附的脚本调用本机编辑器，产物在 build/tiktok/本次批次/game。Unity 和 LayaAir 走各自的引擎导出流程。网页项目可以评估和迁移，不能将 Web ZIP 直接交付。
- 本地构建无需登录。使用 [TikTok DevTool](https://developers.tiktok.com/docs/en/debug-your-mini-game) 时，由你完成登录，在 Portal 授权测试账号，用手机扫 Client preview 码。告诉 Agent 实际发生的错误，便可针对问题修复和复测。插件不会自动上传、提审或发布。

## 0.2.0 测试范围

**已验证**　在 macOS 上用 Cocos Creator 3.8.8 构建了两个样例，一个是新建的 2D 项目，另一个沿用了已有工程配置和自定义 SDK。两个样例均通过 `@ttmg/cli` 0.5.6 的 5 项静态检查。SDK 回调测试使用了模拟数据。

**待验证**　尚未在 TikTok DevTool 中交互调试，也未在 iOS 或 Android 真机上验证启动、登录、广告、支付和回访奖励。Windows、Unity 和 LayaAir 的完整构建流程仍待实测。

## 项目配置

启用后即可使用，无需填写插件设置。Agent 会沿用游戏工程中的 TikTok 构建配置和定制 SDK。需要公开的游戏 ID 或 Client Key 时，优先从工程中确认。请勿提供密钥。

## 许可证

本插件采用 [MIT 许可证](LICENSE)。这是独立开发的社区插件。TikTok 商标归其权利人所有。
