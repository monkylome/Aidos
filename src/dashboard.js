// dashboard.js: the local page where you answer Aidos's questions and see who got what.
// Opens on this computer, or on your phone on the same Wi-Fi (AIDOS_LAN=1).
// Every request needs the secret token in the link, so no other web page can answer for you.

import http from "node:http";
import os from "node:os";

export function startDashboard({ port, lan, token, getState, decide, erasure, log }) {
  const host = lan ? "0.0.0.0" : "127.0.0.1";

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const given = url.searchParams.get("t") || req.headers["x-aidos-token"];
    const json = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (given !== token) { res.writeHead(403); return res.end("Open the link with its token (see data/dashboard-url.txt)."); }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      return res.end(PAGE);
    }
    if (req.method === "GET" && url.pathname === "/api/state") return json(200, getState());
    if (req.method === "GET" && url.pathname === "/api/erasure") {
      const letter = erasure(url.searchParams.get("recipient"));
      return letter ? json(200, letter) : json(404, { error: "Nothing was sent to this recipient." });
    }
    if (req.method === "POST" && url.pathname === "/api/decide") {
      let body = "";
      for await (const chunk of req) body += chunk;
      try {
        const { id, choice } = JSON.parse(body);
        return decide(id, choice) ? json(200, { ok: true }) : json(404, { error: "This question has expired." });
      } catch { return json(400, { error: "Bad request" }); }
    }
    res.writeHead(404); res.end();
  });

  return new Promise((resolve) => {
    let tries = 0;
    server.on("error", (err) => {
      if (err.code === "EADDRINUSE" && tries++ < 10) return server.listen(++port, host);
      log(`dashboard could not start: ${err.message}. Questions will time out and nothing will be sent.`);
      resolve(null);
    });
    server.on("listening", () => {
      const where = lan ? lanAddress() : "127.0.0.1";
      resolve(`http://${where}:${port}/?t=${token}`);
    });
    server.listen(port, host);
  });
}

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === "IPv4" && !a.internal) return a.address;
  }
  return "127.0.0.1";
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aidos</title>
<style>
  :root { color-scheme:light dark; --ink:#1b1d21; --muted:#6b7079; --line:#e3e5e8; --bg:#f7f7f5; --card:#fff; --head:#fafafa; --ok:#1f7a4d; --warn:#a15c00; --no:#b3261e; --accent:#2b4acb; --ok-bg:#e3f3ea; --no-bg:#fbe7e5; --accent-bg:#eef0fb; --mark:#1b1d21; --dot:#15803d }
  @media (prefers-color-scheme: dark) { :root { --ink:#e6eaf0; --muted:#8b95a3; --line:#263040; --bg:#0b0f14; --card:#121821; --head:#0f141b; --ok:#4ade80; --warn:#fbbf24; --no:#f87171; --accent:#93a8ff; --ok-bg:#12301f; --no-bg:#3a1517; --accent-bg:#1b2240; --mark:#e6eaf0; --dot:#4ade80 } }
  * { box-sizing:border-box } body { margin:0; font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif; color:var(--ink); background:var(--bg) }
  main { max-width:920px; margin:0 auto; padding:24px 16px 64px }
  h1 { font-size:22px; margin:0 } .sub { color:var(--muted); margin:2px 0 24px }
  h2 { font-size:15px; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); margin:32px 0 10px }
  .ask { background:var(--card); border:2px solid var(--warn); border-radius:12px; padding:16px; margin-bottom:12px }
  .ask b { font-size:17px } .why { color:var(--muted); margin:4px 0 12px } .val { font-family:ui-monospace,monospace }
  .btns { display:flex; flex-wrap:wrap; gap:8px } button { font:inherit; border-radius:8px; border:1px solid var(--line); background:var(--card); color:var(--ink); padding:9px 14px; cursor:pointer }
  button.yes { background:var(--ok); color:#fff; border-color:var(--ok) } button.no { background:var(--no); color:#fff; border-color:var(--no) }
  .timer { color:var(--warn); font-size:13px; margin-top:8px } .empty { color:var(--muted); padding:8px 0 }
  table { width:100%; border-collapse:collapse; background:var(--card); border:1px solid var(--line); border-radius:10px; overflow:hidden }
  th,td { text-align:left; padding:8px 10px; border-bottom:1px solid var(--line); vertical-align:top; font-size:14px } th { background:var(--head); color:var(--muted); font-weight:600 }
  .tag { display:inline-block; padding:1px 8px; border-radius:99px; font-size:12px; font-weight:600 }
  .allow,.transform { background:var(--ok-bg); color:var(--ok) } .block,.deny,.timeout { background:var(--no-bg); color:var(--no) } .redact { background:var(--accent-bg); color:var(--accent) }
  .rcpt { display:flex; justify-content:space-between; align-items:center; background:var(--card); border:1px solid var(--line); border-radius:10px; padding:12px 14px; margin-bottom:8px; gap:12px }
  textarea { width:100%; min-height:320px; font:13px/1.5 ui-monospace,monospace; padding:12px; border-radius:8px; border:1px solid var(--line); margin-top:10px; background:var(--card); color:var(--ink) }
  header { display:flex; align-items:center; gap:12px } header svg { width:36px; height:36px; flex-shrink:0 }
  @media (max-width:640px){ .hide-s { display:none } }
</style></head><body><main>
<header><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 102 V56 A30 30 0 0 1 90 56 V102" fill="none" stroke="var(--mark)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><line x1="16" y1="102" x2="104" y2="102" stroke="var(--mark)" stroke-width="8" stroke-linecap="round"/><circle cx="60" cy="80" r="9" fill="var(--dot)"/></svg><h1>Aidos</h1></header><p class="sub">Nothing personal leaves without your say. If you don't answer, nothing is sent.</p>
<h2>Waiting for you</h2><div id="asks"></div>
<h2>Who got what</h2><div id="rcpts"></div><div id="letter"></div>
<h2>History</h2><div id="hist"></div>
</main><script>
const T = new URLSearchParams(location.search).get("t");
const api = (p, o = {}) => fetch(p, { ...o, headers: { "x-aidos-token": T, "content-type": "application/json" } }).then(r => r.json());
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const tag = a => '<span class="tag ' + a + '">' + ({ allow:"sent", transform:"sent as range", block:"blocked", deny:"not sent", redact:"sent hidden", timeout:"no answer: not sent" }[a] || a) + '</span>';
async function choose(id, choice) { await api("/api/decide", { method:"POST", body: JSON.stringify({ id, choice }) }); load(); }
async function letter(r) {
  const l = await api("/api/erasure?recipient=" + encodeURIComponent(r));
  document.getElementById("letter").innerHTML = l.text ? '<p>Reply due by <b>' + l.deadline + '</b>. Read it, then send it from your own email.</p><textarea>' + esc(l.text) + '</textarea><div class="btns"><button onclick="navigator.clipboard.writeText(document.querySelector(\\'textarea\\').value)">Copy</button></div>' : esc(l.error);
}
async function load() {
  const s = await api("/api/state");
  document.getElementById("asks").innerHTML = s.pending.length ? s.pending.map(p =>
    '<div class="ask"><b>' + esc(p.recipient) + '</b> wants your <b>' + esc(p.label) + '</b> <span class="val">' + esc(p.value) + '</span>' +
    '<div class="why">For: ' + esc(p.purpose || "not stated") + ' · ' + esc(p.reason) + '</div><div class="btns">' +
    '<button class="yes" onclick="choose(\\'' + p.id + '\\',\\'once\\')">Send once</button>' +
    '<button onclick="choose(\\'' + p.id + '\\',\\'always\\')">Always to ' + esc(p.recipient) + '</button>' +
    '<button onclick="choose(\\'' + p.id + '\\',\\'redact\\')">Send hidden</button>' +
    '<button class="no" onclick="choose(\\'' + p.id + '\\',\\'deny\\')">Don\\'t send</button></div>' +
    '<div class="timer">No answer in ' + Math.max(0, Math.round((p.expires - Date.now()) / 1000)) + 's means: not sent.</div></div>').join("")
    : '<div class="empty">Nothing right now.</div>';
  const by = {}; for (const h of s.history) if (h.sent) (by[h.recipient] ||= new Set()).add(h.label);
  document.getElementById("rcpts").innerHTML = Object.keys(by).length ? Object.entries(by).map(([r, set]) =>
    '<div class="rcpt"><div><b>' + esc(r) + '</b><br><span class="sub">' + esc([...set].join(", ")) + '</span></div><button onclick="letter(\\'' + esc(r) + '\\')">Ask to delete</button></div>').join("")
    : '<div class="empty">Nothing personal has been sent yet.</div>';
  document.getElementById("hist").innerHTML = s.history.length ? '<table><tr><th>When</th><th>To</th><th>What</th><th class="hide-s">Why</th><th>Result</th></tr>' +
    s.history.slice().reverse().map(h => '<tr><td>' + new Date(h.at).toLocaleString() + '</td><td>' + esc(h.recipient) + '</td><td>' + esc(h.label) + ' <span class="val">' + esc(h.value) + '</span></td><td class="hide-s">' + esc(h.reason) + '</td><td>' + tag(h.action) + '</td></tr>').join("") + '</table>'
    : '<div class="empty">No history yet.</div>';
}
load(); setInterval(load, 1500);
</script></body></html>`;
