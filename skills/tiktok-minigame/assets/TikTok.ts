// TikTok Mini Games Native Runtime. No external SDK, credentials or network defaults.
// Import this file from game code. Connect trusted operations to your own server.
declare const TTMinis: { game: any };
type Failure = { ok: false; reason: string };
export type Result<T = any> = { ok: true; value: T } | Failure;
const fail = (reason: string): Failure => ({ ok: false, reason });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const error = (e: any) => fail(String(e?.errMsg || e?.message || e?.errCode || 'failed'));
type Handler = (data: any) => void;
type Call = (callbacks: { success: Handler; fail: Handler }) => any;

export function supports(name: string): boolean {
  try {
    if (typeof TTMinis === 'undefined' || typeof TTMinis.game?.[name] !== 'function') return false;
    // DevTool recommends testing the callable directly for the first playable signal.
    if (name === 'reportScene') return true;
    return typeof TTMinis.game.canIUse !== 'function' || !!TTMinis.game.canIUse(name);
  } catch {
    return false;
  }
}
function sync<T>(name: string, run: () => T): Result<T> {
  if (!supports(name)) return fail('unsupported:' + name);
  try {
    return ok(run());
  } catch (e) {
    return error(e);
  }
}
// Timeout is a local UI fallback, never proof of failure of a payment or grant.
function invoke(name: string, run: Call, wait = 30000): Promise<Result> {
  if (!supports(name)) return Promise.resolve(fail('unsupported:' + name));
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: Result) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        resolve(r);
      }
    };
    const timer = setTimeout(() => finish(fail('timeout:' + name)), wait);
    try {
      run({ success: (v) => finish(ok(v)), fail: (e) => finish(error(e)) });
    } catch (e) {
      finish(error(e));
    }
  });
}
export async function login(): Promise<Result> {
  const r = await invoke('login', (cb) => TTMinis.game.login(cb));
  return r.ok && !r.value?.code ? fail('no-code') : r;
}
export async function profile(exchange: (code: string) => Promise<unknown>): Promise<Result> {
  // Explicit user gesture only. Never exchange client secrets on device.
  const r = await invoke(
    'authorize',
    (cb) => TTMinis.game.authorize({ scope: 'user.info.basic', ...cb }),
    120000,
  );
  if (!r.ok) return r;
  if (!r.value?.code) return fail('no-code');
  try {
    return ok(await exchange(r.value.code));
  } catch (e) {
    return error(e);
  }
}
export const share = (query = '') =>
  invoke('shareAppMessage', (cb) => TTMinis.game.shareAppMessage({ query, ...cb }), 120000);
export const event = (eventName: string, params: Record<string, string> = {}) =>
  invoke('reportEvent', (cb) => TTMinis.game.reportEvent({ eventName, params, ...cb }));
