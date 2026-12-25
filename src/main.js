import { connectGanCube } from 'gan-web-bluetooth';

const $ = id => document.getElementById(id);
const log = s => { const l = $('log'); l.append(s + '\n'); l.scrollTop = 1e9; };
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================= settings: profiles (stored in the app's browser profile) =================
const defaultBinds = () => ({
  R: 'A', "R'": 'B', U: 'X', "U'": 'Y', F: 'RT', "F'": 'LT', L: 'LB', "L'": 'RB',
  D: 'L3', "D'": 'R3', B: 'BACK', "B'": 'START',
  U2: 'RESET', R2: 'DR', L2: 'DL', D2: 'DD', F2: 'DU', B2: 'RELEASEALL',
});
const defaultData = () => ({
  binds: defaultBinds(), types: {}, pulse: {}, // types[move] = 'toggle' | 'pulse'; pulse[move] = ms (empty = tapms)
  gyro: { on: true, dead: 6, smooth: 30, curve: 100, idle: 8,
    axes: { yaw: { t: 'RSX', max: 45, inv: false }, pitch: { t: 'LSY', max: 30, inv: true }, roll: { t: 'RSY', max: 30, inv: false } } },
  mouse: { on: false, speed: 1200, vert: 100, dead: 10 },
  dblms: 280, tapms: 100, combos: [],
});
const defaultG = () => ({ beep: true, autorc: true, lastCube: null });
const cleanPulse = p => Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {})
  .map(([k, v]) => [k, +v]).filter(([, v]) => Number.isFinite(v) && v > 0).map(([k, v]) => [k, clamp(Math.round(v), 20, 1000)]));
function mergeData(d = {}) {
  const def = defaultData();
  return {
    binds: { ...def.binds, ...d.binds }, types: { ...d.types }, pulse: cleanPulse(d.pulse),
    gyro: { ...def.gyro, ...d.gyro, axes: Object.fromEntries(Object.keys(def.gyro.axes).map(k => [k, { ...def.gyro.axes[k], ...(d.gyro?.axes?.[k]) }])) },
    mouse: { ...def.mouse, ...d.mouse }, dblms: d.dblms ?? def.dblms, tapms: clamp(Math.round(+d.tapms) || def.tapms, 20, 1000),
    combos: Array.isArray(d.combos) ? d.combos : [],
  };
}
function loadStore() {
  try {
    const s = JSON.parse(localStorage.getItem('profiles5') || 'null');
    if (s?.profiles?.length) return {
      profiles: s.profiles.map(p => ({ name: p.name || 'Profile', exe: p.exe || '', data: mergeData(p.data) })),
      active: clamp(s.active | 0, 0, s.profiles.length - 1), G: { ...defaultG(), ...s.G },
    };
  } catch {}
  try { // migrate from an older version
    const old = JSON.parse(localStorage.getItem('settings4') || 'null');
    if (old) return { profiles: [{ name: 'Default', exe: '', data: mergeData(old) }], active: 0, G: { ...defaultG(), beep: old.beep ?? true } };
  } catch {}
  return { profiles: [{ name: 'Default', exe: '', data: defaultData() }], active: 0, G: defaultG() };
}
let PR = loadStore();
let S = PR.profiles[PR.active].data;       // active profile data
const G = PR.G;                            // global settings
const save = () => localStorage.setItem('profiles5', JSON.stringify(PR));

// ================= game presets =================
// Each preset becomes a ready profile (binds, toggle/pulse types, gyro, timing, exe auto-switch).
const presetBinds = b => Object.fromEntries(Object.keys(defaultBinds()).map(k => [k, b[k] || 'none']));
const PRESETS = [
  {
    name: 'Minecraft (Java)',
    exe: 'javaw.exe',
    note: 'Controlify mod: left stick walks, right stick looks. R jump (A), R\' sneak toggle (R3), F mine (RT), F\' use (LT), U inventory (Y), U\' sprint toggle (L3), L/L\' hotbar, D/D\' strafe, B back/close GUI, B\' reset sticks, B twice release all.',
    data: {
      binds: presetBinds({
        R: 'A', "R'": 'R3', F: 'RT', "F'": 'LT', U: 'Y', "U'": 'L3', L: 'LB', "L'": 'RB',
        D: 'LSL', "D'": 'LSR', B: 'B', "B'": 'RESET', B2: 'RELEASEALL',
      }),
      types: { R: 'pulse', "R'": 'pulse', F: 'toggle', "F'": 'toggle', U: 'pulse', "U'": 'pulse', L: 'pulse', "L'": 'pulse', D: 'toggle', "D'": 'toggle', B: 'pulse', "B'": 'pulse' },
      pulse: { R: 120, "R'": 100, U: 100, "U'": 100, L: 80, "L'": 80, B: 100 },
      dblms: 280,
    },
  },
  {
    name: 'Roblox',
    exe: 'RobloxPlayerBeta.exe',
    note: 'Tilt to move (roll strafes), turn to look around. R jump, F/F\' triggers, U/U\' X/Y, L/L\' bumpers, D/D\' D-pad up/down, B menu, B\' leaderboard, B twice resets sticks/gyro.',
    data: {
      binds: presetBinds({
        R: 'A', "R'": 'B', F: 'RT', "F'": 'LT', U: 'X', "U'": 'Y', L: 'LB', "L'": 'RB',
        D: 'DU', "D'": 'DD', B: 'START', "B'": 'BACK', B2: 'RESET',
      }),
      types: { R: 'pulse', "R'": 'pulse', F: 'toggle', "F'": 'toggle', U: 'pulse', "U'": 'pulse', L: 'pulse', "L'": 'pulse', D: 'pulse', "D'": 'pulse', B: 'pulse', "B'": 'pulse' },
      pulse: { R: 100, "R'": 80, U: 80, "U'": 80, L: 70, "L'": 70, D: 70, "D'": 70, B: 90, "B'": 90 },
      gyro: { axes: { yaw: { t: 'RSX', max: 40 }, roll: { t: 'LSX', max: 30, inv: false } } },
    },
  },
  {
    name: 'Terraria',
    exe: 'Terraria.exe',
    note: 'Tilt left/right to walk, tilt forward/back and turn to aim the cursor. R jump (LT), R\' use (RT), F interact/grapple, U inventory, L/L\' hotbar, D smart cursor, D\' auto select, B map, B\' pause.',
    data: {
      binds: presetBinds({
        R: 'LT', "R'": 'RT', F: 'B', "F'": 'A', U: 'Y', "U'": 'X', L: 'LB', "L'": 'RB',
        D: 'R3', "D'": 'L3', B: 'BACK', "B'": 'START', B2: 'RESET',
      }),
      types: { R: 'pulse', "R'": 'toggle', F: 'pulse', "F'": 'pulse', U: 'pulse', "U'": 'pulse', L: 'pulse', "L'": 'pulse', D: 'pulse', "D'": 'toggle', B: 'pulse', "B'": 'pulse' },
      pulse: { R: 180, F: 100, "F'": 100, U: 100, "U'": 100, L: 80, "L'": 80, D: 100, B: 100, "B'": 100 },
      gyro: { axes: { yaw: { t: 'RSX', max: 35, inv: false }, pitch: { t: 'RSY', max: 30, inv: false }, roll: { t: 'LSX', max: 30, inv: false } } },
      tapms: 150,
    },
  },
];

