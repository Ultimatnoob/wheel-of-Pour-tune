// Wheel of Pour-tune: room lobby over PeerJS (WebRTC, no game server).
//
// Star topology: the host's phone is the hub. Each player holds one connection
// to the host, and the host relays lobby and game state to everyone.

const ID_PREFIX = 'wheel-of-pour-tune-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 (easy to misread)
const CODE_LENGTH = 6;

// A list wheel is described by a config. LISTS is the order of the wheels in a game:
// the order in LISTS is the spin order. Nothing else in this file names a specific list.
const SPIRIT_LIST = {
  id: 'spirit',
  title: 'Spirits',
  noun: 'spirit',
  summaryLabel: 'Spirit',
  storageKey: 'wheel-of-pour-tune.spirits',
  defaults: [
    'Whiskey (bourbon or rye)',
    'Gin',
    'Vodka',
    'Agave (tequila or mezcal)',
    'Sugarcane (white rum, dark rum, or cachaça)',
    'Brandy/Cognac',
    'Amaro (Montenegro, Averna, Nonino, Cynar)',
    'Wild card',
  ],
};
const THEME_LIST = {
  id: 'theme',
  title: 'Themes',
  noun: 'theme',
  summaryLabel: 'Theme',
  storageKey: 'wheel-of-pour-tune.themes',
  defaults: ['Tiki', 'Brunch', 'Dessert', 'Holiday', 'Sour', 'Spirit-forward', 'Low-ABV', 'Color challenge'],
};
const LISTS = [SPIRIT_LIST, THEME_LIST];
const SPIN_DURATION_MS = 4000;
const MIN_PLAYERS = 2;

// Round timer: host picks the length in the lobby; it is frozen at Start.
const ROUND_MINUTES_OPTIONS = [2, 3, 4, 5, 6, 8, 10];
const DEFAULT_ROUND_MINUTES = 5;
const ROUND_STORAGE_KEY = 'wheel-of-pour-tune.roundMinutes';

let peer = null;
let isHost = false;
let myName = '';
let roomCode = '';

// Host only: peerId -> { conn, name }
const guests = new Map();
// Player only: the connection to the host
let hostConn = null;

// Lobby panels, one per list: id -> { cfg, summary, body }
const panels = new Map();
// Host only: list editors and each list's current lobby state.
const editors = new Map(); // id -> { getItems }
const lobby = new Map(); // id -> { items, validation }

// Every phone keeps this mirror so it can build the summary; the host also uses it
// for late joiners. game.lists[id] = { items, spin } with
// spin = { index, offset, turns, spinId, durationMs, endsAt } (endsAt is host clock, ms; host only).
// One spin sequence (all lists, in LISTS order) shares a spinId. spinCount is host only.
// game.heats = [[{ id, name }, ...], ...] (peer ids); game.heat = current heat index.
const game = { started: false, lists: {}, spinCount: 0, heats: [], heat: 0, roundSec: DEFAULT_ROUND_MINUTES * 60, timer: null, timerCount: 0 };
// game.timer = { timerId, endsAt } with endsAt on THIS phone's clock; null until the host starts it.
// Lobby round time in seconds (host's choice, mirrored to players); copied to game.roundSec at Start.
let lobbyRoundSec = DEFAULT_ROUND_MINUTES * 60;

// Everyone: the wheels (list id -> wheel) and the spin sequence currently shown.
const wheels = new Map();
let currentSpinId = null; // spinId of the running/last sequence; null after a reset
let sequenceTimers = []; // pending per-wheel start timeouts of the running sequence
let spinning = false; // true until the LAST wheel lands
let landed = false; // every wheel has stopped on a result

// ---------- helpers ----------

const $ = (id) => document.getElementById(id);

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(id).classList.add('active');
}

function setStatus(elId, text, isError = false) {
  const el = $(elId);
  el.textContent = text;
  el.classList.toggle('error', isError);
}

function randomCode() {
  let code = '';
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  for (const b of bytes) code += CODE_CHARS[b % CODE_CHARS.length];
  return code;
}

