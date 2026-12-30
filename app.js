// Wheel of Pour-tune: room lobby over PeerJS (WebRTC, no game server).
//
// Star topology: the host's phone is the hub. Each player holds one connection
// to the host, and the host relays lobby and game state to everyone.

const ID_PREFIX = 'wheel-of-pour-tune-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 (easy to misread)
const CODE_LENGTH = 6;

// A list wheel is described by a config. LISTS is the order of the wheels in a game:
// the order in LISTS is the spin order. Nothing else in this file names a specific list.
// In each config, `defaults` is the Home bar preset, `intermediateBar` the Intermediate bar preset, `fullBar` the Full bar preset
// and `characterBar` the Drink the Part preset. `presetLabels[choice]` replaces title/noun/summaryLabel
// while that Wheels choice is selected (see applyLabels).
const SPIRIT_LIST = {
  id: 'spirit',
  title: 'Spirits',
  noun: 'spirit',
  summaryLabel: 'Spirit',
  storageKey: 'wheel-of-pour-tune.spirits',
  presetLabels: { character: { title: 'Characters', noun: 'character', summaryLabel: 'Character' } },
  defaults: ['Vodka', 'Rum', 'Tequila', 'Whiskey'],
  intermediateBar: [
    'Vodka',
    'Gin',
    'Rum (white or dark)',
    'Tequila',
    'Whiskey (bourbon or rye)',
    'Brandy/Cognac',
  ],
  fullBar: [
    'Whiskey (bourbon or rye)',
    'Gin',
    'Vodka',
    'Agave (tequila or mezcal)',
    'Sugarcane (white rum, dark rum, or cachaça)',
    'Brandy/Cognac',
    'Amaro (Montenegro, Averna, Nonino, Cynar)',
    'Wild card',
  ],
  characterBar: [
    'Bond villain (icy, expensive, menacing)',
    'Bitter ex (crashing your wedding: bitter, salty)',
    'Old pirate (rum, spice, faraway islands)',
    'Tired Santa (cream, warm spice, needs a nap)',
    'Pale ghost (Victorian: floral, white, ice cold)',
    'Disco diva (1970s: pink, fruity, over the top)',
  ],
};
const THEME_LIST = {
  id: 'theme',
  title: 'Themes',
  noun: 'theme',
  summaryLabel: 'Theme',
  storageKey: 'wheel-of-pour-tune.themes',
  presetLabels: { character: { title: 'Rules', noun: 'rule', summaryLabel: 'Rule' } },
  defaults: [
    'Citrusy (lemon, lime, orange)',
    'Tropical (pineapple, coconut, juice-forward)',
    'Dessert (coffee, chocolate, nut liqueurs)',
    'Cozy winter (cinnamon, apple, ginger, warm spice)',
  ],
  intermediateBar: [
    'Sour (spirit, citrus, sugar)',
    'Tropical (pineapple, coconut, juice-forward)',
    'Dessert (coffee, chocolate, nut liqueurs)',
    'Cozy winter (cinnamon, apple, ginger, warm spice)',
    'Highball (soda, tonic, ginger beer)',
    'Herb garden (mint, basil, rosemary, cucumber)',
  ],
  fullBar: [
    'Tiki (rum, falernum, tropical spice)',
    'Brunch (bubbles, juice, coffee)',
    'Dessert (coffee, chocolate, nut liqueurs)',
    'Holiday (spice, cream, cranberry)',
    'Sour (spirit, citrus, sugar)',
    'Spirit-forward (stirred, no juice)',
    'Low-ABV (light on the booze)',
    'Color challenge (one striking colour)',
  ],
  characterBar: [
    'Three max (three ingredients, garnish is free)',
    'Savoury (salt, herbs, brine or spice)',
    'No citrus (find your sharpness elsewhere)',
    'One colour (make it bold: drink and garnish)',
    'Story garnish (it has to tell a tale)',
    'Bubbles (soda, tonic or something sparkling)',
    'Big aroma (amazing before the first sip)',
    'Zero proof (no alcohol at all)',
  ],
};
const LISTS = [SPIRIT_LIST, THEME_LIST];
for (const cfg of LISTS) cfg.normalLabels = { title: cfg.title, noun: cfg.noun, summaryLabel: cfg.summaryLabel };
const SPIN_DURATION_MS = 4000;
const MIN_PLAYERS = 2;

// Round timer: host picks the length in the lobby; it is frozen at Start.
const ROUND_MINUTES_OPTIONS = [2, 3, 4, 5, 6, 8, 10];
const DEFAULT_ROUND_MINUTES = 5;
const ROUND_STORAGE_KEY = 'wheel-of-pour-tune.roundMinutes';
const WHEELS_STORAGE_KEY = 'wheel-of-pour-tune.wheels';
const WHEELS_LABELS = { home: 'Home bar', intermediate: 'Intermediate bar', full: 'Full bar', character: 'Drink the Part', custom: 'Custom' };
// Preset name -> the list config key holding that preset's items.
const PRESET_KEYS = { home: 'defaults', intermediate: 'intermediateBar', full: 'fullBar', character: 'characterBar' };
const CURVEBALLS_STORAGE_KEY = 'wheel-of-pour-tune.curveballs';

let peer = null;
// This phone's PeerJS id, kept because peer.id goes null whenever the broker link drops.
let myPeerId = null;
// Host: true once the room has opened; roomReconnecting while the broker has lost it.
let hostOpened = false;
let roomReconnecting = false;
let isHost = false;
let myName = '';
let roomCode = '';
// Set when the page was opened with ?room=CODE (invite link): this phone can only join that room.
let inviteCode = null;

// Host only: peerId -> { conn, name (the assigned, unique name), token, judgeOnly }
const guests = new Map();
// Host only, for the life of the room: token -> { requested, assigned, judgeOnly, peerId }.
// A phone keeps its token across a reload, so the host recognises it instead of guessing from the name.
const tokens = new Map();
// Player only: the connection to the host
let hostConn = null;

// Player page lifecycle. Leave the host as soon as the tab closes or reloads, so the host
// drops us right away; skip bfcache page hides (persisted). Reload a page restored from
// bfcache (iOS Safari) so it rejoins instead of sitting dead; ?room= keeps the code.
window.addEventListener('pagehide', (e) => { if (e.persisted) return; if (!isHost && hostConn) hostConn.close(); });
window.addEventListener('pageshow', (e) => { if (e.persisted && !isHost && hostConn) location.reload(); });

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
// game.final = true while the last entry of game.heats is the final (a copy of the two finalists).
// game.phase = 'wheels' | 'voting' | 'revealed' | 'done' (all phones). game.reveal = { results, winners } once revealed.
// game.champion = { names, pct, heatWinners } once the host crowns the champion (phase 'done').
// Host only: game.votes = { [judgeName]: [{ drink, taste, theme, presentation }] } for the heat being judged,
// game.results[heat] = { results, winners } (each result also carries rawPct, the unrounded %).
const game = {
  started: false, playerCount: null, lists: {}, spinCount: 0, heats: [], heat: 0, final: false, roundSec: DEFAULT_ROUND_MINUTES * 60, timer: null, timerCount: 0,
  phase: 'wheels', votes: Object.create(null), results: {}, reveal: null, champion: null,
  curveballsOn: true, usedCurveballs: [], usedPairs: [], drinkNames: {}, backs: {},
};
// Host only: game.drinkNames[heat][drink] = name (secret until voting); game.backs[heat][judgeName] = drink;
// game.curveballsOn (frozen at Start); game.usedCurveballs = CURVEBALLS indices used so far.
// game.timer = { timerId, endsAt, curveball, quiet, silentEnd } with endsAt on THIS phone's clock; null until the host starts it.
// Lobby round time in seconds (host's choice, mirrored to players); copied to game.roundSec at Start.
let lobbyRoundSec = DEFAULT_ROUND_MINUTES * 60;
let lobbyWheels = 'home';
let lobbyCurveballs = true;

// Everyone: the wheels (list id -> wheel) and the spin sequence currently shown.
const wheels = new Map();
const wheelCaptions = new Map(); // list id -> the caption above its wheel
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
    const tags = [];
    if (p.isHost) tags.push('host');
    if (p.judgeOnly === true) tags.push('judging');
    if (tags.length > 0) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = tags.join(' \u00b7 ');
      li.appendChild(tag);
    }
    list.appendChild(li);
  }
  const count = `${players.length} player${players.length === 1 ? '' : 's'} in the room`;
  setStatus('lobby-status', roomReconnecting ? RECONNECTING_TEXT : count);
}

function currentPlayerList() {
  const list = [{ name: myName, isHost: true, judgeOnly: myJudgeOnly }];
  for (const { name, judgeOnly } of guests.values()) list.push({ name, isHost: false, judgeOnly: judgeOnly === true });
  return list;
}

// ---------- Judge Only (lobby) ----------

// Mocking line -> confirm label, picked at random on the first tap.
const JUDGE_ONLY_LINES = [
  ['Ah, a critic. Everyone\'s a critic.', 'Yes, I\'m a critic'],
  ['All the drinking, none of the washing up. Bold.', 'Hand me a scorecard'],
  ['Can\'t mix, won\'t mix?', 'Won\'t mix'],
  ['Couldn\'t stand the heat? Get out of the bar.', 'Getting out'],
  ['Tasting is a job too. Technically.', 'It\'s a job'],
  ['Scared of a cocktail shaker?', 'Terrified'],
  ['You do know you\'ll be judged for this.', 'Judge me, then'],
  ['The bar will remember this.', 'Let it remember'],
  ['All palate, no talent. Got it.', 'Guilty'],
  ['Somebody\'s got to hold the scorecard, I suppose.', 'I\'ll hold it'],
];
const JUDGE_ARM_MS = 5000; // an armed button reverts after this long
const JUDGE_TAP_GUARD_MS = 400; // ignore taps this soon after arming (no double tap)

// This phone's choice (host: the host's own flag; guests: mirrored from the host's lobby list).
let myJudgeOnly = false;
let judgeArmed = false;
let judgeArmedLine = null;
let judgeArmTimer = null;
let judgeArmedAt = 0;

function clearJudgeArm() {
  clearTimeout(judgeArmTimer);
  judgeArmTimer = null;
  judgeArmed = false;
  judgeArmedLine = null;
}

function renderJudgeControl() {
  const lobbyOpen = !game.started;
  $('judge-only').classList.toggle('hidden', !lobbyOpen);
  if (!lobbyOpen) clearJudgeArm();
  const armed = judgeArmed && !myJudgeOnly;
  $('btn-judge-only').textContent = myJudgeOnly ? 'Mix after all' : armed ? judgeArmedLine[1] : 'Judge Only';
  $('judge-mock').textContent = armed ? judgeArmedLine[0] : '';
  $('judge-mock').classList.toggle('hidden', !armed);
  $('btn-judge-back').classList.toggle('hidden', !armed);
}

function setMyJudgeOnly(on) {
  myJudgeOnly = on;
  if (isHost) {
    broadcastLobby(); // host: broadcastLobby() already re-renders the judge control
  } else {
    if (hostConn && hostConn.open) hostConn.send({ type: 'judgeOnly', on });
    renderJudgeControl();
  }
}

function onJudgeOnlyClick() {
  if (game.started) return;
  if (myJudgeOnly) return setMyJudgeOnly(false);
  if (!judgeArmed) {
    judgeArmedLine = JUDGE_ONLY_LINES[randomInt(JUDGE_ONLY_LINES.length)];
    judgeArmed = true;
    judgeArmedAt = Date.now();
    judgeArmTimer = setTimeout(() => { clearJudgeArm(); renderJudgeControl(); }, JUDGE_ARM_MS);
    return renderJudgeControl();
  }
  if (Date.now() - judgeArmedAt < JUDGE_TAP_GUARD_MS) return;
  clearJudgeArm();
  setMyJudgeOnly(true);
}

function onJudgeBackClick() {
  clearJudgeArm();
  renderJudgeControl();
}

// Guest: adopt our own flag from a lobby message. The host sends each guest its own
// judgeOnly flag, so no name matching is needed. Ignored if it is not a boolean.
function syncJudgeOnlyFromLobby(msg) {
  if (typeof msg.judgeOnly === 'boolean') {
    myJudgeOnly = msg.judgeOnly;
    if (myJudgeOnly) clearJudgeArm();
  }
  renderJudgeControl();
}

