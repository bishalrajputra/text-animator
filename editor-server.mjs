// Easy Video Editor: a simple Canva-style editor (http://localhost:5180).
// Upload a video, add animated text (the Text Animator looks), music and sound effects, export MP4.
// Separate from the Text Animator app (server.mjs / app.html), which it does not change.
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPage, fontFilesFor, FONTS, DEFAULTS, CANVAS } from "./engine.js";

const TOOL = path.dirname(fileURLToPath(import.meta.url));
const FONT_ROOT = "E:\\CLAUDE EDITING\\Library\\Fonts";
const LIB = { music: "E:\\CLAUDE EDITING\\Library\\Music", sfx: "E:\\CLAUDE EDITING\\Library\\SFX" };
const LOCAL_LIB = { music: path.join(TOOL, "Free Music"), sfx: path.join(TOOL, "Free Sound Effects") }; // put your own here too
const PROJ = path.join(TOOL, "Editor Projects");
const UP = path.join(PROJ, "uploads");
const EXPORTS = path.join(TOOL, "Editor Exports");
const WORK = path.join(TOOL, "_work_editor");
const PORT = 5180;
const HF = "hyperframes@0.10.33";
const EMOJI_FONT = [path.join(TOOL, "vendor", "seguiemj.ttf"), "C:\\Windows\\Fonts\\seguiemj.ttf"].find((f) => fs.existsSync(f));
for (const d of [UP, EXPORTS, WORK, LOCAL_LIB.music, LOCAL_LIB.sfx]) fs.mkdirSync(d, { recursive: true });

const AUDIO_EXT = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"]);
const VIDEO_EXT = new Set([".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi", ".mts"]);
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".ttf": "font/ttf", ".json": "application/json",
  ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".ogg": "audio/ogg", ".flac": "audio/flac", ".png": "image/png" };
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((ok, bad) => { let b = ""; req.on("data", (c) => { b += c; if (b.length > 5e6) req.destroy(); }); req.on("end", () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(e); } }); });
const inside = (p, dir) => { const r = path.relative(dir, p); return r && !r.startsWith("..") && !path.isAbsolute(r); };
const cleanName = (n) => (String(n || "").replace(/[^\p{L}\p{N}\p{M} _\-().]/gu, "").replace(/\s+/g, " ").trim().slice(0, 80)) || "My video";
const fontAllowed = new Set(Object.values(FONTS).map((f) => `${f[1]}/${f[2]}`));
const b64 = (s) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s) => Buffer.from(String(s), "base64url").toString("utf8");
process.on("uncaughtException", (e) => console.error("Error (still running):", e && e.message));

// Serve a file with Range support (needed for seeking video/audio in the browser)
function serveFile(req, res, file) {
  const st = fs.statSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (m) {
    const start = m[1] ? Number(m[1]) : 0, end = m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    fs.createReadStream(file).pipe(res);
  }
}

function probe(file) {
  const p = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate:stream_tags=rotate:stream_side_data=rotation:format=duration", "-of", "json", file], { encoding: "utf8" });
  const j = JSON.parse(p.stdout || "{}");
  const v = (j.streams || []).find((s) => s.codec_type === "video");
  const hasAudio = (j.streams || []).some((s) => s.codec_type === "audio");
  let w = v?.width || 0, h = v?.height || 0;
  const rot = Math.abs(Number(v?.tags?.rotate || v?.side_data_list?.[0]?.rotation || 0));
  if (rot === 90 || rot === 270) [w, h] = [h, w]; // phone videos
  const [a, b] = String(v?.r_frame_rate || "25/1").split("/").map(Number);
  return { duration: Number(j.format?.duration || 0), w, h, fps: b ? Math.round((a / b) * 100) / 100 : 25, hasAudio, isVideo: !!v, codec: v?.codec_name || "" };
}

// licence hint from the file name, so normal users know what they may post
function licenceTag(name) {
  const n = name.toLowerCase();
  if (/^ma_|motion-array/.test(n)) return "Needs Motion Array licence";
  if (/chosic|freetouse/.test(n)) return "Free - credit in caption";
  if (/mixkit|pixabay|-\d{5,6}\.(mp3|wav)$|freesound/.test(n)) return "Free to use";
  if (/no ?copyright|nocopyright/.test(n)) return "Says no copyright - check";
  if (/snapsave|youtube/.test(n)) return "Downloaded - check licence";
  return "";
}

