// TikTok Mini Games entries for OhMyGame v3: environment/build detection and official `ttmg check`
// with lightweight Native Runtime sanity checks. Never uploads, submits, or publishes automatically.

import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import path from "node:path";

const TTMG_INSTALL = "Install @ttmg/cli with `npm install -g @ttmg/cli`, or set its path via `omg plugin program tiktok-minigame ttmg <path>`.";
const tail = (output, lines = 40) => String(output ?? "").trim().split("\n").slice(-lines).join("\n");
const fileStat = (abs) => lstat(abs).then((s) => (!s.isSymbolicLink() && s.isFile() ? s : null), () => null);
const dirStat = (abs) => lstat(abs).then((s) => (!s.isSymbolicLink() && s.isDirectory() ? s : null), () => null);

/** Read and parse a JSON object file (UTF-8 BOM tolerant). */
async function readJsonObject(abs) {
  try {
    const parsed = JSON.parse((await readFile(abs, "utf8")).replace(/^\uFEFF/, ""));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ok: true, value: parsed } : { ok: false, error: "Expected a JSON object" };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Resolve a clean project-relative directory inside `realProject` ("." allowed), rejecting traversal and symlinks. */
async function resolveFolder(realProject, raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed || /[\x00-\x1f]/.test(trimmed)) throw new Error("Folder must be a project-relative path inside the project.");
  if (/^[a-zA-Z]:|^[/\\]/.test(trimmed)) throw new Error(`Folder must be project-relative, not an absolute path: ${raw}`);
  const parts = [];
  for (const part of trimmed.replaceAll("\\", "/").replace(/\/+$/, "").split("/")) {
    if (part === "." && !parts.length) continue;
    if (!part || part === "." || part === ".." || part.includes(":")) throw new Error(`Use a clean project-relative path inside the project: ${raw}`);
    parts.push(part);
  }
  if (!parts.length) return { rel: ".", abs: realProject };

  const rel = parts.join("/");
  let cur = realProject;
  for (const part of parts) {
    cur = path.join(cur, part);
    const info = await lstat(cur).catch((err) => (err?.code === "ENOENT" ? null : Promise.reject(err)));
    if (!info) throw new Error(`Folder not found in project: ${rel}`);
    if (info.isSymbolicLink()) throw new Error(`Symlink in folder path: ${rel}`);
  }
  const abs = path.join(realProject, ...parts);
  if ((await realpath(abs).catch(() => null)) !== abs || !abs.startsWith(realProject + path.sep)) throw new Error(`Folder resolves outside project: ${rel}`);
  if (!(await lstat(abs)).isDirectory()) throw new Error(`Path is not a directory: ${rel}`);
  return { rel, abs };
}

/** Probe a directory for TikTok Mini Game root files and appid. */
async function probeBuild(abs, rel) {
  const info = await dirStat(abs);
  if (!info) return null;
  const [gameJs, gameJson, projectConfig] = await Promise.all(["game.js", "game.json", "project.config.json"].map((f) => fileStat(path.join(abs, f))));
  if (!gameJs && !gameJson && !projectConfig) return null;
  const cfg = projectConfig ? await readJsonObject(path.join(abs, "project.config.json")) : null;
  const appid = cfg?.ok && typeof cfg.value.appid === "string" ? cfg.value.appid.trim() : "";
  return { folder: rel, hasGameJs: Boolean(gameJs), hasGameJson: Boolean(gameJson), hasProjectConfig: Boolean(projectConfig), appid, mtimeMs: info.mtimeMs };
}

/** Auto-detect TikTok Mini Game build directories inside the project. */
async function detectBuilds(realProject) {
  const found = [];
  const seen = new Set();
  const push = (item) => { if (item && !seen.has(item.folder)) { seen.add(item.folder); found.push(item); } };

  const root = await probeBuild(realProject, ".");
  if (root?.hasGameJs && root.hasGameJson) push(root);

  const tiktokRoot = path.join(realProject, "build", "tiktok");
  if (await dirStat(tiktokRoot)) {
    const batches = [];
    for (const child of await readdir(tiktokRoot, { withFileTypes: true }).catch(() => [])) {
      if (!child.isDirectory() || child.name.startsWith(".")) continue;
      const rel = child.name === "game" ? "build/tiktok/game" : `build/tiktok/${child.name}/game`;
      const hit = await probeBuild(path.join(realProject, ...rel.split("/")), rel);
      if (hit) batches.push(hit);
    }
    batches.sort((a, b) => b.mtimeMs - a.mtimeMs).forEach(push);
  }

  for (const rel of ["build/tt-minigame", "tt-minigame"]) push(await probeBuild(path.join(realProject, ...rel.split("/")), rel));
  return found.map(({ mtimeMs: _, ...rest }) => rest);
}

