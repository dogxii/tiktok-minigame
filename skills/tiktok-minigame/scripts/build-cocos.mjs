// Optional Creator 3.8 fallback for projects without a TikTok build task.
// Runs only when invoked by the project agent. No network client, upload or host API.
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Script } from 'node:vm';

const target = 'bytedance-mini-game';
const templates = fileURLToPath(new URL('../assets/', import.meta.url));
const usage =
  'node build-cocos.mjs PROJECT [--creator PATH] [--scene PATH_OR_UUID] [--config PROJECT_JSON] [--app-id TIKTOK_GAME_ID] [--project-sdk]';
const exists = fs.existsSync;
const stat = (p) => fs.statSync(p, { throwIfNoEntry: false });
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const write = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
const requireThat = (ok, msg) => {
  if (!ok) throw Error(msg);
};
function json(p) {
  let result;
  try {
    result = JSON.parse(read(p));
  } catch {
    throw Error('Missing or invalid JSON: ' + p);
  }
  requireThat(result && typeof result === 'object' && !Array.isArray(result), 'Expected JSON object: ' + p);
  return result;
}
function local(root, file) {
  requireThat(
    typeof file === 'string' && file && !/^(?:\\|\/)|[\x00-\x1f:]/.test(file),
    'Expected project-relative path',
  );
  let p = root;
  for (const part of file.replaceAll('\\', '/').split('/')) {
    requireThat(part && !/[. ]$/.test(part), 'Unsafe path: ' + file);
    p = path.join(p, part);
    requireThat(
      !fs.lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink(),
      'Symbolic link refused: ' + file,
    );
  }
  return p;
}
function creator(version, fixed) {
  const win = process.platform === 'win32';
  const defaults = win
    ? [
        process.env.ProgramData || 'C:/ProgramData',
        process.env.ProgramFiles || 'C:/Program Files',
        'C:/',
      ].flatMap((p) =>
        ['Cocos/Creator', 'cocos/editors/Creator'].map((d) => path.join(p, d, version, 'CocosCreator.exe')),
      )
    : ['/Applications/Cocos', '/Applications/CocosCreator', path.join(homedir(), 'Applications/Cocos')].map(
        (p) => path.join(p, 'Creator', version, 'CocosCreator.app/Contents/MacOS/CocosCreator'),
      );
  const candidates = fixed
    ? [fixed, path.join(fixed, 'Contents/MacOS/CocosCreator'), path.join(fixed, 'CocosCreator.exe')]
    : defaults;
  for (const p of candidates) {
    if (!path.isAbsolute(p) || !/^CocosCreator(?:\.exe)?$/i.test(path.basename(p)) || !stat(p)?.isFile())
      continue;
    const exe = fs.realpathSync(p);
    const resources = win ? path.join(path.dirname(exe), 'resources') : path.resolve(exe, '../../Resources');
    const declared = ['info.json', 'app/package.json']
      .map((f) => path.join(resources, f))
      .filter(exists)
      .map((p) => json(p).version)
      .find((v) => /^3\.\d+\.\d+$/.test(v));
    const actual =
      declared ||
      exe
        .split(/[\\/]/)
        .reverse()
        .find((v) => /^3\.\d+\.\d+$/.test(v));
    if (actual === version) return exe;
  }
  throw Error('Matching Cocos Creator ' + version + ' not found. Set --creator to its executable.');
}