function cleanName(raw) {
  return raw.trim().slice(0, 20);
}

function listById(id) {
  return LISTS.find((c) => c.id === id) || null;
}

// ---------- lobby rendering ----------

function renderPlayers(players) {
  const list = $('player-list');
  list.innerHTML = '';
  for (const p of players) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = p.name;
    li.appendChild(name);
    if (p.isHost) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = 'host';
      li.appendChild(tag);
    }
    list.appendChild(li);
  }
  setStatus('lobby-status', `${players.length} player${players.length === 1 ? '' : 's'} in the room`);
}

function currentPlayerList() {
  const list = [{ name: myName, isHost: true }];
  for (const { name } of guests.values()) list.push({ name, isHost: false });
  return list;
}

function broadcastLobby() {
  const players = currentPlayerList();
  renderPlayers(players);
  updateStartState();
  sendToGuests({ type: 'lobby', players });
}

// One collapsed <details> per list, built from LISTS. Safe to call twice.
function buildPanels() {
  if (panels.size > 0) return;
  const root = $('lists');
  root.textContent = '';
  for (const cfg of LISTS) {
    const details = document.createElement('details');
    details.className = 'list-panel';
    const summary = document.createElement('summary');
    summary.textContent = cfg.title;
    const body = document.createElement('div');
    details.append(summary, body);
    root.appendChild(details);
    panels.set(cfg.id, { cfg, summary, body });
  }
}

// "Themes · 8 themes"; marked invalid (host) so a problem shows while the panel is closed.
function updateSummary(cfg, items, invalid = false) {
  const p = panels.get(cfg.id);
  const n = items ? items.length : 0;
  p.summary.textContent = items ? `${cfg.title} \u00b7 ${n} ${cfg.noun}${n === 1 ? '' : 's'}` : cfg.title;
  p.summary.classList.toggle('invalid', invalid);
}

// ---------- list + wheel (shared by host and players) ----------

// Strict: a list a game can start with.
function isValidItems(items) {
  return Array.isArray(items)
    && items.length >= LIST_MIN
    && items.length <= LIST_MAX
    && items.every((s) => typeof s === 'string' && s.trim().length > 0 && s.length <= LIST_ITEM_MAXLEN);
}

// Loose: the host's in-progress lobby list (may be empty or out of range).
function isValidLobbyItems(items) {
  return Array.isArray(items)
    && items.length <= LIST_ROWS_MAX
    && items.every((s) => typeof s === 'string' && s.length <= LIST_ITEM_MAXLEN);
}

function isValidSpin(spin, count) {
  if (!spin || typeof spin !== 'object') return false;
  const { index, offset, turns, spinId, durationMs, delayMs } = spin;
  return Number.isInteger(index) && index >= 0 && index < count
    && Number.isFinite(offset) && offset >= 0 && offset <= 1
    && Number.isFinite(turns) && turns >= 0 && turns <= 20
    && Number.isFinite(durationMs) && durationMs >= 0 && durationMs <= 10000
    && (delayMs === undefined || (Number.isFinite(delayMs) && delayMs >= 0 && delayMs <= 20000))
    && Number.isFinite(spinId);
}

// Parse a 'start' or 'state' lists array into { id: { items, spin } }, or null if invalid.
// Every list must appear exactly once.
function parseLists(arr, withSpin) {
  if (!Array.isArray(arr) || arr.length !== LISTS.length) return null;
  const out = {};
  for (const e of arr) {
    if (!e || typeof e !== 'object') return null;
    const cfg = listById(e.list);
    if (!cfg || out[cfg.id] || !isValidItems(e.items)) return null;
    let spin = null;
    if (withSpin && e.spin != null) {
      if (!isValidSpin(e.spin, e.items.length)) return null;
      spin = e.spin;
    }
    out[cfg.id] = { items: e.items.slice(), spin };
  }
  return out;
}

function hideSummary() {
  $('summary').classList.add('hidden');
}