function broadcastLobby() {
  const players = currentPlayerList();
  renderPlayers(players);
  renderJudgeControl();
  updateStartState();
  updateVoteProgress();
  // Per-guest message: each guest gets its own judgeOnly flag. Same open-check as sendToGuests.
  for (const g of guests.values()) {
    if (g.conn.open) g.conn.send({ type: 'lobby', players, judgeOnly: g.judgeOnly === true });
  }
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

// "Themes · 4 themes"; marked invalid (host) so a problem shows while the panel is closed.
function updateSummary(cfg, items, invalid = false) {
  const p = panels.get(cfg.id);
  p.items = items; // kept so applyLabels can redraw the line
  p.invalid = invalid;
  const n = items ? items.length : 0;
  p.summary.textContent = items ? `${cfg.title} \u00b7 ${n} ${cfg.noun}${n === 1 ? '' : 's'}` : cfg.title;
  p.summary.classList.toggle('invalid', invalid);
}

// Apply the labels for a Wheels choice and refresh the text already on screen. Editor rows are not
// rebuilt and nothing is re-broadcast, so it is safe to call while the host is typing in a row.
function applyLabels(choice) {
  for (const cfg of LISTS) {
    Object.assign(cfg, (cfg.presetLabels && cfg.presetLabels[choice]) || cfg.normalLabels);
    const caption = wheelCaptions.get(cfg.id);
    if (caption) caption.textContent = cfg.title;
    const editor = editors.get(cfg.id);
    if (editor) {
      // The validation message names the noun, so keep the host's lobby state in step.
      const validation = editor.relabel();
      if (lobby.has(cfg.id)) lobby.get(cfg.id).validation = validation;
    }
    const p = panels.get(cfg.id);
    if (p) updateSummary(cfg, p.items, p.invalid);
  }
  if (editors.size > 0) updateStartState();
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
  // Spin disappears for good once the timer has started; the wheels go with it.
  $('btn-spin').classList.toggle('hidden', !isHost || !!game.timer);
  $('btn-spin').disabled = spinning || !!game.timer;
  // After the first spin it reads "Spin again" and steps back, so Start timer is the obvious button.
  const spun = LISTS.some((c) => game.lists[c.id] && game.lists[c.id].spin);
  $('btn-spin').textContent = spun ? 'Spin again' : 'Spin';
  $('btn-spin').classList.toggle('secondary', spun);
  $('wheels').classList.toggle('hidden', !!game.timer);
  $('game-title').textContent = game.timer ? 'Mixing time' : 'Spin the wheels';
  updateTimerButton();
  // Host only: "Call time early" while the countdown runs.
  const counting = isHost && game.started && game.phase === 'wheels' && !!game.timer && Date.now() < game.timer.endsAt;
  $('btn-calltime').classList.toggle('hidden', !counting);
  if (!counting) disarmCallTime();
  // Host only: Start judging appears once the countdown has run out.
  const timeUp = !!game.timer && Date.now() >= game.timer.endsAt;
  $('btn-judge').classList.toggle('hidden', !(isHost && game.started && game.phase === 'wheels' && timeUp));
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
  renderMixExtras();
}

function setSpinning(value) {
  spinning = value;
  updateControls();
  renderMixExtras();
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
    wheelCaptions.set(cfg.id, caption);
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
  renderMixExtras();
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
  renderMixExtras();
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
      fx.spinTick(durationMs);
      wheel.spinTo({ index: spin.index, offset: spin.offset, turns: spin.turns, durationMs }).then((finished) => {
        if (finished && currentSpinId === spinId) fx.land();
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
  if (isHost && lobbyWheels === 'custom') saveCustomList(cfg, items);
}

// Host: players who will mix (everyone except the judge-only players).
function competitorCount() {
  let n = myJudgeOnly ? 0 : 1;
  for (const g of guests.values()) if (g.judgeOnly !== true) n++;
  return n;
}

// Start needs every list valid; say which ones are not.
function updateStartState() {
  if (game.started) return;
  const bad = LISTS.filter((c) => lobby.has(c.id) && !lobby.get(c.id).validation.ok);
  const notes = [];
  if (competitorCount() < MIN_PLAYERS) notes.push(`Need at least ${MIN_PLAYERS} people mixing`);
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
// Pure. Choose a [spiritIndex, themeIndex] pair. Never the pair showing now (current) and, while any
// remain, never a pair in `used` ([[s, t], ...]); among those prefer a spirit not used yet. When every pair
// has been used it falls back to the least-used pairs. Uniform among the allowed candidates.
// rand(n) -> integer in [0, n).
function pickPair(nSpirit, nTheme, used, current, rand) {
  const uses = new Map();
  for (const [s, t] of used) uses.set(s * nTheme + t, (uses.get(s * nTheme + t) || 0) + 1);
  const pairs = [];
  for (let s = 0; s < nSpirit; s++) for (let t = 0; t < nTheme; t++) pairs.push([s, t]);
  const others = pairs.filter(([s, t]) => !(current && current[0] === s && current[1] === t));
  const all = others.length > 0 ? others : pairs; // a single combination: nothing else to choose
  const count = (p) => uses.get(p[0] * nTheme + p[1]) || 0;
  const least = Math.min(...all.map(count));
  let pool = all.filter((p) => count(p) === least); // unused pairs while any remain, else the least used
  const usedSpirits = new Set(used.map((p) => p[0]));
  const freshSpirit = pool.filter((p) => !usedSpirits.has(p[0]));
  if (freshSpirit.length > 0) pool = freshSpirit;
  return pool[rand(pool.length)];
}

function spinWheel() {
  if (!isHost || !game.started || spinning || game.timer) return;
  const spinId = ++game.spinCount;
  const now = Date.now();
  // A respin clears everyone's backs (drink names are kept).
  delete game.backs[game.heat];
  myBack = null;
  // No repeat spirit + theme combinations in a game, and a respin never lands on the pair showing.
  const sEntry = game.lists[SPIRIT_LIST.id];
  const tEntry = game.lists[THEME_LIST.id];
  const current = sEntry.spin && tEntry.spin ? [sEntry.spin.index, tEntry.spin.index] : null;
  const pair = pickPair(sEntry.items.length, tEntry.items.length, game.usedPairs, current, randomInt);
  const pairIndex = { [SPIRIT_LIST.id]: pair[0], [THEME_LIST.id]: pair[1] };
  const spins = LISTS.map((cfg, i) => {
    const entry = game.lists[cfg.id];
    const delayMs = i * SPIN_DURATION_MS;
    const spin = {
      index: pairIndex[cfg.id],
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
  myBack = null; // a respin clears our back (our drink name stays)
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
// forName is the joiner's name: in the voting phase their earlier scores are sent back.
function stateMessage(forName, forId) {
  const heat = game.heats[game.heat] || [];
  const drink = heat.findIndex((p) => p.id === forId);
  const store = game.drinkNames[game.heat] || {};
  const backs = game.backs[game.heat] || {};
  return {
    type: 'state',
    myDrinkName: drink >= 0 && typeof store[drink] === 'string' ? store[drink] : '',
    myBack: drink < 0 && Number.isInteger(backs[forName]) ? backs[forName] : null,
    drinkNames: game.phase === 'voting' || game.phase === 'revealed' ? heat.map((p, i) => (typeof store[i] === 'string' ? store[i] : null)) : null,
    phase: game.phase,
    myScores: game.phase === 'voting' ? (game.votes[forName] || null) : null,
    reveal: game.phase === 'revealed' ? game.reveal : null,
    champion: game.phase === 'done' ? game.champion : null,
    final: game.final,
    playerCount: game.playerCount,
    roundSec: game.roundSec,
    timer: game.timer ? { timerId: game.timer.timerId, durationMs: game.roundSec * 1000, remainingMs: Math.max(0, game.timer.endsAt - Date.now()), curveball: game.timer.curveball } : null,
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

// ---------- unique player names ----------

const TOKEN_STORAGE_KEY = 'wheel-of-pour-tune.token';
const NAME_STORAGE_KEY = 'wheel-of-pour-tune.name';
const NAME_TTL_MS = 12 * 60 * 60 * 1000;
let memoryToken = null;

// This tab's random id (sessionStorage, in-memory fallback). Sent only to the host, in 'join'.
function getToken() {
  try {
    let t = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (parseToken(t)) return t;
    t = makeToken();
    sessionStorage.setItem(TOKEN_STORAGE_KEY, t);
    return t;
  } catch (e) {
    if (!memoryToken) memoryToken = makeToken();
    return memoryToken;
  }
}

function makeToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Host: a token is a string of 8-64 characters; anything else means "no token".
function parseToken(t) {
  return typeof t === 'string' && t.length >= 8 && t.length <= 64 ? t : null;
}

// Pure. Decide the name for a joining phone. env = {
//   hostName, joinerId, started, tokens (Map token -> { requested, assigned }),
//   phones: [{ id, name, token }]   connected guests (the joiner's own old entry is ignored),
//   reserved: [names]               names in game.heats, game.votes and game.backs },
// Returns { name, replaceId, taken } where replaceId is an older connection with the same token to drop (or null),
// and taken is true only when the requested name was held and rule 3 picked a different one.
function decideName(requested, token, env) {
  const lc = (x) => String(x).toLowerCase();
  const base = String(requested).trim().slice(0, PLAYER_NAME_MAX) || 'Guest';
  const known = token ? env.tokens.get(token) : null;
  const others = env.phones.filter((p) => p.id !== env.joinerId);
  const old = token ? others.find((p) => p.token === token) : null;
  const replaceId = old ? old.id : null;
  const live = others.filter((p) => p !== old);
  const heldBy = (n) => lc(env.hostName) === lc(n) || live.some((p) => lc(p.name) === lc(n));
  // 1. A phone we know: keep its name (always mid-game; in the lobby while it still asks for the same one).
  if (known && (env.started || lc(base) === lc(known.requested) || lc(base) === lc(known.assigned)) && !heldBy(known.assigned)) {
    return { name: known.assigned, replaceId, taken: false };
  }
  // 2. Free as typed.
  if (!heldBy(base)) return { name: base, replaceId, taken: false };
  // 3. Taken by another connected phone: first free " 2", " 3"...
  const busy = (n) => heldBy(n) || env.reserved.some((r) => lc(r) === lc(n));
  for (let i = 2; i < 1000; i++) {
    const suffix = ` ${i}`;
    const candidate = base.slice(0, PLAYER_NAME_MAX - suffix.length).trimEnd() + suffix;
    if (!busy(candidate)) return { name: candidate, replaceId, taken: true };
  }
  return { name: base.slice(0, PLAYER_NAME_MAX - 4).trimEnd() + ' ' + (1000 + randomInt(9000)), replaceId, taken: true };
}

// Host: names that belong to the running game (heats, votes, backs), so a newcomer never takes one.
function reservedNames() {
  const out = game.heats.flat().map((p) => p.name);
  out.push(...Object.keys(game.votes));
  for (const heat of Object.values(game.backs)) out.push(...Object.keys(heat));
  return out;
}

// Host: a phone sent 'join'. Pick its name, replace an older connection of the same phone, rebind its role.
function onGuestJoin(conn, msg) {
  const requested = cleanName(msg.name) || 'Guest';
  const token = parseToken(msg.token);
  const decision = decideName(requested, token, {
    hostName: myName,
    joinerId: conn.peer,
    started: game.started,
    tokens,
    phones: [...guests].map(([id, g]) => ({ id, name: g.name, token: g.token })),
    reserved: reservedNames(),
  });
  const record = token ? tokens.get(token) : null;
  let oldId = decision.replaceId || (record ? record.peerId : null);
  if (decision.replaceId) {
    const stale = guests.get(decision.replaceId);
    guests.delete(decision.replaceId);
    if (stale) stale.conn.close(); // its later 'close' finds nothing to drop
  }
  const judgeOnly = !game.started && record ? record.judgeOnly === true : false;
  guests.set(conn.peer, { conn, name: decision.name, token, judgeOnly });
  if (token) tokens.set(token, { requested, assigned: decision.name, judgeOnly, peerId: conn.peer });
  conn.send({ type: 'welcome', name: decision.name, taken: decision.taken });
  let rebound = false;
  if (game.started) {
    // Same phone (known token): take over its old peer id. Otherwise a stranger who typed a free name.
    if (oldId && oldId !== conn.peer && game.heats.some((h) => h.some((p) => p.id === oldId))) {
      for (const p of game.heats.flat()) if (p.id === oldId) p.id = conn.peer;
      rebound = true;
    }
    if (rebindHeatEntry(conn.peer, decision.name)) rebound = true;
  }
  if (rebound) sendToGuests({ type: 'heats', heats: game.heats, heat: game.heat, final: game.final });
  broadcastLobby();
  for (const cfg of LISTS) {
    const items = game.started ? game.lists[cfg.id].items : lobby.get(cfg.id).items;
    conn.send({ type: 'list', list: cfg.id, items });
  }
  conn.send(settingsMessage(game.started ? game.roundSec : lobbyRoundSec));
  if (game.started) conn.send(stateMessage(decision.name, conn.peer));
}

// Player: the host told us our (unique) name.
function onWelcome(msg) {
  if (typeof msg.name !== 'string') return;
  const name = msg.name.trim();
  if (name.length < 1 || name.length > PLAYER_NAME_MAX) return;
  const typed = myName;
  myName = name;
  saveName(name);
  const changed = name.toLowerCase() !== typed.toLowerCase();
  const taken = msg.taken === true;
  document.querySelectorAll('.name-notice').forEach((el) => {
    el.textContent = !changed ? '' : taken ? `Someone here is already ${typed}, so you're ${name}.` : `Welcome back! You're still ${name} in this game.`;
    el.classList.toggle('hidden', !changed);
  });
}

// Remember the name for 12 hours so a reloaded or reopened page rejoins under it.
function saveName(name) {
  try { localStorage.setItem(NAME_STORAGE_KEY, JSON.stringify({ name, at: Date.now() })); } catch (e) { /* ignore */ }
}

function loadSavedName() {
  try {
    const v = JSON.parse(localStorage.getItem(NAME_STORAGE_KEY));
    if (v && typeof v.name === 'string' && Number.isFinite(v.at) && Date.now() - v.at < NAME_TTL_MS && v.at <= Date.now() + 60000) {
      const n = cleanName(v.name);
      if (n) return n;
    }
  } catch (e) { /* ignore */ }
  return null;
}

// Name field: prefilled with a saved or generated name; a generated one is selected on focus so typing replaces it.
let nameGenerated = false;
let lastGeneratedName = '';

function generateName() {
  let n;
  do { n = randomPlayerName(randomInt); } while (n === lastGeneratedName);
  lastGeneratedName = n;
  return n;
}

function setupNameField() {
  const input = $('name-input');
  const saved = loadSavedName();
  if (saved) {
    input.value = saved;
  } else {
    input.value = generateName();
    nameGenerated = true;
  }
  input.addEventListener('input', () => { nameGenerated = false; });
  input.addEventListener('focus', () => { if (nameGenerated) setTimeout(() => { input.select(); input.setSelectionRange(0, input.value.length); }, 0); });
  $('btn-name-dice').addEventListener('click', () => {
    input.value = generateName();
    nameGenerated = true;
  });
}

function createRoom() {
  if (inviteCode) return;
  myName = cleanName($('name-input').value);
  if (!myName) return setStatus('home-status', 'Enter your name first.', true);
  cancelJoin();

  isHost = true;
  fx.setRole(true);
  fx.unlock();
  roomCode = randomCode();
  setStatus('home-status', 'Creating room...');
  $('btn-create').disabled = true;

  peer = new Peer(ID_PREFIX + roomCode);

  peer.on('open', () => {
    // Fires again after every reconnect; the setup below must run only once.
    if (hostOpened) return onRoomReopened();
    hostOpened = true;
    myPeerId = peer.id;
    saveName(myName);
    $('room-code').textContent = roomCode;
    showInvite(roomCode);
    $('btn-start').classList.remove('hidden');
    if (panels.size === 0) {
      buildPanels();
      for (const cfg of LISTS) {
        editors.set(cfg.id, createListEditor(panels.get(cfg.id).body, cfg, {
          showTitle: false,
          onChange: (items, validation) => onListChange(cfg, items, validation),
          onEdit: onListEdit,
        }));
      }
    }
    setupRoundTimeHost();
    setupCurveballsHost();
    setupWheelsHost();
    showScreen('screen-lobby');
    broadcastLobby();
  });

  peer.on('connection', (conn) => {
    // Players are added when they send their join message.
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join' && typeof msg.name === 'string') {
        onGuestJoin(conn, msg);
      } else if (msg.type === 'drinkName') {
        if (guests.has(conn.peer) && guests.get(conn.peer).conn === conn) acceptDrinkName(conn.peer, msg.heat, msg.name);
      } else if (msg.type === 'back') {
        const g = guests.get(conn.peer);
        if (g && g.conn === conn) acceptBack(conn.peer, g.name, msg.heat, msg.drink);
      } else if (msg.type === 'judgeOnly') {
        const g = guests.get(conn.peer);
        if (g && typeof msg.on === 'boolean' && !game.started) {
          g.judgeOnly = msg.on;
          if (g.token && tokens.has(g.token)) tokens.get(g.token).judgeOnly = msg.on;
          broadcastLobby();
        }
      } else if (msg.type === 'scores') {
        const g = guests.get(conn.peer);
        if (g) conn.send({ type: 'scoresAck', heat: msg.heat, ok: acceptScores(conn.peer, g.name, msg.heat, msg.scores) });
      }
    });

    // Only remove the entry if it still belongs to this conn: a rejoin under the same
    // peer id, or rebindHeatEntry, may already have replaced or deleted it.
    const dropGuest = () => {
      const g = guests.get(conn.peer);
      if (g && g.conn === conn && guests.delete(conn.peer)) broadcastLobby();
    };
    conn.on('close', dropGuest);
    conn.on('error', (err) => console.warn('guest connection error', err));
    // PeerJS never emits 'close' when the remote tab dies without a goodbye.
    watchConnection(conn, () => {
      conn.close();
      dropGuest(); // idempotent; covers the case where 'close' is not emitted
    });
  });

  peer.on('disconnected', onRoomDisconnected);

  peer.on('error', (err) => {
    // Once the room exists the code is already shared: never replace it, just let the retry run.
    if (hostOpened) return console.warn('room connection error', err.type);
    $('btn-create').disabled = false;
    if (err.type === 'unavailable-id') {
      // Extremely unlikely with 6 random characters, but retry with a new code.
      peer.destroy();
      return createRoom();
    }
    setStatus('home-status', `Could not create room (${err.type}).`, true);
  });
}

// ---------- host: stay registered with the broker ----------

// A backgrounded phone (e.g. while the host shares the invite) loses the broker socket and the
// broker forgets the room code, so keep reconnecting under the same id for as long as the page lives.
const RECONNECTING_TEXT = 'Reconnecting the room...';
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 10000;
const RECONNECT_TIMEOUT_MS = 8000; // a reconnect that has not opened by now is retried
const STALE_HIDDEN_MS = 5000; // hidden longer than this: the socket may look open but be dead

let reconnectDelay = RECONNECT_MIN_MS;
let reconnectTimer = null; // the one pending retry
let reconnectWatchdog = null;
let hiddenAt = null;

function onRoomDisconnected() {
  if (!hostOpened) return;
  clearTimeout(reconnectWatchdog);
  roomReconnecting = true;
  setStatus('lobby-status', RECONNECTING_TEXT);
  if (reconnectTimer !== null) return;
  reconnectTimer = setTimeout(reconnectRoom, reconnectDelay);
  reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS);
}

function reconnectRoom() {
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (!hostOpened || peer.destroyed || !peer.disconnected) return;
  peer.reconnect();
  // The socket can hang, or the broker can resume the old session without sending 'open'.
  // disconnect() emits 'disconnected', which schedules a fresh try.
  reconnectWatchdog = setTimeout(() => { if (!peer.open) peer.disconnect(); }, RECONNECT_TIMEOUT_MS);
}

// Only the 'open' of a reconnect: clear the notice, touch nothing else.
function onRoomReopened() {
  clearTimeout(reconnectWatchdog);
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  reconnectDelay = RECONNECT_MIN_MS;
  roomReconnecting = false;
  renderPlayers(currentPlayerList());
}

// The page is back (visible, restored or online): don't wait out the backoff.
function wakeRoom(stale) {
  if (!hostOpened || peer.destroyed) return;
  reconnectDelay = RECONNECT_MIN_MS;
  if (peer.disconnected) return reconnectRoom();
  // Drop a possibly dead socket. 'disconnected' schedules the single retry about 1s later,
  // which also gives the broker time to see the close before we register again.
  if (stale) peer.disconnect();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    return;
  }
  const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
  hiddenAt = null;
  wakeRoom(away > STALE_HIDDEN_MS);
});
window.addEventListener('pageshow', () => wakeRoom(false));
window.addEventListener('online', () => wakeRoom(true)); // new network: the old socket is dead

// ---------- connection watch ----------

// Call onDead once if the connection's RTCPeerConnection reaches 'failed' or 'closed'.
// 'disconnected' is ignored: backgrounded phones hit it and recover.
function watchConnection(conn, onDead) {
  let fired = false;
  let attached = false;
  const attach = () => {
    const pc = conn.peerConnection;
    if (!pc || attached) return;
    attached = true;
    const check = () => {
      if (fired) return;
      const state = pc.connectionState !== undefined ? pc.connectionState : pc.iceConnectionState;
      if (state === 'failed' || state === 'closed') {
        fired = true;
        onDead();
      }
    };
    pc.addEventListener('connectionstatechange', check);
    pc.addEventListener('iceconnectionstatechange', check);
  };
  attach();
  conn.on('open', attach);
}

// ---------- player ----------

// The host may just be in their messaging app (they shared the link from there), so keep trying.
const JOIN_WINDOW_MS = 60000;
const JOIN_RETRY_MS = 3000;
const JOIN_TIMEOUT_MS = 10000; // a connection that never opens counts as a failed attempt
const JOIN_WAITING_TEXT = "Can't reach the room yet. Ask the host to open the game on their phone. Still trying...";
const JOIN_FAILED_TEXT = 'No room with that code. Check the code, and that the host has the game open.';
// Errors that retrying cannot fix.
const JOIN_FATAL_ERRORS = ['browser-incompatible', 'invalid-id', 'invalid-key', 'ssl-unavailable'];

let pendingJoin = null; // { code, deadline, conn, timer } until joined, failed or cancelled

function joinRoom() {
  myName = cleanName($('name-input').value);
  const code = $('code-input').value.trim().toUpperCase();
  if (!myName) return setStatus('home-status', 'Enter your name first.', true);
  if (code.length !== CODE_LENGTH) return setStatus('home-status', 'Room codes have 6 characters.', true);

  cancelJoin();
  isHost = false;
  fx.setRole(false);
  roomCode = code;
  setStatus('home-status', 'Joining...');
  $('btn-join').disabled = true;
  $('btn-create').disabled = false; // joining abandons a room that was still being created

  pendingJoin = { code, deadline: Date.now() + JOIN_WINDOW_MS, conn: null, timer: null };
  startJoinAttempt(pendingJoin);
}

// One try: reuse the Peer while its broker link is good, otherwise make a new one.
function startJoinAttempt(join) {
  join.timer = setTimeout(() => failJoinAttempt(join), JOIN_TIMEOUT_MS);
  if (peer && peer.open && !peer.disconnected) return connectToHost(join);
  dropPeer();
  peer = createJoinPeer();
}

// Events from an abandoned peer are ignored; so are all of them once we have joined, because
// the connection to the host does not need the broker.
function createJoinPeer() {
  const p = new Peer();
  p.on('open', (id) => {
    if (p !== peer || !pendingJoin) return;
    myPeerId = id;
    connectToHost(pendingJoin);
  });
  p.on('error', (err) => {
    if (p !== peer || !pendingJoin) return;
    if (JOIN_FATAL_ERRORS.includes(err.type)) return endJoin(`Could not join (${err.type}).`);
    failJoinAttempt(pendingJoin);
  });
  return p;
}

function connectToHost(join) {
  const conn = peer.connect(ID_PREFIX + join.code, { reliable: true });
  join.conn = conn;
  conn.on('open', () => {
    if (join === pendingJoin && join.conn === conn) finishJoin(join, conn);
  });
}

function failJoinAttempt(join) {
  if (join !== pendingJoin) return;
  clearTimeout(join.timer);
  closeJoinConn(join);
  if (Date.now() + JOIN_RETRY_MS >= join.deadline) return endJoin(JOIN_FAILED_TEXT);
  setStatus('home-status', JOIN_WAITING_TEXT);
  join.timer = setTimeout(() => startJoinAttempt(join), JOIN_RETRY_MS);
}

// Closing also stops a late 'open' on this connection from sending a second join.
function closeJoinConn(join) {
  const conn = join.conn;
  join.conn = null;
  if (conn) conn.close();
}

function dropPeer() {
  const old = peer;
  peer = null;
  if (old) old.destroy();
}

// Stop a join in progress (also when the user creates a room instead).
function cancelJoin() {
  const join = pendingJoin;
  if (!join) return;
  pendingJoin = null;
  clearTimeout(join.timer);
  closeJoinConn(join);
  dropPeer();
  $('btn-join').disabled = false;
}

function endJoin(message) {
  cancelJoin();
  setStatus('home-status', message, true);
}

function finishJoin(join, conn) {
  pendingJoin = null;
  clearTimeout(join.timer);
  hostConn = conn;
  wireHostConn(conn);
  conn.send({ type: 'join', name: myName, token: getToken() });
  saveName(myName);
  $('room-code').textContent = join.code;
  showInvite(join.code);
  buildPanels();
  showScreen('screen-lobby');
}

// Player: handle everything the host sends, and notice if the host goes away.
function wireHostConn(conn) {
  conn.on('data', (msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'welcome') {
      onWelcome(msg);
    } else if (msg.type === 'lobby' && Array.isArray(msg.players)) {
      renderPlayers(msg.players);
      syncJudgeOnlyFromLobby(msg);
    } else if (msg.type === 'list') {
      const cfg = listById(msg.list);
      if (cfg && isValidLobbyItems(msg.items)) {
        renderReadOnlyList(panels.get(cfg.id).body, msg.items);
        updateSummary(cfg, msg.items);
      }
    } else if (msg.type === 'settings') {
      if (isValidRoundSec(msg.roundSec)) showRoundTime(msg.roundSec);
      if (isValidWheels(msg.wheels)) showWheels(msg.wheels);
      if (typeof msg.curveballs === 'boolean') showCurveballsSetting(msg.curveballs);
    } else if (msg.type === 'drinkNames') {
      onDrinkNamesMessage(msg);
    } else if (msg.type === 'timer') {
      onTimerMessage(msg);
    } else if (msg.type === 'start') {
      const lists = parseLists(msg.lists, false);
      if (!lists) return;
      const heats = parseHeats(msg.heats, msg.heat);
      if (!heats) return;
      game.roundSec = isValidRoundSec(msg.roundSec) ? msg.roundSec : DEFAULT_ROUND_MINUTES * 60;
      game.started = true;
      game.playerCount = parsePlayerCount(msg.playerCount);
      clearJudgeArm();
      renderJudgeControl();
      game.lists = lists;
      game.heats = heats;
      game.heat = msg.heat;
      game.final = false;
      resetVoting();
      fx.keepAwake(true);
      showGame();
    } else if (msg.type === 'scoresAck') {
      onScoresAck(msg);
    } else if (msg.type === 'voting') {
      onVotingMessage(msg);
    } else if (msg.type === 'reveal') {
      onRevealMessage(msg);
    } else if (msg.type === 'spin') {
      onSpinMessage(msg);
    } else if (msg.type === 'heats') {
      const round = parseRound(msg);
      if (!round || !game.started) return;
      applyRound(round);
      renderRole();
      renderMixExtras();
    } else if (msg.type === 'round') {
      const round = parseRound(msg);
      if (!round || !game.started) return;
      applyRound(round);
      resetHeatState();
      setStatus('vote-status', '');
      showGame();
    } else if (msg.type === 'champion') {
      const champion = parseChampion(msg);
      if (!champion || !game.started) return;
      game.phase = 'done';
      game.champion = champion;
      showChampion(true);
    } else if (msg.type === 'lobby-return') {
      resetGame();
      showScreen('screen-lobby');
    } else if (msg.type === 'state') {
      applyState(msg);
    }
  });

  const onHostGone = () => {
    setStatus('lobby-status', 'Disconnected from the host.', true);
    setStatus('game-status', 'Disconnected from the host.', true);
  };
  conn.on('close', onHostGone);
  // PeerJS never emits 'close' when the host vanishes without a goodbye.
  watchConnection(conn, () => {
    conn.close();
    onHostGone();
  });
}

// Player: catch up with a game already in progress (join or reconnect).
function applyState(msg) {
  const lists = parseLists(msg.lists, true);
  const round = parseRound(msg);
  if (!lists || !round) return;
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
  game.playerCount = parsePlayerCount(msg.playerCount);
  clearJudgeArm();
  renderJudgeControl();
  game.lists = lists;
  game.heats = round.heats;
  game.heat = round.heat;
  game.final = round.final;
  resetVoting();
  fx.keepAwake(true);
  showGame();
  // showGame() resets the per-heat state: restore what the host remembers for us.
  const heatLen = round.heats[round.heat].length;
  myDrinkName = typeof msg.myDrinkName === 'string' ? cleanDrinkName(msg.myDrinkName) : '';
  const mixing = round.heats[round.heat].some((p) => p.id === myPeerId);
  myBack = !mixing && Number.isInteger(msg.myBack) && msg.myBack >= 0 && msg.myBack < heatLen ? msg.myBack : null;
  shownNames = msg.phase === 'voting' || msg.phase === 'revealed' ? parseNames(msg.drinkNames, heatLen) : null;
  applyTimerState(msg.timer);
  if (stepsValid) {
    for (const st of steps) game.lists[st.cfg.id].spin = st.spin;
    runSequence(steps[0].spin.spinId, steps);
  }
  renderMixExtras();
  // Voting or revealed: land on the vote screen (own earlier scores pre-filled).
  if (msg.phase === 'voting') {
    game.phase = 'voting';
    const mine = parseScores(msg.myScores, judgeDrinks(myPeerId));
    if (mine) {
      for (const s of mine) voteDraft.set(s.drink, { taste: s.taste, theme: s.theme, presentation: s.presentation, notes: s.notes });
      scoresSent = true;
    }
    showVote();
  } else if (msg.phase === 'revealed') {
    const reveal = parseReveal(msg.reveal);
    if (!reveal) return;
    game.phase = 'revealed';
    game.reveal = reveal;
    showVote();
  } else if (msg.phase === 'done') {
    const champion = parseChampion(msg.champion);
    if (!champion) return;
    game.phase = 'done';
    game.champion = champion;
    showChampion();
  }
}

function startGame() {
  if (!isHost || editors.size < LISTS.length || competitorCount() < MIN_PLAYERS) return;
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
  // Judge-only players (host included) sit in no heat, so they judge every heat.
  const mixers = [...guests].filter(([, g]) => g.judgeOnly !== true).map(([id, g]) => ({ id, name: g.name }));
  if (!myJudgeOnly) mixers.unshift({ id: myPeerId, name: myName });
  game.heats = buildHeats(mixers);
  game.playerCount = guests.size + 1; // everyone in the room, judge-only included
  clearJudgeArm();
  game.heat = 0;
  game.final = false;
  game.roundSec = lobbyRoundSec;
  game.timerCount = 0;
  resetVoting();
  game.curveballsOn = lobbyCurveballs; // frozen for this game
  fx.keepAwake(true);
  sendToGuests({ type: 'start', heats: game.heats, heat: game.heat, roundSec: game.roundSec, playerCount: game.playerCount, lists: LISTS.map((cfg) => ({ list: cfg.id, items: lists[cfg.id].items })) });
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
      sendToGuests(settingsMessage());
    });
  }
  const m = loadRoundMinutes();
  select.value = String(m);
  lobbyRoundSec = m * 60;
  $('round-host').classList.remove('hidden');
  $('round-view').classList.add('hidden');
}

