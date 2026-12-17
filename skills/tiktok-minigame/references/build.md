# 引擎导出与验证

## Cocos Creator 3.8

阅读项目当前的正式构建任务，使用 package.json 指定版本的 Creator。按 [TikTok 官方 Cocos 指南](https://developers.tiktok.com/docs/en/build-mini-games-with-cocos)使用内置 ByteDance Mini Game 目标生成引擎基础文件。游戏身份、API、调试和发布使用海外 TikTok。不要沿用抖音 App ID。保留原目标输出，使用新的 TikTok 目录。

已有 TikTok 构建命令就直接复用。没有专用任务时可用本 Skill 自带的 Node 脚本。将 SKILL_DIR 替换为本文件所属 Skill 的根目录，PROJECT 替换为可信 Creator 工程目录。下面的参数属于本脚本。

~~~sh
node "SKILL_DIR/scripts/build-cocos.mjs" "PROJECT"
~~~

脚本在独立副本中调用 Creator，成功后只返回本次产物位置和必要提醒。默认查找匹配版本的编辑器。找不到时由 Agent 定位并传入 --creator，接受 macOS 应用包或编辑器可执行路径。多场景时按已知启动场景指定 --scene，值为工程相对路径或 UUID。已有导出的同目标 Creator 任务 JSON 可传 --config，使用工程相对路径。仅以 --app-id 传入已确认的公开 TikTok 游戏 ID。已有平台层随源码编译时加 --project-sdk 跳过示例注入。

保留工程内已有的 `tiktok-minigame/build.json` 与 `tiktok-minigame/sdk/`。脚本可读取已有场景、方向、远端地址和定制模板。自定义模板、插件和路径别名优先走项目原任务。分包在 Creator Bundle Config 中配置，检查 subpackages 的实际根目录和首场景加载。远端数据单独存放，不能远程加载可执行代码。仅检查已有包时直接使用用户指定的目录。

## 其他引擎

- [Unity](https://developers.tiktok.com/docs/en/build-mini-games-with-unity)使用匹配的官方 TikTok Unity SDK 和 WebGL 模块，复用项目构建脚本或 TikTokGame → Build Minigame，检查导出的 tt-minigame。普通 WebGL 目录不能直接交付。
- [LayaAir](https://developers.tiktok.com/docs/en/mini-games-technical-overview)按当前版本支持的小游戏导出路线构建，保留引擎适配器并在业务层接入 TTMinis.game。
- [Web、Canvas、WebGL](https://developers.tiktok.com/docs/en/migrate-from-html-to-native-runtime)保留玩法和数据逻辑，改造浏览器启动、DOM、输入、渲染、存储、音频和网络，再走受支持的 Native Runtime 路线。只有网页产物时说明所需源工程，不能改名或压缩冒充原生包。

## TikTok DevTool

在小游戏导出根目录使用官方 `@ttmg/cli`，或直接调用本插件内置的 OhMyGame v3 命令：

~~~sh
omg tiktok-minigame status
omg tiktok-minigame check build/tiktok/<batch>/game --mode ai    # Creator 用 ai，Unity 用 unity
~~~

`omg tiktok-minigame check` 会先校验基础入口文件（非空 `game.js`、合法 JSON 的 `game.json` 与 `project.config.json`、拦截根级 `index.html` 网页包），再运行官方 `ttmg check`。若需直接运行 CLI，请先读取 `ttmg check --help` 及 `ttmg dev --help` 后使用支持的选项（Creator 可用 `ttmg check --ai`，Unity 可用 `ttmg check --unity`）。排查实际诊断，核对[当前包体与开发配置](https://developers.tiktok.com/docs/en/debug-your-mini-game)。没有 CLI 时可先检查构建产物和日志，并按[快速入门](https://developers.tiktok.com/docs/en/mini-games-quickstart)引导安装（自定义 CLI 路径可用 `omg plugin program tiktok-minigame ttmg <path>`）。

用户要求调试时，核对 project.config.json 的 appid 与 Portal 游戏 ID，由用户本人执行 ttmg login。使用已确认的公开 Client Key 替换 CLIENT_KEY，在导出目录运行以下命令。

~~~sh
ttmg dev --client-key CLIENT_KEY
~~~

检查预检、Console、Network 和首场景。先在 Portal 给手机测试账号授权，再扫 DevTool 的 Client preview 码。已有会话直接复用。终端 Client preview 会话在帮助支持时可用 ttmg dev logs 读取错误。围绕用户本次改动实测，成功就结束。不要把本地检查推断成真机结果，也不要为获取二维码上传代码。
