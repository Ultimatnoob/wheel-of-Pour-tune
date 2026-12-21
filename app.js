// Wheel of Pour-tune: room lobby over PeerJS (WebRTC, no game server).
//
// Star topology: the host's phone is the hub. Each player holds one connection
// to the host, and the host relays lobby and game state to everyone.

const ID_PREFIX = 'wheel-of-pour-tune-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 (easy to misread)
const CODE_LENGTH = 6;

// A list wheel is described by a config. The theme wheel will add a second one.
const SPIRIT_LIST = {
  id: 'spirit',
  title: 'Spirits',
  noun: 'spirit',
  resultLabel: 'Your spirit',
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
const SPIN_DURATION_MS = 4000;

let peer = null;
let isHost = false;
let myName = '';
let roomCode = '';

// Host only: peerId -> { conn, name }
const guests = new Map();
// Player only: the connection to the host
let hostConn = null;

// Host only: list editor, and the game state kept for late joiners.
// game.spin = { index, offset, turns, spinId, endsAt } (endsAt is host clock, ms)
let listEditor = null;
let lobbyItems = SPIRIT_LIST.defaults.slice();
const game = { started: false, items: null, spin: null, spinCount: 0 };

// Everyone: the wheel and the spin currently shown.
let wheel = null;
let currentSpinId = null;
let spinning = false;
let gameItems = null; // the frozen list this phone's wheel shows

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
  sendToGuests({ type: 'lobby', players });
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
  const { index, offset, turns, spinId, durationMs } = spin;
  return Number.isInteger(index) && index >= 0 && index < count
    && Number.isFinite(offset) && offset >= 0 && offset <= 1
    && Number.isFinite(turns) && turns >= 0 && turns <= 20
    && Number.isFinite(durationMs) && durationMs >= 0 && durationMs <= 10000
    && Number.isFinite(spinId);
}

function showResult(name) {
  $('result-label').textContent = SPIRIT_LIST.resultLabel;
  $('result-name').textContent = name;
  $('result').classList.remove('empty');
}

function hideResult() {
  $('result').classList.add('empty');
}

function setSpinning(value) {
  spinning = value;
  $('btn-spin').disabled = value;
}

// Show the game screen with a fresh wheel for these items.
function showGame(items) {
  if (!wheel) wheel = createWheel($('wheel-container'));
  $('game-title').textContent = `${SPIRIT_LIST.title} wheel`;
  gameItems = items.slice();
  wheel.setItems(items);
  currentSpinId = null;
  setSpinning(false);
  hideResult();
  $('btn-spin').classList.toggle('hidden', !isHost);
  showScreen('screen-game');
}

// Animate (or jump to) a spin on this phone. durationMs 0 = already landed.
function runSpin(items, spin, durationMs) {
  currentSpinId = spin.spinId;
  const name = items[spin.index];
  if (durationMs <= 0) {
    wheel.showAt(spin.index, spin.offset);
    setSpinning(false);
    showResult(name);
    return;
  }
  hideResult();
  setSpinning(true);
  wheel.spinTo({ index: spin.index, offset: spin.offset, turns: spin.turns, durationMs }).then((finished) => {
    if (!finished || currentSpinId !== spin.spinId) return;
    setSpinning(false);
    showResult(name);
  });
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

function onListChange(items, validation) {
  lobbyItems = items;
  $('btn-start').disabled = !validation.ok;
  sendToGuests({ type: 'list', list: SPIRIT_LIST.id, items });
}

function sendToGuests(msg) {
  for (const { conn } of guests.values()) {
    if (conn.open) conn.send(msg);
  }
}

function spinWheel() {
  if (!isHost || !game.started || spinning) return;
  const n = game.items.length;
  const spin = {
    index: randomInt(n),
    offset: 0.2 + 0.6 * (randomInt(1000001) / 1000000),
    turns: 5 + randomInt(3),
    spinId: ++game.spinCount,
    endsAt: Date.now() + SPIN_DURATION_MS,
  };
  game.spin = spin;
  sendToGuests({
    type: 'spin',
    list: SPIRIT_LIST.id,
    index: spin.index,
    offset: spin.offset,
    turns: spin.turns,
    durationMs: SPIN_DURATION_MS,
    spinId: spin.spinId,
  });
  runSpin(game.items, spin, SPIN_DURATION_MS);
}

// What a late joiner needs to catch up with the game.
function stateMessage() {
  let spin = null;
  if (game.spin) {
    const { index, offset, turns, spinId, endsAt } = game.spin;
    // Send time remaining, not endsAt: phone clocks differ.
    spin = { index, offset, turns, spinId, durationMs: SPIN_DURATION_MS, remainingMs: Math.max(0, endsAt - Date.now()) };
  }
  return { type: 'state', list: SPIRIT_LIST.id, items: game.items, spin };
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
    $('btn-start').classList.remove('hidden');
    $('list-editor').classList.remove('hidden');
    if (!listEditor) {
      listEditor = createListEditor($('list-editor'), SPIRIT_LIST, { onChange: onListChange });
    }
    showScreen('screen-lobby');
    broadcastLobby();
  });

  peer.on('connection', (conn) => {
    // Players are added when they send their join message.
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join' && typeof msg.name === 'string') {
        guests.set(conn.peer, { conn, name: cleanName(msg.name) || 'Guest' });
        broadcastLobby();
        const items = game.started ? game.items : lobbyItems;
        conn.send({ type: 'list', list: SPIRIT_LIST.id, items });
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
      $('list-readonly-title').textContent = SPIRIT_LIST.title;
      $('list-readonly').classList.remove('hidden');
      showScreen('screen-lobby');
    });

    hostConn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'lobby' && Array.isArray(msg.players)) renderPlayers(msg.players);
      if (msg.list !== SPIRIT_LIST.id) return; // other lists (e.g. theme) are handled later
      if (msg.type === 'list' && isValidLobbyItems(msg.items)) {
        renderReadOnlyList($('list-readonly-items'), msg.items);
      } else if (msg.type === 'start' && isValidItems(msg.items)) {
        showGame(msg.items);
      } else if (msg.type === 'spin' && wheel && gameItems && isValidSpin(msg, gameItems.length)) {
        runSpin(gameItems, msg, msg.durationMs);
      } else if (msg.type === 'state' && isValidItems(msg.items)) {
        applyState(msg);
      }
    });

    hostConn.on('close', () => {
      setStatus('lobby-status', 'Disconnected from the host.', true);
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
  showGame(msg.items);
  const spin = msg.spin;
  if (!spin || !isValidSpin(spin, msg.items.length)) return;
  const remaining = Number.isFinite(spin.remainingMs) ? spin.remainingMs : 0;
  runSpin(gameItems, spin, remaining > 0 ? Math.max(remaining, 300) : 0);
}

function startGame() {
  if (!listEditor) return;
  const items = listEditor.getItems();
  if (!validateList(items, SPIRIT_LIST.noun).ok) return;
  // Freeze the list: later edits do not affect this game.
  game.started = true;
  game.items = items;
  game.spin = null;
  sendToGuests({ type: 'start', list: SPIRIT_LIST.id, items });
  showGame(items);
}

// ---------- wiring ----------

$('btn-create').addEventListener('click', createRoom);
$('btn-join').addEventListener('click', joinRoom);
$('btn-start').addEventListener('click', startGame);
$('btn-spin').addEventListener('click', spinWheel);
