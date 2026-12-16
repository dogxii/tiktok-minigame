# 把平台能力接到游戏事件

海外小游戏在 Native Runtime 中运行。先查[当前 SDK](https://developers.tiktok.com/docs/en/mini-games-sdk-overview)和目标版本的能力支持。JavaScript 使用运行时提供的 TTMinis.game。不要加载 HTML5 的 minis.js 或国内平台业务 SDK。没有支持、用户拒绝、离线或超时都要让玩家能继续或重试。

## 启动与输入

优先沿用项目的平台服务。Creator 由引擎适配器初始化首个 Canvas、WebGL、触控和主循环。屏幕布局同时检查可见区、安全区、菜单和像素比。避免重复绑定输入或重复创建主画布。进入后台时保存游戏并暂停，恢复时只继续原本在播放的音频。场景退出时移除监听，只释放自己拥有的资源。

随附的 assets/TikTok.ts 是可选的 TypeScript 调用示例，assets/Runtime.ts 供 Creator 使用。构建脚本只在临时工程注入这两个文件。对于该路径，在受维护的游戏代码中按实际需要为 game.tikTokMiniGames 声明局部类型，在首个可操作界面绑定完输入后调用一次。其他平台没有该对象，保留各自的逻辑。

~~~ts
import { game } from 'cc';
type TikTok = { playable(): Promise<{ ok: boolean }> };
const platform = () => (game as typeof game & { tikTokMiniGames?: TikTok }).tikTokMiniGames;

export async function onFirstPlayable() {
  const result = await platform()?.playable();
  if (result && !result.ok) console.warn('TikTok playable signal failed');
}
~~~

在真实首屏调用 onFirstPlayable。该示例使用 [reportScene](https://developers.tiktok.com/docs/en/mini-games-sdk-analytics) 的 sceneId 9999。已有上报逻辑只保留一个。按需用 tiktok-viewport、tiktok-suspend、tiktok-resume 事件。老项目可复用 tiktok-minigame/sdk/ 中定制的桥接代码。已有自建接入时保留原构建流程，避免额外注入。

## 只接入本次需要的功能

- [登录和资料](https://developers.tiktok.com/docs/en/mini-games-sdk-login)用 login 获取授权码。用户主动操作后才用 profile 请求资料授权。交由业务服务器交换凭证。不要在游戏中保存密钥。
- [本地存档](https://developers.tiktok.com/docs/en/mini-games-sdk-storage)在真实保存点调用 save，启动时 restore，检查版本和损坏恢复。网络及远程资源使用可信 HTTPS 域名，处理失败重试。[分享](https://developers.tiktok.com/docs/en/mini-games-sdk-sharing)需校验回流参数。
- [广告](https://developers.tiktok.com/docs/en/mini-games-sdk-iaa)在真实入口调用 ad。激励视频只有完整观看返回 ok 且 value.completed 为 true 才能触发幂等发奖，测试提前关闭、重复点击和无填充。插屏不发奖。
- [内购](https://developers.tiktok.com/docs/en/in-app-purchases)用真实后端预订单及验单服务。pay 的 ok 表示完成查询，发货必须以服务端已支付状态为准。断线后对账并防止重复发货。
- [回访奖励](https://developers.tiktok.com/docs/en/mini-games-revisit-rewards)在身份就绪后绑定一次 watchRevisit，启动和回前台查询，后端只对新发放返回 GRANTED_NOW。仅新发放通知平台。用已存在的 Portal 代码版本 Preview 码核对任务配置，本地 ttmg dev 不加载该配置。真实回访进入线上版本，不能用模拟回调认定线上通过。

检查每个 Result 的 ok。缺广告位、后端或权限就明确列出该项，不能捏造账号、服务或成功结果。