// ================= connection to the local app =================
const ws = new WebSocket('ws://localhost:8765');
ws.onopen = () => { $('d-ws').classList.add('ok'); $('b-ws').style.display = 'none'; sendMouseCfg(); };
ws.onclose = () => { $('d-ws').classList.remove('ok'); $('b-ws').style.display = 'block'; };
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.t === 'hello') { $('d-drv').classList.toggle('ok', m.driver); $('b-drv').style.display = m.driver ? 'none' : 'block'; if (m.fg) onForeground(m.fg); }
  else if (m.t === 'fg') onForeground(m.name);
};
const rawSend = o => ws.readyState === 1 && ws.send(JSON.stringify(o));

// ================= action catalog =================
const BTN = {
  A: ['A', 'A'], B: ['B', 'B'], X: ['X', 'X'], Y: ['Y', 'Y'],
  LB: ['LB', 'LEFT_SHOULDER'], RB: ['RB', 'RIGHT_SHOULDER'],
  START: ['Start', 'START'], BACK: ['Back', 'BACK'], GUIDE: ['Guide', 'GUIDE'],
  L3: ['LS (left stick click)', 'LEFT_THUMB'], R3: ['RS (right stick click)', 'RIGHT_THUMB'],
  DU: ['D-pad up', 'DPAD_UP'], DD: ['D-pad down', 'DPAD_DOWN'], DL: ['D-pad left', 'DPAD_LEFT'], DR: ['D-pad right', 'DPAD_RIGHT'],
};
const TRG = { LT: ['LT', 'leftTrigger'], RT: ['RT', 'rightTrigger'] };
const MOUSE = { MLEFT: ['Mouse: left button', 'L'], MRIGHT: ['Mouse: right button', 'R'], MMID: ['Mouse: middle button', 'M'] };
const STK = {
  LSL: ['Left stick left', 'leftX', -1], LSR: ['Left stick right', 'leftX', 1], LSU: ['Left stick up', 'leftY', 1], LSD: ['Left stick down', 'leftY', -1],
  RSL: ['Right stick left', 'rightX', -1], RSR: ['Right stick right', 'rightX', 1], RSU: ['Right stick up', 'rightY', 1], RSD: ['Right stick down', 'rightY', -1],
};
const SPECIAL = {
  RESET: 'Reset sticks + zero gyro', RELEASEALL: 'Release all',
  MOUSETOGGLE: 'Toggle mouse', GYROTOGGLE: 'Toggle gyro', PAUSE: 'Pause / resume',
};
const nameOf = id => BTN[id]?.[0] ?? TRG[id]?.[0] ?? MOUSE[id]?.[0] ?? STK[id]?.[0] ?? SPECIAL[id] ?? id;

// ================= state =================
let conn = null, paused = false, lastMove = '-', batteryText = '';
const onSet = new Set();                 // switched-on toggles (action ids)
const pulseAx = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
const gyroOut = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
const lastAx = { leftX: 0, leftY: 0, rightX: 0, rightY: 0, leftTrigger: 0, rightTrigger: 0 };

// ================= gamepad view =================
const CHIPS = [['LEFT_SHOULDER','LB'],['RIGHT_SHOULDER','RB'],['leftTrigger','LT'],['rightTrigger','RT'],['BACK','Back'],['START','Start'],
  ['Y','Y'],['X','X'],['B','B'],['A','A'],['GUIDE','Guide'],['LEFT_THUMB','L3'],
  ['RIGHT_THUMB','R3'],['DPAD_UP','Up'],['DPAD_DOWN','Down'],['DPAD_LEFT','Left'],['DPAD_RIGHT','Right']];
const chipEl = {};
for (const [k, label] of CHIPS) { const d = document.createElement('div'); d.className = 'chip'; d.textContent = label; $('chips').append(d); chipEl[k] = d; }
const stickPos = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
function drawSticks() {
  for (const [id, x, y] of [['sL', 'leftX', 'leftY'], ['sR', 'rightX', 'rightY']])
    Object.assign($(id).firstChild.style, { left: 26 + stickPos[x] * 26 + 'px', top: 26 - stickPos[y] * 26 + 'px' });
}
function ui(o) {
  if (o.t === 'button') chipEl[o.name]?.classList.toggle('on', !!o.v);
  else if (o.name in stickPos) { stickPos[o.name] = o.v; drawSticks(); }
  else chipEl[o.name]?.classList.toggle('on', o.v > 0.5);
}
function out(o) { rawSend(o); ui(o); }

