// Text Animator: a small local server for the app (http://localhost:5179).
// It serves the app, the studio fonts (from E:\CLAUDE EDITING\Library\Fonts) and renders
// transparent ProRes 4444 MOV files with HyperFrames into the Outputs folder.
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPage, fontFilesFor, FONTS, DEFAULTS } from "./engine.js";

const TOOL = path.dirname(fileURLToPath(import.meta.url));
const FONT_ROOT = "E:\\CLAUDE EDITING\\Library\\Fonts";
const OUT = path.join(TOOL, "Outputs");
const STYLES_DIR = path.join(TOOL, "My Styles");
const WORK = path.join(TOOL, "_work");
const PORT = 5179;
// Emoji font (✓ ★ ...): Windows' own Segoe UI Emoji (not shipped in the repo, it is Microsoft's)
const EMOJI_FONT = [path.join(TOOL, "vendor", "seguiemj.ttf"), "C:\\Windows\\Fonts\\seguiemj.ttf"].find((f) => fs.existsSync(f));
const HF = "hyperframes@0.10.33";
for (const d of [OUT, STYLES_DIR, WORK]) fs.mkdirSync(d, { recursive: true });

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".ttf": "font/ttf", ".json": "application/json", ".mov": "video/quicktime", ".png": "image/png" };
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((ok, bad) => { let b = ""; req.on("data", (c) => { b += c; if (b.length > 2e6) req.destroy(); }); req.on("end", () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(e); } }); });
const fontAllowed = new Set(Object.values(FONTS).map((f) => `${f[1]}/${f[2]}`));
const inside = (p, dir) => { const r = path.relative(dir, p); return r && !r.startsWith("..") && !path.isAbsolute(r); };
const cleanName = (n) => (String(n || "").replace(/[^\p{L}\p{N}\p{M} _\-().]/gu, "").replace(/\s+/g, " ").trim().slice(0, 80)) || "Text";

function removeWork(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { /* left for the next start */ }
}
for (const d of fs.readdirSync(WORK)) removeWork(path.join(WORK, d)); // tidy old temp folders
process.on("uncaughtException", (e) => console.error("Error (still running):", e && e.message));

// ---------- render queue ----------
const jobs = new Map();
let queue = Promise.resolve();
let seq = 0;

function uniqueOut(name) {
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.join(OUT, day);
  fs.mkdirSync(dir, { recursive: true });
  let file = path.join(dir, `${name}.mov`), v = 2;
  while (fs.existsSync(file)) file = path.join(dir, `${name}_v${v++}.mov`);  // never overwrite
  return file;
}

