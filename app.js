// Cocktail Chopped: room lobby over PeerJS (WebRTC, no game server).
//
// Star topology: the host's phone is the hub. Each player holds one connection
// to the host, and the host relays lobby and game state to everyone.

const ID_PREFIX = 'cocktail-chopped-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 (easy to misread)
const CODE_LENGTH = 6;

let peer = null;
let isHost = false;
let myName = '';
let roomCode = '';

// Host only: peerId -> { conn, name }
const guests = new Map();
// Player only: the connection to the host
let hostConn = null;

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
  for (const { conn } of guests.values()) {
    if (conn.open) conn.send({ type: 'lobby', players });
  }
}

// ---------- host ----------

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
    showScreen('screen-lobby');
    broadcastLobby();
  });

  peer.on('connection', (conn) => {
    // Players are added when they send their join message.
    conn.on('data', (msg) => {
      if (msg.type === 'join' && typeof msg.name === 'string') {
        guests.set(conn.peer, { conn, name: cleanName(msg.name) || 'Guest' });
        broadcastLobby();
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
      showScreen('screen-lobby');
    });

    hostConn.on('data', (msg) => {
      if (msg.type === 'lobby') renderPlayers(msg.players);
      if (msg.type === 'start') showScreen('screen-game');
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

function startGame() {
  for (const { conn } of guests.values()) {
    if (conn.open) conn.send({ type: 'start' });
  }
  showScreen('screen-game');
}

// ---------- wiring ----------

$('btn-create').addEventListener('click', createRoom);
$('btn-join').addEventListener('click', joinRoom);
$('btn-start').addEventListener('click', startGame);
