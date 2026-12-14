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

<section class="screen center" id="s-side">
  <h1>Quale metà sei?</h1>
  <p class="tag">Questo cervello esiste già. Dimmi chi sei, così questo dispositivo si collega alla metà giusta.</p>
  <div class="sides">
    <button class="side" id="b-side-a">
      <svg class="logo" width="64" height="64" viewBox="0 0 100 100">${HALVES(true, false)}</svg>
      <span>Ho creato io il cervello</span>
    </button>
    <button class="side" id="b-side-b">
      <svg class="logo" width="64" height="64" viewBox="0 0 100 100">${HALVES(false, true)}</svg>
      <span>Sono l'altra metà</span>
    </button>
  </div>
  <button class="btn quiet" id="b-side-back">Indietro</button>
  <p class="err" id="side-err"></p>
</section>

<section class="screen center" id="s-wait">
  <svg class="logo pulse" width="96" height="96" viewBox="0 0 100 100">${HALVES(true, false)}</svg>
  <p class="tag">Ci sei. Manca l'altra metà: deve scrivere la stessa password e scegliere «Sono l'altra metà».</p>
  <div class="stack"><button class="btn quiet" id="b-cancel">Annulla</button></div>
  <p class="err" id="wait-err"></p>
</section>

<section class="screen fake" id="s-fake">
  <div class="fk-head">
    <div class="fk-title">Sync Agent</div>
    <div class="fk-ver" id="fk-ver">v2.14.3 · build 8842</div>
  </div>
  <div class="fk-status"><i></i><div><b>Servizio non raggiungibile</b><span>Errore 503 · upstream timeout</span></div></div>
  <button class="fk-btn" id="fk-retry">Riprova</button>
  <div class="fk-label">Registro</div>
  <pre class="fk-log" id="fk-log"></pre>
</section>

<section class="screen" id="s-chat">
  <header>
    <div class="left">
      <button class="toggle" id="b-toggle" aria-label="Disponibilità">
        <span class="knob"></span><span id="toggle-label">OFF</span>
      </button>
      <button class="panic" id="b-panic" aria-label="Cancella la chat da questo dispositivo">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>
      </button>
    </div>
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

  <div class="sheet" id="sheet" hidden>
    <div class="sheet-card">
      <div class="emojis" id="emojis"></div>
      <div class="picker" id="picker" hidden></div>
      <div class="actions">
        <button id="a-reply">Rispondi</button>
        <button id="a-copy">Copia</button>
      </div>
    </div>
  </div>

  <footer>
    <div class="replying" id="replying" hidden>
      <div><b>Rispondi a</b><span id="replying-text"></span></div>
      <button id="b-unreply" aria-label="Annulla risposta">✕</button>
    </div>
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
  uid: null, side: null, brain: null, channel: null, pendingHash: null,
  messages: new Map(), nodes: new Map(), urls: new Map(),
  reactions: new Map(),   // id messaggio -> Map(metà 'a'|'b' -> emoji)
  myOn: false, otherOn: false, otherOnline: false,
  pendingFile: null, sending: false, replyTo: null, sheetFor: null,
  disguised: false, unlocked: false,
};
const EMOJIS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];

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
// "mio" = della mia metà, da qualsiasi dispositivo
const isMine = m => (m.side ? m.side === state.side : m.sender === state.uid);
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
  // ultima volta su OFF: si parte già travestiti, prima ancora di caricare
  let wasOff = false;
  try { wasOff = localStorage.getItem('hb-off') === '1'; } catch { /* niente memoria */ }
  if (wasOff) showFake(); else show('s-intro');
  if (!configured) {
    show('s-intro');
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

    const { data: rows, error } = await sb.from('members').select('side, brains(*)')
      .eq('user_id', state.uid).order('created_at', { ascending: false }).limit(1);
    if (error) throw error;
    if (rows.length && rows[0].brains) return enterBrain(rows[0].brains, rows[0].side);
    show('s-intro');
  } catch (e) { show('s-intro'); err('#intro-err', e); }
}

async function enter(hash, side = null) {
  const { data, error } = await sb.rpc('enter_brain', { p_hash: hash, p_side: side });
  if (error) {
    if (/SCEGLI_META/.test(error.message)) {
      state.pendingHash = hash;
      $('#side-err').textContent = '';
      show('s-side');
      return;
    }
    throw error;
  }
  state.pendingHash = null;
  enterBrain(data.brain, data.side);
}

