// Bridge: app window (GAN cube) -> WebSocket -> virtual Xbox 360 (ViGEmBus) + mouse
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');

const AUTOEXIT = process.argv.includes('--autoexit'); // exit when the window is closed (launched from the exe)
const PORT = 8765;

// log next to the program (for diagnostics)
try {
  const lf = fs.createWriteStream(path.join(__dirname, 'log.txt'), { flags: 'w' });
  lf.on('error', () => {});
  for (const k of ['log', 'error']) {
    const orig = console[k].bind(console);
    console[k] = (...a) => {
      try { orig(...a); } catch {}
      lf.write(new Date().toISOString() + ' ' + a.map(String).join(' ') + '\n');
    };
  }
} catch {}

// ---- virtual gamepad: created right away so games always see it ----
let pad = null;
try {
  const ViGEmClient = require('vigemclient');
  const client = new ViGEmClient();
  const e1 = client.connect();
  if (e1) throw e1;
  pad = client.createX360Controller();
  const e2 = pad.connect();
  if (e2) throw e2;
  console.log('Virtual Xbox 360 gamepad created');
} catch (e) {
  pad = null;
  console.error('ViGEmBus unavailable:', e.message || e);
}

// ---- mouse and active window: MouseHelper.exe (SendInput, GetForegroundWindow) ----
let helper = null, fgName = '';
const broadcast = o => { const s = JSON.stringify(o); for (const c of wss.clients) if (c.readyState === 1) c.send(s); };
function ensureHelper() {
  if (helper) return true;
  const exe = path.join(__dirname, 'MouseHelper.exe');
  if (!fs.existsSync(exe)) return false;
  helper = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  helper.on('exit', () => { helper = null; });
  helper.stdin.on('error', () => {});
  let buf = '';
  helper.stdout.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('fg ')) { fgName = line.slice(3); broadcast({ t: 'fg', name: fgName }); }
    }
  });
  return true;
}
function mouseCmd(line) {
  if (!ensureHelper()) return;
  try { helper.stdin.write(line + '\n'); } catch {}
}const mouseBtns = new Set();
function mouseButton(b, down) {
  if (down) mouseBtns.add(b); else mouseBtns.delete(b);
  mouseCmd(`b ${b} ${down ? 1 : 0}`);
}
function releaseMouse() { for (const b of [...mouseBtns]) mouseButton(b, false); }

const axes = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
const mouse = { on: false, sx: 900, sy: 900, dead: 0.1 };
let remX = 0, remY = 0, lastT = Date.now();
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (!mouse.on) { remX = remY = 0; return; }
  const f = v => { const a = Math.abs(v); if (a < mouse.dead) return 0; return Math.sign(v) * (a - mouse.dead) / (1 - mouse.dead); };
  remX += f(axes.rightX) * mouse.sx * dt;
  remY += -f(axes.rightY) * mouse.sy * dt; // stick up = mouse up
  const dx = Math.trunc(remX), dy = Math.trunc(remY);
  if (dx || dy) { remX -= dx; remY -= dy; mouseCmd(`m ${dx} ${dy}`); }
}, 8);

const dpad = { DPAD_LEFT: false, DPAD_RIGHT: false, DPAD_UP: false, DPAD_DOWN: false };
function resetAll() {
  for (const k in axes) axes[k] = 0;
  for (const k in dpad) dpad[k] = false;
  releaseMouse();
  if (!pad) return;
  for (const b of Object.values(pad.button)) b.setValue(false);
  for (const a of Object.values(pad.axis)) a.setValue(0);
}

const timers = {};
function apply(kind, name, v) {
  if (kind === 'mouse') return mouseButton(name, !!v);
  if (kind === 'axis' && name in axes) axes[name] = v;
  if (!pad) return;
  if (kind === 'button') {
    if (name in dpad) {
      dpad[name] = !!v;
      pad.axis.dpadHorz.setValue((dpad.DPAD_RIGHT ? 1 : 0) - (dpad.DPAD_LEFT ? 1 : 0));
      pad.axis.dpadVert.setValue((dpad.DPAD_UP ? 1 : 0) - (dpad.DPAD_DOWN ? 1 : 0));
      return;
    }
    pad.button[name].setValue(!!v);
  }
  else pad.axis[name].setValue(v);
}

// ---- static files ----
const types = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const root = path.join(__dirname, 'public');
const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

// ---- WebSocket ----
let clients = 0, everConnected = false, idleTimer = null;
const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  clients++; everConnected = true; clearTimeout(idleTimer);
  ws.send(JSON.stringify({ t: 'hello', driver: !!pad, fg: fgName }));
  ws.on('message', (data) => {
    let m; try { m = JSON.parse(data); } catch { return; }
    try {
      if (m.t === 'reset') return resetAll();
      if (m.t === 'mouse') { mouse.on = !!m.on; mouse.sx = +m.sx || 900; mouse.sy = +m.sy || 900; mouse.dead = Math.max(0, Math.min(0.9, +m.dead || 0)); return; }
      if (m.t === 'mbtn') return mouseButton(m.b, !!m.v);
      if (m.t === 'button' || m.t === 'axis') return apply(m.t, m.name, m.v);
      if (m.t === 'tap') {
        const key = m.kind + m.name, ms = Math.max(20, Math.min(1000, m.ms | 0 || 100));
        clearTimeout(timers[key]);
        apply(m.kind, m.name, m.kind === 'button' || m.kind === 'mouse' ? true : 1);
        timers[key] = setTimeout(() => apply(m.kind, m.name, m.kind === 'button' || m.kind === 'mouse' ? false : 0), ms);
      }
    } catch (e) { console.error(e.message, JSON.stringify(m)); }
  });
  ws.on('close', () => {
    clients--;
    resetAll();
    if (AUTOEXIT && clients === 0) idleTimer = setTimeout(() => { console.log('Window closed, exiting'); process.exit(0); }, 5000);
  });
});
process.on('exit', () => { try { releaseMouse(); if (helper) helper.kill(); } catch {} });
if (AUTOEXIT) setTimeout(() => { if (!everConnected) process.exit(0); }, 120000);

server.on('error', (e) => { console.error('Server:', e.message); process.exit(2); });
ensureHelper();
server.listen(PORT, '127.0.0.1', () => console.log(`Ready: http://localhost:${PORT}`));