// Spin button (host only) and Start timer button.
function updateControls() {
  $('btn-spin').disabled = spinning || !!game.timer;
  updateTimerButton();
}

// Every wheel has stopped: show the summary card (all lists' results).
function showLanded() {
  landed = true;
  const box = $('summary');
  box.textContent = '';
  for (const c of LISTS) {
    const e = game.lists[c.id];
    if (!e || !e.spin) continue;
    const line = document.createElement('p');
    line.className = 'summary-line';
    line.textContent = `${c.summaryLabel}: ${e.items[e.spin.index]}`;
    box.appendChild(line);
  }
  box.classList.remove('hidden');
  updateControls();
}

function setSpinning(value) {
  spinning = value;
  updateControls();
}

// One column per list (caption + wheel), built once. Safe to call twice.
function buildWheels() {
  if (wheels.size > 0) return;
  const root = $('wheels');
  root.textContent = '';
  for (const cfg of LISTS) {
    const col = document.createElement('div');
    col.className = 'wheel-col';
    const caption = document.createElement('p');
    caption.className = 'wheel-caption';
    caption.textContent = cfg.title;
    const box = document.createElement('div');
    col.append(caption, box);
    root.appendChild(col);
    wheels.set(cfg.id, createWheel(box));
  }
}

// Cancel the running sequence: clear pending wheel starts and invalidate its spinId.
function cancelSequence() {
  for (const t of sequenceTimers) clearTimeout(t);
  sequenceTimers = [];
  currentSpinId = null;
}

// Fresh game view: every wheel unspun, no summary, no timer, nothing spinning.
function resetWheels() {
  cancelSequence();
  buildWheels();
  for (const cfg of LISTS) {
    const entry = game.lists[cfg.id];
    entry.spin = null;
    wheels.get(cfg.id).setItems(entry.items);
  }
  hideSummary();
  stopTimer();
  game.timer = null;
  spinning = false;
  landed = false;
  updateControls();
}

function showGame() {
  $('game-title').textContent = 'Spin the wheels';
  renderRole();
  resetWheels();
  $('btn-spin').classList.toggle('hidden', !isHost);
  showScreen('screen-game');
}

// Run one spin sequence on this phone. steps = [{ cfg, spin, delay, remaining }] in LISTS order:
// delay = ms until that wheel starts, remaining = ms until it lands (<= 0: already landed).
// A newer sequence cancels this one (checked via spinId and cleared timeouts).
function runSequence(spinId, steps) {
  cancelSequence();
  currentSpinId = spinId;
  hideSummary();
  landed = false;
  const last = steps[steps.length - 1];
  for (const step of steps) {
    const { cfg, spin, delay, remaining } = step;
    const wheel = wheels.get(cfg.id);
    if (remaining <= 0) {
      wheel.showAt(spin.index, spin.offset);
      continue;
    }
    const durationMs = Math.max(300, Math.min(spin.durationMs, remaining));
    sequenceTimers.push(setTimeout(() => {
      if (currentSpinId !== spinId) return;
      wheel.spinTo({ index: spin.index, offset: spin.offset, turns: spin.turns, durationMs }).then((finished) => {
        if (!finished || currentSpinId !== spinId || step !== last) return;
        setSpinning(false);
        showLanded();
      });
    }, Math.max(0, delay)));
  }
  if (last.remaining <= 0) {
    setSpinning(false);
    showLanded();
  } else {
    setSpinning(true);
  }
}

// ---------- host ----------

// Unbiased integer in [0, max) using rejection sampling.
function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

function onListChange(cfg, items, validation) {
  lobby.set(cfg.id, { items, validation });
  updateSummary(cfg, items, !validation.ok);
  updateStartState();
  sendToGuests({ type: 'list', list: cfg.id, items });
}