function buildTask(root, options, legacy) {
  const task = options.config || legacy.creatorConfig;
  const base = task ? json(local(root, task)) : {};
  if (task) requireThat(base.platform === target, 'Wrong Creator target. Expected ' + target);
  const scenes = fs
    .readdirSync(local(root, 'assets'), { recursive: true })
    .filter((f) => f.endsWith('.scene'))
    .sort()
    .map((f) => {
      const p = 'assets/' + f.replaceAll('\\', '/');
      const uuid = json(local(root, p + '.meta')).uuid;
      requireThat(uuid, 'Missing scene UUID: ' + p);
      return { url: 'db://' + p, uuid };
    });
  const chosen = base.scenes || scenes;
  requireThat(
    Array.isArray(chosen) &&
      chosen.length &&
      chosen.every((c) => scenes.some((s) => c?.uuid === s.uuid && c.url === s.url)),
    'No valid scenes or scene list differs from project',
  );
  const start = options.scene || (options.config ? base.startScene : legacy.startScene) || base.startScene;
  const scene =
    !start && chosen.length === 1
      ? chosen[0]
      : chosen.find(
          (s) => s.uuid === start || s.url === start || s.url === 'db://' + String(start).replaceAll('\\', '/'),
        );
  requireThat(scene, 'Select the actual startup scene with --scene');
  const settings = {
    platform: target,
    scenes: chosen,
    startScene: scene.uuid,
    outputName: 'base',
    debug: false,
    mainBundleCompressionType: 'merge_dep',
  };
  for (const k of [
    'mainBundleCompressionType',
    'mainBundleIsRemote',
    'md5Cache',
    'compressTexture',
    'assetURLFormat',
    'inlineEnum',
    'mergeStartScene',
    'remoteServerAddress',
    'debug',
    'sourceMaps',
  ])
    if (base[k] !== undefined) settings[k] = base[k];
  if (!options.config && legacy.remoteServerAddress) settings.remoteServerAddress = legacy.remoteServerAddress;
  if (settings.remoteServerAddress) checkCDN(settings.remoteServerAddress);
  return settings;
}
function checkCDN(value) {
  let u;
  try {
    u = new URL(value);
  } catch {}
  requireThat(
    u?.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash && !u.hostname.includes('*'),
    'Expected an HTTPS resource URL without credentials or query',
  );
}
function stage(root, project, inject) {
  const skip = new Set([
    'build',
    'dist',
    'library',
    'temp',
    'profiles',
    'local',
    'node_modules',
    'native',
    'build-templates',
    'tiktok-minigame',
  ]);
  fs.mkdirSync(project);
  for (const item of fs.readdirSync(root)) {
    if (skip.has(item)) continue;
    fs.cpSync(path.join(root, item), path.join(project, item), {
      recursive: true,
      filter: (p) => {
        const name = path.basename(p);
        if (name.startsWith('.') || /\.(?:pem|key|p12|pfx|log|keystore)$/i.test(name)) return false;
        requireThat(!fs.lstatSync(p).isSymbolicLink(), 'Symbolic link refused: ' + path.relative(root, p));
        return true;
      },
    });
  }
  if (!inject) return;
  const bridge = path.join(project, 'assets', 'OMGNativeTikTok');
  requireThat(!exists(bridge), 'Existing TikTok adapter. Use the project task or --project-sdk');
  fs.mkdirSync(bridge);
  for (const file of ['Runtime.ts', 'TikTok.ts']) {
    const saved = local(root, 'tiktok-minigame/sdk/' + file);
    fs.copyFileSync(
      exists(saved) ? saved : path.join(templates, file),
      path.join(bridge, file),
      fs.constants.COPYFILE_EXCL,
    );
  }
}