async function chooseSide(side) {
  try { await enter(state.pendingHash, side); }
  catch (e) { err('#side-err', e); }
}
$('#b-side-a').onclick = () => chooseSide('a');
$('#b-side-b').onclick = () => chooseSide('b');
$('#b-side-back').onclick = () => { state.pendingHash = null; show('s-intro'); };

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
    const hash = await passHash(pw);
    $('#pw').blur();
    await enter(hash);
    $('#pw').value = '';
  } catch (e2) { err('#intro-err', e2); }
  finally { $('#b-enter').disabled = false; }
};

/* ---------- cervello ---------- */
function enterBrain(brain, side) {
  state.brain = brain;
  state.side = side;
  subscribe();
  if (brain.half_b) startChat();
  else show('s-wait');
}

function subscribe() {
  const id = state.brain.id;
  const ch = sb.channel('brain:' + id, { config: { presence: { key: state.uid } } });

  ch.on('presence', { event: 'sync' }, () => {
      // online se almeno un dispositivo dell'altra metà ha l'app aperta
      state.otherOnline = Object.values(ch.presenceState()).flat()
        .some(p => p.side && p.side !== state.side);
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
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reactions', filter: `brain_id=eq.${id}` }, p => setReaction(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'reactions', filter: `brain_id=eq.${id}` }, p => setReaction(p.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'reactions' }, p => {
      if (p.old?.message_id && p.old?.side) setReaction({ ...p.old, emoji: null });
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'half_status', filter: `brain_id=eq.${id}` }, onStatus)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'half_status', filter: `brain_id=eq.${id}` }, onStatus)
    .subscribe(async s => {
      if (s === 'SUBSCRIBED' && document.visibilityState === 'visible') await trackMe();
    });

  state.channel = ch;
}

function onMsg(p) {
  if (isCleared(p.new)) return;
  state.messages.set(p.new.id, p.new);
  renderMessages();
  markRead();
}
const trackMe = () => state.channel?.track({ side: state.side, at: Date.now() });

// Su iPhone la connessione in tempo reale si addormenta quando l'app va in secondo piano:
// al rientro la si rifà da zero, invece di fidarsi di quella vecchia.
async function resubscribe() {
  if (!state.brain) return;
  if (state.channel) await sb.removeChannel(state.channel).catch(() => {});
  state.channel = null;
  subscribe();
}

// Rete di sicurezza: con la chat aperta, ogni 8 secondi si controlla il server.
setInterval(async () => {
  if (document.visibilityState !== 'visible' || !state.brain?.half_b) return;
  if (!$('#s-chat').classList.contains('active')) return;
  await Promise.all([loadMessages(), loadReactions()]);
  renderMessages();
  markRead();
}, 8000);

function onStatus(p) {
  if (p.new.side === state.side) state.myOn = p.new.available;
  else state.otherOn = p.new.available;
  renderHeader();
}

async function startChat() {
  $('#b-gif').hidden = !CFG.giphy;
  await Promise.all([loadStatus(), loadMessages(), loadReactions()]);
  if (!state.myOn && !state.unlocked) showFake(); else openChat();
  renderHeader();
  renderMessages(true);
  markRead();
  cleanup();
  if (state.myOn) ensurePush(false).catch(console.error);   // rinnova l'iscrizione senza chiedere
}

async function loadStatus() {
  const { data } = await sb.from('half_status').select('*').eq('brain_id', state.brain.id);
  state.myOn = !!data?.find(s => s.side === state.side)?.available;
  state.otherOn = !!data?.find(s => s.side !== state.side)?.available;
}

async function loadMessages() {
  const { data, error } = await sb.from('messages').select('*')
    .eq('brain_id', state.brain.id).order('created_at');
  if (error) return console.error(error);
  state.messages = new Map(data.filter(m => !isCleared(m)).map(m => [m.id, m]));
}

async function loadReactions() {
  const { data, error } = await sb.from('reactions').select('*').eq('brain_id', state.brain.id);
  if (error) return console.error(error);
  state.reactions = new Map();
  for (const r of data) setReaction(r, false);
}