// ================= sound =================
let actx = null;
function beepN(n, freq = 660) {
  if (!G.beep) return;
  try {
    actx = actx || new AudioContext(); actx.resume();
    for (let i = 0; i < n; i++) {
      const t = actx.currentTime + i * 0.17, o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.start(t); o.stop(t + 0.13);
    }
  } catch {}
}

// ================= sticks: toggles + pulses + gyro =================
function pushAxes() {
  const tog = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
  for (const id of onSet) if (STK[id]) tog[STK[id][1]] += STK[id][2];
  for (const n of Object.keys(tog)) {
    const v = Math.round(clamp(tog[n] + pulseAx[n] + gyroOut[n]) * 100) / 100;
    if (v !== lastAx[n]) { lastAx[n] = v; out({ t: 'axis', name: n, v }); }
  }
}

// ================= running actions =================
const isHW = id => BTN[id] || TRG[id] || MOUSE[id];
function realize(id, on) {
  if (BTN[id]) return out({ t: 'button', name: BTN[id][1], v: on });
  if (TRG[id]) return out({ t: 'axis', name: TRG[id][1], v: on ? 1 : 0 });
  if (MOUSE[id]) return rawSend({ t: 'mbtn', b: MOUSE[id][1], v: on });
  if (STK[id]) return pushAxes();
}
function setOn(id, on) {
  if (on) onSet.add(id); else onSet.delete(id);
  realize(id, on); renderActive();
}
function pulse(id, ms = S.tapms) {
  ms = clamp(Math.round(+ms || S.tapms), 20, 1000);
  if (BTN[id] || TRG[id]) {
    const kind = BTN[id] ? 'button' : 'axis', name = (BTN[id] || TRG[id])[1];
    rawSend({ t: 'tap', kind, name, ms });
    ui({ t: kind, name, v: 1 }); setTimeout(() => ui({ t: kind, name, v: 0 }), Math.max(ms, 120));
  } else if (MOUSE[id]) rawSend({ t: 'tap', kind: 'mouse', name: MOUSE[id][1], ms });
  else if (STK[id]) {
    const [, axis, val] = STK[id]; pulseAx[axis] = val; pushAxes();
    setTimeout(() => { pulseAx[axis] = 0; pushAxes(); }, ms);
  }
}
function releaseAll() {
  for (const id of [...onSet]) { onSet.delete(id); realize(id, false); }
  renderActive(); pushAxes();
}
function resetSticks() {
  for (const id of [...onSet]) if (STK[id]) onSet.delete(id);
  for (const n of Object.keys(gyroOut)) gyroOut[n] = 0;
  gyro.ref = gyro.last; gyro.smoothed = null;
  renderActive(); pushAxes();
}
function special(id) {
  if (id === 'RESET') { resetSticks(); beepN(1, 520); }
  else if (id === 'RELEASEALL') { releaseAll(); resetSticks(); beepN(2, 440); }
  else if (id === 'MOUSETOGGLE') { S.mouse.on = !S.mouse.on; save(); syncMouseUi(); sendMouseCfg(); beepN(1, S.mouse.on ? 880 : 330); refreshOverlay(); }
  else if (id === 'GYROTOGGLE') { setGyro(!S.gyro.on); beepN(1, S.gyro.on ? 880 : 330); }
  else if (id === 'PAUSE') setPaused(!paused);
}
function runAct(id, type, force, mv) {
  if (!id || id === 'none') return;
  if (SPECIAL[id]) { if (id !== 'PAUSE' && paused && !force) return; return special(id); }
  if (!isHW(id) && !STK[id]) return;
  if (type === 'pulse') pulse(id, mv ? (S.pulse?.[mv] ?? S.tapms) : S.tapms); else setOn(id, !onSet.has(id));
}
const runBind = mv => runAct(S.binds[mv], S.types[mv] || 'toggle', false, mv);
function renderActive() {
  const a = $('active'); a.innerHTML = '';
  if (!onSet.size) a.innerHTML = '<span class="hint" style="margin:0">nothing held</span>';
  for (const id of onSet) {
    const p = document.createElement('span'); p.className = 'pill';
    p.textContent = nameOf(id); p.onclick = () => setOn(id, false); a.append(p);
  }
  refreshOverlay();
}

// ================= combos =================
const history = []; // { mv, t }
let recording = null; // moves captured while recording a combo
const COMBO_GAP = 1200;
function matchCombo() {
  for (const c of S.combos) {
    const n = c.seq.length; if (history.length < n) continue;
    const tail = history.slice(-n);
    if (tail.every((h, i) => h.mv === c.seq[i]) && tail.every((h, i) => i === 0 || h.t - tail[i - 1].t <= COMBO_GAP)) return c;
  }
  return null;
}

