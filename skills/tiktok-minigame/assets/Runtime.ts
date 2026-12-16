// Added to the isolated Creator copy only. The generated engine adapter owns
// the primary canvas, frame loop, audio engine, and touch dispatch.
import { assetManager, director, Director, game, Game, view, input, Input } from 'cc';
import * as sdk from './TikTok';
const marker = '[TikTok Native]';
const refresh = () => {
  const screen = sdk.viewport();
  if (screen.ok === false) {
    console.warn(marker, screen.reason);
    return;
  }
  const { width, height, safe, capsule } = screen.value;
  game.emit('tiktok-viewport', { width, height, safe, capsule, visible: view.getVisibleSize() });
};
if (sdk.supports('getSystemInfoSync') || sdk.supports('getWindowInfo')) {
  (game as Game & { tikTokMiniGames?: typeof sdk }).tikTokMiniGames = sdk;
  let hidden = false;
  const hide = sdk.listen('Hide', () => {
    hidden = true;
    game.emit('tiktok-suspend');
  });
  const show = sdk.listen('Show', (data) => {
    hidden = false;
    refresh();
    game.emit('tiktok-resume', data);
  });
  if (!hide.ok || !show.ok) console.warn(marker, 'lifecycle unsupported');
  game.on(Game.EVENT_HIDE, () => {
    if (!hide.ok) {
      hidden = true;
      game.emit('tiktok-suspend');
    }
  });
  game.on(Game.EVENT_SHOW, () => {
    if (!show.ok) {
      hidden = false;
      refresh();
      game.emit('tiktok-resume');
    }
  });
  director.once(Director.EVENT_AFTER_SCENE_LAUNCH, () => {
    refresh();
    game.emit('tiktok-launch', sdk.launch());
    console.log(marker, 'scene launched');
  });
  input.on(Input.EventType.TOUCH_START, (e) => {
    if (!hidden) game.emit('tiktok-touch', e.getUILocation());
  });
  // Drop only bundles explicitly owned by this integration, after use.
  game.on('tiktok-release-bundle', (name?: string) => {
    if (!name || ['main', 'internal', 'resources'].includes(name)) return;
    const bundle = assetManager.getBundle(name);
    if (bundle) {
      bundle.releaseAll();
      assetManager.removeBundle(bundle);
    }
  });
}