function setReaction(r, render = true) {
  let per = state.reactions.get(r.message_id);
  if (!per) { per = new Map(); state.reactions.set(r.message_id, per); }
  if (r.emoji) per.set(r.side, r.emoji); else per.delete(r.side);
  if (render) renderMessages();
}

async function react(messageId, emoji) {
  const mine = state.reactions.get(messageId)?.get(state.side);
  const next = mine === emoji ? null : emoji;   // stessa emoji = la togli
  setReaction({ message_id: messageId, side: state.side, emoji: next });
  navigator.vibrate?.(10);
  const { error } = await sb.rpc('react_to', { p_message: messageId, p_emoji: next });
  if (error) { console.error(error); setReaction({ message_id: messageId, side: state.side, emoji: mine || null }); }
}

/* ---------- notifiche push: arrivano solo quando la tua metà è su ON ---------- */
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let swReg = null, pushEndpoint = null;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(console.error);
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - b64.length % 4) % 4);
  const s = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// ask = true solo dentro un tocco dell'utente: iOS chiede il permesso solo così
async function ensurePush(ask) {
  if (!pushSupported || !state.brain) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'default') {
    if (!ask) return 'default';
    const p = await Notification.requestPermission();
    if (p !== 'granted') return p;
  }
  const reg = swReg || await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { data, error } = await sb.functions.invoke('push', { body: { action: 'public_key' } });
    if (error || !data?.publicKey) throw error || new Error('Chiave delle notifiche non disponibile');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(data.publicKey) });
  }
  const j = sub.toJSON();
  pushEndpoint = j.endpoint;
  const { error } = await sb.rpc('save_push_sub', {
    p_brain: state.brain.id, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth,
  });
  if (error) throw error;
  markVisible(document.visibilityState === 'visible');
  return 'granted';
}

// mentre guardi l'app, su questo dispositivo non arrivano notifiche
function markVisible(v) {
  if (pushEndpoint) sb.rpc('push_visible', { p_endpoint: pushEndpoint, p_visible: v }).then(() => {});
}
setInterval(() => { if (document.visibilityState === 'visible') markVisible(true); }, 30_000);

function pushHint(result) {
  if (result === 'unsupported') note('Notifiche: su iPhone apri halfbrain dalla schermata Home');
  else if (result === 'denied') note('Notifiche bloccate: riattivale dalle impostazioni del telefono');
}

/* ---------- on/off e intestazione ---------- */
$('#b-toggle').onclick = async () => {
  state.myOn = !state.myOn;
  renderHeader();
  navigator.vibrate?.(10);
  if (state.myOn) ensurePush(true).then(pushHint).catch(e => { console.error(e); note('Notifiche non attivate'); });
  const { error } = await sb.rpc('set_available', { p_brain: state.brain.id, p_on: state.myOn });
  if (error) { state.myOn = !state.myOn; renderHeader(); console.error(error); }
};

function renderHeader() {
  $('#b-toggle').classList.toggle('on', state.myOn);
  $('#toggle-label').textContent = state.myOn ? 'ON' : 'OFF';
  setLogo($('#logo-chat'), state.myOn, state.otherOn);
  $('#other-avail').textContent = state.otherOn ? 'disponibile' : 'non disponibile';
  $('#other-online').textContent = state.otherOnline ? 'online' : 'offline';
  $('#other-dot').classList.toggle('online', state.otherOnline);
  liveIcon();
  updateBadge();
}

/* ---------- icona viva (Chrome) e pallino dei non letti (iPhone) ---------- */
// L'icona della scheda mostra sempre le due metà; numero e pallino solo quando sei su ON.
let favLink = null;
function liveIcon() {
  const on = '#ff6a3d', off = '#34313b';
  const g = state.myOn && state.otherOn ? 0 : 3;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
    + '<rect width="100" height="100" rx="22" fill="#111014"/>'
    + '<path d="M' + (47.5 - g) + ' 19 A31 31 0 0 0 ' + (47.5 - g) + ' 81 Z" fill="' + (state.myOn ? on : off) + '"/>'
    + '<path d="M' + (52.5 + g) + ' 19 A31 31 0 0 1 ' + (52.5 + g) + ' 81 Z" fill="' + (state.otherOn ? on : off) + '"/>'
    + '</svg>';
  if (!favLink) {
    document.querySelectorAll('link[rel="icon"]').forEach(n => n.remove());
    favLink = document.createElement('link');
    favLink.rel = 'icon';
    favLink.type = 'image/svg+xml';
    document.head.append(favLink);
  }
  favLink.href = state.disguised
    ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#9a9a96"/><path d="M30 50h40M50 30v40" stroke="#f4f4f2" stroke-width="10" stroke-linecap="round"/></svg>')
    : 'data:image/svg+xml,' + encodeURIComponent(svg);
}

