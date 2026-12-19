'use strict';

// ---------- 공통 ----------
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const SHORTCUT_NAME = '빠른알람';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// 길게 누르면 반복
function holdRepeat(el, fn) {
  let t1, t2;
  const stop = () => { clearTimeout(t1); clearInterval(t2); };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
    t1 = setTimeout(() => { t2 = setInterval(fn, 90); }, 400);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, stop));
}

function longPress(el, onShort, onLong) {
  let t, fired = false;
  el.addEventListener('pointerdown', () => {
    fired = false;
    t = setTimeout(() => { fired = true; onLong(); }, 600);
  });
  el.addEventListener('pointerup', () => { clearTimeout(t); if (!fired) onShort(); });
  ['pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => clearTimeout(t)));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---------- 상단 시계 ----------
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
function tickClock() {
  const d = new Date();
  $('now').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  $('date').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일`;
  renderPickInfo();
}

// ---------- 탭 ----------
document.querySelectorAll('.tabs button').forEach((b) => {
  b.addEventListener('click', () => showView(b.dataset.view));
});
function showView(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${name}`; });
  store.set('view', name);
  window.scrollTo(0, 0);
}

// ---------- 알람 (단축어 연동) ----------
function untilText(h, m) {
  const now = new Date();
  const t = new Date(now);
  t.setHours(h, m, 0, 0);
  if (t <= now) t.setDate(t.getDate() + 1);
  const mins = Math.round((t - now) / 60000);
  const hh = Math.floor(mins / 60), mm = mins % 60;
  const parts = [];
  if (hh) parts.push(`${hh}시간`);
  if (mm || !hh) parts.push(`${mm}분`);
  return `${t.getDate() !== now.getDate() ? '내일 ' : ''}${parts.join(' ')} 뒤에 울려요`;
}