/** Essential pre-flight checks before invoking `ttmg check`. */
async function sanityCheck(abs, rel) {
  const errors = [];
  for (const web of ["index.html", "index.htm"])
    if (await lstat(path.join(abs, web)).catch(() => null))
      errors.push(`Web export "${web}" found at build root: TikTok Mini Games require a Native Runtime build (game.js + game.json), not an HTML5 web bundle.`);
  const gameJs = await fileStat(path.join(abs, "game.js"));
  if (!gameJs) errors.push("Missing required entry file: game.js");
  else if (gameJs.size === 0) errors.push("Entry file game.js is empty.");
  for (const file of ["game.json", "project.config.json"]) {
    if (!(await fileStat(path.join(abs, file)))) errors.push(`Missing required file: ${file}`);
    else {
      const parsed = await readJsonObject(path.join(abs, file));
      if (!parsed.ok) errors.push(`Invalid JSON in ${file}: ${parsed.error}`);
    }
  }
  if (errors.length) throw new Error(`TikTok Mini Game build sanity check failed for ${rel}:\n${errors.map((e) => `- ${e}`).join("\n")}`);
}

export default [
  {
    name: "status",
    summary: "Check whether ttmg CLI is installed and detect TikTok Mini Game builds in the project",
    description:
      "Checks if the official TikTok Mini Games CLI (ttmg) is available, detects TikTok Mini Game build folders (project root with game.js+game.json, build/tiktok/*/game, build/tt-minigame, tt-minigame), and reports Cocos Creator version from package.json if present.",
    risk: "read",
    scope: "project",
    input: { type: "object", properties: {} },
    examples: [{ input: {}, about: "Check ttmg installation and detect TikTok Mini Game builds in the project" }],
    async run(_input, host) {
      const realProject = await realpath(host.project);
      const [ttmg, builds, pkg] = await Promise.all([host.which("ttmg"), detectBuilds(realProject), readJsonObject(path.join(realProject, "package.json"))]);
      const cocosVersion = pkg.ok && typeof pkg.value.creator?.version === "string" ? pkg.value.creator.version : null;

      const lines = [ttmg ? `ttmg CLI: ${ttmg}` : `ttmg CLI: not found. ${TTMG_INSTALL}`];
      if (cocosVersion) lines.push(`Cocos Creator: ${cocosVersion}`);
      if (builds.length) {
        lines.push("Detected TikTok Mini Game builds:");
        for (const b of builds) {
          const missing = [!b.hasGameJs && "game.js", !b.hasGameJson && "game.json", !b.hasProjectConfig && "project.config.json"].filter(Boolean);
          lines.push(`- ${b.folder} (${missing.length ? `missing ${missing.join(", ")}` : "complete"}, ${b.appid ? `appid=${b.appid}` : "no appid"})`);
        }
      } else lines.push("No TikTok Mini Game build directory detected yet (checked project root, build/tiktok/*/game, build/tt-minigame, tt-minigame).");
      return { text: lines.join("\n"), data: { ttmg: ttmg ?? null, builds, cocosVersion } };
    },
  },
  {
    name: "check",
    summary: "Sanity-check a TikTok Mini Game build folder and run official `ttmg check`",
    description:
      "Verifies essential Native Runtime files (non-empty game.js, valid game.json and project.config.json, no root index.html web bundle) and runs `ttmg check` (with `--ai` for Cocos Creator or `--unity` for Unity). Requires @ttmg/cli installed locally. Never uploads, submits, or publishes.",
    risk: "read",
    scope: "project",
    positional: ["folder"],
    input: {
      type: "object",
      properties: {
        folder: { type: "string", minLength: 1, description: "Project-relative path to the TikTok Mini Game build folder (auto-detected when omitted)" },
        mode: { type: "string", enum: ["default", "ai", "unity"], default: "default", description: "Check mode: default runs `ttmg check`, ai passes `--ai` (Cocos Creator), unity passes `--unity` (Unity)" },
      },
    },
    async run(input, host) {
      const realProject = await realpath(host.project);
      const chosen = input.folder ?? (await detectBuilds(realProject))[0]?.folder;
      if (!chosen) throw new Error("No TikTok Mini Game build directory found (checked project root, build/tiktok/*/game, build/tt-minigame, tt-minigame). Build with your engine first or pass a build folder.");
      const target = await resolveFolder(realProject, chosen);
      await sanityCheck(target.abs, target.rel);

      if (!(await host.which("ttmg"))) throw new Error(`ttmg CLI is not installed on this computer. ${TTMG_INSTALL}`);
      const mode = input.mode ?? "default";
      const args = ["check", ...(mode === "ai" ? ["--ai"] : mode === "unity" ? ["--unity"] : [])];
      host.progress(`Running ttmg ${args.join(" ")} in ${target.rel}`);
      const { exitCode, output } = await host.run("ttmg", args, { timeoutMs: 300_000, ...(target.rel === "." ? {} : { cwd: target.rel }) });
      const trimmed = tail(output);
      if (exitCode !== 0) throw new Error(`ttmg ${args.join(" ")} failed in ${target.rel} (exit ${exitCode}):\n${trimmed || "(no output)"}`);
      return { text: `ttmg ${args.join(" ")} passed for ${target.rel}.${trimmed ? `\n${trimmed}` : ""}`, data: { folder: target.rel, args, exitCode, output: output ?? "" } };
    },
  },
];