// ---------- wheels selector (Home bar / Intermediate bar / Full bar / Drink the Part / Custom) ----------

// The host's Custom lists live under cfg.storageKey + '.custom', apart from the per-list keys
// (which hold whatever is shown). While the choice is Custom, every change is saved there too.

// Settings message for guests; roundSec defaults to the lobby choice, wheels is lobbyWheels.
function settingsMessage(roundSec = lobbyRoundSec) { return { type: 'settings', roundSec, wheels: lobbyWheels, curveballs: game.started ? game.curveballsOn : lobbyCurveballs }; }

// ---------- curveballs setting (lobby) ----------

// Players: read-only line.
function showCurveballsSetting(on) {
  lobbyCurveballs = on;
  $('curve-view').textContent = `Curveballs: ${on ? 'On' : 'Off'}`;
}

function loadCurveballs() {
  try { return localStorage.getItem(CURVEBALLS_STORAGE_KEY) !== 'off'; } catch (e) { return true; }
}

// Host: On/Off select (default On), remembered, broadcast on change.
function setupCurveballsHost() {
  const select = $('curve-select');
  if (select.options.length === 0) {
    select.add(new Option('On', 'on'));
    select.add(new Option('Off', 'off'));
    select.addEventListener('change', () => {
      lobbyCurveballs = select.value === 'on';
      try { localStorage.setItem(CURVEBALLS_STORAGE_KEY, select.value); } catch (e) { /* ignore */ }
      sendToGuests(settingsMessage());
    });
  }
  lobbyCurveballs = loadCurveballs();
  select.value = lobbyCurveballs ? 'on' : 'off';
  $('curve-host').classList.remove('hidden');
  $('curve-view').classList.add('hidden');
}