// ================= 180° detection =================
let pending = null; // { mv, timer }
const hasDouble = f => S.binds[f + '2'] && S.binds[f + '2'] !== 'none';
function flashCell(key) {
  const c = document.querySelector(`.act[data-m="${CSS.escape(key)}"]`);
  if (c) { c.classList.add('hit'); setTimeout(() => c.classList.remove('hit'), 450); }
}
function fire(mv) { if (paused) return; flashCell(mv); runBind(mv); }
function onMove(mv) {
  lastMove = mv; $('last').textContent = mv;
  if (recording) { recording.push(mv); $('comborec').firstChild.textContent = 'Recorded: ' + recording.join(' ') + ' '; return; }
  const now = Date.now();
  history.push({ mv, t: now }); while (history.length > 8) history.shift();
  const combo = paused ? null : matchCombo();
  if (combo) { // a combo overrides the normal binds of its last moves
    if (pending) { clearTimeout(pending.timer); pending = null; }
    history.length = 0; runAct(combo.id, combo.type || 'toggle'); refreshOverlay(); return;
  }
  const f = mv[0];
  if (pending) {
    if (pending.mv[0] === f) { // second quarter turn of the same face -> 180
      clearTimeout(pending.timer); pending = null;
      lastMove = f + '2'; $('last').textContent = lastMove; refreshOverlay(); return fire(f + '2');
    }
    clearTimeout(pending.timer); const p = pending.mv; pending = null; fire(p); // different face: run the deferred move now
  }
  if (S.dblms > 0 && hasDouble(f)) {
    pending = { mv, timer: setTimeout(() => { const p = pending?.mv; pending = null; if (p) fire(p); }, S.dblms) };
  } else fire(mv);
  refreshOverlay();
}