// Start needs every list valid; say which ones are not.
function updateStartState() {
  if (game.started) return;
  const bad = LISTS.filter((c) => lobby.has(c.id) && !lobby.get(c.id).validation.ok);
  const notes = [];
  if (guests.size + 1 < MIN_PLAYERS) notes.push(`Need at least ${MIN_PLAYERS} players to start`);
  for (const c of bad) notes.push(`${c.title}: ${lobby.get(c.id).validation.error}`);
  $('btn-start').disabled = notes.length > 0 || lobby.size < LISTS.length;
  setStatus('start-msg', notes.join(' \u00b7 '), true);
}

function sendToGuests(msg) {
  for (const { conn } of guests.values()) {
    if (conn.open) conn.send(msg);
  }
}

// Host: spin every wheel in LISTS order; each starts when the previous one lands.
// Everything is decided here and sent in one message so phones need nothing else.
function spinWheel() {
  if (!isHost || !game.started || spinning || game.timer) return;
  const spinId = ++game.spinCount;
  const now = Date.now();
  const spins = LISTS.map((cfg, i) => {
    const entry = game.lists[cfg.id];
    const delayMs = i * SPIN_DURATION_MS;
    const spin = {
      index: randomInt(entry.items.length),
      offset: 0.2 + 0.6 * (randomInt(1000001) / 1000000),
      turns: 5 + randomInt(3),
      spinId,
      durationMs: SPIN_DURATION_MS,
      endsAt: now + delayMs + SPIN_DURATION_MS,
    };
    entry.spin = spin;
    return { list: cfg.id, index: spin.index, offset: spin.offset, turns: spin.turns, delayMs, durationMs: SPIN_DURATION_MS };
  });
  sendToGuests({ type: 'spin', spinId, spins });
  runSequence(spinId, LISTS.map((cfg, i) => ({
    cfg,
    spin: game.lists[cfg.id].spin,
    delay: spins[i].delayMs,
    remaining: spins[i].delayMs + SPIN_DURATION_MS,
  })));
}

// Player: validate a 'spin' message (every list exactly once, one shared spinId) and run it.
function onSpinMessage(msg) {
  if (!game.started || wheels.size === 0 || !Number.isFinite(msg.spinId) || !Array.isArray(msg.spins) || msg.spins.length !== LISTS.length) return;
  const byList = new Map();
  for (const sp of msg.spins) {
    const cfg = sp && listById(sp.list);
    if (!cfg || byList.has(cfg.id) || !Number.isFinite(sp.delayMs) || !isValidSpin({ ...sp, spinId: msg.spinId }, game.lists[cfg.id].items.length)) return;
    byList.set(cfg.id, sp);
  }
  const steps = LISTS.map((cfg) => {
    const sp = byList.get(cfg.id);
    const delay = sp.delayMs;
    const spin = { index: sp.index, offset: sp.offset, turns: sp.turns, spinId: msg.spinId, durationMs: sp.durationMs };
    game.lists[cfg.id].spin = spin;
    return { cfg, spin, delay, remaining: delay + sp.durationMs };
  });
  runSequence(msg.spinId, steps);
}

// What a late joiner needs to catch up with the game.
function stateMessage() {
  return {
    type: 'state',
    roundSec: game.roundSec,
    timer: game.timer ? { timerId: game.timer.timerId, durationMs: game.roundSec * 1000, remainingMs: Math.max(0, game.timer.endsAt - Date.now()) } : null,
    heats: game.heats,
    heat: game.heat,
    lists: LISTS.map((cfg) => {
      const entry = game.lists[cfg.id];
      let spin = null;
      if (entry.spin) {
        const { index, offset, turns, spinId, endsAt } = entry.spin;
        // Send time until this wheel lands, not endsAt: phone clocks differ. Can exceed
        // durationMs when the wheel has not started yet.
        spin = { index, offset, turns, spinId, durationMs: SPIN_DURATION_MS, remainingMs: Math.max(0, endsAt - Date.now()) };
      }
      return { list: cfg.id, items: entry.items, spin };
    }),
  };
}