function isValidWheels(w) {
  return typeof w === 'string' && Object.prototype.hasOwnProperty.call(WHEELS_LABELS, w);
}

// Players: read-only line.
function showWheels(w) {
  lobbyWheels = w;
  applyLabels(w);
  $('wheels-view').textContent = `Wheels: ${WHEELS_LABELS[w]}`;
}

// Saved Custom list for one list config, or null if missing or invalid.
function loadCustomList(cfg) {
  return readSavedList(cfg.storageKey + '.custom');
}

// Empty lists are not written, so an emptied list never overwrites the last non-empty Custom list.
function saveCustomList(cfg, items) {
  const cleaned = cleanList(items).slice(0, LIST_ROWS_MAX);
  if (cleaned.length === 0) return;
  try { localStorage.setItem(cfg.storageKey + '.custom', JSON.stringify(cleaned)); } catch (e) { /* ignore */ }
}

function sameItems(a, b) {
  return a.length === b.length && a.every((s, i) => s === b[i]);
}

// Host: starting choice from the saved choice and the loaded lists.
function initialWheels() {
  let saved = null;
  try { saved = localStorage.getItem(WHEELS_STORAGE_KEY); } catch (e) { /* storage unavailable */ }
  if (saved === 'custom') return 'custom';
  const matches = (key) => LISTS.every((cfg) => sameItems(editors.get(cfg.id).getItems(), cleanList(cfg[key])));
  for (const preset of Object.keys(PRESET_KEYS)) {
    if (matches(PRESET_KEYS[preset])) return preset;
  }
  return 'custom';
}

function setWheels(w, broadcast) {
  lobbyWheels = w;
  applyLabels(w);
  $('wheels-select').value = w;
  try { localStorage.setItem(WHEELS_STORAGE_KEY, w); } catch (e) { /* ignore */ }
  if (broadcast) sendToGuests(settingsMessage());
}

// Any user edit of either list while on a preset switches to Custom (the edit is kept) and
// replaces older Custom lists. Save both lists: the triggering change was handled on the preset.
function onListEdit() {
  if (lobbyWheels === 'custom') return;
  setWheels('custom', true);
  for (const cfg of LISTS) saveCustomList(cfg, editors.get(cfg.id).getItems());
}

function setupWheelsHost() {
  const select = $('wheels-select');
  if (select.options.length === 0) {
    for (const w of Object.keys(WHEELS_LABELS)) select.add(new Option(WHEELS_LABELS[w], w));
    select.addEventListener('change', () => {
      const w = select.value;
      if (!isValidWheels(w)) return;
      if (w !== 'custom') {
        // Set the choice first so the list changes below do not look like edits.
        setWheels(w, false);
        for (const cfg of LISTS) editors.get(cfg.id).setItems(cfg[PRESET_KEYS[w]]);
      } else {
        // Restore saved Custom lists; lists without one keep what is shown and become Custom.
        setWheels(w, false);
        for (const cfg of LISTS) {
          const saved = loadCustomList(cfg);
          if (saved) editors.get(cfg.id).setItems(saved);
          else saveCustomList(cfg, editors.get(cfg.id).getItems());
        }
      }
      setWheels(w, true);
    });
  }
  const start = initialWheels();
  setWheels(start, false);
  if (start === 'custom') {
    for (const cfg of LISTS) {
      if (!loadCustomList(cfg)) saveCustomList(cfg, editors.get(cfg.id).getItems());
    }
  }
  $('wheels-host').classList.remove('hidden');
  $('wheels-view').classList.add('hidden');
}

// ---------- round timer (game) ----------

let timerInterval = null;
let lastTickSec = null; // last second a tick sound played for
let curveShownIdx = null; // curveball index currently on screen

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
  lastTickSec = null;
  curveShownIdx = null;
  disarmCallTime();
  $('curveball').classList.add('hidden');
  $('timer').classList.add('hidden');
  $('timer').classList.remove('done', 'urgent');
}

// Recompute from the end time every tick (no decrementing, so no drift).
function tickTimer() {
  if (!game.timer) return stopTimer();
  const t = game.timer;
  const remaining = t.endsAt - Date.now();
  // The curveball appears for everyone once half of the round time is left.
  if (t.curveball !== null && curveShownIdx !== t.curveball && remaining <= game.roundSec * 500) {
    showCurveball(t.curveball, !t.quiet);
  }
  if (remaining > 0) {
    $('timer-display').textContent = formatClock(remaining);
    const secs = Math.ceil(remaining / 1000);
    const urgent = secs <= 10;
    $('timer').classList.toggle('urgent', urgent);
    if (urgent && secs !== lastTickSec) {
      lastTickSec = secs;
      fx.tick();
    }
    return;
  }
  clearInterval(timerInterval);
  timerInterval = null;
  $('timer-display').textContent = "Time's up!";
  $('timer').classList.remove('urgent');
  $('timer').classList.add('done');
  updateControls();
  if (!t.silentEnd) {
    fx.buzzer();
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 800]);
  }
}

// Curveball card: stays visible until the next heat (stopTimer clears it).
function showCurveball(index, fanfare) {
  curveShownIdx = index;
  $('curveball-text').textContent = CURVEBALLS[index];
  $('curveball').classList.remove('hidden');
  if (fanfare) {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    fx.curveball();
  }
}

// Begin counting down on this phone; durationMs is the time left from now.
// catchUp: a late joiner or rejoiner (no buzzer if time is already up).
// A curveball whose half-way point is already past (late join, calling time early) shows without fanfare.
function beginCountdown(timerId, durationMs, curveball = null, catchUp = false) {
  clearInterval(timerInterval);
  game.timer = { timerId, endsAt: Date.now() + durationMs, curveball, quiet: durationMs <= game.roundSec * 500, silentEnd: catchUp && durationMs <= 0 };
  lastTickSec = null;
  $('timer').classList.remove('hidden', 'done', 'urgent');
  timerInterval = setInterval(tickTimer, 250);
  tickTimer();
  updateControls();
}

// Host: pick a curveball nobody has seen this game (repeats only once all are used), or null if switched off.
function pickCurveball() {
  if (!game.curveballsOn) return null;
  let pool = CURVEBALLS.map((c, i) => i).filter((i) => !game.usedCurveballs.includes(i));
  if (pool.length === 0) {
    game.usedCurveballs = [];
    pool = CURVEBALLS.map((c, i) => i);
  }
  const index = pool[randomInt(pool.length)];
  game.usedCurveballs.push(index);
  return index;
}

function startTimer() {
  if (!isHost || !game.started || !landed || spinning || game.timer) return;
  const durationMs = game.roundSec * 1000;
  const timerId = ++game.timerCount;
  const curveball = pickCurveball();
  const sp = game.lists[SPIRIT_LIST.id].spin;
  const th = game.lists[THEME_LIST.id].spin;
  if (sp && th) game.usedPairs.push([sp.index, th.index]); // this combination is now played
  sendToGuests({ type: 'timer', timerId, durationMs, curveball });
  beginCountdown(timerId, durationMs, curveball);
}

// Host: "Call time early". The first tap arms it, a second tap within 4 s confirms.
const CALL_ARM_MS = 4000;
let callArmTimer = null;