let ready: Promise<Result> | undefined;
// Invoke once from the real playable screen after input is enabled.
export function playable() {
  return (
    ready ||
    (ready = invoke('reportScene', (cb) =>
      TTMinis.game.reportScene({ sceneId: 9999, success: cb.success, fail: cb.fail }),
    ))
  );
}
export const launch = () => sync('getLaunchOptionsSync', () => TTMinis.game.getLaunchOptionsSync());
export const entry = () => sync('getEnterOptionsSync', () => TTMinis.game.getEnterOptionsSync());
export function viewport() {
  const info = sync('getWindowInfo', () => TTMinis.game.getWindowInfo());
  const fallback = info.ok ? info : sync('getSystemInfoSync', () => TTMinis.game.getSystemInfoSync());
  if (!fallback.ok) return fallback;
  const v = fallback.value;
  if (!v?.windowWidth || !v.windowHeight) return fail('no-screen');
  const rect = sync('getMenuButtonBoundingClientRect', () => TTMinis.game.getMenuButtonBoundingClientRect());
  return ok({
    width: v.windowWidth,
    height: v.windowHeight,
    dpr: v.pixelRatio || 1,
    safe: v.safeArea || null,
    capsule: rect.ok ? rect.value : null,
  });
}
// Cocos owns the first canvas and WebGL context. Only use this for auxiliary drawing.
export function surface(kind: '2d' | 'webgl', width: number, height: number) {
  return sync('createCanvas', () => {
    const canvas = TTMinis.game.createCanvas();
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext(kind);
    if (!context) throw Error('context-unavailable');
    return { canvas, context };
  });
}
export function listen(
  kind: 'Show' | 'Hide' | 'TouchStart' | 'TouchMove' | 'TouchEnd' | 'TouchCancel',
  fn: Handler,
) {
  const on = 'on' + kind,
    off = 'off' + kind;
  if (!supports(off)) return fail('unsupported:' + off);
  return sync(on, () => {
    TTMinis.game[on](fn);
    return () => sync(off, () => TTMinis.game[off](fn));
  });
}
export function audio(src: string) {
  return sync('createInnerAudioContext', () => {
    const a = TTMinis.game.createInnerAudioContext();
    let resume = false,
      playing = false;
    try {
      a.onPlay(() => (playing = true));
      const stopped = () => (playing = false);
      a.onPause(stopped);
      a.onStop(stopped);
      a.onEnded(stopped);
      a.onError(stopped);
    } catch (e) {
      a?.destroy?.();
      throw e;
    }
    const hide = listen('Hide', () => {
      if (playing) {
        try {
          a.pause();
          resume = true;
        } catch {
          resume = false;
        }
      }
    });
    const show = listen('Show', () => {
      if (resume) {
        resume = false;
        try {
          a.play();
        } catch {
          playing = false;
        }
      }
    });
    let disposed = false;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      if (hide.ok) hide.value();
      if (show.ok) show.value();
      try {
        a.destroy();
      } catch {
        /* Already torn down by the runtime. */
      }
    };
    if (!show.ok || !hide.ok) {
      dispose();
      throw Error('audio-lifecycle');
    }
    try {
      a.src = src;
    } catch (e) {
      dispose();
      throw e;
    }
    return { context: a, dispose };
  });
}
export const save = (key: string, data: unknown, version = 1) =>
  sync('setStorageSync', () => {
    if (data === undefined) throw Error('empty-save');
    TTMinis.game.setStorageSync(key, JSON.stringify({ version, data }));
  });
export function restore(key: string, version = 1) {
  return sync('getStorageSync', () => {
    const raw = TTMinis.game.getStorageSync(key);
    if (!raw) throw Error('missing-save');
    const r = JSON.parse(raw);
    if (r.version !== version || !('data' in r)) throw Error('save-schema');
    return r.data;
  });
}
export const files = () => sync('getFileSystemManager', () => TTMinis.game.getFileSystemManager());
export const readText = (filePath: string) =>
  invoke('getFileSystemManager', (cb) =>
    TTMinis.game.getFileSystemManager().readFile({ filePath, encoding: 'utf8', ...cb }),
  );