function createRoom() {
  myName = cleanName($('name-input').value);
  if (!myName) return setStatus('home-status', 'Enter your name first.', true);

  isHost = true;
  roomCode = randomCode();
  setStatus('home-status', 'Creating room...');
  $('btn-create').disabled = true;

  peer = new Peer(ID_PREFIX + roomCode);

  peer.on('open', () => {
    $('room-code').textContent = roomCode;
    showInvite(roomCode);
    $('btn-start').classList.remove('hidden');
    if (panels.size === 0) {
      buildPanels();
      for (const cfg of LISTS) {
        editors.set(cfg.id, createListEditor(panels.get(cfg.id).body, cfg, {
          showTitle: false,
          onChange: (items, validation) => onListChange(cfg, items, validation),
        }));
      }
    }
    setupRoundTimeHost();
    showScreen('screen-lobby');
    broadcastLobby();
  });

  peer.on('connection', (conn) => {
    // Players are added when they send their join message.
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join' && typeof msg.name === 'string') {
        guests.set(conn.peer, { conn, name: cleanName(msg.name) || 'Guest' });
        if (game.started && rebindHeatEntry(conn.peer, guests.get(conn.peer).name)) {
          sendToGuests({ type: 'heats', heats: game.heats, heat: game.heat });
        }
        broadcastLobby();
        for (const cfg of LISTS) {
          const items = game.started ? game.lists[cfg.id].items : lobby.get(cfg.id).items;
          conn.send({ type: 'list', list: cfg.id, items });
        }
        conn.send({ type: 'settings', roundSec: game.started ? game.roundSec : lobbyRoundSec });
        if (game.started) conn.send(stateMessage());
      }
    });

    conn.on('close', () => {
      if (guests.delete(conn.peer)) broadcastLobby();
    });
  });

  peer.on('error', (err) => {
    $('btn-create').disabled = false;
    if (err.type === 'unavailable-id') {
      // Extremely unlikely with 6 random characters, but retry with a new code.
      peer.destroy();
      return createRoom();
    }
    setStatus('home-status', `Could not create room (${err.type}).`, true);
  });
}

// ---------- player ----------

function joinRoom() {
  myName = cleanName($('name-input').value);
  const code = $('code-input').value.trim().toUpperCase();
  if (!myName) return setStatus('home-status', 'Enter your name first.', true);
  if (code.length !== CODE_LENGTH) return setStatus('home-status', 'Room codes have 6 characters.', true);

  isHost = false;
  roomCode = code;
  setStatus('home-status', 'Joining...');
  $('btn-join').disabled = true;

  peer = new Peer();

  peer.on('open', () => {
    hostConn = peer.connect(ID_PREFIX + code, { reliable: true });

    hostConn.on('open', () => {
      hostConn.send({ type: 'join', name: myName });
      $('room-code').textContent = code;
      showInvite(code);
      buildPanels();
      showScreen('screen-lobby');
    });

    hostConn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'lobby' && Array.isArray(msg.players)) {
        renderPlayers(msg.players);
      } else if (msg.type === 'list') {
        const cfg = listById(msg.list);
        if (cfg && isValidLobbyItems(msg.items)) {
          renderReadOnlyList(panels.get(cfg.id).body, msg.items);
          updateSummary(cfg, msg.items);
        }
      } else if (msg.type === 'settings') {
        if (isValidRoundSec(msg.roundSec)) showRoundTime(msg.roundSec);
      } else if (msg.type === 'timer') {
        onTimerMessage(msg);
      } else if (msg.type === 'start') {
        const lists = parseLists(msg.lists, false);
        if (!lists) return;
        const heats = parseHeats(msg.heats, msg.heat);
        if (!heats) return;
        game.roundSec = isValidRoundSec(msg.roundSec) ? msg.roundSec : DEFAULT_ROUND_MINUTES * 60;
        game.started = true;
        game.lists = lists;
        game.heats = heats;
        game.heat = msg.heat;
        showGame();
      } else if (msg.type === 'spin') {
        onSpinMessage(msg);
      } else if (msg.type === 'heats') {
        const heats = parseHeats(msg.heats, msg.heat);
        if (!heats || !game.started) return;
        game.heats = heats;
        game.heat = msg.heat;
        renderRole();
      } else if (msg.type === 'state') {
        applyState(msg);
      }
    });

    hostConn.on('close', () => {
      setStatus('lobby-status', 'Disconnected from the host.', true);
      setStatus('game-status', 'Disconnected from the host.', true);
    });
  });

  peer.on('error', (err) => {
    $('btn-join').disabled = false;
    if (err.type === 'peer-unavailable') {
      setStatus('home-status', 'No room with that code.', true);
    } else {
      setStatus('home-status', `Could not join (${err.type}).`, true);
    }
    showScreen('screen-home');
  });
}

