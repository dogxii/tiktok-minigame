# TikTok Mini Games · 0.3.0

[English](README.en.md)

适用于 OhMyGame v3（根目录清单 `omg-plugin.json`）。安装并在游戏项目中启用插件后，即可通过内置命令检测环境并运行 `ttmg check`，或直接向 Agent 描述需求。

> 把当前游戏适配到 TikTok Mini Games，用原引擎构建，再用官方 DevTool 验证。

[Skill](skills/tiktok-minigame/SKILL.md) 会指导 Agent 修改游戏源码、接入海外 SDK、构建独立的小游戏目录，并针对这次改动验证。已有包可以直接排错。只想打包时说「沿用当前配置重新构建 TikTok 版」，只想检查时说「只检查这个导出目录，不改代码」。

## 安装与启用

```sh
# 从 GitHub 或 v3 插件市场安装
omg plugin add wan88888/tiktok-minigame

# 在游戏项目中星标以激活随附的 Skill
omg plugin star tiktok-minigame
```

也可以在 OhMyGame 界面的 **Plugins › Discover** 中搜索安装，或从本机目录安装（`omg plugin add ./tiktok-minigame` / `omg plugin dev ./tiktok-minigame`）。

## 内置命令

```sh
# 检查本机 ttmg CLI 状态，并扫描项目中的 TikTok 小游戏构建目录与 Creator 版本
omg tiktok-minigame status

# 做基础结构预检并运行官方 ttmg check（Creator 可加 --mode ai，Unity 可加 --mode unity）
omg tiktok-minigame check [folder] [--mode default|ai|unity]
```

如果 `ttmg` 安装在非默认位置，可用以下命令指定路径（或在插件 Settings 抽屉中设置）：

```sh
omg plugin program tiktok-minigame ttmg /path/to/ttmg
```

## 构建与验证

- 优先复用项目已有的引擎任务。Creator 3.8 工程没有专用任务时，Agent 可使用随附的脚本调用本机编辑器，产物在 `build/tiktok/本次批次/game`。Unity 和 LayaAir 走各自的引擎导出流程。网页项目可以评估和迁移，不能将 Web ZIP 直接交付。
- 本地构建与 `status` 无需登录。使用 [TikTok DevTool](https://developers.tiktok.com/docs/en/debug-your-mini-game) 时，由你完成登录，在 Portal 授权测试账号，用手机扫 Client preview 码。告诉 Agent 实际发生的错误，便可针对问题修复和复测。插件不会自动上传、提审或发布。

## 测试范围

**已验证**　v0.2.0 在 macOS 上用 Cocos Creator 3.8.8 构建了两个样例（新建 2D 项目与沿用已有配置/自定义 SDK 项目），均通过 `@ttmg/cli` 0.5.6 的 5 项静态检查；SDK 回调测试使用模拟数据。v0.3.0 完成了 OhMyGame v3 引擎清单校验、安装加载验证，以及 `status` 与 `check` 的自动化模拟测试。

**待验证**　尚未在 TikTok DevTool 中交互调试，也未在 iOS 或 Android 真机上验证启动、登录、广告、支付和回访奖励。Windows、Unity 和 LayaAir 的完整构建流程以及真实 `@ttmg/cli` 在线执行仍待实测。

## 项目配置

启用后即可使用，无需填写密钥。`check` 命令依赖本机已安装的 `@ttmg/cli`（`npm install -g @ttmg/cli`）。Agent 会沿用游戏工程中的 TikTok 构建配置和定制 SDK。需要公开的游戏 ID 或 Client Key 时，优先从工程中确认。请勿提供密钥。

## 许可证

本插件采用 [MIT 许可证](LICENSE)。这是独立开发的社区插件。TikTok 商标归其权利人所有。