function updateBadge() {
  const n = state.myOn && state.brain
    ? [...state.messages.values()].filter(m => !isMine(m) && !m.read_at && !isExpired(m)).length
    : 0;
  document.title = state.disguised ? 'Sync Agent'
    : n && document.visibilityState !== 'visible' ? '(' + n + ') halfbrain' : 'halfbrain';
  try { if (state.brain) localStorage.setItem('hb-off', state.myOn ? '0' : '1'); } catch { /* niente memoria */ }
  if ('setAppBadge' in navigator) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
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
  updateBadge();
}

function buildMsg(m) {
  const el = document.createElement('div');
  el.className = 'msg ' + (isMine(m) ? 'mine' : 'theirs');
  el.dataset.id = m.id;

  const quote = document.createElement('button');
  quote.className = 'quote';
  quote.hidden = true;
  quote.onclick = () => jumpTo(el.dataset.replyTo);
  el.append(quote);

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
  const reacts = document.createElement('div');
  reacts.className = 'reacts';
  reacts.hidden = true;
  reacts.onclick = () => openSheet(m.id);
  el.append(reacts);

  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.innerHTML = '<span class="fuse" hidden><i></i></span><span class="lbl"></span>';
  el.append(meta);
  return el;
}

/* Breve anteprima di un messaggio, per le citazioni */
function snippet(m) {
  if (!m || isExpired(m)) return null;
  if (m.body) return m.body.length > 90 ? m.body.slice(0, 90) + '…' : m.body;
  if (m.gif_url) return 'GIF';
  if (m.file_path) return (m.file_type || '').startsWith('image/') ? 'Foto' : (m.file_name || 'File');
  return '';
}

function updateQuote(el, m) {
  const q = el.querySelector('.quote');
  if (!m.reply_to && !el.dataset.replyTo) { q.hidden = true; return; }
  if (m.reply_to) el.dataset.replyTo = m.reply_to;
  const orig = state.messages.get(el.dataset.replyTo);
  const text = m.reply_to ? snippet(orig) : null;
  const who = orig ? (isMine(orig) ? 'Tu' : 'L\'altra metà') : '';
  q.hidden = false;
  q.classList.toggle('gone', text == null);
  q.innerHTML = '<b></b><span></span>';
  q.firstChild.textContent = text == null ? '' : who;
  q.lastChild.textContent = text == null ? 'Messaggio sparito' : text;
}

function updateReacts(el, m) {
  const box = el.querySelector('.reacts');
  const per = state.reactions.get(m.id);
  const list = per ? [...per.entries()] : [];
  box.hidden = !list.length;
  box.replaceChildren(...list.map(([side, e]) => {
    const s = document.createElement('span');
    s.textContent = e;
    if (side === state.side) s.className = 'me';
    return s;
  }));
}

function jumpTo(id) {
  const target = id && state.nodes.get(id);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('flash');
  void target.offsetWidth;
  target.classList.add('flash');
}