// ================= gyroscope =================
const GT = { none: 'Not used', RSX: 'Right stick X', RSY: 'Right stick Y', LSX: 'Left stick X', LSY: 'Left stick Y' };
const GAXIS = { RSX: 'rightX', RSY: 'rightY', LSX: 'leftX', LSY: 'leftY' };
const gyro = { ref: null, last: null, t: 0, smoothed: null, prev: null, still: 0, recentered: false };
const qmul = (a, b) => ({
  w: a.w*b.w - a.x*b.x - a.y*b.y - a.z*b.z, x: a.w*b.x + a.x*b.w + a.y*b.z - a.z*b.y,
  y: a.w*b.y - a.x*b.z + a.y*b.w + a.z*b.x, z: a.w*b.z + a.x*b.y - a.y*b.x + a.z*b.w,
});
const qconj = q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
const DEG = 180 / Math.PI;
// cube: +X red (right), +Y blue (away from you), +Z white (up)
function anglesOf(q) {
  const r = qmul(qconj(gyro.ref), q), { w, x, y, z } = r;
  const ayx = 2 * (x*y - w*z), ayy = 1 - 2 * (x*x + z*z), ayz = 2 * (y*z + w*x), axz = 2 * (x*z - w*y);
  return {
    yaw: Math.atan2(ayx, ayy) * DEG,            // + = turn right
    pitch: Math.asin(clamp(ayz)) * DEG,         // + = blue edge up
    roll: -Math.asin(clamp(axz)) * DEG,         // + = tilt right
  };
}
let lastAngleUi = 0;
function onGyro(q) {
  gyro.last = q; gyro.t = Date.now(); $('gwarn').textContent = '';
  if (!gyro.ref) gyro.ref = q;
  const raw = anglesOf(q);
  if (wiz.active) wiz.feed(raw);
  let a = { ...raw };
  const k = clamp(S.gyro.smooth / 100, 0, 0.95);
  if (gyro.smoothed) for (const n of ['yaw', 'pitch', 'roll']) a[n] = gyro.smoothed[n] + (a[n] - gyro.smoothed[n]) * (1 - k);
  gyro.smoothed = a;
  if (Date.now() - lastAngleUi > 100) {
    lastAngleUi = Date.now();
    $('gangles').textContent = `yaw ${a.yaw.toFixed(0)}  pitch ${a.pitch.toFixed(0)}  roll ${a.roll.toFixed(0)}`;
    for (const n of ['yaw', 'pitch', 'roll']) { const el = $('gbar-' + n); if (el) el.style.left = 50 + clamp(a[n] / S.gyro.axes[n].max) * 48 + '%'; }
  }
  if (!S.gyro.on || paused) return;
  const next = { leftX: 0, leftY: 0, rightX: 0, rightY: 0 }, dead = S.gyro.dead / 100, expo = S.gyro.curve / 100;
  for (const n of ['yaw', 'pitch', 'roll']) {
    const c = S.gyro.axes[n], ax = GAXIS[c.t]; if (!ax) continue;
    let v = clamp(a[n] / c.max); if (c.inv) v = -v;
    v = Math.abs(v) < dead ? 0 : Math.sign(v) * (Math.abs(v) - dead) / (1 - dead);
    next[ax] += Math.sign(v) * Math.pow(Math.abs(v), expo);
  }
  Object.assign(gyroOut, next); pushAxes();
  // auto-zero when the cube is still (drift compensation), only while the stick is near center
  if (S.gyro.idle > 0) {
    const p = gyro.prev; gyro.prev = raw;
    const moved = p ? Math.max(Math.abs(raw.yaw - p.yaw), Math.abs(raw.pitch - p.pitch), Math.abs(raw.roll - p.roll)) : 99;
    if (moved > 0.4) { gyro.still = 0; gyro.recentered = false; }
    else if (!gyro.still) gyro.still = Date.now();
    else if (!gyro.recentered && Date.now() - gyro.still > S.gyro.idle * 1000 && Math.max(...Object.values(next).map(Math.abs)) < 0.25) {
      gyro.ref = q; gyro.smoothed = null; gyro.recentered = true; log('Gyro: auto-zeroed (cube at rest)');
    }
  }
}
function setGyro(on) {
  S.gyro.on = on; save(); $('gon').checked = on; gyro.ref = null; gyro.smoothed = null;
  if (!on) { for (const n of Object.keys(gyroOut)) gyroOut[n] = 0; pushAxes(); }
  else setTimeout(() => { if (S.gyro.on && conn && Date.now() - gyro.t > 2500) $('gwarn').textContent = 'The cube sends no gyro data. This model probably does not support it.'; }, 3000);
  refreshOverlay();
}
function buildGyroTable() {
  const names = { yaw: 'Yaw', pitch: 'Pitch', roll: 'Roll' };
  let h = '<div class="h">Axis</div><div class="h">Controls</div><div class="h">Full angle (deg)</div><div class="h">Invert</div><div class="h">Now</div>';
  for (const n of ['yaw', 'pitch', 'roll']) {
    const c = S.gyro.axes[n];
    h += `<b>${names[n]}</b><select data-g="${n}" data-f="t">${Object.entries(GT).map(([k, l]) => `<option value="${k}"${k === c.t ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
      `<input type="number" min="5" max="90" value="${c.max}" data-g="${n}" data-f="max">` +
      `<label style="margin:0"><input type="checkbox" data-g="${n}" data-f="inv"${c.inv ? ' checked' : ''}> invert</label><div class="bar"><i id="gbar-${n}"></i></div>`;
  }
  $('gtable').innerHTML = h;
  $('gtable').querySelectorAll('[data-g]').forEach(el => el.onchange = () => {
    const c = S.gyro.axes[el.dataset.g], f = el.dataset.f;
    c[f] = f === 'inv' ? el.checked : f === 'max' ? clamp(+el.value || 30, 5, 90) : el.value; save();
  });
}
$('gon').onchange = () => setGyro($('gon').checked);
$('grecenter').onclick = () => { gyro.ref = gyro.last; gyro.smoothed = null; log('Gyro: zero set'); };

// ---- axis calibration wizard ----
const wiz = {
  active: false, step: 0, peak: null, used: new Set(), result: {},
  steps: [
    { t: 'Hold the cube level, the way you like', h: 'White on top, green toward you. Click Done to set the neutral position.', target: null },
    { t: 'Tilt the cube forward, as if walking forward', h: 'Hold the tilt and click Done. This becomes left stick up.', target: 'LSY' },
    { t: 'Turn the cube to the right, like a steering wheel', h: 'Hold the turn and click Done. This becomes right stick right (camera).', target: 'RSX' },
    { t: 'Tilt the cube so the camera would look up', h: 'Pick any comfortable tilt (not the one used for forward) and click Done.', target: 'RSY' },
  ],
  start() { this.active = true; this.step = 0; this.used = new Set(); this.result = {}; this.show(); $('wiz').style.display = 'flex'; },
  show() { const s = this.steps[this.step]; $('wizstep').textContent = `${this.step + 1}/${this.steps.length}. ${s.t}`; $('wizhint').textContent = s.h; this.peak = { yaw: 0, pitch: 0, roll: 0 }; },
  feed(a) { for (const n of ['yaw', 'pitch', 'roll']) if (Math.abs(a[n]) > Math.abs(this.peak[n])) this.peak[n] = a[n]; },
  next() {
    const s = this.steps[this.step];
    if (!s.target) { if (!gyro.last) { alert('The cube sends no gyro data.'); return this.close(); } gyro.ref = gyro.last; gyro.smoothed = null; }
    else {
      const order = ['yaw', 'pitch', 'roll'].filter(n => !this.used.has(n)).sort((a, b) => Math.abs(this.peak[b]) - Math.abs(this.peak[a]));
      const n = order[0];
      if (!n || Math.abs(this.peak[n]) < 8) { alert('Almost no movement detected. Repeat the step with a bigger tilt or turn.'); return this.show(); }
      this.used.add(n);
      this.result[n] = { t: s.target, inv: this.peak[n] < 0, max: clamp(Math.round(Math.abs(this.peak[n]) * 0.8), 15, 60) };
    }
    if (++this.step >= this.steps.length) return this.finish();
    this.show();
  },
  finish() {
    for (const n of ['yaw', 'pitch', 'roll']) S.gyro.axes[n] = this.result[n] || { t: 'none', max: S.gyro.axes[n].max, inv: false };
    save(); buildGyroTable(); this.close(); log('Axis calibration finished'); beepN(1, 880);
  },
  close() { this.active = false; $('wiz').style.display = 'none'; },
};
$('gcal').onclick = () => { if (!conn) return alert('Connect the cube first.'); if (!S.gyro.on) setGyro(true); wiz.start(); };
$('wiznext').onclick = () => wiz.next();
$('wizcancel').onclick = () => wiz.close();

// ---- sliders (refreshed when the profile changes) ----
const rangeRefresh = [];
function bindRange(id, get, set, fmt) {
  const el = $(id), lab = $(id + 'v');
  const refresh = () => { el.value = get(); lab.textContent = fmt(get()); };
  el.oninput = () => { set(+el.value); lab.textContent = fmt(+el.value); save(); };
  rangeRefresh.push(refresh); refresh();
}
bindRange('gdead', () => S.gyro.dead, v => S.gyro.dead = v, v => v + '%');
bindRange('gsmooth', () => S.gyro.smooth, v => S.gyro.smooth = v, v => v + '%');
bindRange('gcurve', () => S.gyro.curve, v => S.gyro.curve = v, v => (v / 100).toFixed(1));
bindRange('gidle', () => S.gyro.idle, v => S.gyro.idle = v, v => v ? v + ' s' : 'off');
bindRange('dblms', () => S.dblms, v => S.dblms = v, v => v ? v + ' ms' : 'off');
bindRange('tapms', () => S.tapms, v => {
  S.tapms = v;
  document.querySelectorAll('#sheet input[data-k="pulse"]').forEach(i => { i.placeholder = v; i.title = `Pulse length, ms (empty = ${v} ms)`; });
}, v => v + ' ms');

// ================= mouse =================
function sendMouseCfg() { rawSend({ t: 'mouse', on: S.mouse.on, sx: S.mouse.speed, sy: S.mouse.speed * S.mouse.vert / 100, dead: S.mouse.dead / 100 }); }
function syncMouseUi() { $('mon').checked = S.mouse.on; }
$('mon').onchange = () => { S.mouse.on = $('mon').checked; save(); sendMouseCfg(); refreshOverlay(); };
bindRange('mspeed', () => S.mouse.speed, v => { S.mouse.speed = v; sendMouseCfg(); }, v => v + ' px/s');
bindRange('mvert', () => S.mouse.vert, v => { S.mouse.vert = v; sendMouseCfg(); }, v => v + '%');
bindRange('mdead', () => S.mouse.dead, v => { S.mouse.dead = v; sendMouseCfg(); }, v => v + '%');
$('beep').checked = G.beep; $('beep').onchange = () => { G.beep = $('beep').checked; save(); };
$('autorc').checked = G.autorc; $('autorc').onchange = () => { G.autorc = $('autorc').checked; save(); };

// ================= bindings table and combos =================
const FACES = [
  ['R', '#e03131', 'Red', 'right'], ['L', '#ff922b', 'Orange', 'left'], ['U', '#f1f3f5', 'White', 'top'],
  ['D', '#fcc419', 'Yellow', 'bottom'], ['F', '#40c057', 'Green', 'front'], ['B', '#339af0', 'Blue', 'back'],
];
function optionsHtml(sel) {
  const o = (v, l) => `<option value="${v}"${v === sel ? ' selected' : ''}>${l}</option>`;
  const g = (t, items) => `<optgroup label="${t}">${items.join('')}</optgroup>`;
  return o('none', 'Nothing') +
    g('Gamepad buttons', Object.entries(BTN).map(([k, v]) => o(k, v[0]))) +
    g('Triggers', Object.entries(TRG).map(([k, v]) => o(k, v[0]))) +
    g('Stick directions', Object.entries(STK).map(([k, v]) => o(k, v[0]))) +
    g('Mouse', Object.entries(MOUSE).map(([k, v]) => o(k, v[0]))) +
    g('Special', Object.entries(SPECIAL).map(([k, v]) => o(k, v)));
}
const typeHtml = type => `<option value="toggle"${type === 'toggle' ? ' selected' : ''}>toggle</option><option value="pulse"${type === 'pulse' ? ' selected' : ''}>pulse</option>`;
function cellHtml(mv) {
  const pv = S.pulse?.[mv];
  return `<div class="act" data-m="${mv}"><select data-m="${mv}" data-k="bind">${optionsHtml(S.binds[mv] || 'none')}</select>` +
    `<select data-m="${mv}" data-k="type">${typeHtml(S.types[mv] || 'toggle')}</select>` +
    `<input type="number" data-m="${mv}" data-k="pulse" min="20" max="1000" step="10" placeholder="${S.tapms}" value="${esc(pv ?? '')}" title="Pulse length, ms (empty = ${S.tapms} ms)"></div>`;
}
function renderSheet() {
  let h = '<div class="h">Face</div><div class="h">Clockwise</div><div class="h">Counter-clockwise</div><div class="h">180° (either way)</div>';
  for (const [f, color, name, pos] of FACES)
    h += `<div class="face"><i class="sw" style="background:${color}"></i><div><b>${name}</b><small>${pos} · ${f}</small></div></div>` +
      cellHtml(f) + cellHtml(f + "'") + cellHtml(f + '2');
  $('sheet').innerHTML = h;
  $('sheet').querySelectorAll('select').forEach(s => s.onchange = () => {
    const mv = s.dataset.m;
    if (s.dataset.k === 'bind') S.binds[mv] = s.value; else S.types[mv] = s.value;
    save();
  });
  $('sheet').querySelectorAll('input[data-k="pulse"]').forEach(inp => inp.onchange = () => {
    const mv = inp.dataset.m, v = Math.round(+inp.value);
    if (inp.value.trim() === '' || !Number.isFinite(v)) { delete S.pulse[mv]; inp.value = ''; }
    else { S.pulse[mv] = clamp(v, 20, 1000); inp.value = S.pulse[mv]; }
    save();
  });
}
function renderCombos() {
  const box = $('combos'); box.innerHTML = '';
  S.combos.forEach((c, i) => {
    const row = document.createElement('div'); row.className = 'row'; row.style.margin = '6px 0';
    row.innerHTML = `<b style="min-width:120px">${esc(c.seq.join(' '))}</b><span>&rarr;</span>` +
      `<select data-i="${i}" data-k="id" style="width:auto;min-width:200px">${optionsHtml(c.id || 'none')}</select>` +
      `<select data-i="${i}" data-k="type" style="width:auto">${typeHtml(c.type || 'toggle')}</select><button class="sm" data-del="${i}">Remove</button>`;
    box.append(row);
  });
  box.querySelectorAll('select').forEach(s => s.onchange = () => { S.combos[+s.dataset.i][s.dataset.k] = s.value; save(); });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.combos.splice(+b.dataset.del, 1); save(); renderCombos(); });
}
$('comboadd').onclick = () => {
  recording = [];
  const r = $('comborec'); r.innerHTML = 'Recorded: ';
  const done = document.createElement('button'); done.className = 'sm'; done.textContent = 'Done';
  const cancel = document.createElement('button'); cancel.className = 'sm'; cancel.textContent = 'Cancel';
  const stop = ok => { if (ok && recording.length >= 2) { S.combos.push({ seq: recording.slice(0, 5), id: 'none', type: 'toggle' }); save(); renderCombos(); } recording = null; r.textContent = ''; };
  done.onclick = () => stop(true); cancel.onclick = () => stop(false);
  r.append(done, ' ', cancel);
};

