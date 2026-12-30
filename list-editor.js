// Reusable list editor (host) and read-only list (players).
//
// A list is described by a config object:
//   { id, title, noun, storageKey, defaults: [...], intermediateBar: [...], fullBar: [...], characterBar: [...] }
// title and noun may change while the editor is open; call relabel() afterwards.
// Plain globals, no modules. Do not render user text with innerHTML.

const LIST_MIN = 2;
const LIST_MAX = 12;
const LIST_IDEAL_MIN = 4;
const LIST_IDEAL_MAX = 8;
const LIST_ITEM_MAXLEN = 60;
const LIST_ROWS_MAX = 20; // editor rows allowed (so the "12 max" error can be seen)

// Trim every entry, cap its length, and drop blanks.
function cleanList(items) {
  return items.map((s) => String(s).trim().slice(0, LIST_ITEM_MAXLEN).trimEnd()).filter((s) => s.length > 0);
}

// Pure: { ok, error, hint } for a list. Cleans the list first.
// error is set when the list cannot be used; hint is a gentle, non-blocking note.
function validateList(items, noun) {
  const n = cleanList(items).length;
  const plural = `${noun}s`;
  if (n < LIST_MIN) {
    return { ok: false, error: `Add at least ${LIST_MIN} ${plural} to start`, hint: '' };
  }
  if (n > LIST_MAX) {
    return { ok: false, error: `${LIST_MAX} ${plural} max: remove some to start`, hint: '' };
  }
  const hint = n < LIST_IDEAL_MIN || n > LIST_IDEAL_MAX
    ? `${LIST_IDEAL_MIN}\u2013${LIST_IDEAL_MAX} options works best`
    : '';
  return { ok: true, error: '', hint };
}

// Saved list under key: cleaned and capped, or null if missing, invalid, empty or storage blocked.
function readSavedList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(parsed) && parsed.every((s) => typeof s === 'string')) {
      const cleaned = cleanList(parsed).slice(0, LIST_ROWS_MAX);
      if (cleaned.length > 0) return cleaned;
    }
  } catch (e) {
    // missing, corrupt or storage blocked: caller falls back
  }
  return null;
}

function loadList(config) {
  return readSavedList(config.storageKey) || config.defaults.slice();
}

function saveList(config, items) {
  try {
    localStorage.setItem(config.storageKey, JSON.stringify(items));
  } catch (e) {
    // storage full or blocked: the list still works for this session
  }
}

function listEl(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

// Host editor. opts.showTitle (default true) renders the list title heading.
// opts.onChange(items, validation) fires on creation and on every change.
// opts.onEdit() fires only on user edits (typing, remove, add), not on creation or setItems.
// Returns { getItems(), setItems(items), relabel() } where getItems() is the cleaned list and relabel()
// redraws the text built from config.title/noun (no save, no callbacks) and returns the validation.
function createListEditor(container, config, opts = {}) {
  const onChange = opts.onChange || (() => {});
  const onEdit = opts.onEdit || (() => {});
  let rows = loadList(config);

  container.textContent = '';
  const rowsEl = listEl('div', 'editor-rows');
  const addBtn = listEl('button', 'secondary small', `Add ${config.noun}`);
  const countEl = listEl('p', 'editor-count');
  const msgEl = listEl('p', 'status editor-msg');
  const actions = listEl('div', 'editor-actions');
  actions.append(addBtn);
  const heading = opts.showTitle !== false ? listEl('h3', null, config.title) : null;
  if (heading) container.append(heading);
  container.append(rowsEl, actions, countEl, msgEl);

  const getItems = () => cleanList(rows);

  // Count and message under the rows; returns the validation.
  function paintStatus(items) {
    const v = validateList(items, config.noun);
    countEl.textContent = `${items.length} ${config.noun}${items.length === 1 ? '' : 's'}`;
    msgEl.textContent = v.ok ? v.hint : v.error;
    msgEl.classList.toggle('error', !v.ok);
    return v;
  }

  function refresh(save) {
    const items = getItems();
    const v = paintStatus(items);
    addBtn.disabled = rows.length >= LIST_ROWS_MAX;
    if (save) saveList(config, items);
    onChange(items, v);
  }

  function renderRows() {
    rowsEl.textContent = '';
    rows.forEach((value, i) => {
      const row = listEl('div', 'editor-row');
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = LIST_ITEM_MAXLEN;
      input.value = value;
      input.autocomplete = 'off';
      input.setAttribute('aria-label', `${config.noun} ${i + 1}`);
      input.addEventListener('input', () => {
        rows[i] = input.value;
        refresh(true);
        onEdit();
      });
      const remove = listEl('button', 'icon-btn', '\u00d7');
      remove.setAttribute('aria-label', `Remove ${config.noun} ${i + 1}`);
      remove.addEventListener('click', () => {
        rows.splice(i, 1);
        renderRows();
        refresh(true);
        onEdit();
      });
      row.append(input, remove);
      rowsEl.appendChild(row);
    });
  }

  addBtn.addEventListener('click', () => {
    if (rows.length >= LIST_ROWS_MAX) return;
    rows.push('');
    renderRows();
    const inputs = rowsEl.querySelectorAll('input');
    inputs[inputs.length - 1].focus();
    refresh(true);
    onEdit();
  });

  // Replace the whole list (used by presets). Saves and fires onChange, not onEdit.
  function setItems(items) {
    rows = cleanList(items).slice(0, LIST_ROWS_MAX);
    renderRows();
    refresh(true);
  }

  function relabel() {
    addBtn.textContent = `Add ${config.noun}`;
    if (heading) heading.textContent = config.title;
    rowsEl.querySelectorAll('.editor-row').forEach((row, i) => {
      row.querySelector('input').setAttribute('aria-label', `${config.noun} ${i + 1}`);
      row.querySelector('button').setAttribute('aria-label', `Remove ${config.noun} ${i + 1}`);
    });
    return paintStatus(getItems());
  }

  renderRows();
  refresh(false);
  return { getItems, setItems, relabel };
}

// Player view: a read-only list. Safe for arbitrary text (textContent only).
function renderReadOnlyList(container, items) {
  container.textContent = '';
  if (items.length === 0) {
    container.appendChild(listEl('p', 'hint', 'No entries yet'));
    return;
  }
  const ul = listEl('ul', 'readonly-list');
  for (const item of items) ul.appendChild(listEl('li', null, item));
  container.appendChild(ul);
}