function updateMeta(el, m) {
  updateQuote(el, m);
  updateReacts(el, m);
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
    if (state.replyTo && state.messages.has(state.replyTo)) fields.reply_to = state.replyTo;
    const { data, error } = await sb.from('messages')
      .insert({ brain_id: state.brain.id, body: text || null, ...fields })
      .select().single();
    if (error) throw error;

    state.messages.set(data.id, data);
    setReply(null);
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

/* ---------- reazioni e citazioni: tieni premuto o doppio tocco ---------- */
$('#emojis').replaceChildren(...EMOJIS.map(e => {
  const b = document.createElement('button');
  b.textContent = e;
  b.onclick = () => { const id = state.sheetFor; closeSheet(); react(id, e); };
  return b;
}), Object.assign(document.createElement('button'), {
  className: 'more', textContent: '＋', title: 'Tutte le emoji', onclick: () => openPicker(),
}));

// tutte le emoji, con ricerca in italiano: il selettore si carica solo la prima volta che serve
let pickerReady = null;
async function openPicker() {
  $('#emojis').hidden = true;
  $('#picker').hidden = false;
  if (!pickerReady) pickerReady = (async () => {
    await import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1/index.js');
    const it = (await import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1/i18n/it.js')).default;
    const p = document.createElement('emoji-picker');
    p.className = 'dark';
    p.locale = 'it';
    p.i18n = it;
    p.dataSource = 'https://cdn.jsdelivr.net/npm/emoji-picker-element-data@1/it/cldr/data.json';
    p.addEventListener('emoji-click', ev => {
      const id = state.sheetFor;
      const u = ev.detail?.unicode;
      closeSheet();
      if (id && u) react(id, u);
    });
    $('#picker').append(p);
  })().catch(e => { pickerReady = null; console.error(e); closeSheet(); note('Emoji non disponibili, riprova'); });
  await pickerReady;
}

function openSheet(id) {
  const m = state.messages.get(id);
  if (!m) return;
  state.sheetFor = id;
  const mine = state.reactions.get(id)?.get(state.side);
  [...$('#emojis').children].forEach(b => b.classList.toggle('on', b.textContent === mine));
  $('#a-copy').hidden = !m.body;
  input.blur();
  $('#sheet').hidden = false;
  navigator.vibrate?.(12);
}
function closeSheet() {
  $('#sheet').hidden = true;
  $('#picker').hidden = true;
  $('#emojis').hidden = false;
  state.sheetFor = null;
}
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

$('#a-reply').onclick = () => {
  const id = state.sheetFor;
  closeSheet();
  setReply(id);
};
$('#a-copy').onclick = async () => {
  const m = state.messages.get(state.sheetFor);
  closeSheet();
  try { await navigator.clipboard.writeText(m?.body || ''); note('Copiato'); } catch { note('Copia non riuscita'); }
};

function setReply(id) {
  const m = id && state.messages.get(id);
  state.replyTo = m ? id : null;
  $('#replying').hidden = !m;
  if (m) {
    $('#replying-text').textContent = snippet(m) || '';
    input.focus();
  }
}
$('#b-unreply').onclick = () => setReply(null);

// tieni premuto ~0,45 s su un messaggio
let pressTimer = null, pressStart = null;
const list = $('#list');
list.addEventListener('pointerdown', e => {
  const el = e.target.closest('.msg');
  if (!el || e.target.closest('.quote, .reacts')) return;
  pressStart = { x: e.clientX, y: e.clientY };
  pressTimer = setTimeout(() => { pressTimer = null; openSheet(el.dataset.id); }, 450);
});
list.addEventListener('pointermove', e => {
  if (pressTimer && pressStart && Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10) {
    clearTimeout(pressTimer); pressTimer = null;
  }
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => list.addEventListener(t, () => {
  clearTimeout(pressTimer); pressTimer = null;
}));
list.addEventListener('contextmenu', e => {
  const el = e.target.closest('.msg');
  if (el) { e.preventDefault(); openSheet(el.dataset.id); }
});
// doppio tocco: ❤️
let lastTap = { id: null, t: 0 };
list.addEventListener('click', e => {
  const el = e.target.closest('.msg');
  if (!el || e.target.closest('.quote, .reacts, .file')) return;
  const now = Date.now();
  if (lastTap.id === el.dataset.id && now - lastTap.t < 320) {
    lastTap = { id: null, t: 0 };
    react(el.dataset.id, '❤️');
  } else lastTap = { id: el.dataset.id, t: now };
});

/* ---------- schermata finta e pulsante di emergenza ---------- */
function openChat() {
  state.disguised = false;
  state.unlocked = true;
  show('s-chat');
  renderHeader();
  renderMessages(true);
  markRead();
}

function fakeLog() {
  const now = Date.now();
  const t = s => new Date(now - s * 1000).toLocaleTimeString('it-IT');
  return [
    [41, 'avvio sync-agent 2.14.3 (pid 3817)'],
    [41, 'configurazione caricata da /etc/sync/agent.conf'],
    [40, 'risoluzione eu-west-3.sync.internal'],
    [39, 'handshake TLS 1.3 completato'],
    [34, 'timeout upstream dopo 5000 ms'],
    [34, 'nuovo tentativo 1/3'],
    [29, 'timeout upstream dopo 5000 ms'],
    [29, 'nuovo tentativo 2/3'],
    [24, 'timeout upstream dopo 5000 ms'],
    [24, 'servizio non raggiungibile (503), sync sospeso'],
  ].map(([s, l]) => t(s) + '  ' + l).join('\n');
}

function showFake() {
  state.disguised = true;
  state.unlocked = false;
  closeSheet();
  closeGifs();
  input.blur();
  $('#fk-log').textContent = fakeLog();
  show('s-fake');
  liveIcon();
  updateBadge();
}

$('#fk-retry').onclick = () => {
  const b = $('#fk-retry');
  b.disabled = true;
  b.textContent = 'Connessione…';
  setTimeout(() => {
    const t = new Date().toLocaleTimeString('it-IT');
    $('#fk-log').textContent += '\n' + t + '  nuovo tentativo manuale\n' + t + '  timeout upstream dopo 5000 ms\n' + t + '  servizio non raggiungibile (503)';
    b.disabled = false;
    b.textContent = 'Riprova';
  }, 2400);
};

// per entrare: tieni premuto circa un secondo sul numero di versione
let unlockTimer = null;
$('#fk-ver').addEventListener('pointerdown', () => {
  clearTimeout(unlockTimer);
  unlockTimer = setTimeout(() => {
    navigator.vibrate?.(15);
    if (state.brain?.half_b) openChat();
    else if (state.brain) { state.disguised = false; show('s-wait'); }
    else { state.disguised = false; show('s-intro'); }
  }, 1000);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t =>
  $('#fk-ver').addEventListener(t, () => clearTimeout(unlockTimer)));

// cancella: solo su questo dispositivo e con conferma. L'altra metà continua a vedere tutto.
// Si ricorda il momento del messaggio più recente: quelli fino a lì qui non si mostrano più.
const clearedKey = () => 'hb-cleared-' + state.brain.id;
function clearedAt() {
  try { return state.brain ? localStorage.getItem(clearedKey()) || '' : ''; } catch { return ''; }
}
const isCleared = m => { const c = clearedAt(); return !!c && m.created_at <= c; };

$('#b-panic').onclick = () => {
  if (!state.brain) return;
  const all = [...state.messages.values()];
  if (!all.length) return note('Niente da cancellare');
  if (!confirm("Cancellare la chat da questo dispositivo?\nL'altra metà continuerà a vederla.")) return;
  const last = all.map(m => m.created_at).sort().pop();
  try { localStorage.setItem(clearedKey(), last); } catch { return note('Cancellazione non riuscita'); }
  // i non letti tra quelli cancellati contano come letti: tra 3 ore spariscono anche dal server
  const unread = all.filter(m => !isMine(m) && !m.read_at).map(m => m.id);
  if (unread.length) sb.rpc('mark_read', { ids: unread }).then(() => {});
  state.messages.clear();
  state.reactions.clear();
  setReply(null);
  renderMessages();
  navigator.vibrate?.(15);
};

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
    brain: null, side: null, channel: null, messages: new Map(), urls: new Map(), reactions: new Map(),
    myOn: false, otherOn: false, otherOnline: false, pendingFile: null, replyTo: null,
    disguised: false, unlocked: false,
  });
  try { localStorage.removeItem('hb-off'); } catch { /* niente memoria */ }
  state.nodes.forEach(el => el.remove());
  state.nodes.clear();
  $('#intro-err').textContent = message;
  show('s-intro');
}

/* ---------- presenza, letture e timer ---------- */
document.addEventListener('visibilitychange', async () => {
  if (!state.channel) return;
  markVisible(document.visibilityState === 'visible');
  if (document.visibilityState !== 'visible') state.unlocked = false;
  else if (state.brain?.half_b && !state.myOn) showFake();
  updateBadge();
  if (document.visibilityState === 'visible') {
    fitViewport();
    await resubscribe();
    if (state.brain?.half_b) { await Promise.all([loadMessages(), loadReactions()]); renderMessages(); markRead(); cleanup(); }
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