// Player: catch up with a game already in progress (join or reconnect).
function applyState(msg) {
  const lists = parseLists(msg.lists, true);
  const heats = parseHeats(msg.heats, msg.heat);
  if (!lists || !heats) return;
  // Build the steps before showGame(): showGame() -> resetWheels() clears entry.spin.
  // All lists carry a spin, or none do (nothing spun yet).
  const steps = LISTS.map((cfg) => {
    const spin = lists[cfg.id].spin;
    if (!spin) return null;
    const remaining = Number.isFinite(spin.remainingMs) ? spin.remainingMs : 0;
    return { cfg, spin, delay: remaining - spin.durationMs, remaining };
  });
  const stepsValid = !steps.some((st) => !st) && steps.every((st) => st.spin.spinId === steps[0].spin.spinId);
  game.roundSec = isValidRoundSec(msg.roundSec) ? msg.roundSec : DEFAULT_ROUND_MINUTES * 60;
  game.started = true;
  game.lists = lists;
  game.heats = heats;
  game.heat = msg.heat;
  showGame();
  applyTimerState(msg.timer);
  if (!stepsValid) return;
  for (const st of steps) game.lists[st.cfg.id].spin = st.spin;
  runSequence(steps[0].spin.spinId, steps);
}

function startGame() {
  if (!isHost || editors.size < LISTS.length || guests.size + 1 < MIN_PLAYERS) return;
  const lists = {};
  for (const cfg of LISTS) {
    const items = editors.get(cfg.id).getItems();
    if (!validateList(items, cfg.noun).ok) return;
    lists[cfg.id] = { items, spin: null };
  }
  // Freeze the lists: later edits do not affect this game.
  game.started = true;
  game.lists = lists;
  game.spinCount = 0;
  game.heats = buildHeats([{ id: peer.id, name: myName }, ...[...guests].map(([id, g]) => ({ id, name: g.name }))]);
  game.heat = 0;
  game.roundSec = lobbyRoundSec;
  game.timerCount = 0;
  sendToGuests({ type: 'start', heats: game.heats, heat: game.heat, roundSec: game.roundSec, lists: LISTS.map((cfg) => ({ list: cfg.id, items: lists[cfg.id].items })) });
  showGame();
}

// ---------- round time (lobby) ----------

function isValidRoundSec(sec) {
  return Number.isInteger(sec) && ROUND_MINUTES_OPTIONS.includes(sec / 60);
}

function loadRoundMinutes() {
  let n = NaN;
  try { n = Number(localStorage.getItem(ROUND_STORAGE_KEY)); } catch (e) { /* storage unavailable */ }
  return ROUND_MINUTES_OPTIONS.includes(n) ? n : DEFAULT_ROUND_MINUTES;
}

// Players: read-only line.
function showRoundTime(sec) {
  lobbyRoundSec = sec;
  $('round-view').textContent = `Round time: ${sec / 60} min`;
}