// ================= profiles =================
function refreshAll() {
  syncMouseUi(); $('gon').checked = S.gyro.on;
  rangeRefresh.forEach(f => f()); buildGyroTable(); renderSheet(); renderCombos(); renderProfiles();
  gyro.ref = null; gyro.smoothed = null; refreshOverlay();
}
function switchProfile(i, auto) {
  if (i === PR.active) return;
  releaseAll(); resetSticks(); if (pending) { clearTimeout(pending.timer); pending = null; }
  PR.active = i; S = PR.profiles[i].data; save(); refreshAll(); sendMouseCfg();
  log(`Profile: ${PR.profiles[i].name}${auto ? ' (auto)' : ''}`); beepN(1, 740);
}
function renderProfiles() {
  $('prof').innerHTML = PR.profiles.map((p, i) => `<option value="${i}"${i === PR.active ? ' selected' : ''}>${esc(p.name)}${p.exe ? ' (' + esc(p.exe) + ')' : ''}</option>`).join('');
  $('profexe').value = PR.profiles[PR.active].exe;
  $('profbind').textContent = 'Use active window: ' + (lastFg || '-');
}
$('prof').onchange = () => switchProfile(+$('prof').value);
$('profexe').onchange = () => { PR.profiles[PR.active].exe = $('profexe').value.trim(); save(); renderProfiles(); };
$('profnew').onclick = () => {
  const name = prompt('Name of the new profile (a copy of the current one):', PR.profiles[PR.active].name + ' copy'); if (!name) return;
  PR.profiles.push({ name, exe: '', data: JSON.parse(JSON.stringify(S)) }); save(); switchProfile(PR.profiles.length - 1);
};
$('profren').onclick = () => { const p = PR.profiles[PR.active], n = prompt('Profile name:', p.name); if (n) { p.name = n; save(); renderProfiles(); } };
$('profdel').onclick = () => {
  if (PR.profiles.length < 2) return alert('You cannot delete the only profile.');
  if (!confirm('Delete profile "' + PR.profiles[PR.active].name + '"?')) return;
  PR.profiles.splice(PR.active, 1); PR.active = 0; S = PR.profiles[0].data; save(); refreshAll(); sendMouseCfg();
};
let lastFg = '';
const BROWSERS = /^(chrome|msedge)\.exe$/i;
function onForeground(name) {
  if (!name || BROWSERS.test(name)) return;
  lastFg = name; $('fgname').textContent = name; $('profbind').textContent = 'Use active window: ' + name;
  const idx = PR.profiles.findIndex(p => p.exe && p.exe.toLowerCase() === name.toLowerCase());
  if (idx >= 0) switchProfile(idx, true);
}
$('profbind').onclick = () => { if (!lastFg) return; PR.profiles[PR.active].exe = lastFg; save(); renderProfiles(); };