function scanLibrary(kind) {
  const out = [];
  const walk = (root, dir, catPrefix) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(root, f, catPrefix);
      else if (AUDIO_EXT.has(path.extname(e.name).toLowerCase())) {
        const cat = path.relative(root, dir) || "Library";
        out.push({ id: b64(f), name: e.name.replace(/\.[^.]+$/, ""), cat: catPrefix + cat, tag: licenceTag(e.name) });
      }
    }
  };
  walk(LOCAL_LIB[kind], LOCAL_LIB[kind], "My free ");
  walk(LIB[kind], LIB[kind], "");
  return out;
}
const allowedLibFile = (f) => [LIB.music, LIB.sfx, LOCAL_LIB.music, LOCAL_LIB.sfx, UP].some((d) => inside(f, d)) && fs.existsSync(f);

// ---------- export ----------
const jobs = new Map();
let queue = Promise.resolve();
let seq = 0;

function uniqueOut(name) {
  const dir = path.join(EXPORTS, new Date().toISOString().slice(0, 10));
  fs.mkdirSync(dir, { recursive: true });
  let file = path.join(dir, `${name}.mp4`), v = 2;
  while (fs.existsSync(file)) file = path.join(dir, `${name}_v${v++}.mp4`); // never overwrite
  return file;
}
const srcPath = (src) => {
  if (!src) return null;
  const f = path.resolve(src.kind === "upload" ? path.join(UP, path.basename(String(src.file))) : unb64(src.id));
  return allowedLibFile(f) ? f : null;
};

function run(cmd, args, opts, onData) {
  return new Promise((ok) => {
    const c = spawn(cmd, args, { windowsHide: true, ...opts });
    let log = "";
    const h = (d) => { const t = d.toString(); log = (log + t).slice(-6000); onData && onData(t); };
    c.stdout.on("data", h); c.stderr.on("data", h);
    c.on("close", (code) => ok({ code, log }));
  });
}

async function renderText(job, item, idx, P) {
  const s = { ...DEFAULTS, ...item.settings, canvas: P.canvas, fps: P.fps, fit: Math.min(1, Math.max(0.2, Number(item.fit) || 1)) }; // fit = the shrink the preview measured
  const work = path.join(WORK, `${job.id}_${idx}`);
  fs.mkdirSync(path.join(work, "assets", "fonts"), { recursive: true });
  for (const f of fontFilesFor(s)) fs.copyFileSync(path.join(FONT_ROOT, f[1], f[2]), path.join(work, "assets", "fonts", f[2]));
  if (EMOJI_FONT) fs.copyFileSync(EMOJI_FONT, path.join(work, "assets", "fonts", "seguiemj.ttf"));
  fs.copyFileSync(path.join(TOOL, "vendor", "gsap.min.js"), path.join(work, "assets", "gsap.min.js"));
  fs.writeFileSync(path.join(work, "index.html"), buildPage(s, { mode: "render", fontUrl: (_d, f) => `assets/fonts/${f}`, emojiUrl: "assets/fonts/seguiemj.ttf", gsapUrl: "assets/gsap.min.js" }), "utf8");
  const out = path.join(work, "text.mov");
  const r = await run(`npx --yes ${HF} render "${work}" --format mov --fps ${P.fps} --output "${out}"`, [], { cwd: TOOL, shell: true });
  if (r.code !== 0 || !fs.existsSync(out)) throw new Error("Text render failed: " + r.log.split("\n").filter(Boolean).slice(-3).join(" "));
  return out;
}