// Host: build the select, restore the saved choice, broadcast changes.
function setupRoundTimeHost() {
  const select = $('round-select');
  if (select.options.length === 0) {
    for (const m of ROUND_MINUTES_OPTIONS) select.add(new Option(`${m} min`, String(m)));
    select.addEventListener('change', () => {
      const m = Number(select.value);
      if (!ROUND_MINUTES_OPTIONS.includes(m)) return;
      try { localStorage.setItem(ROUND_STORAGE_KEY, String(m)); } catch (e) { /* ignore */ }
      lobbyRoundSec = m * 60;
      sendToGuests({ type: 'settings', roundSec: lobbyRoundSec });
    });
  }
  const m = loadRoundMinutes();
  select.value = String(m);
  lobbyRoundSec = m * 60;
  $('round-host').classList.remove('hidden');
  $('round-view').classList.add('hidden');
}

// ---------- round timer (game) ----------

let timerInterval = null;

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Host only: show Start timer once every wheel has landed and the timer is not yet running.
function updateTimerButton() {
  const show = isHost && game.started && landed && !spinning && !game.timer;
  $('btn-timer').classList.toggle('hidden', !show);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  $('timer').classList.add('hidden');
  $('timer').classList.remove('done');
}

// Recompute from the end time every tick (no decrementing, so no drift).
function tickTimer() {
  if (!game.timer) return stopTimer();
  const remaining = game.timer.endsAt - Date.now();
  if (remaining > 0) {
    $('timer-display').textContent = formatClock(remaining);
    return;
  }
  clearInterval(timerInterval);
  timerInterval = null;
  $('timer-display').textContent = "Time's up!";
  $('timer').classList.add('done');
  if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 800]);
}

// Begin counting down on this phone; durationMs is the time left from now.
function beginCountdown(timerId, durationMs) {
  clearInterval(timerInterval);
  game.timer = { timerId, endsAt: Date.now() + durationMs };
  $('timer').classList.remove('hidden', 'done');
  timerInterval = setInterval(tickTimer, 250);
  tickTimer();
  updateControls();
}

function startTimer() {
  if (!isHost || !game.started || !landed || spinning || game.timer) return;
  const durationMs = game.roundSec * 1000;
  const timerId = ++game.timerCount;
  sendToGuests({ type: 'timer', timerId, durationMs });
  beginCountdown(timerId, durationMs);
}

function isValidTimer(t) {
  return t && typeof t === 'object' && Number.isFinite(t.timerId)
    && Number.isFinite(t.durationMs) && t.durationMs >= 0 && t.durationMs <= 10 * 60 * 1000;
}

// Player: the host started the timer.
function onTimerMessage(msg) {
  if (!game.started || !isValidTimer(msg)) return;
  if (game.timer && game.timer.timerId === msg.timerId) return;
  beginCountdown(msg.timerId, msg.durationMs);
}

// Player: late join or reconnect; remainingMs is the time left per the host.
function applyTimerState(t) {
  if (!isValidTimer(t) || !Number.isFinite(t.remainingMs)) return;
  beginCountdown(t.timerId, Math.min(Math.max(0, t.remainingMs), t.durationMs));
}

// ---------- heats and roles ----------

// Fisher-Yates shuffle (unbiased, via randomInt) then split into heats of 2;
// an odd count makes the LAST heat a three-way.
function buildHeats(players) {
  const a = players.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  const heats = [];
  let i = 0;
  while (i < a.length) {
    const size = a.length - i === 3 ? 3 : 2;
    heats.push(a.slice(i, i + size));
    i += size;
  }
  return heats;
}

// Validate heats and the current heat index from the host; returns a clean copy or null.
function parseHeats(heats, heat) {
  if (!Array.isArray(heats) || heats.length < 1 || heats.length > 50) return null;
  if (!Number.isInteger(heat) || heat < 0 || heat >= heats.length) return null;
  const out = [];
  for (const h of heats) {
    if (!Array.isArray(h) || h.length < 2 || h.length > 3) return null;
    const entry = [];
    for (const p of h) {
      if (!p || typeof p.id !== 'string' || typeof p.name !== 'string' || !p.id || p.id.length > 100 || p.name.length > 40) return null;
      entry.push({ id: p.id, name: p.name });
    }
    out.push(entry);
  }
  return out;
}