// game presets: create a ready profile (binds + types + gyro/mouse + exe auto-switch)
$('preset').innerHTML = PRESETS.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('');
const syncPresetHint = () => { $('presethint').textContent = PRESETS[+$('preset').value]?.note || ''; };
$('preset').onchange = syncPresetHint; syncPresetHint();
$('presetnew').onclick = () => {
  const p = PRESETS[+$('preset').value]; if (!p) return;
  const data = mergeData(JSON.parse(JSON.stringify(p.data)));
  const i = PR.profiles.findIndex(x => x.name.toLowerCase() === p.name.toLowerCase() || (p.exe && x.exe && x.exe.toLowerCase() === p.exe.toLowerCase()));
  if (i >= 0) {
    if (!confirm(`Replace profile "${PR.profiles[i].name}" with the "${p.name}" preset?`)) return;
    Object.assign(PR.profiles[i], { name: p.name, exe: p.exe, data });
    save();
    if (i === PR.active) {
      releaseAll(); resetSticks(); if (pending) { clearTimeout(pending.timer); pending = null; }
      S = data; refreshAll(); sendMouseCfg();
    }
    else switchProfile(i);
  } else {
    PR.profiles.push({ name: p.name, exe: p.exe, data });
    save(); switchProfile(PR.profiles.length - 1);
  }
  log('Profile from preset: ' + p.name);
};

$('reset').onclick = () => { if (confirm('Restore the default bindings for this profile?')) { S.binds = defaultBinds(); S.types = {}; S.pulse = {}; save(); renderSheet(); } };
$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(PR, null, 2)], { type: 'application/json' }));
  a.download = 'gan-cube-gamepad-settings.json'; a.click();
};
$('import').onclick = () => $('importfile').click();
$('importfile').onchange = async () => {
  try {
    const t = await $('importfile').files[0].text(); JSON.parse(t);
    localStorage.setItem('profiles5', t); location.reload();
  } catch { alert('Could not read the file'); }
};

// ================= pause =================
function setPaused(p) {
  paused = p; $('pause').textContent = p ? 'Resume' : 'Pause';
  $('pause').classList.toggle('on', p); $('pausebanner').style.display = p ? 'block' : 'none';
  if (p) { releaseAll(); for (const n of Object.keys(gyroOut)) gyroOut[n] = 0; pushAxes(); } else { gyro.ref = gyro.last; gyro.smoothed = null; }
  refreshOverlay();
}
$('pause').onclick = () => setPaused(!paused);
$('relall').onclick = () => { releaseAll(); resetSticks(); };