function disarmCallTime() {
  clearTimeout(callArmTimer);
  callArmTimer = null;
  const btn = $('btn-calltime');
  if (btn) btn.textContent = 'Call time early';
}

function onCallTimeClick() {
  if (!isHost || !game.started || !game.timer || game.phase !== 'wheels' || Date.now() >= game.timer.endsAt) return;
  if (!callArmTimer) {
    $('btn-calltime').textContent = 'Sure? Tap again';
    callArmTimer = setTimeout(disarmCallTime, CALL_ARM_MS);
    return;
  }
  disarmCallTime();
  // Only carry the curveball if it was already showing; otherwise nobody gets a surprise at zero.
  const curveball = game.timer.curveball !== null && curveShownIdx === game.timer.curveball ? game.timer.curveball : null;
  const timerId = ++game.timerCount;
  sendToGuests({ type: 'timer', timerId, durationMs: 0, curveball });
  beginCountdown(timerId, 0, curveball);
}

function isValidTimer(t) {
  return t && typeof t === 'object' && Number.isFinite(t.timerId)
    && Number.isFinite(t.durationMs) && t.durationMs >= 0 && t.durationMs <= 10 * 60 * 1000
    && (t.curveball === undefined || t.curveball === null || (Number.isInteger(t.curveball) && t.curveball >= 0 && t.curveball < CURVEBALLS.length));
}

function timerCurveball(t) {
  return Number.isInteger(t.curveball) ? t.curveball : null;
}

// Player: the host started the timer.
function onTimerMessage(msg) {
  if (!game.started || !isValidTimer(msg)) return;
  if (game.timer && game.timer.timerId === msg.timerId) return;
  beginCountdown(msg.timerId, msg.durationMs, timerCurveball(msg));
}