// Host: a guest (re)joined mid-game. If a heat entry has this name but its peer is
// no longer connected, give that entry the new peer id so the phone keeps its role.
// Returns true if an entry was rebound. Two players with the exact same name is an accepted edge case.
function rebindHeatEntry(newId, name) {
  if (game.heats.some((h) => h.some((p) => p.id === newId))) return false;
  const connected = (id) => id === peer.id || (guests.has(id) && id !== newId && guests.get(id).conn.open);
  const entries = game.heats.flat().filter((p) => p.name === name && p.id !== peer.id);
  let entry = entries.find((p) => !connected(p.id));
  if (!entry) {
    // A reloaded phone's old connection can stay open for a while: treat it as stale.
    entry = entries.find((p) => p.id !== newId && guests.has(p.id));
    if (!entry) return false;
    const stale = guests.get(entry.id);
    guests.delete(entry.id);
    stale.conn.close();
    broadcastLobby();
  }
  entry.id = newId;
  return true;
}

// Show this phone's role for the current heat under the title.
function renderRole() {
  const el = $('role-line');
  const heat = game.heats[game.heat];
  if (!heat) {
    el.textContent = '';
    el.classList.remove('mixing', 'judging');
    return;
  }
  const myId = peer && peer.id;
  const mixing = heat.some((p) => p.id === myId);
  const prefix = `Heat ${game.heat + 1} of ${game.heats.length} \u00b7 `;
  if (mixing) {
    const others = heat.filter((p) => p.id !== myId).map((p) => p.name);
    el.textContent = `${prefix}You're mixing vs ${others.join(' and ')}`;
  } else {
    el.textContent = `${prefix}You're judging: ${heat.map((p) => p.name).join(' vs ')}`;
  }
  el.classList.toggle('mixing', mixing);
  el.classList.toggle('judging', !mixing);
}

// ---------- invite link ----------

let inviteUrl = '';

function buildInviteUrl(code) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

function showInvite(code) {
  inviteUrl = buildInviteUrl(code);
  $('invite-link').textContent = inviteUrl;
  $('btn-share').classList.toggle('hidden', typeof navigator.share !== 'function');
}

function selectInviteText() {
  const range = document.createRange();
  range.selectNodeContents($('invite-link'));
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

let copyTimer = null;
function copyInvite() {
  const btn = $('btn-copy');
  const fallback = () => {
    clearTimeout(copyTimer);
    btn.textContent = 'Copy link';
    selectInviteText();
    $('invite-msg').textContent = 'Press and hold the link to copy.';
  };
  if (!navigator.clipboard || !navigator.clipboard.writeText) return fallback();
  navigator.clipboard.writeText(inviteUrl).then(() => {
    $('invite-msg').textContent = '';
    btn.textContent = 'Copied!';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { btn.textContent = 'Copy link'; }, 1500);
  }, fallback);
}

function shareInvite() {
  navigator.share({ title: 'Wheel of Pour-tune', text: 'Join my room', url: inviteUrl })
    .catch((err) => {
      if (err && err.name === 'AbortError') return;
      $('invite-msg').textContent = 'Could not open the share sheet.';
    });
}

// Read ?room=CODE from the page URL and prepare the home screen for joining.
function roomFromUrl() {
  const raw = new URLSearchParams(location.search).get('room');
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_CHARS.includes(ch)) return null;
  return code;
}

// ---------- wiring ----------

$('btn-copy').addEventListener('click', copyInvite);
$('btn-share').addEventListener('click', shareInvite);
$('btn-create').addEventListener('click', createRoom);
$('btn-join').addEventListener('click', joinRoom);
$('name-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('btn-join').disabled && $('code-input').value.trim()) joinRoom();
});
$('btn-start').addEventListener('click', startGame);
$('btn-spin').addEventListener('click', spinWheel);
$('btn-timer').addEventListener('click', startTimer);

(function applyInviteFromUrl() {
  const code = roomFromUrl();
  if (!code) return;
  $('code-input').value = code;
  setStatus('home-status', `Joining room ${code}: enter your name.`);
  $('name-input').focus();
})();