function setAlarm(time) {
  const recent = store.get('recent', []).filter((r) => r.time !== time);
  recent.unshift({ time, at: Date.now() });
  store.set('recent', recent.slice(0, 6));
  renderRecent();

  const [h, m] = time.split(':').map(Number);
  toast(`${time} 알람 · ${untilText(h, m)}`);

  if (!store.get('setupDone', false)) {
    setTimeout(() => toast('처음이라면 설정 탭에서 단축어를 먼저 만들어 주세요'), 2300);
  }
  const url = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(time)}`;
  setTimeout(() => { window.location.href = url; }, 350);
}

// 몇 분 뒤
const REL = [5, 10, 20, 30, 60, 90];
function renderRel() {
  const box = $('relChips');
  box.innerHTML = '';
  REL.forEach((min) => {
    const b = document.createElement('button');
    b.className = 'chip';
    const label = min >= 60 ? `${min / 60 % 1 ? (min / 60).toFixed(1) : min / 60}시간` : `${min}분`;
    b.innerHTML = `+${label}<small></small>`;
    b.dataset.min = min;
    b.addEventListener('click', () => setAlarm(relTime(min)));
    box.appendChild(b);
  });
  updateRelSub();
}
function relTime(min) {
  const t = new Date(Date.now() + min * 60000);
  return `${pad(t.getHours())}:${pad(t.getMinutes())}`;
}
function updateRelSub() {
  document.querySelectorAll('#relChips .chip').forEach((b) => {
    b.querySelector('small').textContent = relTime(+b.dataset.min);
  });
}

// 자주 쓰는 시간
function renderFav() {
  const favs = store.get('favs', ['06:30', '07:00', '07:30']).sort();
  const box = $('favChips');
  box.innerHTML = '';
  favs.forEach((time) => {
    const b = document.createElement('button');
    b.className = 'chip';
    const [h] = time.split(':').map(Number);
    b.innerHTML = `${time}<small>${h < 12 ? '오전' : '오후'}</small>`;
    longPress(b, () => setAlarm(time), () => {
      if (confirm(`${time}을(를) 자주 쓰는 시간에서 뺄까요?`)) {
        store.set('favs', favs.filter((f) => f !== time));
        renderFav();
      }
    });
    box.appendChild(b);
  });
  if (!favs.length) {
    const p = document.createElement('div');
    p.className = 'chip add';
    p.style.gridColumn = '1 / -1';
    p.textContent = '아래에서 시간을 맞추고 ☆를 누르면 여기에 추가돼요';
    box.appendChild(p);
  }
}

// 직접 맞추기
let pick = store.get('pick', { h: 7, m: 0 });
function renderPick() {
  $('pickH').textContent = pad(pick.h);
  $('pickM').textContent = pad(pick.m);
  renderPickInfo();
  store.set('pick', pick);
}
function renderPickInfo() {
  const el = $('pickInfo');
  if (el) el.textContent = `${pick.h < 12 ? '오전' : '오후'} ${pick.h % 12 || 12}시${pick.m ? ' ' + pick.m + '분' : ''} · ${untilText(pick.h, pick.m)}`;
}
document.querySelectorAll('[data-step]').forEach((b) => {
  holdRepeat(b, () => {
    const s = b.dataset.step;
    if (s === 'h+') pick.h = (pick.h + 1) % 24;
    if (s === 'h-') pick.h = (pick.h + 23) % 24;
    if (s === 'm+') pick.m = (pick.m + 5) % 60;
    if (s === 'm-') pick.m = (pick.m + 55) % 60;
    renderPick();
  });
});
$('setAlarm').addEventListener('click', () => setAlarm(`${pad(pick.h)}:${pad(pick.m)}`));
$('addFav').addEventListener('click', () => {
  const time = `${pad(pick.h)}:${pad(pick.m)}`;
  const favs = store.get('favs', ['06:30', '07:00', '07:30']);
  if (favs.includes(time)) return toast('이미 자주 쓰는 시간에 있어요');
  favs.push(time);
  store.set('favs', favs);
  renderFav();
  toast(`${time} 추가됨`);
});

// 최근
function renderRecent() {
  const list = $('recent');
  const recent = store.get('recent', []);
  list.innerHTML = recent.length ? '' : '<li class="empty">아직 없어요</li>';
  recent.forEach((r) => {
    const li = document.createElement('li');
    const d = new Date(r.at);
    li.innerHTML = `<div><div class="t">${r.time}</div><div class="s">${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}에 맞춤</div></div>`;
    const again = document.createElement('button');
    again.textContent = '다시 맞추기';
    again.addEventListener('click', () => setAlarm(r.time));
    li.appendChild(again);
    list.appendChild(li);
  });
}

// ---------- 소리 ----------
let actx;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
// iOS는 사용자가 한 번 터치해야 소리를 낼 수 있음
document.addEventListener('pointerdown', () => audio(), { once: true });

function beep(when, freq = 880, dur = 0.12) {
  const a = audio();
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.6, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g).connect(a.destination);
  o.start(when);
  o.stop(when + dur + 0.02);
}
function chime() {
  const t = audio().currentTime + 0.02;
  [0, 0.18, 0.36].forEach((d, i) => beep(t + d, i === 2 ? 1175 : 988));
}

let ringLoop;
function ring(label) {
  $('ringSub').textContent = label;
  $('ringing').hidden = false;
  if (ringLoop) return;
  chime();
  ringLoop = setInterval(chime, 1200);
}
$('stopRing').addEventListener('click', () => {
  clearInterval(ringLoop);
  ringLoop = null;
  $('ringing').hidden = true;
  timers = timers.filter((t) => !(t.endAt && t.endAt <= Date.now()));
  saveTimers();
  renderTimers();
});
$('testSound').addEventListener('click', () => chime());

// ---------- 타이머 ----------
let timers = store.get('timers', []);
let tMin = store.get('tMin', 5);
const saveTimers = () => store.set('timers', timers);
const fmtDur = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};
const minLabel = (min) => (min >= 60 ? `${Math.floor(min / 60)}시간${min % 60 ? ' ' + (min % 60) + '분' : ''}` : `${min}분`);

function addTimer(min) {
  timers.push({ id: Date.now(), total: min * 60000, endAt: Date.now() + min * 60000, remaining: null });
  saveTimers();
  renderTimers();
  updateWakeLock();
  toast(`${minLabel(min)} 타이머 시작`);
}

const PRESETS = [1, 3, 5, 10, 15, 30];
function renderTimerChips() {
  const box = $('timerChips');
  box.innerHTML = '';
  PRESETS.forEach((min) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = minLabel(min);
    b.addEventListener('click', () => addTimer(min));
    box.appendChild(b);
  });
}
function renderTMin() { $('tMin').textContent = minLabel(tMin); store.set('tMin', tMin); }
document.querySelectorAll('[data-tstep]').forEach((b) => {
  holdRepeat(b, () => {
    const step = tMin >= 60 ? 5 : 1;
    tMin = b.dataset.tstep === 'm+' ? Math.min(600, tMin + step) : Math.max(1, tMin - (tMin > 60 ? 5 : 1));
    renderTMin();
  });
});
$('startTimer').addEventListener('click', () => addTimer(tMin));

function renderTimers() {
  const list = $('timers');
  list.innerHTML = '';
  timers.forEach((t) => {
    const li = document.createElement('li');
    li.className = 'timer';
    li.dataset.id = t.id;
    li.innerHTML = `
      <div class="left"><div class="rem"></div><div class="of">${fmtDur(t.total)} 타이머</div></div>
      <button class="pp"></button><button class="x">✕</button><div class="bar"></div>`;
    li.querySelector('.pp').addEventListener('click', () => {
      if (t.endAt) { t.remaining = t.endAt - Date.now(); t.endAt = null; }
      else { t.endAt = Date.now() + t.remaining; t.remaining = null; }
      saveTimers(); renderTimers(); updateWakeLock();
    });
    li.querySelector('.x').addEventListener('click', () => {
      timers = timers.filter((x) => x.id !== t.id);
      saveTimers(); renderTimers(); updateWakeLock();
    });
    list.appendChild(li);
  });
  updateTimerRows();
}

function updateTimerRows() {
  const now = Date.now();
  timers.forEach((t) => {
    const li = document.querySelector(`.timer[data-id="${t.id}"]`);
    if (!li) return;
    const rem = t.endAt ? t.endAt - now : t.remaining;
    const done = t.endAt && rem <= 0;
    li.classList.toggle('done', !!done);
    li.classList.toggle('paused', !t.endAt);
    li.querySelector('.rem').textContent = done ? '끝!' : fmtDur(rem);
    li.querySelector('.pp').textContent = t.endAt ? '❚❚' : '▶';
    li.querySelector('.pp').hidden = !!done;
    li.querySelector('.bar').style.width = `${Math.min(100, (1 - Math.max(0, rem) / t.total) * 100)}%`;
    if (done && !t.rang) {
      t.rang = true;
      saveTimers();
      ring(`${fmtDur(t.total)} 타이머`);
    }
  });
}

let wakeLock = null;
async function updateWakeLock() {
  const running = timers.some((t) => t.endAt && t.endAt > Date.now());
  try {
    if (running && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!running && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* 지원 안 되면 무시 */ }
}

// ---------- 스톱워치 ----------
let sw = store.get('sw', { start: null, acc: 0, laps: [] });
const swElapsed = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
const fmtSw = (ms) => {
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${pad(m)}:${pad(s)}.${pad(c)}`;
};
function renderSw() {
  $('swToggle').textContent = sw.start ? '정지' : (sw.acc ? '계속' : '시작');
  $('swToggle').style.background = sw.start ? 'var(--danger)' : '';
  $('swLap').textContent = sw.start || !sw.acc ? '랩' : '초기화';
  const list = $('laps');
  list.innerHTML = '';
  const splits = sw.laps.map((v, i) => v - (sw.laps[i - 1] || 0));
  const min = Math.min(...splits), max = Math.max(...splits);
  for (let i = splits.length - 1; i >= 0; i--) {
    const li = document.createElement('li');
    if (splits.length > 2 && splits[i] === min) li.className = 'best';
    if (splits.length > 2 && splits[i] === max) li.className = 'worst';
    li.innerHTML = `<span class="s">랩 ${i + 1}</span><span class="t">${fmtSw(splits[i])}</span>`;
    list.appendChild(li);
  }
  store.set('sw', sw);
}
$('swToggle').addEventListener('click', () => {
  if (sw.start) { sw.acc += Date.now() - sw.start; sw.start = null; }
  else sw.start = Date.now();
  renderSw();
});
$('swLap').addEventListener('click', () => {
  if (sw.start) sw.laps.push(swElapsed());
  else sw = { start: null, acc: 0, laps: [] };
  renderSw();
});

// ---------- 설정 ----------
$('scName').textContent = SHORTCUT_NAME;
$('testAlarm').addEventListener('click', () => {
  store.set('setupDone', true);
  setAlarm(relTime(1));
});

// ---------- 루프 ----------
function frame() {
  if (!$('view-stopwatch').hidden) $('swDisplay').textContent = fmtSw(swElapsed());
  requestAnimationFrame(frame);
}
setInterval(() => {
  tickClock();
  updateTimerRows();
  updateRelSub();
}, 250);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { wakeLock = null; updateWakeLock(); updateTimerRows(); }
});

// ---------- 시작 ----------
renderRel();
renderFav();
renderPick();
renderRecent();
renderTimerChips();
renderTMin();
renderTimers();
renderSw();
tickClock();
updateWakeLock();
showView(store.get('setupDone', false) ? store.get('view', 'alarm') : 'setup');
frame();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
