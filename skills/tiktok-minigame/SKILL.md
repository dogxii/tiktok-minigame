---
name: tiktok-minigame
description: 为海外 TikTok Mini Games（TikTok 小游戏、TTMinis.game）修改游戏源码、接入 SDK、调用引擎构建，并用官方 DevTool 验证和排错。Adapts and builds TikTok Native Runtime games and debugs them in TikTok DevTool.
---

# TikTok Mini Games

按用户的语言和要求直接执行。适配并构建时一次完成以下流程。已有包要验证就从第 3 步开始。只咨询、评估或检查时不改工程。只要求构建时保留现有玩法，不启动交互预览。只在用户要求时做迁移评估或生成报告。

## 1. 改源码，接入 TikTok

确认引擎版本、首场景、现有平台服务和构建任务。已有配置优先复用，只在影响结果且无法从项目判断时追问。新游戏先跑通首局。根据[接入说明](references/integration.md)在源码中接入海外 Native Runtime。使用 TTMinis.game 或官方 Unity SDK，把用户要求的能力绑定到真实游戏事件，保留其他平台分支。只复制封装、替换命名空间或改导出文件都不能算接入完成。

## 2. 用原引擎构建小游戏目录

优先使用项目已有的 TikTok 导出任务，按[引擎构建说明](references/build.md)生成独立的新目录。Creator 3.8 可直接使用随附脚本调用匹配的编辑器。无需账号即可在本地构建。可用插件内置命令 `omg tiktok-minigame status` 检查 `ttmg` 环境与项目中的小游戏构建目录，核对 `game.js`、`game.json`、`project.config.json` 是否齐全。不要打包网页 ZIP。构建失败就修首个实际错误并重试，不能拿旧包交付。

## 3. 用官方 TikTok DevTool 验证

在本次导出目录按[官方调试说明](https://developers.tiktok.com/docs/en/debug-your-mini-game)使用 `ttmg`。可直接运行插件内置命令 `omg tiktok-minigame check [folder] [--mode default|ai|unity]`：它会先做基础结构预检（非空 `game.js`、合法 JSON 的 `game.json` / `project.config.json`、排除根级网页 `index.html`），再调用官方 `ttmg check` 返回诊断（未安装时先查看 `omg tiktok-minigame status` 与安装提示）。用户要求验证或预览时，确认应用、登录和测试权限，启动 `ttmg dev`，检查当前目录、Console 和 Network。用 Client preview 真机验证首局和本次变更。遇到报错从实际日志定位，修源码后重新构建并复测。若只要求诊断则停在定位与建议。

最后只说改了什么、产物位置、实际验证结果及还差哪一步。缺账号、工具或设备时继续能做的工作，明确标出未验证项。静态检查、打开 DevTool、手机实测分别说明。需要报告时再生成。用户自行登录和扫码，不收集密钥。预览不授权上传、提审或发布。