export function writeText(name: string, data: string) {
  if (!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)?$/.test(name)) return Promise.resolve(fail('filename'));
  return invoke('getFileSystemManager', (cb) => {
    const root = TTMinis.game.env?.USER_DATA_PATH;
    if (!root) throw Error('no-user-path');
    TTMinis.game
      .getFileSystemManager()
      .writeFile({ filePath: root + '/' + name, data, encoding: 'utf8', ...cb });
  });
}
const secure = (url: string) => /^https:\/\/[^\s/@]+(?:\/|$)/i.test(url);
export async function request(
  url: string,
  method: 'GET' | 'POST' = 'GET',
  data?: object,
  header?: Record<string, string>,
) {
  if (!secure(url)) return fail('https-required');
  const r = await invoke('request', (cb) => TTMinis.game.request({ url, method, data, header, ...cb }));
  if (r.ok && r.value?.statusCode !== undefined && !(r.value?.statusCode >= 200 && r.value.statusCode < 300))
    return fail('http:' + r.value?.statusCode);
  return r;
}
export async function download(url: string) {
  if (!secure(url) || /\.(?:[mc]?js|wasm)(?:[?#]|$)/i.test(url)) return fail('invalid-asset-url');
  const r = await invoke('downloadFile', (cb) => TTMinis.game.downloadFile({ url, ...cb }), 120000);
  if (r.ok && (r.value?.statusCode !== 200 || !r.value.tempFilePath)) return fail('download-failed');
  return r;
}
export const loadPackage = (name: string) =>
  invoke('loadSubpackage', (cb) => TTMinis.game.loadSubpackage({ name, ...cb }), 120000);

// These methods never grant currency, rewards or entitlements.
let showing = false;
export async function ad(kind: 'rewarded' | 'interstitial', adUnitId: string): Promise<Result> {
  if (!adUnitId || showing) return fail('unconfigured-or-busy');
  const rewarded = kind === 'rewarded';
  const name = rewarded ? 'createRewardedVideoAd' : 'createInterstitialAd';
  if (!supports(name)) return fail('unsupported:' + name);
  showing = true;
  return new Promise((resolve) => {
    let instance: any,
      done = false;
    const finish = (r: Result) => {
      if (done) return;
      done = true;
      showing = false;
      clearTimeout(timer);
      try {
        instance?.offClose(close);
      } catch {}
      try {
        instance?.offError(reject);
      } catch {}
      resolve(r);
    };
    const reject = (e: any) => finish(error(e));
    const close = (r: any) =>
      finish(rewarded && r?.isEnded !== true ? fail('incomplete') : ok({ completed: rewarded }));
    const timer = setTimeout(() => finish(fail('ad-timeout')), 180000);
    try {
      instance = rewarded
        ? TTMinis.game.createRewardedVideoAd({ adUnitId })
        : TTMinis.game.createInterstitialAd({ adUnitId });
      instance.onError(reject);
      instance.onClose(close);
      Promise.resolve(instance.show()).catch(reject);
    } catch (e) {
      reject(e);
    }
  });
}
const paying = new Set<string>();
export async function pay(orderId: string, verify: (id: string) => Promise<unknown>): Promise<Result> {
  if (!orderId || paying.has(orderId)) return fail('invalid-or-busy-order');
  paying.add(orderId);
  try {
    const receipt = await invoke('pay', (cb) => TTMinis.game.pay({ trade_order_id: orderId, ...cb }), 180000);
    if (receipt.ok === false && receipt.reason.startsWith('unsupported:')) return receipt;
    // Reconcile cancellations, timeouts and success with the same server order.
    const status = await verify(orderId);
    return ok({ status, clientReportedSuccess: receipt.ok });
  } catch (e) {
    return error(e);
  } finally {
    paying.delete(orderId);
  }
}
type Grant = (rewardScene: string) => Promise<'GRANTED_NOW' | 'ALREADY_GRANTED' | 'DENIED'>;
let checking = false;
export async function revisit(grant: Grant): Promise<Result> {
  if (checking) return fail('busy');
  if (
    typeof TTMinis === 'undefined' ||
    typeof TTMinis.game?.canIUse !== 'function' ||
    !supports('getRevisitMissionReward') ||
    !supports('reportMissionRewardGranted')
  )
    return fail('unsupported:revisit');
  checking = true;
  try {
    const r = await invoke('getRevisitMissionReward', (cb) => TTMinis.game.getRevisitMissionReward(cb));
    if (!r.ok) return r;
    if (r.value?.canReceiveReward !== true) return ok({ granted: false });
    const scene = r.value.rewardScene;
    if (scene !== 'REVISIT_EDUCATION' && scene !== 'ADD_TO_DESKTOP') return fail('unknown-reward-scene');
    const status = await grant(scene);
    if (status !== 'GRANTED_NOW') return ok({ granted: false, status });
    const notice = await invoke('reportMissionRewardGranted', (cb) =>
      TTMinis.game.reportMissionRewardGranted(cb),
    );
    return ok({ granted: true, notice });
  } catch (e) {
    return error(e);
  } finally {
    checking = false;
  }
}
let watching = false;
export function watchRevisit(grant: Grant, handle: (r: Result) => void) {
  if (watching) return fail('already-watching');
  const check = () => {
    void revisit(grant)
      .then((r) => {
        if (!disposed) return handle(r);
      })
      .catch(() => console.warn('[TikTok Native] revisit handler failed'));
  };
  const subscription = listen('Show', check);
  if (!subscription.ok) return subscription;
  watching = true;
  let disposed = false;
  check();
  return ok(() => {
    if (!disposed) {
      disposed = true;
      watching = false;
      subscription.value();
    }
  });
}