// ================= always-on-top overlay (Document Picture-in-Picture) =================
let ovWin = null;
async function openOverlay() {
  if (!window.documentPictureInPicture) return alert('This browser does not support the overlay (Chrome/Edge 116+ required).');
  if (ovWin && !ovWin.closed) { ovWin.close(); return; }
  try {
    ovWin = await documentPictureInPicture.requestWindow({ width: 270, height: 150 });
    ovWin.document.head.innerHTML = '<style>body{margin:0;background:#1d1d1b;color:#e6e6e1;font:13px system-ui,sans-serif;padding:8px}' +
      '.p{display:inline-block;background:#e6e6e1;color:#1d1d1b;border-radius:3px;padding:1px 7px;margin:2px 2px 0 0}.m{color:#8d8d85}.on{color:#4cc27d}.off{color:#e5685e}</style>';
    ovWin.addEventListener('pagehide', () => { ovWin = null; });
    refreshOverlay();
  } catch (e) { log('Overlay: ' + e.message); }
}
function refreshOverlay() {
  if (!ovWin || ovWin.closed) return;
  const st = (on, t) => `<span class="${on ? 'on' : 'off'}">&#9679;</span> ${t}`;
  const pills = [...onSet].map(id => `<span class="p">${esc(nameOf(id))}</span>`).join('') || '<span class="m">nothing held</span>';
  ovWin.document.body.innerHTML =
    `<div><b>${esc(PR.profiles[PR.active].name)}</b> ${paused ? ' - PAUSED' : ''} <span class="m">${esc(batteryText)}</span></div>` +
    `<div>${st(!!conn, 'cube')} &nbsp; ${st(S.gyro.on, 'gyro')} &nbsp; ${st(S.mouse.on, 'mouse')}</div>` +
    `<div class="m" style="margin:4px 0">move: ${esc(lastMove)}</div><div>${pills}</div>`;
}
$('overlay').onclick = openOverlay;

// ================= MAC: auto -> cache -> manual entry =================
const macCache = () => { try { return JSON.parse(localStorage.getItem('macs') || '{}'); } catch { return {}; } };
const macProvider = silent => async (device, isFallback) => {
  const c = macCache();
  if (c[device.id]) return c[device.id];
  if (!isFallback || silent) return null;
  const mac = prompt(`Could not detect the MAC address of ${device.name} automatically.\nEnter it (format AA:BB:CC:DD:EE:FF):`);
  return mac ? mac.trim() : null;
};
const saveMac = (d, mac) => { const c = macCache(); c[d.id] = mac; localStorage.setItem('macs', JSON.stringify(c)); };

// ================= connection and auto-reconnect =================
let wantConn = false, rcTimer = null, rcActive = false;
function showConnected(on) {
  $('welcome').style.display = on ? 'none' : 'block';
  $('main').style.display = on ? 'block' : 'none';
  $('d-cube').classList.toggle('ok', on);
  if (!on) { batteryText = ''; $('battery').textContent = ''; }
  refreshOverlay();
}
async function findSaved() {
  try {
    if (!navigator.bluetooth?.getDevices || !G.lastCube) return null;
    return (await navigator.bluetooth.getDevices()).find(d => d.id === G.lastCube.id) || null;
  } catch { return null; }
}
async function connectCube(device, silent) {
  if (device) navigator.bluetooth.requestDevice = async () => device; // reuse an already known cube, no picker
  let dev, c;
  try { c = await connectGanCube(async (d, fb) => { dev = d; return macProvider(silent)(d, fb); }); }
  finally { if (device) delete navigator.bluetooth.requestDevice; }
  if (dev?.mac) saveMac(dev, dev.mac);
  if (dev?.id) { G.lastCube = { id: dev.id }; save(); }
  conn = c; wantConn = true; releaseAll(); resetSticks(); gyro.ref = null; gyro.smoothed = null; setPaused(false);
  stopReconnect();
  $('cubename').textContent = c.deviceName + (dev?.mac ? ` - MAC ${dev.mac}` : '');
  log('Connected: ' + $('cubename').textContent);
  showConnected(true); beepN(1, 880);
  c.events$.subscribe(e => {
    if (e.type === 'MOVE') { log('move ' + e.move); onMove(e.move); }
    else if (e.type === 'GYRO') onGyro(e.quaternion);
    else if (e.type === 'BATTERY') { batteryText = 'Battery ' + e.batteryLevel + '%'; $('battery').textContent = batteryText; refreshOverlay(); }
    else if (e.type === 'DISCONNECT') onCubeLost();
  });
  try { await c.sendCubeCommand({ type: 'REQUEST_BATTERY' }); } catch {}
}
function onCubeLost() {
  log('Cube disconnected'); releaseAll(); resetSticks(); rawSend({ t: 'reset' }); conn = null; showConnected(false); beepN(2, 330);
  if (wantConn && G.autorc) startReconnect();
}
function startReconnect() {
  if (rcActive) return; rcActive = true; $('rcbanner').style.display = 'block';
  const attempt = async () => {
    if (!rcActive) return;
    try { const d = await findSaved(); if (d) { await connectCube(d, true); return; } } catch (e) { log('Reconnect: ' + e.message); }
    if (rcActive) rcTimer = setTimeout(attempt, 4000);
  };
  rcTimer = setTimeout(attempt, 1500);
}
function stopReconnect() { rcActive = false; clearTimeout(rcTimer); $('rcbanner').style.display = 'none'; }
$('rccancel').onclick = () => { wantConn = false; stopReconnect(); };

async function connect() {
  const b = $('conn'); b.disabled = true; b.textContent = 'Connecting... (up to 10 s)';
  try { actx = actx || new AudioContext(); await connectCube(null, false); }
  catch (err) {
    log('Error: ' + err.message);
    if (!/cancel|chosen/i.test(err.message)) alert('Could not connect: ' + err.message + '\n\nMake sure the cube is awake (turn a face) and not connected to another app.');
  }
  b.disabled = false; b.textContent = 'Connect cube';
}
$('conn').onclick = connect;
$('disc').onclick = () => { wantConn = false; stopReconnect(); conn?.disconnect(); };
$('test').onclick = async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (const n of ['A', 'B', 'X', 'Y']) { pulse(n); await wait(400); }
  for (const id of ['LSR', 'LSU', 'LSL', 'LSD']) { pulse(id); await wait(350); }
};

// ================= start =================
refreshAll(); renderActive(); drawSticks(); showConnected(false);
// reconnect to the last cube without the picker, if it is nearby
(async () => {
  if (!G.autorc) return;
  const d = await findSaved(); if (!d) return;
  wantConn = true; startReconnect();
})();
