import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

/* La configurazione (indirizzo e chiavi) sta in index.html: window.HB_CONFIG */
const CFG = window.HB_CONFIG || {};
const TTL_MS = 3 * 60 * 60 * 1000;      // 3 ore dalla lettura
const MAX_FILE = 25 * 1024 * 1024;       // 25 MB
const GIF_RE = /^https:\/\/media[0-9]*\.giphy\.com\//;

/* ---------- interfaccia ---------- */
const HALVES = (l, r) => `
  <path class="l${l ? ' on' : ''}" d="M48 6 A44 44 0 0 0 48 94 Z"/>
  <path class="r${r ? ' on' : ''}" d="M52 6 A44 44 0 0 1 52 94 Z"/>`;

document.body.insertAdjacentHTML('afterbegin', `
<section class="screen center" id="s-intro">
  <svg class="logo" width="112" height="112" viewBox="0 0 100 100">${HALVES(true, false)}</svg>
  <h1>halfbrain</h1>
  <form class="stack" id="pw-form" autocomplete="off">
    <div class="pw">
      <input class="field" id="pw" type="password" placeholder="Password" autocomplete="off"
             autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go">
      <button class="eye" type="button" id="b-eye" aria-label="Mostra password">mostra</button>
    </div>
    <button class="btn" id="b-enter" type="submit">Entra</button>
    <p class="hint">Decidetela insieme e scrivetela tutti e due. Maiuscole e spazi in più non contano.</p>
  </form>
  <p class="err" id="intro-err"></p>
</section>

<section class="screen center" id="s-wait">
  <svg class="logo pulse" width="96" height="96" viewBox="0 0 100 100">${HALVES(true, false)}</svg>
  <p class="tag">Ci sei. Manca l'altra metà: deve scrivere la stessa password.</p>
  <div class="stack"><button class="btn quiet" id="b-cancel">Annulla</button></div>
  <p class="err" id="wait-err"></p>
</section>

<section class="screen" id="s-chat">
  <header>
    <button class="toggle" id="b-toggle" aria-label="Disponibilità">
      <span class="knob"></span><span id="toggle-label">OFF</span>
    </button>
    <button id="b-menu" aria-label="Menu">
      <svg class="logo" id="logo-chat" width="38" height="38" viewBox="0 0 100 100">${HALVES(false, false)}</svg>
    </button>
    <div class="other">
      <b id="other-avail">non disponibile</b>
      <span><i class="dot" id="other-dot"></i><span id="other-online">offline</span></span>
    </div>
  </header>
  <div class="menu" id="menu" hidden>
    <button id="b-refresh">Aggiorna</button>
    <button class="danger" id="b-split">Dividi il cervello</button>
  </div>

  <main>
    <div id="empty">Niente da leggere.<br>Ogni messaggio sparisce tre ore dopo essere stato letto.</div>
    <div id="list"></div>
  </main>

  <div class="gifs" id="gifs" hidden>
    <div class="bar"><input class="field" id="gif-q" type="search" placeholder="Cerca una GIF" enterkeyhint="search" autocomplete="off"></div>
    <div class="grid" id="gif-grid"></div>
    <div class="credit">POWERED BY GIPHY</div>
  </div>

  <footer>
    <div class="chip" id="chip" hidden>
      <span id="chip-name"></span>
      <button id="b-unattach" aria-label="Rimuovi allegato">✕</button>
    </div>
    <div class="row">
      <button class="icon" id="b-attach" aria-label="Allega file">＋</button>
      <button class="icon gif" id="b-gif" aria-label="GIF" hidden>GIF</button>
      <input type="file" id="file" hidden>
      <textarea id="input" rows="1" placeholder="Scrivi…" enterkeyhint="enter"></textarea>
      <button class="icon send" id="b-send" aria-label="Invia">↑</button>
    </div>
  </footer>
</section>`);

const $ = s => document.querySelector(s);
const configured = !!CFG.url && !!CFG.key && !/XXXX|INCOLLA/.test(CFG.url + CFG.key);
const sb = configured ? createClient(CFG.url, CFG.key) : null;

const state = {
  uid: null, brain: null, channel: null,
  messages: new Map(), nodes: new Map(), urls: new Map(),
  myOn: false, otherOn: false, otherOnline: false,
  pendingFile: null, sending: false,
};