function runRender(job) {
  return new Promise((done) => {
    const s = { ...DEFAULTS, ...job.settings };
    const work = path.join(WORK, job.id);
    fs.mkdirSync(path.join(work, "assets", "fonts"), { recursive: true });
    for (const f of fontFilesFor(s)) fs.copyFileSync(path.join(FONT_ROOT, f[1], f[2]), path.join(work, "assets", "fonts", f[2]));
    if (EMOJI_FONT) fs.copyFileSync(EMOJI_FONT, path.join(work, "assets", "fonts", "seguiemj.ttf"));
    fs.copyFileSync(path.join(TOOL, "vendor", "gsap.min.js"), path.join(work, "assets", "gsap.min.js"));
    const html = buildPage(s, { mode: "render", fontUrl: (_d, file) => `assets/fonts/${file}`, emojiUrl: "assets/fonts/seguiemj.ttf", gsapUrl: "assets/gsap.min.js" });
    fs.writeFileSync(path.join(work, "index.html"), html, "utf8");

    job.state = "rendering";
    const cmd = `npx --yes ${HF} render "${work}" --format mov --fps ${Number(s.fps) || 25} --output "${job.file}"`;
    const child = spawn(cmd, { cwd: TOOL, shell: true, windowsHide: true });
    const onData = (d) => {
      const t = d.toString().replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
      job.log = (job.log + t).slice(-4000);
      const m = [...t.matchAll(/(\d{1,3})(?:\.\d+)?\s*%/g)].pop();
      if (m) job.progress = Math.min(99, Number(m[1]));
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("close", (code) => {
      let ok = code === 0 && fs.existsSync(job.file);
      if (ok) {
        const p = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=pix_fmt,width,height", "-of", "csv=p=0", job.file], { encoding: "utf8" });
        job.probe = (p.stdout || "").trim();
        if (!/yuva/.test(job.probe)) { ok = false; job.log += "\nThe file has no transparency (alpha)."; }
      }
      job.state = ok ? "done" : "failed";
      job.progress = ok ? 100 : job.progress;
      if (ok) setTimeout(() => removeWork(work), 5000); // Windows keeps the folder locked for a moment
      done();
    });
  });
}

// ---------- http ----------
const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, `http://localhost:${PORT}`);
    const p = decodeURIComponent(u.pathname);

    if (req.method === "GET" && (p === "/" || p === "/index.html")) return send(res, 200, fs.readFileSync(path.join(TOOL, "app.html")), MIME[".html"]);
    if (req.method === "GET" && p === "/vendor/seguiemj.ttf") {
      if (!EMOJI_FONT) return send(res, 404, { error: "no emoji font" });
      return send(res, 200, fs.readFileSync(EMOJI_FONT), MIME[".ttf"]);
    }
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

    if (req.method === "POST" && p === "/api/render") {
      const b = await readBody(req);
      const id = `${Date.now()}-${++seq}`;
      const job = { id, state: "waiting", progress: 0, log: "", settings: b.settings || {}, name: cleanName(b.name) };
      job.file = uniqueOut(job.name);
      fs.writeFileSync(job.file + ".json", JSON.stringify({ name: job.name, settings: job.settings }, null, 2)); // the settings, so it can be remade
      jobs.set(id, job);
      queue = queue.then(() => runRender(job));
      return send(res, 200, { id, file: job.file });
    }
    if (req.method === "GET" && p === "/api/job") {
      const j = jobs.get(u.searchParams.get("id"));
      if (!j) return send(res, 404, { error: "no job" });
      return send(res, 200, { state: j.state, progress: j.progress, file: j.file, probe: j.probe, log: j.state === "failed" ? j.log : "" });
    }
    if (req.method === "GET" && p === "/api/renders") {
      const list = [];
      for (const day of fs.readdirSync(OUT)) {
        const d = path.join(OUT, day);
        if (!fs.statSync(d).isDirectory()) continue;
        for (const f of fs.readdirSync(d)) if (f.endsWith(".mov")) { const st = fs.statSync(path.join(d, f)); list.push({ file: path.join(d, f), name: f, day, size: st.size, time: st.mtimeMs }); }
      }
      list.sort((a, b) => b.time - a.time);
      return send(res, 200, list.slice(0, 40));
    }
    if (req.method === "POST" && p === "/api/reveal") {
      const b = await readBody(req);
      const f = path.resolve(String(b.file || OUT));
      if (f !== OUT && !inside(f, OUT)) return send(res, 400, { error: "outside Outputs" });
      spawn("explorer.exe", fs.existsSync(f) && fs.statSync(f).isFile() ? [`/select,${f}`] : [f], { detached: true, windowsHide: false }).unref();
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && p === "/api/settings-of") { // load the settings saved next to a render
      const b = await readBody(req);
      const f = path.resolve(String(b.file || ""));
      if (!inside(f, OUT) || !fs.existsSync(f + ".json")) return send(res, 404, { error: "no settings" });
      return send(res, 200, JSON.parse(fs.readFileSync(f + ".json", "utf8")));
    }
    if (p === "/api/styles") {
      if (req.method === "GET") {
        const list = fs.readdirSync(STYLES_DIR).filter((f) => f.endsWith(".json")).map((f) => {
          try { return { name: f.slice(0, -5), settings: JSON.parse(fs.readFileSync(path.join(STYLES_DIR, f), "utf8")) }; } catch { return null; }
        }).filter(Boolean);
        return send(res, 200, list);
      }
      if (req.method === "POST") {
        const b = await readBody(req);
        const name = cleanName(b.name);
        fs.writeFileSync(path.join(STYLES_DIR, `${name}.json`), JSON.stringify(b.settings || {}, null, 2));
        return send(res, 200, { ok: true, name });
      }
    }
    send(res, 404, { error: "not found" });
  } catch (e) {
    send(res, 500, { error: String(e && e.message || e) });
  }
});

const openBrowser = () => { if (process.argv.includes("--open")) spawn("cmd.exe", ["/c", "start", "", `http://localhost:${PORT}`], { detached: true, windowsHide: true }).unref(); };
server.on("error", (e) => {
  if (e.code === "EADDRINUSE") { console.log(`Text Animator is already running: http://localhost:${PORT}`); openBrowser(); setTimeout(() => process.exit(0), 1500); return; }
  throw e;
});
server.listen(PORT, "127.0.0.1", () => { console.log(`Text Animator running: http://localhost:${PORT}\nKeep this window open while you use it. Close it to stop.`); openBrowser(); });