function normalize(base, out, appId, orientation, inject) {
  const list = fs.readdirSync(base, { recursive: true }).map((p) => p.replaceAll('\\', '/'));
  for (const p of list) {
    local(base, p);
    requireThat(
      !/^index\.html?$/i.test(p) &&
        !/(?:^|\/)(?:\.env(?:\..*)?|\.git|.*\.(?:key|pem|p12|pfx|keystore))$/i.test(p),
      'Unsafe or Web export: ' + p,
    );
    if (/\.(?:[cm]?js|json)$/i.test(p) && !p.endsWith('project.private.config.json')) {
      const file = path.join(base, p);
      if (stat(file)?.isFile() && stat(file).size <= 16 * 1024 * 1024)
        requireThat(
          !/\b(?:(?:client|app)[-_]?secret|(?:access|refresh)[-_]?token|private[-_]?key|session[-_]?key)\b["']?\s*[:=]\s*["'][^"']+["']|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/i.test(
            read(file),
          ),
          'Remove possible secret from ' + p,
        );
    }
    requireThat(!/^remote\/.*\.(?:[mc]?js|wasm)$/i.test(p), 'Remote executable: ' + p);
  }
  const settings = list.find((p) => /^src\/settings(?:\.[\w-]+)?\.json$/.test(p));
  requireThat(
    settings &&
      [
        'game.js',
        'game.json',
        'project.config.json',
        'application.js',
        'web-adapter.js',
        'engine-adapter.js',
      ].every((f) => list.includes(f)) &&
      list.some((p) => p.startsWith('cocos-js/')),
    'Incomplete Creator export',
  );
  const meta = json(path.join(base, settings));
  requireThat(
    meta.engine?.platform === target && /^3\.8\./.test(meta.CocosEngine) && meta.launch?.launchScene,
    'Invalid Creator export or missing startup scene',
  );
  if (inject)
    requireThat(
      list
        .filter((p) => /^assets\/.*\.js$/.test(p))
        .some(
          (p) =>
            read(path.join(base, p)).includes('tikTokMiniGames') &&
            read(path.join(base, p)).includes('[TikTok Native]'),
        ),
      'SDK missing from compiled scripts',
    );
  const game = json(path.join(base, 'game.json'));
  const config = json(path.join(base, 'project.config.json'));
  if (game.subPackages !== undefined) {
    requireThat(game.subpackages === undefined, 'Conflicting subpackages');
    game.subpackages = game.subPackages;
    delete game.subPackages;
  }
  const subs = game.subpackages ?? [];
  requireThat(Array.isArray(subs), 'Invalid subpackages');
  const roots = [],
    names = new Set();
  for (const s of subs) {
    const dir = typeof s?.root === 'string' ? s.root.replace(/\/$/, '') : '';
    requireThat(
      dir &&
        !dir.includes('\\') &&
        !dir.startsWith('remote/') &&
        dir !== 'remote' &&
        typeof s.name === 'string' &&
        s.name.trim() &&
        !names.has(s.name) &&
        !roots.some((r) => r.startsWith(dir + '/') || (dir + '/').startsWith(r)),
      'Invalid or nested subpackage',
    );
    requireThat(
      stat(local(base, dir))?.isDirectory() &&
        list.some((p) => p.startsWith(dir + '/')) &&
        (!s.independent || list.includes(dir + '/game.js')),
      'Missing subpackage or entry: ' + dir,
    );
    roots.push(dir + '/');
    names.add(s.name);
  }
  for (const name of meta.assets?.subpackages || [])
    requireThat(names.has(name), 'Missing subpackage mapping: ' + name);
  if (orientation) {
    requireThat(['portrait', 'landscape'].includes(orientation), 'Invalid orientation');
    game.deviceOrientation = orientation;
  }
  const entry = path.join(base, 'game.js');
  const script = read(entry);
  requireThat(
    ['web-adapter', 'engine-adapter', 'application.js'].every((k) => script.includes(k)),
    'Unrecognized Creator startup',
  );
  const code = read(path.join(templates, 'entry.js')) + '\n' + script;
  new Script(code, { filename: 'game.js' });
  fs.writeFileSync(entry, code);
  write(path.join(base, 'game.json'), game);
  // The engine target's appid belongs to a different channel.
  write(path.join(base, 'project.config.json'), {
    projectname: config.projectname || 'TikTok Mini Games',
    appid: appId,
    setting: { urlCheck: true, minified: !meta.engine.debug },
  });
  for (const p of list.filter((p) =>
    /(^|\/)(\.DS_Store|Thumbs\.db|project\.private\.config\.json)$|\.(log|map)$/i.test(p),
  ))
    if (stat(path.join(base, p))?.isFile()) fs.unlinkSync(path.join(base, p));
  if (meta.assets?.remoteBundles?.length) checkCDN(meta.assets.server);
  const remote = path.join(base, 'remote');
  if (exists(remote)) {
    fs.mkdirSync(path.join(out, 'cdn'));
    fs.renameSync(remote, path.join(out, 'cdn', 'remote'));
  }
  // Publish only after every check, so no partial build can be mistaken for a result.
  fs.renameSync(base, path.join(out, 'game'));
}
function main() {
  const { values: o, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      creator: { type: 'string' },
      scene: { type: 'string' },
      config: { type: 'string' },
      'app-id': { type: 'string' },
      'project-sdk': { type: 'boolean' },
    },
  });
  if (o.help) {
    console.log(usage);
    return;
  }
  requireThat(positionals.length === 1, usage);
  const root = fs.realpathSync(positionals[0]);
  const version = json(local(root, 'package.json')).creator?.version;
  requireThat(
    /^3\.8\.\d+$/.test(version) && stat(local(root, 'assets'))?.isDirectory(),
    'Expected a Creator 3.8.x source project',
  );
  requireThat(!/[;\r\n]/.test(root), 'Creator build path contains a separator');
  const editor = creator(version, o.creator || process.env.OMG_TIKTOK_CREATOR_PATH);
  const legacyFile = local(root, 'tiktok-minigame/build.json');
  const old = exists(legacyFile) ? json(legacyFile) : {};
  const task = buildTask(root, o, old);
  const appId = (o['app-id'] ?? process.env.OMG_TIKTOK_APP_ID ?? '').trim();
  const parent = local(root, 'build/tiktok');
  fs.mkdirSync(parent, { recursive: true });
  const out = fs.mkdtempSync(path.join(parent, 'export-'));
  const work = path.join(out, 'work'),
    project = path.join(work, 'project');
  try {
    fs.mkdirSync(work);
    stage(root, project, !o['project-sdk']);
    const config = path.join(work, 'task.json');
    write(config, { ...task, buildPath: path.join(work, 'out') });
    const proc = spawnSync(editor, ['--project', project, '--build', 'configPath=' + config], {
      cwd: work,
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
      timeout: 1680000,
      maxBuffer: 32 * 1024 * 1024,
    });
    const log = String(proc.stdout || '') + '\n' + String(proc.stderr || '');
    const clean = log
      .replaceAll(pathToFileURL(work).pathname, '/<work>')
      .replaceAll(work, '<work>')
      .replaceAll(root, '<project>')
      .replace(/\x1b\[[0-9;]*m/g, '')
      .replace(/(https?:\/\/)[^/\s]+@/gi, '$1***@')
      .replace(/(https?:\/\/[^\s?#'"]+)\?[^\s'"#]*/gi, '$1?[redacted]')
      .replace(
        /((?:authorization|bearer|cookie|password|token|session[_-]?key|api[-_]?key|client[-_ ]?(?:key|secret)|app[-_ ]?secret|open[-_ ]?id|code_verifier)\b["']?\s*[:= ]\s*).*/gi,
        '$1[redacted]',
      );
    fs.writeFileSync(path.join(out, 'creator.log'), clean, { flag: 'wx' });
    if (proc.error) throw proc.error;
    requireThat(proc.status === 36, 'Creator exit ' + proc.status + ' · ' + path.join(out, 'creator.log'));
    const base = local(work, 'out/base');
    normalize(base, out, appId, old.orientation, !o['project-sdk']);
    console.log(path.join(out, 'game'));
    if (exists(path.join(out, 'cdn'))) console.log(path.join(out, 'cdn'));
    if (!appId) console.error('TikTok appid missing. Set the public game ID before DevTool testing.');
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    if (!fs.readdirSync(out).length) fs.rmdirSync(out);
  }
}
try {
  main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