/* ---------- iPhone: proporzioni fisse anche con la tastiera aperta ---------- */
function fitViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  const top = vv ? vv.offsetTop : 0;
  const root = document.documentElement.style;
  root.setProperty('--app-h', h + 'px');
  document.querySelectorAll('.screen').forEach(s => { s.style.top = top + 'px'; });
  document.body.classList.toggle('kb', !!vv && vv.height < window.innerHeight - 120);
  if (window.scrollY) window.scrollTo(0, 0);
}
window.visualViewport?.addEventListener('resize', fitViewport);
window.visualViewport?.addEventListener('scroll', fitViewport);
window.addEventListener('resize', fitViewport);
fitViewport();
// niente zoom col pizzico (Safari ignora user-scalable=no)
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });

/* ---------- utilità ---------- */
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}
function err(where, e) {
  const msg = e?.message || String(e || '');
  $(where).textContent = /anonymous/i.test(msg) ? 'Accessi anonimi non attivi su Supabase.' : msg;
  console.error(e);
}
const isMine = m => m.sender === state.uid;
const isExpired = m => m.read_at && Date.now() - Date.parse(m.read_at) >= TTL_MS;
function fmtLeft(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h}h ${String(r).padStart(2, '0')}m` : `${r}m`;
}
function fmtSize(b) {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}
const fmtTime = iso => new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
function setLogo(svg, left, right) {
  svg.querySelector('.l').classList.toggle('on', left);
  svg.querySelector('.r').classList.toggle('on', right);
  svg.classList.toggle('whole', left && right);
}

/* La password non lascia mai il telefono: si invia solo la sua impronta */
async function passHash(pw) {
  const norm = pw.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('halfbrain|' + norm));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- avvio: se sei già collegato, entri direttamente ---------- */
async function boot() {
  show('s-intro');
  if (!configured) {
    $('#intro-err').textContent = 'Manca la configurazione di Supabase in index.html.';
    $('#pw-form').hidden = true;
    return;
  }
  try {
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }
    state.uid = session.user.id;

    const { data: brains, error } = await sb.from('brains').select('*')
      .order('created_at', { ascending: false }).limit(1);
    if (error) throw error;
    if (brains.length) return enterBrain(brains[0]);
  } catch (e) { err('#intro-err', e); }
}

$('#b-eye').onclick = () => {
  const f = $('#pw');
  const showIt = f.type === 'password';
  f.type = showIt ? 'text' : 'password';
  $('#b-eye').textContent = showIt ? 'nascondi' : 'mostra';
};

$('#pw-form').onsubmit = async e => {
  e.preventDefault();
  const pw = $('#pw').value;
  if (pw.trim().length < 6) return ($('#intro-err').textContent = 'Almeno 6 caratteri. Più è lunga, meglio è.');
  $('#b-enter').disabled = true;
  $('#intro-err').textContent = '';
  try {
    const { data, error } = await sb.rpc('enter_brain', { p_hash: await passHash(pw) });
    if (error) throw error;
    $('#pw').value = '';
    $('#pw').blur();
    enterBrain(data);
  } catch (e2) { err('#intro-err', e2); }
  finally { $('#b-enter').disabled = false; }
};

/* ---------- cervello ---------- */
function enterBrain(brain) {
  state.brain = brain;
  subscribe();
  if (brain.half_b) startChat();
  else show('s-wait');
}

function subscribe() {
  const id = state.brain.id;
  const ch = sb.channel('brain:' + id, { config: { presence: { key: state.uid } } });

  ch.on('presence', { event: 'sync' }, () => {
      state.otherOnline = Object.keys(ch.presenceState()).some(k => k !== state.uid);
      renderHeader();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'brains', filter: `id=eq.${id}` }, p => {
      const waiting = !state.brain.half_b;
      state.brain = p.new;
      if (waiting && p.new.half_b) startChat();
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'brains' }, p => {
      if (p.old?.id === state.brain?.id) dissolved('L\'altra metà ha diviso il cervello.');
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `brain_id=eq.${id}` }, onMsg)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `brain_id=eq.${id}` }, onMsg)
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, p => {
      if (p.old?.id && state.messages.delete(p.old.id)) renderMessages();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'status', filter: `brain_id=eq.${id}` }, onStatus)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'status', filter: `brain_id=eq.${id}` }, onStatus)
    .subscribe(async s => {
      if (s === 'SUBSCRIBED' && document.visibilityState === 'visible') await ch.track({ at: Date.now() });
    });

  state.channel = ch;
}

function onMsg(p) {
  state.messages.set(p.new.id, p.new);
  renderMessages();
  markRead();
}
function onStatus(p) {
  if (p.new.user_id === state.uid) state.myOn = p.new.available;
  else state.otherOn = p.new.available;
  renderHeader();
}

async function startChat() {
  show('s-chat');
  $('#b-gif').hidden = !CFG.giphy;
  await Promise.all([loadStatus(), loadMessages()]);
  renderHeader();
  renderMessages(true);
  markRead();
  cleanup();
}

async function loadStatus() {
  const { data } = await sb.from('status').select('*').eq('brain_id', state.brain.id);
  const mine = data?.find(s => s.user_id === state.uid);
  const other = data?.find(s => s.user_id !== state.uid);
  state.otherOn = !!other?.available;
  if (mine) state.myOn = mine.available;
  else await sb.from('status').upsert({ brain_id: state.brain.id, user_id: state.uid, available: false });
}

async function loadMessages() {
  const { data, error } = await sb.from('messages').select('*')
    .eq('brain_id', state.brain.id).order('created_at');
  if (error) return console.error(error);
  state.messages = new Map(data.map(m => [m.id, m]));
}

/* ---------- on/off e intestazione ---------- */
$('#b-toggle').onclick = async () => {
  state.myOn = !state.myOn;
  renderHeader();
  navigator.vibrate?.(10);
  const { error } = await sb.from('status').upsert({
    brain_id: state.brain.id, user_id: state.uid,
    available: state.myOn, updated_at: new Date().toISOString(),
  });
  if (error) { state.myOn = !state.myOn; renderHeader(); console.error(error); }
};

function renderHeader() {
  $('#b-toggle').classList.toggle('on', state.myOn);
  $('#toggle-label').textContent = state.myOn ? 'ON' : 'OFF';
  setLogo($('#logo-chat'), state.myOn, state.otherOn);
  $('#other-avail').textContent = state.otherOn ? 'disponibile' : 'non disponibile';
  $('#other-online').textContent = state.otherOnline ? 'online' : 'offline';
  $('#other-dot').classList.toggle('online', state.otherOnline);
}

/* ---------- messaggi ---------- */
function scrollToBottom() { const l = $('#list'); l.scrollTop = l.scrollHeight; }

function renderMessages(forceBottom = false) {
  const list = $('#list');
  const nearBottom = forceBottom || list.scrollHeight - list.scrollTop - list.clientHeight < 90;

  for (const [id, el] of state.nodes) {
    const m = state.messages.get(id);
    if (!m || isExpired(m)) { el.remove(); state.nodes.delete(id); }
  }

  const msgs = [...state.messages.values()]
    .filter(m => !isExpired(m))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  let prev = null;
  for (const m of msgs) {
    let el = state.nodes.get(m.id);
    if (!el) { el = buildMsg(m); state.nodes.set(m.id, el); }
    updateMeta(el, m);
    const ref = prev ? prev.nextSibling : list.firstChild;
    if (el !== ref) list.insertBefore(el, ref);
    prev = el;
  }

  $('#empty').hidden = msgs.length > 0;
  if (nearBottom) scrollToBottom();
}

function buildMsg(m) {
  const el = document.createElement('div');
  el.className = 'msg ' + (isMine(m) ? 'mine' : 'theirs');

  if (m.gif_url && GIF_RE.test(m.gif_url)) {
    const img = document.createElement('img');
    img.className = 'shot';
    img.alt = 'GIF';
    img.src = m.gif_url;
    img.onload = () => { if (el === $('#list').lastElementChild) scrollToBottom(); };
    el.append(img);
  }
  if (m.file_path) {
    if ((m.file_type || '').startsWith('image/')) {
      const img = document.createElement('img');
      img.className = 'shot';
      img.alt = m.file_name || 'immagine';
      img.onclick = () => download(m);
      img.onload = () => { if (el === $('#list').lastElementChild) scrollToBottom(); };
      signedUrl(m.file_path).then(u => { if (u) img.src = u; });
      el.append(img);
    } else {
      const b = document.createElement('button');
      b.className = 'file';
      b.innerHTML = '<span class="ic">◧</span><span><div class="nm"></div><div class="sz"></div></span>';
      b.querySelector('.nm').textContent = m.file_name || 'file';
      b.querySelector('.sz').textContent = m.file_size ? fmtSize(m.file_size) : '';
      b.onclick = () => download(m);
      el.append(b);
    }
  }
  if (m.body) {
    const t = document.createElement('div');
    t.className = 'bubble';
    t.textContent = m.body;
    el.append(t);
  }
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.innerHTML = '<span class="fuse" hidden><i></i></span><span class="lbl"></span>';
  el.append(meta);
  return el;
}

function updateMeta(el, m) {
  const lbl = el.querySelector('.lbl');
  const fuse = el.querySelector('.fuse');
  if (m.read_at) {
    const left = TTL_MS - (Date.now() - Date.parse(m.read_at));
    const frac = Math.max(0, left / TTL_MS);
    fuse.hidden = false;
    fuse.firstChild.style.width = (frac * 100).toFixed(1) + '%';
    lbl.textContent = (isMine(m) ? 'letto · ' : '') + 'sparisce tra ' + fmtLeft(left);
    el.style.opacity = (0.35 + 0.65 * frac).toFixed(2);
  } else {
    fuse.hidden = true;
    lbl.textContent = isMine(m) ? 'inviato · ' + fmtTime(m.created_at) : fmtTime(m.created_at);
    el.style.opacity = 1;
  }
}

async function markRead() {
  if (document.visibilityState !== 'visible' || !$('#s-chat').classList.contains('active')) return;
  const ids = [...state.messages.values()].filter(m => !isMine(m) && !m.read_at).map(m => m.id);
  if (!ids.length) return;
  const { data, error } = await sb.rpc('mark_read', { ids });
  if (error) return console.error(error);
  for (const m of data || []) state.messages.set(m.id, m);
  renderMessages();
}

/* ---------- scrittura, invio e allegati ---------- */
const input = $('#input');
function autoGrow() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 120) + 'px';
}
input.addEventListener('input', autoGrow);
input.addEventListener('focus', () => { closeGifs(); setTimeout(scrollToBottom, 300); });
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) {
    e.preventDefault(); send();
  }
});

$('#b-attach').onclick = () => $('#file').click();
$('#file').onchange = () => {
  const f = $('#file').files[0];
  $('#file').value = '';
  if (!f) return;
  if (f.size > MAX_FILE) return note('File troppo grande (max 25 MB)');
  state.pendingFile = f;
  $('#chip-name').textContent = `${f.name} · ${fmtSize(f.size)}`;
  $('#chip').hidden = false;
};
$('#b-unattach').onclick = () => { state.pendingFile = null; $('#chip').hidden = true; };
function note(text) {
  $('#chip-name').textContent = text;
  $('#chip').hidden = false;
  setTimeout(() => { if (!state.pendingFile) $('#chip').hidden = true; }, 2500);
}

// il pulsante di invio non deve chiudere la tastiera
$('#b-send').addEventListener('pointerdown', e => e.preventDefault());
$('#b-send').onclick = () => send();

async function send(extra = {}) {
  const text = extra.gif_url ? '' : input.value.trim();
  const file = extra.gif_url ? null : state.pendingFile;
  if ((!text && !file && !extra.gif_url) || state.sending) return;
  state.sending = true;
  $('#b-send').disabled = true;
  $('#b-send').textContent = file ? '…' : '↑';

  try {
    let fields = { ...extra };
    if (file) {
      const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
      const path = `${state.brain.id}/${crypto.randomUUID()}-${safe}`;
      const { error } = await sb.storage.from('files')
        .upload(path, file, { contentType: file.type || 'application/octet-stream' });
      if (error) throw error;
      fields = { file_path: path, file_name: file.name, file_type: file.type || null, file_size: file.size };
    }
    const { data, error } = await sb.from('messages')
      .insert({ brain_id: state.brain.id, body: text || null, ...fields })
      .select().single();
    if (error) throw error;

    state.messages.set(data.id, data);
    if (!extra.gif_url) {
      input.value = '';
      autoGrow();
      state.pendingFile = null;
      $('#chip').hidden = true;
    }
    renderMessages(true);
  } catch (e) {
    note('Invio non riuscito: ' + (e.message || e));
    console.error(e);
  } finally {
    state.sending = false;
    $('#b-send').disabled = false;
    $('#b-send').textContent = '↑';
  }
}

async function signedUrl(path) {
  if (state.urls.has(path)) return state.urls.get(path);
  const { data, error } = await sb.storage.from('files').createSignedUrl(path, 3600);
  if (error) return null;
  state.urls.set(path, data.signedUrl);
  return data.signedUrl;
}

async function download(m) {
  const { data, error } = await sb.storage.from('files')
    .createSignedUrl(m.file_path, 60, { download: m.file_name || true });
  if (error) return note('File non più disponibile');
  location.href = data.signedUrl;
}

/* ---------- GIF (GIPHY) ---------- */
let gifTimer = null, gifSeq = 0;
function closeGifs() { $('#gifs').hidden = true; }
$('#b-gif').onclick = () => {
  const open = $('#gifs').hidden;
  if (!open) return closeGifs();
  input.blur();
  $('#gifs').hidden = false;
  if (!$('#gif-grid').childElementCount) loadGifs('');
  setTimeout(scrollToBottom, 50);
};
$('#gif-q').addEventListener('input', () => {
  clearTimeout(gifTimer);
  gifTimer = setTimeout(() => loadGifs($('#gif-q').value.trim()), 400);
});
$('#gif-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#gif-q').blur(); } });

async function loadGifs(q) {
  const seq = ++gifSeq;
  const base = 'https://api.giphy.com/v1/gifs/';
  const params = new URLSearchParams({ api_key: CFG.giphy, limit: '30', rating: 'pg-13' });
  if (q) { params.set('q', q); params.set('lang', 'it'); }
  try {
    const res = await fetch(base + (q ? 'search' : 'trending') + '?' + params);
    const json = await res.json();
    if (seq !== gifSeq) return;
    const grid = $('#gif-grid');
    grid.replaceChildren();
    for (const g of json.data || []) {
      const preview = g.images?.fixed_width_small?.url || g.images?.fixed_width?.url;
      const full = g.images?.downsized?.url || g.images?.fixed_height?.url;
      if (!preview || !full || !GIF_RE.test(full)) continue;
      const img = document.createElement('img');
      img.src = preview;
      img.alt = g.title || 'GIF';
      img.loading = 'lazy';
      img.onclick = () => { closeGifs(); send({ gif_url: full }); };
      grid.append(img);
    }
    if (!grid.childElementCount) grid.innerHTML = '<p class="hint" style="grid-column:1/-1;padding:20px">Nessuna GIF trovata.</p>';
  } catch (e) {
    console.error(e);
  }
}

/* ---------- pulizia: messaggi scaduti e file orfani ---------- */
async function cleanup() {
  if (!state.brain) return;
  await sb.rpc('purge_expired');
  const { data } = await sb.rpc('claim_orphans');
  const paths = (data || []).map(r => r.path);
  if (paths.length) await sb.storage.from('files').remove(paths);
}

/* ---------- dividere il cervello ---------- */
$('#b-menu').onclick = e => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; };
document.addEventListener('click', () => { $('#menu').hidden = true; });
$('#b-refresh').onclick = () => location.reload();
$('#b-split').onclick = () => split();
$('#b-cancel').onclick = () => split(true);

async function split(silent = false) {
  if (!silent && !confirm('Dividere il cervello? La conversazione e i file spariscono per entrambi, e servirà una nuova password.')) return;
  const id = state.brain.id;
  try {
    const { data: files } = await sb.storage.from('files').list(id, { limit: 1000 });
    if (files?.length) await sb.storage.from('files').remove(files.map(f => `${id}/${f.name}`));
    const { error } = await sb.from('brains').delete().eq('id', id);
    if (error) throw error;
    dissolved('');
  } catch (e) { err(silent ? '#wait-err' : '#intro-err', e); }
}

async function dissolved(message) {
  if (state.channel) await sb.removeChannel(state.channel);
  Object.assign(state, {
    brain: null, channel: null, messages: new Map(), urls: new Map(),
    myOn: false, otherOn: false, otherOnline: false, pendingFile: null,
  });
  state.nodes.forEach(el => el.remove());
  state.nodes.clear();
  $('#intro-err').textContent = message;
  show('s-intro');
}

/* ---------- presenza, letture e timer ---------- */
document.addEventListener('visibilitychange', async () => {
  if (!state.channel) return;
  if (document.visibilityState === 'visible') {
    fitViewport();
    await state.channel.track({ at: Date.now() });
    if (state.brain?.half_b) { await loadMessages(); renderMessages(); markRead(); cleanup(); }
    else if (state.brain) {
      const { data } = await sb.from('brains').select('*').eq('id', state.brain.id).maybeSingle();
      if (data?.half_b) { state.brain = data; startChat(); }
    }
  } else {
    await state.channel.untrack();
  }
});

setInterval(() => { if (state.brain?.half_b) renderMessages(); }, 30_000);
setInterval(cleanup, 5 * 60_000);

boot();