// Player: late join or reconnect; remainingMs is the time left per the host.
function applyTimerState(t) {
  if (!isValidTimer(t) || !Number.isFinite(t.remainingMs)) return;
  beginCountdown(t.timerId, Math.min(Math.max(0, t.remainingMs), t.durationMs), timerCurveball(t), true);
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

// Players in the room at Start (validated), or null to fall back to counting the heats.
function parsePlayerCount(n) {
  return Number.isInteger(n) && n >= 2 && n <= 100 ? n : null;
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

// Validate a 'round' / 'heats' / 'state' message: heats + current heat + final flag.
// The final, if any, is always the last heat and has exactly two drinks. Returns a clean copy or null.
function parseRound(msg) {
  const heats = parseHeats(msg.heats, msg.heat);
  if (!heats) return null;
  if (msg.final !== undefined && typeof msg.final !== 'boolean') return null;
  const final = msg.final === true;
  if (final && (heats.length < 2 || msg.heat !== heats.length - 1 || heats[heats.length - 1].length !== 2)) return null;
  return { heats, heat: msg.heat, final };
}

// Player: adopt a validated round ({ heats, heat, final }).
function applyRound(round) {
  game.heats = round.heats;
  game.heat = round.heat;
  game.final = round.final;
}

// Number of regular heats (the final heat, if present, is not one of them).
function regularHeatCount() {
  return game.final ? game.heats.length - 1 : game.heats.length;
}

// Pure. heats = [[{ id, name }]]; results = { [heat]: { results, winners } } where each result has
// rawPct (unrounded) and taste. Returns every winning drink of the first `regularCount` heats as
// { heat, id, name, pct (raw), taste }. A tied heat contributes all its winners; no winner, nobody.
function collectHeatWinners(heats, results, regularCount) {
  const out = [];
  for (let h = 0; h < regularCount; h++) {
    const entry = results[h];
    if (!entry) continue;
    for (const w of entry.winners) {
      const r = entry.results[w];
      out.push({ heat: h, id: heats[h][w].id, name: r.name, pct: r.rawPct, taste: r.taste });
    }
  }
  return out;
}

// Pure. Top two of collectHeatWinners() output: raw pct, then taste average, then earlier heat.
// Returns [] when fewer than two winners exist.
function pickFinalists(winners) {
  if (winners.length < 2) return [];
  const same = (a, b) => Math.abs(a - b) < 1e-9;
  const sorted = winners.slice().sort((a, b) => {
    if (!same(a.pct, b.pct)) return b.pct - a.pct;
    if (!same(a.taste, b.taste)) return b.taste - a.taste;
    return a.heat - b.heat;
  });
  return sorted.slice(0, 2);
}

// Host: a guest (re)joined mid-game. If a heat entry has this name but its peer is
// no longer connected, give that entry the new peer id so the phone keeps its role.
// Every heat entry with the stale id is rebound (a finalist also sits in the final heat).
// Returns true if an entry was rebound. Two players with the exact same name is an accepted edge case.
function rebindHeatEntry(newId, name) {
  if (game.heats.some((h) => h.some((p) => p.id === newId))) return false;
  const connected = (id) => id === myPeerId || (guests.has(id) && id !== newId && guests.get(id).conn.open);
  const entries = game.heats.flat().filter((p) => p.name === name && p.id !== myPeerId);
  // Only an entry nobody is connected as. A phone we know by token is rebound in onGuestJoin; an open
  // connection is never stolen (it would let a second Sam take the first one's role).
  const entry = entries.find((p) => !connected(p.id));
  if (!entry) return false;
  const oldId = entry.id;
  for (const p of game.heats.flat()) {
    if (p.id === oldId) p.id = newId;
  }
  return true;
}

// Show this phone's role for the current heat under the title.
// Written to every .role-line (game screen and vote screen).
function renderRole() {
  const heat = game.heats[game.heat];
  const myId = myPeerId;
  const mixing = !!heat && heat.some((p) => p.id === myId);
  let text = '';
  if (heat) {
    const prefix = game.final ? 'Final \u00b7 ' : `Heat ${game.heat + 1} of ${regularHeatCount()} \u00b7 `;
    if (mixing) {
      const others = heat.filter((p) => p.id !== myId).map((p) => p.name);
      text = `${prefix}You're mixing vs ${others.join(' and ')}`;
    } else {
      text = `${prefix}You're judging: ${heat.map((p) => p.name).join(' vs ')}`;
    }
  }
  document.querySelectorAll('.role-line').forEach((el) => {
    el.textContent = text;
    el.classList.toggle('mixing', !!heat && mixing);
    el.classList.toggle('judging', !!heat && !mixing);
  });
}

// ---------- voting ----------

const SCORE_CATS = [
  { key: 'taste', label: 'Taste (\u00d72)' },
  { key: 'theme', label: 'Fits the brief' },
  { key: 'presentation', label: 'Presentation' },
];

// This phone's draft scores: drink index -> { taste, theme, presentation } (unset keys missing).
const voteDraft = new Map();
let scoresSent = false;
let awaitingAck = false; // player: scores sent, host has not answered yet
let myDrinks = []; // drink indices this phone scores in the current heat

// Back to the wheels phase for the current heat: no votes, no reveal, empty draft.
function resetHeatState() {
  game.phase = 'wheels';
  game.votes = Object.create(null);
  game.reveal = null;
  voteDraft.clear();
  scoresSent = false;
  awaitingAck = false;
  cancelReveal();
  // Per-heat extras: drink name, back, the names shown while voting.
  clearTimeout(nameTimer);
  nameTimer = null;
  myDrinkName = '';
  myBack = null;
  shownNames = null;
  delete game.drinkNames[game.heat];
  delete game.backs[game.heat];
}

function resetVoting() {
  resetHeatState();
  game.results = {};
  game.champion = null;
  game.drinkNames = {};
  game.backs = {};
  game.usedCurveballs = [];
  game.usedPairs = [];
}

// Drink indices (within the current heat) that phone `id` scores; empty if none.
// Competitors do not judge in games of 4+ players; with 3 or fewer everyone scores the
// other drinks. Nobody ever scores their own drink. Players in no heat judge everything.
function judgeDrinks(id) {
  const heat = game.heats[game.heat];
  if (!heat) return [];
  const mine = heat.findIndex((p) => p.id === id);
  // Players in the room at Start, judge-only included. Fallback (older host): count players in
  // the regular heats only, since finalists also sit in the final heat.
  const total = game.playerCount || game.heats.slice(0, regularHeatCount()).flat().length;
  if (mine >= 0 && total > 3) return [];
  return heat.map((p, i) => i).filter((i) => i !== mine);
}

function isValidScore(n) {
  return Number.isInteger(n) && n >= 1 && n <= 5;
}

// Validate a scores array against the exact drink set allowed; returns a clean copy or null.
// Each entry may carry notes: 0-2 unique valid TASTING_NOTES indices (missing = []).
function parseNoteIndexes(notes) {
  if (notes === undefined || notes === null) return [];
  if (!Array.isArray(notes) || notes.length > 2) return null;
  const out = [];
  for (const n of notes) {
    if (!Number.isInteger(n) || n < 0 || n >= TASTING_NOTES.length || out.includes(n)) return null;
    out.push(n);
  }
  return out;
}

function parseScores(scores, drinks) {
  if (!Array.isArray(scores) || drinks.length === 0 || scores.length !== drinks.length) return null;
  const seen = new Set();
  const out = [];
  for (const s of scores) {
    if (!s || typeof s !== 'object' || !drinks.includes(s.drink) || seen.has(s.drink)) return null;
    if (!SCORE_CATS.every((c) => isValidScore(s[c.key]))) return null;
    const notes = parseNoteIndexes(s.notes);
    if (!notes) return null;
    seen.add(s.drink);
    out.push({ drink: s.drink, taste: s.taste, theme: s.theme, presentation: s.presentation, notes });
  }
  return out;
}

// Pure. heat = [{ name }, ...]; votes = { judgeName: [{ drink, taste, theme, presentation, notes? }] }.
// Returns { results: [{ drink, name, pct, rawPct, taste, theme, presentation, judges, notes: [{ i, n }] }], winners: [drink] }.
// notes: how often each tasting note was picked, most picked first (then lower index).
function scoreHeat(heat, votes) {
  const raw = []; // unrounded pct per drink, used to pick winners
  const results = heat.map((p, drink) => {
    const given = Object.values(votes).map((list) => list.find((s) => s.drink === drink)).filter(Boolean);
    const n = given.length;
    if (n === 0) return { drink, name: p.name, pct: null, rawPct: null, taste: null, theme: null, presentation: null, judges: 0, notes: [] };
    const avg = (key) => given.reduce((sum, s) => sum + s[key], 0) / n;
    const taste = avg('taste');
    const theme = avg('theme');
    const presentation = avg('presentation');
    raw[drink] = (2 * taste + theme + presentation) / 20 * 100;
    const pct = Math.round(raw[drink]);
    const counts = new Map();
    for (const s of given) for (const i of (Array.isArray(s.notes) ? s.notes : [])) counts.set(i, (counts.get(i) || 0) + 1);
    const notes = [...counts].map(([i, c]) => ({ i, n: c })).sort((a, b) => b.n - a.n || a.i - b.i);
    return { drink, name: p.name, pct, rawPct: raw[drink], taste, theme, presentation, judges: n, notes };
  });
  const scored = results.filter((r) => r.judges > 0);
  let winners = [];
  if (scored.length > 0) {
    const bestPct = Math.max(...scored.map((r) => raw[r.drink]));
    const top = scored.filter((r) => Math.abs(raw[r.drink] - bestPct) < 1e-9);
    const bestTaste = Math.max(...top.map((r) => r.taste));
    winners = top.filter((r) => Math.abs(r.taste - bestTaste) < 1e-9).map((r) => r.drink);
  }
  return { results, winners };
}

// Player: validate a reveal payload ({ results, winners, backs?, more? }) for the current heat; clean copy or null.
// results[i].notes = [{ i, n }]; backs = [{ name, drink }] (everyone who backed a bartender, even if gone).
function parseReveal(msg) {
  const heat = game.heats[game.heat];
  if (!msg || typeof msg !== 'object' || !heat) return null;
  if (!Array.isArray(msg.results) || msg.results.length !== heat.length || !Array.isArray(msg.winners)) return null;
  const avgOk = (v) => v === null || (Number.isFinite(v) && v >= 1 && v <= 5);
  const results = [];
  for (let i = 0; i < heat.length; i++) {
    const r = msg.results[i];
    if (!r || typeof r !== 'object' || r.drink !== i || typeof r.name !== 'string' || r.name.length > 20) return null;
    if (!(r.pct === null || (Number.isInteger(r.pct) && r.pct >= 0 && r.pct <= 100))) return null;
    if (!avgOk(r.taste) || !avgOk(r.theme) || !avgOk(r.presentation)) return null;
    if (!Number.isInteger(r.judges) || r.judges < 0 || r.judges > 100) return null;
    const notes = [];
    if (r.notes !== undefined && r.notes !== null) {
      if (!Array.isArray(r.notes) || r.notes.length > TASTING_NOTES.length) return null;
      for (const e of r.notes) {
        if (!e || typeof e !== 'object' || !Number.isInteger(e.i) || e.i < 0 || e.i >= TASTING_NOTES.length
          || !Number.isInteger(e.n) || e.n < 1 || e.n > 100 || notes.some((x) => x.i === e.i)) return null;
        notes.push({ i: e.i, n: e.n });
      }
    }
    results.push({ drink: i, name: r.name, pct: r.pct, taste: r.taste, theme: r.theme, presentation: r.presentation, judges: r.judges, notes });
  }
  const winners = [];
  for (const w of msg.winners) {
    if (!Number.isInteger(w) || w < 0 || w >= heat.length || winners.includes(w)) return null;
    winners.push(w);
  }
  const backs = [];
  if (msg.backs !== undefined && msg.backs !== null) {
    if (!Array.isArray(msg.backs) || msg.backs.length > 100) return null;
    for (const b of msg.backs) {
      if (!b || typeof b !== 'object' || typeof b.name !== 'string' || b.name.length > 20 || !Number.isInteger(b.drink) || b.drink < 0 || b.drink >= heat.length) return null;
      backs.push({ name: b.name, drink: b.drink });
    }
  }
  if (msg.more !== undefined && typeof msg.more !== 'boolean') return null;
  return { results, winners, backs, more: msg.more === true };
}

// Host: the countdown is over; move every phone to the vote screen.
function startJudging() {
  if (!isHost || !game.started || game.phase !== 'wheels' || !game.timer || Date.now() < game.timer.endsAt) return;
  game.phase = 'voting';
  game.votes = Object.create(null);
  game.reveal = null;
  voteDraft.clear();
  scoresSent = false;
  shownNames = hostNamesArray();
  sendToGuests({ type: 'voting', heat: game.heat, drinkNames: shownNames });
  showVote();
}

// Player: the host opened voting.
function onVotingMessage(msg) {
  if (!game.started || game.phase !== 'wheels' || msg.heat !== game.heat) return;
  game.phase = 'voting';
  game.reveal = null;
  voteDraft.clear();
  scoresSent = false;
  shownNames = parseNames(msg.drinkNames, game.heats[game.heat].length);
  showVote();
}

// Host: store a judge's scores (keyed by name, so a reconnect keeps them). Returns true if accepted.
function acceptScores(senderId, name, heat, scores) {
  if (!isHost || !game.started || game.phase !== 'voting' || heat !== game.heat) return false;
  const parsed = parseScores(scores, judgeDrinks(senderId));
  if (!parsed) return false;
  game.votes[name] = parsed;
  updateVoteProgress();
  return true;
}

// Host: reveal now, whoever has submitted.
function revealScores() {
  if (!isHost || !game.started || game.phase !== 'voting') return;
  const { results, winners } = scoreHeat(game.heats[game.heat], game.votes);
  // Backs of everyone who made one, even players who have since left the room.
  const backs = Object.entries(game.backs[game.heat] || {}).slice(0, 100).map(([name, drink]) => ({ name, drink }));
  const heat = game.heats[game.heat];
  const store = game.drinkNames[game.heat] || {};
  const pick = (id) => { const e = game.lists[id]; return e && e.spin ? e.items[e.spin.index] : ''; };
  game.phase = 'revealed';
  // The host keeps the full record (names, wheel results, backs) for the awards and the menu.
  game.results[game.heat] = {
    results, winners, backs,
    names: heat.map((p, i) => (typeof store[i] === 'string' && store[i] ? store[i] : null)),
    spirit: pick(SPIRIT_LIST.id),
    theme: pick(THEME_LIST.id),
  };
  const more = ['next', 'final'].includes(nextAction());
  game.reveal = { results, winners, backs, more };
  sendToGuests({ type: 'reveal', heat: game.heat, results, winners, backs, more });
  startReveal(true);
  renderVote();
}

// Player: the host revealed the scores.
function onRevealMessage(msg) {
  if (!game.started || game.phase === 'revealed' || msg.heat !== game.heat) return;
  const reveal = parseReveal(msg);
  if (!reveal) return;
  game.phase = 'revealed';
  game.reveal = reveal;
  startReveal(true);
  showVote();
}

function showVote() {
  renderRole();
  myDrinks = judgeDrinks(myPeerId);
  buildVoteCards();
  renderVote();
  showScreen('screen-vote');
}

function voteComplete() {
  return myDrinks.length > 0 && myDrinks.every((d) => {
    const s = voteDraft.get(d);
    return s && SCORE_CATS.every((c) => isValidScore(s[c.key]));
  });
}

// One card per drink this phone scores; rows of 1-5 buttons. Rebuilt when the screen opens.
function buildVoteCards() {
  const root = $('vote-cards');
  root.textContent = '';
  const heat = game.heats[game.heat];
  for (const d of myDrinks) {
    const card = document.createElement('div');
    card.className = 'vote-card';
    const title = document.createElement('h3');
    title.dataset.drink = String(d);
    title.textContent = drinkTitle(d);
    card.appendChild(title);
    for (const cat of SCORE_CATS) {
      const label = document.createElement('p');
      label.className = 'score-label';
      label.textContent = cat.label;
      const row = document.createElement('div');
      row.className = 'score-row';
      const current = (voteDraft.get(d) || {})[cat.key];
      for (let n = 1; n <= 5; n++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'score-btn' + (current === n ? ' selected' : '');
        b.textContent = String(n);
        b.addEventListener('click', () => {
          const s = voteDraft.get(d) || {};
          s[cat.key] = n;
          voteDraft.set(d, s);
          row.querySelectorAll('.score-btn').forEach((x) => x.classList.toggle('selected', x === b));
          renderVote();
        });
        row.appendChild(b);
      }
      card.append(label, row);
    }
    card.appendChild(buildNoteChips(d));
    root.appendChild(card);
  }
}

// Optional tasting notes (up to 2) for drink d: toggle chips, updated in place.
function buildNoteChips(d) {
  const wrap = document.createElement('details');
  wrap.className = 'notes-box';
  const label = document.createElement('summary');
  const chips = document.createElement('div');
  chips.className = 'note-chips picker';
  const chosen = () => (voteDraft.get(d) || {}).notes || [];
  const paint = () => chips.querySelectorAll('.note-chip').forEach((b, i) => {
    const on = chosen().includes(i);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const paintLabel = () => {
    const n = chosen().length;
    label.textContent = n > 0 ? `Tasting notes \u00b7 ${n} of 2` : 'Add tasting notes (up to 2)';
  };
  TASTING_NOTES.forEach((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'note-chip';
    b.textContent = text;
    b.addEventListener('click', () => {
      const s = voteDraft.get(d) || {};
      const notes = (s.notes || []).slice();
      const at = notes.indexOf(i);
      if (at >= 0) notes.splice(at, 1);
      else if (notes.length < 2) notes.push(i);
      else return;
      s.notes = notes;
      voteDraft.set(d, s);
      paint();
      paintLabel();
    });
    chips.appendChild(b);
  });
  wrap.append(label, chips);
  paint();
  paintLabel();
  return wrap;
}

function submitVote() {
  if (game.phase !== 'voting' || !voteComplete()) return;
  const scores = myDrinks.map((d) => {
    const s = voteDraft.get(d);
    return { drink: d, taste: s.taste, theme: s.theme, presentation: s.presentation, notes: (s.notes || []).slice() };
  });
  if (isHost) {
    if (!acceptScores(myPeerId, myName, game.heat, scores)) return;
  } else {
    if (!hostConn || !hostConn.open) return setStatus('vote-status', 'Not connected to the host.', true);
    hostConn.send({ type: 'scores', heat: game.heat, scores });
    awaitingAck = true;
    setStatus('vote-status', 'Sending…');
    renderVote();
    return;
  }
  scoresSent = true;
  fx.score();
  setStatus('vote-status', '');
  renderVote();
}

// Player: the host answered our scores.
function onScoresAck(msg) {
  if (!awaitingAck || game.phase !== 'voting' || msg.heat !== game.heat || typeof msg.ok !== 'boolean') return;
  awaitingAck = false;
  if (msg.ok) {
    scoresSent = true;
    fx.score();
    setStatus('vote-status', '');
  } else {
    setStatus('vote-status', "The host didn't accept those scores.", true);
  }
  renderVote();
}

// Host: "N of M judges in" over the connected judges (host included if eligible).
function updateVoteProgress() {
  if (!isHost || !game.started || game.phase !== 'voting') return;
  const phones = [{ id: myPeerId, name: myName }, ...[...guests].filter(([, g]) => g.conn.open).map(([id, g]) => ({ id, name: g.name }))];
  const judges = phones.filter((p) => judgeDrinks(p.id).length > 0);
  const done = judges.filter((p) => game.votes[p.name]).length;
  $('vote-progress').textContent = `${done} of ${judges.length} judges in`;
}

function listNames(names) {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
}

// ---------- results and the staged reveal ----------

const REVEAL_DRUMROLL_MS = 1500;
const REVEAL_COUNT_MS = 1200;
const REVEAL_SLOT_MS = 1900; // one drink: count up, then a short pause
let revealTimer = null; // setInterval handle while the staged reveal runs
let revealRunning = false;
let revealStart = 0;
let revealOrder = []; // drink indices, lowest first
let revealDone = []; // per drink: details already shown

function reducedMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// Stop any staged reveal (phase change, new heat, new game, champion, a newer reveal).
function cancelReveal() {
  clearInterval(revealTimer);
  revealTimer = null;
  revealRunning = false;
  revealDone = [];
}

// Plain text for the winner headline.
function winnerHeadline(results, winners) {
  const names = winners.map((w) => results[w].name);
  return names.length === 0 ? 'No winner: no scores were submitted'
    : names.length === 1 ? `${game.final ? 'Final' : 'Heat'} winner: ${names[0]}` : `Tie: ${listNames(names)}`;
}

// Pure. Who called it right and who owes a sip. Tie: backing any winner is right. No winner or no backs: null.
function backersOutcome(backs, winners) {
  if (!Array.isArray(backs) || backs.length === 0 || winners.length === 0) return null;
  return {
    right: backs.filter((b) => winners.includes(b.drink)).map((b) => b.name),
    wrong: backs.filter((b) => !winners.includes(b.drink)).map((b) => b.name),
  };
}

// The text lines and chips of one finished result card.
function fillResultDetails(card, r) {
  card.querySelectorAll('.result-detail, .note-chips').forEach((el) => el.remove());
  if (r.judges <= 0) return;
  const detail = document.createElement('p');
  detail.className = 'result-detail';
  detail.textContent = `Taste ${r.taste.toFixed(1)} \u00b7 Fits the brief ${r.theme.toFixed(1)} \u00b7 Presentation ${r.presentation.toFixed(1)}`;
  card.appendChild(detail);
  const judges = document.createElement('p');
  judges.className = 'result-detail';
  judges.textContent = `${r.judges} judge${r.judges === 1 ? '' : 's'}`;
  card.appendChild(judges);
  if (r.notes && r.notes.length > 0) {
    const chips = document.createElement('div');
    chips.className = 'note-chips';
    for (const e of r.notes) {
      const chip = document.createElement('span');
      chip.className = 'note-chip';
      chip.textContent = e.n > 1 ? `${TASTING_NOTES[e.i]} \u00d7${e.n}` : TASTING_NOTES[e.i];
      chips.appendChild(chip);
    }
    card.appendChild(chips);
  }
}

// Everything shown at the end of a reveal (and straight away for late joiners): headline, outline, backers, water break.
function renderResults() {
  const root = $('vote-results');
  root.textContent = '';
  const { results, winners, backs, more } = game.reveal;
  const head = document.createElement('p');
  head.className = 'winner-line';
  head.textContent = winnerHeadline(results, winners);
  root.appendChild(head);
  for (const r of results) { // heat order
    const card = document.createElement('div');
    card.className = 'result-card' + (winners.includes(r.drink) ? ' winner' : '');
    card.dataset.drink = String(r.drink);
    const name = document.createElement('h3');
    name.textContent = drinkTitle(r.drink);
    const pct = document.createElement('p');
    pct.className = 'result-pct';
    pct.textContent = r.judges > 0 ? `${r.pct}%` : 'No scores';
    card.append(name, pct);
    fillResultDetails(card, r);
    root.appendChild(card);
  }
  const outcome = backersOutcome(backs, winners);
  if (outcome) {
    if (outcome.right.length > 0) {
      const p = document.createElement('p');
      p.className = 'backers';
      p.textContent = `Good nose: ${outcome.right.join(', ')}`;
      root.appendChild(p);
    }
    if (outcome.wrong.length > 0) {
      const p = document.createElement('p');
      p.className = 'backers';
      p.textContent = `Owes a sip: ${outcome.wrong.join(', ')}`;
      root.appendChild(p);
    }
  }
  if (more) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = 'House rule: everyone has a glass of water before the next round.';
    root.appendChild(p);
  }
}

// Begin showing the reveal on this phone. live = the host just revealed. Not live (late join) or
// reduced motion: the final state straight away. Never shows the winner before the end.
function startReveal(live) {
  cancelReveal();
  if (!game.reveal || !live || reducedMotion()) return;
  const { results, winners } = game.reveal;
  const root = $('vote-results');
  root.textContent = '';
  const head = document.createElement('p');
  head.className = 'winner-line';
  head.textContent = 'The scores are in\u2026';
  root.appendChild(head);
  for (const r of results) { // heat order, so the order gives nothing away
    const card = document.createElement('div');
    card.className = 'result-card pending';
    card.dataset.drink = String(r.drink);
    const name = document.createElement('h3');
    name.textContent = drinkTitle(r.drink);
    const pct = document.createElement('p');
    pct.className = 'result-pct';
    pct.textContent = '?';
    card.append(name, pct);
    root.appendChild(card);
  }
  // Lowest first; unscored first of all; on equal % the winner (tiebreak) comes last.
  revealOrder = results.map((r) => r.drink).sort((a, b) => {
    const ra = results[a];
    const rb = results[b];
    const pa = ra.judges > 0 ? ra.pct : -1;
    const pb = rb.judges > 0 ? rb.pct : -1;
    if (pa !== pb) return pa - pb;
    const wa = winners.includes(a) ? 1 : 0;
    const wb = winners.includes(b) ? 1 : 0;
    if (wa !== wb) return wa - wb;
    return (ra.taste || 0) - (rb.taste || 0) || a - b;
  });
  revealDone = results.map(() => false);
  revealRunning = true;
  revealStart = Date.now();
  fx.drumroll(REVEAL_DRUMROLL_MS);
  revealTimer = setInterval(stepReveal, 50);
  $('btn-next').classList.add('hidden');
  $('vote-next-wait').classList.add('hidden');
}

function stepReveal() {
  if (!revealRunning || !game.reveal || game.phase !== 'revealed') return cancelReveal();
  const { results } = game.reveal;
  const elapsed = Date.now() - revealStart;
  revealOrder.forEach((drink, k) => {
    const t = elapsed - REVEAL_DRUMROLL_MS - k * REVEAL_SLOT_MS;
    if (t < 0) return;
    const r = results[drink];
    const card = $('vote-results').querySelector(`.result-card[data-drink="${drink}"]`);
    if (!card) return;
    const pct = card.querySelector('.result-pct');
    const p = Math.min(1, t / REVEAL_COUNT_MS);
    if (r.judges <= 0) {
      pct.textContent = 'No scores';
    } else {
      pct.textContent = `${Math.round(r.pct * p)}%`;
    }
    card.classList.remove('pending');
    if (p >= 1 && !revealDone[drink]) {
      revealDone[drink] = true;
      fillResultDetails(card, r);
      fx.score();
    }
  });
  if (elapsed >= REVEAL_DRUMROLL_MS + results.length * REVEAL_SLOT_MS) finishReveal(true);
}

// The end of the reveal (or a tap to skip): the final state, with confetti and fanfare when there is a winner.
function finishReveal(celebrate) {
  if (!revealRunning) return;
  cancelReveal();
  renderResults();
  renderVote();
  if (celebrate && game.reveal && game.reveal.winners.length > 0) {
    fx.fanfare();
    fx.confetti();
  }
}

// Show or hide each part of the vote screen for the current phase and role.
function renderVote() {
  const voting = game.phase === 'voting';
  const revealed = game.phase === 'revealed' && !!game.reveal;
  const judge = myDrinks.length > 0;
  $('vote-judge').classList.toggle('hidden', !(voting && judge));
  $('vote-wait').classList.toggle('hidden', !(voting && !judge));
  $('name-box-vote').classList.toggle('hidden', !(voting && isMixing()));
  if (voting && isMixing()) syncNameInputs();
  $('vote-progress').classList.toggle('hidden', !(voting && isHost));
  $('btn-reveal').classList.toggle('hidden', !(voting && isHost));
  $('vote-results').classList.toggle('hidden', !revealed);
  $('vote-title').textContent = revealed ? 'Results' : 'Judging';
  // Next / Waiting only once the staged reveal has finished.
  const ended = revealed && !revealRunning;
  const action = ended && isHost ? nextAction() : null;
  $('btn-next').classList.toggle('hidden', !action);
  if (action) $('btn-next').textContent = NEXT_LABELS[action];
  $('vote-next-wait').classList.toggle('hidden', !(ended && !isHost));
  $('vote-status').classList.toggle('hidden', !voting);
  $('vote-sent').classList.toggle('hidden', !(voting && scoresSent));
  $('btn-submit').textContent = scoresSent ? 'Update scores' : 'Submit scores';
  $('btn-submit').disabled = !voteComplete() || awaitingAck;
  if (revealed && !revealRunning) renderResults();
  updateVoteProgress();
}

// ---------- mixing extras: idea card, drink name, backing ----------

let myDrinkName = ''; // this phone's own drink name (what the input shows)
let myBack = null; // drink index this phone is backing (judges only)
let shownNames = null; // [string|null] per drink of the current heat, once voting has opened
let nameTimer = null;

function isMixing() {
  const heat = game.heats[game.heat];
  return !!heat && !!myPeerId && heat.some((p) => p.id === myPeerId);
}

function cleanDrinkName(raw) {
  return String(raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DRINK_NAME_MAX);
}

// Pure-ish: validate a names array for a heat of `len` drinks; clean copy or null.
function parseNames(arr, len) {
  if (!Array.isArray(arr) || arr.length !== len) return null;
  const out = [];
  for (const n of arr) {
    if (n === null) out.push(null);
    else if (typeof n === 'string' && n.length <= DRINK_NAME_MAX) out.push(cleanDrinkName(n) || null);
    else return null;
  }
  return out;
}

// Title of a drink on a vote or result card.
function drinkTitle(drink) {
  const heat = game.heats[game.heat];
  const owner = heat && heat[drink] ? heat[drink].name : '';
  const name = shownNames && shownNames[drink];
  return name ? `\u201c${name}\u201d by ${owner}` : `${owner}'s drink`;
}

function updateVoteTitles() {
  document.querySelectorAll('#vote-cards h3, #vote-results .result-card h3').forEach((h) => {
    const card = h.closest('.result-card');
    h.textContent = drinkTitle(Number(card ? card.dataset.drink : h.dataset.drink));
  });
}

// Host: one name (or null) per drink of the current heat.
function hostNamesArray() {
  const store = game.drinkNames[game.heat] || {};
  return (game.heats[game.heat] || []).map((p, i) => (typeof store[i] === 'string' && store[i] ? store[i] : null));
}

// Host: a mixer named their drink (their own phone or a guest's). Kept secret until voting opens.
function acceptDrinkName(senderId, heat, name) {
  if (!isHost || !game.started || heat !== game.heat || typeof name !== 'string') return false;
  if (game.phase !== 'wheels' && game.phase !== 'voting') return false;
  const drink = (game.heats[game.heat] || []).findIndex((p) => p.id === senderId);
  if (drink < 0) return false;
  const clean = cleanDrinkName(name);
  if (!game.drinkNames[heat]) game.drinkNames[heat] = {};
  if (clean) game.drinkNames[heat][drink] = clean;
  else delete game.drinkNames[heat][drink];
  if (game.phase === 'voting') {
    shownNames = hostNamesArray();
    sendToGuests({ type: 'drinkNames', heat, names: shownNames });
    updateVoteTitles();
  }
  return true;
}

// Player: a drink name changed during voting. Cards are updated in place; our own input is never touched.
function onDrinkNamesMessage(msg) {
  if (!game.started || game.phase !== 'voting' || msg.heat !== game.heat) return;
  const names = parseNames(msg.names, (game.heats[game.heat] || []).length);
  if (!names) return;
  shownNames = names;
  updateVoteTitles();
}

// Show myDrinkName in both inputs unless its owner is typing in one.
function syncNameInputs() {
  document.querySelectorAll('.drink-name-input').forEach((input) => {
    if (document.activeElement !== input && input.value !== myDrinkName) input.value = myDrinkName;
  });
}

function sendMyDrinkName() {
  clearTimeout(nameTimer);
  nameTimer = null;
  if (!game.started || !isMixing() || (game.phase !== 'wheels' && game.phase !== 'voting')) return;
  const name = cleanDrinkName(myDrinkName);
  if (isHost) acceptDrinkName(myPeerId, game.heat, name);
  else if (hostConn && hostConn.open) hostConn.send({ type: 'drinkName', heat: game.heat, name });
}

function onDrinkNameInput(e) {
  myDrinkName = e.target.value.slice(0, DRINK_NAME_MAX);
  syncNameInputs();
  clearTimeout(nameTimer);
  nameTimer = setTimeout(sendMyDrinkName, 400);
}

function onDiceClick() {
  myDrinkName = randomDrinkName(randomInt);
  document.querySelectorAll('.drink-name-input').forEach((input) => { input.value = myDrinkName; });
  sendMyDrinkName();
}

// Host: a judge (not in this heat) backs a drink. Only while the wheels have landed and before judging.
function acceptBack(senderId, name, heat, drink) {
  if (!isHost || !game.started || game.phase !== 'wheels' || heat !== game.heat || !landed || spinning) return false;
  const h = game.heats[game.heat];
  if (!h || h.some((p) => p.id === senderId) || !Number.isInteger(drink) || drink < 0 || drink >= h.length) return false;
  if (!game.backs[heat]) game.backs[heat] = Object.create(null);
  game.backs[heat][name] = drink;
  return true;
}

function onBackClick(drink) {
  if (isMixing() || game.phase !== 'wheels' || !landed || spinning) return;
  if (isHost) {
    if (!acceptBack(myPeerId, myName, game.heat, drink)) return;
  } else {
    if (!hostConn || !hostConn.open) return;
    hostConn.send({ type: 'back', heat: game.heat, drink });
  }
  myBack = drink;
  renderBackButtons();
}

function renderBackButtons() {
  const root = $('back-buttons');
  root.textContent = '';
  (game.heats[game.heat] || []).forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = myBack === i ? 'selected' : '';
    b.setAttribute('aria-pressed', myBack === i ? 'true' : 'false');
    b.textContent = p.name;
    b.addEventListener('click', () => onBackClick(i));
    root.appendChild(b);
  });
}

// Private idea card for this heat's spirit and theme (mixers only, no network).
function renderCard() {
  const spin = (id) => { const e = game.lists[id]; return e && e.spin ? e.items[e.spin.index] : null; };
  const spirit = spin(SPIRIT_LIST.id);
  const theme = spin(THEME_LIST.id);
  if (spirit === null || theme === null) return;
  const card = bartenderCard(spirit, theme);
  const body = $('card-body');
  body.textContent = '';
  const add = (cls, text) => {
    const p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    body.appendChild(p);
  };
  add('card-name', card.name);
  add('', card.pour);
  add('', card.method);
  add('card-showoff', `Show-off move: ${card.showoff}`);
}

// Game screen: what mixers and judges see once the wheels have landed.
function renderMixExtras() {
  const heat = game.heats[game.heat];
  const ready = game.started && !!heat && !!myPeerId && landed && !spinning && game.phase === 'wheels';
  const mixing = ready && isMixing();
  const judging = ready && !isMixing();
  $('card-box').classList.toggle('hidden', !mixing);
  $('name-box-game').classList.toggle('hidden', !mixing);
  $('back-box').classList.toggle('hidden', !judging);
  if (mixing) {
    renderCard();
    syncNameInputs();
  }
  if (judging) renderBackButtons();
}

// ---------- next heat, final, champion ----------

const NEXT_LABELS = { next: 'Next heat', final: 'Start the final', crown: 'Crown the champion' };

// Host: what the button under the results does: 'next' (another regular heat), 'final',
// 'crown' (champion screen) or null (not revealed yet).
function nextAction() {
  if (!isHost || !game.started || game.phase !== 'revealed') return null;
  if (game.final) return 'crown';
  const count = regularHeatCount();
  if (game.heat < count - 1) return 'next';
  const winners = collectHeatWinners(game.heats, game.results, count);
  return count >= 2 && winners.length >= 2 ? 'final' : 'crown';
}

function onNextClick() {
  const action = nextAction();
  if (action === 'next') enterHeat(game.heat + 1, false);
  else if (action === 'final') startFinal();
  else if (action === 'crown') crownChampion();
}

// Host: move every phone to heat `heat` with a fresh pair of wheels.
function enterHeat(heat, final) {
  game.heat = heat;
  game.final = final;
  resetHeatState();
  sendToGuests({ type: 'round', heats: game.heats, heat: game.heat, final: game.final });
  setStatus('vote-status', '');
  showGame();
}

// Host: the two best heat winners play one more heat.
function startFinal() {
  const finalists = pickFinalists(collectHeatWinners(game.heats, game.results, regularHeatCount()));
  if (finalists.length !== 2) return;
  game.heats.push(finalists.map((f) => ({ id: f.id, name: f.name })));
  enterHeat(game.heats.length - 1, true);
}

// Pure. List text without a trailing parenthetical ("Agave (tequila or mezcal)" -> "Agave"), max 60 chars.
function menuLabel(text) {
  const raw = String(text == null ? '' : text).trim();
  const short = raw.replace(/\s*\([^)]*\)?\s*$/, '').trim();
  return (short || raw).slice(0, 60);
}