async function runExport(job) {
  const P = job.project;
  const cv = CANVAS[P.canvas] || CANVAS["9x16"];
  const W = cv.w, H = cv.h, F = Number(P.fps) || 25;
  P.fps = F;
  const vfile = srcPath({ kind: "upload", file: P.video?.file });
  if (!vfile) throw new Error("The video file is missing. Upload it again.");
  const info = probe(vfile);
  const tin = Math.max(0, Number(P.video.in) || 0);
  const tout = Math.min(info.duration, Number(P.video.out) || info.duration);
  const D = Math.max(0.5, tout - tin);
  const texts = (P.texts || []).filter((t) => t.start < D && ((t.settings?.top || t.settings?.main || t.settings?.pill)));

  // 1) text graphics (transparent MOV each)
  job.state = "texts";
  const movs = [];
  for (let i = 0; i < texts.length; i++) {
    job.stage = `Making text ${i + 1} of ${texts.length}`;
    movs.push(await renderText(job, texts[i], i, P));
    job.progress = Math.round(((i + 1) / Math.max(1, texts.length)) * 55);
  }

  // 2) ffmpeg: video + texts + music + sfx
  job.state = "export"; job.stage = "Putting it together";
  const args = ["-y", "-hide_banner", "-ss", String(tin), "-t", String(D), "-i", vfile];
  let n = 1;
  const fc = [];
  if (P.fitMode === "fit") {
    fc.push(`[0:v]split[va][vb];[va]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=40:3,eq=brightness=-0.06[bg];[vb]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=${F}[v0]`);
  } else {
    fc.push(`[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${F}[v0]`);
  }
  let vlast = "v0";
  texts.forEach((t, i) => {
    args.push("-itsoffset", String(Math.max(0, Number(t.start) || 0)), "-i", movs[i]);
    fc.push(`[${vlast}][${n}:v]overlay=0:0:eof_action=pass:format=auto[v${i + 1}]`);
    vlast = `v${i + 1}`; n++;
  });
  fc.push(`[${vlast}]format=yuv420p[vout]`);

  const amix = [];
  const vVol = P.videoVol ?? 1;
  const hasOrig = info.hasAudio && vVol > 0;
  if (hasOrig) fc.push(`[0:a]aresample=48000,volume=${vVol}${P.music && P.duck ? ",asplit=2[ao][aside]" : "[ao]"}`);
  if (hasOrig) amix.push("[ao]");
  if (P.music) {
    const mf = srcPath(P.music.src);
    if (mf) {
      args.push("-stream_loop", "-1", "-ss", String(Math.max(0, Number(P.music.offset) || 0)), "-i", mf);
      const fadeOut = Math.min(2, D / 3);
      fc.push(`[${n}:a]aresample=48000,atrim=0:${D},asetpts=N/SR/TB,volume=${P.music.vol ?? 0.5},afade=t=in:d=0.4,afade=t=out:st=${(D - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}[mraw]`);
      if (hasOrig && P.duck) fc.push(`[mraw][aside]sidechaincompress=threshold=0.04:ratio=8:attack=30:release=400[am]`);
      else fc.push(`[mraw]anull[am]`);
      amix.push("[am]"); n++;
    }
  }
  (P.sfx || []).forEach((x, i) => {
    const sf = srcPath(x.src);
    if (!sf || x.time >= D) return;
    args.push("-i", sf);
    const ms = Math.round(Math.max(0, x.time) * 1000);
    fc.push(`[${n}:a]aresample=48000,volume=${x.vol ?? 0.8},adelay=${ms}|${ms}[s${i}]`);
    amix.push(`[s${i}]`); n++;
  });
  if (amix.length) fc.push(`${amix.join("")}amix=inputs=${amix.length}:normalize=0:duration=longest,apad,atrim=0:${D},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`);
  else fc.push(`anullsrc=r=48000:cl=stereo,atrim=0:${D}[aout]`);

  args.push("-filter_complex", fc.join(";"), "-map", "[vout]", "-map", "[aout]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", String(F),
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", String(D), "-movflags", "+faststart", job.file);
  const r = await run("ffmpeg", args, {}, (t) => {
    const m = [...t.matchAll(/time=(\d+):(\d+):(\d+\.\d+)/g)].pop();
    if (m) job.progress = 55 + Math.min(44, Math.round(((+m[1] * 3600 + +m[2] * 60 + +m[3]) / D) * 44));
  });
  if (r.code !== 0 || !fs.existsSync(job.file)) throw new Error("Export failed: " + r.log.split("\n").filter(Boolean).slice(-4).join(" "));
}

// ---------- http ----------
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, `http://localhost:${PORT}`);
    const p = decodeURIComponent(u.pathname);

    if (req.method === "GET" && (p === "/" || p === "/editor.html")) return send(res, 200, fs.readFileSync(path.join(TOOL, "editor.html")), MIME[".html"]);
    if (req.method === "GET" && p === "/vendor/seguiemj.ttf") return EMOJI_FONT ? send(res, 200, fs.readFileSync(EMOJI_FONT), MIME[".ttf"]) : send(res, 404, {});
    if (req.method === "GET" && (p === "/engine.js" || p.startsWith("/vendor/"))) {
      const f = path.join(TOOL, p);
      if (!inside(f, TOOL) || !fs.existsSync(f)) return send(res, 404, { error: "not found" });
      return send(res, 200, fs.readFileSync(f), MIME[path.extname(f)] || "application/octet-stream");
    }
    if (req.method === "GET" && p.startsWith("/fonts/")) {
      const rel = p.slice(7);
      if (!fontAllowed.has(rel)) return send(res, 404, { error: "font not in list" });
      return send(res, 200, fs.readFileSync(path.join(FONT_ROOT, ...rel.split("/"))), MIME[".ttf"]);
    }

    // upload: raw file body, ?name=original.mp4
    if (req.method === "POST" && p === "/api/upload") {
      const orig = path.basename(u.searchParams.get("name") || "upload.mp4");
      const ext = path.extname(orig).toLowerCase();
      if (!VIDEO_EXT.has(ext) && !AUDIO_EXT.has(ext)) return send(res, 400, { error: "Please choose a video (mp4, mov...) or audio (mp3, wav...) file." });
      const file = path.join(UP, `${Date.now()}_${orig.replace(/[^\p{L}\p{N}\p{M} _\-().]/gu, "_")}`);
      const ws = fs.createWriteStream(file);
      req.pipe(ws);
      ws.on("finish", async () => {
        const info = probe(file);
        let preview = path.basename(file);
        // phone videos (HEVC etc.) don't play in the browser: make a light preview copy, export still uses the original
        if (info.isVideo && !(["h264", "vp9", "av1", "vp8"].includes(info.codec) && [".mp4", ".m4v", ".mov", ".webm"].includes(ext))) {
          const prev = file + ".preview.mp4";
          await run("ffmpeg", ["-y", "-v", "error", "-i", file, "-vf", "scale=-2:720", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-c:a", "aac", "-b:a", "128k", prev]);
          if (fs.existsSync(prev)) preview = path.basename(prev);
        }
        send(res, 200, { file: path.basename(file), url: `/media/up/${encodeURIComponent(preview)}`, name: orig, ...info });
      });
      ws.on("error", (e) => send(res, 500, { error: e.message }));
      return;
    }
    if (req.method === "GET" && p.startsWith("/media/up/")) {
      const f = path.join(UP, path.basename(p.slice(10)));
      if (!fs.existsSync(f)) return send(res, 404, {});
      return serveFile(req, res, f);
    }
    if (req.method === "GET" && p.startsWith("/media/lib/")) {
      const f = path.resolve(unb64(p.slice(11)));
      if (!allowedLibFile(f)) return send(res, 404, {});
      return serveFile(req, res, f);
    }
    if (req.method === "GET" && p === "/api/library") return send(res, 200, { music: scanLibrary("music"), sfx: scanLibrary("sfx") });

    if (req.method === "POST" && p === "/api/export") {
      const b = await readBody(req);
      const id = `${Date.now()}-${++seq}`;
      const job = { id, state: "waiting", stage: "Waiting", progress: 0, project: b.project || {}, name: cleanName(b.name) };
      job.file = uniqueOut(job.name);
      fs.writeFileSync(job.file.replace(/\.mp4$/, ".project.json"), JSON.stringify(job.project, null, 2)); // to open again later
      jobs.set(id, job);
      queue = queue.then(async () => {
        try { await runExport(job); job.state = "done"; job.progress = 100; job.stage = "Done"; }
        catch (e) { job.state = "failed"; job.error = String(e.message || e); }
        setTimeout(() => { for (const d of fs.readdirSync(WORK)) if (d.startsWith(job.id)) { try { fs.rmSync(path.join(WORK, d), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch {} } }, 5000);
      });
      return send(res, 200, { id, file: job.file });
    }
    if (req.method === "GET" && p === "/api/job") {
      const j = jobs.get(u.searchParams.get("id"));
      if (!j) return send(res, 404, { error: "no job" });
      return send(res, 200, { state: j.state, stage: j.stage, progress: j.progress, file: j.file, error: j.error, url: j.state === "done" ? `/media/out/${encodeURIComponent(path.relative(EXPORTS, j.file).replace(/\\/g, "/"))}` : "" });
    }
    if (req.method === "GET" && p.startsWith("/media/out/")) {
      const f = path.resolve(EXPORTS, p.slice(11));
      if (!inside(f, EXPORTS) || !fs.existsSync(f)) return send(res, 404, {});
      return serveFile(req, res, f);
    }
    if (req.method === "POST" && p === "/api/reveal") {
      const b = await readBody(req);
      const f = path.resolve(String(b.file || EXPORTS));
      if (f !== EXPORTS && !inside(f, EXPORTS)) return send(res, 400, { error: "outside exports" });
      spawn("explorer.exe", fs.existsSync(f) && fs.statSync(f).isFile() ? [`/select,${f}`] : [f], { detached: true }).unref();
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    send(res, 500, { error: String(e && e.message || e) });
  }
});

const openBrowser = () => { if (process.argv.includes("--open")) spawn("cmd.exe", ["/c", "start", "", `http://localhost:${PORT}`], { detached: true, windowsHide: true }).unref(); };
server.on("error", (e) => {
  if (e.code === "EADDRINUSE") { console.log(`Easy Video Editor is already running: http://localhost:${PORT}`); openBrowser(); setTimeout(() => process.exit(0), 1500); return; }
  throw e;
});
server.listen(PORT, "127.0.0.1", () => { console.log(`Easy Video Editor running: http://localhost:${PORT}\nKeep this window open while you use it. Close it to stop.`); openBrowser(); });