// Pure. results = game.results ({ [heat]: { results, winners, backs, names, spirit, theme } }).
// Every scored drink in heat order. The final reuses players, so they get one entry per heat they mixed in.
function buildMenu(heats, results) {
  const menu = [];
  for (let h = 0; h < heats.length; h++) {
    const entry = results[h];
    if (!entry) continue;
    for (const r of entry.results) {
      if (!(r.judges > 0) || r.pct === null) continue;
      const dn = entry.names && typeof entry.names[r.drink] === 'string' && entry.names[r.drink] ? entry.names[r.drink] : null;
      menu.push({ drinkName: dn, by: r.name, spirit: menuLabel(entry.spirit), theme: menuLabel(entry.theme), pct: r.pct });
    }
  }
  return menu;
}

// Pure. Awards from the stored results, using unrounded averages. Ties share an award; an award shared by
// more than 3 people is skipped. Returns [{ title, names, detail }].
function buildAwards(heats, results) {
  const eps = 1e-9;
  const scored = [];
  const correct = new Map(); // backer name -> right calls
  for (let h = 0; h < heats.length; h++) {
    const entry = results[h];
    if (!entry) continue;
    for (const r of entry.results) if (r.judges > 0) scored.push(r);
    if (entry.winners.length > 0) {
      for (const b of entry.backs || []) if (entry.winners.includes(b.drink)) correct.set(b.name, (correct.get(b.name) || 0) + 1);
    }
  }
  const awards = [];
  const top = (items, value) => {
    if (items.length === 0) return null;
    const best = Math.max(...items.map(value));
    const names = [];
    for (const it of items) if (Math.abs(value(it) - best) < eps && !names.includes(it.name)) names.push(it.name);
    return { best, names };
  };
  const add = (title, found, detail) => {
    if (!found || found.names.length === 0 || found.names.length > 3) return;
    awards.push({ title, names: found.names, detail });
  };
  const t = top(scored, (r) => r.taste);
  add('Golden Tongue', t, t ? `${t.best.toFixed(1)} Taste average` : '');
  const p = top(scored, (r) => r.presentation);
  add('Best Dressed', p, p ? `${p.best.toFixed(1)} Presentation average` : '');
  const th = top(scored, (r) => r.theme);
  add('On the Nose', th, th ? `${th.best.toFixed(1)} Fits the brief average` : '');
  const nose = top([...correct].map(([name, n]) => ({ name, n })), (e) => e.n);
  if (nose && nose.best >= 1) add('Sharpest Nose', nose, `${nose.best} right call${nose.best === 1 ? '' : 's'}`);
  return awards;
}

function menuTitle(m) {
  return m.drinkName ? `\u201c${m.drinkName}\u201d` : `${m.by}'s drink`;
}

// Plain text for sharing or copying.
function menuText(menu) {
  const lines = menu.map((m) => `${menuTitle(m)}${m.drinkName ? ` by ${m.by}` : ''} \u00b7 ${m.spirit} + ${m.theme} \u00b7 ${m.pct}%`);
  return `Tonight's menu \u00b7 Wheel of Pour-tune\n${lines.join('\n')}`;
}

// Host: build the champion payload from the stored results and show it everywhere.
function crownChampion() {
  const all = collectHeatWinners(game.heats, game.results, game.heats.length);
  const decider = game.final ? all.filter((w) => w.heat === game.heat) : all;
  const heatWinners = [];
  for (let h = 0; h < game.heats.length; h++) {
    const entry = game.results[h];
    if (!entry || entry.winners.length === 0) continue;
    heatWinners.push({
      label: game.final && h === game.heats.length - 1 ? 'Final' : `Heat ${h + 1}`,
      names: entry.winners.map((w) => entry.results[w].name),
      pct: Math.round(entry.results[entry.winners[0]].rawPct),
    });
  }
  let drinkName = null;
  if (decider.length === 1) {
    const d = decider[0];
    const entry = game.results[d.heat];
    const w = entry.winners.find((x) => game.heats[d.heat][x].id === d.id);
    if (w !== undefined && entry.names && entry.names[w]) drinkName = entry.names[w];
  }
  game.champion = {
    names: decider.map((d) => d.name),
    pct: decider.length > 0 ? Math.round(decider[0].pct) : null,
    heatWinners,
    drinkName,
    awards: buildAwards(game.heats, game.results),
    menu: buildMenu(game.heats, game.results),
  };
  game.phase = 'done';
  sendToGuests({ type: 'champion', ...game.champion });
  showChampion(true);
}

function isShortName(s) {
  return typeof s === 'string' && s.length <= 20;
}

function isShortNames(a) {
  return Array.isArray(a) && a.length <= 3 && a.every(isShortName);
}

function isPctOrNull(v) {
  return v === null || (Number.isInteger(v) && v >= 0 && v <= 100);
}

// Player: validate a champion payload ({ names, pct, heatWinners, drinkName?, awards?, menu? }); clean copy or null.
function parseChampion(msg) {
  if (!msg || typeof msg !== 'object' || !isShortNames(msg.names) || !isPctOrNull(msg.pct)) return null;
  if (!Array.isArray(msg.heatWinners) || msg.heatWinners.length > 51) return null;
  const heatWinners = [];
  for (const h of msg.heatWinners) {
    if (!h || typeof h !== 'object' || !isShortName(h.label) || !isShortNames(h.names) || h.names.length === 0 || !isPctOrNull(h.pct)) return null;
    heatWinners.push({ label: h.label, names: h.names.slice(), pct: h.pct });
  }
  let drinkName = null;
  if (msg.drinkName !== undefined && msg.drinkName !== null) {
    if (typeof msg.drinkName !== 'string' || msg.drinkName.length > DRINK_NAME_MAX) return null;
    drinkName = msg.drinkName || null;
  }
  const awards = [];
  if (msg.awards !== undefined && msg.awards !== null) {
    if (!Array.isArray(msg.awards) || msg.awards.length > 4) return null;
    for (const a of msg.awards) {
      if (!a || typeof a !== 'object' || typeof a.title !== 'string' || !a.title || a.title.length > 30) return null;
      if (!isShortNames(a.names) || a.names.length === 0 || typeof a.detail !== 'string' || a.detail.length > 60) return null;
      awards.push({ title: a.title, names: a.names.slice(), detail: a.detail });
    }
  }
  const menu = [];
  if (msg.menu !== undefined && msg.menu !== null) {
    if (!Array.isArray(msg.menu) || msg.menu.length > 100) return null;
    for (const m of msg.menu) {
      if (!m || typeof m !== 'object' || !isShortName(m.by)) return null;
      if (!(m.drinkName === null || (typeof m.drinkName === 'string' && m.drinkName.length <= DRINK_NAME_MAX))) return null;
      if (typeof m.spirit !== 'string' || m.spirit.length > 60 || typeof m.theme !== 'string' || m.theme.length > 60) return null;
      if (!Number.isInteger(m.pct) || m.pct < 0 || m.pct > 100) return null;
      menu.push({ drinkName: m.drinkName || null, by: m.by, spirit: m.spirit, theme: m.theme, pct: m.pct });
    }
  }
  return { names: msg.names.slice(), pct: msg.pct, heatWinners, drinkName, awards, menu };
}

let menuCopyTimer = null;

// Share the menu: the share sheet, else the clipboard ("Copied!"), else a selectable text box.
function shareMenu() {
  const c = game.champion;
  if (!c || c.menu.length === 0) return;
  const text = menuText(c.menu);
  const showText = () => {
    const box = $('menu-fallback');
    box.value = text;
    box.classList.remove('hidden');
    box.focus();
    box.select();
  };
  const copy = () => {
    const btn = $('btn-share-menu');
    if (!navigator.clipboard || !navigator.clipboard.writeText) return showText();
    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = 'Copied!';
      clearTimeout(menuCopyTimer);
      menuCopyTimer = setTimeout(() => { btn.textContent = 'Share the menu'; }, 1500);
    }, showText);
  };
  if (typeof navigator.share === 'function') {
    navigator.share({ title: "Tonight's menu", text }).catch((err) => {
      if (err && err.name === 'AbortError') return;
      copy();
    });
  } else {
    copy();
  }
}

// live: the host just crowned the champion (confetti + fanfare); false for late joiners and rejoiners.
function showChampion(live) {
  cancelReveal();
  const c = game.champion;
  $('champion-names').textContent = c.names.length === 0 ? 'No champion: nobody was scored.'
    : c.names.length === 1 ? c.names[0] : `Co-champions: ${listNames(c.names)}`;
  const dn = $('champion-drink');
  dn.textContent = c.names.length === 1 && c.drinkName ? `\u201c${c.drinkName}\u201d` : '';
  dn.classList.toggle('hidden', !dn.textContent);
  const pct = $('champion-pct');
  pct.textContent = c.pct === null ? '' : `${c.pct}%`;
  pct.classList.toggle('hidden', c.pct === null);
  const list = $('champion-list');
  list.textContent = '';
  for (const h of c.heatWinners) {
    const li = document.createElement('li');
    li.textContent = `${h.label}: ${listNames(h.names)} ${h.pct === null ? '' : h.pct + '%'}`.trim();
    list.appendChild(li);
  }
  const awards = $('champion-awards');
  awards.textContent = '';
  for (const a of c.awards) {
    const li = document.createElement('li');
    li.className = 'award-row';
    const title = document.createElement('span');
    title.className = 'award-title';
    title.textContent = a.title;
    const who = document.createElement('span');
    who.className = 'award-who';
    who.textContent = listNames(a.names);
    const detail = document.createElement('span');
    detail.className = 'award-detail';
    detail.textContent = a.detail;
    li.append(title, who, detail);
    awards.appendChild(li);
  }
  $('champion-awards-box').classList.toggle('hidden', c.awards.length === 0);
  const menu = $('champion-menu');
  menu.textContent = '';
  for (const m of c.menu) {
    const li = document.createElement('li');
    li.className = 'menu-row';
    const name = document.createElement('span');
    name.className = 'menu-name';
    name.textContent = menuTitle(m);
    const pct = document.createElement('span');
    pct.className = 'menu-pct';
    pct.textContent = `${m.pct}%`;
    const sub = document.createElement('span');
    sub.className = 'menu-sub';
    sub.textContent = `${m.drinkName ? 'by ' + m.by : 'mixed by ' + m.by} \u00b7 ${m.spirit} + ${m.theme}`;
    li.append(name, pct, sub);
    menu.appendChild(li);
  }
  $('champion-menu-box').classList.toggle('hidden', c.menu.length === 0);
  $('menu-fallback').classList.add('hidden');
  $('btn-share-menu').textContent = 'Share the menu';
  $('btn-newgame').classList.toggle('hidden', !isHost);
  showScreen('screen-champion');
  if (live && c.names.length > 0) {
    fx.fanfare();
    fx.confetti();
  }
}

// Everyone: forget the finished game so the lobby (and Start) work again.
function resetGame() {
  cancelSequence();
  stopTimer();
  spinning = false;
  landed = false;
  game.started = false;
  game.lists = {};
  game.spinCount = 0;
  game.heats = [];
  game.heat = 0;
  game.final = false;
  game.playerCount = null;
  game.timer = null;
  game.timerCount = 0;
  resetVoting();
  setStatus('vote-status', '');
  clearJudgeArm();
  renderJudgeControl();
  fx.keepAwake(false);
  renderMixExtras();
  document.querySelectorAll('.name-notice').forEach((el) => { el.textContent = ''; el.classList.add('hidden'); });
}

// Host: send everyone back to the lobby with the current lists and round time.
function newGame() {
  if (!isHost || game.phase !== 'done') return;
  resetGame();
  sendToGuests({ type: 'lobby-return' });
  for (const cfg of LISTS) sendToGuests({ type: 'list', list: cfg.id, items: lobby.get(cfg.id).items });
  sendToGuests(settingsMessage());
  showScreen('screen-lobby');
  broadcastLobby();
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

// Parses and validates ?room=CODE from the URL. Returns the code, or null if absent or invalid.
function roomFromUrl() {
  const raw = new URLSearchParams(location.search).get('room');
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_CHARS.includes(ch)) return null;
  return code;
}

// Home screen for an invite (code set) or the normal home screen (code null).
function setInviteView(code) {
  inviteCode = code;
  $('home-create').classList.toggle('hidden', !!code);
  $('btn-join').classList.toggle('secondary', !code);
  $('btn-join').textContent = code ? `Join room ${code}` : 'Join room';
  $('btn-own-room').classList.toggle('hidden', code === null);
}

// ---------- wiring ----------

$('btn-copy').addEventListener('click', copyInvite);
$('btn-share').addEventListener('click', shareInvite);
$('btn-create').addEventListener('click', createRoom);
$('btn-join').addEventListener('click', joinRoom);
// Correcting a mistyped code stops the retries for the old one.
$('code-input').addEventListener('input', () => { if (pendingJoin) { cancelJoin(); setStatus('home-status', ''); } });
$('btn-own-room').addEventListener('click', () => {
  cancelJoin();
  setInviteView(null);
  setStatus('home-status', '');
});
$('name-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('btn-join').disabled && $('code-input').value.trim()) joinRoom();
});
$('btn-start').addEventListener('click', startGame);
$('btn-judge-only').addEventListener('click', onJudgeOnlyClick);
$('btn-judge-back').addEventListener('click', onJudgeBackClick);
$('btn-spin').addEventListener('click', spinWheel);
$('btn-timer').addEventListener('click', startTimer);
$('btn-calltime').addEventListener('click', onCallTimeClick);
$('vote-results').addEventListener('click', () => finishReveal(true));
$('btn-share-menu').addEventListener('click', shareMenu);
document.querySelectorAll('.drink-name-input').forEach((input) => {
  input.addEventListener('input', onDrinkNameInput);
  input.addEventListener('blur', sendMyDrinkName);
});
document.querySelectorAll('.name-box .dice-btn').forEach((b) => b.addEventListener('click', onDiceClick));
$('btn-judge').addEventListener('click', startJudging);
$('btn-submit').addEventListener('click', submitVote);
$('btn-reveal').addEventListener('click', revealScores);
$('btn-next').addEventListener('click', onNextClick);
$('btn-newgame').addEventListener('click', newGame);

setupNameField();

(function applyInviteFromUrl() {
  const code = roomFromUrl();
  if (!code) return;
  $('code-input').value = code;
  setInviteView(code);
  setStatus('home-status', `Joining room ${code}: keep this name or type your own.`);
})();
