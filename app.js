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
    <div class="fk-title">Sync Agent<i class="fk-ping" id="fk-ping" hidden aria-hidden="true"></i></div>
    <div class="fk-ver" id="fk-ver">v2.14.3 · build 8842</div>
  </div>
  <div class="fk-status"><i id="fk-dot"></i><div><b id="fk-state">Connessione al coordinatore…</b><span id="fk-sub">agent-01</span></div></div>
  <div class="fk-call fk-cap" id="fk-cap" hidden><i></i><span><b>coordinator</b> · conferma backup programmato richiesta</span><em></em></div>
  <div class="fk-call" id="fk-call" hidden><i></i><span><b>sync-02</b> · richiesta di connessione in entrata</span><em>tieni premuto per accettare</em></div>
  <div class="fk-prog" id="fk-prog" hidden><div class="fk-bar"><i id="fk-bar"></i></div><span id="fk-pct"></span></div>
  <div class="fk-last" id="fk-last"></div>
  <div class="fk-metrics">
    <div class="fk-m"><span>CPU</span><b id="fk-v0">–</b><canvas id="fk-c0"></canvas></div>
    <div class="fk-m"><span>Rete</span><b id="fk-v1">–</b><canvas id="fk-c1"></canvas></div>
    <div class="fk-m"><span>I/O</span><b id="fk-v2">–</b><canvas id="fk-c2"></canvas></div>
  </div>
  <div class="fk-label">Nodi</div>
  <div class="fk-nodes">
    <div><i class="ok"></i><b>agent-01</b><span>questo nodo</span><em>attivo</em><button class="fk-pingbtn" id="fk-snap" hidden>snap</button></div>
    <div><i id="fk-peer-dot"></i><b>sync-02</b><span id="fk-peer-seen">peer</span><em id="fk-peer">inattivo</em><button class="fk-pingbtn" id="fk-pingbtn">ping</button></div>
    <div><i class="ok"></i><b>coordinator</b><span id="fk-rtt">rtt – ms</span><em>raggiungibile</em></div>
  </div>
  <div class="fk-label">Registro</div>
  <pre class="fk-log" id="fk-log"></pre>
</section>

<section class="screen" id="s-capsule">
  <header class="arc-head">
    <button class="arc-back" id="b-capv-back">‹ Chat</button>
    <b>◷ Time capsule</b>
    <span></span>
  </header>
  <main>
    <div class="capv" id="capv"></div>
  </main>
</section>

<section class="screen" id="s-lists">
  <header class="arc-head">
    <button class="arc-back" id="b-lists-back">‹ Chat</button>
    <b id="lists-title">☰ Liste</b>
    <button class="arc-back" id="b-lists-more" hidden>⋯</button>
  </header>
  <main>
    <div class="lists" id="lists-box"></div>
  </main>
  <form class="lists-add" id="lists-add" hidden><input id="lists-in" maxlength="300" placeholder="Aggiungi…" enterkeyhint="send" autocomplete="off"><button>＋</button></form>
</section>

<section class="screen" id="s-oggi">
  <header class="arc-head">
    <button class="arc-back" id="b-oggi-back">‹ Chat</button>
    <b>☀️ Oggi</b>
    <button class="arc-back" id="b-oggi-edit" aria-label="Personalizza">✎</button>
  </header>
  <main>
    <div class="lists oggi" id="oggi-box"></div>
  </main>
</section>

<div class="cap-pick" id="cap-pick" hidden>
  <div class="cap-pick-head"><button id="cap-pick-x">Annulla</button><b>Dall'archivio</b>
    <div class="seg"><button id="cap-pick-saved" class="on">Salvati</button><button id="cap-pick-all">Tutte</button></div></div>
  <div class="cap-pick-grid" id="cap-pick-grid"></div>
</div>

<section class="screen" id="s-archive">
  <header class="arc-head">
    <button class="arc-back" id="b-arc-back">‹ Chat</button>
    <b>Archivio</b>
    <div class="seg"><button id="arc-all" class="on">Tutti</button><button id="arc-saved">Salvati</button></div>
  </header>
  <main>
    <nav class="arc-tabs" id="arc-tabs"><button data-t="chat" class="on">Chat</button><button data-t="media">Media</button><button data-t="file">File</button><button data-t="link">Link</button></nav>
    <div id="arc-list"></div>
    <div class="arc-when" id="arc-when" hidden></div>
    <div class="arc-empty" id="arc-empty" hidden>Archivio vuoto.</div>
  </main>
  <footer class="arc-foot">
    <span id="arc-count"></span><button id="b-arc-bk">Backup</button><button id="b-arc-sel">Seleziona</button>
    <span class="arc-selbar"><button id="b-sel-cancel">Annulla</button><button id="b-sel-all">Tutti</button><button id="b-sel-star" disabled>★</button><button id="b-sel-dl" disabled aria-label="Salva sul dispositivo">⬇︎</button><button id="b-sel-del" class="danger" disabled>Elimina</button></span>
  </footer>
</section>

<div class="viewer" id="viewer" hidden>
  <div class="viewer-bar">
    <button id="b-view-save">Scarica</button>
    <button id="b-view-close" aria-label="Chiudi">✕</button>
  </div>
  <div class="viewer-stage" id="viewer-stage"><img id="viewer-img" alt=""><video id="viewer-vid" controls playsinline preload="metadata" hidden></video></div>
</div>

<div class="story" id="story" hidden>
  <div class="st-bars" id="st-bars"></div>
  <div class="st-top">
    <div class="st-who"><b id="st-who"></b><span id="st-when"></span></div>
    <button id="st-save">Salva</button>
    <button id="st-edit" aria-label="Modifica">✎</button>
    <button id="st-del" class="danger">Elimina</button>
    <button id="st-close" aria-label="Chiudi">✕</button>
  </div>
  <div class="st-stage" id="st-stage"></div>
  <div class="st-lays" id="st-lays"></div>
  <div class="st-music" id="st-music" hidden></div>
  <div class="st-cap" id="st-cap" hidden></div>
  <div class="st-seen" id="st-seen" hidden></div>
  <div class="st-reacts" id="st-reacts"></div>
  <div class="st-more" id="st-more" hidden><div class="st-more-card"><div class="st-more-grid" id="st-more-grid"></div></div></div>
  <div class="st-toast" id="st-toast" hidden></div>
  <form class="st-reply" id="st-reply"><input id="st-input" placeholder="Rispondi…" autocomplete="off" enterkeyhint="send"><button id="st-send" aria-label="Invia" hidden>↑</button></form>
</div>

<audio id="st-aud" preload="auto" playsinline loop></audio>
<div class="story st-new" id="st-new" hidden>
  <div class="st-top">
    <button id="stn-cancel">Annulla</button>
    <div class="st-colors" id="stn-colors"></div>
    <button id="stn-post" class="post">Pubblica</button>
  </div>
  <div class="stn-tools">
    <button id="stn-aa" aria-label="Testo">Aa</button>
    <button id="stn-stk" aria-label="Sticker">☺</button>
    <button id="stn-mus" aria-label="Musica">♪</button>
  </div>
  <div class="st-stage" id="stn-stage"></div>
  <div class="st-lays edit" id="stn-lays"></div>
  <div class="st-hint" id="stn-hint" hidden>Due dita per ingrandire e ruotare · un dito per spostare</div>
  <div class="stn-trash" id="stn-trash" hidden>🗑</div>
  <div class="stn-guide v" id="stn-gv" hidden></div>
  <div class="stn-guide h" id="stn-gh" hidden></div>
  <textarea id="stn-text" maxlength="500" placeholder="Scrivi…"></textarea>
  <div class="ted" id="ted" hidden>
    <div class="ted-top"><button id="ted-align" class="ted-btn" aria-label="Allineamento"></button><button id="ted-style" class="ted-btn" aria-label="Sfondo del testo">A</button><span class="ted-sp"></span><button id="ted-ok" class="post">Fatto</button></div>
    <div class="ted-fonts" id="ted-fonts"></div>
    <div class="ted-row"><span>Testo</span><div class="ted-colors" id="ted-colors"></div></div>
    <div class="ted-row" id="ted-bgrow"><span>Sfondo</span><div class="ted-colors" id="ted-bgcolors"></div></div>
    <div class="ted-mid" id="ted-mid"><div id="ted-in" contenteditable="plaintext-only" data-ph="Scrivi…" autocapitalize="sentences"></div></div>
    <div class="ted-size" id="ted-size" aria-label="Grandezza del testo"><i id="ted-knob"></i></div>
  </div>
  <div class="mus-sheet" id="mus-sheet" hidden>
    <div class="mus-card">
      <div class="mus-head"><input id="mus-q" type="search" placeholder="Cerca un brano o un artista" enterkeyhint="search" autocomplete="off" autocorrect="off"><button id="mus-x" type="button">Annulla</button></div>
      <div class="mus-list" id="mus-list"><p class="mus-empty">Scrivi il titolo o l'artista</p></div>
      <p class="mus-note">Anteprime di 30 secondi dal catalogo di Apple Music</p>
    </div>
  </div>
  <div class="stk-sheet" id="stk-sheet" hidden>
    <div class="stk-card">
      <div class="stk-special" id="stk-special"></div>
      <div class="stk-grid" id="stk-grid"></div>
    </div>
  </div>
</div>
<input type="file" id="st-file" accept="image/*,video/*" hidden>

<div class="crop" id="crop" hidden>
  <div class="crop-top"><button id="crop-cancel">Annulla</button><b id="crop-title">Istantanea</b><button id="crop-ok" class="post">Invia</button></div>
  <div class="crop-stage" id="crop-stage"><img id="crop-img" alt=""><div class="crop-frame" id="crop-frame"></div></div>
  <div class="crop-aspects" id="crop-aspects"></div>
  <p class="crop-hint">Allarga con due dita e sposta: parte solo quello che sta nel riquadro</p>
</div>
<input type="file" id="st-cam" accept="image/*,video/*" capture="environment" hidden>

<div class="askpop" id="bk-pass" hidden>
  <form class="askpop-card" id="bk-form">
    <div class="askpop-ic">◎</div>
    <p>Password di coppia</p>
    <small>Serve una volta sola su questo telefono: con questa si cifra il backup, che resta illeggibile a chiunque altro.</small>
    <input type="password" id="bk-pw" class="bk-pw" autocomplete="current-password" placeholder="Password">
    <small class="bk-err" id="bk-err"></small>
    <div class="askpop-acts"><button type="button" id="bk-cancel">Annulla</button><button class="ok" id="bk-ok">Attiva</button></div>
  </form>
</div>
<input type="file" id="bk-file" hidden>
<div class="askpop" id="askpop" hidden>
  <div class="askpop-card">
    <div class="askpop-ic">◎</div>
    <p id="askpop-tx"></p>
    <small id="askpop-sub"></small>
    <div class="askpop-acts">
      <button class="ok" id="askpop-ok">Concedi</button>
      <button id="askpop-no">No</button>
    </div>
    <button class="askpop-later" id="askpop-later">Più tardi</button>
  </div>
</div>

<div class="lock" id="lock" hidden>
  <svg class="logo whole" width="64" height="64" viewBox="0 0 100 100">${HALVES(true, true)}</svg>
  <p>SyncAgent è bloccata</p>
  <button class="lock-btn" id="lock-go">Sblocca con Face ID</button>
  <button class="lock-alt" id="lock-alt">Usa la password</button>
  <button class="lock-alt" id="lock-back">Torna indietro</button>
  <form class="lock-pw" id="lock-pw" hidden>
    <input class="field" id="lock-input" type="password" placeholder="Password" autocomplete="current-password">
    <button class="lock-btn">Entra</button>
  </form>
  <div class="lock-err" id="lock-err"></div>
</div>

<div class="avt" id="avt" hidden>
  <video id="avt-v" playsinline muted autoplay></video>
  <div class="avt-top"><b>Prova microfono e video</b><span id="avt-st">Parla: la barra deve muoversi</span></div>
  <div class="avt-bot">
    <div class="avt-mic"><span>Microfono</span><div class="avt-lvl"><i id="avt-lvl"></i></div></div>
    <div class="avt-btns"><button id="avt-flip">Gira</button><button class="avt-x" id="avt-x">Chiudi</button></div>
  </div>
</div>

<div class="call" id="call" hidden>
  <video id="call-remote" playsinline autoplay></video>
  <video id="call-local" playsinline autoplay muted hidden></video>
  <div class="call-mid"><div class="call-sym">((·))</div><div class="call-st" id="call-st"></div></div>
  <div class="call-in" id="call-in">
    <button class="call-no" id="call-no">Rifiuta</button>
    <button class="call-yes" id="call-yes-a">Rispondi</button>
    <button class="call-yes" id="call-yes-v">Con video</button>
  </div>
  <div class="call-ctl" id="call-ctl" hidden>
    <button id="call-mic">Microfono</button>
    <button id="call-cam">Video</button>
    <button id="call-flip">Gira</button>
    <button id="call-ser">🥃 Serata</button>
    <button id="call-cine">🎬 Cinema</button>
    <button class="call-no" id="call-end">Chiudi</button>
  </div>
</div>

<div class="cap" id="cap" hidden>
  <div class="cap-box">
    <div class="cap-head"><b>◷ Time capsule</b><span id="cap-left"></span></div>
    <p class="cap-q" id="cap-q"></p>
    <textarea id="cap-text" rows="5" maxlength="2000" placeholder="Scrivi qui. Nessuno lo leggerà prima del Wrapped, nemmeno tu."></textarea>
    <div class="cap-label">Spazio libero · se vuoi</div>
    <textarea id="cap-note" rows="3" maxlength="2000" placeholder="Quello che vuoi: un pensiero, un ricordo, una dedica…"></textarea>
    <div class="cap-label">Come ti senti</div>
    <div class="cap-moods" id="cap-moods"><button data-m="felice" style="--mc:#f2c94c" aria-label="Felice">😊</button><button data-m="innamorato" style="--mc:#e9675f" aria-label="Innamorato/a">🥰</button><button data-m="sereno" style="--mc:#6fcf97" aria-label="Sereno/a">😌</button><button data-m="stanco" style="--mc:#9aa0a6" aria-label="Stanco/a">😴</button><button data-m="nostalgico" style="--mc:#bb86fc" aria-label="Nostalgico/a">🥹</button><button data-m="ansia" style="--mc:#f2994a" aria-label="In ansia">😰</button><button data-m="triste" style="--mc:#56ccf2" aria-label="Triste">😢</button><button data-m="arrabbiato" style="--mc:#eb5757" aria-label="Arrabbiato/a">😠</button></div>
    <button class="cap-add" id="cap-music"><img alt="" hidden><span></span></button>
    <button class="cap-add" id="cap-photo"><img alt="" hidden><span></span></button>
    <input type="file" id="cap-file" accept="image/*" hidden>
    <div class="cap-btns"><button id="cap-later">Più tardi</button><button class="cap-go" id="cap-save">Sigilla</button></div>
  </div>
</div>

<div class="wr" id="wr" hidden>
  <div class="wr-dots" id="wr-dots"></div>
  <button class="wr-x" id="wr-x" aria-label="Chiudi">✕</button>
  <div class="wr-slide" id="wr-slide"></div>
</div>

<section class="screen" id="s-chat">
  <header>
    <div class="left">
      <button class="toggle" id="b-toggle" aria-label="Disponibilità">
        <span class="knob"></span><span id="toggle-label">OFF</span>
      </button>
      <button class="cap-dot" id="b-capdot" aria-label="Time capsule" hidden>◷<i></i></button>
      <button class="panic" id="b-panic" aria-label="Cancella la chat da questo dispositivo">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>
      </button>
    </div>
    <button id="b-menu" aria-label="Menu">
      <svg class="logo" id="logo-chat" width="38" height="38" viewBox="0 0 100 100">${HALVES(false, false)}</svg>
    </button>
    <div class="other">
      <b id="other-name"></b>
      <span id="other-avail">non disponibile</span>
      <span><i class="dot" id="other-dot"></i><span id="other-online">offline</span></span>
    </div>
  </header>

  <div class="nudge-pop" id="nudge-pop" hidden><div class="np-dots"><i></i><i></i></div><b>Ti sto pensando</b><span id="np-who"></span></div>
  <div class="menu" id="menu" hidden>
    <button id="b-nudge">Ti penso</button>
    <button id="b-call">Chiama</button>
    <button id="b-vcall">Videochiama</button>
    <button id="b-avtest">Prova microfono e video</button>
    <button id="b-dice">🎮 Games</button>
    <button id="b-cap">Time capsule</button>
    <button id="b-oggi">☀️ Oggi</button>
    <button id="b-lists">☰ Liste</button>
    <button id="b-wrapped" hidden>Wrapped</button>
    <button id="b-st-new">Nuova storia</button>
    <button id="b-st-view" hidden>Guarda le storie</button>
    <button id="b-st-mine" hidden>Le mie storie</button>
    <button id="b-lock">Face ID: off</button>
    <button id="b-push">Notifiche</button>
    <button id="b-refresh">Aggiorna</button>
    <button class="danger" id="b-split">Dividi il cervello</button>
  </div>

  <main>
    <div id="empty"></div>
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
        <button id="a-edit">Modifica</button>
        <button id="a-save">Salva</button>
        <button id="a-copy">Copia</button>
        <button id="a-del" class="danger">Elimina</button>
      </div>
    </div>
  </div>

  <div class="sheet" id="pick" hidden>
    <div class="sheet-card">
      <div class="pick-title" id="pick-title"></div>
      <div class="actions" id="pick-actions"></div>
    </div>
  </div>

  <footer>
    <div class="replying editing" id="editing" hidden>
      <div><b>Modifica il messaggio</b><span id="editing-text"></span></div>
      <button id="b-unedit" aria-label="Annulla modifica">✕</button>
    </div>
    <div class="replying" id="replying" hidden>
      <div><b id="replying-who">Rispondi a</b><span id="replying-text"></span></div>
      <button id="b-unreply" aria-label="Annulla risposta">✕</button>
    </div>
    <div class="chip" id="chip" hidden>
      <span id="chip-name"></span>
      <button id="b-unattach" aria-label="Rimuovi allegato">✕</button>
    </div>
    <div class="row">
      <button class="icon" id="b-attach" aria-label="Allega file">＋</button>
      <button class="icon once" id="b-once" aria-label="Istantanea"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v4.5l3 2"/></svg></button>
      <button class="icon gif" id="b-gif" aria-label="GIF" hidden>GIF</button>
      <input type="file" id="file" multiple hidden>
      <input type="file" id="once-cam" accept="image/*,video/*" capture="environment" hidden>
      <input type="file" id="once-lib" accept="image/*,video/*" hidden>
      <textarea id="input" rows="1" placeholder="Scrivi…" enterkeyhint="enter"></textarea>
      <button class="icon send" id="b-send" aria-label="Invia">↑</button>
    </div>
    <div class="rec" id="rec" hidden>
      <button class="icon" id="rec-cancel" aria-label="Annulla vocale">✕</button>
      <div class="rec-body"><i class="rec-dot"></i><span id="rec-time">0:00</span><span class="rec-wave" id="rec-wave"></span></div>
      <button class="rec-once" id="rec-once" aria-label="Si ascolta una volta">1×</button>
      <button class="icon send" id="rec-send" aria-label="Invia vocale">↑</button>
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
  myOn: false, otherOn: false, otherOnline: false, otherSeen: null,
  pendingFile: null, sending: false, replyTo: null, sheetFor: null,
  disguised: false, unlocked: false,
  editing: null, otherTyping: false, names: { me: '', other: '' },
  pendingOnce: false, stories: new Map(),
};

/* ---------- nomi: due parti di cervello opposte e complementari, scelte a caso ----------
   Cambiano ogni volta che si apre la chat. Il primo nome tocca a una metà, il secondo all'altra. */
const PAIRS = [
  ['Emisfero sinistro', 'Emisfero destro'],
  ['Area di Broca', 'Area di Wernicke'],
  ['Corteccia motoria', 'Corteccia sensoriale'],
  ['Materia grigia', 'Materia bianca'],
  ['Lobo frontale', 'Lobo occipitale'],
  ['Cervello', 'Cervelletto'],
  ['Talamo', 'Ipotalamo'],
  ['Assone', 'Dendrite'],
  ['Amigdala', 'Corteccia prefrontale'],
  ['Ippocampo', 'Neocorteccia'],
];
let lastPair = -1;
function pickNames() {
  let i = Math.floor(Math.random() * PAIRS.length);
  if (i === lastPair) i = (i + 1) % PAIRS.length;
  lastPair = i;
  const [x, y] = Math.random() < 0.5 ? PAIRS[i] : [...PAIRS[i]].reverse();
  state.names = { me: x, other: y };
  if ($('#other-name')) $('#other-name').textContent = y;
  state.nodes.forEach((el, id) => { const m = state.messages.get(id); if (m) updateQuote(el, m); });
  if (state.replyTo) setReply(state.replyTo, false);
}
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

    // avvio veloce: se questo dispositivo ricorda già il cervello, si entra subito
    // e il controllo col server si fa intanto, senza far aspettare
    let last = null;
    try { last = JSON.parse(localStorage.getItem('hb-brain') || 'null'); } catch { /* niente */ }
    const check = sb.from('members').select('side, brains(*)')
      .eq('user_id', state.uid).order('created_at', { ascending: false }).limit(1);
    if (last?.uid === state.uid && last.brain?.id) {
      enterBrain(last.brain, last.side);
      check.then(({ data: rows, error }) => {
        if (error) return;
        const row = rows?.[0];
        if (!row?.brains) return dissolved('Il cervello non esiste più.');
        if (row.brains.id !== state.brain?.id) return location.reload();
        rememberBrain(row.brains, row.side);
        if (row.brains.half_b && !state.brain.half_b) { state.brain = row.brains; startChat(); }
        else state.brain = row.brains;
      });
      return;
    }
    const { data: rows, error } = await check;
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
  // su questo dispositivo resta l'impronta della password (non la password): serve a rientrare da soli se la sessione si perde
  try { localStorage.setItem('hb-key', JSON.stringify({ h: hash, s: data.side })); } catch { /* niente memoria */ }
  enterBrain(data.brain, data.side);
}

/* ---------- sessione: se il telefono la perde (app ferma a lungo in secondo piano), si rientra da soli ---------- */
let recovering = null;
async function ensureAuth() {
  if (!sb || !state.brain) return true;
  let { data: { session } } = await sb.auth.getSession();
  if (session && session.expires_at * 1000 - Date.now() < 60_000) {
    const r = await sb.auth.refreshSession();
    session = r.data?.session || null;
  }
  if (session && session.user.id === state.uid) return true;
  return recoverSession();
}
function recoverSession() {
  return recovering ||= (async () => {
    try {
      let { data: { session } } = await sb.auth.getSession();
      if (!session) {
        const { data, error } = await sb.auth.signInAnonymously();
        if (error) throw error;
        session = data.session;
      }
      state.uid = session.user.id;
      let key = null;
      try { key = JSON.parse(localStorage.getItem('hb-key') || 'null'); } catch { /* niente */ }
      // questa identità fa già parte del cervello? allora basta così
      const { data: rows } = await sb.from('members').select('side').eq('user_id', state.uid).eq('brain_id', state.brain.id).limit(1);
      if (!rows?.length) {
        if (!key) throw new Error('nessuna impronta salvata');
        const { error } = await sb.rpc('enter_brain', { p_hash: key.h, p_side: key.s || state.side });
        if (error) throw error;
      }
      await Promise.all([loadMessages(), loadReactions(), loadStatus()]);
      renderMessages();
      resubscribe();
      return true;
    } catch (e) {
      console.error(e);
      // ultima strada: rimettere la password a mano
      show('s-intro');
      $('#intro-err').textContent = 'La connessione si è interrotta: inserisci di nuovo la password per rientrare.';
      return false;
    } finally { recovering = null; }
  })();
}
if (sb) sb.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' && state.brain) setTimeout(() => recoverSession(), 0);
});

// errori del server in italiano e in parole semplici
function errIt(e) {
  const m = String(e?.message || e || '');
  if (/row-level security|JWT|not authenticated|401|42501/i.test(m) || e?.code === '42501') return 'la connessione si era interrotta, riprova';
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(m)) return 'niente rete in questo momento';
  if (/too large|Payload|413/i.test(m)) return 'il file è troppo grande';
  if (m === 'bk-key') return 'la password di coppia non apre questo backup';
  if (/Messaggio non (modificabile|eliminabile)/.test(m)) return 'il messaggio non c\'è più';
  return m.length > 80 ? 'errore del server' : m;
}
const authError = e => e?.code === '42501' || /row-level security|JWT|not authenticated/i.test(String(e?.message || ''));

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
    state.bkPw = pw;
    await enter(hash);
    $('#pw').value = '';
  } catch (e2) { err('#intro-err', e2); }
  finally { $('#b-enter').disabled = false; }
};

/* ---------- cervello ---------- */
function rememberBrain(brain, side) {
  try { localStorage.setItem('hb-brain', JSON.stringify({ uid: state.uid, brain, side })); } catch { /* niente memoria */ }
}

function enterBrain(brain, side) {
  // appena entrati con la password: si prepara la chiave del backup (e si propone il ripristino)
  if (state.bkPw) { const pw = state.bkPw; state.bkPw = null; setTimeout(() => bkFromPassword(pw, brain.id, true).catch(console.error), 1500); }
  state.brain = brain;
  state.side = side;
  rememberBrain(brain, side);
  subscribe();
  if (brain.half_b) startChat();
  else show('s-wait');
}

function subscribe() {
  const id = state.brain.id;
  const ch = sb.channel('brain:' + id, { config: { presence: { key: state.uid } } });

  ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (payload?.side && payload.side !== state.side) setTyping(!!payload.on);
    })
    .on('broadcast', { event: 'oggi' }, ({ payload }) => ogRemote(payload))
    .on('broadcast', { event: 'cine' }, ({ payload }) => cineRemote(payload))
    .on('broadcast', { event: 'attimo' }, ({ payload }) => attRemote(payload))
    .on('broadcast', { event: 'wrapped' }, ({ payload }) => wrRemote(payload))
    .on('broadcast', { event: 'fave' }, ({ payload }) => {
      if (payload?.id && payload.side && payload.side !== state.side) favPop(payload.id);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lists', filter: `brain_id=eq.${id}` }, p => lsRemote('lists', p))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items', filter: `brain_id=eq.${id}` }, p => lsRemote('list_items', p))
    .on('presence', { event: 'sync' }, () => {
      // online se almeno un dispositivo dell'altra metà ha l'app aperta
      state.otherOnline = Object.values(ch.presenceState()).flat()
        .some(p => p.side && p.side !== state.side);
      renderHeader();
      fkPeerLater();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'brains', filter: `id=eq.${id}` }, p => {
      const waiting = !state.brain.half_b;
      state.brain = p.new;
      if (waiting && p.new.half_b) startChat();
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'brains' }, p => {
      if (p.old?.id === state.brain?.id) dissolved('Il cervello è stato diviso.');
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
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stories', filter: `brain_id=eq.${id}` }, p => setStory(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'stories', filter: `brain_id=eq.${id}` }, p => setStory(p.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'stories' }, p => {
      if (p.old?.id && state.stories.delete(p.old.id)) renderStoryRing();
    })
    .on('broadcast', { event: 'call' }, callBroadcast)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'calls', filter: `brain_id=eq.${id}` }, p => callRow(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'calls', filter: `brain_id=eq.${id}` }, p => callRow(p.new))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'half_status', filter: `brain_id=eq.${id}` }, onStatus)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'half_status', filter: `brain_id=eq.${id}` }, onStatus)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'drink_sessions', filter: `brain_id=eq.${id}` }, p => p.new && serRemote(p.new))
    .subscribe(async s => {
      if (s === 'SUBSCRIBED' && document.visibilityState === 'visible') await trackMe();
    });

  state.channel = ch;
}

function onMsg(p) {
  if (isCleared(p.new)) return;
  if (p.eventType === 'INSERT' && p.new.nudge && !isMine(p.new) && !state.messages.has(p.new.id)) feelNudge();
  if (p.eventType === 'INSERT' && !isMine(p.new) && state.otherTyping) setTyping(false);
  if (p.eventType === 'UPDATE' && p.new.once && !state.disguised) {
    const was = state.messages.get(p.new.id);
    if (isMine(p.new) && p.new.replay_req_at && p.new.replay_req_at !== was?.replay_req_at) {
      navigator.vibrate?.([40, 60, 40]);
      state.messages.set(p.new.id, p.new);
      showAskPop(p.new);
    }
    if (!isMine(p.new) && (p.new.replays || 0) > (was?.replays || 0)) {
      navigator.vibrate?.(30);
      state.messages.set(p.new.id, p.new);
      showGrantPop(p.new);
    }
  }
  if (p.eventType === 'UPDATE' && isMine(p.new) && p.new.faved_at && p.new.faved_at !== state.messages.get(p.new.id)?.faved_at) favPop(p.new.id);
  state.messages.set(p.new.id, p.new);
  archive(p.new);
  if (p.new.edited_at) arcEdited(p.new);
  if (fake.running) setTimeout(() => fkPeer(false), ri(1500, 4000));
  renderMessages();
  markRead();
  if (st.list && p.new.story_id) stInfo();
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

// Rete di sicurezza: con la chat aperta, ogni 20 secondi si controlla il server (il resto arriva in tempo reale).
setInterval(async () => {
  if (document.visibilityState !== 'visible' || !state.brain?.half_b) return;
  if (!$('#s-chat').classList.contains('active')) return;
  await Promise.all([loadMessages(), loadReactions(), loadStories()]);
  renderMessages();
  markRead();
}, 20000);

function onStatus(p) {
  if (p.new.side === state.side) state.myOn = p.new.available;
  else { state.otherOn = p.new.available; state.otherSeen = p.new.seen_at || state.otherSeen; }
  renderHeader();
}

// "visto X min fa": ogni metà segna la propria presenza mentre l'app è aperta
function touchSeen() {
  if (state.brain?.half_b && document.visibilityState === 'visible') {
    sb.rpc('touch_seen', { p_brain: state.brain.id }).then(({ error }) => { if (error) console.error(error); });
  }
}
setInterval(touchSeen, 30_000);

async function startChat() {
  $('#b-gif').hidden = !CFG.giphy;
  await Promise.all([loadStatus(), loadMessages(), loadReactions(), loadStories()]);
  if (!state.myOn && !state.unlocked) showFake(); else openChat();
  renderHeader();
  renderMessages(true);
  markRead();
  cleanup();
  if (state.myOn) ensurePush(false).catch(console.error);   // rinnova l'iscrizione senza chiedere
  touchSeen();
  arcInit().catch(console.error);
  bkSoon(4000);
  callCheck().catch(console.error);
  capCheck(true).catch(console.error);
}
setInterval(() => { if (document.visibilityState === 'visible') bkSoon(0); }, 20 * 60e3);

async function loadStatus() {
  const { data } = await sb.from('half_status').select('*').eq('brain_id', state.brain.id);
  state.myOn = !!data?.find(s => s.side === state.side)?.available;
  state.otherOn = !!data?.find(s => s.side !== state.side)?.available;
  state.otherSeen = data?.find(s => s.side !== state.side)?.seen_at || null;
}

async function loadMessages() {
  const { data, error } = await sb.from('messages').select('*')
    .eq('brain_id', state.brain.id).order('created_at');
  if (error) return console.error(error);
  state.messages = new Map(data.filter(m => !isCleared(m)).map(m => [m.id, m]));
  for (const m of state.messages.values()) archive(m);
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
  // il service worker deve poter ricambiare il "Ti penso" dalla notifica anche ad app chiusa
  navigator.serviceWorker.ready.then(r => r.active?.postMessage({ t: 'cfg', url: CFG.url, key: CFG.key })).catch(() => {});
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - b64.length % 4) % 4);
  const s = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// ask = true solo dentro un tocco dell'utente: iOS chiede il permesso solo così
// fresh = true: si butta l'iscrizione vecchia e se ne fa una nuova (quando si passa a ON)
async function ensurePush(ask, fresh = false) {
  if (!pushSupported || !state.brain) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'default') {
    if (!ask) return 'default';
    const p = await Notification.requestPermission();
    if (p !== 'granted') return p;
  }
  const reg = swReg || await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // un'iscrizione che il server ha scartato (scaduta o rifiutata da Google/Apple) va rifatta da capo
  if (sub && !fresh) {
    const { data: ok, error: ce } = await sb.rpc('push_sub_ok', { p_endpoint: sub.endpoint });
    if (!ce && ok === false) fresh = true;
  }
  if (sub && fresh) { await sub.unsubscribe().catch(() => {}); sub = null; }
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

// stato delle notifiche su questo telefono, visibile nel menu
async function pushState() {
  if (!pushSupported) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'default';
  try {
    const reg = swReg || await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return 'nosub';
    const { data: ok } = await sb.rpc('push_sub_ok', { p_endpoint: sub.endpoint });
    return ok === false ? 'nosub' : 'ok';
  } catch { return 'nosub'; }
}
async function pushLabel() {
  const st = await pushState();
  $('#b-push').textContent = { ok: 'Notifiche: attive', denied: 'Notifiche: bloccate', unsupported: 'Notifiche: non disponibili' }[st] || 'Notifiche: da attivare';
  $('#b-push').classList.toggle('warn', st !== 'ok');
}
$('#b-menu').addEventListener('click', () => { pushLabel(); });
$('#b-push').onclick = async () => {
  $('#menu').hidden = true;
  const android = /android/i.test(navigator.userAgent);
  let r;
  try { r = await ensurePush(true, true); }
  catch (e) { console.error(e); return pickMenu('Notifiche non attivate · ' + errIt(e), [['Riprova', () => $('#b-push').click()], ['Chiudi', null, 'dim']]); }
  if (r === 'granted') { note('Notifiche attive su questo telefono ✓'); return pushLabel(); }
  const how = r === 'denied'
    ? (android ? 'Sono bloccate: tieni premuta l\'icona di halfbrain › Info app › Notifiche › consenti. Se l\'hai aperta da Chrome: ⋮ › Impostazioni › Impostazioni sito › Notifiche.'
               : 'Sono bloccate: Impostazioni dell\'iPhone › Notifiche › halfbrain › Consenti notifiche.')
    : r === 'unsupported' ? 'Su iPhone arrivano solo se apri halfbrain dall\'icona sulla schermata Home.'
    : 'La richiesta è stata chiusa senza scegliere: tocca di nuovo e scegli Consenti.';
  pickMenu(how, [['Riprova', () => $('#b-push').click()], ['Chiudi', null, 'dim']]);
};

function pushHint(result) {
  if (result === 'unsupported') note('Notifiche: su iPhone apri halfbrain dalla schermata Home');
  else if (result === 'denied') note('Notifiche bloccate: riattivale dalle impostazioni del telefono');
}

/* ---------- on/off e intestazione ---------- */
$('#b-toggle').onclick = async () => {
  state.myOn = !state.myOn;
  renderHeader();
  navigator.vibrate?.(10);
  if (state.myOn) ensurePush(true, true).then(pushHint).catch(e => { console.error(e); note('Notifiche non attivate: ' + errIt(e)); });
  const { error } = await sb.rpc('set_available', { p_brain: state.brain.id, p_on: state.myOn });
  if (error) { state.myOn = !state.myOn; renderHeader(); console.error(error); }
};

function renderHeader() {
  $('#b-toggle').classList.toggle('on', state.myOn);
  $('#toggle-label').textContent = state.myOn ? 'ON' : 'OFF';
  setLogo($('#logo-chat'), state.myOn, state.otherOn);
  $('#other-avail').textContent = state.otherOn ? 'disponibile' : 'non disponibile';
  $('#other-online').textContent = state.otherTyping ? 'sta scrivendo…' : state.otherOnline ? 'online'
    : state.otherSeen ? 'visto ' + fmtAgo(state.otherSeen) : 'offline';
  $('#other-dot').classList.toggle('online', state.otherOnline);
  liveIcon();
  updateBadge();
}

/* ---------- icona viva (Chrome) e pallino dei non letti (iPhone) ---------- */
// L'icona della scheda mostra sempre le due metà; numero e pallino solo quando sei su ON.
let favLink = null;
function liveIcon() {
  const on = '#e9675f', off = '#34313b';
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
    ? [...state.messages.values()].filter(m => !isMine(m) && !m.read_at && !isExpired(m) && !isCleared(m)).length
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
    img.onclick = () => viewLater(m.gif_url, null);
    img.onload = () => { if (el === $('#list').lastElementChild) scrollToBottom(); };
    el.append(img);
  }
  if (m.nudge || m.call) {
    el.className = 'msg nudge ' + (m.call ? 'callmsg ' : '') + (isMine(m) ? 'mine' : 'theirs');
    const t = document.createElement('div');
    t.className = 'nudge-line';
    el.append(t);
    return el;
  }
  if (m.once) {
    const b = document.createElement('div');
    b.className = 'once-card';
    b.setAttribute('role', 'button');
    b.innerHTML = '<span class="ic"></span><span class="tx"></span>';
    b.onclick = () => { const cur = state.messages.get(m.id); if (cur) onceTap(cur); };
    const acts = document.createElement('div');
    acts.className = 'once-acts';
    acts.hidden = true;
    acts.innerHTML = '<button class="ok">Concedi</button><button class="no">No</button>';
    acts.querySelector('.ok').onclick = e => { e.stopPropagation(); replayAnswer(m.id, true); };
    acts.querySelector('.no').onclick = e => { e.stopPropagation(); replayAnswer(m.id, false); };
    el.append(b, acts);
  } else if (m.file_path && (m.file_type || '').startsWith('audio/')) {
    el.append(voiceEl(m));
  } else if (m.file_path) {
    if ((m.file_type || '').startsWith('image/')) {
      const img = document.createElement('img');
      img.className = 'shot';
      img.alt = m.file_name || 'immagine';
      img.onclick = () => viewLater(img.src, () => download(m));
      img.onload = () => { if (el === $('#list').lastElementChild) scrollToBottom(); };
      mediaUrl(m).then(u => { if (u) img.src = u; });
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
  if (diceInvite(m)) {
    el.classList.add('dicemsg');
    el.append(diceCard(m));
  } else if (ynInvite(m)) {
    el.classList.add('dicemsg');
    el.append(ynCard(m));
  } else if (serInvite(m)) {
    el.classList.add('dicemsg');
    el.append(serCard(m));
  } else if (quizInvite(m)) {
    el.classList.add('dicemsg');
    el.append(quizCard(m));
  } else if (cineInvite(m)) {
    el.classList.add('dicemsg');
    el.append(cineCard(m));
  } else if (m.body) {
    const t = document.createElement('div');
    t.className = 'bubble' + (m.game?.k === 'dice' ? ' dice-res' : '');
    t.textContent = m.body;
    el.append(t);
    if (m.game?.act === 'ask' && !isMine(m)) el.append(diceAskActs(m));
  }
  const reacts = document.createElement('div');
  reacts.className = 'reacts';
  reacts.hidden = true;
  reacts.onclick = () => openSheet(m.id);
  el.append(reacts);

  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.innerHTML = '<span class="fav" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg></span><span class="fuse" hidden><i></i></span><span class="lbl"></span>';
  el.append(meta);
  return el;
}

/* Breve anteprima di un messaggio, per le citazioni */
function snippet(m) {
  if (!m || isExpired(m)) return null;
  if (m.once) return 'Istantanea';
  if (m.nudge) return 'Pensiero';
  if (m.call) return m.call === 'video' ? 'Videochiamata persa' : 'Chiamata persa';
  if ((m.file_type || '').startsWith('audio/')) return 'Vocale';
  if (m.body) return m.body.length > 90 ? m.body.slice(0, 90) + '…' : m.body;
  if (m.gif_url) return 'GIF';
  if (m.file_path) return (m.file_type || '').startsWith('image/') ? 'Foto' : (m.file_name || 'File');
  return '';
}

function updateQuote(el, m) {
  const q = el.querySelector('.quote');
  if (m.story_quote && !m.reply_to) {
    q.hidden = false;
    q.classList.remove('gone');
    q.classList.add('st');
    q.innerHTML = '<b></b><span></span>';
    const whose = isMine(m) ? state.names.other : state.names.me;
    q.firstChild.textContent = (m.story_react ? 'Reazione alla storia di ' : 'Storia di ') + whose;
    q.lastChild.textContent = m.story_quote;
    el.classList.toggle('st-react', !!m.story_react);
    return;
  }
  if (!m.reply_to && !el.dataset.replyTo) { q.hidden = true; return; }
  if (m.reply_to) el.dataset.replyTo = m.reply_to;
  const orig = state.messages.get(el.dataset.replyTo);
  const text = m.reply_to ? snippet(orig) : null;
  const who = orig ? (isMine(orig) ? state.names.me : state.names.other) : '';
  q.hidden = false;
  q.classList.toggle('gone', text == null);
  q.innerHTML = '<b></b><span></span>';
  q.firstChild.textContent = text == null ? '' : who;
  q.lastChild.textContent = text == null ? 'Messaggio sparito' : text;
}

function updateReacts(el, m) {
  const box = el.querySelector('.reacts');
  if (!box) return;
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
  if (m.nudge || m.call) return updateNudge(el, m);
  updateQuote(el, m);
  if (m.once) updateOnce(el, m);
  if (diceInvite(m)) diceCardPaint(el, m);
  if (ynInvite(m)) ynCardPaint(el, m);
  if (quizInvite(m)) quizCardPaint(el, m);
  if (m.game?.act === 'ask') diceAskPaint(el, m);
  updateReacts(el, m);
  const bubble = el.querySelector('.bubble');
  if (bubble && m.body && bubble.textContent !== m.body) bubble.textContent = m.body;
  const ed = m.edited_at ? 'modificato · ' : '';
  const lbl = el.querySelector('.lbl');
  const fuse = el.querySelector('.fuse');
  const fav = el.querySelector('.fav');
  if (fav) fav.hidden = !(isMine(m) && m.faved_at);
  if (m.read_at) {
    const left = TTL_MS - (Date.now() - Date.parse(m.read_at));
    const frac = Math.max(0, left / TTL_MS);
    fuse.hidden = false;
    fuse.firstChild.style.width = (frac * 100).toFixed(1) + '%';
    lbl.textContent = ed + (isMine(m) ? 'letto · ' : '') + 'sparisce tra ' + fmtLeft(left);
    el.style.opacity = (0.35 + 0.65 * frac).toFixed(2);
  } else {
    fuse.hidden = true;
    lbl.textContent = ed + (isMine(m) ? 'inviato · ' + fmtTime(m.created_at) : fmtTime(m.created_at));
    el.style.opacity = 1;
  }
}

async function markRead() {
  if (document.visibilityState !== 'visible' || !$('#s-chat').classList.contains('active')) return;
  if (!$('#lock').hidden) return;
  const ids = [...state.messages.values()].filter(m => !isMine(m) && !m.read_at && !(m.once && !m.opened_at)).map(m => m.id);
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
input.addEventListener('input', () => {
  autoGrow();
  sendIcon();
  if (state.editing) return;
  if (input.value.trim()) sendTyping(); else stopTyping();
});

/* ---------- "sta scrivendo": un segnale leggero sul canale in tempo reale, niente sul database ---------- */
let typingSentAt = 0, typingTimer = null;
function sendTyping() {
  const now = Date.now();
  if (!state.channel || now - typingSentAt < 2500) return;
  typingSentAt = now;
  state.channel.send({ type: 'broadcast', event: 'typing', payload: { side: state.side, on: true } }).catch(() => {});
}
function stopTyping() {
  if (!typingSentAt) return;
  typingSentAt = 0;
  state.channel?.send({ type: 'broadcast', event: 'typing', payload: { side: state.side, on: false } }).catch(() => {});
}
function setTyping(on) {
  clearTimeout(typingTimer);
  state.otherTyping = on;
  if (on) typingTimer = setTimeout(() => setTyping(false), 6000);   // se il segnale si perde, sparisce da solo
  let el = $('#typing');
  if (!el) {
    el = document.createElement('div');
    el.id = 'typing';
    el.className = 'msg theirs';
    el.innerHTML = '<div class="bubble dots"><i></i><i></i><i></i></div>';
    $('#list').append(el);
  }
  const list = $('#list');
  const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 90;
  if (on && el !== list.lastElementChild) list.append(el);
  el.hidden = !on;
  if (on && nearBottom) scrollToBottom();
  renderHeader();
}
input.addEventListener('focus', () => { closeGifs(); setTimeout(scrollToBottom, 300); });
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) {
    e.preventDefault(); send();
  }
});

$('#b-attach').onclick = () => $('#file').click();
// si possono scegliere più file insieme: partono uno dopo l'altro, il testo va col primo
state.fileQueue = [];
$('#file').onchange = () => {
  const all = [...$('#file').files];
  $('#file').value = '';
  if (!all.length) return;
  const ok = all.filter(f => f.size <= MAX_FILE);
  if (!ok.length) return note('File troppo grande (max 25 MB)');
  state.pendingFile = ok[0];
  state.fileQueue = ok.slice(1);
  state.pendingOnce = false;
  const tot = ok.reduce((n, f) => n + f.size, 0);
  const pics = ok.every(f => (f.type || '').startsWith('image/'));
  $('#chip-name').textContent = ok.length === 1 ? `${ok[0].name} · ${fmtSize(tot)}`
    : `${ok.length} ${pics ? 'foto' : 'file'} · ${fmtSize(tot)}` + (ok.length < all.length ? ` (${all.length - ok.length} oltre 25 MB esclusi)` : '');
  $('#chip').hidden = false;
  sendIcon();
};
$('#b-unattach').onclick = () => { state.pendingFile = null; state.fileQueue = []; state.pendingOnce = false; $('#chip').hidden = true; sendIcon(); };
function note(text) {
  $('#chip-name').textContent = text;
  $('#chip').hidden = false;
  setTimeout(() => { if (!state.pendingFile) $('#chip').hidden = true; }, 2500);
}

// il pulsante di invio non deve chiudere la tastiera
$('#b-send').addEventListener('pointerdown', e => e.preventDefault());
$('#b-send').onclick = () => {
  if (micMode()) return recStart();
  send();
};

async function send(extra = {}) {
  if (state.editing && !extra.gif_url) return saveEdit();
  let sentOk = false;
  const text = extra.gif_url ? '' : input.value.trim();
  const file = extra.gif_url ? null : state.pendingFile;
  if ((!text && !file && !extra.gif_url) || state.sending) return;
  state.sending = true;
  $('#b-send').disabled = true;
  $('#b-send').textContent = file ? '…' : '↑';

  try {
    await ensureAuth();
    let fields = { ...extra };
    if (file) {
      const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
      const path = `${state.brain.id}/${crypto.randomUUID()}-${safe}`;
      const { error } = await sb.storage.from('files')
        .upload(path, file, { contentType: file.type || 'application/octet-stream' });
      if (error) throw error;
      fields = { ...fields, file_path: path, file_name: file.name, file_type: file.type || null, file_size: file.size };
      if (state.pendingOnce) fields.once = true;
    }
    if (state.replyTo && state.messages.has(state.replyTo)) fields.reply_to = state.replyTo;
    const insert = () => sb.from('messages')
      .insert({ brain_id: state.brain.id, body: text || null, ...fields })
      .select().single();
    let { data, error } = await insert();
    // sessione persa a metà strada: si rientra e si riprova una volta, senza far perdere il messaggio
    if (error && authError(error) && await recoverSession()) ({ data, error } = await insert());
    if (error) throw error;

    state.messages.set(data.id, data);
    archive(data);
    stopTyping();
    setReply(null);
    if (!extra.gif_url) {
      input.value = '';
      autoGrow();
      state.pendingFile = null;
      state.pendingOnce = false;
      $('#chip').hidden = true;
    }
    renderMessages(true);
    sentOk = true;
  } catch (e) {
    note('Invio non riuscito: ' + errIt(e) + (state.fileQueue?.length ? ` · ${state.fileQueue.length} non inviati` : ''));
    state.fileQueue = [];
    console.error(e);
  } finally {
    state.sending = false;
    $('#b-send').disabled = false;
    $('#b-send').textContent = '↑';
    $('#b-send').dataset.mic = '';
    sendIcon();
  }
  // gli altri file scelti insieme partono subito dopo
  if (sentOk && !extra.gif_url && state.fileQueue?.length) {
    state.pendingFile = state.fileQueue.shift();
    $('#chip-name').textContent = `Invio… ancora ${state.fileQueue.length + 1}`;
    $('#chip').hidden = false;
    return send();
  }
}

// le foto già nell'archivio di questo dispositivo si mostrano da lì, senza riscaricarle dal server
const localUrls = new Map();
async function mediaUrl(m) {
  if (localUrls.has(m.id)) return localUrls.get(m.id);
  try {
    if (arc.running) await arc.running;
    const rec = arc.ids.has(m.id) ? await arcReq('readonly', st => st.get(m.id)) : null;
    if (rec?.data) {
      const u = URL.createObjectURL(new Blob([rec.data], { type: m.file_type || 'image/jpeg' }));
      localUrls.set(m.id, u);
      return u;
    }
  } catch (e) { console.error(e); }
  return signedUrl(m.file_path);
}
// I file sul server hanno nomi unici e non cambiano: si scaricano una volta sola e restano
// in una cache del telefono (Cache Storage). Così riaprire l'app o una storia non consuma traffico.
const MEDIA_CACHE = 'hb-media-v1';
const mediaPending = new Map();
async function cachedMedia(bucket, path) {
  const key = 'https://hb-media.local/' + bucket + '/' + path;
  const mem = bucket + ':' + path;
  if (state.urls.has(mem)) return state.urls.get(mem);
  if (mediaPending.has(mem)) return mediaPending.get(mem);
  const job = (async () => {
    let c = null;
    try { c = 'caches' in self ? await caches.open(MEDIA_CACHE) : null; } catch { c = null; }
    try {
      const hit = c && await c.match(key);
      if (hit) { const u = URL.createObjectURL(await hit.blob()); state.urls.set(mem, u); return u; }
    } catch (e) { console.error(e); }
    const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) return null;
    if (!c) { state.urls.set(mem, data.signedUrl); return data.signedUrl; }
    try {
      const res = await fetch(data.signedUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      c.put(key, new Response(blob, { headers: { 'content-type': blob.type || res.headers.get('content-type') || 'application/octet-stream' } }))
        .then(() => mediaPrune(c)).catch(() => {});
      const u = URL.createObjectURL(blob);
      state.urls.set(mem, u);
      return u;
    } catch (e) {
      console.error(e);
      state.urls.set(mem, data.signedUrl);
      return data.signedUrl;
    }
  })().finally(() => mediaPending.delete(mem));
  mediaPending.set(mem, job);
  return job;
}
// la cache tiene al massimo 400 file: i più vecchi escono per primi
let mediaPruneAt = 0;
async function mediaPrune(c) {
  if (Date.now() - mediaPruneAt < 60e3) return;
  mediaPruneAt = Date.now();
  const keys = await c.keys();
  if (keys.length > 400) await Promise.all(keys.slice(0, keys.length - 400).map(k => c.delete(k)));
}
function signedUrl(path) { return cachedMedia('files', path); }

async function download(m) {
  const { data, error } = await sb.storage.from('files')
    .createSignedUrl(m.file_path, 60, { download: m.file_name || true });
  if (error) return note('File non più disponibile');
  location.href = data.signedUrl;
}

/* ---------- visore: le immagini si aprono dentro l'app, senza scaricarle ---------- */
let viewTimer = null, viewSave = null;
// un tocco apre il visore; due tocchi rapidi restano il cuore sul messaggio
function viewLater(src, save) {
  clearTimeout(viewTimer);
  viewTimer = setTimeout(() => openViewer(src, save), 300);
}
let viewClose = null;
function openViewer(src, save, video = false, opts = {}) {
  if (!src) return;
  viewSave = save;
  viewClose = opts.onClose || null;
  $('#b-view-save').hidden = !save;
  $('#b-view-save').textContent = opts.label || 'Scarica';
  $('#viewer').classList.toggle('once', !!opts.once);
  const img = $('#viewer-img'), vid = $('#viewer-vid');
  $('#viewer').classList.toggle('vid', video);
  $('#viewer-stage').style.touchAction = video ? 'auto' : 'none';
  img.hidden = video; vid.hidden = !video;
  if (video) { img.removeAttribute('src'); vid.src = src; }
  else img.src = src;
  vzReset();
  $('#viewer').hidden = false;
  input.blur();
}
function closeViewer() {
  $('#viewer').hidden = true;
  $('#viewer-img').removeAttribute('src');
  const vid = $('#viewer-vid'); vid.pause(); vid.removeAttribute('src'); vid.load();
  $('#viewer').classList.remove('vid', 'once');
  viewSave = null;
  const c = viewClose; viewClose = null;
  if (c) c();
}
$('#b-view-close').onclick = closeViewer;
$('#b-view-save').onclick = () => { if (viewSave) viewSave(); };

/* ---------- "Ti penso": un pensiero senza parole ---------- */
let lastNudge = 0;
async function sendNudge(fromFake) {
  $('#menu').hidden = true;
  if (!state.brain?.half_b) return fromFake ? false : undefined;
  if (Date.now() - lastNudge < 8000) return fromFake ? 'wait' : note('Arrivato, aspetta un attimo prima del prossimo');
  lastNudge = Date.now();
  navigator.vibrate?.([30, 60, 30]);
  if (!fromFake) logoBeat();
  try {
    await ensureAuth();
    const { data, error } = await sb.from('messages').insert({ brain_id: state.brain.id, nudge: true }).select().single();
    if (error) throw error;
    state.messages.set(data.id, data);
    renderMessages(true);
    return true;
  } catch (e) {
    lastNudge = 0; console.error(e);
    if (!fromFake) note('Pensiero non mandato: ' + errIt(e));
    return false;
  }
}
// dalla schermata finta: il "ping" a sync-02 è un "Ti penso", raccontato come un ping di rete
let fkSeq = 0;
$('#fk-pingbtn').onclick = async () => {
  const b = $('#fk-pingbtn');
  if (b.disabled) return;
  b.disabled = true; b.textContent = '…';
  const r = await sendNudge(true);
  fkSeq++;
  if (r === true) { b.textContent = 'ok'; fkLine(Date.now(), `ping sync-02: icmp_seq=${fkSeq} ttl=64 time=${ri(18, 58)} ms`); }
  else if (r === 'wait') { b.textContent = 'attendi'; fkLine(Date.now(), 'ping sync-02: rate limit, riprova tra qualche secondo'); }
  else { b.textContent = 'errore'; fkLine(Date.now(), `ping sync-02: icmp_seq=${fkSeq} request timeout`); }
  setTimeout(() => { b.textContent = 'ping'; b.disabled = false; }, 1800);
};
function logoBeat() {
  const b = $('#b-menu');
  b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat');
  setTimeout(() => b.classList.remove('beat'), 1800);
}
function feelNudge() {
  if (state.disguised) {
    // su OFF: vibrazione, il segnale rosso nella schermata finta e una riga di registro tecnica
    navigator.vibrate?.([60, 90, 60, 90, 60]);
    if (fake.running) fkLine(Date.now(), `sync-02: heartbeat ricevuto · ${ri(18, 58)} ms`);
    fkPing();
    return;
  }
  // l'iPhone non lascia vibrare le pagine web: lì si vede (e si sente) bene invece
  navigator.vibrate?.([60, 90, 60, 90, 60]);
  logoBeat();
  nudgePop();
  heartSound();
}
// ♥: quando metti nei preferiti un messaggio dell'altra metà, lo sa (sul messaggio, se c'è ancora,
// e con il cuore che sale se è in app). quiet = niente cuore in diretta (selezione multipla: uno solo basta)
function favSignal(id, on, quiet) {
  if (!state.brain || !id) return;
  sb.rpc('msg_fave', { p_id: id, p_on: !!on }).then(({ error }) => error && console.error(error), console.error);
  if (on && !quiet) state.channel?.send({ type: 'broadcast', event: 'fave', payload: { id, side: state.side } }).catch(() => {});
}
// niente avvisi: il cuoricino vuoto sul messaggio fa un battito leggero; se il messaggio non c'è più,
// un cuoricino compare per un attimo accanto al logo. Da intuire, non da leggere
const FAV_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>';
const favSeen = new Map();
function favPop(id) {
  if (state.disguised) return;
  const t = favSeen.get(id) || 0;
  if (Date.now() - t < 15000) return;
  favSeen.set(id, Date.now());
  const el = document.querySelector(`[data-id="${CSS.escape(id)}"] .fav`);
  if (el) { el.hidden = false; el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); return; }
  const h = document.createElement('span');
  h.className = 'fav-hint';
  h.innerHTML = FAV_SVG;
  $('#b-menu').append(h);
  setTimeout(() => h.remove(), 4200);
}
function nudgePop() {
  const p = $('#nudge-pop');
  $('#np-who').textContent = state.names.other || "L'altra metà";
  p.hidden = false;
  p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
  clearTimeout(p._h);
  p._h = setTimeout(() => { p.hidden = true; }, 3200);
}
$('#nudge-pop').addEventListener('pointerdown', () => { $('#nudge-pop').hidden = true; });
// un piccolo battito sonoro; l'audio si sblocca al primo tocco (regola dei browser) e
// non interrompe la musica che sta già suonando; col telefono in silenzioso non si sente
let actx = null;
// su iPhone la sessione audio "ambient" non disturba la musica ma impedisce di usare il microfono:
// mentre si registra, si chiama o si prova il microfono si passa a "play-and-record"
const capturing = () => { try { return !!(rec.stream || call.local || avt.st); } catch { return false; } };
function gum(constraints) {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'play-and-record') navigator.audioSession.type = 'play-and-record'; } catch { /* niente */ }
  return navigator.mediaDevices.getUserMedia(constraints);
}
document.addEventListener('pointerdown', () => {
  try {
    if (navigator.audioSession && !capturing() && $('#st-aud').paused && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient';
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* niente audio */ }
}, { capture: true, passive: true });
function heartSound() {
  if (!actx || actx.state !== 'running') return;
  const t0 = actx.currentTime + 0.02;
  [[0, 0.55, 200], [0.24, 0.38, 170]].forEach(([d, v, f]) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0 + d);
    o.frequency.exponentialRampToValueAtTime(f * 0.55, t0 + d + 0.16);
    g.gain.setValueAtTime(0.0001, t0 + d);
    g.gain.exponentialRampToValueAtTime(v, t0 + d + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
    o.connect(g).connect(actx.destination);
    o.start(t0 + d); o.stop(t0 + d + 0.24);
  });
}
function updateNudge(el, m) {
  const t = el.querySelector('.nudge-line');
  // si legge come un piccolo messaggio, dalla parte di chi l'ha mandato
  t.innerHTML = m.call ? '<b></b><small></small>' : '<b>Ti penso</b><small></small>';
  if (m.call) t.querySelector('b').textContent = '((·)) ' + (m.call === 'video' ? 'Videochiamata persa' : 'Chiamata persa');
  t.querySelector('small').textContent = fmtTime(m.created_at);
  if (m.read_at) {
    const left = TTL_MS - (Date.now() - Date.parse(m.read_at));
    el.style.opacity = (0.35 + 0.65 * Math.max(0, left / TTL_MS)).toFixed(2);
  } else el.style.opacity = 1;
}
$('#b-nudge').onclick = e => { e.stopPropagation(); sendNudge(); };
// due tocchi sul nome dell'altra metà: parte un pensiero
{
  let t0 = 0;
  $('#s-chat .other').addEventListener('click', () => {
    const now = Date.now();
    if (now - t0 < 350) { t0 = 0; sendNudge(); } else t0 = now;
  });
}

/* ---------- vocali ---------- */
const rec = { mr: null, chunks: [], t0: 0, timer: 0, levels: [], an: null, ctx: null, stream: null, once: false, mime: '' };
const REC_MAX = 180;
const micMode = () => !state.editing && !input.value.trim() && !state.pendingFile && !!window.MediaRecorder;
const MIC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
function sendIcon() {
  const b = $('#b-send');
  if (state.sending) return;
  const mic = state.editing ? 'edit' : String(micMode());
  if (b.dataset.mic === mic) return;
  b.dataset.mic = mic;
  b.innerHTML = mic === 'edit' ? '✓' : mic === 'true' ? MIC : '↑';
  b.setAttribute('aria-label', mic === 'true' ? 'Registra un vocale' : 'Invia');
}
async function recStart() {
  if (rec.mr) return;
  try {
    rec.stream = await gum({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) { console.error(e); return note('Microfono non disponibile: controlla il permesso'); }
  rec.mime = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm']
    .find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  rec.mr = new MediaRecorder(rec.stream, rec.mime ? { mimeType: rec.mime } : undefined);
  rec.chunks = []; rec.levels = []; rec.once = false;
  rec.mr.ondataavailable = e => { if (e.data?.size) rec.chunks.push(e.data); };
  try {
    rec.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = rec.ctx.createMediaStreamSource(rec.stream);
    rec.an = rec.ctx.createAnalyser(); rec.an.fftSize = 512;
    src.connect(rec.an);
  } catch { rec.an = null; }
  rec.mr.start(250);
  rec.t0 = Date.now();
  $('#rec-once').classList.remove('on');
  $('#rec-wave').replaceChildren();
  $('#rec').hidden = false;
  $('footer .row').hidden = true;
  navigator.vibrate?.(15);
  const buf = new Uint8Array(512);
  rec.timer = setInterval(() => {
    const s = Math.floor((Date.now() - rec.t0) / 1000);
    $('#rec-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    let lv = 0.15;
    if (rec.an) {
      rec.an.getByteTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
      lv = Math.min(1, Math.sqrt(Math.sqrt(sum / buf.length)) * 1.6);
    }
    rec.levels.push(lv);
    const w = $('#rec-wave');
    const i = document.createElement('i'); i.style.height = Math.max(3, lv * 22) + 'px';
    w.append(i);
    while (w.children.length > 48) w.firstChild.remove();
    if (s >= REC_MAX) recSend();
  }, 100);
}
function recStop() {
  return new Promise(res => {
    clearInterval(rec.timer);
    const mr = rec.mr;
    if (!mr) return res(null);
    mr.onstop = () => {
      const type = (mr.mimeType || rec.mime || 'audio/mp4').split(';')[0];
      res(new Blob(rec.chunks, { type }));
    };
    try { mr.stop(); } catch { res(null); }
    rec.stream?.getTracks().forEach(t => t.stop());
    rec.ctx?.close().catch(() => {});
    rec.mr = null; rec.stream = null; rec.ctx = null; rec.an = null;
    $('#rec').hidden = true;
    $('footer .row').hidden = false;
  });
}
function waveString(levels, secs) {
  const n = 40, out = [];
  for (let k = 0; k < n; k++) {
    const a = Math.floor(k * levels.length / n), b = Math.max(a + 1, Math.floor((k + 1) * levels.length / n));
    const seg = levels.slice(a, b);
    const v = seg.length ? Math.max(...seg) : 0;
    out.push(Math.min(9, Math.round(v * 9)));
  }
  return `${Math.max(1, Math.round(secs))}|${out.join('')}`;
}
$('#rec-cancel').onclick = async () => { await recStop(); navigator.vibrate?.(10); };
$('#rec-once').onclick = () => { rec.once = !rec.once; $('#rec-once').classList.toggle('on', rec.once); };
$('#rec-send').onclick = () => recSend();
async function recSend() {
  if (!rec.mr) return;
  const secs = (Date.now() - rec.t0) / 1000;
  const levels = rec.levels.slice(), once = rec.once;
  const blob = await recStop();
  if (!blob || secs < 0.8) return note('Vocale troppo corto');
  const ext = /webm/.test(blob.type) ? 'webm' : 'm4a';
  const file = new File([blob], `vocale.${ext}`, { type: blob.type });
  state.pendingFile = file;
  state.pendingOnce = once;
  await send({ wave: waveString(levels, secs) });
}
function voiceEl(m) {
  const box = document.createElement('div');
  box.className = 'voice';
  const [d, digits] = (m.wave || '').split('|');
  const secs = +d || 0;
  box.innerHTML = '<button class="vplay" aria-label="Ascolta">▶</button><span class="vbars"></span><span class="vtime"></span>';
  const bars = box.querySelector('.vbars');
  const lv = (digits || '3'.repeat(40)).split('').map(Number);
  bars.append(...lv.map(v => { const i = document.createElement('i'); i.style.height = (4 + v * 2.4) + 'px'; return i; }));
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  box.querySelector('.vtime').textContent = secs ? fmt(secs) : '';
  let audio = null;
  const paint = () => {
    const k = audio && audio.duration ? audio.currentTime / audio.duration : 0;
    [...bars.children].forEach((b, i) => b.classList.toggle('on', i / bars.children.length < k));
    if (audio) box.querySelector('.vtime').textContent = fmt(audio.paused && !audio.currentTime ? (audio.duration || secs) : audio.currentTime);
  };
  box.querySelector('.vplay').onclick = async e => {
    e.stopPropagation();
    if (!audio) {
      const u = await signedUrl(m.file_path);
      if (!u) return note('Vocale non più disponibile');
      audio = new Audio(u);
      audio.ontimeupdate = paint;
      audio.onplay = () => { box.querySelector('.vplay').textContent = '❚❚'; };
      audio.onpause = () => { box.querySelector('.vplay').textContent = '▶'; };
      audio.onended = () => { audio.currentTime = 0; paint(); };
    }
    if (audio.paused) {
      document.querySelectorAll('audio').forEach(a => a.pause());
      voicePlaying?.pause();
      voicePlaying = audio;
      audio.play().catch(err => { console.error(err); note('Questo vocale non si riesce a riprodurre qui'); });
    } else audio.pause();
  };
  // tocco sull'onda: salta a quel punto
  bars.onclick = e => {
    e.stopPropagation();
    if (!audio?.duration) return;
    const r = bars.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration;
    paint();
  };
  return box;
}
let voicePlaying = null;

/* ---------- blocco con Face ID (passkey sul telefono, nessun dato sul server) ---------- */
// doppio blocco: vale solo quando dalla schermata finta (OFF) si passa alla chat
const lock = { ok: false, fromFake: false };
function lockId() { try { return localStorage.getItem('hb-lock') || ''; } catch { return ''; } }
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function lockLabel() { $('#b-lock').textContent = lockId() ? 'Face ID: on' : 'Face ID: off'; }
// su iPhone una richiesta Face ID rimasta a metà (app andata in background, doppio tocco)
// blocca anche le successive: ce n'è sempre una sola, e quella vecchia viene annullata
let faceAbort = null;
function faceCancel() { try { faceAbort?.abort(); } catch { /* niente */ } faceAbort = null; }
async function faceCheck() {
  const id = lockId();
  if (!id) return true;
  faceCancel();
  const ctl = new AbortController();
  faceAbort = ctl;
  // se Face ID non risponde entro 25 secondi si chiude la richiesta, così si può riprovare
  const guard = setTimeout(() => {
    if (faceAbort !== ctl) return;
    const e = new Error('timeout'); e.name = 'TimeoutError'; ctl.abort(e);
    // se iPhone non chiude comunque la richiesta, il pulsante torna utilizzabile lo stesso
    const bt = $('#lock-go'); if (bt) { bt.disabled = false; bt.textContent = 'Sblocca con Face ID'; }
    if (!$('#lock').hidden) $('#lock-err').textContent = 'Face ID non ha risposto: tocca di nuovo.';
  }, 25000);
  try {
    const cred = await navigator.credentials.get({ signal: ctl.signal, publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64u(id), transports: ['internal'] }],
      userVerification: 'required', timeout: 30000,
    } });
    return !!cred;
  } finally {
    clearTimeout(guard);
    if (faceAbort === ctl) faceAbort = null;
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (faceAbort) faceCancel();
  // tornando nell'app il pulsante deve essere di nuovo pronto
  const b = $('#lock-go'); if (b) { b.disabled = false; b.textContent = 'Sblocca con Face ID'; }
});
function showLock() {
  $('#lock').hidden = false;
  $('#lock-pw').hidden = true;
  $('#lock-alt').hidden = false;
  $('#lock-err').textContent = '';
  $('#lock-go').disabled = false; $('#lock-go').textContent = 'Sblocca con Face ID';
  input.blur();
}
async function tryUnlock() {
  const b = $('#lock-go');
  if (b.disabled) return;   // un tocco alla volta: un secondo tocco farebbe saltare la richiesta in corso
  $('#lock-err').textContent = '';
  b.disabled = true; b.textContent = 'Face ID…';
  try {
    if (await faceCheck()) { lock.ok = true; $('#lock').hidden = true; renderMessages(true); markRead(); setTimeout(nextAskPop, 400); setTimeout(() => attCheck(true).catch(console.error), 600); }
  } catch (e) {
    console.error(e);
    const n = e?.name || '';
    $('#lock-err').textContent =
      n === 'AbortError' || n === 'TimeoutError' || /timeout/i.test(String(e?.message)) ? 'Face ID non ha risposto: tocca di nuovo.'
      : n === 'NotAllowedError' ? 'Non riuscito. Tocca di nuovo o usa la password.'
      : n === 'InvalidStateError' ? 'Face ID era ancora occupato: tocca di nuovo.'
      : 'Face ID non disponibile: usa la password.';
  } finally {
    b.disabled = false; b.textContent = 'Sblocca con Face ID';
  }
}
$('#lock-go').onclick = tryUnlock;
$('#lock-back').onclick = () => { faceCancel(); $('#lock').hidden = true; showFake(); };
$('#lock-alt').onclick = () => { faceCancel(); $('#lock-pw').hidden = false; $('#lock-alt').hidden = true; setTimeout(() => $('#lock-input').focus(), 50); };
$('#lock-pw').onsubmit = async e => {
  e.preventDefault();
  const pw = $('#lock-input').value;
  if (!pw) return;
  const h = await passHash(pw);
  let ok = false;
  try { ok = JSON.parse(localStorage.getItem('hb-key') || 'null')?.h === h; } catch { /* niente */ }
  if (!ok) {
    // telefono senza impronta salvata: si chiede al server se la password è quella di questo cervello
    const { data } = await sb.rpc('enter_brain', { p_hash: h, p_side: state.side });
    ok = data?.brain?.id === state.brain?.id;
    if (ok) try { localStorage.setItem('hb-key', JSON.stringify({ h, s: state.side })); } catch { /* niente */ }
  }
  $('#lock-input').value = '';
  if (!ok) { $('#lock-err').textContent = 'Password sbagliata'; return; }
  if (state.brain && !(await bkKey())) bkFromPassword(pw, state.brain.id, false).catch(console.error);
  lock.ok = true;
  $('#lock').hidden = true;
  renderMessages(true); markRead();
  setTimeout(() => attCheck(true).catch(console.error), 600);
};
$('#b-lock').onclick = async e => {
  e.stopPropagation();
  $('#menu').hidden = true;
  if (lockId()) {
    if (!confirm('Togliere il doppio blocco con Face ID da questo telefono?')) return;
    try { if (!await faceCheck()) return; } catch { return note('Serve Face ID per toglierlo'); }
    try { localStorage.removeItem('hb-lock'); } catch { /* niente */ }
    lockLabel();
    return note('Blocco tolto');
  }
  if (!window.PublicKeyCredential) return note('Face ID non disponibile su questo browser');
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { name: 'Sync Agent' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'sync-agent', displayName: 'Sync Agent' },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000, attestation: 'none',
    } });
    if (!cred) return;
    localStorage.setItem('hb-lock', b64u(cred.rawId));
    lock.ok = true;
    lockLabel();
    note('Doppio blocco attivo: da OFF servirà anche Face ID');
  } catch (err) { console.error(err); note(err?.name === 'NotAllowedError' ? 'Attivazione annullata' : 'Face ID non disponibile'); }
};
lockLabel();

/* ---------- scelta rapida (istantanea, nuova storia) ---------- */
function pickMenu(title, items) {
  // sta sopra a tutto (capsula, archivio, schermata finta), non solo sopra la chat
  if ($('#pick').parentElement !== document.body) document.body.append($('#pick'));
  $('#pick-title').textContent = title;
  $('#pick-actions').replaceChildren(...items.map(([label, fn, cls]) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.onclick = () => { closePick(); fn?.(); };
    return b;
  }));
  input.blur();
  $('#pick').hidden = false;
}
function closePick() { $('#pick').hidden = true; }
$('#pick').addEventListener('click', e => { if (e.target.id === 'pick') closePick(); });

/* ---------- pizzico e trascinamento (storie e ritaglio) ----------
   o.apply(z) disegna, o.clamp(z) tiene nei limiti, o.min/o.max la scala,
   o.pan(z) dice se un dito solo sposta, o.down/o.up avvisano chi lo usa */
function gestures(stage, o) {
  const z = { s: 1, x: 0, y: 0 }, pts = new Map();
  let g = null, moved = false;
  const on = () => !o.enabled || o.enabled();
  const mid = () => { const p = [...pts.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1 }; };
  const lim = v => Math.max(o.min ?? 1, Math.min(o.max ?? 5, v));
  const zoomAt = (cx, cy, ns) => {
    const r = stage.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    z.x = px - (px - z.x) * (ns / z.s);
    z.y = py - (py - z.y) * (ns / z.s);
    z.s = ns;
  };
  const draw = anim => { o.clamp?.(z); o.apply(z, anim); };
  const one = () => { const p = [...pts.values()][0]; g = { px: p.x, py: p.y, x: z.x, y: z.y }; };
  // su iPhone il sistema prova a fare da sé zoom e scorrimento: qui li gestiamo noi
  stage.style.touchAction = 'none';
  stage.addEventListener('touchmove', e => { if (on()) e.preventDefault(); }, { passive: false });
  stage.addEventListener('gesturestart', e => { if (on()) e.preventDefault(); });
  stage.addEventListener('gesturechange', e => { if (on()) e.preventDefault(); });
  stage.addEventListener('pointerdown', e => {
    if (!on()) return;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { moved = false; one(); }
    if (pts.size === 2) { const m = mid(); g = { d: m.d, x: m.x, y: m.y }; moved = true; }
    o.down?.(e, pts.size, z);
  });
  stage.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && g?.d) {
      const m = mid();
      zoomAt(m.x, m.y, lim(z.s * m.d / g.d));
      z.x += m.x - g.x; z.y += m.y - g.y;
      g = { d: m.d, x: m.x, y: m.y };
      draw(false);
    } else if (pts.size === 1 && g?.px !== undefined) {
      const dx = e.clientX - g.px, dy = e.clientY - g.py;
      if (Math.hypot(dx, dy) > 6) moved = true;
      if (moved && o.pan?.(z)) { z.x = g.x + dx; z.y = g.y + dy; draw(false); }
    }
  });
  const end = (e, cancel) => {
    try { stage.releasePointerCapture(e.pointerId); } catch {}
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1) one();
    if (pts.size === 0) { g = null; o.up?.(e, !cancel && !moved, z); }
  };
  stage.addEventListener('pointerup', e => end(e, false));
  stage.addEventListener('pointercancel', e => end(e, true));
  // sul Mac: pizzico sul trackpad (arriva come rotella con ctrl)
  stage.addEventListener('wheel', e => {
    if (!e.ctrlKey || !on()) return;
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, lim(z.s * Math.exp(-e.deltaY / 100)));
    draw(false);
    o.wheel?.(z);
  }, { passive: false });
  return {
    z,
    reset(anim) { z.s = 1; z.x = 0; z.y = 0; pts.clear(); g = null; o.apply(z, anim); },
    redraw: draw,
  };
}
// il mezzo dell'immagine resta dentro il riquadro (storie, dove la foto può anche non riempire)
function keepCenterIn(z, w, h) {
  z.x = Math.max(-w / 2, Math.min(w / 2, z.x));
  z.y = Math.max(-h / 2, Math.min(h / 2, z.y));
}
// la foto (o il video) ingrandita copre il riquadro e non scopre i bordi
function keepCover(z, iw, ih, fw, fh) {
  const mx = Math.max(0, (iw * z.s - fw) / 2), my = Math.max(0, (ih * z.s - fh) / 2);
  z.x = Math.max(-mx, Math.min(mx, z.x));
  z.y = Math.max(-my, Math.min(my, z.y));
}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const canvasFile = (cv, name) => new Promise(res => cv.toBlob(b => res(b ? new File([b], name, { type: 'image/jpeg' }) : null), 'image/jpeg', 0.9));

/* ---------- ritaglio di una foto prima di mandarla come istantanea ---------- */
const CROP_ASPECTS = [['Originale', 0], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['9:16', 9 / 16], ['16:9', 16 / 9]];
const crop = { file: null, url: null, img: null, a: 0, fw: 0, fh: 0, base: 1, done: null };
const cropG = gestures($('#crop-stage'), {
  enabled: () => !!crop.img, min: 1, max: 8, pan: () => true,
  clamp: z => keepCover(z, crop.img.naturalWidth * crop.base, crop.img.naturalHeight * crop.base, crop.fw, crop.fh),
  apply: (z, anim) => {
    const i = $('#crop-img');
    i.style.transition = anim ? 'transform .2s ease' : 'none';
    i.style.transform = `translate(-50%, -50%) translate(${z.x}px, ${z.y}px) scale(${z.s})`;
  },
});
function cropLayout() {
  if (!crop.img) return;
  const st = $('#crop-stage'), W = st.clientWidth - 32, H = st.clientHeight - 32;
  const nw = crop.img.naturalWidth, nh = crop.img.naturalHeight;
  const a = crop.a || nw / nh;
  crop.fw = Math.min(W, H * a); crop.fh = crop.fw / a;
  crop.base = Math.max(crop.fw / nw, crop.fh / nh);
  const f = $('#crop-frame');
  f.style.width = crop.fw + 'px'; f.style.height = crop.fh + 'px';
  const i = $('#crop-img');
  i.style.width = nw * crop.base + 'px'; i.style.height = nh * crop.base + 'px';
  [...$('#crop-aspects').children].forEach((b, k) => b.classList.toggle('on', CROP_ASPECTS[k][1] === crop.a));
  cropG.reset(false);
}
$('#crop-aspects').replaceChildren(...CROP_ASPECTS.map(([label, a]) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { crop.a = a; cropLayout(); };
  return b;
}));
window.addEventListener('resize', () => { if (!$('#crop').hidden) cropLayout(); });
// apre il ritaglio e restituisce il file da mandare (l'originale se non si è toccato niente), o null
async function cropPhoto(file, okLabel) {
  crop.file = file;
  crop.url = URL.createObjectURL(file);
  try { crop.img = await loadImg(crop.url); } catch { URL.revokeObjectURL(crop.url); return file; }
  $('#crop-img').src = crop.url;
  $('#crop-ok').textContent = okLabel;
  crop.a = 0;
  $('#crop').hidden = false;
  input.blur();
  cropLayout();
  return new Promise(res => { crop.done = res; });
}
function cropClose(result) {
  $('#crop').hidden = true;
  $('#crop-img').removeAttribute('src');
  if (crop.url) URL.revokeObjectURL(crop.url);
  const done = crop.done;
  Object.assign(crop, { file: null, url: null, img: null, done: null });
  done?.(result);
}
$('#crop-cancel').onclick = () => cropClose(null);
$('#crop-ok').onclick = async () => {
  const { img, file, a } = crop, z = cropG.z;
  if (!img) return;
  if (!a && z.s === 1) return cropClose(file);   // intera: parte l'originale
  const k = crop.base * z.s;
  const sw = crop.fw / k, sh = crop.fh / k;
  const sx = img.naturalWidth / 2 - (crop.fw / 2 + z.x) / k;
  const sy = img.naturalHeight / 2 - (crop.fh / 2 + z.y) / k;
  const r = Math.min(1, 2560 / Math.max(sw, sh));
  const cv = document.createElement('canvas');
  cv.width = Math.round(sw * r); cv.height = Math.round(sh * r);
  const cx = cv.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  $('#crop-ok').disabled = true;
  const out = await canvasFile(cv, 'istantanea.jpg');
  $('#crop-ok').disabled = false;
  cropClose(out || file);
};

/* ---------- istantanee: si aprono una volta sola ---------- */
$('#b-once').onclick = () => {
  const n = replayable().length;
  pickMenu('Istantanea · si apre una volta sola', [
    ['Scatta ora', () => $('#once-cam').click()],
    ['Scegli dalla galleria', () => $('#once-lib').click()],
    ...(n ? [[`Rivedi un'istantanea ricevuta (${n})`, replayMenu]] : []),
    ['Annulla', null, 'dim'],
  ]);
};
// istantanee ricevute nelle ultime 24 ore che si possono chiedere di rivedere
const replayable = () => [...state.messages.values()]
  .filter(m => m.once && !isMine(m) && m.file_path && Date.now() - Date.parse(m.created_at) < 864e5
    && (m.opened_at || m.replays) && !isCleared(m))
  .sort((a, b) => b.created_at.localeCompare(a.created_at));
function replayMenu() {
  const list = replayable();
  if (!list.length) return note('Nessuna istantanea delle ultime 24 ore');
  pickMenu('Quale vuoi rivedere? · serve il permesso', [
    ...list.map(m => {
      const ft = m.file_type || '';
      const what = ft.startsWith('video/') ? 'Video' : ft.startsWith('audio/') ? 'Vocale' : 'Foto';
      const base = `${what} delle ${fmtTime(m.created_at)}`;
      const go = !m.opened_at;
      const label = go ? `${base} · puoi rivederla ora` : m.replay_req_at ? `${base} · in attesa · chiedi ancora` : `${base} · chiedi di rivederla`;
      return [label, () => pickMenu(base, [
        go ? ['Guardala ora', () => openOnce(m), 'go'] : [m.replay_req_at ? 'Chiedi ancora' : 'Chiedi di rivederla', () => askReplay(m)],
        ['Togli dall\'elenco', () => dropOnce(m.id), 'danger'],
        ['Annulla', null, 'dim'],
      ]), go ? 'go' : ''];
    }),
    ['Annulla', null, 'dim'],
  ]);
}
['#once-cam', '#once-lib'].forEach(sel => {
  $(sel).onchange = async () => {
    let f = $(sel).files[0];
    $(sel).value = '';
    if (!f) return;
    if (!/^(image|video)\//.test(f.type || '')) return note('Solo foto o video');
    if (f.size > MAX_FILE) return note('File troppo grande (max 25 MB)');
    // una foto passa dal ritaglio: si può tenere solo una parte
    if (f.type.startsWith('image/')) {
      f = await cropPhoto(f, sel === '#once-cam' ? 'Invia' : 'Fatto');
      if (!f) return;
    }
    state.pendingFile = f;
    state.pendingOnce = true;
    $('#chip-name').textContent = `Istantanea · ${(f.type || '').startsWith('video/') ? 'video' : 'foto'} · ${fmtSize(f.size)}`;
    $('#chip').hidden = false;
    sendIcon();
    // la foto appena scattata parte subito, come in Instagram; dalla galleria si può aggiungere prima un testo
    if (sel === '#once-cam') send();
  };
});
function updateOnce(el, m) {
  const b = el.querySelector('.once-card');
  if (!b) return;
  const ft = m.file_type || '';
  const what = ft.startsWith('video/') ? 'video' : ft.startsWith('audio/') ? 'vocale' : 'foto';
  const again = m.replays ? ` · rivista ${m.replays === 1 ? '1 volta' : m.replays + ' volte'}` : '';
  let tx, live = false, ask = false, asking = false;
  if (isMine(m)) {
    if (m.replay_req_at) { tx = `Chiede di rivedere l'istantanea${m.replay_asks > 1 ? ` · ${m.replay_asks}ª volta` : ''}`; asking = true; }
    else if (m.opened_at) tx = `Istantanea vista alle ${fmtTime(m.opened_at)}${again}`;
    else tx = m.replays ? 'Concessa · non l\'ha ancora rivista' : `Istantanea · ${what} inviata`;
  } else if (!m.opened_at) { tx = m.replays ? 'Istantanea · puoi rivederla una volta' : 'Istantanea · tocca per vedere'; live = true; }
  else if (m.replay_req_at) { tx = `Richiesta inviata${m.replay_asks > 1 ? ` (${m.replay_asks})` : ''} · tocca per insistere`; ask = true; }
  else { tx = 'Istantanea aperta · tocca per chiedere di rivederla'; ask = true; }
  b.classList.toggle('live', live);
  b.classList.toggle('ask', ask);
  b.classList.toggle('asking', asking);
  b.classList.toggle('off', !live && !ask);
  b.querySelector('.ic').textContent = live ? '◉' : asking ? '◎' : '○';
  b.querySelector('.tx').textContent = tx;
  const acts = el.querySelector('.once-acts');
  if (acts) acts.hidden = !asking;
}
function onceTap(m) {
  if (isMine(m)) return m.replay_req_at && showAskPop(m);
  if (!m.opened_at) return openOnce(m);
  return askReplay(m);
}
let lastAsk = 0;
async function askReplay(m) {
  if (Date.now() - lastAsk < 1500) return;
  lastAsk = Date.now();
  try {
    await ensureAuth();
    const { data, error } = await sb.rpc('ask_replay', { p_id: m.id });
    if (error) throw error;
    state.messages.set(data.id, data);
    renderMessages();
    navigator.vibrate?.(12);
    note(data.replay_asks > 1 ? `Richiesta mandata di nuovo (${data.replay_asks})` : 'Richiesta mandata');
  } catch (e) { console.error(e); note('Richiesta non riuscita: ' + errIt(e)); }
}
async function replayAnswer(id, yes) {
  try {
    await ensureAuth();
    const { data, error } = await sb.rpc(yes ? 'grant_replay' : 'deny_replay', { p_id: id });
    if (error) throw error;
    state.messages.set(data.id, data);
    renderMessages();
    note(yes ? 'Concesso: può rivederla una volta' : 'Richiesta rifiutata');
  } catch (e) { console.error(e); note('Risposta non riuscita: ' + errIt(e)); }
  nextAskPop();
}
/* --- popup: l'altra metà chiede di rivedere un'istantanea --- */
let askPopId = null;
let popMode = 'ask';
function showAskPop(m) {
  if (state.disguised || !$('#s-chat').classList.contains('active')) return;
  askPopId = m.id;
  popMode = 'ask';
  $('#askpop-ok').textContent = 'Concedi';
  $('#askpop-no').hidden = false;
  const ft = m.file_type || '';
  const what = ft.startsWith('video/') ? 'il video' : ft.startsWith('audio/') ? 'il vocale' : 'la foto';
  $('#askpop-tx').textContent = `${state.names.other || "L'altra metà"} vuole rivedere ${what} delle ${fmtTime(m.created_at)}`;
  $('#askpop-sub').textContent = m.replay_asks > 1 ? `Te lo chiede per la ${m.replay_asks}ª volta` : 'Istantanea · potrà vederla una volta sola';
  $('#askpop').hidden = false;
  $('#askpop .askpop-card').classList.remove('shake'); void $('#askpop').offsetWidth;
  if (m.replay_asks > 1) $('#askpop .askpop-card').classList.add('shake');
  input.blur();
}
// chi ha chiesto: il permesso è arrivato (una volta per ogni concessione)
const grantKey = m => `hb-grant-${m.id}-${m.replays}`;
function showGrantPop(m) {
  if (state.disguised || !$('#s-chat').classList.contains('active') || isCleared(m)) return;
  try { if (localStorage.getItem(grantKey(m))) return; localStorage.setItem(grantKey(m), '1'); } catch { /* niente */ }
  askPopId = m.id;
  popMode = 'grant';
  const ft = m.file_type || '';
  const what = ft.startsWith('video/') ? 'il video' : ft.startsWith('audio/') ? 'il vocale' : 'la foto';
  $('#askpop-tx').textContent = `${state.names.other || "L'altra metà"} ti fa rivedere ${what} delle ${fmtTime(m.created_at)}`;
  $('#askpop-sub').textContent = 'Una volta sola';
  $('#askpop-ok').textContent = 'Guarda ora';
  $('#askpop-no').hidden = true;
  $('#askpop .askpop-card').classList.remove('shake');
  $('#askpop').hidden = false;
  input.blur();
}
function closeAskPop() { $('#askpop').hidden = true; askPopId = null; }
// prima le richieste da concedere, poi i permessi appena arrivati
function nextAskPop() {
  const all = [...state.messages.values()].filter(x => x.once && x.id !== askPopId && !isCleared(x));
  const ask = all.find(x => isMine(x) && x.replay_req_at);
  if (ask) return showAskPop(ask);
  const grant = all.find(x => !isMine(x) && !x.opened_at && x.replays > 0);
  if (grant) { closeAskPop(); return showGrantPop(grant); }
  closeAskPop();
}
$('#askpop-ok').onclick = () => {
  const id = askPopId, mode = popMode;
  closeAskPop();
  if (!id) return;
  if (mode === 'grant') { const m = state.messages.get(id); if (m) openOnce(m); return; }
  replayAnswer(id, true);
};
$('#askpop-no').onclick = () => { const id = askPopId; closeAskPop(); if (id) replayAnswer(id, false); };
$('#askpop-later').onclick = closeAskPop;
async function openOnce(m) {
  if (isMine(m) || m.opened_at || !m.file_path) return;
  const b = state.nodes.get(m.id)?.querySelector('.once-card');
  if (b) { b.classList.add('off'); b.querySelector('.tx').textContent = 'Apertura…'; }
  try {
    // prima si scarica in memoria, poi si segna come aperta
    const { data: u, error: ue } = await sb.storage.from('files').createSignedUrl(m.file_path, 60);
    const res = ue ? null : await fetch(u.signedUrl);
    if (!res || !res.ok) {
      // il file non c'è più sul server: la tolgo di mezzo invece di lasciarla lì inutilizzabile
      hideId(m.id);
      renderMessages();
      return note('Questa istantanea non è più disponibile: l\'ho tolta');
    }
    const blob = await res.blob();
    const { data, error } = await sb.rpc('open_once', { p_id: m.id });
    if (error) throw error;
    state.messages.set(data.id, data);
    renderMessages();
    const url = URL.createObjectURL(blob);
    const vid = /^(video|audio)\//.test(m.file_type || '');
    let saved = false;
    openViewer(url, async () => {
      if (saved) return;
      saved = true;
      $('#b-view-save').textContent = 'Salvata ✓';
      await arcPut({
        id: m.id, brain_id: m.brain_id, created_at: m.created_at, mine: false, body: null, gif_url: null,
        file_name: m.file_name || (vid ? 'istantanea.mp4' : 'istantanea.jpg'), file_type: m.file_type, file_size: blob.size,
        quote: 'Istantanea', data: await blob.arrayBuffer(),
      });
    }, vid, { label: 'Salva', once: true, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) });
  } catch (e) {
    console.error(e);
    note('Istantanea non più disponibile');
    renderMessages();
  }
}
// toglie un'istantanea ricevuta dall'elenco e dalla chat, solo su questo telefono
function dropOnce(id) {
  hideId(id);
  if (askPopId === id) closeAskPop();
  renderMessages();
  note('Tolta');
}
// salva direttamente nell'archivio (istantanee e storie), già tra i salvati
async function arcPut(rec) {
  await arcInit().catch(console.error);
  rec = { saved: true, saved_at: Date.now(), archived_at: new Date().toISOString(), ...rec };
  try {
    await arcReq('readwrite', st => st.put(rec));
    arc.ids.add(rec.id);
    arc.saved.add(rec.id);
    if (rec.mine === false && !String(rec.id).startsWith('og-')) favSignal(rec.id, true);
    note('Salvato nell\'archivio');
  } catch (e) { console.error(e); note('Archiviazione non riuscita'); }
}
// due dita: si allarga o si stringe la foto; un dito: si sposta quando è ingrandita;
// doppio tocco: ingrandisce o torna intera; tocco sul fondo: chiude
const vz = { s: 1, x: 0, y: 0, pts: new Map(), start: null, lastTap: 0, moved: false };
function vzApply(anim) {
  const img = $('#viewer-img');
  img.style.transition = anim ? 'transform .2s ease' : 'none';
  img.style.transform = `translate(${vz.x}px, ${vz.y}px) scale(${vz.s})`;
}
function vzReset() { vz.s = 1; vz.x = 0; vz.y = 0; vz.pts.clear(); vz.start = null; vzApply(false); }
function vzClamp() {
  if (vz.s <= 1) { vz.s = 1; vz.x = 0; vz.y = 0; return; }
  const img = $('#viewer-img'), w = img.offsetWidth * vz.s, h = img.offsetHeight * vz.s;
  const st = $('#viewer-stage'), mx = Math.max(0, (w - st.clientWidth) / 2), my = Math.max(0, (h - st.clientHeight) / 2);
  vz.x = Math.max(-mx, Math.min(mx, vz.x));
  vz.y = Math.max(-my, Math.min(my, vz.y));
}
function vzZoomAt(cx, cy, ns) {
  // tiene fermo il punto sotto le dita mentre cambia la scala
  const st = $('#viewer-stage').getBoundingClientRect();
  const px = cx - (st.left + st.width / 2), py = cy - (st.top + st.height / 2);
  vz.x = px - (px - vz.x) * (ns / vz.s);
  vz.y = py - (py - vz.y) * (ns / vz.s);
  vz.s = ns;
}
{
  const stage = $('#viewer-stage');
  stage.style.touchAction = 'none';
  const mid = () => { const p = [...vz.pts.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; };
  const isVid = () => $('#viewer').classList.contains('vid');
  stage.addEventListener('pointerdown', e => {
    if (isVid()) return;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    vz.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vz.moved = false;
    if (vz.pts.size === 2) { const m = mid(); vz.start = { d: m.d, s: vz.s, x: m.x, y: m.y }; }
    else vz.start = { px: e.clientX, py: e.clientY, x: vz.x, y: vz.y };
  });
  stage.addEventListener('pointermove', e => {
    if (!vz.pts.has(e.pointerId)) return;
    vz.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (vz.pts.size === 2 && vz.start?.d) {
      const m = mid();
      const ns = Math.max(1, Math.min(5, vz.start.s * m.d / vz.start.d));
      vzZoomAt(m.x, m.y, ns);
      vz.x += m.x - vz.start.x; vz.y += m.y - vz.start.y;
      vz.start.x = m.x; vz.start.y = m.y; vz.start.s = vz.s; vz.start.d = m.d;
      vz.moved = true;
      vzClamp(); vzApply(false);
    } else if (vz.pts.size === 1 && vz.s > 1 && vz.start?.px !== undefined) {
      vz.x = vz.start.x + e.clientX - vz.start.px;
      vz.y = vz.start.y + e.clientY - vz.start.py;
      if (Math.hypot(e.clientX - vz.start.px, e.clientY - vz.start.py) > 6) vz.moved = true;
      vzClamp(); vzApply(false);
    }
  });
  const up = e => {
    try { stage.releasePointerCapture(e.pointerId); } catch {}
    if (!vz.pts.has(e.pointerId)) return;
    vz.pts.delete(e.pointerId);
    if (vz.pts.size === 1) { const p = [...vz.pts.values()][0]; vz.start = { px: p.x, py: p.y, x: vz.x, y: vz.y }; }
    if (vz.pts.size === 0) vz.start = null;
  };
  stage.addEventListener('pointerup', e => {
    if (isVid()) { if (e.target === stage) closeViewer(); return; }
    const wasOne = vz.pts.size === 1;
    up(e);
    if (!wasOne || vz.moved) return;
    if (e.target.id !== 'viewer-img') return closeViewer();
    const now = Date.now();
    if (now - vz.lastTap < 320) {
      if (vz.s > 1) { vz.s = 1; vz.x = 0; vz.y = 0; } else vzZoomAt(e.clientX, e.clientY, 2.5);
      vzClamp(); vzApply(true);
      vz.lastTap = 0;
    } else vz.lastTap = now;
  });
  stage.addEventListener('pointercancel', up);
  // sul Mac: pizzico sul trackpad (arriva come rotella con ctrl)
  stage.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    vzZoomAt(e.clientX, e.clientY, Math.max(1, Math.min(5, vz.s * Math.exp(-e.deltaY / 100))));
    vzClamp(); vzApply(false);
  }, { passive: false });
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
  $('#a-save').hidden = !!m.once || !!m.nudge || !!m.call;
  $('#a-reply').hidden = !!m.nudge || !!m.call;
  $('#a-edit').hidden = !(isMine(m) && m.body && !isExpired(m) && !m.game);
  $('#a-save').textContent = arc.saved.has(id) ? 'Togli dai salvati' : 'Salva';
  $('#a-del').textContent = isMine(m) ? 'Elimina per tutti' : 'Elimina da questo dispositivo';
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

function setReply(id, focus = true) {
  const m = id && state.messages.get(id);
  state.replyTo = m ? id : null;
  $('#replying').hidden = !m;
  if (m) {
    if (state.editing) setEdit(null);
    $('#replying-who').textContent = 'Rispondi a ' + (isMine(m) ? state.names.me : state.names.other);
    $('#replying-text').textContent = snippet(m) || '';
    if (focus) input.focus();
  }
}

/* ---------- modifica di un messaggio inviato: solo testo, solo i propri ---------- */
function setEdit(id) {
  const m = id && state.messages.get(id);
  const ok = m && isMine(m) && m.body && !isExpired(m);
  state.editing = ok ? id : null;
  $('#editing').hidden = !ok;
  $('#b-attach').disabled = !!ok;
  $('#b-send').textContent = ok ? '✓' : '↑';
  if (ok) {
    if (state.replyTo) setReply(null);
    state.pendingFile = null;
    $('#chip').hidden = true;
    $('#editing-text').textContent = snippet(m) || '';
    input.value = m.body;
    autoGrow();
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  } else {
    input.value = '';
    autoGrow();
  }
  $('#b-send').dataset.mic = '';
  sendIcon();
}
$('#b-unedit').onclick = () => setEdit(null);
$('#a-edit').onclick = () => {
  const id = state.sheetFor;
  closeSheet();
  setEdit(id);
};

async function saveEdit() {
  const id = state.editing;
  const text = input.value.trim();
  const m = state.messages.get(id);
  if (!m || !text || state.sending) return;
  if (text === m.body) return setEdit(null);
  state.sending = true;
  $('#b-send').disabled = true;
  try {
    await ensureAuth();
    let { data, error } = await sb.rpc('edit_message', { p_id: id, p_body: text });
    if (error && authError(error) && await recoverSession()) ({ data, error } = await sb.rpc('edit_message', { p_id: id, p_body: text }));
    if (error) throw error;
    if (data?.id) { state.messages.set(data.id, data); arcEdited(data); }
    setEdit(null);
    renderMessages();
  } catch (e) {
    note('Modifica non riuscita: ' + errIt(e));
    console.error(e);
  } finally {
    state.sending = false;
    $('#b-send').disabled = false;
  }
}
$('#b-unreply').onclick = () => setReply(null);

// tieni premuto ~0,45 s su un messaggio
let pressTimer = null, pressStart = null;
const list = $('#list');
list.addEventListener('pointerdown', e => {
  const el = e.target.closest('.msg[data-id]');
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
  const el = e.target.closest('.msg[data-id]');
  if (el) { e.preventDefault(); openSheet(el.dataset.id); }
});
// doppio tocco: ❤️
let lastTap = { id: null, t: 0 };
list.addEventListener('click', e => {
  const el = e.target.closest('.msg[data-id]');
  if (!el || e.target.closest('.quote, .reacts, .file')) return;
  const now = Date.now();
  if (lastTap.id === el.dataset.id && now - lastTap.t < 320) {
    lastTap = { id: null, t: 0 };
    clearTimeout(viewTimer);
    react(el.dataset.id, '❤️');
  } else lastTap = { id: el.dataset.id, t: now };
});

/* ---------- schermata finta e pulsante di emergenza ---------- */
function openChat() {
  stopFake();
  if (!$('#s-chat').classList.contains('active')) pickNames();
  state.disguised = false;
  setTimeout(() => { capPaintBadges(); capAuto(); }, 300);
  state.unlocked = true;
  show('s-chat');
  if (lock.fromFake && lockId()) showLock();
  lock.fromFake = false;
  sendIcon();
  renderHeader();
  renderMessages(true);
  markRead();
  if (!lockId() || $('#lock').hidden) setTimeout(nextAskPop, 600);
  setTimeout(() => attCheck(true).catch(console.error), 1200);
}

/* ---------- schermata finta: Sync Agent ----------
   Racconta lo stesso "lavoro" delle notifiche (tabella push_story) e si muove piano:
   una riga di registro ogni tanto, la barra che avanza poco, pause vere. */
function storyRng(seed) {
  return k => {
    let t = (seed + k * 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const part = (c, tot) => Math.max(1, Math.min(tot, Math.round((c.i / (c.n - 1)) * tot)));
// Stessi lavori, stesso ordine e stessi numeri della funzione "push" (story.ts)
const JOBS = [
  {
    title: 'Kubernetes · prod-eu',
    start: c => `Rolling upgrade avviato: ${c.r(1, 6, 12)} nodi worker verso v1.${c.r(2, 29, 31)}.${c.r(3, 1, 9)}.`,
    mid: [
      c => `Drain di node-${part(c, c.r(1, 6, 12))} in corso: ${c.r(10 + c.i, 14, 48)} pod rischedulati.`,
      c => `node-${part(c, c.r(1, 6, 12))} aggiornato, kubelet Ready. PodDisruptionBudget rispettato.`,
      c => `${part(c, c.r(1, 6, 12))}/${c.r(1, 6, 12)} nodi alla nuova versione, nessun evento di eviction fallito.`,
    ],
    end: c => `Rolling upgrade completato: ${c.r(1, 6, 12)}/${c.r(1, 6, 12)} nodi Ready, control plane stabile.`,
  },
  {
    title: 'PostgreSQL · replica', phased: true,
    start: c => `Ricostruzione di pg-replica-${c.r(1, 2, 4)} da base backup (${c.r(2, 180, 640)} GB).`,
    mid: [
      c => `Base backup trasferito al ${c.pct}%, throughput ${c.r(10 + c.i, 210, 480)} MB/s.`,
      c => `WAL replay in corso: lag ${Math.max(1, Math.round(c.r(3, 900, 2400) * (1 - c.pct / 100)))} MB, LSN ${(c.r(5, 0x2000, 0x8000) + c.i).toString(16).toUpperCase()}/${(c.r(6, 0x10000000, 0x80000000) + c.i * 0x2a8f30).toString(16).toUpperCase()}.`,
      c => `Checkpoint completato, ${c.pct}% dei blocchi verificati con checksum.`,
    ],
    end: c => `pg-replica-${c.r(1, 2, 4)} in streaming sincrono, lag 0 ms. Failover automatico riattivato.`,
  },
  {
    title: 'Kafka · cluster eventi',
    start: c => `Ribilanciamento avviato: ${c.r(1, 48, 96)} partizioni su ${c.r(2, 3, 6)} broker.`,
    mid: [
      c => `Riassegnate ${part(c, c.r(1, 48, 96))}/${c.r(1, 48, 96)} partizioni, ISR completo.`,
      c => `Leader election su broker-${c.r(20 + c.i, 1, c.r(2, 3, 6))} completata in ${c.r(30 + c.i, 40, 220)} ms.`,
      c => `Throttle di replica a ${c.r(4, 50, 120)} MB/s, consumer lag ${c.r(40 + c.i, 0, 900)} messaggi.`,
    ],
    end: c => `Ribilanciamento completato: ${c.r(1, 48, 96)} partizioni distribuite, nessuna under-replicated.`,
  },
  {
    title: 'CI/CD · rilascio', phased: true,
    start: c => `Pipeline #${c.r(1, 4100, 9800)} avviata su runner-${c.r(2, 2, 9)}, commit ${c.hex(1).toLowerCase()}.`,
    mid: [
      c => `Test di integrazione: ${part(c, c.r(3, 380, 1200))}/${c.r(3, 380, 1200)} superati.`,
      c => c.pct < 100
        ? `Build dell'immagine: layer ${part(c, c.r(7, 9, 16))}/${c.r(7, 9, 16)}, ${c.r(8, 40, 85)}% da cache.`
        : `Immagine firmata e pubblicata sul registry (sha256:${c.hex(70).toLowerCase()}${c.hex(71).toLowerCase()}${c.hex(72).toLowerCase()}).`,
      c => `Canary al ${Math.max(5, Math.round(c.pct / 2))}% del traffico, error rate ${(c.r(50 + c.i, 1, 9) / 100).toFixed(2)}%, p99 ${c.r(60 + c.i, 120, 260)} ms.`,
    ],
    end: c => `Pipeline #${c.r(1, 4100, 9800)} promossa in produzione. Rollback non necessario.`,
  },
  {
    title: 'Service mesh · mTLS', phased: true,
    start: c => `Rotazione certificati mTLS avviata su ${c.r(1, 40, 140)} servizi del mesh.`,
    mid: [
      c => `Nuova CA intermedia distribuita su ${part(c, c.r(1, 40, 140))}/${c.r(1, 40, 140)} sidecar.`,
      c => `Handshake mTLS verificati: ${c.r(70, 900, 1400) * c.i}, ritentativi riusciti: ${c.r(80 + c.i, 0, 3)}.`,
      c => `Trust bundle propagato al ${c.pct}% del control plane.`,
    ],
    end: c => `Rotazione completata su ${c.r(1, 40, 140)} servizi, certificati precedenti revocati. Zero downtime.`,
  },
  {
    title: 'Elasticsearch · reindex',
    start: c => `Reindex di logs-${c.r(1, 2024, 2026)}.${String(c.r(2, 1, 12)).padStart(2, '0')} avviato: ${c.r(3, 40, 220)} milioni di documenti.`,
    mid: [
      c => `Batch ${part(c, c.r(4, 30, 90))}/${c.r(4, 30, 90)} indicizzato a ${c.r(90 + c.i, 18, 46)}k doc/s.`,
      c => `Merge dei segmenti in corso, shard ${c.i % 12} rilocato su data-node-${c.r(110 + c.i, 1, 6)}.`,
      c => `Reindex al ${c.pct}%, heap dei nodi dati al ${c.r(120 + c.i, 58, 74)}%.`,
    ],
    end: () => 'Alias spostato sul nuovo indice, quello vecchio pianificato per la rimozione.',
  },
];

function storyNotice(job, seed, step, total) {
  const j = JOBS[job % JOBS.length];
  const r1 = storyRng(Number(seed));
  const r = (k, min, max) => min + Math.floor(r1(k) * (max - min + 1));
  const hex = k => r(500 + k, 0x1000, 0xffff).toString(16).toUpperCase();
  const c = { i: step, n: total, pct: Math.round((step / (total - 1)) * 100), r, hex };
  let k = (step - 1) % j.mid.length;
  if (j.phased && step > 0 && step < total - 1) {
    const steps = total - 2, at = step - 1;
    k = Math.min(j.mid.length - 1, Math.floor((at * j.mid.length) / steps));
    const from = Math.ceil((k * steps) / j.mid.length);
    const to = Math.ceil(((k + 1) * steps) / j.mid.length);
    const count = Math.max(1, to - from);
    c.i = at - from + 1; c.n = count + 1; c.pct = Math.round((c.i / count) * 100);
  }
  return step <= 0 ? j.start(c) : step >= total - 1 ? j.end(c) : j.mid[k](c);
}

// righe "di sottofondo" mentre il lavoro va avanti: tranquille e plausibili
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const FILLERS = [
  [() => `readiness probe ok su ${pick(['ingress', 'api', 'worker'])}-${ri(1, 9)}`,
   () => `kube-proxy: regole sincronizzate in ${ri(18, 90)} ms`,
   () => `scheduler: ${ri(2, 14)} pod in attesa di binding`,
   () => `etcd: compattazione revisione ${ri(4100000, 4900000)}`],
  [() => `wal sender: ${ri(40, 400)} MB inviati, ack ricevuto`,
   () => `autovacuum su tabella ${pick(['events', 'sessions', 'audit_log', 'orders'])}`,
   () => `pg_stat_replication: write_lag ${ri(2, 40)} ms`,
   () => `checkpoint richiesto, ${ri(300, 2400)} buffer scritti`],
  [() => `fetch session ${ri(100, 999)}: ${ri(12, 90)} partizioni aggiornate`,
   () => `controller: metadati propagati a ${ri(3, 6)} broker`,
   () => `log cleaner: ${ri(2, 30)} segmenti compattati`,
   () => `consumer group ${pick(['billing', 'notifier', 'ingest'])}: offset commit ok`],
  [() => `runner-${ri(2, 9)}: cache layer ${ri(1, 16)} riutilizzata`,
   () => `artefatto caricato (${ri(4, 180)} MB)`,
   () => `job ${pick(['lint', 'unit', 'e2e', 'scan'])} in coda su runner-${ri(2, 9)}`,
   () => `controllo vulnerabilità: 0 critiche, ${ri(0, 4)} basse`],
  [() => `sidecar ${pick(['auth', 'catalog', 'payments', 'search'])}-${ri(1, 6)}: SDS aggiornato`,
   () => `istiod: push xDS a ${ri(20, 140)} proxy in ${ri(80, 900)} ms`,
   () => `OCSP stapling rinnovato per ${ri(2, 12)} certificati`,
   () => `connessioni mTLS attive: ${ri(1200, 9800)}`],
  [() => `bulk ${ri(1000, 9999)}: ${ri(2, 9)}k documenti in ${ri(80, 600)} ms`,
   () => `refresh dell'indice completato in ${ri(120, 900)} ms`,
   () => `GC young sui nodi dati: ${ri(8, 60)} ms`,
   () => `shard ${ri(0, 11)}: translog sincronizzato`],
];
const IDLE_FILLERS = [
  () => `heartbeat ok, rtt ${ri(14, 48)} ms`,
  () => `metriche inviate al collector (${ri(300, 900)} serie)`,
  () => `lease del nodo rinnovato`,
  () => `controllo integrità snapshot: ok`,
  () => `rotazione log completata`,
  () => `coda job: 0 in attesa`,
];

const fake = { running: false, key: '', story: null, mode: 'idle', timers: [], series: [[], [], []],
  partial: 0, partialT: 15, peer: null, lastRtt: 24 };
const fkClock = d => new Date(d).toLocaleTimeString('it-IT');
function fkLine(at, text) {
  const log = $('#fk-log');
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  log.textContent += (log.textContent ? '\n' : '') + fkClock(at) + '  ' + text;
  const lines = log.textContent.split('\n');
  if (lines.length > 160) log.textContent = lines.slice(-120).join('\n');
  if (atBottom) log.scrollTop = log.scrollHeight;
}
function fkMode(s) {
  if (!s) return 'idle';
  if (s.step >= s.total) return 'done';
  if (Date.now() - Date.parse(s.updated_at) > 30 * 60 * 1000) return 'paused';
  return 'run';
}

async function loadStory() {
  if (!state.brain?.id || !sb) return null;
  const { data, error } = await sb.rpc('my_story', { p_brain: state.brain.id });
  if (error) { console.error(error); return null; }
  return data?.[0] || null;
}

function buildFake() {
  const s = fake.story, mode = fake.mode = fkMode(s);
  const now = Date.now();
  $('#fk-log').textContent = '';
  const status = {
    run: ['Job in esecuzione', '#4f7bb0'],
    done: ['Job completato', '#5b9467'],
    paused: ['Job sospeso dallo scheduler', '#a3a39d'],
    idle: ['In attesa di job', '#5b9467'],
  }[mode];
  $('#fk-state').textContent = status[0];
  $('#fk-dot').style.background = status[1];

  if (s) {
    const r1 = storyRng(Number(s.seed) ^ 0x5bd1e995);
    const done = Math.min(s.step, s.total);
    // istanti dei passaggi già notificati: l'ultimo è updated_at, prima a distanze irregolari
    let t = Date.parse(s.updated_at);
    const times = [];
    for (let i = done - 1; i >= 0; i--) { times[i] = t; t -= (40 + r1(i) * 380) * 1000; }
    fkLine(t - 20000, `scheduler: job ${(Number(s.seed) % 0xffff).toString(16)} assegnato a agent-01`);
    for (let i = 0; i < done; i++) fkLine(times[i], storyNotice(s.job, s.seed, i, s.total));
    const last = Date.parse(s.updated_at);
    if (mode === 'paused') fkLine(last + 30 * 60 * 1000, 'scheduler: job sospeso, risorse riassegnate');
    if (mode === 'done') fkLine(last + 4000, 'job chiuso, artefatti archiviati');
    fake.partialT = 10 + r1(99) * 15;   // minuti per completare il passo in corso
    $('#fk-sub').textContent = JOBS[s.job % JOBS.length].title + (mode === 'run' ? ` · passo ${s.step + 1}/${s.total}` : '');
    $('#fk-last').textContent = done ? 'Ultimo evento: ' + storyNotice(s.job, s.seed, done - 1, s.total) : '';
    $('#fk-prog').hidden = false;
    // qualche riga di sottofondo tra l'ultimo evento e adesso
    let b = Math.max(mode === 'paused' ? last + 30 * 60 * 1000 : last, now - 15 * 60 * 1000);
    for (let n = 0; n < 7; n++) {
      b += ri(40, 150) * 1000;
      if (b >= now) break;
      fkLine(b, (mode === 'run' ? pick(FILLERS[s.job % FILLERS.length]) : pick(IDLE_FILLERS))());
    }
  } else {
    $('#fk-sub').textContent = 'agent-01 · coda vuota';
    $('#fk-last').textContent = '';
    $('#fk-prog').hidden = true;
    let b = now - 9 * 60 * 1000;
    fkLine(b, 'sync-agent 2.14.3 avviato, registrato sul coordinator');
    for (let n = 0; n < 6; n++) { b += ri(50, 110) * 1000; if (b < now) fkLine(b, pick(IDLE_FILLERS)()); }
  }
  fkProgress();
  const log = $('#fk-log');
  log.scrollTop = log.scrollHeight;
}

function fkProgress() {
  const s = fake.story;
  if (!s) return;
  let pct;
  if (fake.mode === 'done') pct = 100;
  else {
    let p = 0;
    if (fake.mode === 'run') {
      const x = (Date.now() - Date.parse(s.updated_at)) / (fake.partialT * 60000);
      p = Math.min(0.85, 1 - Math.pow(1 - Math.min(1, x), 2));   // rallenta verso la fine, non si completa da sola
    }
    pct = Math.floor(((Math.min(s.step, s.total) + p) / s.total) * 100);
  }
  $('#fk-bar').style.width = pct + '%';
  $('#fk-pct').textContent = pct + '%';
}

// grafici: un punto ogni 3 secondi, valori che oscillano piano
function fkMetrics() {
  const run = fake.mode === 'run';
  const ranges = run ? [[22, 68], [80, 420], [0.6, 3.8]] : [[4, 16], [2, 30], [0.05, 0.6]];
  fake.series.forEach((ser, i) => {
    const [lo, hi] = ranges[i];
    const prev = ser.length ? ser[ser.length - 1] : (lo + hi) / 2;
    let v = prev + (Math.random() - 0.5) * (hi - lo) * 0.12;
    if (Math.random() < 0.03) v += (hi - lo) * 0.3;   // un picco raro
    v = Math.max(lo, Math.min(hi * 1.15, v));
    ser.push(v);
    if (ser.length > 40) ser.shift();
    $('#fk-v' + i).textContent = i === 0 ? Math.round(v) + '%' : i === 1 ? Math.round(v) + ' MB/s' : v.toFixed(1) + 'k IOPS';
    const cv = $('#fk-c' + i), dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const max = Math.max(hi, ...ser) * 1.05;
    g.beginPath();
    ser.forEach((y, k) => g[k ? 'lineTo' : 'moveTo']((k / 39) * w, h - (y / max) * (h - 2) - 1));
    g.strokeStyle = '#8a8a86';
    g.lineWidth = 1.2;
    g.stroke();
  });
  if (Math.random() < 0.3) {
    fake.lastRtt = Math.max(12, Math.min(60, fake.lastRtt + ri(-4, 4)));
    $('#fk-rtt').textContent = `rtt ${fake.lastRtt} ms`;
  }
}

function fmtAgo(iso) {
  if (!iso) return '';
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'adesso';
  if (m < 60) return m + ' min fa';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' h fa';
  return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

// peer = l'altra metà: "connesso" quando ha l'app aperta (anche lei sulla schermata finta)
function fkPeer(log) {
  const on = state.otherOnline;
  if (fake.peer !== null && fake.peer !== on && log) fkLine(Date.now(), on ? 'sync-02: sessione aperta, stato allineato' : 'sync-02: sessione chiusa');
  fake.peer = on;
  $('#fk-peer').textContent = on ? 'connesso' : state.otherSeen ? fmtAgo(state.otherSeen) : 'inattivo';
  $('#fk-peer-dot').className = on ? 'ok' : '';
  // messaggi dell'altra metà non ancora letti, travestiti da "delta" in attesa di sincronizzazione
  const n = [...state.messages.values()].filter(m => !isMine(m) && !m.read_at && !isExpired(m)).length;
  $('#fk-peer-seen').textContent = n ? `${n} delta in coda` : 'allineato';
  fkPing();
}
// segnale rosso con le onde: un "Ti penso" arrivato e non ancora visto (nelle ultime 2 ore)
function fkPing() {
  let ans = 0;
  try { ans = +localStorage.getItem('hb-fk-ans') || 0; } catch { /* niente */ }
  const on = [...state.messages.values()].some(m => m.nudge && !isMine(m) && !m.read_at
    && Date.now() - Date.parse(m.created_at) < 2 * 3600e3 && Date.parse(m.created_at) > ans);
  $('#fk-ping').hidden = !on;
}
// pallino rosso acceso: tenendo premuto il titolo "Sync Agent" si risponde "anche io"
// (un "Ti penso" di ritorno), senza entrare nella chat
{
  const title = $('#s-fake .fk-title');
  let t = null, busy = false;
  const stop = () => { clearTimeout(t); t = null; title.classList.remove('hold'); };
  title.addEventListener('pointerdown', () => {
    if (busy || $('#fk-ping').hidden) return;
    title.classList.add('hold');
    t = setTimeout(async () => {
      t = null; busy = true;
      title.classList.remove('hold');
      const r = await sendNudge(true);
      if (r === true) {
        try { localStorage.setItem('hb-fk-ans', String(Date.now())); } catch { /* niente */ }
        fkPing();
        fkLine(Date.now(), `heartbeat → sync-02: ack ricambiato · ${ri(18, 58)} ms`);
      } else if (r === 'wait') fkLine(Date.now(), 'heartbeat → sync-02: rate limit, riprova tra qualche secondo');
      else fkLine(Date.now(), 'heartbeat → sync-02: timeout');
      setTimeout(() => { busy = false; }, 700);
    }, 900);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => title.addEventListener(ev, stop));
  title.addEventListener('contextmenu', e => e.preventDefault());
}
let peerTimer = null;
function fkPeerLater() {
  if (!fake.running) return;
  clearTimeout(peerTimer);
  peerTimer = setTimeout(() => fkPeer(true), ri(1500, 4000));   // con calma, come un sistema vero
}

function fkTimer(fn, ms) { fake.timers.push(setTimeout(fn, ms)); }
function fkNextLine() {
  if (!fake.running) return;
  const pause = Math.random() < 0.12;
  fkTimer(() => {
    if (fake.running && document.visibilityState === 'visible') {
      const pool = fake.mode === 'run' ? FILLERS[fake.story.job % FILLERS.length] : IDLE_FILLERS;
      fkLine(Date.now(), pick(pool)());
    }
    fkNextLine();
  }, pause ? ri(45, 90) * 1000 : ri(6, 18) * 1000);
}

async function startFake() {
  const story = await loadStory();
  const key = story ? [story.job, story.seed, story.step, story.updated_at].join('|') : 'none';
  if (fake.running && key === fake.key && fkMode(story) === fake.mode) return;   // già sullo schermo, si continua
  stopFake();
  fake.running = true;
  fake.key = key;
  fake.story = story;
  fake.series = [[], [], []];
  buildFake();
  fkPeer(false);
  for (let i = 0; i < 40; i++) fkMetrics();
  fake.timers.push(setInterval(() => { if (document.visibilityState === 'visible') fkMetrics(); }, 3000));
  fake.timers.push(setInterval(() => { fkProgress(); fkPeer(false); }, 10000));
  fkNextLine();
}
function stopFake() {
  fake.running = false;
  fake.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
  fake.timers = [];
}

function showFake() {
  $('#lock').hidden = true;
  closeAskPop();
  closeViewer();
  closeStories();
  stnClose();
  closePick();
  state.disguised = true;
  state.unlocked = false;
  closeSheet();
  closeGifs();
  input.blur();
  show('s-fake');
  liveIcon();
  updateBadge();
  if (state.brain) startFake().catch(console.error);
  capPaintBadges();
}

// per entrare: tieni premuto circa un secondo sul numero di versione
let unlockTimer = null;
$('#fk-ver').addEventListener('pointerdown', () => {
  clearTimeout(unlockTimer);
  unlockTimer = setTimeout(() => {
    navigator.vibrate?.(15);
    lock.fromFake = true;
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
// singoli messaggi eliminati (sempre solo da questo dispositivo)
const hiddenKey = () => 'hb-hidden-' + state.brain.id;
let hiddenCache = { key: null, ids: new Set() };
function hiddenIds() {
  if (!state.brain) return new Set();
  if (hiddenCache.key !== hiddenKey()) {
    let ids = [];
    try { ids = JSON.parse(localStorage.getItem(hiddenKey()) || '[]'); } catch {}
    hiddenCache = { key: hiddenKey(), ids: new Set(ids) };
  }
  return hiddenCache.ids;
}
function hideId(id) {
  const ids = hiddenIds();
  ids.add(id);
  // i messaggi spariscono comunque dal server: tengo solo gli ultimi 500
  localStorage.setItem(hiddenKey(), JSON.stringify([...ids].slice(-500)));
}
const isCleared = m => {
  const c = clearedAt();
  return (!!c && m.created_at <= c) || hiddenIds().has(m.id);
};

$('#b-panic').onclick = () => {
  if (!state.brain) return;
  const all = [...state.messages.values()];
  if (!all.length) return note('Niente da cancellare');
  if (!confirm("Cancellare la chat da questo dispositivo?\nSull'altro dispositivo resta visibile.")) return;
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

/* ---------- archivio nascosto: solo su questo dispositivo ----------
   Ogni messaggio visto qui viene copiato in locale (IndexedDB), file compresi:
   quando sul server sparisce dopo le tre ore, qui resta. "Archivia" lo segna tra i salvati.
   Si apre tenendo premuto il logo in alto. L'altra metà non lo vede. */
const arc = { db: null, ids: new Set(), saved: new Set(), queue: [], running: null, ready: null, filter: 'all', tab: 'chat', urls: [], lp: false, sel: null, gen: 0, full: new Map(), thumbs: new Map(), thumbWait: new Map(), thumbQ: Promise.resolve(), io: null, viewing: null };
// foto, video e documenti non salvati restano sul telefono 90 giorni, poi si liberano da soli (il testo resta)
const ARC_KEEP_MS = 90 * 864e5;
const arcLeft = r => ARC_KEEP_MS - (Date.now() - Date.parse(r.created_at));
const daysLeft = r => Math.max(0, Math.ceil(arcLeft(r) / 864e5));

function arcDb() {
  if (!arc.db) arc.db = new Promise((res, rej) => {
    const r = indexedDB.open('hb-archive', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('msgs', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return arc.db;
}
async function arcReq(mode, fn) {
  if (mode === 'readwrite' && !bk.syncing) { bk.dirty = true; bkSoon(15 * 60e3); }
  const db = await arcDb();
  return new Promise((res, rej) => {
    const tx = db.transaction('msgs', mode);
    const req = fn(tx.objectStore('msgs'));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
// scorre l'archivio un record alla volta: i media non restano tutti in memoria insieme
async function arcScan(fn) {
  const db = await arcDb();
  return new Promise((res, rej) => {
    const tx = db.transaction('msgs', 'readonly');
    const cur = tx.objectStore('msgs').openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { fn(c.value); c.continue(); } };
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}
function arcInit() {
  if (!arc.ready) arc.ready = (async () => {
    const old = [];
    await arcScan(r => {
      arc.ids.add(r.id);
      if (r.saved) arc.saved.add(r.id);
      else if (r.data && arcLeft(r) <= 0) old.push({ ...r, data: null });
    });
    return old;
  })().then(old => {
    return Promise.all(old.map(r => {
      r.expired = true;
      return arcReq('readwrite', st => st.put(r)).catch(console.error);
    }));
  }).catch(e => { arc.ready = null; throw e; });
  return arc.ready;
}

/* ---------- backup dell'archivio nascosto ----------
   Cifrato sul telefono (AES-GCM 256) con una chiave ricavata dalla password di coppia
   (PBKDF2, 310.000 passaggi): al server e al file esportato arrivano solo dati illeggibili.
   Dentro: tutti i messaggi dell'archivio e i media salvati a mano (★). */
const bk = { key: null, timer: null, busy: null, db: null };
function bkDb() {
  if (!bk.db) bk.db = new Promise((res, rej) => {
    const r = indexedDB.open('hb-bk', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return bk.db;
}
async function bkKv(mode, fn) {
  const db = await bkDb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = () => rej(tx.error);
  });
}
const bkName = () => state.brain ? `${state.brain.id}/${state.side}` : null;
async function bkKey() {
  if (!bkName()) return null;
  if (bk.key?.for === bkName()) return bk.key.k;
  const v = await bkKv('readonly', st => st.get('key:' + bkName())).catch(() => null);
  bk.key = { for: bkName(), k: v || null };
  return bk.key.k;
}
async function bkFromPassword(pw, brainId, offerRestore) {
  const norm = pw.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('halfbrain-backup|' + brainId), iterations: 310000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const name = `${brainId}/${state.side}`;
  await bkKv('readwrite', st => st.put(k, 'key:' + name));
  bk.key = { for: name, k };
  if (offerRestore) bkOfferRestore().catch(console.error);
  bkSoon();
  return k;
}
async function bkEnc(buf) {
  const k = await bkKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, buf);
  return new Blob([iv, ct], { type: 'application/octet-stream' });
}
async function bkDec(buf) {
  const k = await bkKey();
  const u = new Uint8Array(buf);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12));
}
const bkUpKey = () => 'hb-bk-up-' + bkName();
function bkUp() { try { return new Set(JSON.parse(localStorage.getItem(bkUpKey()) || '[]')); } catch { return new Set(); } }
function bkUpSave(set) { try { localStorage.setItem(bkUpKey(), JSON.stringify([...set])); } catch { /* niente */ } }
function bkSoon(wait = 120000) {   // 2 minuti: più messaggi di fila vanno in un solo salvataggio
  if (!bkName() || bk.syncing) return;
  if (bk.key?.for !== bkName()) { bkKey().then(k => { if (k) bkSoon(wait); }).catch(() => {}); return; }
  if (!bk.key.k) return;
  const due = Date.now() + wait;
  if (bk.timer && bk.due <= due) return;   // c'è già una sincronizzazione prevista prima
  clearTimeout(bk.timer);
  bk.due = due;
  bk.timer = setTimeout(() => { bk.timer = null; bkRun().catch(console.error); }, wait);
}
// segni delle eliminazioni (id + ora), condivisi con gli altri dispositivi tramite il backup
async function bkTombs() { return (await bkKv('readonly', st => st.get('del:' + bkName())).catch(() => null)) || []; }
async function bkTombSave(map) {
  const list = [...map].map(([id, at]) => ({ id, at })).sort((a, b) => b.at - a.at).slice(0, 5000);
  await bkKv('readwrite', st => st.put(list, 'del:' + bkName()));
  return list;
}
async function bkTomb(ids) {
  if (!bkName() || !ids.length) return;
  const m = new Map((await bkTombs()).map(t => [t.id, t.at]));
  const at = Date.now();
  ids.forEach(id => m.set(id, at));
  await bkTombSave(m);
  bk.dirty = true;
  bkSoon();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && bk.timer) { clearTimeout(bk.timer); bk.timer = null; bkRun().catch(console.error); }
  // tornando nell'app si prende subito quello che hanno salvato gli altri dispositivi
  if (document.visibilityState === 'visible' && state.brain && Date.now() - (bk.lastRun || 0) > 10 * 60e3) bkSoon(1500);
});
async function bkRecords() {
  await arcInit();
  if (arc.running) await arc.running;
  return (await arcReq('readonly', st => st.getAll())) || [];
}
// solo i dati dei messaggi, senza i media (has = il media c'è su questo dispositivo)
async function bkRecordsLite() {
  await arcInit();
  if (arc.running) await arc.running;
  const out = [];
  await arcScan(r => { const { data, ...rest } = r; rest.has = !!data; out.push(rest); });
  return out;
}
// impronta del backup sul server (cambia a ogni scrittura): costa poco e evita di riscaricarlo
async function bkRemoteTag() {
  const { data, error } = await bkStore().list(bkName(), { limit: 100, search: 'index.bin' }).catch(e => ({ error: e }));
  if (error) return 'unknown-' + Date.now();   // se l'elenco non riesce si fa la sincronizzazione completa
  const f = (data || []).find(x => x.name === 'index.bin');
  return f ? String(f.metadata?.eTag || f.updated_at || '') + '|' + (f.metadata?.size || '') : 'none';
}
function bkTagGet() { try { return localStorage.getItem('hb-bk-tag-' + bkName()) || ''; } catch { return ''; } }
function bkTagSet(t) { try { localStorage.setItem('hb-bk-tag-' + bkName(), t); } catch { /* niente */ } }
const bkStore = () => sb.storage.from('backups');
// un media che su questo dispositivo non si riesce a tenere si riprova al massimo una volta al giorno
function bkRetryOk(id) {
  let m = {};
  try { m = JSON.parse(localStorage.getItem('hb-bk-retry') || '{}'); } catch { m = {}; }
  const now = Date.now();
  if (now - (m[id] || 0) < 24 * 3600e3) return false;
  m[id] = now;
  for (const k of Object.keys(m)) if (now - m[k] > 7 * 24 * 3600e3) delete m[k];
  try { localStorage.setItem('hb-bk-retry', JSON.stringify(m)); } catch { /* niente */ }
  return true;
}
async function bkMedia(id) {
  const { data } = await bkStore().download(`${bkName()}/m/${encodeURIComponent(id)}.bin`);
  return data ? bkDec(await data.arrayBuffer()) : null;
}
// Sincronizza: legge il backup (scritto anche dagli altri dispositivi della stessa persona),
// porta qui quello che manca, applica ★ ed eliminazioni più recenti, poi scrive l'unione.
async function bkRun() {
  if (!state.brain || !(await bkKey())) return null;
  if (bk.busy) return bk.busy;
  bk.busy = (async () => {
    await ensureAuth();
    bk.lastRun = Date.now();
    const tag = await bkRemoteTag();
    // niente di nuovo qui e niente di nuovo sul server: non si scarica e non si carica niente
    if (!bk.dirty && tag === bkTagGet() && bk.seen) return JSON.parse(localStorage.getItem('hb-bk-last-' + bkName()) || 'null');
    bk.dirty = false;
    let remote = null;
    if (tag !== 'none') {
      // l'indice (oltre 2 MB) si riscarica solo se un altro dispositivo l'ha cambiato: altrimenti vale la copia locale
      const cached = await bkKv('readonly', st => st.get('idx:' + bkName())).catch(() => null);
      if (cached?.tag && cached.tag === tag && cached.idx) remote = cached.idx;
      else {
        try { remote = await bkIndex(); }
        catch (e) { if (e.bkKey) { await bkKeyBad(); return null; } throw e; }
        if (remote && !tag.startsWith('unknown-')) await bkKv('readwrite', st => st.put({ tag, idx: remote }, 'idx:' + bkName())).catch(() => {});
      }
    }
    let all = await bkRecordsLite();
    let changed = false;
    bk.syncing = true;   // le scritture fatte qui non devono far ripartire la sincronizzazione
    try {
      // eliminazioni: unione dei segni locali e remoti
      const tomb = new Map((await bkTombs()).map(t => [t.id, t.at]));
      for (const t of remote?.del || []) if (!(tomb.get(t.id) >= t.at)) tomb.set(t.id, t.at);
      const tombList = await bkTombSave(tomb);
      const local = new Map(all.map(r => [r.id, r]));
      const dead = all.filter(r => tomb.has(r.id)).map(r => r.id);
      if (dead.length) {
        await arcReq('readwrite', st => dead.forEach(id => st.delete(id)));
        dead.forEach(id => { local.delete(id); arc.saved.delete(id); arc.ids.add(id); });
        changed = true;
      }
      // cosa c'è davvero sul server lo dice l'indice; senza indice vale la memoria locale
      const up = remote ? new Set() : bkUp();
      for (const rr of remote?.recs || []) {
        if (tomb.has(rr.id)) continue;
        if (rr.bk_media) up.add(rr.id);   // quel media sul server c'è già
        const lr = local.get(rr.id);
        if (!lr) {
          const r = { ...rr, data: null };
          delete r.bk_media; delete r.has;
          if (rr.bk_media) r.data = await bkMedia(rr.id).catch(() => null);
          await arcReq('readwrite', st => st.put(r));
          const { data: d, ...lite } = r; lite.has = !!d;
          local.set(r.id, lite); arc.ids.add(r.id);
          if (r.saved) arc.saved.add(r.id);
          changed = true;
        } else if ((rr.saved_at || 0) > (lr.saved_at || 0)) {
          const full = await arcReq('readonly', st => st.get(rr.id));
          if (full) {
            full.saved = !!rr.saved; full.saved_at = rr.saved_at;
            if (full.saved && !full.data && rr.bk_media) full.data = await bkMedia(rr.id).catch(() => null);
            await arcReq('readwrite', st => st.put(full));
            lr.has = !!full.data;
          }
          lr.saved = !!rr.saved; lr.saved_at = rr.saved_at;
          if (lr.saved) arc.saved.add(lr.id); else arc.saved.delete(lr.id);
          changed = true;
        }
        // salvato ma col media mancante su questo dispositivo (download fallito prima): si riprova
        if (lr && lr.saved && !lr.has && rr.bk_media && bkRetryOk(rr.id)) {
          const full = await arcReq('readonly', st => st.get(rr.id)).catch(() => null);
          const d = full && !full.data ? await bkMedia(rr.id).catch(() => null) : null;
          if (d) { full.data = d; full.expired = false; await arcReq('readwrite', st => st.put(full)); lr.has = true; changed = true; }
        }
      }
      all = [...local.values()];
      // media dei salvati: si carica solo quello che il server non ha ancora
      const want = new Set();
      for (const r of all) {
        if (!r.saved) continue;
        if (up.has(r.id)) { want.add(r.id); continue; }
        if (!r.has) continue;
        const full = await arcReq('readonly', st => st.get(r.id)).catch(() => null);
        if (!full?.data) continue;
        const { error } = await bkStore().upload(`${bkName()}/m/${encodeURIComponent(r.id)}.bin`, await bkEnc(full.data), { upsert: true, contentType: 'application/octet-stream' });
        if (error) throw error;
        up.add(r.id); want.add(r.id); bkUpSave(up);
      }
      // i media non più salvati da nessuna parte spariscono dal server
      const gone = [...up].filter(id => !want.has(id));
      if (gone.length) {
        await bkStore().remove(gone.map(id => `${bkName()}/m/${encodeURIComponent(id)}.bin`));
        gone.forEach(id => up.delete(id));
      }
      bkUpSave(up);
      const recs = all.map(r => { const { has, data, ...x } = r; x.bk_media = want.has(r.id); return x; }).sort((x, y) => x.id < y.id ? -1 : 1);
      // se niente è cambiato rispetto all'ultima scrittura, non si riscrive
      const sig = `${recs.length}|${recs.reduce((n, r) => n + (r.saved ? 1 : 0), 0)}|${recs.reduce((n, r) => n + (r.saved_at || 0), 0)}|${tombList.length}|${recs.at(-1)?.id || ''}`;
      let last = null;
      try { last = JSON.parse(localStorage.getItem('hb-bk-last-' + bkName()) || 'null'); } catch { /* niente */ }
      let at = remote?.at || new Date().toISOString();
      // se dopo l'unione l'indice è uguale a quello già sul server (capita quando un altro dispositivo
      // ha appena salvato gli stessi messaggi), non si riscrive: prima ogni messaggio faceva rimbalzare
      // l'indice da 2 MB tra tutti i dispositivi
      const rsig = remote?.recs ? `${remote.recs.length}|${remote.recs.reduce((n, r) => n + (r.saved ? 1 : 0), 0)}|${remote.recs.reduce((n, r) => n + (r.saved_at || 0), 0)}|${(remote.del || []).length}|${[...remote.recs].sort((x, y) => x.id < y.id ? -1 : 1).at(-1)?.id || ''}` : null;
      const rmed = new Set((remote?.recs || []).filter(r => r.bk_media).map(r => r.id));
      const sameAsRemote = rsig === sig && [...want].every(id => rmed.has(id));
      if (!sameAsRemote && !(last?.sig === sig && remote?.at === last?.at)) {
        at = new Date().toISOString();
        const idx = { v: 2, at, recs, del: tombList };
        const { error } = await bkStore().upload(`${bkName()}/index.bin`, await bkEnc(new TextEncoder().encode(JSON.stringify(idx))), { upsert: true, contentType: 'application/octet-stream' });
        if (error) throw error;
        const nt = await bkRemoteTag().catch(() => '');
        bkTagSet(nt);
        if (nt && !nt.startsWith('unknown-') && nt !== 'none') await bkKv('readwrite', st => st.put({ tag: nt, idx }, 'idx:' + bkName())).catch(() => {});
      } else bkTagSet(tag);
      bk.seen = true;
      const info = { at, n: all.length, m: want.size, sig };
      try { localStorage.setItem('hb-bk-last-' + bkName(), JSON.stringify(info)); } catch { /* niente */ }
      if (changed && $('#s-archive').classList.contains('active')) renderArchive();
      return info;
    } finally { bk.syncing = false; }
  })().catch(e => { bk.dirty = true; throw e; }).finally(() => { bk.busy = null; });
  return bk.busy;
}
// null = non c'è ancora nessun backup; un errore di rete o una chiave diversa fermano tutto,
// così un dispositivo non sovrascrive mai il backup degli altri con il solo suo archivio
async function bkIndex() {
  const { data, error } = await bkStore().download(`${bkName()}/index.bin`);
  if (error) {
    const st = String(error.statusCode || error.status || error.originalError?.status || '');
    if (/not.?found|does not exist|404/i.test(String(error.message || '') + ' ' + st) || st === '400' && /object/i.test(String(error.message || ''))) return null;
    throw error;
  }
  if (!data) return null;
  let plain;
  try { plain = await bkDec(await data.arrayBuffer()); }
  catch { const e = new Error('bk-key'); e.bkKey = true; throw e; }
  return JSON.parse(new TextDecoder().decode(plain));
}
// la chiave di questo dispositivo non apre il backup: la si dimentica e si chiede di nuovo la password
async function bkKeyBad() {
  await bkKv('readwrite', st => st.delete('key:' + bkName())).catch(() => {});
  bk.key = { for: bkName(), k: null };
  note('La password di coppia di questo dispositivo non apre il backup: Archivio → Backup → Attiva e riscrivila');
}
// rimette nell'archivio i record (e i media) che mancano; quelli già presenti restano come sono
async function bkMerge(recs, getMedia) {
  await arcInit();
  let n = 0, m = 0;
  for (const rec of recs) {
    if (arc.ids.has(rec.id)) continue;
    const r = { ...rec };
    const media = r.bk_media; delete r.bk_media;
    r.data = null;
    if (media) { try { r.data = await getMedia(rec.id); if (r.data) m++; } catch (e) { console.error(e); } }
    await arcReq('readwrite', st => st.put(r));
    arc.ids.add(r.id);
    if (r.saved) arc.saved.add(r.id);
    n++;
  }
  return { n, m };
}
async function bkRestore() {
  note('Ripristino in corso…');
  const idx = await bkIndex();
  if (!idx) return note('Nessun backup trovato');
  const up = bkUp();
  const res = await bkMerge(idx.recs, async id => {
    const { data } = await bkStore().download(`${bkName()}/m/${encodeURIComponent(id)}.bin`);
    if (!data) return null;
    up.add(id);
    return bkDec(await data.arrayBuffer());
  });
  bkUpSave(up);
  if ($('#s-archive').classList.contains('active')) renderArchive();
  note(res.n ? `Ripristinati ${res.n} messaggi` + (res.m ? ` e ${res.m} media` : '') : 'L\'archivio era già completo');
}
async function bkOfferRestore() {
  const idx = await bkIndex().catch(() => null);
  if (!idx?.recs?.length) return;
  await arcInit();
  const missing = idx.recs.filter(r => !arc.ids.has(r.id)).length;
  if (!missing) return;
  const when = new Date(idx.at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  pickMenu(`C'è un backup del tuo archivio (${when}): ${missing} messaggi non sono su questo telefono.`, [
    ['Ripristina', () => bkRestore().catch(e => { console.error(e); note('Ripristino non riuscito: ' + errIt(e)); })],
    ['Non ora', null, 'dim'],
  ]);
}

/* file da salvare dove si vuole (File, iCloud, Drive): stesso contenuto e stessa cifratura del backup */
async function bkExportBuild() {
  const all = await bkRecords();
  const parts = [], recs = [];
  let off = 0;
  for (const r of all) {
    const rec = { ...r, data: undefined };
    if (r.saved && r.data) { rec.bk_off = off; rec.bk_len = r.data.byteLength; off += r.data.byteLength; parts.push(r.data); }
    recs.push(rec);
  }
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, at: new Date().toISOString(), recs }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.byteLength);
  const plain = await new Blob([new TextEncoder().encode('HBK1'), len, head, ...parts]).arrayBuffer();
  const day = new Date().toISOString().slice(0, 10);
  return new File([await bkEnc(plain)], `sync-${day}.bin`, { type: 'application/octet-stream' });
}
async function bkExport() {
  note('Preparo il file…');
  let f;
  try { f = await bkExportBuild(); } catch (e) { console.error(e); return note('File non creato: ' + errIt(e)); }
  // condividere richiede un tocco: il file è pronto, si sceglie dove metterlo
  pickMenu(`File pronto (${fmtSize(f.size)}). Cifrato: si apre solo da halfbrain con la password di coppia.`, [
    ['Salva il file…', () => {
      if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {});
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
    }],
    ['Annulla', null, 'dim'],
  ]);
}
$('#bk-file').onchange = async () => {
  const f = $('#bk-file').files[0];
  $('#bk-file').value = '';
  if (!f) return;
  note('Importo il file…');
  try {
    const plain = new Uint8Array(await bkDec(await f.arrayBuffer()));
    if (new TextDecoder().decode(plain.slice(0, 4)) !== 'HBK1') throw new Error('formato');
    const len = new DataView(plain.buffer, plain.byteOffset + 4, 4).getUint32(0);
    const idx = JSON.parse(new TextDecoder().decode(plain.slice(8, 8 + len)));
    const body = 8 + len;
    const recs = idx.recs.map(r => ({ ...r, bk_media: r.bk_off != null }));
    const byId = new Map(idx.recs.map(r => [r.id, r]));
    const res = await bkMerge(recs.map(r => { const o = { ...r }; delete o.bk_off; delete o.bk_len; return o; }), async id => {
      const r = byId.get(id);
      return plain.slice(body + r.bk_off, body + r.bk_off + r.bk_len).buffer;
    });
    if ($('#s-archive').classList.contains('active')) renderArchive();
    note(res.n ? `Importati ${res.n} messaggi` + (res.m ? ` e ${res.m} media` : '') : 'Niente di nuovo nel file');
  } catch (e) {
    console.error(e);
    note(e?.name === 'OperationError' ? 'Il file non si apre con questa password' : 'File non valido');
  }
};

// la password si chiede una volta sola per telefono, e si controlla prima di usarla
function bkAskPassword() {
  return new Promise(resolve => {
    $('#bk-pw').value = ''; $('#bk-err').textContent = '';
    $('#bk-pass').hidden = false;
    input.blur();
    $('#bk-pw').focus();
    const done = v => { $('#bk-pass').hidden = true; $('#bk-pw').blur(); resolve(v); };
    $('#bk-cancel').onclick = () => done(null);
    $('#bk-form').onsubmit = async e => {
      e.preventDefault();
      const pw = $('#bk-pw').value;
      if (!pw) return;
      $('#bk-ok').disabled = true;
      try {
        const h = await passHash(pw);
        let ok = false;
        try { ok = JSON.parse(localStorage.getItem('hb-key') || 'null')?.h === h; } catch { /* niente */ }
        if (!ok) { const { data } = await sb.rpc('enter_brain', { p_hash: h, p_side: state.side }); ok = data?.brain?.id === state.brain?.id; }
        if (!ok) { $('#bk-err').textContent = 'Password sbagliata'; return; }
        await bkFromPassword(pw, state.brain.id, false);
        done(true);
      } catch (err2) { $('#bk-err').textContent = errIt(err2); }
      finally { $('#bk-ok').disabled = false; }
    };
  });
}
async function bkNeedKey() {
  if (await bkKey()) return true;
  return !!(await bkAskPassword());
}
const bkGo = fn => async () => { if (await bkNeedKey()) fn().catch(e => { console.error(e); note('Non riuscito: ' + errIt(e)); }); };
$('#b-arc-bk').onclick = async () => {
  const on = !!(await bkKey());
  let last = null;
  try { last = JSON.parse(localStorage.getItem('hb-bk-last-' + bkName()) || 'null'); } catch { /* niente */ }
  const when = last ? new Date(last.at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  const title = !on ? 'Backup non attivo su questo telefono: serve la password di coppia, una volta sola.'
    : when ? `Backup e sincronizzazione tra i tuoi dispositivi · ultimo ${when} · ${last.n} messaggi, ${last.m} media salvati`
    : 'Backup cifrato automatico attivo: il primo parte tra poco.';
  pickMenu(title, [
    ...(on ? [] : [['Attiva il backup', bkGo(async () => { note('Backup attivo'); await bkOfferRestore(); })]]),
    ['Sincronizza adesso', bkGo(async () => {
      note('Sincronizzo…');
      bk.dirty = true;
      const r = await bkRun();
      if (r) note(`Fatto · ${r.n} messaggi, ${r.m} media salvati`);
    })],
    ['Ripristina dal backup', bkGo(bkRestore)],
    ['Esporta file (iCloud, Drive…)', bkGo(bkExport)],
    ['Importa da file', bkGo(async () => $('#bk-file').click())],
    ['Chiudi', null, 'dim'],
  ]);
};

function archive(m) {
  if (m?.nudge || m?.call) return;
  if (m?.once) return;   // le istantanee entrano nell'archivio solo se le salvi mentre le guardi
  if (!m?.id || arc.ids.has(m.id) || arc.queue.some(q => q.id === m.id)) return;
  arc.queue.push(m);
  arcPump();
}
function arcPump() {
  if (!arc.running) arc.running = (async () => {
    try {
      await arcInit();
      while (arc.queue.length) {
        const m = arc.queue.shift();
        if (arc.ids.has(m.id)) continue;
        const orig = m.reply_to && state.messages.get(m.reply_to);
        const rec = {
          id: m.id, brain_id: m.brain_id, created_at: m.created_at, mine: isMine(m),
          body: m.body || null, gif_url: m.gif_url || null,
          file_name: m.file_name || null, file_type: m.file_type || null, file_size: m.file_size || null,
          quote: orig ? snippet(orig) : null, saved: false, archived_at: new Date().toISOString(), data: null,
        };
        if (m.file_path) {
          try {
            const u = await signedUrl(m.file_path);
            if (u) rec.data = await (await fetch(u)).arrayBuffer();
          } catch (e) { console.error(e); }
        }
        try { await arcReq('readwrite', st => st.put(rec)); }
        catch (e) {
          // spazio pieno o altro: si salva almeno il testo, senza il file
          console.error(e);
          if (rec.data) { rec.data = null; await arcReq('readwrite', st => st.put(rec)).catch(console.error); }
        }
        arc.ids.add(m.id);   // in ogni caso non si riprova a ogni controllo (prima riscaricava il file ogni 8 secondi)
      }
    } finally { arc.running = null; }
  })();
  return arc.running;
}

async function arcEdited(m) {
  try {
    if (arc.running) await arc.running;
    const rec = await arcReq('readonly', st => st.get(m.id));
    if (!rec || rec.body === m.body) return;
    rec.body = m.body;
    rec.edited_at = m.edited_at;
    await arcReq('readwrite', st => st.put(rec));
  } catch (e) { console.error(e); }
}

async function arcSetSaved(id, on) {
  const m = state.messages.get(id);
  if (m) archive(m);
  if (arc.running) await arc.running;
  const rec = await arcReq('readonly', st => st.get(id));
  if (!rec) return note('Archiviazione non riuscita');
  rec.saved = on;
  rec.saved_at = Date.now();
  await arcReq('readwrite', st => st.put(rec));
  if (on) arc.saved.add(id); else arc.saved.delete(id);
  if (!rec.mine) favSignal(id, on);
  bkSoon(5000);
  note(on ? 'Salvato nell\'archivio' : 'Tolto dai salvati');
}
// elimina un solo messaggio, archivio compreso.
// Il proprio sparisce per entrambi (file compreso); quello dell'altra metà solo da questo dispositivo.
$('#a-del').onclick = async () => {
  const id = state.sheetFor;
  const m = id && state.messages.get(id);
  closeSheet();
  if (!m) return;
  if (isMine(m)) {
    if (!confirm('Eliminare il messaggio per tutti e due?\nNon si può annullare.')) return;
    const { error } = await sb.rpc('delete_message', { p_id: id });
    if (error) { console.error(error); return note('Eliminazione non riuscita'); }
    cleanup().catch(console.error);   // toglie dallo Storage l'eventuale file rimasto orfano
  } else {
    if (!confirm("Eliminare questo messaggio da questo dispositivo?\nSull'altro dispositivo resta visibile.")) return;
    try { hideId(id); } catch { return note('Eliminazione non riuscita'); }
    // se non era ancora letto, conta come letto: tra 3 ore sparisce anche dal server
    if (!m.read_at) sb.rpc('mark_read', { ids: [id] }).then(() => {});
  }
  if (state.replyTo === id) setReply(null);
  if (state.editing === id) setEdit(null);
  state.messages.delete(id);
  state.reactions.delete(id);
  renderMessages();
  // via anche dall'archivio nascosto
  arc.queue = arc.queue.filter(q => q.id !== id);
  try {
    if (arc.running) await arc.running;
    await arcReq('readwrite', st => st.delete(id));
  } catch (e) { console.error(e); }
  bkTomb([id]).catch(console.error);
  arc.ids.delete(id);
  arc.saved.delete(id);
  navigator.vibrate?.(15);
  note('Eliminato');
};

$('#a-save').onclick = () => {
  const id = state.sheetFor;
  closeSheet();
  if (id) arcSetSaved(id, !arc.saved.has(id)).catch(e => { console.error(e); note('Archiviazione non riuscita'); });
};

async function openArchive() {
  $('#menu').hidden = true;
  closeSheet();
  input.blur();
  arc.sel = null;
  show('s-archive');
  await renderArchive();
}
async function renderArchive() {
  const gen = ++arc.gen;
  // filtro e scheda si accendono subito, prima di leggere l'archivio
  $('#arc-all').classList.toggle('on', arc.filter === 'all');
  $('#arc-saved').classList.toggle('on', arc.filter === 'saved');
  document.querySelectorAll('#arc-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === arc.tab));
  await arcInit().catch(console.error);
  if (arc.running) await arc.running;
  // solo i dati dei messaggi: foto, video e audio si leggono quando compaiono sullo schermo
  let all = [];
  try { await arcScan(r => { const { data, ...x } = r; x.has = !!data; x.bytes = data?.byteLength || 0; all.push(x); }); } catch (e) { console.error(e); }
  if (gen !== arc.gen) return;   // nel frattempo è partito un aggiornamento più recente
  arcFreeFull();
  arc.urls.forEach(u => URL.revokeObjectURL(u));
  arc.urls = [];
  arcLazyReset();
  all.sort((a, b) => a.created_at.localeCompare(b.created_at));
  const kept = arc.filter === 'saved' ? all.filter(r => r.saved) : all;
  const bytes = all.reduce((n, r) => n + (r.bytes || 0), 0);
  $('#arc-count').textContent = all.length
    ? `${all.length} messaggi · ${arc.saved.size} salvati` + (bytes ? ` · ${fmtSize(bytes)}` : '') : '';
  const box = $('#arc-list');
  box.replaceChildren();
  box.className = arc.tab === 'media' ? 'grid' : arc.tab === 'chat' ? '' : 'rows';
  box.style.setProperty('--cols', arc.cols);
  box.classList.toggle('one', arc.tab === 'media' && arc.cols === 1);
  $('#arc-when').hidden = true;
  const shown = arc.tab === 'media' ? kept.filter(isMedia)
    : arc.tab === 'file' ? kept.filter(isDoc).reverse()
    : arc.tab === 'link' ? kept.filter(r => linksOf(r.body).length).reverse()
    : kept;
  $('#arc-empty').hidden = shown.length > 0;
  $('#arc-empty').textContent = {
    chat: arc.filter === 'saved' ? 'Nessun messaggio salvato.' : 'Archivio vuoto.',
    media: 'Nessuna foto o video.', file: 'Nessun documento.', link: 'Nessun link.',
  }[arc.tab];
  if (arc.tab !== 'chat') { arcRenderTab(box, shown); return arcSelPaint(); }
  let day = '';
  for (const r of shown) {
    const d = new Date(r.created_at).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    if (d !== day) {
      day = d;
      const h = document.createElement('div');
      h.className = 'arc-day';
      h.textContent = d;
      box.append(h);
    }
    box.append(arcItem(r));
  }
  box.scrollTop = box.scrollHeight;
  arcSelPaint();
}
function arcItem(r) {
  const el = document.createElement('div');
  el.className = 'msg ' + (r.mine ? 'mine' : 'theirs');
  el.dataset.id = r.id;
  if (r.quote) {
    const q = document.createElement('div');
    q.className = 'quote';
    q.textContent = r.quote;
    el.append(q);
  }
  if (r.gif_url && GIF_RE.test(r.gif_url)) {
    const img = document.createElement('img');
    img.className = 'shot'; img.alt = 'GIF'; img.src = r.gif_url;
    img.onclick = () => openViewer(r.gif_url, null);
    el.append(img);
  }
  if (r.file_name && r.has && (r.file_type || '').startsWith('audio/')) {
    const a = document.createElement('audio');
    a.controls = true; a.preload = 'none';
    a.className = 'arc-audio';
    arcLazy(a, r, 'full');
    el.append(a);
  } else if (r.file_name) {
    if ((r.file_type || '').startsWith('image/') && r.has) {
      const img = document.createElement('img');
      img.className = 'shot'; img.alt = r.file_name; img.decoding = 'async';
      img.style.minHeight = '120px';
      img.onload = () => { img.style.minHeight = ''; };
      arcLazy(img, r, 'thumb');
      img.onclick = () => arcView(r);
      el.append(img);
    } else {
      const b = document.createElement('button');
      b.className = 'file';
      b.innerHTML = '<span class="ic">◧</span><span><div class="nm"></div><div class="sz"></div></span>';
      b.querySelector('.nm').textContent = r.file_name;
      b.querySelector('.sz').textContent = r.has ? fmtSize(r.file_size || r.bytes)
        : r.expired ? 'file scaduto (90 giorni)' : 'non scaricato';
      b.onclick = () => r.has ? arcView(r) : note('File non disponibile');
      el.append(b);
    }
  }
  if (r.body) {
    const t = document.createElement('div');
    t.className = 'bubble';
    t.textContent = r.body;
    el.append(t);
  }
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = (r.saved ? '★ ' : '') + (r.edited_at ? 'modificato · ' : '') + fmtTime(r.created_at)
    + (r.has && !r.saved && daysLeft(r) <= 14 ? ` · il file scade tra ${daysLeft(r)} g` : '');
  el.append(meta);
  return el;
}
/* ---------- archivio: Media / File / Link, come in Telegram ---------- */
const isImg = r => (r.file_type || '').startsWith('image/');
const isVideo = r => (r.file_type || '').startsWith('video/');
const isMedia = r => (r.file_name && r.has && (isImg(r) || isVideo(r))) || (r.gif_url && GIF_RE.test(r.gif_url));
const isDoc = r => r.file_name && !((isImg(r) || isVideo(r)) && r.has) && !(r.expired && (isImg(r) || isVideo(r)));
function linksOf(text) {
  if (!text) return [];
  const out = [];
  const re = /\b(?:https?:\/\/|www\.)[^\s<>"]+|(?<![@\w.\/-])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|it|org|net|io|eu|me|app|dev|ly|be|tv|co)(?:\/[^\s<>"]*)?(?=[\s.,;:!?)]|$)/gi;
  for (let u of text.match(re) || []) {
    u = u.replace(/[.,;:!?)\]'"»]+$/, '');
    if (!/^https?:/i.test(u)) u = 'https://' + u;
    try { new URL(u); out.push(u); } catch { /* non è un link */ }
  }
  return [...new Set(out)];
}
/* Media dell'archivio: si leggono dal dispositivo solo quando compaiono sullo schermo.
   Per le foto si usa una miniatura piccola (una foto da 12 MP aperta intera occupa ~48 MB:
   tante insieme facevano chiudere l'app su iPhone); l'originale si apre solo toccandola. */
const ARC_THUMB = 480, ARC_THUMBS_MAX = 300, ARC_FULL_MAX = 4;
async function arcData(id) {
  const rec = await arcReq('readonly', st => st.get(id)).catch(() => null);
  return rec?.data ? new Blob([rec.data], { type: rec.file_type || 'application/octet-stream' }) : null;
}
// originali aperti: ne restano pochi, i più vecchi si liberano
async function arcFull(r) {
  const hit = arc.full.get(r.id);
  if (hit) { arc.full.delete(r.id); arc.full.set(r.id, hit); return hit; }
  const b = await arcData(r.id);
  if (!b) return null;
  const u = URL.createObjectURL(b);
  arc.full.set(r.id, u);
  while (arc.full.size > ARC_FULL_MAX) { const [k, v] = arc.full.entries().next().value; arc.full.delete(k); if (!arc.viewing?.includes(v)) URL.revokeObjectURL(v); }
  return u;
}
function arcFreeFull() {
  for (const [k, v] of arc.full) if (!arc.viewing?.includes(v)) { URL.revokeObjectURL(v); arc.full.delete(k); }
}
// miniature: una alla volta, così non si aprono mai tante foto intere insieme
function arcThumb(r) {
  const hit = arc.thumbs.get(r.id);
  if (hit) return Promise.resolve(hit);
  if (arc.thumbWait.has(r.id)) return arc.thumbWait.get(r.id);
  const p = (arc.thumbQ = arc.thumbQ.then(async () => {
    const b = await arcData(r.id);
    if (!b) return null;
    let out = null;
    try {
      const src = URL.createObjectURL(b);
      try {
        const img = await loadImg(src);
        const w = img.naturalWidth, h = img.naturalHeight;
        const k = Math.min(1, ARC_THUMB / Math.max(w, h));
        if (k >= 1 && b.size < 400e3) out = new Blob([b], { type: b.type });
        else {
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
          c.width = c.height = 0;
        }
        img.src = '';
      } finally { URL.revokeObjectURL(src); }
    } catch (e) { console.error(e); }
    if (!out) return null;
    const u = URL.createObjectURL(out);
    arc.thumbs.set(r.id, u);
    while (arc.thumbs.size > ARC_THUMBS_MAX) { const [k, v] = arc.thumbs.entries().next().value; arc.thumbs.delete(k); URL.revokeObjectURL(v); }
    return u;
  }).catch(e => { console.error(e); return null; }).finally(() => arc.thumbWait.delete(r.id)));
  arc.thumbWait.set(r.id, p);
  return p;
}
function arcLazyReset() {
  arc.io?.disconnect();
  arc.io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      arc.io.unobserve(e.target);
      e.target.__arcLoad?.();
    }
  }, { root: $('#arc-list'), rootMargin: '700px 0px' }) : null;
}
// collega un elemento al suo media: si carica quando arriva vicino allo schermo
function arcLazy(el, r, kind) {
  el.__arcLoad = async () => {
    const gen = arc.gen;
    let u = null;
    if (kind === 'thumb') u = await arcThumb(r);
    else { const b = await arcData(r.id); if (b) { u = URL.createObjectURL(b); arc.urls.push(u); } }
    if (gen !== arc.gen || !el.isConnected) return;
    if (u) el.src = kind === 'video' ? u + '#t=0.1' : u;
    else if (el.tagName === 'IMG') el.alt = 'Non disponibile';
  };
  if (arc.io) arc.io.observe(el); else el.__arcLoad();
}
// tocco su un media: apre l'originale
async function arcView(r) {
  const u = await arcFull(r);
  if (!u) return note(r.expired ? 'Il file è scaduto dopo 90 giorni' : 'File non disponibile');
  arc.viewing = [u];
  if (isImg(r)) openViewer(u, () => arcOpenFile(u, r.file_name), false, { onClose: () => { arc.viewing = null; } });
  else if (isVideo(r) || (r.file_type || '').startsWith('audio/')) openViewer(u, () => arcOpenFile(u, r.file_name), true, { onClose: () => { arc.viewing = null; } });
  else { arc.viewing = null; arcOpenFile(u, r.file_name); }
}
function arcMonth(box, r, state) {
  const m = new Date(r.created_at).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  if (m === state.m) return;
  state.m = m;
  const h = document.createElement('div');
  h.className = 'arc-day arc-month';
  h.textContent = m;
  box.append(h);
}
function arcBadge(r) {
  if (r.saved) return '★';
  if (r.has && daysLeft(r) <= 14) return daysLeft(r) + ' g';
  return '';
}
function arcRenderTab(box, list) {
  // Media come la libreria Foto: griglia continua, dalla più vecchia alla più recente, si parte dal fondo
  if (arc.tab === 'media') {
    for (const r of list) box.append(arcTile(r));
    box.scrollTop = box.scrollHeight;
    requestAnimationFrame(arcWhen);
    return;
  }
  const st = { m: '' };
  for (const r of list) {
    arcMonth(box, r, st);
    if (arc.tab === 'media') box.append(arcTile(r));
    else if (arc.tab === 'file') box.append(arcDocRow(r));
    else for (const u of linksOf(r.body)) box.append(arcLinkRow(r, u));
  }
  box.scrollTop = 0;
}
function arcTile(r) {
  const el = document.createElement('button');
  el.className = 'tile';
  el.dataset.jump = r.id;
  el.dataset.when = r.created_at;
  const gif = !r.file_name && r.gif_url;
  if (isVideo(r)) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata';
    arcLazy(v, r, 'video');
    v.onloadedmetadata = () => {
      if (v.videoWidth) el.style.setProperty('--ar', (v.videoHeight / v.videoWidth * 100).toFixed(2) + '%');
      if (!isFinite(v.duration)) return;
      const s = Math.round(v.duration);
      const d = document.createElement('i');
      d.className = 'dur';
      d.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      el.append(d);
    };
    el.append(v);
  } else {
    const img = document.createElement('img');
    img.alt = ''; img.decoding = 'async';
    if (gif) { img.loading = 'lazy'; img.src = r.gif_url; } else arcLazy(img, r, 'thumb');
    img.onload = () => { if (img.naturalWidth) el.style.setProperty('--ar', (img.naturalHeight / img.naturalWidth * 100).toFixed(2) + '%'); };
    el.append(img);
  }
  if (gif) { const t = document.createElement('i'); t.className = 'gif'; t.textContent = 'GIF'; el.append(t); }
  if (r.saved) { const t = document.createElement('i'); t.className = 'fav'; t.textContent = '★'; el.append(t); }
  else if (r.has && daysLeft(r) <= 14) { const t = document.createElement('i'); t.className = 'left'; t.textContent = daysLeft(r) + ' g'; el.append(t); }
  el.onclick = () => {
    if (arc.lp) return (arc.lp = false);
    if (gif) openViewer(r.gif_url, null);
    else arcView(r);
  };
  return el;
}
function fileIcon(r) {
  const ext = (r.file_name.split('.').pop() || '').toLowerCase();
  if (isImg(r)) return 'IMG';
  if (isVideo(r)) return 'VID';
  if ((r.file_type || '').startsWith('audio/')) return 'AUD';
  return ext && ext.length <= 4 && ext !== r.file_name.toLowerCase() ? ext.toUpperCase() : 'FILE';
}
function arcDocRow(r) {
  const el = document.createElement('button');
  el.className = 'arow' + (r.has ? '' : ' gone');
  el.dataset.jump = r.id;
  el.innerHTML = '<span class="aic"></span><span class="atx"><b></b><small></small></span><em></em>';
  el.querySelector('.aic').textContent = fileIcon(r);
  el.querySelector('b').textContent = r.file_name;
  const when = new Date(r.created_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  el.querySelector('small').textContent = r.has ? `${fmtSize(r.file_size || r.bytes)} · ${when}`
    : `${r.expired ? 'scaduto' : 'non scaricato'} · ${when}`;
  el.querySelector('em').textContent = arcBadge(r);
  el.onclick = () => {
    if (arc.lp) return (arc.lp = false);
    if (!r.has) return note(r.expired ? 'Il file è scaduto dopo 90 giorni' : 'File non disponibile');
    arcView(r);
  };
  return el;
}
function arcLinkRow(r, u) {
  const el = document.createElement('button');
  el.className = 'arow link';
  el.dataset.jump = r.id;
  el.innerHTML = '<span class="aic"></span><span class="atx"><b></b><small></small><span class="snip"></span></span>';
  const host = new URL(u).hostname.replace(/^www\./, '');
  el.querySelector('.aic').textContent = host[0]?.toUpperCase() || '↗';
  el.querySelector('b').textContent = host;
  el.querySelector('small').textContent = u;
  let rest = r.body;
  for (const l of r.body.match(/\S+/g) || []) if (linksOf(l).length) rest = rest.replace(l, ' ');
  rest = rest.replace(/\s+/g, ' ').trim();
  el.querySelector('.snip').textContent = rest.length > 90 ? rest.slice(0, 90) + '…' : rest;
  el.onclick = () => {
    if (arc.lp) return (arc.lp = false);
    window.open(u, '_blank', 'noopener');
  };
  return el;
}
// in Media: data in alto che segue lo scorrimento, come in Foto
function arcWhen() {
  const box = $('#arc-list'), w = $('#arc-when');
  if (arc.tab !== 'media' || !box.firstElementChild) { w.hidden = true; return; }
  const top = box.getBoundingClientRect().top + 4;
  let t = null;
  for (const el of box.children) { if (el.getBoundingClientRect().bottom > top) { t = el; break; } }
  if (!t) return;
  const d = new Date(t.dataset.when);
  w.textContent = d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  w.hidden = false;
}
$('#arc-list').addEventListener('scroll', () => { if (arc.tab === 'media') arcWhen(); }, { passive: true });
// due dita sulla griglia: più grandi o più piccole (1, 3 o 5 per riga)
{
  const COLS = [1, 3, 5];
  try { arc.cols = +localStorage.getItem('hb-cols') || 3; } catch { arc.cols = 3; }
  if (!COLS.includes(arc.cols)) arc.cols = 3;
  const box = $('#arc-list');
  let d0 = 0;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const setCols = n => {
    if (n === arc.cols) return;
    // tiene ferma la foto al centro mentre cambia la griglia
    const mid = box.getBoundingClientRect().top + box.clientHeight / 2;
    const anchor = [...box.children].find(el => el.getBoundingClientRect().bottom > mid);
    arc.cols = n;
    box.style.setProperty('--cols', n);
    box.classList.toggle('one', n === 1);
    try { localStorage.setItem('hb-cols', n); } catch { /* niente memoria */ }
    anchor?.scrollIntoView({ block: 'center' });
    navigator.vibrate?.(8);
    arcWhen();
  };
  box.addEventListener('touchstart', e => { if (arc.tab === 'media' && e.touches.length === 2) d0 = dist(e.touches); }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (arc.tab !== 'media' || e.touches.length !== 2 || !d0) return;
    e.preventDefault();
    const k = dist(e.touches) / d0, i = COLS.indexOf(arc.cols);
    if (k > 1.35 && i > 0) { setCols(COLS[i - 1]); d0 = dist(e.touches); }
    else if (k < 0.74 && i < COLS.length - 1) { setCols(COLS[i + 1]); d0 = dist(e.touches); }
  }, { passive: false });
  box.addEventListener('touchend', e => { if (e.touches.length < 2) d0 = 0; });
  // sul Mac: pizzico sul trackpad
  let acc = 0;
  box.addEventListener('wheel', e => {
    if (arc.tab !== 'media' || !e.ctrlKey) return;
    e.preventDefault();
    acc += e.deltaY;
    const i = COLS.indexOf(arc.cols);
    if (acc < -40 && i > 0) { setCols(COLS[i - 1]); acc = 0; }
    else if (acc > 40 && i < COLS.length - 1) { setCols(COLS[i + 1]); acc = 0; }
  }, { passive: false });
}

// tieni premuto un elemento di Media / File / Link: torna al messaggio da cui viene
async function arcJump(id) {
  arc.tab = 'chat';
  await renderArchive();
  const el = $(`#arc-list .msg[data-id="${CSS.escape(id)}"]`);
  if (!el) return note('Messaggio non trovato');
  el.scrollIntoView({ block: 'center' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

function arcOpenFile(url, name) {
  const a = document.createElement('a');
  a.href = url; a.download = name || 'file';
  document.body.append(a); a.click(); a.remove();
}

$('#arc-all').onclick = () => { arc.filter = 'all'; renderArchive(); };
document.querySelectorAll('#arc-tabs button').forEach(b => { b.onclick = () => { arc.tab = b.dataset.t; renderArchive(); }; });
$('#arc-saved').onclick = () => { arc.filter = 'saved'; renderArchive(); };
$('#b-arc-back').onclick = () => openChat();
/* ---------- archivio: salvare i media sul dispositivo ----------
   Su iPhone/Android si apre il foglio di condivisione (da lì "Salva immagini" o "Salva su File");
   sul computer i file si scaricano uno dopo l'altro. */
async function arcExport(ids) {
  const files = [];
  let bytes = 0, skipped = 0;
  for (const id of ids) {
    const rec = await arcReq('readonly', st => st.get(id)).catch(() => null);
    if (!rec?.data || !rec.file_name) { skipped++; continue; }
    if (files.length >= 40 || bytes + rec.data.byteLength > 400e6) { skipped++; continue; }
    files.push(new File([rec.data], rec.file_name, { type: rec.file_type || 'application/octet-stream' }));
    bytes += rec.data.byteLength;
  }
  if (!files.length) return note('Tra i selezionati non ci sono foto o file da salvare');
  const extra = skipped ? ` (${skipped} senza file o oltre il limite di 40)` : '';
  const share = navigator.canShare?.({ files }) ? () => navigator.share({ files }).catch(e => { if (e?.name !== 'AbortError') note('Condivisione non riuscita'); }) : null;
  const download = async () => {
    for (const f of files) {
      const u = URL.createObjectURL(f);
      arcOpenFile(u, f.name);
      setTimeout(() => URL.revokeObjectURL(u), 8000);
      await new Promise(r => setTimeout(r, 350));
    }
    note(files.length === 1 ? 'File scaricato' : `${files.length} file scaricati`);
  };
  // il foglio di condivisione va aperto con un tocco: i file sono pronti, si sceglie da qui
  pickMenu(`${files.length === 1 ? '1 file pronto' : files.length + ' file pronti'}${extra}`, [
    ...(share ? [['Salva sul telefono / condividi', share]] : []),
    ['Scarica', download],
    ['Annulla', null, 'dim'],
  ]);
}
$('#b-sel-dl').onclick = () => { if (arc.sel?.size) arcExport([...arc.sel]); };

/* ---------- archivio: selezione multipla ed eliminazione ---------- */
const selKey = el => el.dataset.jump || el.dataset.id;
function arcSelPaint() {
  const on = !!arc.sel;
  $('#s-archive').classList.toggle('selecting', on);
  if (!on) return;
  $$sel().forEach(el => el.classList.toggle('sel', arc.sel.has(selKey(el))));
  const n = arc.sel.size;
  $('#b-sel-del').disabled = !n;
  $('#b-sel-star').disabled = !n;
  $('#b-sel-star').textContent = n && [...arc.sel].every(id => arc.saved.has(id)) ? '☆ Togli' : '★ Salva';
  $('#b-sel-del').textContent = n ? `Elimina (${n})` : 'Elimina';
  $('#b-sel-dl').disabled = !n;
  const all = $$sel().length && [...new Set($$sel().map(selKey))].every(id => arc.sel.has(id));
  $('#b-sel-all').textContent = all ? 'Nessuno' : 'Tutti';
}
const $$sel = () => [...document.querySelectorAll('#arc-list [data-jump], #arc-list .msg[data-id]')];
function arcSelMode(on) {
  arc.sel = on ? new Set() : null;
  document.querySelectorAll('#arc-list .sel').forEach(el => el.classList.remove('sel'));
  arcSelPaint();
}
$('#b-arc-sel').onclick = () => arcSelMode(true);
$('#b-sel-cancel').onclick = () => arcSelMode(false);
$('#b-sel-all').onclick = () => {
  const ids = [...new Set($$sel().map(selKey))];
  const all = ids.length && ids.every(id => arc.sel.has(id));
  ids.forEach(id => all ? arc.sel.delete(id) : arc.sel.add(id));
  arcSelPaint();
};
$('#b-sel-del').onclick = async () => {
  const ids = [...arc.sel];
  if (!ids.length) return;
  const savedN = ids.filter(id => arc.saved.has(id)).length;
  const what = ids.length === 1 ? '1 elemento' : `${ids.length} elementi`;
  if (!confirm(`Eliminare ${what} dall'archivio su questo dispositivo?`
    + (savedN ? `\n${savedN === 1 ? 'Uno è tra i salvati.' : savedN + ' sono tra i salvati.'}` : '')
    + '\nNon si può annullare.')) return;
  try {
    await arcReq('readwrite', st => { ids.forEach(id => st.delete(id)); });
    bkTomb(ids).catch(console.error);
    // arc.ids resta: così un messaggio ancora sul server non torna nell'archivio
    ids.forEach(id => arc.saved.delete(id));
    navigator.vibrate?.(15);
    note(ids.length === 1 ? 'Eliminato' : `Eliminati ${ids.length} elementi`);
  } catch (e) { console.error(e); note('Eliminazione non riuscita'); }
  arc.sel = new Set();
  renderArchive();
};
// ★ su tutti i selezionati (se lo sono già tutti, li toglie dai salvati)
$('#b-sel-star').onclick = async () => {
  const ids = [...arc.sel];
  if (!ids.length) return;
  const on = !ids.every(id => arc.saved.has(id));
  let n = 0;
  for (const id of ids) {
    try {
      const rec = await arcReq('readonly', st => st.get(id));
      if (!rec) continue;
      rec.saved = on;
      rec.saved_at = Date.now();
      await arcReq('readwrite', st => st.put(rec));
      if (on) arc.saved.add(id); else arc.saved.delete(id);
      if (!rec.mine) favSignal(id, on, n > 0);
      n++;
    } catch (e) { console.error(e); }
  }
  navigator.vibrate?.(10);
  bkSoon(5000);
  note(on ? (n === 1 ? 'Salvato' : `${n} salvati`) : (n === 1 ? 'Tolto dai salvati' : `${n} tolti dai salvati`));
  arc.sel = new Set();
  renderArchive();
};
// in modalità selezione un tocco seleziona o toglie, invece di aprire
$('#arc-list').addEventListener('click', e => {
  if (!arc.sel) return;
  const el = e.target.closest('[data-jump], .msg[data-id]');
  if (!el) return;
  e.preventDefault(); e.stopPropagation();
  const id = selKey(el);
  if (arc.sel.has(id)) arc.sel.delete(id); else arc.sel.add(id);
  navigator.vibrate?.(6);
  arcSelPaint();
}, true);
// cambiando scheda o filtro la selezione riparte da zero
document.querySelectorAll('#arc-tabs button, #arc-all, #arc-saved').forEach(b =>
  b.addEventListener('click', () => { if (arc.sel) arc.sel = new Set(); }, true));
$('#b-arc-back').addEventListener('click', () => { arc.sel = null; $('#s-archive').classList.remove('selecting'); }, true);

// tieni premuto un messaggio dell'archivio: salvarlo (★), copiarlo o eliminarlo
{
  let t = null, start = null;
  const box = $('#arc-list');
  box.addEventListener('pointerdown', e => {
    if (arc.sel) return;
    const j = e.target.closest('[data-jump]');
    if (j && !e.isPrimary) { clearTimeout(t); t = null; return; }
    if (j) {
      arc.lp = false;
      start = { x: e.clientX, y: e.clientY };
      t = setTimeout(() => { t = null; arc.lp = true; navigator.vibrate?.(12); arcJump(j.dataset.jump); }, 550);
      return;
    }
    const el = e.target.closest('.msg');
    if (!el) return;
    start = { x: e.clientX, y: e.clientY };
    t = setTimeout(async () => {
      t = null;
      navigator.vibrate?.(12);
      const id = el.dataset.id;
      const rec = await arcReq('readonly', st => st.get(id)).catch(() => null);
      if (!rec) return;
      const saved = arc.saved.has(id);
      pickMenu(rec.body ? (rec.body.length > 80 ? rec.body.slice(0, 80) + '…' : rec.body) : (rec.file_name || 'Messaggio'), [
        [saved ? '☆ Togli dai salvati' : '★ Salva', async () => {
          await arcSetSaved(id, !saved).catch(e => { console.error(e); note('Non riuscito'); });
          renderArchive();
        }],
        ...(rec.body ? [['Copia il testo', () => navigator.clipboard?.writeText(rec.body).then(() => note('Copiato'), () => note('Copia non riuscita'))]] : []),
        ...(rec.data && rec.file_name ? [['Salva sul dispositivo', () => setTimeout(() => arcExport([id]), 50)]] : []),
        ['Elimina dall\'archivio', async () => {
          if (!confirm('Eliminare questo messaggio dall\'archivio?')) return;
          await arcReq('readwrite', st => st.delete(id)).catch(console.error);
          bkTomb([id]).catch(console.error);
          arc.saved.delete(id);
          renderArchive();
        }, 'danger'],
        ['Annulla', null, 'dim'],
      ]);
    }, 600);
  });
  box.addEventListener('pointermove', e => {
    if (t && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) { clearTimeout(t); t = null; }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => box.addEventListener(n, () => { clearTimeout(t); t = null; }));
  box.addEventListener('contextmenu', e => { if (e.target.closest('.msg, [data-jump]')) e.preventDefault(); });
}

// per aprire l'archivio: tieni premuto il logo in alto per circa un secondo
{
  let t = null, opened = false;
  const logo = $('#b-menu');
  logo.addEventListener('pointerdown', () => {
    opened = false;
    clearTimeout(t);
    t = setTimeout(() => { opened = true; navigator.vibrate?.(15); openArchive(); }, 800);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => logo.addEventListener(n, () => clearTimeout(t)));
  logo.addEventListener('contextmenu', e => e.preventDefault());
  logo.addEventListener('click', e => { if (opened) { e.stopImmediatePropagation(); opened = false; } }, true);
}

/* ---------- storie: 24 ore, poi spariscono dal server ---------- */
const ST_COLORS = ['#e9675f', '#2f5d4a', '#2b2933', '#c9963b', '#3f5f8f', '#7b4f8e'];
const ST_MS = 5000;
const ST_MUSIC_MS = 15000;   // con la musica, come su Instagram: 15 secondi di canzone

/* --- musica delle storie: anteprime di 30 secondi dal catalogo di Apple (iTunes), senza account.
   Si suonano con un solo <audio>, sbloccato dal primo tocco (su iPhone serve). I brani di Spotify
   delle storie di prima restano un'etichetta che apre Spotify. */
const AUD_SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
const mu = { prev: new Map(), q: 0, playing: null };
const muArt = u => (u || '').replace(/\/\d+x\d+bb\./, '/600x600bb.');
const muRef = ref => /^itunes\/(\d+)$/.exec(ref || '')?.[1] || null;
function itJsonp(url) {
  return new Promise((res, rej) => {
    const cb = 'hbIt' + Math.random().toString(36).slice(2);
    const sc = document.createElement('script');
    const done = v => { delete window[cb]; sc.remove(); clearTimeout(t); v instanceof Error ? rej(v) : res(v); };
    const t = setTimeout(() => done(new Error('timeout')), 9000);
    window[cb] = j => done(j);
    sc.onerror = () => done(new Error('rete'));
    sc.src = url + '&callback=' + cb;
    document.head.append(sc);
  });
}
async function itGet(url) {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url, { signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) return await r.json();
  } catch { /* si riprova in un altro modo */ }
  return itJsonp(url);
}
const muRow = x => ({ id: String(x.trackId), title: x.trackName, artist: x.artistName, art: muArt(x.artworkUrl100), prev: x.previewUrl });
async function muSearch(q) {
  const j = await itGet('https://itunes.apple.com/search?media=music&entity=song&limit=30&country=IT&term=' + encodeURIComponent(q));
  const rows = (j?.results || []).filter(x => x.previewUrl && x.trackId).map(muRow);
  rows.forEach(r => mu.prev.set(r.id, r.prev));
  return rows;
}
async function muPreview(ref) {
  const id = muRef(ref);
  if (!id) return null;
  if (mu.prev.has(id)) return mu.prev.get(id);
  try {
    const j = await itGet('https://itunes.apple.com/lookup?country=IT&id=' + id);
    const u = j?.results?.[0]?.previewUrl || null;
    if (u) mu.prev.set(id, u);
    return u;
  } catch { return null; }
}
const audMuted = () => { try { return localStorage.getItem('hb-st-mute') === '1'; } catch { return false; } };
// va chiamato dentro un tocco: da lì in poi l'iPhone lascia suonare il lettore
function audUnlock() {
  const a = $('#st-aud');
  if (a._ok) return;
  a.src = AUD_SILENT;
  a.play().then(() => { a._ok = true; if (a.src === AUD_SILENT) a.pause(); }).catch(() => {});
}
function audPlay(url, from0 = true) {
  const a = $('#st-aud');
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* niente */ }
  if (a.src !== url) a.src = url;
  if (from0) try { a.currentTime = 0; } catch { /* niente */ }
  a.muted = audMuted();
  a.play().catch(() => {});
  mu.playing = url;
}
function audStop() {
  const a = $('#st-aud');
  a.pause();
  mu.playing = null;
  try { if (navigator.audioSession && !capturing()) navigator.audioSession.type = 'ambient'; } catch { /* niente */ }
}
// in alto, sotto il nome: il titolo del brano e il pulsante per togliere l'audio
function stMusicShow(s) {
  const box = $('#st-music');
  box.replaceChildren();
  box.hidden = !s?.music;
  $('#story').classList.toggle('has-music', !!s?.music);
  if (!s?.music) return audStop();
  const pill = document.createElement(muRef(s.music) ? 'div' : 'a');
  pill.className = 'st-mpill';
  pill.innerHTML = '<b>♪</b><span></span>';
  pill.querySelector('span').textContent = s.music_title || 'Musica';
  box.append(pill);
  if (!muRef(s.music)) {
    pill.href = spUrl(s.music); pill.target = '_blank'; pill.rel = 'noopener';
    pill.onclick = () => stPause(true);
    return audStop();
  }
  const mb = document.createElement('button');
  mb.className = 'st-mute';
  mb.type = 'button';
  const paint = () => { mb.textContent = audMuted() ? '🔇' : '🔊'; mb.setAttribute('aria-label', audMuted() ? 'Attiva l\'audio' : 'Togli l\'audio'); };
  paint();
  mb.addEventListener('pointerdown', e => e.stopPropagation());
  mb.onclick = e => {
    e.stopPropagation();
    try { localStorage.setItem('hb-st-mute', audMuted() ? '0' : '1'); } catch { /* niente */ }
    $('#st-aud').muted = audMuted();
    if (!audMuted() && $('#st-aud').paused && mu.playing) $('#st-aud').play().catch(() => {});
    paint();
  };
  box.append(mb);
}
const stAlive = s => Date.parse(s.expires_at) > Date.now();
const theirStories = () => [...state.stories.values()].filter(s => stAlive(s) && s.side !== state.side)
  .sort((a, b) => a.created_at.localeCompare(b.created_at));
const myStories = () => [...state.stories.values()].filter(s => stAlive(s) && s.side === state.side)
  .sort((a, b) => a.created_at.localeCompare(b.created_at));

async function loadStories() {
  if (!state.brain) return;
  const { data, error } = await sb.from('stories').select('*').eq('brain_id', state.brain.id).order('created_at');
  if (error) return console.error(error);
  state.stories = new Map((data || []).map(s => [s.id, s]));
  renderStoryRing();
}
function setStory(s) {
  state.stories.set(s.id, s);
  renderStoryRing();
  if (st.list?.some(x => x.id === s.id)) stInfo();
}
function renderStoryRing() {
  const theirs = theirStories(), mine = myStories();
  const btn = $('#b-menu');
  btn.classList.toggle('ring', theirs.length > 0);
  btn.classList.toggle('unseen', theirs.some(s => !s.seen_at));
  $('#b-st-view').hidden = !theirs.length;
  $('#b-st-view').textContent = theirs.length === 1 ? 'Guarda la storia' : `Guarda le storie (${theirs.length})`;
  $('#b-st-mine').hidden = !mine.length;
  $('#b-st-mine').textContent = mine.length === 1 ? 'La mia storia' : `Le mie storie (${mine.length})`;
}
setInterval(() => { if (state.brain) renderStoryRing(); }, 60000);

$('#b-st-view').onclick = () => openStories(false);
$('#b-st-mine').onclick = () => openStories(true);
$('#b-st-new').onclick = () => pickMenu('Nuova storia · visibile 24 ore', [
  ['Scatta ora', () => $('#st-cam').click()],
  ['Foto o video dalla galleria', () => $('#st-file').click()],
  ['Solo testo', () => stNew(null)],
  ['Annulla', null, 'dim'],
]);
['#st-file', '#st-cam'].forEach(sel => {
  $(sel).onchange = () => {
    const f = $(sel).files[0];
    $(sel).value = '';
    if (!f) return;
    if (!/^(image|video)\//.test(f.type || '')) return note('Solo foto o video');
    if (f.size > MAX_FILE) return note('File troppo grande (max 25 MB)');
    stNew(f);
  };
});

/* --- composizione --- */
const stn = { file: null, url: null, bg: ST_COLORS[0], music: null, img: null };
// la foto della storia si allarga con due dita e si sposta: si pubblica come la si vede
const stnG = gestures($('#stn-stage'), {
  enabled: () => !!stn.img, min: 1, max: 6, pan: () => true,
  clamp: z => { const r = $('#stn-stage'); keepCenterIn(z, r.clientWidth, r.clientHeight); },
  apply: (z, anim) => {
    if (!stn.img) return;
    stn.img.style.transition = anim ? 'transform .2s ease' : 'none';
    stn.img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
  },
  down: () => { $('#stn-hint').hidden = true; },
  up: (e, tap) => { if (tap) $('#stn-text').focus(); },
});
// disegna la storia come appare: foto sfocata a riempire, sopra la foto inquadrata
async function stnRender() {
  const stage = $('#stn-stage'), W = stage.clientWidth, H = stage.clientHeight, el = stn.img;
  const img = await loadImg(stn.url);
  const nw = img.naturalWidth, nh = img.naturalHeight;
  const OUT = 1440, k = OUT / W;
  const cv = document.createElement('canvas');
  cv.width = OUT; cv.height = Math.round(H * k);
  const cx = cv.getContext('2d');
  // sfocatura che funziona anche dove il canvas non ha "filter": si rimpicciolisce e si riallarga
  const tiny = document.createElement('canvas');
  const c = Math.max(cv.width / nw, cv.height / nh);
  tiny.width = 24; tiny.height = Math.max(1, Math.round(24 * cv.height / cv.width));
  tiny.getContext('2d').drawImage(img, (nw - cv.width / c) / 2, (nh - cv.height / c) / 2, cv.width / c, cv.height / c, 0, 0, tiny.width, tiny.height);
  cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
  cx.drawImage(tiny, 0, 0, cv.width, cv.height);
  cx.fillStyle = 'rgba(0,0,0,.38)';
  cx.fillRect(0, 0, cv.width, cv.height);
  const z = stnG.z, dw = el.offsetWidth * z.s, dh = el.offsetHeight * z.s;
  cx.drawImage(img, (W / 2 + z.x - dw / 2) * k, (H / 2 + z.y - dh / 2) * k, dw * k, dh * k);
  return canvasFile(cv, 'storia.jpg');
}
$('#stn-colors').replaceChildren(...ST_COLORS.map(c => {
  const b = document.createElement('button');
  b.style.background = c;
  b.onclick = () => { stn.bg = c; stnPaint(); };
  return b;
}));
function stnPaint() {
  $('#st-new').style.background = stn.file || stn.edit?.file_path ? '#000' : stn.bg;
  [...$('#stn-colors').children].forEach(b => b.classList.toggle('on', b.style.background && stn.bg === rgbHex(b.style.background)));
}
const rgbHex = c => '#' + (c.match(/\d+/g) || []).slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('');
function stNew(file, quiet) {
  $('#menu').hidden = true;
  stn.edit = null;
  $('#stn-post').textContent = 'Pubblica';
  stn.file = file;
  if (stn.url) URL.revokeObjectURL(stn.url);
  stn.url = file ? URL.createObjectURL(file) : null;
  const stage = $('#stn-stage');
  stage.replaceChildren();
  stnG.reset(false);
  stn.img = null;
  const vid = !!file && file.type.startsWith('video/');
  if (file) {
    if (!vid) {
      // dietro, la stessa foto sfocata riempie lo schermo quando la si rimpicciolisce o sposta
      const bd = document.createElement('img');
      bd.className = 'st-bd';
      bd.src = stn.url;
      stage.append(bd);
    }
    const m = document.createElement(vid ? 'video' : 'img');
    m.src = stn.url;
    if (vid) { m.autoplay = true; m.loop = true; m.muted = true; m.playsInline = true; }
    else stn.img = m;
    stage.append(m);
  }
  $('#st-new').classList.toggle('media', !!file);
  $('#st-new').classList.toggle('photo', !!file && !vid);
  // la foto riceve le dita anche se il foglio di stile non è ancora quello nuovo
  stage.style.pointerEvents = file && !vid ? 'auto' : '';
  $('#stn-hint').hidden = !(file && !vid);
  $('#stn-colors').hidden = !!file;
  const t = $('#stn-text');
  t.value = '';
  t.placeholder = file ? 'Aggiungi una didascalia…' : 'Scrivi…';
  lay.list = [];
  stnMusic(null);
  stnPaint();
  $('#st-new').hidden = false;
  input.blur();
  // solo testo: si scrive nell'editor, e il testo diventa un blocco da spostare e ridimensionare
  t.hidden = !file;
  if (!file && !quiet) tedOpen(null);
}
function stnClose() {
  $('#st-new').hidden = true;
  $('#mus-sheet').hidden = true;
  audStop();
  $('#stn-stage').replaceChildren();
  if (stn.url) URL.revokeObjectURL(stn.url);
  stn.url = null; stn.file = null; stn.img = null; stn.edit = null;
  lay.list = [];
  stnMusic(null);
  tedClose(false);
  stkClose();
}
$('#stn-cancel').onclick = stnClose;

/* --- livelli sopra la storia: testo, sticker, musica ---
   x e y sono frazioni dello schermo, s la grandezza, r la rotazione in radianti.
   Le misure interne sono in "em" e l'em segue la larghezza dello schermo:
   la storia appare uguale su telefoni diversi. */
const lay = { list: [], act: null, pts: new Map(), g: null, moved: false };
const TXT_COLORS = ['#ffffff', '#111111', '#e9675f', '#f5c542', '#4cd07d', '#4aa3ff', '#b57cf6', '#ff8ac2'];
const STK_EMOJI = ['😍', '😂', '🥹', '😘', '🥰', '😎', '🤔', '😴', '🙈', '🤍', '❤️', '🔥', '✨', '🌙', '☀️', '🌧️',
  '🍸', '🍷', '☕', '🍕', '🎶', '📷', '🎨', '🚗', '🏠', '🌊', '🌹', '🍂', '🎄', '🎁', '👀', '💋'];
const layPack = l => {
  const o = { t: l.t, x: +l.x.toFixed(4), y: +l.y.toFixed(4), s: +l.s.toFixed(3), r: +l.r.toFixed(3) };
  if (l.text != null) o.text = String(l.text).slice(0, 300);
  for (const k of ['c', 'b', 'st', 'a', 'f']) if (l[k]) o[k] = l[k];
  return o;
};
/* caratteri per i testi delle storie: arrivano da jsDelivr (lo stesso servizio della libreria),
   il telefono li scarica solo quando servono e poi li tiene in memoria */
const FONTS = {
  app:   { n: 'Classico',   css: 'inherit', w: 700, k: 1 },
  syne:  { n: 'Moderno',    css: "'Syne', sans-serif", w: 700, k: 1, src: 'syne@5.3.1/files/syne-latin-700-normal' },
  play:  { n: 'Serif',      css: "'Playfair Display', serif", w: 600, k: 1.05, src: 'playfair-display@5.3.1/files/playfair-display-latin-600-normal' },
  fra:   { n: 'Editoriale', css: "'Fraunces', serif", w: 600, k: 1.05, src: 'fraunces@5.3.2/files/fraunces-latin-600-normal' },
  mono:  { n: 'Mono',       css: "'Space Mono', monospace", w: 700, k: 0.9, src: 'space-mono@5.3.1/files/space-mono-latin-700-normal' },
  bebas: { n: 'Condensato', css: "'Bebas Neue', sans-serif", w: 400, k: 1.3, src: 'bebas-neue@5.3.1/files/bebas-neue-latin-400-normal' },
  cav:   { n: 'A mano',     css: "'Caveat', cursive", w: 700, k: 1.3, src: 'caveat@5.3.1/files/caveat-latin-700-normal' },
  arch:  { n: 'Forte',      css: "'Archivo Black', sans-serif", w: 400, k: 0.95, src: 'archivo-black@5.3.1/files/archivo-black-latin-400-normal' },
};
{
  const css = Object.values(FONTS).filter(f => f.src).map(f => `@font-face{font-family:${f.css.split(',')[0]};font-weight:${f.w};font-display:swap;`
    + `src:url(https://cdn.jsdelivr.net/npm/@fontsource/${f.src}.woff2) format('woff2')}`).join('\n');
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
}
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// aspetto di un testo: carattere, allineamento, colore, sfondo pieno o velato
function textLook(el, l) {
  const f = FONTS[l.f] || FONTS.app;
  el.style.fontFamily = f.css;
  el.style.fontWeight = f.w;
  el.style.fontSize = (1.75 * f.k) + 'em';
  el.style.textAlign = { l: 'left', r: 'right' }[l.a] || 'center';
  const c = isHex(l.c) ? l.c : '#ffffff';
  const box = l.st === 'box' || l.st === 'soft';
  // i testi fatti prima avevano un colore solo: lo sfondo, con il testo chiaro o scuro di conseguenza
  const bg = isHex(l.b) ? l.b : c;
  const fg = box && !isHex(l.b) ? (darkOn(c) ? '#111111' : '#ffffff') : c;
  el.classList.toggle('box', box);
  el.style.color = fg;
  el.style.background = box ? (l.st === 'soft' ? hexA(bg, 0.55) : bg) : 'transparent';
}
const darkOn = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
function layEl(l, music) {
  const d = document.createElement('div');
  d.className = 'lay lay-' + l.t;
  if (l.t === 'text') {
    d.textContent = l.text || '';
    textLook(d, l);
  } else if (l.t === 'emoji') d.textContent = l.text || '';
  else if (l.t === 'time') d.textContent = l.text || '';
  else if (l.t === 'tag') d.innerHTML = '<i></i><i></i><span></span>', d.querySelector('span').textContent = l.text || 'Ti penso';
  else if (l.t === 'music') {
    d.innerHTML = '<div class="stk-art"><img alt=""></div><span class="stk-t"></span>';
    const img = d.querySelector('img');
    if (music?.art) img.src = music.art; else { img.remove(); d.classList.add('noart'); }
    d.querySelector('.stk-t').textContent = music?.title || 'Spotify';
  }
  return d;
}
function layPlace(d, l) {
  d.style.left = (l.x * 100) + '%';
  d.style.top = (l.y * 100) + '%';
  d.style.transform = `translate(-50%, -50%) rotate(${l.r || 0}rad) scale(${l.s || 1})`;
}
// disegna i livelli in un contenitore; edit = si possono toccare
function layRender(box, list, music, edit) {
  box.style.fontSize = (box.clientWidth || innerWidth) / 375 * 16 + 'px';
  box.replaceChildren(...list.filter(l => l.t !== 'music' || music).map(l => {
    const d = layEl(l, music);
    d._l = l;
    layPlace(d, l);
    return d;
  }));
}
function layAdd(l) {
  lay.list.push(l);
  layRender($('#stn-lays'), lay.list, stnMusicInfo(), true);
  $('#stn-hint').hidden = true;
}
/* Dita sulla storia, come su Instagram: un solo gestore per testi, sticker e foto.
   Il dito che tocca un livello (con un margine generoso) lo sposta; due dita vicino a un livello
   lo ingrandiscono e lo ruotano, anche se nessuna delle due è proprio sopra; altrimenti si muove la foto.
   Guide al centro e rotazione che si aggancia a 0° e 90°; cestino in basso. */
const lg = { pts: new Map(), target: null, el: null, g: null, moved: false, snapX: false, snapY: false, snapR: false, justTapped: 0 };
{
  const root = $('#st-new'), box = $('#stn-lays'), trash = $('#stn-trash');
  const rect = () => $('#stn-stage').getBoundingClientRect();
  const skip = t => t.closest('.st-top, .stn-tools, #ted, #stk-sheet, #mus-sheet, #stn-text, button, input, textarea, a, label');
  const layHit = (x, y, pad) => {
    const ds = [...box.children].reverse();
    for (const d of ds) {
      const r = d.getBoundingClientRect();
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return d;
    }
    return null;
  };
  const nearest = (x, y, max) => {
    let best = null, bd = max;
    for (const d of box.children) {
      const r = d.getBoundingClientRect(), dd = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  };
  const pick = d => {
    lg.target = d._l; lg.el = d;
    // l'ultimo toccato va sopra gli altri
    lay.list = lay.list.filter(x => x !== d._l).concat(d._l);
    box.append(d);
    d.classList.add('drag');
  };
  const begin = () => {
    const p = [...lg.pts.values()];
    if (lg.target === 'photo') {
      const z = stnG.z;
      lg.g = p.length >= 2
        ? { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, s: z.s, x: z.x, y: z.y }
        : { px: p[0].x, py: p[0].y, x: z.x, y: z.y };
      return;
    }
    const l = lg.target;
    if (!l) { lg.g = null; return; }
    lg.g = p.length >= 2
      ? { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x),
          s: l.s, r: l.r || 0, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, lx: l.x, ly: l.y }
      : { px: p[0].x, py: p[0].y, lx: l.x, ly: l.y };
  };
  const guides = (gx, gy) => { $('#stn-gv').hidden = !gx; $('#stn-gh').hidden = !gy; };
  const buzz = () => navigator.vibrate?.(8);
  const down = e => {
    if (e.button > 0 || !$('#ted').hidden || !$('#stk-sheet').hidden || !$('#mus-sheet').hidden || skip(e.target)) return;
    if (lg.pts.size >= 2) { e.preventDefault(); e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
    try { root.setPointerCapture(e.pointerId); } catch {}
    lg.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    $('#stn-hint').hidden = true;
    if (lg.pts.size === 1) {
      lg.moved = false; lg.target = null; lg.el = null;
      const d = layHit(e.clientX, e.clientY, 18);
      if (d) pick(d); else if (stn.img) lg.target = 'photo';
    } else if (!lg.moved || lg.target === null || lg.target === 'photo') {
      // la seconda dita decide: vicino a un livello, si lavora sul livello
      const p = [...lg.pts.values()], mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      const d = layHit(mx, my, 48) || layHit(p[0].x, p[0].y, 36) || layHit(p[1].x, p[1].y, 36) || nearest(mx, my, 150);
      if (d && d._l !== lg.target) { lg.el?.classList.remove('drag'); pick(d); }
    }
    if (lg.target && lg.target !== 'photo') root.classList.add('dragging');
    begin();
  };
  const move = e => {
    if (!lg.pts.has(e.pointerId)) return;
    e.preventDefault();
    lg.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...lg.pts.values()], g = lg.g, r = rect();
    if (!g) return;
    if (lg.target === 'photo') {
      const z = stnG.z;
      if (p.length >= 2 && g.d) {
        const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
        const ns = Math.max(1, Math.min(6, g.s * d / g.d));
        // lo zoom resta centrato fra le dita
        const cx = g.mx - (r.left + r.width / 2), cy = g.my - (r.top + r.height / 2);
        z.x = cx - (cx - g.x) * (ns / g.s) + (mx - g.mx);
        z.y = cy - (cy - g.y) * (ns / g.s) + (my - g.my);
        z.s = ns;
        lg.moved = true;
      } else if (p.length === 1 && g.px !== undefined) {
        const dx = p[0].x - g.px, dy = p[0].y - g.py;
        if (Math.hypot(dx, dy) > 6) lg.moved = true;
        if (!lg.moved) return;
        z.x = g.x + dx; z.y = g.y + dy;
      }
      stnG.redraw(false);
      return;
    }
    const l = lg.target;
    if (!l) { if (p.length === 1 && Math.hypot(p[0].x - g.px, p[0].y - g.py) > 6) lg.moved = true; return; }
    let snapR = false;
    if (p.length >= 2 && g.d) {
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
      l.s = Math.max(0.25, Math.min(8, g.s * d / g.d));
      let rr = g.r + (a - g.a);
      // a 0°, 90°, 180°, 270° si aggancia
      const q = Math.round(rr / (Math.PI / 2)) * (Math.PI / 2);
      if (Math.abs(rr - q) < 0.07) { rr = q; snapR = true; }
      l.r = rr;
      l.x = g.lx + ((p[0].x + p[1].x) / 2 - g.mx) / r.width;
      l.y = g.ly + ((p[0].y + p[1].y) / 2 - g.my) / r.height;
      lg.moved = true;
      trash.hidden = true;
    } else if (p.length === 1 && g.px !== undefined) {
      const dx = p[0].x - g.px, dy = p[0].y - g.py;
      if (Math.hypot(dx, dy) > 6) lg.moved = true;
      if (!lg.moved) return;
      l.x = g.lx + dx / r.width; l.y = g.ly + dy / r.height;
      // il cestino compare mentre si trascina e si accende quando ci si passa sopra
      trash.hidden = false;
      const t = trash.getBoundingClientRect();
      const hot = Math.hypot(p[0].x - (t.left + t.width / 2), p[0].y - (t.top + t.height / 2)) < 56;
      if (hot && !trash.classList.contains('hot')) buzz();
      trash.classList.toggle('hot', hot);
      lg.el.classList.toggle('dying', hot);
    }
    // guide al centro: ci si aggancia a pochi pixel
    const sx = Math.abs(l.x - 0.5) * r.width < 9, sy = Math.abs(l.y - 0.5) * r.height < 9;
    if (sx) l.x = 0.5;
    if (sy) l.y = 0.5;
    if ((sx && !lg.snapX) || (sy && !lg.snapY) || (snapR && !lg.snapR)) buzz();
    lg.snapX = sx; lg.snapY = sy; lg.snapR = snapR;
    guides(sx, sy);
    l.x = Math.max(0.02, Math.min(0.98, l.x));
    l.y = Math.max(0.02, Math.min(0.98, l.y));
    layPlace(lg.el, l);
  };
  const up = e => {
    if (!lg.pts.delete(e.pointerId)) return;
    try { root.releasePointerCapture(e.pointerId); } catch {}
    if (lg.pts.size) return begin();
    const l = lg.target, d = lg.el, drop = trash.classList.contains('hot'), tap = !lg.moved && e.type === 'pointerup';
    root.classList.remove('dragging');
    trash.hidden = true; trash.classList.remove('hot');
    guides(false, false);
    lg.target = null; lg.el = null; lg.g = null; lg.snapX = lg.snapY = lg.snapR = false;
    d?.classList.remove('drag', 'dying');
    if (l && l !== 'photo') {
      if (drop) {
        navigator.vibrate?.(15);
        if (l.t === 'music') return stnMusic(null);
        lay.list = lay.list.filter(x => x !== l);
        return layRender(box, lay.list, stnMusicInfo(), true);
      }
      if (tap && l.t === 'text') tedOpen(l);
      else if (tap && l.t === 'music') $('#stn-mus').click();
      return;
    }
    if (!tap) return;
    // tocco sul vuoto: senza foto si scrive un testo nuovo; con la foto si scrive la didascalia
    if (stn.file || stn.edit?.file_path) { if (stn.img) $('#stn-text').focus(); }
    else tedOpen(null);
  };
  root.addEventListener('pointerdown', down, true);
  root.addEventListener('pointermove', move, true);
  root.addEventListener('pointerup', up, true);
  root.addEventListener('pointercancel', up, true);
  root.addEventListener('touchmove', e => { if (lg.pts.size) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach(n => root.addEventListener(n, e => e.preventDefault()));
}

/* --- testo sopra la storia: carattere, allineamento, colore del testo e dello sfondo --- */
const PALETTE = ['#ffffff', '#111111', '#e9675f', '#f5c542', '#f28c28', '#4cd07d', '#2f5d4a', '#4aa3ff', '#3f5f8f', '#b57cf6', '#ff8ac2', '#c9c3b8'];
// l'ultimo stile usato resta per il testo successivo
const ted = { l: null, c: '#ffffff', b: '#111111', st: 'plain', a: 'c', f: 'app', s: 1 };
// grandezza del testo: la barra a sinistra, come su Instagram (in alto più grande)
const TED_MIN = 0.45, TED_MAX = 3;
const tedSizeAt = k => TED_MIN * Math.pow(TED_MAX / TED_MIN, k);
const tedSizeK = v => Math.log(v / TED_MIN) / Math.log(TED_MAX / TED_MIN);
{
  const bar = $('#ted-size');
  let on = false;
  const set = e => {
    const r = bar.getBoundingClientRect();
    const k = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    ted.s = tedSizeAt(k);
    tedPaint();
  };
  bar.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on = true; try { bar.setPointerCapture(e.pointerId); } catch {} set(e); });
  bar.addEventListener('pointermove', e => { if (on) { e.preventDefault(); set(e); } });
  ['pointerup', 'pointercancel'].forEach(n => bar.addEventListener(n, () => { on = false; $('#ted-in').focus(); }));
  bar.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
function swatches(box, key) {
  const pick = c => { ted[key] = c; if (key === 'b' && ted.st === 'plain') ted.st = 'box'; tedPaint(); $('#ted-in').focus(); };
  box.replaceChildren(...PALETTE.map(c => {
    const b = document.createElement('button');
    b.style.background = c;
    b.dataset.c = c;
    b.addEventListener('pointerdown', e => { e.preventDefault(); pick(c); });
    return b;
  }), (() => {
    // colore a scelta, per avere esattamente quello che serve
    const l = document.createElement('label');
    l.className = 'any';
    l.title = 'Altro colore';
    const i = document.createElement('input');
    i.type = 'color';
    i.oninput = () => { l.style.setProperty('--any', i.value); pick(i.value); };
    l.append(i);
    return l;
  })());
}
swatches($('#ted-colors'), 'c');
swatches($('#ted-bgcolors'), 'b');
$('#ted-fonts').replaceChildren(...Object.entries(FONTS).map(([k, f]) => {
  const b = document.createElement('button');
  b.textContent = f.n;
  b.dataset.f = k;
  b.style.fontFamily = f.css;
  b.style.fontWeight = f.w;
  b.addEventListener('pointerdown', e => { e.preventDefault(); ted.f = k; tedPaint(); });
  return b;
}));
const ALIGN_SVG = {
  l: '<svg viewBox="0 0 20 20" width="20" height="20"><path d="M3 5h14M3 10h9M3 15h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  c: '<svg viewBox="0 0 20 20" width="20" height="20"><path d="M3 5h14M5.5 10h9M4 15h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  r: '<svg viewBox="0 0 20 20" width="20" height="20"><path d="M3 5h14M8 10h9M5 15h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
function tedPaint() {
  const t = $('#ted-in');
  textLook(t, ted);
  t.style.fontSize = Math.round(28 * (FONTS[ted.f] || FONTS.app).k * (ted.s || 1)) + 'px';
  const kk = Math.max(0, Math.min(1, tedSizeK(ted.s || 1)));
  $('#ted-knob').style.top = ((1 - kk) * 100) + '%';
  $('#ted-align').innerHTML = ALIGN_SVG[ted.a] || ALIGN_SVG.c;
  const sb = $('#ted-style');
  sb.className = 'ted-btn st-' + ted.st;
  sb.style.background = ted.st === 'plain' ? '' : ted.st === 'soft' ? hexA(ted.b, 0.55) : ted.b;
  sb.style.color = ted.st === 'plain' ? '' : ted.c;
  $('#ted-bgrow').classList.toggle('off', ted.st === 'plain');
  [...$('#ted-colors').children].forEach(b => b.classList.toggle('on', b.dataset.c === ted.c));
  [...$('#ted-bgcolors').children].forEach(b => b.classList.toggle('on', b.dataset.c === ted.b));
  [...$('#ted-fonts').children].forEach(b => b.classList.toggle('on', b.dataset.f === ted.f));
  tedFit();
}
// il riquadro si adatta al testo, come sulla storia
function tedFit() {
  $('#ted-mid').style.justifyContent = { l: 'flex-start', r: 'flex-end' }[ted.a] || 'center';
}
if ($('#ted-in').contentEditable !== 'plaintext-only') $('#ted-in').contentEditable = 'true';
function tedOpen(l) {
  stkClose();
  ted.l = l || null;
  if (l) {
    // i testi di prima con un colore solo: quel colore diventa lo sfondo
    const old = (l.st === 'box' || l.st === 'soft') && !isHex(l.b);
    Object.assign(ted, {
      c: old ? (darkOn(l.c || '#ffffff') ? '#111111' : '#ffffff') : (l.c || '#ffffff'),
      b: old ? (l.c || '#111111') : (l.b || ted.b), st: l.st || 'plain', a: l.a || 'c', f: l.f || 'app', s: l.s || 1,
    });
  } else ted.s = 1;
  $('#ted-in').textContent = l?.text || '';
  $('#ted').hidden = false;
  $('#st-new').classList.add('editing');
  if (l) [...$('#stn-lays').children].forEach(d => { if (d._l === l) d.style.visibility = 'hidden'; });
  tedPaint();
  // subito, nello stesso tocco: su iPhone la tastiera si apre solo così
  const ed = $('#ted-in');
  ed.focus();
  try { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch { /* niente */ }
}
function tedClose(save) {
  if ($('#ted').hidden) return;
  const text = $('#ted-in').innerText.replace(/\u00a0/g, ' ').trim().slice(0, 300);
  $('#ted').hidden = true;
  $('#st-new').classList.remove('editing');
  $('#ted-in').blur();
  if (save) {
    const look = { c: ted.c, b: ted.b, st: ted.st, a: ted.a, f: ted.f, s: ted.s || 1 };
    if (ted.l && !text) lay.list = lay.list.filter(x => x !== ted.l);
    else if (ted.l) Object.assign(ted.l, { text }, look);
    else if (text) lay.list.push({ t: 'text', x: 0.5, y: stn.file || stn.edit?.file_path ? 0.4 : 0.5, s: 1, r: 0, text, ...look });
  }
  ted.l = null;
  layRender($('#stn-lays'), lay.list, stnMusicInfo(), true);
}
$('#ted-align').addEventListener('pointerdown', e => { e.preventDefault(); ted.a = { c: 'l', l: 'r', r: 'c' }[ted.a] || 'c'; tedPaint(); });
$('#ted-style').addEventListener('pointerdown', e => { e.preventDefault(); ted.st = { plain: 'box', box: 'soft', soft: 'plain' }[ted.st] || 'plain'; tedPaint(); });
$('#ted-ok').onclick = () => tedClose(true);
$('#ted').addEventListener('pointerdown', e => { if (e.target.id === 'ted' || e.target.classList.contains('ted-mid')) { e.preventDefault(); tedClose(true); } });
$('#stn-aa').onclick = () => tedOpen(null);

/* --- sticker --- */
function stkOpen() {
  tedClose(true);
  const now = new Date();
  const hhmm = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const day = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const special = [
    ['time', hhmm, '🕒 ' + hhmm],
    ['time', day, '📅 ' + day],
    ['tag', 'Ti penso', '●● Ti penso'],
    ['tag', 'Mi manchi', '●● Mi manchi'],
  ];
  $('#stk-special').replaceChildren(...special.map(([t, text, label]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { stkClose(); layAdd({ t, x: 0.5, y: 0.45, s: 1, r: 0, text }); };
    return b;
  }), Object.assign(document.createElement('button'), {
    textContent: '♪ Musica',
    onclick: () => { stkClose(); $('#stn-mus').click(); },
  }));
  $('#stk-sheet').hidden = false;
}
function stkClose() { $('#stk-sheet').hidden = true; }
$('#stk-grid').replaceChildren(...STK_EMOJI.map(e => {
  const b = document.createElement('button');
  b.textContent = e;
  b.onclick = () => { stkClose(); layAdd({ t: 'emoji', x: 0.5, y: 0.45, s: 1, r: 0, text: e }); };
  return b;
}));
$('#stk-sheet').addEventListener('click', e => { if (e.target.id === 'stk-sheet') stkClose(); });
$('#stn-stk').onclick = () => $('#stk-sheet').hidden ? stkOpen() : stkClose();

/* --- musica da Spotify: si incolla il link del brano --- */
const SP_RE = /(?:open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?|spotify:)(track|album|playlist|episode|show|artist)[/:]([A-Za-z0-9]{22})/i;
const spUrl = ref => 'https://open.spotify.com/' + ref;
function spParse(text) {
  const m = SP_RE.exec(text || '');
  return m ? m[1].toLowerCase() + '/' + m[2] : null;
}
async function spInfo(link) {
  try {
    const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(link));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
function stnMusic(m) {
  stn.music = m;
  if (!m) audStop();
  $('#stn-mus').classList.toggle('on', !!m);
  lay.list = lay.list.filter(l => l.t !== 'music');
  if (m) lay.list.push({ t: 'music', x: 0.5, y: stn.file ? 0.3 : 0.42, s: stn.file ? 1 : 1.4, r: 0 });
  layRender($('#stn-lays'), lay.list, stnMusicInfo(), true);
}
const stnMusicInfo = () => stn.music ? { title: stn.music.title, art: stn.music.art } : null;
$('#stn-mus').onclick = () => {
  audUnlock();
  if (stn.music) return pickMenu('Musica · ' + stn.music.title, [
    ['Cambia brano', () => musOpen()],
    ['Togli la musica', () => stnMusic(null), 'danger'],
    ['Annulla', null, 'dim'],
  ]);
  musOpen();
};
function musOpen() {
  stkClose();
  $('#mus-sheet').hidden = false;
  const q = $('#mus-q');
  q.value = '';
  $('#mus-list').innerHTML = '<p class="mus-empty">Scrivi il titolo o l\'artista</p>';
  q.focus();
}
function musClose() {
  $('#mus-sheet').hidden = true;
  $('#mus-q').blur();
  // si ferma l'anteprima, e se c'è un brano scelto riparte quello
  if (stn.music && muRef(stn.music.ref)) muPreview(stn.music.ref).then(u => { if (u && !$('#st-new').hidden) audPlay(u); });
  else audStop();
}
async function musRun() {
  const q = $('#mus-q').value.trim(), n = ++mu.q, list = $('#mus-list');
  if (q.length < 2) { list.innerHTML = '<p class="mus-empty">Scrivi il titolo o l\'artista</p>'; return; }
  list.innerHTML = '<p class="mus-empty">Cerco…</p>';
  let rows;
  try { rows = await muSearch(q); } catch (e) { console.error(e); rows = null; }
  if (n !== mu.q) return;
  if (!rows) { list.innerHTML = '<p class="mus-empty">Ricerca non riuscita: controlla la connessione</p>'; return; }
  if (!rows.length) { list.innerHTML = '<p class="mus-empty">Nessun brano trovato</p>'; return; }
  list.replaceChildren(...rows.map(r => {
    const row = document.createElement('div');
    row.className = 'mus-row';
    row.innerHTML = '<img alt=""><div><b></b><span></span></div><button type="button" class="mus-play" aria-label="Ascolta">▶</button>';
    row.querySelector('img').src = r.art.replace('600x600', '120x120');
    row.querySelector('b').textContent = r.title;
    row.querySelector('span').textContent = r.artist;
    const pb = row.querySelector('.mus-play');
    pb.onclick = e => {
      e.stopPropagation();
      const on = mu.playing === r.prev && !$('#st-aud').paused;
      list.querySelectorAll('.mus-play').forEach(b => { b.textContent = '▶'; });
      if (on) return audStop();
      pb.textContent = '❚❚';
      audPlay(r.prev);
    };
    row.onclick = () => {
      stnMusic({ ref: 'itunes/' + r.id, title: (r.title + ' — ' + r.artist).slice(0, 300), art: r.art });
      $('#mus-sheet').hidden = true;
      $('#mus-q').blur();
      audPlay(r.prev);
    };
    return row;
  }));
}
{
  let t = 0;
  $('#mus-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(musRun, 350); });
  $('#mus-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); musRun(); } });
  $('#mus-x').onclick = musClose;
  $('#mus-sheet').addEventListener('click', e => { if (e.target.id === 'mus-sheet') musClose(); });
}
$('#stn-post').onclick = async () => {
  const body = $('#stn-text').value.trim();
  if (!stn.file && !stn.edit?.file_path && !body && !stn.music && !lay.list.length) return $('#stn-text').focus();
  const btn = $('#stn-post');
  btn.disabled = true; btn.textContent = '…';
  try {
    await ensureAuth();
    if (stn.edit) {
      const { data, error } = await sb.rpc('edit_story', {
        p_id: stn.edit.id, p_body: body || null, p_bg: stn.edit.kind === 'text' ? stn.bg : null,
        p_music: stn.music?.ref || null, p_music_title: stn.music?.title || null, p_music_art: stn.music?.art || null,
        p_layers: lay.list.length ? lay.list.map(layPack) : null,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) throw new Error('Storia non trovata o scaduta');
      setStory(row);
      stnClose();
      return note('Storia modificata · per l\'altra metà torna da vedere');
    }
    const row = { brain_id: state.brain.id, body: body || null };
    if (stn.music) Object.assign(row, { music: stn.music.ref, music_title: stn.music.title, music_art: stn.music.art });
    if (lay.list.length) row.layers = lay.list.map(layPack);
    if (stn.file) {
      let f = stn.file;
      if (stn.img) f = (await stnRender().catch(e => { console.error(e); return null; })) || f;
      const safe = f.name.replace(/[^\w.\-]+/g, '_').slice(-60) || 'storia';
      const path = `${state.brain.id}/story-${crypto.randomUUID()}-${safe}`;
      const { error } = await sb.storage.from('files').upload(path, f, { contentType: f.type || 'application/octet-stream' });
      if (error) throw error;
      Object.assign(row, { kind: f.type.startsWith('video/') ? 'video' : 'image', file_path: path, file_type: f.type, file_size: f.size });
    } else Object.assign(row, { kind: 'text', bg: stn.bg });
    const { data, error } = await sb.from('stories').insert(row).select().single();
    if (error) throw error;
    state.stories.set(data.id, data);
    renderStoryRing();
    stnClose();
    note('Storia pubblicata · resta 24 ore');
  } catch (e) {
    console.error(e);
    note('Pubblicazione non riuscita: ' + errIt(e));
  } finally { btn.disabled = false; btn.textContent = 'Pubblica'; }
};

/* --- visione --- */
const st = { list: null, i: 0, mine: false, t0: 0, dur: ST_MS, paused: false, raf: 0, el: null, holdT: 0, held: false };
function openStories(mine) {
  $('#menu').hidden = true;
  const list = mine ? myStories() : theirStories();
  if (!list.length) return note(mine ? 'Nessuna storia attiva' : 'Nessuna storia');
  st.list = list; st.mine = mine;
  // si riparte dalla prima non ancora vista
  st.i = mine ? 0 : Math.max(0, list.findIndex(s => !s.seen_at));
  $('#st-bars').replaceChildren(...list.map(() => { const b = document.createElement('i'); b.append(document.createElement('b')); return b; }));
  $('#story').classList.toggle('mine', mine);
  $('#story').hidden = false;
  audUnlock();
  list.forEach(s => { if (muRef(s.music)) muPreview(s.music); });
  input.blur();
  stShow();
}
function closeStories() {
  if (!st.list) return;
  cancelAnimationFrame(st.raf);
  st.el?.pause?.();
  $('#st-stage').replaceChildren();
  $('#st-lays').replaceChildren();
  stMusicShow(null);
  $('#story').hidden = true;
  $('#st-input').value = '';
  stReplyUi();
  $('#st-more').hidden = true;
  $('#st-toast').hidden = true;
  st.list = null; st.el = null;
  renderStoryRing();
}
async function stShow() {
  cancelAnimationFrame(st.raf);
  const s = st.list[st.i];
  if (!s) return closeStories();
  [...$('#st-bars').children].forEach((b, k) => { b.firstChild.style.width = k < st.i ? '100%' : '0%'; });
  const stage = $('#st-stage');
  stage.replaceChildren();
  $('#story').style.background = s.kind === 'text' ? (s.bg || ST_COLORS[0]) : '#000';
  st.el = null; st.dur = s.music ? ST_MUSIC_MS : ST_MS; st.paused = true;
  stZ.reset(false);
  stMusicShow(s);
  if (muRef(s.music)) muPreview(s.music).then(u => { if (u && st.list?.[st.i] === s) { audPlay(u); if (st.held || !$('#st-more').hidden) $('#st-aud').pause(); } });
  stInfo();
  $('#st-save').textContent = arc.saved.has('story-' + s.id) ? 'Salvata ✓' : 'Salva';
  // livelli sopra la storia (le storie con musica di prima non li hanno: copertina in posizione di base)
  let layers = Array.isArray(s.layers) ? s.layers : [];
  if (s.music && !layers.some(l => l.t === 'music'))
    layers = [...layers, { t: 'music', x: 0.5, y: s.kind === 'text' && !s.body ? 0.42 : 0.3, s: s.kind === 'text' && !s.body ? 1.6 : 1, r: 0 }];
  layRender($('#st-lays'), layers, s.music ? { title: s.music_title || 'Spotify', art: s.music_art } : null, false);
  if (s.kind === 'text' && !s.body) {
    $('#st-cap').hidden = true;
  } else if (s.kind === 'text') {
    const t = document.createElement('div');
    t.className = 'st-text';
    t.textContent = s.body;
    stage.append(t);
    $('#st-cap').hidden = true;
  } else {
    const u = await signedUrl(s.file_path);
    if (st.list?.[st.i] !== s) return;
    const vid = s.kind === 'video';
    const m = document.createElement(vid ? 'video' : 'img');
    if (vid) { m.playsInline = true; m.preload = 'auto'; }
    stage.append(m);
    st.el = m;
    await new Promise(res => {
      if (vid) { m.onloadedmetadata = res; m.onerror = res; }
      else { m.onload = res; m.onerror = res; }
      m.src = u || '';
      setTimeout(res, 8000);
    });
    if (st.list?.[st.i] !== s) return;
    if (vid && isFinite(m.duration)) st.dur = Math.min(60000, Math.max(1000, m.duration * 1000));
    if (vid) m.play().catch(() => { m.muted = true; m.play().catch(() => {}); });
    $('#st-cap').hidden = !s.body;
    $('#st-cap').textContent = s.body || '';
  }
  if (!st.mine && !s.seen_at) sb.rpc('see_story', { p_id: s.id }).then(({ data }) => { if (data) setStory(Array.isArray(data) ? data[0] || s : data); });
  st.t0 = performance.now(); st.paused = false;
  stTick();
}
function stInfo() {
  const s = st.list?.[st.i];
  if (!s) return;
  const cur = state.stories.get(s.id) || s;
  $('#st-who').textContent = st.mine ? 'La tua storia' : (state.names.other || 'Storia');
  const ago = Math.max(1, Math.round((Date.now() - Date.parse(cur.created_at)) / 60000));
  $('#st-when').textContent = ago < 60 ? `${ago} min fa` : `${Math.round(ago / 60)} h fa`;
  const seen = $('#st-seen');
  seen.hidden = !st.mine;
  if (st.mine) {
    const got = [...state.messages.values()].filter(m => m.story_id === cur.id && !isMine(m));
    const reacts = got.filter(m => m.story_react).map(m => m.body).join(' ');
    const replies = got.filter(m => !m.story_react).length;
    seen.textContent = [cur.seen_at ? `Vista alle ${fmtTime(cur.seen_at)}` : 'Non ancora vista',
      reacts, replies ? (replies === 1 ? '1 risposta' : `${replies} risposte`) : ''].filter(Boolean).join(' · ');
  }
}
function stTick() {
  st.raf = requestAnimationFrame(() => {
    if (!st.list) return;
    if (!st.paused) {
      const k = Math.min(1, (performance.now() - st.t0) / st.dur);
      const bar = $('#st-bars').children[st.i];
      if (bar) bar.firstChild.style.width = (k * 100).toFixed(2) + '%';
      if (k >= 1) return stGo(1);
    }
    stTick();
  });
}
function stPause(on) {
  if (!st.list || st.paused === on) return;
  if (on) { st.pausedAt = performance.now(); st.el?.pause?.(); if (mu.playing) $('#st-aud').pause(); }
  else { st.t0 += performance.now() - (st.pausedAt || performance.now()); st.el?.play?.().catch(() => {}); if (mu.playing) $('#st-aud').play().catch(() => {}); }
  st.paused = on;
}
function stGo(d) {
  st.el?.pause?.();
  st.i += d;
  if (st.i < 0) st.i = 0;
  if (st.i >= st.list.length) return closeStories();
  stShow();
}
// tocco a sinistra: indietro; a destra: avanti; tieni premuto: pausa;
// due dita: si ingrandisce e la storia si ferma; da ingrandita un dito sposta, un tocco torna intera
const stZ = gestures($('#st-stage'), {
  min: 1, max: 5,
  pan: z => z.s > 1,
  clamp: z => {
    const el = st.el, stage = $('#st-stage');
    if (!el || z.s <= 1) { z.s = Math.max(1, z.s); if (z.s === 1) { z.x = 0; z.y = 0; } return; }
    keepCover(z, el.offsetWidth, el.offsetHeight, stage.clientWidth, stage.clientHeight);
  },
  apply: (z, anim) => {
    if (!st.el) return;
    st.el.style.transition = anim ? 'transform .2s ease' : 'none';
    st.el.style.transform = z.s === 1 && !z.x && !z.y ? '' : `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
  },
  down: (e, n) => {
    clearTimeout(st.holdT);
    if (n === 1) { st.held = false; st.holdT = setTimeout(() => { st.held = true; stPause(true); }, 220); }
    else { st.held = true; stPause(true); }
  },
  up: (e, tap, z) => {
    clearTimeout(st.holdT);
    if (z.s > 1) {
      // ingrandita resta ferma finché non si tocca per tornare intera
      if (tap) { stZ.reset(true); st.held = false; stPause(false); }
      return;
    }
    if (st.held) { st.held = false; return stPause(false); }
    if (!tap) return;
    const r = $('#st-stage').getBoundingClientRect();
    stGo(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
  },
  wheel: z => stPause(z.s > 1),
});
$('#st-stage').addEventListener('contextmenu', e => e.preventDefault());
$('#st-close').onclick = closeStories;
// sotto la storia: le reazioni veloci (e tutte le altre dal "+"), oppure si scrive una risposta.
// Quello che parte si vede subito sopra la storia, così si sa che è arrivato.
const ST_REACTS = ['❤️', '😂', '😍', '😮', '😢', '🔥', '👏', '🍸'];
// tutte le altre, dal "+"
const ST_MORE = ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💘', '😍', '🥰', '😘', '😚', '🤗', '🥹',
  '😂', '🤣', '😅', '😊', '😉', '😏', '😎', '🤩', '😮', '😱', '🤯', '😳', '🥺', '😢', '😭', '😤',
  '🙈', '🫠', '🤤', '😴', '🤔', '🫶', '👏', '🙌', '👍', '👌', '🤌', '💪', '🔥', '✨', '⭐', '🌙',
  '☀️', '🌈', '🌹', '🌸', '🍸', '🍷', '🥂', '☕', '🍕', '🎶', '📷', '🎨', '💋', '👀', '💯', '🎉'];
$('#st-more-grid').replaceChildren(...ST_MORE.map(e => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = e;
  b.onclick = () => { stMore(false); stReact(e); };
  return b;
}));
function stMore(on) {
  $('#st-more').hidden = !on;
  if (on) stPause(true); else if (!$('#st-input').value && document.activeElement !== $('#st-input')) stPause(false);
}
$('#st-more').addEventListener('click', e => { if (e.target.id === 'st-more') stMore(false); });
$('#st-reacts').replaceChildren(...ST_REACTS.map(e => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = e;
  // pointerdown: la tastiera non si chiude prima del tocco
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); stReact(e); });
  return b;
}), Object.assign(document.createElement('button'), {
  type: 'button', className: 'more', textContent: '+', ariaLabel: 'Altre reazioni',
  onclick: () => stMore(true),
}));
function stToast(text, bad) {
  const t = $('#st-toast');
  t.textContent = text;
  t.classList.toggle('bad', !!bad);
  t.hidden = false;
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.hidden = true; }, bad ? 3500 : 1800);
}
function stBurst(e) {
  const b = document.createElement('div');
  b.className = 'st-burst';
  b.textContent = e;
  $('#story').append(b);
  setTimeout(() => b.remove(), 1300);
}
const stFirstText = s => (Array.isArray(s.layers) ? s.layers : []).find(l => l.t === 'text' && l.text)?.text;
const stWhat = s => s.kind === 'text' && !s.body ? (stFirstText(s) ? '«' + stFirstText(s).slice(0, 60) + '»' : s.music ? '♪ ' + (s.music_title || 'Spotify') : 'storia')
  : s.kind === 'text' ? '«' + (s.body.length > 60 ? s.body.slice(0, 60) + '…' : s.body) + '»'
  : s.kind === 'video' ? 'video' : 'foto';
async function stSend(s, body, react) {
  await ensureAuth();
  const { data, error } = await sb.from('messages')
    .insert({ brain_id: state.brain.id, body, story_quote: stWhat(s), story_id: s.id, story_react: !!react }).select().single();
  if (error) throw error;
  state.messages.set(data.id, data);
  archive(data);
  renderMessages(true);
  return data;
}
async function stReact(e) {
  const s = st.list?.[st.i];
  if (!s || st.mine) return;
  navigator.vibrate?.(12);
  stBurst(e);
  try { await stSend(s, e, true); stToast(`Reazione ${e} inviata`); }
  catch (err) { console.error(err); stToast('Reazione non inviata: ' + errIt(err), true); }
}
function stReplyUi() {
  const has = !!$('#st-input').value.trim();
  $('#st-send').hidden = !has;
}
$('#st-input').addEventListener('input', stReplyUi);
$('#st-input').addEventListener('focus', () => stPause(true));
$('#st-input').addEventListener('blur', () => {
  if (!$('#st-input').value) stPause(false);
});
$('#st-reply').onsubmit = async e => {
  e.preventDefault();
  const s = st.list?.[st.i];
  const input = $('#st-input'), btn = $('#st-send');
  const text = input.value.trim();
  if (!s || !text || btn.disabled) return;
  btn.disabled = true; btn.textContent = '…';
  try {
    await stSend(s, text, false);
    input.value = '';
    stReplyUi();
    input.blur();
    stToast('Risposta inviata ✓');
  } catch (err) {
    console.error(err);
    stToast('Non inviata: ' + errIt(err) + ' · riprova', true);
  } finally { btn.disabled = false; btn.textContent = '↑'; }
};
$('#st-save').onclick = async () => {
  const s = st.list?.[st.i];
  if (!s || arc.saved.has('story-' + s.id)) return;
  stPause(true);
  $('#st-save').textContent = '…';
  let data = null;
  if (s.file_path) {
    try { data = await (await fetch(await signedUrl(s.file_path))).arrayBuffer(); }
    catch (e) { console.error(e); $('#st-save').textContent = 'Salva'; return note('Salvataggio non riuscito'); }
  }
  await arcPut({
    id: 'story-' + s.id, brain_id: s.brain_id, created_at: s.created_at, mine: s.side === state.side,
    body: [s.body, s.music && `♪ ${s.music_title || 'Spotify'} · ${spUrl(s.music)}`].filter(Boolean).join('\n') || null,
    gif_url: null, quote: 'Storia', story: true, bg: s.bg || null,
    file_name: s.file_path ? (s.kind === 'video' ? 'storia.mp4' : 'storia.jpg') : null,
    file_type: s.file_type || null, file_size: s.file_size || null, data,
  });
  $('#st-save').textContent = 'Salvata ✓';
  stPause(false);
};
// modificare una propria storia: si riapre la composizione con tutto com'era
$('#st-edit').onclick = async () => {
  const s = st.list?.[st.i];
  if (!s) return;
  const cur = state.stories.get(s.id) || s;
  closeStories();
  stNew(null, true);
  stn.edit = cur;
  $('#stn-post').textContent = 'Salva';
  const t = $('#stn-text');
  t.value = cur.body || '';
  if (cur.kind !== 'text') {
    $('#st-new').classList.add('media');
    $('#stn-colors').hidden = true;
    t.placeholder = 'Aggiungi una didascalia…';
    const u = await signedUrl(cur.file_path);
    if (stn.edit !== cur) return;
    const m = document.createElement(cur.kind === 'video' ? 'video' : 'img');
    if (cur.kind === 'video') { m.autoplay = true; m.loop = true; m.muted = true; m.playsInline = true; }
    m.src = u || '';
    $('#stn-stage').append(m);
  } else {
    stn.bg = /^#[0-9a-f]{6}$/i.test(cur.bg || '') ? cur.bg : ST_COLORS[0];
    t.hidden = true;
    t.value = '';
  }
  stn.music = cur.music ? { ref: cur.music, title: cur.music_title || 'Spotify', art: cur.music_art || null } : null;
  $('#stn-mus').classList.toggle('on', !!stn.music);
  lay.list = (Array.isArray(cur.layers) ? cur.layers : []).map(l => ({ ...l, r: l.r || 0, s: l.s || 1 }));
  // il testo delle storie di prima diventa un blocco modificabile come gli altri
  if (cur.kind === 'text' && cur.body) lay.list.unshift({ t: 'text', x: 0.5, y: 0.5, s: 1, r: 0, text: cur.body, c: '#ffffff', st: 'plain', a: 'c', f: 'app' });
  if (stn.music && !lay.list.some(l => l.t === 'music'))
    lay.list.push({ t: 'music', x: 0.5, y: cur.kind === 'text' && !cur.body ? 0.42 : 0.3, s: cur.kind === 'text' && !cur.body ? 1.6 : 1, r: 0 });
  layRender($('#stn-lays'), lay.list, stnMusicInfo(), true);
  stnPaint();
};
$('#st-del').onclick = async () => {
  const s = st.list?.[st.i];
  if (!s) return;
  stPause(true);
  if (!confirm('Eliminare questa storia? Sparisce anche per l\'altra metà.')) return stPause(false);
  const { error } = await sb.from('stories').delete().eq('id', s.id);
  if (error) { console.error(error); stPause(false); return note('Eliminazione non riuscita'); }
  state.stories.delete(s.id);
  cleanup().catch(console.error);
  st.list.splice(st.i, 1);
  $('#st-bars').lastElementChild?.remove();
  if (!st.list.length) return closeStories();
  if (st.i >= st.list.length) st.i = st.list.length - 1;
  stShow();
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
$('#b-menu').onclick = e => {
  e.stopPropagation();
  // c'è una storia nuova dell'altra metà: il logo la apre, come la foto profilo su Instagram
  if ($('#menu').hidden && theirStories().some(s => !s.seen_at)) return openStories(false);
  $('#menu').hidden = !$('#menu').hidden;
};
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
  stopFake();
  if (state.channel) await sb.removeChannel(state.channel);
  Object.assign(state, {
    brain: null, side: null, channel: null, messages: new Map(), urls: new Map(), reactions: new Map(),
    myOn: false, otherOn: false, otherOnline: false, otherSeen: null, pendingFile: null, replyTo: null,
    disguised: false, unlocked: false,
  });
  try { localStorage.removeItem('hb-off'); localStorage.removeItem('hb-key'); localStorage.removeItem('hb-brain'); } catch { /* niente memoria */ }
  state.nodes.forEach(el => el.remove());
  state.nodes.clear();
  $('#intro-err').textContent = message;
  show('s-intro');
}

/* ---------- presenza, letture e timer ---------- */
document.addEventListener('visibilitychange', async () => {
  if (!state.channel) return;
  markVisible(document.visibilityState === 'visible');
  if (document.visibilityState !== 'visible') {
    state.unlocked = false;
    voicePlaying?.pause();
    if (rec.mr) recStop();
    if (state.brain?.half_b) sb.rpc('touch_seen', { p_brain: state.brain.id }).then(() => {});
  } else {
    ensureAuth().catch(console.error);
    touchSeen();
    if (state.brain?.half_b && !state.myOn) showFake();
    else if ($('#s-chat').classList.contains('active')) pickNames();
  }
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

setInterval(() => { if (state.brain?.half_b) { renderMessages(); renderHeader(); } }, 30_000);
setInterval(cleanup, 5 * 60_000);

/* ---------- Chiamate e videochiamate ----------
   La riga in "calls" fa squillare (notifica "((·))") e dice chi ha risposto; offerta, risposta e
   percorsi di rete passano sul canale in tempo reale del cervello; audio e video vanno diretti
   da un telefono all'altro. */
const CALL_ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const CALL_RING_MS = 45000;
const CALL_DEV = crypto.randomUUID();   // questo dispositivo: risponde uno solo dei dispositivi di una metà
const call = { id: null, role: null, video: false, pc: null, local: null, remote: null, peer: null, ice: [], ring: null, tick: null, live: 0, incoming: null, facing: 'user', buzz: null };

const callOn = () => !!(call.id || call.incoming);
async function callMedia(video, facing = 'user') {
  return gum({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: video ? { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  });
}
// spiegazione che resta a schermo (le note spariscono dopo 2 secondi)
function callPermHelp(what, e) {
  const code = ' [' + (e?.name || 'errore') + (e?.message ? ': ' + String(e.message).slice(0, 80) : '') + (navigator.mediaDevices ? '' : ' · mediaDevices assente') + ']';
  if (e?.name !== 'NotAllowedError') return pickMenu(what + ': ' + callMediaErr(e) + code, [['Ho capito', null]]);
  pickMenu(what + ': il telefono non ha dato il permesso. Su iPhone: Impostazioni → App → Safari → Fotocamera e Microfono su "Chiedi". Poi chiudi del tutto SyncAgent, riaprila e usa "Prova microfono e video": deve comparire la richiesta, tocca Consenti.' + code, [['Ho capito', null]]);
}
const callMediaErr = e => e?.name === 'NotAllowedError' ? 'permesso negato'
  : e?.name === 'NotFoundError' ? 'nessun microfono o fotocamera' : (e?.message || 'errore');
function callSig(payload) {
  state.channel?.send({ type: 'broadcast', event: 'call', payload: { ...payload, cid: call.id, dev: CALL_DEV, to: call.peer, side: state.side } });
}
function callNotifClear() {
  navigator.serviceWorker?.ready.then(r => r.getNotifications({ tag: 'hb-call' })).then(ns => ns?.forEach(n => n.close())).catch(() => {});
}

// ---- interfaccia
function callUi(mode, text) {
  if (mode !== 'off' && !$('#avt').hidden) avtClose();
  const box = $('#call');
  box.hidden = mode === 'off';
  box.dataset.mode = mode;
  $('#call-in').hidden = mode !== 'in';
  $('#call-ctl').hidden = mode === 'in' || mode === 'off';
  $('#call-st').textContent = text || ({ out: 'Sto chiamando…', in: call.incoming?.video ? 'Videochiamata in arrivo' : 'Chiamata in arrivo', wait: 'Collegamento…', live: '0:00' })[mode] || '';
  callPaintCtl();
}
function callPaintCtl() {
  const a = call.local?.getAudioTracks()[0], v = call.local?.getVideoTracks()[0];
  $('#call-mic').classList.toggle('off', !!a && !a.enabled);
  $('#call-mic').textContent = a && !a.enabled ? 'Microfono spento' : 'Microfono';
  const camOn = !!v && v.enabled && v.readyState === 'live';
  $('#call-cam').classList.toggle('off', !camOn);
  $('#call-cam').textContent = camOn ? 'Video' : 'Video spento';
  $('#call-flip').hidden = !camOn;
  const lv = $('#call-local');
  lv.hidden = !camOn;
  if (camOn && lv.srcObject !== call.local) { lv.srcObject = call.local; lv.play().catch(() => {}); }
}
function callTimer() {
  clearInterval(call.tick);
  call.live = Date.now();
  call.tick = setInterval(() => {
    const s = Math.floor((Date.now() - call.live) / 1000);
    $('#call-st').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
}
function callBuzz(on) {
  clearInterval(call.buzz); call.buzz = null;
  if (!on) { navigator.vibrate?.(0); return; }
  const go = () => navigator.vibrate?.([600, 250, 600]);
  go(); call.buzz = setInterval(go, 2000);
}

// ---- connessione diretta
function callPc() {
  const pc = new RTCPeerConnection({ iceServers: CALL_ICE });
  call.pc = pc;
  call.remote = new MediaStream();
  const rv = $('#call-remote');
  rv.srcObject = call.remote;
  pc.onicecandidate = e => { if (e.candidate) callSig({ t: 'ice', c: e.candidate.toJSON() }); };
  pc.ontrack = e => {
    call.remote.addTrack(e.track);
    if (e.track.kind === 'video') {
      const show = () => $('#call').classList.toggle('has-video', !e.track.muted && e.track.readyState === 'live');
      e.track.onmute = show; e.track.onunmute = show; e.track.onended = show; show();
    }
    rv.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'connected') { if (!call.tick) { callUi('live'); callTimer(); } }
    else if (s === 'failed') { note('Collegamento non riuscito su questa rete'); callEnd('ended'); }
    else if (s === 'disconnected') setTimeout(() => { if (call.pc === pc && pc.connectionState === 'disconnected') callEnd('ended'); }, 8000);
  };
  return pc;
}
async function callAddIce() {
  const pc = call.pc;
  if (!pc?.remoteDescription) return;
  for (const c of call.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
}
function callVideoSender() {
  return call.pc?.getTransceivers().find(t => t.receiver.track?.kind === 'video')?.sender || null;
}

// ---- chi chiama
async function callStart(video) {
  $('#menu').hidden = true;
  if (callOn()) return note('C\'è già una chiamata in corso');
  if (!state.brain?.half_b) return;
  try { call.local = await callMedia(video); }
  catch (e) { return callPermHelp('Chiamata non partita', e); }
  try {
    await ensureAuth();
    const { data, error } = await sb.from('calls').insert({ brain_id: state.brain.id, video }).select().single();
    if (error) throw error;
    call.id = data.id; call.role = 'caller'; call.video = video; call.peer = null;
    callUi('out');
    clearTimeout(call.ring);
    call.ring = setTimeout(() => callEnd('missed'), CALL_RING_MS);
  } catch (e) {
    console.error(e); callClean();
    note('Chiamata non partita: ' + errIt(e));
  }
}
async function callOnReady(p) {
  if (call.role !== 'caller' || p.cid !== call.id || call.peer) return;
  call.peer = p.dev;
  clearTimeout(call.ring);
  callUi('wait');
  const pc = callPc();
  call.local.getAudioTracks().forEach(t => pc.addTrack(t, call.local));
  const v = call.local.getVideoTracks()[0];
  if (v) pc.addTrack(v, call.local); else pc.addTransceiver('video', { direction: 'sendrecv' });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  callSig({ t: 'offer', sdp: pc.localDescription.toJSON() });
}

// ---- chi riceve
function callIncoming(row) {
  if (!row || row.state !== 'ringing' || row.side === state.side) return;
  if (Date.now() - Date.parse(row.created_at) > CALL_RING_MS + 5000) return;
  if (call.id || call.incoming?.id === row.id) return;
  call.incoming = row;
  callBuzz(true);
  if (state.disguised) {
    $('#fk-call').hidden = false;
    fkLine(Date.now(), 'sync-02: richiesta di connessione in entrata');
  } else callUi('in');
  clearTimeout(call.ring);
  call.ring = setTimeout(() => callGone(row.id), Math.max(1000, CALL_RING_MS + 5000 - (Date.now() - Date.parse(row.created_at))));
}
function callGone(id, why) {
  if (call.incoming?.id !== id || call.id) return;
  call.incoming = null;
  callBuzz(false);
  $('#fk-call').hidden = true;
  if (state.disguised) {
    fkLine(Date.now(), why === 'answered' ? 'sync-02: sessione presa da un altro nodo' : 'sync-02: richiesta di connessione scaduta');
    try { localStorage.setItem('hb-fk-calls', String(Date.now())); } catch { /* niente */ }
  }
  callUi('off');
  callNotifClear();
}
async function callAnswer(video) {
  const row = call.incoming;
  if (!row) return;
  callBuzz(false);
  try { call.local = await callMedia(video); }
  catch (e) { return callPermHelp('Non riesco a rispondere', e); }
  const { data, error } = await sb.from('calls').update({ state: 'answered', answered_at: new Date().toISOString() })
    .eq('id', row.id).eq('state', 'ringing').select().maybeSingle();
  if (error || !data) { call.local.getTracks().forEach(t => t.stop()); call.local = null; callGone(row.id); return note('La chiamata è già chiusa'); }
  call.incoming = null;
  $('#fk-call').hidden = true;
  call.id = row.id; call.role = 'callee'; call.video = video; call.peer = null;
  clearTimeout(call.ring);
  callNotifClear();
  callUi('wait');
  callPc();
  callSig({ t: 'ready' });
  // se l'altra parte non risponde entro 20 secondi, si chiude
  call.ring = setTimeout(() => { if (call.id === row.id && !call.tick) { note('Collegamento non riuscito'); callEnd('ended'); } }, 20000);
}
async function callOnOffer(p) {
  if (call.role !== 'callee' || p.cid !== call.id || p.to !== CALL_DEV) return;
  call.peer = p.dev;
  const pc = call.pc;
  await pc.setRemoteDescription(p.sdp);
  call.local.getAudioTracks().forEach(t => pc.addTrack(t, call.local));
  const vt = pc.getTransceivers().find(t => t.receiver.track?.kind === 'video');
  if (vt) {
    const v = call.local.getVideoTracks()[0];
    vt.direction = v ? 'sendrecv' : 'recvonly';
    if (v) { await vt.sender.replaceTrack(v); vt.sender.setStreams?.(call.local); }
  }
  const ans = await pc.createAnswer();
  await pc.setLocalDescription(ans);
  callSig({ t: 'answer', sdp: pc.localDescription.toJSON() });
  await callAddIce();
}
async function callOnAnswer(p) {
  if (call.role !== 'caller' || p.cid !== call.id || p.dev !== call.peer || p.to !== CALL_DEV) return;
  await call.pc.setRemoteDescription(p.sdp);
  await callAddIce();
}
async function callOnIce(p) {
  if (p.cid !== call.id || (call.peer && p.dev !== call.peer) || p.to !== CALL_DEV) return;
  call.ice.push(p.c);
  await callAddIce();
}
async function callDecline() {
  const row = call.incoming;
  if (!row) return;
  callGone(row.id);
  await sb.from('calls').update({ state: 'declined', ended_at: new Date().toISOString() }).eq('id', row.id).eq('state', 'ringing');
}

// ---- fine
function callClean() {
  clearTimeout(call.ring); clearInterval(call.tick); callBuzz(false);
  try { call.pc?.close(); } catch { /* niente */ }
  call.local?.getTracks().forEach(t => t.stop());
  call.remote?.getTracks().forEach(t => t.stop());
  $('#call-remote').srcObject = null; $('#call-local').srcObject = null;
  $('#call').classList.remove('has-video');
  Object.assign(call, { id: null, role: null, pc: null, local: null, remote: null, peer: null, ice: [], ring: null, tick: null, live: 0 });
  callUi('off');
}
async function callEnd(st) {
  const id = call.id, role = call.role, video = call.video, live = !!call.tick;
  if (!id) return callClean();
  if (live || call.peer) callSig({ t: 'bye' });
  callClean();
  if (st === 'missed' && role === 'caller' && !live) {
    // nessuno ha risposto: resta "((·))" in chat
    const { data } = await sb.from('calls').update({ state: 'missed', ended_at: new Date().toISOString() }).eq('id', id).eq('state', 'ringing').select().maybeSingle();
    if (data) await sb.from('messages').insert({ brain_id: state.brain.id, call: video ? 'video' : 'audio' }).then(({ error }) => { if (error) console.error(error); });
  } else {
    await sb.from('calls').update({ state: 'ended', ended_at: new Date().toISOString() }).eq('id', id).in('state', ['ringing', 'answered']);
  }
}
// cambi di stato visti dal server (l'altra metà ha rifiutato, un altro dispositivo ha risposto, ecc.)
function callRow(row) {
  if (!row) return;
  if (row.side !== state.side) {
    if (row.state === 'ringing') return callIncoming(row);
    if (call.incoming?.id === row.id) return callGone(row.id, row.state === 'answered' ? 'answered' : null);
  }
  if (row.id !== call.id) return;
  if (row.state === 'declined') { note('Non può rispondere adesso'); callClean(); }
  else if (row.state === 'missed' || row.state === 'ended') callClean();
}
function callBroadcast({ payload: p }) {
  if (!p || p.side === state.side) return;
  if (p.t === 'ready') callOnReady(p).catch(e => { console.error(e); callEnd('ended'); });
  else if (p.t === 'offer') callOnOffer(p).catch(e => { console.error(e); callEnd('ended'); });
  else if (p.t === 'answer') callOnAnswer(p).catch(e => { console.error(e); callEnd('ended'); });
  else if (p.t === 'ice') callOnIce(p).catch(console.error);
  else if (p.t === 'bye' && p.cid === call.id && (!call.peer || p.dev === call.peer)) { callClean(); note('Chiamata terminata'); }
}
// su OFF non arrivano notifiche di chiamata: aprendo la schermata finta, le chiamate perse
// delle ultime 24 ore compaiono nel registro, una volta sola
async function callFkLog() {
  if (!state.brain?.half_b || !state.disguised) return;
  let seen = 0;
  try { seen = +localStorage.getItem('hb-fk-calls') || 0; } catch { /* niente */ }
  const since = new Date(Math.max(seen, Date.now() - 24 * 3600e3)).toISOString();
  const { data } = await sb.from('calls').select('id, created_at, state').eq('brain_id', state.brain.id)
    .neq('side', state.side).in('state', ['missed', 'ringing']).gt('created_at', since).order('created_at');
  const old = (data || []).filter(c => c.state === 'missed' || Date.now() - Date.parse(c.created_at) > CALL_RING_MS + 5000);
  if (!old.length) return;
  for (let i = 0; i < 40 && !fake.running; i++) await new Promise(r => setTimeout(r, 100));   // il registro si prepara in un attimo
  for (const c of old) fkLine(Date.parse(c.created_at), 'sync-02: richiesta di connessione in entrata non accettata');
  try { localStorage.setItem('hb-fk-calls', String(Date.now())); } catch { /* niente */ }
}
// aprendo l'app (anche dalla notifica): c'è una chiamata che sta squillando?
async function callCheck() {
  if (!state.brain?.half_b || callOn()) return;
  const since = new Date(Date.now() - CALL_RING_MS - 5000).toISOString();
  const { data } = await sb.from('calls').select('*').eq('brain_id', state.brain.id).eq('state', 'ringing')
    .neq('side', state.side).gte('created_at', since).order('created_at', { ascending: false }).limit(1);
  if (data?.[0]) callIncoming(data[0]);
  callFkLog().catch(console.error);
}

// ---- comandi
$('#b-call').onclick = e => { e.stopPropagation(); callStart(false); };
$('#b-vcall').onclick = e => { e.stopPropagation(); callStart(true); };
// ---- prova di microfono e videocamera: uno specchio, per vedere se si è presentabili
const avt = { st: null, ac: null, raf: 0, facing: 'user' };
async function avtOpen() {
  $('#menu').hidden = true;
  if (callOn()) return note('C\'è una chiamata in corso');
  $('#avt').hidden = false;
  $('#avt-st').textContent = 'Chiedo il permesso…';
  await avtStart();
}
async function avtStart() {
  avtStop(true);
  let st;
  try { st = await callMedia(true, avt.facing); }
  catch (err) {
    try { st = await callMedia(false); }
    catch (err2) { avtClose(); return callPermHelp('Microfono e videocamera', err2); }
    $('#avt-st').textContent = 'Videocamera: ' + callMediaErr(err);
    if (err?.name === 'NotAllowedError') callPermHelp('Microfono ok ✓ · videocamera', err);
  }
  if ($('#avt').hidden) { st.getTracks().forEach(t => t.stop()); return; }
  avt.st = st;
  const v = $('#avt-v');
  v.srcObject = st;
  v.classList.toggle('mirror', avt.facing === 'user');
  v.hidden = !st.getVideoTracks().length;
  v.play().catch(() => {});
  if (st.getVideoTracks().length) $('#avt-st').textContent = 'Parla: la barra deve muoversi';
  // livello del microfono
  try {
    avt.ac = new (window.AudioContext || window.webkitAudioContext)();
    const an = avt.ac.createAnalyser();
    an.fftSize = 512;
    avt.ac.createMediaStreamSource(st).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const draw = () => {
      an.getByteTimeDomainData(buf);
      let m = 0;
      for (const x of buf) m = Math.max(m, Math.abs(x - 128));
      $('#avt-lvl').style.width = Math.min(100, Math.round(m / 128 * 260)) + '%';
      avt.raf = requestAnimationFrame(draw);
    };
    draw();
  } catch (e) { console.warn(e); }
}
function avtStop(keepUi) {
  cancelAnimationFrame(avt.raf);
  avt.st?.getTracks().forEach(t => t.stop());
  avt.st = null;
  avt.ac?.close().catch(() => {});
  avt.ac = null;
  $('#avt-lvl').style.width = '0%';
  if (!keepUi) $('#avt-v').srcObject = null;
}
function avtClose() { avtStop(); $('#avt').hidden = true; }
$('#b-avtest').onclick = e => { e.stopPropagation(); avtOpen(); };
$('#avt-x').onclick = () => avtClose();
$('#avt-flip').onclick = () => { avt.facing = avt.facing === 'user' ? 'environment' : 'user'; avtStart(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && !$('#avt').hidden) avtClose(); });
$('#call-yes-a').onclick = () => callAnswer(false);
$('#call-yes-v').onclick = () => callAnswer(true);
$('#call-no').onclick = () => callDecline();
$('#call-end').onclick = () => callEnd(call.tick || call.peer ? 'ended' : 'missed');
$('#call-mic').onclick = () => {
  const a = call.local?.getAudioTracks()[0];
  if (a) a.enabled = !a.enabled;
  callPaintCtl();
};
$('#call-cam').onclick = async () => {
  if (!call.local) return;
  let v = call.local.getVideoTracks()[0];
  if (v && v.readyState === 'live') { v.enabled = !v.enabled; return callPaintCtl(); }
  try {
    const s = await callMedia(true, call.facing).then(st => { st.getAudioTracks().forEach(t => t.stop()); return st; });
    v = s.getVideoTracks()[0];
    call.local.getVideoTracks().forEach(t => { call.local.removeTrack(t); t.stop(); });
    call.local.addTrack(v);
    await callVideoSender()?.replaceTrack(v);
  } catch (e) { note('Video non disponibile: ' + callMediaErr(e)); }
  callPaintCtl();
};
$('#call-ser').onclick = () => serJoin();
$('#call-cine').onclick = () => cineOpen();
$('#call-flip').onclick = async () => {
  const old = call.local?.getVideoTracks()[0];
  if (!old) return;
  call.facing = call.facing === 'user' ? 'environment' : 'user';
  try {
    const s = await gum({ video: { facingMode: call.facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
    const v = s.getVideoTracks()[0];
    await callVideoSender()?.replaceTrack(v);
    call.local.removeTrack(old); old.stop(); call.local.addTrack(v);
    $('#call-local').srcObject = null;
    $('#call').classList.toggle('back-cam', call.facing === 'environment');
  } catch (e) { note('Non riesco a cambiare fotocamera'); }
  callPaintCtl();
};
// dalla schermata finta: si tiene premuta la riga, al rilascio si risponde (con Face ID se attivo)
{
  const row = $('#fk-call');
  let t = null, armed = false;
  const reset = () => { clearTimeout(t); t = null; row.classList.remove('hold'); };
  row.addEventListener('pointerdown', () => {
    armed = false;
    row.classList.add('hold');
    t = setTimeout(() => { armed = true; navigator.vibrate?.(20); }, 900);
  });
  row.addEventListener('pointerup', async () => {
    reset();
    if (!armed || !call.incoming) return;
    armed = false;
    if (lockId()) {
      try { if (!(await faceCheck())) return; }
      catch (e) { console.error(e); fkLine(Date.now(), 'sync-02: autenticazione non riuscita'); return; }
    }
    callAnswer(false);
  });
  ['pointercancel', 'pointerleave'].forEach(ev => row.addEventListener(ev, () => { reset(); armed = false; }));
  row.addEventListener('contextmenu', e => e.preventDefault());
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => callCheck().catch(console.error), 1500);
});

/* ---------- Time capsule e Wrapped ----------
   Due volte al mese il server apre una capsula (stesso momento per tutti e due): 6 ore per
   scrivere, scegliere un mood, un brano, una foto. Resta sigillata fino al 31 dicembre. */
const CAP_MOODS = [
  ['felice', 'Felice', '#f2c94c', '😊'], ['innamorato', 'Innamorato/a', '#e9675f', '🥰'], ['sereno', 'Sereno/a', '#6fcf97', '😌'],
  ['stanco', 'Stanco/a', '#9aa0a6', '😴'], ['nostalgico', 'Nostalgico/a', '#bb86fc', '🥹'], ['ansia', 'In ansia', '#f2994a', '😰'],
  ['triste', 'Triste', '#56ccf2', '😢'], ['arrabbiato', 'Arrabbiato/a', '#eb5757', '😠'],
];
const capMood = k => CAP_MOODS.find(m => m[0] === k);
const cap = { row: null, mine: null, mood: null, music: null, photo: null, photoUrl: null, tick: null, lastCheck: 0 };

function capLeft() {
  const ms = Date.parse(cap.row?.closes_at || 0) - Date.now();
  if (ms <= 0) return 'chiusa';
  const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3);
  return h ? `${h} h ${m} min` : `${m} min`;
}
function capPaintBadges() {
  const open = !!cap.row && Date.parse(cap.row.closes_at) > Date.now();
  const dot = $('#b-capdot');
  dot.hidden = !open;
  dot.classList.toggle('todo', open && !cap.mine);
  $('#b-cap').textContent = open ? (cap.mine ? 'Time capsule · sigillata' : 'Time capsule · da compilare') : 'Time capsule';
  if ($('#s-capsule').classList.contains('active')) capvRender();
  const fk = $('#fk-cap');
  fk.hidden = !open || !state.disguised || !!cap.mine;
  if (open) fk.querySelector('em').textContent = `scade tra ${capLeft()} · tieni premuto per aprire`;
}
async function capCheck(force) {
  if (!state.brain?.half_b) return;
  if (!force && Date.now() - cap.lastCheck < 30000) return capPaintBadges();
  cap.lastCheck = Date.now();
  const now = new Date().toISOString();
  const { data, error } = await sb.from('capsules').select('*').eq('brain_id', state.brain.id)
    .lte('opens_at', now).gt('closes_at', now).order('opens_at', { ascending: false }).limit(1);
  if (error) return console.error(error);
  cap.row = data?.[0] || null;
  cap.mine = null;
  if (cap.row) {
    const { data: e } = await sb.from('capsule_entries').select('*').eq('capsule_id', cap.row.id).eq('side', state.side).maybeSingle();
    cap.mine = e || null;
  }
  clearInterval(cap.tick);
  if (cap.row) cap.tick = setInterval(capPaintBadges, 30000);
  capPaintBadges();
  capAuto();
  wrCheck().catch(console.error);
}
// appena arriva, si apre da sola una volta, quando si è in chat (su ON)
function capAuto() {
  if (!cap.row || cap.mine || state.disguised || !$('#s-chat').classList.contains('active')) return;
  if (Date.parse(cap.row.closes_at) <= Date.now()) return;
  const k = 'hb-cap-seen-' + cap.row.id;
  let seen = false;
  try { seen = !!localStorage.getItem(k); localStorage.setItem(k, '1'); } catch { /* niente */ }
  if (!seen) capOpen();
}

function capOpen() {
  if (!cap.row || Date.parse(cap.row.closes_at) <= Date.now()) return note('La capsula è chiusa');
  $('#menu').hidden = true;
  const e = cap.mine;
  $('#cap-q').textContent = cap.row.prompt;
  $('#cap-left').textContent = 'Si sigilla tra ' + capLeft();
  $('#cap-text').value = e?.body || '';
  $('#cap-note').value = e?.note || '';
  cap.mood = e?.mood || null;
  cap.music = e?.music ? { ref: e.music, title: e.music_title, art: e.music_art } : null;
  cap.photo = null;
  if (cap.photoUrl) URL.revokeObjectURL(cap.photoUrl);
  cap.photoUrl = null;
  cap.keepPhoto = e?.photo_path || null;
  capPaint();
  $('#cap').hidden = false;
}
function capPaint() {
  document.querySelectorAll('#cap-moods button').forEach(b => b.classList.toggle('on', b.dataset.m === cap.mood));
  const mu = $('#cap-music');
  mu.classList.toggle('on', !!cap.music);
  mu.querySelector('span').textContent = cap.music ? cap.music.title : 'Aggiungi un brano da Spotify';
  const img = mu.querySelector('img');
  img.hidden = !cap.music?.art; if (cap.music?.art) img.src = cap.music.art;
  const ph = $('#cap-photo');
  const has = !!cap.photoUrl || !!cap.keepPhoto;
  ph.classList.toggle('on', has);
  ph.querySelector('span').textContent = cap.photoUrl ? 'Foto pronta · tocca per cambiarla' : cap.keepPhoto ? 'Foto già sigillata · tocca per cambiarla' : 'Aggiungi una foto o un selfie';
  const pi = ph.querySelector('img');
  pi.hidden = !cap.photoUrl; if (cap.photoUrl) pi.src = cap.photoUrl;
  $('#cap-save').textContent = cap.mine ? 'Aggiorna la capsula' : 'Sigilla';
}
function capClose() { $('#cap').hidden = true; capPaintBadges(); }

async function capShrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await canvasFile(c, 'capsula.jpg');
  } finally { URL.revokeObjectURL(url); }
}
async function capSave() {
  const body = $('#cap-text').value.trim();
  if (!body) { $('#cap-text').focus(); return note('Scrivi qualcosa: è l\'unica cosa obbligatoria'); }
  const btn = $('#cap-save');
  btn.disabled = true; btn.textContent = 'Sigillo…';
  try {
    await ensureAuth();
    let path = cap.keepPhoto;
    if (cap.photo) {
      path = `${state.brain.id}/${cap.row.id}/${state.side}-${Date.now().toString(36)}.jpg`;
      const { error } = await sb.storage.from('capsules').upload(path, cap.photo, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
    }
    const { data, error } = await sb.rpc('capsule_save', {
      p_capsule: cap.row.id, p_body: body, p_mood: cap.mood, p_music: cap.music?.ref || null,
      p_music_title: cap.music?.title || null, p_music_art: cap.music?.art || null, p_photo: path || null,
      p_note: $('#cap-note').value.trim() || null,
    });
    if (error) throw error;
    cap.mine = Array.isArray(data) ? data[0] : data;
    try { localStorage.setItem('hb-cap-done-' + cap.row.id, '1'); } catch { /* niente */ }
    capClose();
    note('Sigillata fino al Wrapped ◷');
    if (state.disguised) fkLine(Date.now(), 'coordinator: backup programmato confermato');
  } catch (e) {
    console.error(e);
    note('Non sono riuscito a sigillarla: ' + errIt(e));
  } finally {
    btn.disabled = false; capPaint();
  }
}

// ---------- Wrapped: da gennaio, aperto insieme, tutte le capsule dell'anno ----------
const wr = { year: null, slides: [], i: 0, urls: [], opened: false, tapOv: null };
function wrUnsealYear() {
  // da gennaio a marzo c'è il Wrapped dell'anno appena finito; si apre solo insieme (wrapped_tap)
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Rome' }));
  if (d.getMonth() <= 2) return d.getFullYear() - 1;
  return null;
}
// scelte a caso ma fisse: personal = diverse per ciascuno, altrimenti uguali per tutti e due
function wrRng(y, personal = true) {
  let h = 2166136261;
  for (const ch of `${state.brain?.id}|${y}|${personal ? state.side : 'noi'}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function wrPick(list, n, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
function wrGo(y = wrUnsealYear()) {
  if (!y) return;
  if (wr.opened) return wrOpen(y);
  wrTap(y);
}
// si apre solo insieme: tutti e due toccano "Apriamolo" entro un minuto
function wrTap(y, auto = false) {
  input.blur();
  $('#menu').hidden = true;
  const ov = diceOv();
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in wr-tap"><div class="wr-tap-ic">◷</div><h2>Wrapped ${y}</h2>
      <p class="dice-sub">Si apre solo insieme. Quando siete pronti, toccate "Apriamolo" tutti e due, entro un minuto. Ognuno avrà i suoi ricordi.</p>
      <p class="wr-tap-st"></p><button class="dice-take wr-tap-go">Apriamolo</button></div>`;
  ov.hidden = false;
  const close = () => { clearInterval(wr.tapT); wr.tapOv = null; ov.hidden = true; ov.innerHTML = ''; };
  ov.querySelector('.dice-x').onclick = close;
  const st = ov.querySelector('.wr-tap-st'), go = ov.querySelector('.wr-tap-go');
  const opened = () => { close(); wr.opened = true; wrCheck().catch(console.error); try { localStorage.setItem('hb-wrapped-' + y, '1'); } catch { /* niente */ } wrOpen(y); };
  wr.tapOv = { y, st, go, opened, tapped: 0 };
  const tap = async () => {
    go.disabled = true;
    try {
      const { data, error } = await sb.rpc('wrapped_tap', { p_brain: state.brain.id, p_year: y });
      if (error) throw error;
      state.channel?.send({ type: 'broadcast', event: 'wrapped', payload: { side: state.side, y, t: data.opened ? 'open' : 'tap' } }).catch(() => {});
      if (data.opened) return opened();
      wr.tapOv.tapped = Date.now();
      clearInterval(wr.tapT);
      const tick = () => {
        const left = 60 - Math.round((Date.now() - wr.tapOv.tapped) / 1000);
        if (left <= 0) { clearInterval(wr.tapT); st.textContent = 'L\'altra metà non ha toccato in tempo. Riprovate quando siete insieme.'; go.disabled = false; return; }
        st.textContent = 'Fatto. Aspetto l\'altra metà… ' + left + ' s';
      };
      tick(); wr.tapT = setInterval(tick, 1000);
    } catch (e) { go.disabled = false; st.textContent = /NON_ANCORA/.test(e?.message || '') ? 'Si potrà aprire dal 1° gennaio.' : 'Non riuscito: ' + errIt(e); }
  };
  go.onclick = tap;
  sb.rpc('wrapped_state', { p_brain: state.brain.id, p_year: y }).then(({ data }) => {
    if (data?.opened) return opened();
    if (data?.other_waiting) st.textContent = 'L\'altra metà ha già toccato: tocca adesso!';
    if (auto) tap();
  });
}
function wrRemote(p) {
  if (!p || p.side === state.side || !state.brain) return;
  const t = wr.tapOv;
  if (p.t === 'open') {
    wr.opened = true;
    if (t && t.y === p.y) return t.opened();
    return wrCheck().catch(console.error);
  }
  if (t && t.y === p.y) { if (!t.tapped) t.st.textContent = 'L\'altra metà ha toccato: tocca adesso!'; return; }
  if (state.disguised) return;
  pickMenu('◷ L\'altra metà vuole aprire il Wrapped ' + p.y + ' insieme, adesso.', [
    ['Apriamolo', () => wrTap(p.y, true)],
    ['Non ora', null, 'dim'],
  ]);
}
// i numeri e i momenti salvati dell'anno, presi dall'archivio di questo dispositivo (non passano dal server)
async function wrLocal(y) {
  await arcInit().catch(() => {});
  if (arc.running) await arc.running;
  const from = `${y}-01-01`, to = `${y + 1}-01-01`;
  const st = { n: 0, mine: 0, theirs: 0, photos: 0, voice: 0, links: 0, gifs: 0, months: Array(12).fill(0), days: new Map(), first: null, saved: [] };
  await arcScan(r => {
    const d = r.created_at || '';
    if (d < from || d >= to) return;
    const key = new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    if (key.slice(0, 4) !== String(y)) return;
    st.n++; if (r.mine) st.mine++; else st.theirs++;
    st.months[+key.slice(5, 7) - 1]++;
    st.days.set(key, (st.days.get(key) || 0) + 1);
    const ft = r.file_type || '';
    if (r.file_name && ft.startsWith('image/')) st.photos++;
    else if (r.file_name && ft.startsWith('audio/')) st.voice++;
    if (r.gif_url) st.gifs++;
    if (r.body && /https?:\/\//.test(r.body)) st.links++;
    if (r.body && (!st.first || d < st.first.created_at)) st.first = { created_at: d, body: r.body, mine: r.mine };
    if (r.saved) { const { data, ...x } = r; x.has = !!data; st.saved.push(x); }
  });
  st.saved.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return st;
}
async function wrCheck() {
  const y = wrUnsealYear();
  $('#b-wrapped').hidden = true;
  if (!y || !state.brain?.half_b) return;
  const { data: ws } = await sb.rpc('wrapped_state', { p_brain: state.brain.id, p_year: y });
  wr.opened = !!ws?.opened;
  const { count } = await sb.from('capsules').select('id', { count: 'exact', head: true }).eq('brain_id', state.brain.id)
    .gte('opens_at', `${y}-01-01T00:00:00+01:00`).lt('opens_at', `${y + 1}-01-01T00:00:00+01:00`);
  const mine = count ? null : await wrLocal(y).catch(() => null);
  if (!count && !mine?.saved.length && !(mine?.n > 50)) return;
  $('#b-wrapped').hidden = false;
  $('#b-wrapped').textContent = (wr.opened ? 'Wrapped ' : '◷ Apriamo il Wrapped ') + y;
  if (!wr.opened) return;
  const k = 'hb-wrapped-' + y;
  let seen = false;
  try { seen = !!localStorage.getItem(k); } catch { /* niente */ }
  if (!seen && !state.disguised) {
    try { localStorage.setItem(k, '1'); } catch { /* niente */ }
    wrOpen(y);
  }
}
async function wrOpen(y = wrUnsealYear()) {
  if (!y) return;
  if (!wr.opened) return wrTap(y);
  // due parti: "Noi", uguale per tutti e due (seme comune), e "Solo per te", diversa per ciascuno
  const rndUs = wrRng(y, false), rndMe = wrRng(y, true);
  $('#menu').hidden = true;
  const box = $('#wr');
  box.hidden = false;
  $('#wr-slide').innerHTML = '<div class="wr-big">◷</div><p>Apro le capsule…</p>';
  const from = `${y}-01-01T00:00:00+01:00`, to = `${y + 1}-01-01T00:00:00+01:00`;
  const [{ data: caps }, { data: ents }, loc] = await Promise.all([
    sb.from('capsules').select('*').eq('brain_id', state.brain.id).gte('opens_at', from).lt('opens_at', to).order('opens_at'),
    sb.from('capsule_entries').select('*').eq('brain_id', state.brain.id).gte('created_at', from).lt('created_at', to),
    wrLocal(y).catch(e => { console.error(e); return null; }),
  ]);
  wr.urls.forEach(u => URL.revokeObjectURL(u)); wr.urls = [];
  const me = state.side, other = me === 'a' ? 'b' : 'a';
  // i numeri della coppia: li calcola il primo telefono che apre e il server li tiene, così sono uguali per tutti e due
  let stats = null;
  if (loc?.n) {
    const top = [...loc.days].sort((a, b) => b[1] - a[1])[0];
    const mineSt = { n: loc.n, [me]: loc.mine, [other]: loc.theirs, months: loc.months, day: top?.[0] || null, dayN: top?.[1] || 0,
      photos: loc.photos, voice: loc.voice, gifs: loc.gifs, links: loc.links };
    const { data, error } = await sb.rpc('wrapped_stats', { p_brain: state.brain.id, p_year: y, p_stats: mineSt });
    stats = !error && data ? data : mineSt;
  }
  const byCap = new Map();
  for (const e of ents || []) { if (!byCap.has(e.capsule_id)) byCap.set(e.capsule_id, {}); byCap.get(e.capsule_id)[e.side] = e; }
  const usedAll = (caps || []).filter(c => byCap.has(c.id));
  // capsule: metà le vedete tutti e due, delle altre a ciascuno tocca una parte diversa
  const usIds = new Set(wrPick(usedAll, Math.ceil(usedAll.length / 2), rndUs).map(c => c.id));
  const usCaps = usedAll.filter(c => usIds.has(c.id));
  const rest = usedAll.filter(c => !usIds.has(c.id));
  const meIds = new Set(wrPick(rest, Math.ceil(rest.length * 0.6), rndMe).map(c => c.id));
  const meCaps = rest.filter(c => meIds.has(c.id));
  const all = ents || [];
  const count = s => { const n = {}; all.filter(e => e.side === s && e.mood).forEach(e => { n[e.mood] = (n[e.mood] || 0) + 1; }); return n; };
  const top = n => Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const mineM = count(me), otherM = count(other);
  const slides = [];
  const both = Object.entries(mineM).concat(Object.entries(otherM));
  const tm = capMood(top(Object.fromEntries(both.reduce((m, [k, v]) => m.set(k, (m.get(k) || 0) + v), new Map()))));
  const plural = (n, a, b) => `${n.toLocaleString('it-IT')} ${n === 1 ? a : b}`;
  const bits = [];
  if (stats?.n) bits.push(plural(stats.n, 'messaggio', 'messaggi'));
  if (usedAll.length) bits.push(plural(usedAll.length, 'capsula', 'capsule'));
  slides.push({ bg: tm?.[2], html: `<div class="wr-kicker">Wrapped</div><div class="wr-big">Il vostro ${y}</div>
    <p>${bits.join(' · ') || 'un anno appena iniziato'}</p><p class="wr-hint">tocca per andare avanti</p>` });

  // ================= NOI: uguale per tutti e due =================
  slides.push({ bg: tm?.[2], html: `<div class="wr-kicker">Prima parte</div><div class="wr-big">Noi</div><p>Questa parte è uguale per tutti e due.</p>` });
  if (stats?.n) {
    const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const months = stats.months || Array(12).fill(0);
    const maxM = Math.max(...months);
    const topM = months.indexOf(maxM);
    const dayTxt = stats.day ? new Date(stats.day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const extra = [[stats.photos, 'foto', 'foto'], [stats.voice, 'vocale', 'vocali'], [stats.gifs, 'GIF', 'GIF'], [stats.links, 'link', 'link']].filter(x => x[0]).map(x => plural(x[0], x[1], x[2]));
    slides.push({ html: `<div class="wr-kicker">Il ${y} in numeri</div><div class="wr-big">${stats.n.toLocaleString('it-IT')}</div>
      <p>messaggi: ${(stats[me] || 0).toLocaleString('it-IT')} tuoi e ${(stats[other] || 0).toLocaleString('it-IT')} dell'altra metà</p>
      ${extra.length ? `<p>${extra.join(' · ')}</p>` : ''}
      <div class="wr-months">${months.map((v, i) => `<div><i style="height:${maxM ? Math.max(3, Math.round(v / maxM * 100)) : 3}%"${i === topM ? ' class="top"' : ''}></i><span>${'GFMAMGLASOND'[i]}</span></div>`).join('')}</div>
      <p>Il mese più chiacchierato: <b>${MESI[topM]}</b></p>
      ${dayTxt ? `<p>Il giorno più intenso: <b>${dayTxt}</b>, ${plural(stats.dayN, 'messaggio', 'messaggi')}</p>` : ''}` });
  }
  const bars = n => {
    const tot = Object.values(n).reduce((a, b) => a + b, 0) || 1;
    return CAP_MOODS.filter(m => n[m[0]]).map(m => `<div class="wr-bar"><i style="width:${Math.round(n[m[0]] / tot * 100)}%;background:${m[2]}"></i><span>${m[3]} ${n[m[0]]}</span></div>`).join('') || '<p class="wr-hint">nessun mood scelto</p>';
  };
  if (all.length) slides.push({ bg: tm?.[2], html: `<div class="wr-kicker">Il vostro umore</div>
    <h3>Tu${top(mineM) ? ' · soprattutto ' + capMood(top(mineM))[3] : ''}</h3>${bars(mineM)}
    <h3>L'altra metà${top(otherM) ? ' · soprattutto ' + capMood(top(otherM))[3] : ''}</h3>${bars(otherM)}` });
  const capSlide = c => {
    const pair = byCap.get(c.id);
    const day = new Date(c.opens_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });
    const card = (e, who) => {
      if (!e) return `<div class="wr-card empty"><b>${who}</b><p>non ha risposto</p></div>`;
      const m = capMood(e.mood);
      return `<div class="wr-card" style="--mc:${m?.[2] || '#888'}"><b>${who}${m ? ` · <span class="wr-mood">${m[3]}</span>` : ''}</b>
        ${e.photo_path ? `<img class="wr-ph" data-path="${encodeURIComponent(e.photo_path)}" alt="">` : ''}
        <p class="wr-txt"></p>${e.note ? '<p class="wr-note"></p>' : ''}
        ${e.music ? `<a class="wr-song" href="https://open.spotify.com/${e.music}" target="_blank" rel="noopener">${e.music_art ? `<img src="${e.music_art}" alt="">` : ''}<span></span></a>` : ''}</div>`;
    };
    slides.push({ bg: capMood(pair[me]?.mood || pair[other]?.mood)?.[2], html: `<div class="wr-kicker">${day}</div><h2 class="wr-q"></h2>
      <div class="wr-pair">${card(pair[me], 'Tu')}${card(pair[other], 'L\'altra metà')}</div>`,
      fill: el => {
        el.querySelector('.wr-q').textContent = c.prompt;
        const cards = el.querySelectorAll('.wr-card');
        [pair[me], pair[other]].forEach((e, i) => {
          if (!e || !cards[i]) return;
          const t = cards[i].querySelector('.wr-txt'); if (t) t.textContent = e.body;
          const n = cards[i].querySelector('.wr-note'); if (n) n.textContent = e.note;
          const s = cards[i].querySelector('.wr-song span'); if (s) s.textContent = e.music_title || 'Brano su Spotify';
        });
      } });
  };
  usCaps.forEach(capSlide);
  const songs = all.filter(e => e.music);
  if (songs.length) slides.push({ html: `<div class="wr-kicker">La colonna sonora</div><h2>${songs.length} ${songs.length === 1 ? 'brano' : 'brani'}</h2>
    <div class="wr-songs">${songs.map(e => `<a class="wr-song" href="https://open.spotify.com/${e.music}" target="_blank" rel="noopener">${e.music_art ? `<img src="${e.music_art}" alt="">` : ''}<span data-t="${encodeURIComponent(e.music_title || 'Brano su Spotify')}"></span><small>${e.side === me ? 'tu' : 'l\'altra metà'}</small></a>`).join('')}</div>`,
    fill: el => el.querySelectorAll('.wr-songs span').forEach(s => { s.textContent = decodeURIComponent(s.dataset.t); }) });

  // ================= SOLO PER TE: diversa per ciascuno =================
  slides.push({ bg: tm?.[2], html: `<div class="wr-kicker">Seconda parte</div><div class="wr-big">Solo per te</div><p>Questi ricordi li vedi solo tu: l'altra metà ne ha altri.</p>` });
  if (loc?.first) slides.push({ html: `<div class="wr-kicker">Il primo messaggio del ${y}, nel tuo archivio</div><h2 class="wr-first"></h2>
    <p>${new Date(loc.first.created_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' })} · ${loc.first.mine ? 'l\'hai scritto tu' : 'l\'ha scritto l\'altra metà'}</p>`,
    fill: el => { el.querySelector('.wr-first').textContent = '«' + loc.first.body.slice(0, 280) + (loc.first.body.length > 280 ? '…' : '') + '»'; } });
  meCaps.forEach(capSlide);
  // ---- i momenti salvati: le foto una per slide, i testi a coppie
  if (loc?.saved.length) {
    const sv = wrPick(loc.saved, 24, rndMe).sort((a, b) => a.created_at.localeCompare(b.created_at));
    slides.push({ html: `<div class="wr-kicker">I momenti che hai salvato</div><div class="wr-big">★ ${loc.saved.length}</div>
      <p>${loc.saved.length > 24 ? '24 pescati a caso, in ordine di data.' : 'In ordine di data.'}</p>` });
    const isPic = r => (r.has && isImg(r)) || (!r.file_name && r.gif_url);
    const groups = [];
    for (const r of sv) {
      const last = groups[groups.length - 1];
      if (!isPic(r) && last && last.length === 1 && !isPic(last[0])) last.push(r);
      else groups.push([r]);
    }
    for (const g of groups) {
      slides.push({ html: `<div class="wr-kicker">★ ${new Date(g[0].created_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' })}</div>
        <div class="wr-pair">${g.map(r => `<div class="wr-card wr-saved" style="--mc:${r.mine ? 'var(--on)' : '#9aa0a6'}"><b>${r.mine ? 'Tu' : 'L\'altra metà'} · ${new Date(r.created_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}</b>
          ${isPic(r) ? (r.file_name ? `<img class="wr-ph wr-loc" data-id="${r.id}" alt="">` : `<img class="wr-ph" src="${r.gif_url}" alt="">`) : ''}
          <p class="wr-txt"></p></div>`).join('')}</div>`,
        fill: el => {
          el.querySelectorAll('.wr-saved .wr-txt').forEach((t, i) => {
            const r = g[i];
            t.textContent = r.body || (r.file_name && !isPic(r) ? '📎 ' + r.file_name : '');
            if (!t.textContent) t.remove();
          });
        } });
    }
  }
  if (!loc?.first && !meCaps.length && !loc?.saved.length) slides.push({ html: `<div class="wr-big">☆</div><p>Quest'anno non hai salvato momenti: l'anno prossimo tieni premuto un messaggio e mettilo tra i preferiti ★, finirà qui.</p>` });
  slides.push({ bg: tm?.[2], html: `<div class="wr-big">◷</div><p>Ci rivediamo il prossimo gennaio, insieme.</p><p class="wr-hint">tocca per chiudere</p>` });
  wr.year = y; wr.slides = slides; wr.i = 0;
  wrShow();
}
async function wrShow() {
  const s = wr.slides[wr.i];
  if (!s) return wrClose();
  const el = $('#wr-slide');
  el.innerHTML = s.html;
  $('#wr').style.setProperty('--wr', s.bg || '#e9675f');
  s.fill?.(el);
  $('#wr-dots').innerHTML = wr.slides.map((_, i) => `<i class="${i <= wr.i ? 'on' : ''}"></i>`).join('');
  for (const img of el.querySelectorAll('img.wr-loc')) {
    const u = await arcThumb({ id: img.dataset.id });
    if (u && img.isConnected) img.src = u;
  }
  for (const img of el.querySelectorAll('img.wr-ph[data-path]')) {
    const u = await cachedMedia('capsules', decodeURIComponent(img.dataset.path));
    if (u && img.isConnected) img.src = u;
  }
}
function wrClose() { $('#wr').hidden = true; $('#wr-slide').innerHTML = ''; }

// ---- comandi
$('#b-cap').onclick = e => { e.stopPropagation(); capvOpen(); };
$('#b-capdot').onclick = () => capvOpen();
$('#b-capv-back').onclick = () => openChat();
$('#b-wrapped').onclick = e => { e.stopPropagation(); wrGo(); };
$('#cap-later').onclick = () => capClose();
$('#cap-save').onclick = () => capSave();
$('#cap-moods').onclick = e => {
  const b = e.target.closest('button[data-m]');
  if (!b) return;
  cap.mood = cap.mood === b.dataset.m ? null : b.dataset.m;
  capPaint();
};
$('#cap-music').onclick = async () => {
  if (cap.music) return pickMenu('Brano · ' + cap.music.title, [['Togli il brano', () => { cap.music = null; capPaint(); }, 'danger'], ['Annulla', null, 'dim']]);
  const raw = (prompt('Incolla il link di Spotify\n(nell\'app: Condividi → Copia link)') || '').trim();
  if (!raw) return;
  const link = (raw.match(/https?:\/\/\S+/) || [raw])[0];
  let ref = spParse(link);
  const info = /spotify/i.test(link) ? await spInfo(ref ? spUrl(ref) : link) : null;
  if (!ref && info?.iframe_url) ref = spParse(info.iframe_url);
  if (!ref) return note('Non è un link di Spotify che riesco a leggere');
  const art = /^https:\/\/[a-z0-9.-]+\.(spotifycdn\.com|scdn\.co)\//.test(info?.thumbnail_url || '') ? info.thumbnail_url : null;
  cap.music = { ref, title: (info?.title || 'Brano su Spotify').slice(0, 300), art };
  capPaint();
};
$('#cap-photo').onclick = () => {
  const has = !!cap.photoUrl || !!cap.keepPhoto;
  pickMenu('Foto della capsula', [
    ['Scatta o scegli dal telefono', () => $('#cap-file').click()],
    ['Scegli dall\'archivio', () => capPickOpen()],
    ...(has ? [['Togli la foto', () => { cap.photo = null; if (cap.photoUrl) URL.revokeObjectURL(cap.photoUrl); cap.photoUrl = null; cap.keepPhoto = null; capPaint(); }, 'danger']] : []),
    ['Annulla', null, 'dim'],
  ]);
};
// ---- scegliere la foto tra quelle dell'archivio (salvate per prime)
const capPick = { filter: 'saved', io: null };
async function capPickOpen() {
  $('#cap-pick').hidden = false;
  await capPickRender();
}
async function capPickRender() {
  $('#cap-pick-saved').classList.toggle('on', capPick.filter === 'saved');
  $('#cap-pick-all').classList.toggle('on', capPick.filter === 'all');
  const grid = $('#cap-pick-grid');
  grid.replaceChildren();
  await arcInit().catch(() => {});
  const pics = [];
  await arcScan(r => { if (r.data && isImg(r) && (capPick.filter === 'all' || r.saved)) pics.push({ id: r.id, created_at: r.created_at, saved: r.saved, file_type: r.file_type, file_name: r.file_name }); });
  pics.sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (!pics.length) {
    const p = document.createElement('p');
    p.className = 'cap-pick-empty';
    p.textContent = capPick.filter === 'saved' ? 'Nessuna foto salvata con la ★. Prova in "Tutte".' : 'Nessuna foto nell\'archivio di questo dispositivo.';
    grid.append(p);
    return;
  }
  capPick.io?.disconnect();
  capPick.io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    capPick.io.unobserve(e.target);
    arcThumb({ id: e.target.dataset.id }).then(u => { if (u) e.target.querySelector('img').src = u; });
  }), { root: grid, rootMargin: '400px 0px' });
  for (const r of pics.slice(0, 600)) {
    const b = document.createElement('button');
    b.className = 'cap-pick-tile';
    b.dataset.id = r.id;
    b.innerHTML = '<img alt="">' + (r.saved ? '<i>★</i>' : '');
    b.onclick = async () => {
      const blob = await arcData(r.id);
      if (!blob) return note('Foto non disponibile');
      try {
        cap.photo = await capShrink(new File([blob], r.file_name || 'foto.jpg', { type: blob.type }));
        if (cap.photoUrl) URL.revokeObjectURL(cap.photoUrl);
        cap.photoUrl = URL.createObjectURL(cap.photo);
      } catch (e) { console.error(e); return note('Non riesco a leggere questa foto'); }
      $('#cap-pick').hidden = true;
      capPaint();
    };
    grid.append(b);
    capPick.io.observe(b);
  }
}
$('#cap-pick-x').onclick = () => { $('#cap-pick').hidden = true; };
$('#cap-pick-saved').onclick = () => { capPick.filter = 'saved'; capPickRender(); };
$('#cap-pick-all').onclick = () => { capPick.filter = 'all'; capPickRender(); };

// ---- la pagina della time capsule: quella aperta adesso e quelle dell'anno
async function capvOpen() {
  $('#menu').hidden = true;
  closeSheet?.();
  input.blur();
  if (state.disguised) return capOpen();   // su OFF si compila e basta, senza lasciare la schermata finta
  show('s-capsule');
  await capvRender();
}
async function capvRender() {
  const box = $('#capv');
  const open = cap.row && Date.parse(cap.row.closes_at) > Date.now();
  const y = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 4));
  const { data: list } = await sb.from('capsules').select('id, opens_at, closes_at, prompt').eq('brain_id', state.brain.id)
    .gte('opens_at', `${y}-01-01T00:00:00+01:00`).order('opens_at', { ascending: false });
  const done = id => { try { return !!localStorage.getItem('hb-cap-done-' + id); } catch { return false; } };
  const day = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });
  const past = (list || []).filter(c => !open || c.id !== cap.row.id);
  const wy = wrUnsealYear();
  box.innerHTML = `
    ${open ? `<div class="capv-now"><div class="capv-k">Aperta adesso · si sigilla tra ${capLeft()}</div><p class="capv-q"></p>
      <button class="cap-go" id="capv-go">${cap.mine ? 'Modifica la tua risposta' : 'Compila la capsula'}</button></div>`
      : `<div class="capv-now idle"><div class="capv-k">Nessuna capsula aperta</div><p>La prossima arriva a sorpresa, due volte al mese, a tutti e due insieme. Avrete 6 ore per compilarla.</p></div>`}
    ${wy ? `<button class="capv-wr" id="capv-wr">${wr.opened ? 'Apri' : '◷ Apriamo insieme'} il Wrapped ${wy}</button>` : ''}
    <div class="capv-k">Le capsule del ${y}</div>
    ${past.length ? past.map(c => `<div class="capv-row"><div><b>${day(c.opens_at)}</b><span class="capv-pq" data-id="${c.id}"></span></div><em>${done(c.id) ? '✓ sigillata' : 'chiusa'}</em></div>`).join('')
      : '<p class="capv-empty">Ancora nessuna. Si apriranno tutte nel Wrapped, a gennaio, quando lo aprirete insieme.</p>'}
    <p class="capv-note">Tutto resta sigillato fino al Wrapped di gennaio, che si apre solo insieme: nessuno legge niente, nemmeno le proprie risposte.</p>`;
  if (open) box.querySelector('.capv-q').textContent = cap.row.prompt;
  for (const c of past) { const el = box.querySelector(`.capv-pq[data-id="${c.id}"]`); if (el) el.textContent = c.prompt; }
  box.querySelector('#capv-go')?.addEventListener('click', () => capOpen());
  box.querySelector('#capv-wr')?.addEventListener('click', () => wrGo());
}
$('#cap-file').onchange = async e => {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  try {
    cap.photo = await capShrink(f);
    if (cap.photoUrl) URL.revokeObjectURL(cap.photoUrl);
    cap.photoUrl = URL.createObjectURL(cap.photo);
  } catch (err) { console.error(err); note('Non riesco a leggere questa foto'); }
  capPaint();
};
$('#wr').onclick = e => {
  if (e.target.closest('a, #wr-x')) return;
  const left = e.clientX < window.innerWidth * 0.3;
  wr.i = Math.max(0, wr.i + (left ? -1 : 1));
  if (wr.i >= wr.slides.length) return wrClose();
  wrShow();
};
$('#wr-x').onclick = e => { e.stopPropagation(); wrClose(); };
// dalla schermata finta: tenendo premuta la riga si apre la capsula (con Face ID se attivo)
{
  const row = $('#fk-cap');
  let t = null, armed = false;
  const reset = () => { clearTimeout(t); t = null; row.classList.remove('hold'); };
  row.addEventListener('pointerdown', () => { armed = false; row.classList.add('hold'); t = setTimeout(() => { armed = true; navigator.vibrate?.(20); }, 900); });
  row.addEventListener('pointerup', async () => {
    reset();
    if (!armed) return;
    armed = false;
    if (lockId()) {
      try { if (!(await faceCheck())) return; }
      catch (err) { console.error(err); fkLine(Date.now(), 'coordinator: autenticazione non riuscita'); return; }
    }
    capOpen();
  });
  ['pointercancel', 'pointerleave'].forEach(ev => row.addEventListener(ev, () => { reset(); armed = false; }));
  row.addEventListener('contextmenu', e => e.preventDefault());
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => capCheck().catch(console.error), 2000);
});


/* ---- Games. Giochi a premi segreti (dado, gratta e vinci, ruota): chi crea scrive titolo e tema
   e le vincite; le vincite restano sul server (tabella dice_games, migrazioni 029–030) e chi gioca
   vede solo la sua. Il risultato lo decide il server, una volta sola. Chi gioca ritira o lascia lì
   (in chat arriva comunque il messaggio) e può chiedere di vedere tutte le vincite: le vede solo
   se chi ha creato il gioco approva. Più sotto, "Sì · no · forse". */
const DICE = {
  title: 'Vuoi tentare di vincere?',
  consent: 'Tra le vincite c\'è anche una foto esplicita. Puoi sempre dire di no.',
  rolling: 'Vediamo…',
  take: 'Preso. Ora sai cosa aspettarti.',
  leave: 'Va bene così. Il premio ha tutto il tempo del mondo.',
};
const GK = {
  dice: { emoji: '🎲', name: 'Dado', cta: 'Tira il dado.', go: 'Tira il dado', fixed: 6, out: n => 'È uscito il ' + n },
  scratch: { emoji: '🎟️', name: 'Gratta e vinci', cta: 'Gratta una casella.', go: null, fixed: 6, out: () => 'Sotto la casella c\'era' },
  wheel: { emoji: '🎡', name: 'Ruota', cta: 'Gira la ruota.', go: 'Gira la ruota', min: 4, max: 12, out: n => 'La ruota si è fermata sul ' + n },
};
const gk = m => GK[m?.game?.k] || GK.dice;
const diceInvite = m => !!GK[m?.game?.k] && !m.game.of;
const diceT = m => (typeof m?.game?.t === 'string' && m.game.t.trim()) ? m.game.t.trim().slice(0, 120) : DICE.title;
// solo per i primissimi inviti del dado, che portavano le vincite nel messaggio
const diceP = m => {
  const p = m?.game?.p;
  return Array.isArray(p) && p.length === 6 ? p.map(x => String(Array.isArray(x) ? x[0] : x || '').slice(0, 90) || '—') : null;
};
function diceNum(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return Math.floor((h / 4294967296) * 6) + 1;
}
const diceAll = id => [...state.messages.values()].filter(x => x.game?.of === id && !isExpired(x));
const diceRes = id => {
  const rs = diceAll(id);
  return rs.find(x => x.game.act === 'take' || (x.game.n && !x.game.act)) || rs.find(x => x.game.act === 'left') || null;
};
const diceReveal = id => diceAll(id).filter(x => ['ask', 'okread', 'noread'].includes(x.game.act))
  .sort((a, b) => a.created_at.localeCompare(b.created_at)).pop()?.game.act || null;
const diceWon = (m, r) => r?.game.w || diceP(m)?.[r.game.n - 1] || '';
function diceCard(m) {
  const c = document.createElement('div');
  c.className = 'dice-card';
  c.setAttribute('role', 'button');
  c.innerHTML = '<b></b><span></span>';
  c.querySelector('b').textContent = gk(m).emoji + ' ' + diceT(m);
  c.onclick = () => {
    const cur = state.messages.get(m.id);
    if (!cur) return;
    if (!isMine(cur)) return diceOpen(cur);
    if (cur.game.g) diceMineView(cur);
  };
  return c;
}
function diceCardPaint(el, m) {
  const c = el.querySelector('.dice-card');
  if (!c) return;
  const r = diceRes(m.id), mine = isMine(m), rv = diceReveal(m.id);
  let txt;
  if (r) {
    const what = gk(m).out(r.game.n) + ': ' + diceWon(m, r);
    txt = what + (r.game.act === 'left' ? (mine ? ' · lasciato lì' : ' · lasciato lì, tocca se cambi idea') : ' · ritirato');
  } else txt = mine ? 'Inviato · aspetta che giochi' : gk(m).cta;
  if (rv === 'okread' && !mine) txt += ' · tocca per vedere tutte le vincite';
  c.querySelector('span').textContent = txt;
  c.classList.toggle('done', !!r && r.game.act !== 'left');
  c.classList.toggle('wait', mine && !m.game.g);
}
function diceAskActs(m) {
  const box = document.createElement('div');
  box.className = 'dice-askacts';
  box.innerHTML = '<button class="ok">Approva</button><button class="no">Rifiuta</button>';
  box.querySelector('.ok').onclick = e => { e.stopPropagation(); diceAnswer(m, true); };
  box.querySelector('.no').onclick = e => { e.stopPropagation(); diceAnswer(m, false); };
  return box;
}
function diceAskPaint(el, m) {
  const box = el.querySelector('.dice-askacts');
  if (box) box.hidden = diceReveal(m.game.of) !== 'ask';
}
async function diceMsg(fields) {
  await ensureAuth();
  const { data, error } = await sb.from('messages').insert({ brain_id: state.brain.id, ...fields }).select().single();
  if (error) throw error;
  state.messages.set(data.id, data);
  archive(data);
  renderMessages(true);
  return data;
}
async function diceAnswer(ask, ok) {
  const inv = state.messages.get(ask.game.of);
  if (!inv?.game?.g) return;
  try {
    const { error } = await sb.rpc('dice_answer', { p_game: inv.game.g, p_ok: ok });
    if (error) throw error;
    await diceMsg({
      body: ok ? '🎁 Ok: puoi vedere tutte le vincite in palio.' : '🎁 Le vincite restano un segreto.',
      game: { k: inv.game.k, of: inv.id, act: ok ? 'okread' : 'noread' }, reply_to: ask.id,
    });
  } catch (e) { console.error(e); note('Non riuscito: ' + errIt(e)); }
}
function diceOv() {
  let ov = $('#dice');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'dice-ov';
    ov.id = 'dice';
    document.body.append(ov);
  }
  return ov;
}
// il menu dei giochi
$('#b-dice').onclick = e => {
  e.stopPropagation();
  $('#menu').hidden = true;
  pickMenu('Games', [
    ['🎲 Dado', () => diceSend('dice')],
    ['🎟️ Gratta e vinci', () => diceSend('scratch')],
    ['🎡 Ruota', () => diceSend('wheel')],
    ['✅ Sì · no · forse', () => ynStart()],
    ['❓ Quiz di coppia', () => quizStart()],
    ['🫙 Barattolo', () => jarOpen()],
    ['🥃 Serata · giochi da bere', () => serataOpen()],
    ['🎬 Cinema', () => cineOpen()],
    ['ℹ️ Come si gioca', () => gamesInfo()],
    ['Annulla', null, 'dim'],
  ]);
};
// prima di mandarlo, chi crea il gioco scrive titolo e tema e le vincite
function diceSend(kind) {
  const K = GK[kind], ov = diceOv();
  let count = K.fixed || 6;
  ov.innerHTML = `
    <button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in dice-edit">
      <h2>${K.emoji} ${K.name}</h2>
      <p class="dice-sub">Titolo e tema</p>
      <textarea class="dice-theme" maxlength="120" rows="2" autocomplete="off"></textarea>
      <p class="dice-sub">Cosa c'è in palio? Con 📷 aggiungi una foto alla vincita: se chi gioca la vince e la ritira, gli arriva in chat come istantanea.</p>
      <div class="dice-rows"></div>
      <input type="file" accept="image/*" class="pph-in" hidden>
      ${K.fixed ? '' : '<div class="dice-count"><button class="minus" type="button">− spicchio</button><button class="plus" type="button">+ spicchio</button></div>'}
      <label class="dice-switch"><input type="checkbox" class="dice-showall"><span></span><em>Mostra tutte le vincite dopo il lancio<small>Se è spento, chi gioca vede solo la sua e per le altre deve chiedertelo</small></em></label>
      <div class="dice-acts"><button class="dice-take dice-send">Manda il gioco</button></div>
    </div>`;
  const rowsBox = ov.querySelector('.dice-rows'), theme = ov.querySelector('.dice-theme');
  const rows = () => [...rowsBox.querySelectorAll('.pn')];
  const ph = [], phIn = ov.querySelector('.pph-in');
  let phAt = -1;
  const phPaint = () => rowsBox.querySelectorAll('.pph').forEach((b, k) => {
    if (b._url) { URL.revokeObjectURL(b._url); b._url = null; }
    b.classList.toggle('has', !!ph[k]);
    if (ph[k]) { b._url = URL.createObjectURL(ph[k]); b.style.backgroundImage = `url("${b._url}")`; } else b.style.backgroundImage = '';
  });
  phIn.onchange = () => { const f = phIn.files?.[0]; phIn.value = ''; if (f && phAt >= 0) { ph[phAt] = f; phPaint(); } };
  const draw = () => {
    const old = rows().map(x => x.value);
    rowsBox.innerHTML = Array.from({ length: count }, (_, k) => `<div class="dice-row"><span class="dn">${k + 1}</span><input class="pn" maxlength="90" enterkeyhint="${k + 1 < count ? 'next' : 'done'}" autocomplete="off"><button type="button" class="pph" aria-label="Foto della vincita">📷</button></div>`).join('');
    ph.length = Math.min(ph.length, count);
    rows().forEach((x, k) => {
      x.value = old[k] || '';
      x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const nx = rows()[k + 1]; if (nx) nx.focus(); else x.blur(); } });
    });
    rowsBox.querySelectorAll('.pph').forEach((b, k) => b.onclick = () => {
      phAt = k;
      if (!ph[k]) return phIn.click();
      pickMenu('Foto della vincita ' + (k + 1), [
        ['Cambia foto', () => phIn.click()],
        ['Togli foto', () => { ph[k] = null; phPaint(); }, 'danger'],
        ['Annulla', null, 'dim'],
      ]);
    });
    phPaint();
    const mi = ov.querySelector('.minus'), pl = ov.querySelector('.plus');
    if (mi) mi.disabled = count <= K.min;
    if (pl) pl.disabled = count >= K.max;
  };
  draw();
  ov.querySelector('.minus')?.addEventListener('click', () => { if (count > K.min) { count--; draw(); } });
  ov.querySelector('.plus')?.addEventListener('click', () => { if (count < K.max) { count++; draw(); rows()[count - 1].focus(); } });
  ov.hidden = false;
  const close = () => { ov.hidden = true; ov.innerHTML = ''; };
  ov.querySelector('.dice-x').onclick = close;
  ov.querySelector('.dice-send').onclick = async e => {
    const p = rows().map(x => x.value.trim());
    const miss = p.findIndex(x => !x);
    if (miss >= 0) { note('Manca la vincita del ' + (miss + 1)); rows()[miss].focus(); return; }
    const t = theme.value.replace(/\s+/g, ' ').trim().slice(0, 120);
    e.target.disabled = true;
    try {
      await ensureAuth();
      const { data: g, error } = await sb.rpc('dice_create', { p_brain: state.brain.id, p_title: t || null, p_prizes: p, p_kind: kind, p_show: ov.querySelector('.dice-showall').checked });
      if (error) throw error;
      if (ph.some(Boolean)) {
        const paths = [];
        for (let k = 0; k < count; k++) {
          if (!ph[k]) { paths.push(''); continue; }
          e.target.textContent = 'Carico le foto… ' + (k + 1) + '/' + count;
          paths.push(await dicePutPhoto(ph[k]));
        }
        const r = await sb.rpc('dice_set_photos', { p_game: g, p_photos: paths, p_keys: paths.map(() => '') });
        if (r.error) throw r.error;
      }
      const tt = t || DICE.title;
      await diceMsg({ body: K.emoji + ' ' + tt + (/[.!?…]$/.test(tt) ? ' ' : '. ') + K.cta, game: t ? { k: kind, g, t } : { k: kind, g } });
      close();
    } catch (err) { console.error(err); e.target.disabled = false; e.target.textContent = 'Manda il gioco'; note('Invio non riuscito: ' + errIt(err)); }
  };
  setTimeout(() => theme.focus(), 50);
}

// foto delle vincite: rimpicciolite e caricate tra i file della coppia; a chi gioca non arriva il percorso.
// Quando ritira una vincita con foto, il server la manda in chat come istantanea (dice_claim)
async function diceShrink(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImg(src);
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.86));
    c.width = c.height = 0;
    if (!b) throw new Error('Foto non leggibile');
    return b;
  } finally { URL.revokeObjectURL(src); }
}
async function dicePutPhoto(file) {
  const path = `${state.brain.id}/${crypto.randomUUID()}-vincita.jpg`;
  const { error } = await sb.storage.from('files').upload(path, await diceShrink(file), { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
// chi ha creato il gioco rivede le sue foto (finché la vincita non è stata ritirata e aperta)
async function diceShowPhoto(path) {
  try {
    const url = await signedUrl(path);
    if (!url) throw new Error('foto non trovata');
    openViewer(url, null, false, { onClose: () => $('#viewer').classList.remove('top') });
    $('#viewer').classList.add('top');
  } catch (e) { console.error(e); note('Foto non disponibile: ' + errIt(e)); }
}

const DIE_HTML = `<div class="die" data-n="1"><div class="cube">${[1, 2, 3, 4, 5, 6].map(f => `<div class="face f${f}">${'<i></i>'.repeat(f)}</div>`).join('')}</div></div>`;
// spicchi alterni chiari e scuri; con un numero dispari l'ultimo ha un colore suo, così non tocca uno uguale
const wheelFill = (k, count) => count % 2 && k === count - 1 ? '#8a5a32' : k % 2 ? ['#3a2a1f', '#2a1d14'][(k >> 1) % 2] : ['#e0a458', '#f0c286'][(k >> 1) % 2];
function wheelHtml(count) {
  const r = 120, c = 130, step = 360 / count;
  let paths = '', nums = '';
  for (let k = 0; k < count; k++) {
    const a0 = (k * step - 90) * Math.PI / 180, a1 = ((k + 1) * step - 90) * Math.PI / 180, am = ((k + 0.5) * step - 90) * Math.PI / 180;
    const big = step > 180 ? 1 : 0;
    paths += `<path d="M${c},${c} L${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} A${r},${r} 0 ${big} 1 ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)} Z" fill="${wheelFill(k, count)}" stroke="#1a1412" stroke-width="2"/>`;
    nums += `<text x="${c + r * 0.68 * Math.cos(am)}" y="${c + r * 0.68 * Math.sin(am)}" text-anchor="middle" dominant-baseline="central" fill="${k % 2 || (count % 2 && k === count - 1) ? '#f3e6d6' : '#1a1412'}" font-size="22" font-weight="700">${k + 1}</text>`;
  }
  return `<div class="wheel"><div class="wheel-pin"></div><svg class="wheel-svg" viewBox="0 0 260 260">${paths}${nums}<circle cx="${c}" cy="${c}" r="16" fill="#1a1412" stroke="#e0a458" stroke-width="3"/></svg></div>`;
}
const wheelAngle = (n, count, turns = 0) => turns * 360 - ((n - 0.5) * 360 / count);
function scratchHtml() {
  return '<div class="scr">' + [1, 2, 3, 4, 5, 6].map(k => `<div class="scr-cell" data-k="${k}"><b></b><canvas></canvas><span class="scr-n">${k}</span></div>`).join('') + '</div>';
}
function diceListHtml(list, n) {
  return '<ol class="dice-list">' + list.map((x, k) => `<li class="${k + 1 === n ? 'won' : ''}"><span>${k + 1}</span><b></b></li>`).join('') + '</ol>';
}
function diceFillList(root, list) { root.querySelectorAll('.dice-list b').forEach((b, k) => { b.textContent = list[k]; }); }
// chi ha creato il gioco: le sue vincite e cosa è uscito
async function diceMineView(m) {
  let v;
  try { const r = await sb.rpc('dice_view', { p_game: m.game.g }); if (r.error) throw r.error; v = r.data; }
  catch (e) { return note('Gioco non disponibile: ' + errIt(e)); }
  const ov = diceOv();
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button><div class="dice-in"><h2></h2><p class="dice-sub"></p>${diceListHtml(v.prizes || [], v.n)}</div>`;
  ov.querySelector('h2').textContent = gk(m).emoji + ' ' + diceT(m);
  ov.querySelector('.dice-sub').textContent = v.n ? gk(m).out(v.n) + ': ' + v.prizes[v.n - 1] : 'Non ha ancora giocato';
  diceFillList(ov, v.prizes || []);
  ov.querySelectorAll('.dice-list li').forEach((li, k) => {
    if (!v.photos?.[k]) return;
    const b = document.createElement('button');
    b.className = 'dice-lph'; b.textContent = '📷'; b.setAttribute('aria-label', 'Foto della vincita ' + (k + 1));
    b.onclick = () => diceShowPhoto(v.photos[k]);
    li.append(b);
  });
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = () => { ov.hidden = true; ov.innerHTML = ''; };
}
// chi riceve: gioca, vede solo la sua vincita, decide; può chiedere di vedere le altre
async function diceOpen(m) {
  input.blur();
  const kind = GK[m.game.k] ? m.game.k : 'dice', K = GK[kind], legacy = !m.game.g;
  let v = { n: null, prize: null, reveal: null, prizes: null, count: 6 };
  if (legacy) {
    const n = diceNum(m.id), p = diceP(m) || [];
    v = { n: null, prize: p[n - 1] || '—', legacyN: n, count: 6 };
  } else {
    try { const r = await sb.rpc('dice_view', { p_game: m.game.g }); if (r.error) throw r.error; v = r.data; }
    catch (e) { return note('Gioco non disponibile: ' + errIt(e)); }
  }
  const count = v.count || K.fixed || 6;
  const ov = diceOv();
  ov.innerHTML = `
    <button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in">
      <h2></h2><p class="dice-sub"></p>
      <div class="dice-stage">${kind === 'wheel' ? wheelHtml(count) : kind === 'scratch' ? scratchHtml() : DIE_HTML}</div>
      ${K.go ? `<button class="dice-go">${K.go}</button>` : ''}
      <p class="dice-fine"></p>
      <div class="dice-prize" hidden><em></em><b></b></div>
      <div class="dice-acts" hidden><button class="dice-take">Ritiro il premio</button><button class="dice-leave">Lo lascio lì</button></div>
      <p class="dice-msg" hidden></p>
      <div class="dice-reveal" hidden></div>
    </div>`;
  ov.querySelector('h2').textContent = K.emoji + ' ' + diceT(m);
  ov.querySelector('.dice-sub').textContent = K.cta;
  ov.querySelector('.dice-fine').textContent = DICE.consent;
  ov.hidden = false;
  const close = () => { ov.hidden = true; ov.innerHTML = ''; };
  ov.querySelector('.dice-x').onclick = close;
  const go = ov.querySelector('.dice-go');
  const paint = () => {
    const r = diceRes(m.id), rv = diceReveal(m.id);
    if (go) go.hidden = true;
    ov.querySelector('.dice-fine').hidden = true;
    if (kind === 'dice') { const d = ov.querySelector('.die'); d.dataset.n = v.n; d.classList.remove('rolling'); }
    if (kind === 'wheel' && !ov.querySelector('.wheel-svg').style.transform) ov.querySelector('.wheel-svg').style.transform = `rotate(${wheelAngle(v.n, count)}deg)`;
    if (kind === 'scratch' && !ov.querySelector('.scr-cell.open')) ov.querySelector('.dice-stage').hidden = true;
    ov.querySelector('.dice-sub').textContent = r?.game.act === 'left' ? 'L\'avevi lasciata lì.' : r ? 'L\'hai ritirata.' : '';
    ov.querySelector('.dice-prize em').textContent = K.out(v.n);
    ov.querySelector('.dice-prize b').textContent = v.prize;
    ov.querySelector('.dice-prize').hidden = false;
    if (v.has_photo && !r) ov.querySelector('.dice-prize em').textContent += ' · c\'è una foto: se ritiri ti arriva come istantanea';
    ov.querySelector('.dice-acts').hidden = !!r && r.game.act !== 'left';
    ov.querySelector('.dice-leave').hidden = !!r;
    const box = ov.querySelector('.dice-reveal');
    if (legacy) { box.hidden = true; return; }
    box.hidden = false;
    if (v.prizes) { box.innerHTML = diceListHtml(v.prizes, v.n); diceFillList(box, v.prizes); }
    else if (rv === 'ask') box.innerHTML = '<p class="dice-note">Hai chiesto di vedere tutte le vincite: aspetta la risposta.</p>';
    else {
      box.innerHTML = (rv === 'noread' ? '<p class="dice-note">L\'altra metà ha preferito tenerle segrete.</p>' : '') + '<button class="dice-askbtn">Chiedi di vedere tutte le vincite</button>';
      box.querySelector('.dice-askbtn').onclick = async e => {
        e.target.disabled = true;
        try {
          const { error } = await sb.rpc('dice_ask', { p_game: m.game.g });
          if (error) throw error;
          await diceMsg({ body: '🎁 Vorrei vedere tutte le vincite in palio.', game: { k: kind, of: m.id, act: 'ask' }, reply_to: m.id });
          paint();
        } catch (err) { console.error(err); e.target.disabled = false; note('Non riuscito: ' + errIt(err)); }
      };
    }
  };
  // il risultato lo decide il server (una volta sola); i primissimi inviti del dado lo ricavano dall'id
  const roll = async () => {
    if (legacy) { v.n = v.legacyN; return; }
    const r = await sb.rpc('dice_roll', { p_game: m.game.g });
    if (r.error) throw r.error;
    Object.assign(v, r.data);
  };
  if (v.n) paint();
  else if (kind === 'scratch') scratchSetup(ov, roll, () => setTimeout(() => { navigator.vibrate?.(15); paint(); }, 350), () => v.prize);
  else go.onclick = async () => {
    go.disabled = true;
    ov.querySelector('.dice-sub').textContent = DICE.rolling;
    navigator.vibrate?.([20, 60, 20, 60, 30]);
    if (kind === 'dice') ov.querySelector('.die').classList.add('rolling');
    const t0 = Date.now();
    try { await roll(); } catch (e) {
      ov.querySelector('.die')?.classList.remove('rolling'); go.disabled = false;
      ov.querySelector('.dice-sub').textContent = K.cta;
      return note('Non è partito: ' + errIt(e));
    }
    if (kind === 'dice') {
      await new Promise(r => setTimeout(r, Math.max(0, 1100 - (Date.now() - t0))));
      const d = ov.querySelector('.die'); d.classList.remove('rolling'); d.dataset.n = v.n;
      setTimeout(() => { navigator.vibrate?.(15); paint(); }, 450);
    } else {
      const w = ov.querySelector('.wheel-svg');
      w.style.transition = 'transform 4s cubic-bezier(.12,.6,.12,1)';
      w.style.transform = `rotate(${wheelAngle(v.n, count, 6)}deg)`;
      setTimeout(() => { navigator.vibrate?.(15); paint(); }, 4200);
    }
  };
  const answer = async (act, btn) => {
    btn.disabled = true;
    try {
      await diceMsg({
        body: K.emoji + ' ' + K.out(v.n) + ': ' + v.prize + '. ' + (act === 'take' ? 'Lo ritiro.' : 'Lo lascio lì.'),
        game: { k: kind, of: m.id, n: v.n, act, w: String(v.prize).slice(0, 90) }, reply_to: m.id,
      });
      ov.querySelector('.dice-acts').hidden = true;
      const p = ov.querySelector('.dice-msg');
      p.textContent = act === 'take' ? DICE.take : DICE.leave;
      p.hidden = false;
      if (act === 'take' && v.has_photo) {
        ov.querySelector('.dice-prize em').textContent = K.out(v.n);
        try {
          const c = await sb.rpc('dice_claim', { p_game: m.game.g });
          if (c.error) throw c.error;
          p.textContent = DICE.take + ' La foto ti arriva in chat come istantanea.';
        } catch (err) { console.error(err); note('Foto non arrivata: ' + errIt(err)); }
      }
      if (!ov.querySelector('.dice-askbtn')) setTimeout(close, act === 'take' && v.has_photo ? 3200 : 2200);
    } catch (err) { console.error(err); btn.disabled = false; note('Invio non riuscito: ' + errIt(err)); }
  };
  ov.querySelector('.dice-take').onclick = e => answer('take', e.target);
  ov.querySelector('.dice-leave').onclick = e => answer('left', e.target);
}
// gratta e vinci: si sceglie una casella e la si gratta col dito; le altre restano coperte per sempre
function scratchSetup(ov, roll, done, prize) {
  let chosen = null, rolled = false, finished = false;
  ov.querySelectorAll('.scr-cell').forEach(cell => {
    const cv = cell.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const fit = () => {
      const r = cell.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createLinearGradient(0, 0, r.width, r.height);
      g.addColorStop(0, '#cfc6b8'); g.addColorStop(0.5, '#efe7da'); g.addColorStop(1, '#bdb3a4');
      ctx.fillStyle = g; ctx.fillRect(0, 0, r.width, r.height);
      ctx.fillStyle = 'rgba(26,20,18,.35)';
      ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('GRATTA', r.width / 2, r.height / 2 + 4);
    };
    requestAnimationFrame(fit);
    let down = false, last = null;
    // tratti continui fra un punto e l'altro, come una moneta che gratta
    const scratch = e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(last ? last[0] : x, last ? last[1] : y); ctx.lineTo(x + 0.01, y); ctx.stroke();
      last = [x, y];
    };
    const check = () => {
      if (finished || !rolled) return;
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let clear = 0;
      for (let k = 3; k < d.length; k += 16) if (d[k] < 40) clear++;
      if (clear / (d.length / 16) > 0.45) {
        finished = true;
        cv.style.transition = 'opacity .35s'; cv.style.opacity = 0;
        cell.classList.add('open');
        done();
      }
    };
    cv.addEventListener('pointerdown', async e => {
      if (finished || (chosen && chosen !== cell)) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      down = true;
      if (!chosen) {
        chosen = cell;
        ov.querySelectorAll('.scr-cell').forEach(c => c.classList.toggle('off', c !== cell));
        ov.querySelector('.dice-sub').textContent = 'Continua a grattare…';
        try { await roll(); rolled = true; cell.querySelector('b').textContent = prize(); }
        catch (err) { chosen = null; ov.querySelectorAll('.scr-cell').forEach(c => c.classList.remove('off')); return note('Non è partito: ' + errIt(err)); }
      }
      scratch(e);
    });
    cv.addEventListener('pointermove', e => { if (down && chosen === cell) { e.preventDefault(); scratch(e); if (rolled && Math.random() < 0.08) check(); } });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { down = false; last = null; check(); }));
    cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  });
}

/* ---- Sì · no · forse. Chi lo avvia riceve dieci idee pescate a caso (senza ripetere quelle già uscite);
   rispondete in segreto (tabella yn_rounds) e alla fine si vedono solo le idee dove avete detto sì
   tutti e due. Le idee sono qui sotto, si possono cambiare o aggiungere. */
const YN = [
"Una doccia insieme, a luci spente",
"Un bagno caldo con le candele",
"Bendarti gli occhi e guidarti solo con la voce",
"Un massaggio con l'olio caldo, dalla schiena in giù",
"Spogliarci a vicenda, lentissimamente",
"Una serata in cui decidi tutto tu",
"Una serata in cui decido tutto io",
"Fare colazione a letto, nudi",
"Dormire abbracciati senza niente addosso",
"Un bacio lunghissimo, senza mani",
"Un weekend senza vestiti in casa",
"Lasciarti un biglietto piccante in tasca",
"Leggerti all'orecchio un racconto erotico",
"Scriverci una fantasia a testa e scambiarcela",
"Un selfie insieme subito dopo",
"Ballare un lento in salotto, sempre più vicini",
"Uno spogliarello solo per te",
"Uno spogliarello solo per me",
"Legarti i polsi con una cravatta",
"Farti aspettare, vestita, per un'ora intera",
"Mangiare qualcosa dal tuo corpo",
"Panna montata, e non sul dolce",
"Ghiaccio sulla pelle, lentamente",
"Una piuma, e tu fermo",
"Fare l'amore davanti a uno specchio",
"Guardarci negli occhi tutto il tempo",
"Farlo senza fare rumore",
"Farlo facendo tutto il rumore che vogliamo",
"Una notte in un hotel solo per noi",
"Una camera d'albergo con la vasca",
"Un picnic in un posto isolato",
"Fare l'amore all'aperto, dove nessuno può vederci",
"In macchina, in un posto appartato",
"Sul divano, con un film che nessuno guarda",
"Sul tavolo della cucina",
"Contro la porta, appena entrati",
"Al buio completo",
"Con la luce accesa, tutta",
"Mandarci foto audaci durante la giornata",
"Un vocale sussurrato a metà mattina",
"Un messaggio che arriva mentre sei al lavoro e ti fa arrossire",
"Indossare qualcosa di nuovo solo per stasera",
"Scegliere io cosa indossi sotto",
"Scegliere tu cosa indosso sotto",
"Uscire senza niente sotto",
"Una cena in cui ci tocchiamo sotto il tavolo",
"Un gioco di ruolo: due sconosciuti al bar",
"Un gioco di ruolo: il capo e la nuova assistente",
"Un gioco di ruolo: il massaggiatore e la cliente",
"Fingere di non conoscerci per tutta una serata",
"Farti un massaggio ai piedi",
"Baciarti ogni centimetro della schiena",
"Un bacio dietro l'orecchio, a tradimento",
"Morderti piano il collo",
"Lasciarti un segno dove nessuno lo vede",
"Un pomeriggio intero a letto, senza telefono",
"Svegliarti in un modo che non ti aspetti",
"Fare l'amore appena svegli",
"Fare l'amore prima di uscire, di fretta",
"Una sveltina in un posto dove non dovremmo",
"Un bagno di mezzanotte al lago o al mare",
"Una notte in tenda sotto le stelle",
"Dirti all'orecchio cosa ti farò, e poi farlo",
"Raccontarci la prima volta che ci siamo desiderati",
"Raccontarci un sogno erotico vero",
"Guardare insieme qualcosa di spinto",
"Leggere insieme un libro erotico, un capitolo a sera",
"Fotografarci a vicenda, solo per noi",
"Un video solo per noi, poi cancellato",
"Mettere la musica e non fermarci finché non finisce la playlist",
"Un gioco con il dado di SyncAgent, stasera",
"Un obbligo a testa, scelto dall'altro",
"Una parola d'ordine che significa \"adesso\"",
"Un segnale segreto da usare in pubblico",
"Toccarci senza baciarci per dieci minuti",
"Baciarci senza toccarci per dieci minuti",
"Le mani dietro la schiena: usi solo la bocca",
"Lasciarti guidare la mia mano",
"Farti vedere come mi piace",
"Dirti esattamente come mi piace, con le parole",
"Una sera in cui non si dice mai di no (con una parola di sicurezza)",
"Usare una parola di sicurezza per giocare più forte",
"Provare qualcosa di nuovo che non abbiamo mai fatto",
"Un giocattolo nuovo, scelto insieme",
"Scegliere insieme della lingerie",
"Farti un regalo che si apre solo in camera",
"Un bagno di schiuma con lo spumante",
"Un brindisi, poi il resto",
"Imboccarti con le fragole",
"Il cioccolato fuso e un pennello",
"Farti un massaggio tantrico, senza fretta",
"Respirare insieme prima di toccarci",
"Un'ora di coccole senza arrivare a niente",
"Lasciarti in sospeso fino a domani",
"Una promessa per stasera, scritta stamattina",
"Un'agenda segreta: un appuntamento solo nostro alla settimana",
"Fare l'amore sotto la pioggia",
"Un ballo sensuale con una canzone scelta da te",
"Una canzone che diventa \"la nostra\" per quello",
"Un tatuaggio temporaneo dove lo sappiamo solo noi",
"Scriverti qualcosa sulla pelle con il rossetto",
"Un rossetto che lascia il segno, apposta",
"Fingere di essere in luna di miele per un giorno",
"Un viaggio di una notte, deciso all'ultimo",
"Una stanza con il camino",
"Davanti al camino, su una coperta",
"Spogliarci giocando a carte",
"Un gioco della bottiglia in due",
"Un quiz: per ogni risposta sbagliata, un vestito in meno",
"Toglierti un vestito per ogni complimento che ti faccio",
"Farti un complimento audace al giorno per una settimana",
"Dirti cosa mi è piaciuto di più l'ultima volta",
"Rifare esattamente l'ultima volta",
"Ricreare il nostro primo bacio",
"Rivederci \"per la prima volta\" in un locale",
"Un appuntamento al buio, ma con noi",
"Farti trovare già pronta quando arrivi",
"Farti trovare già pronto quando arrivo",
"Una camicia mia, e niente altro",
"Le calze, e niente altro",
"I tacchi, e niente altro",
"Una cravatta, e niente altro",
"Spegnere tutto e accendere solo una candela",
"Una lampada rossa per una sera",
"Un profumo nuovo che usiamo solo in quei momenti",
"Un massaggio a quattro mani… con le mie due e la tua voce che guida",
"Dirti di stare fermo, e vedere quanto resisti",
"Dirti di stare ferma, e vedere quanto resisti",
"Lasciare a te il controllo per una notte intera",
"Prendere io il controllo per una notte intera",
"Un gioco di sguardi a cena, senza parlare",
"Un messaggio con una sola parola, e capire tutto",
"Farlo in silenzio mentre c'è gente nell'altra stanza",
"Un bacio rubato in ascensore",
"Un bacio rubato in un camerino",
"Provare vestiti insieme nello stesso camerino",
"Una passeggiata notturna mano nella mano, poi di corsa a casa",
"Una lettera d'amore molto poco romantica",
"Una lettera d'amore molto romantica",
"Dirti tre cose che ti farei adesso, in un vocale",
"Ascoltare insieme i nostri respiri",
"Un massaggio alla testa, lento",
"Lavarti i capelli",
"Asciugarti dopo la doccia, ogni centimetro",
"Metterti la crema, ogni centimetro",
"Una sauna in due",
"Una spa per coppie",
"Un idromassaggio, e chiudere la porta",
"Fare il bagno al mare di notte",
"Prendere il sole in un posto dove nessuno ci vede",
"Una mattina intera a letto con la colazione",
"Un'ora in cui tu puoi chiedermi qualsiasi cosa",
"Un'ora in cui io posso chiederti qualsiasi cosa",
"Raccontarci la fantasia che non abbiamo mai detto",
"Realizzare una piccola fantasia dell'altro",
"Scegliere a caso una fantasia da un barattolo",
"Un barattolo di bigliettini piccanti da pescare ogni venerdì",
"Farti un servizio fotografico elegante e audace",
"Una foto artistica in bianco e nero, solo per noi",
"Fotografarti mentre dormi, coperta solo da un lenzuolo",
"Un ritratto dei tuoi dettagli preferiti",
"Dirti la parte di te che preferisco",
"Dirti la parte di me che vorrei che toccassi di più",
"Insegnarci a vicenda un bacio nuovo",
"Un bacio sulla pancia che scende piano",
"Un bacio dalle caviglie in su",
"Fare l'amore lentissimamente, per sfida",
"Arrivare insieme, per sfida",
"Non arrivare finché l'altro non lo dice",
"Un timer: dieci minuti a testa per fare quello che vuoi",
"Una notte a turni: un'ora tu, un'ora io",
"Svegliarci alle tre di notte apposta",
"Una notte senza dormire",
"Un pomeriggio di pioggia, il piumone e noi",
"Un viaggio in treno, una coperta sulle gambe",
"Un cinema mezzo vuoto, l'ultima fila",
"Un concerto, stretti in mezzo alla folla",
"Un ballo appiccicato in discoteca",
"Un vestito corto e uno sguardo per tutta la sera",
"Dirti in pubblico una frase che capiamo solo noi",
"Un gioco di mani sotto la coperta sul divano, con un film acceso",
"Un massaggio che diventa altro",
"Fare finta di litigare, per fare pace",
"Fare pace in un modo memorabile",
"Una sera dedicata solo al tuo piacere",
"Una sera dedicata solo al mio piacere",
"Una lista di \"mai provato\" da spuntare insieme",
"Un posto nuovo della casa, ogni settimana",
"Sul pavimento, perché il letto è troppo lontano",
"Sulla lavatrice, durante la centrifuga",
"Al buio con solo le mani",
"Con una mascherina sugli occhi a testa",
"Le cuffie, una playlist, e niente parole",
"Ripetere la cosa che ti è piaciuta di più finché non mi fermi",
"Farti un elenco di cosa voglio stasera",
"Un appuntamento a sorpresa con un dress code segreto",
"Un codice colore: verde vai, giallo piano, rosso stop",
"Un gioco con il ghiaccio e il caldo del respiro",
"Un olio che scalda",
"Una candela da massaggio",
"Un pennello morbido e tanta pazienza",
"Una corda morbida e un nodo semplice",
"Una sciarpa di seta sugli occhi",
"Le manette di peluche, per ridere e poi no",
"Dirti \"no\" per finta, e farti insistere con dolcezza",
"Un gioco di potere con una parola di sicurezza chiara",
"Una sera da principessa: tutto quello che chiedo",
"Una sera da re: tutto quello che chiedi",
"Una giornata di messaggi sempre più espliciti, poi la sera",
"Mandarti un indizio ogni ora di cosa ti aspetta",
"Una caccia al tesoro in casa, con me alla fine",
"Un bigliettino nel portafoglio che scopri al lavoro",
"Un rossetto sullo specchio del bagno",
"Un vocale che ascolti solo con le cuffie",
"Una foto che si vede una volta sola",
"Una foto da indovinare, ingrandita",
"Un premio se indovini cosa indosso",
"Una scommessa: chi perde fa un massaggio",
"Una scommessa: chi perde esegue un desiderio",
"Un'intera serata a parlare solo di noi due",
"Raccontarci cosa ci ha fatti innamorare",
"Dirci cosa ci fa ancora impazzire dell'altro",
"Rifare una notte che ricordiamo tutti e due",
"Tornare nel posto del primo appuntamento",
"Un bacio dove ci siamo baciati la prima volta",
"Scrivere insieme la nostra notte perfetta, e farla",
"Un anniversario inventato, solo per festeggiare",
"Una festa per due, con dress code elegante",
"Un vestito elegante e niente sotto",
"Un abito da sera da togliere con calma",
"Togliermi gli occhiali e baciarmi",
"Toglierti l'orologio: stasera il tempo non esiste",
"Spegnere i telefoni per tutta la notte",
"Una notte di SyncAgent su OFF, solo noi",
"Una mattina lenta: caffè, baci, nient'altro da fare",
"Un pisolino abbracciati che diventa altro",
"Un massaggio alle mani, guardandoci negli occhi",
"Una carezza lunga quanto una canzone",
"Contare i nei, con le labbra",
"Trovare un posto nuovo che ti fa venire i brividi",
"Scoprire un punto che non sapevamo",
"Ricominciare da capo, come se fosse la prima volta"
];
const ynInvite = m => m?.game?.k === 'yesno' && !m.game.of;
const ynDone = id => [...state.messages.values()].filter(x => x.game?.k === 'yesno' && x.game.of === id && x.game.act === 'done' && !isExpired(x));
function ynCard(m) {
  const c = document.createElement('div');
  c.className = 'dice-card';
  c.setAttribute('role', 'button');
  c.innerHTML = '<b>✅ Sì · no · forse</b><span></span>';
  c.onclick = () => { const cur = state.messages.get(m.id); if (cur) ynOpen(cur); };
  return c;
}
function ynCardPaint(el, m) {
  const c = el.querySelector('.dice-card');
  if (!c) return;
  const d = ynDone(m.id), me = d.some(isMine), other = d.some(x => !isMine(x));
  c.querySelector('span').textContent = me && other ? 'Avete risposto tutti e due · tocca per vedere i sì in comune'
    : me ? 'Hai risposto · aspetta l\'altra metà' : other ? 'L\'altra metà ha risposto · tocca a te' : 'Dieci idee: rispondi in segreto';
}
function ynStart() {
  pickMenu('Sì · no · forse: dieci idee pescate a caso. Rispondete in segreto: vedrete solo quelle dove avete detto sì tutti e due.', [
    ['Comincia', async () => {
      try {
        await ensureAuth();
        const { data: used, error: e1 } = await sb.rpc('yn_used', { p_brain: state.brain.id });
        if (e1) throw e1;
        const seen = new Set(used || []);
        let pool = YN.map((_, k) => k).filter(k => !seen.has(k));
        if (pool.length < 10) pool = YN.map((_, k) => k);
        for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
        const items = pool.slice(0, 10);
        const { data: r, error } = await sb.rpc('yn_create', { p_brain: state.brain.id, p_items: items });
        if (error) throw error;
        const msg = await diceMsg({ body: '✅ Sì · no · forse: dieci idee, rispondi in segreto.', game: { k: 'yesno', r } });
        ynOpen(msg);
      } catch (err) { console.error(err); note('Non riuscito: ' + errIt(err)); }
    }],
    ['Annulla', null, 'dim'],
  ]);
}
async function ynOpen(m) {
  input.blur();
  let v;
  try { const r = await sb.rpc('yn_view', { p_round: m.game.r }); if (r.error) throw r.error; v = r.data; }
  catch (e) { return note('Giro non disponibile: ' + errIt(e)); }
  const ov = diceOv();
  const close = () => { ov.hidden = true; ov.innerHTML = ''; };
  const items = v.items || [];
  const shell = inner => {
    ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button><div class="dice-in yn">${inner}</div>`;
    ov.querySelector('.dice-x').onclick = close;
    ov.hidden = false;
  };
  if (v.mine) {
    if (v.match) {
      shell(`<h2>✅ Sì in comune</h2><p class="dice-sub"></p><ol class="dice-list yn-match"></ol>`);
      ov.querySelector('.dice-sub').textContent = v.match.length ? 'Avete detto sì tutti e due a:' : 'Nessun sì in comune, stavolta. Al prossimo giro.';
      ov.querySelector('.yn-match').innerHTML = v.match.map(() => '<li class="won"><span>✓</span><b></b></li>').join('');
      ov.querySelectorAll('.yn-match b').forEach((b, k) => { b.textContent = YN[v.match[k]] || '—'; });
    } else shell('<h2>✅ Sì · no · forse</h2><p class="dice-sub">Hai già risposto. Quando risponde anche l\'altra metà, qui trovi i sì in comune.</p>');
    return;
  }
  const ans = [];
  let k = 0;
  const step = () => {
    if (k >= items.length) return finish();
    shell(`<p class="dice-sub yn-prog">${k + 1} di ${items.length}</p><div class="yn-card"><b></b></div>
      <div class="yn-btns"><button data-a="s" class="s">Sì</button><button data-a="f" class="f">Forse</button><button data-a="n" class="n">No</button></div>
      <p class="dice-note">Nessuno vedrà i tuoi no e i tuoi forse.</p>`);
    ov.querySelector('.yn-card b').textContent = YN[items[k]] || '—';
    ov.querySelectorAll('.yn-btns button').forEach(b => b.onclick = () => { ans.push(b.dataset.a); k++; navigator.vibrate?.(8); step(); });
  };
  const finish = async () => {
    shell('<h2>✅ Fatto</h2><p class="dice-sub">Mando le risposte…</p>');
    try {
      const { error } = await sb.rpc('yn_answer', { p_round: m.game.r, p_ans: ans });
      if (error) throw error;
      const after = (await sb.rpc('yn_view', { p_round: m.game.r })).data || {};
      await diceMsg({ body: after.match ? '✅ Abbiamo risposto tutti e due: tocca il giro per vedere i sì in comune.' : '✅ Ho risposto. Tocca a te.', game: { k: 'yesno', of: m.id, act: 'done' }, reply_to: m.id });
      close();
      ynOpen(m);
    } catch (err) { console.error(err); note('Non riuscito: ' + errIt(err)); close(); }
  };
  step();
}

/* ---- Serata: giochi da bere dal vivo, su un telefono solo. Mazzi standard qui sotto;
   quelli personalizzati stanno nella tabella drink_decks (migrazione 032), condivisi tra le due metà. */
const SERATA = {
  nhm: {
    emoji: '🙊', name: 'Non ho mai', pre: 'Non ho mai…',
    rule: 'Chi l\'ha fatto beve un sorso. Se l\'avete fatto tutti e due, pegno per tutti e due.',
    items: [
      'mandato un messaggio piccante alla persona sbagliata',
      'fatto l\'amore in macchina',
      'pensato a te durante una riunione',
      'finto di dormire per evitare una conversazione',
      'fatto una foto senza vestiti e poi cancellata',
      'fatto l\'amore fuori casa, all\'aperto',
      'baciato qualcuno il primo giorno che l\'ho conosciuto',
      'avuto un sogno erotico su qualcuno che conosco',
      'sbirciato il telefono di qualcun altro',
      'fatto l\'amore in un posto dove potevano scoprirci',
      'mentito sulla mia età',
      'comprato biancheria pensando a chi l\'avrebbe vista',
      'guardato un film per adulti in compagnia',
      'fatto il bagno nudo in mare o in piscina',
      'scritto una cosa piccante e poi non l\'ho mandata',
      'pensato a te sotto la doccia',
      'ballato in modo provocante per qualcuno',
      'fatto l\'amore al mattino prima della sveglia',
      'usato del cibo durante un momento intimo',
      'lasciato un segno sul collo di qualcuno',
      'fatto finta che fosse il primo appuntamento',
      'avuto una cotta per un collega',
      'fatto qualcosa di piccante in un camerino',
      'detto "ti amo" per primo',
      'tenuto gli occhi aperti durante un bacio',
      'cercato su internet una posizione nuova',
      'mandato un vocale con la voce bassa apposta',
      'fatto l\'amore in una casa che non era la mia',
      'scelto un vestito per far ingelosire qualcuno',
      'fatto un massaggio che è finito in un altro modo',
      'riletto i nostri messaggi vecchi',
      'baciato qualcuno sotto la pioggia',
      'dormito senza niente addosso',
      'avuto paura di essere sentito dai vicini',
      'fatto l\'amore in cucina',
      'immaginato una scena piccante con te in un posto pubblico',
      'girato senza biancheria sotto i vestiti',
      'fatto una cosa a letto solo perché me l\'hai chiesto',
      'fatto una sorpresa piccante a qualcuno',
      'ricevuto una foto che ho guardato più di una volta',
      'chiuso la porta a chiave per stare tranquilli',
      'baciato qualcuno davanti ad amici per farli imbarazzare',
      'detto una bugia per uscire prima da una cena',
      'usato una benda sugli occhi',
      'fatto l\'amore due volte nella stessa giornata',
      'fatto l\'amore in hotel e lasciato la camera in disordine',
      'messo una canzone apposta per l\'atmosfera',
      'giocato a spogliarello',
      'pensato a te mentre ero con altre persone',
      'fatto il primo passo',
      'arrossito leggendo un messaggio tuo',
      'fatto l\'amore con la luce accesa',
      'provato qualcosa di nuovo e poi voluto rifarlo subito',
      'fatto la doccia in due',
      'parlato di sesso con i miei amici',
      'detto una cosa sconcia ad alta voce senza volerlo',
      'messo un completo che non avevi ancora visto',
      'fatto l\'amore in silenzio assoluto',
      'svegliato qualcuno con i baci',
      'pensato di proporti una cosa e poi non ho avuto coraggio',
    ],
  },
  pp: {
    emoji: '👉', name: 'Più probabile che…', pre: 'Chi dei due è più probabile che…',
    rule: 'Indicate in segreto chi dei due. Se indicate la stessa persona, paga un pegno. Se non siete d\'accordo, bevete tutti e due.',
    items: [
      'mandi una foto piccante nel momento meno adatto',
      'faccia il primo passo stasera',
      'si addormenti subito dopo',
      'proponga di farlo in un posto strano',
      'arrossisca per una battuta spinta',
      'si spogli per primo',
      'dica una cosa sconcia a cena',
      'si dimentichi un anniversario',
      'compri un giocattolo per adulti',
      'faccia rumore e svegli i vicini',
      'scriva un messaggio piccante in orario di lavoro',
      'proponga un gioco di ruolo',
      'perda a spogliarello',
      'vada in giro senza biancheria',
      'tenga il broncio per una sciocchezza',
      'baci l\'altra metà in pubblico senza preavviso',
      'si ubriachi per primo stasera',
      'chieda il bis',
      'conosca a memoria i punti deboli dell\'altra metà',
      'organizzi un weekend solo per stare a letto',
      'si ingelosisca per uno sguardo',
      'sia più bravo a baciare',
      'faccia finta di avere mal di testa',
      'si faccia beccare a guardare l\'altra metà che si spoglia',
      'mandi un vocale che non dovrebbe ascoltare nessuno',
      'riesca a resistere di più senza toccare',
      'proponga la doccia insieme',
      'faccia un complimento sfacciato',
      'si tolga le scarpe e i vestiti appena entra in casa',
      'si innamori di nuovo stasera',
      'perda la testa per una canzone lenta',
      'tenga una foto piccante nel telefono',
      'si offenda se perde a questo gioco',
      'cominci a ridere nel momento sbagliato',
      'proponga di saltare la cena',
      'scelga il film e poi non lo guardi',
      'lasci i segni',
      'chieda scusa per primo dopo una lite',
      'dica "ancora cinque minuti" a letto',
      'voglia riprovare una cosa fatta una volta sola',
      'si metta a ballare sul divano',
      'mandi un messaggio ubriaco',
      'organizzi una sorpresa piccante',
      'confessi un sogno erotico',
      'si vergogni di più a guardarsi allo specchio insieme',
      'abbia pensato all\'altra metà oggi in un momento poco adatto',
      'proponga di spegnere i telefoni',
      'regga di più il vino',
      'comandi stasera',
      'finisca questo gioco in camera da letto',
    ],
  },
  bf: {
    emoji: '🔥', name: 'Bevi o fai', pre: '',
    rule: 'A turno. Esce un pegno per chi tocca: o lo fai, o bevi due sorsi.',
    items: [
      'Togli un capo di vestiario, a tua scelta, davanti alla camera.',
      'Lascia che sia l\'altra metà a scegliere quale capo togli.',
      'Manda in chat un\'istantanea di un dettaglio di te, scelto dall\'altra metà.',
      'Manda un vocale di dieci secondi in cui dici cosa le faresti se fosse lì.',
      'Sussurra al microfono la cosa più sconcia che ti viene in mente.',
      'Descrivi in tre frasi il vostro momento più bello a letto.',
      'Racconta una fantasia che non le hai mai detto.',
      'Togliti un capo lentamente: deve durare almeno dieci secondi.',
      'Inquadra solo la tua bocca e manda un bacio lento.',
      'Mordi il labbro guardando in camera, per cinque secondi, senza ridere.',
      'Fai il verso che fai quando ti piace molto qualcosa.',
      'Accarezzati il collo in camera come vorresti che facesse l\'altra metà.',
      'Per il prossimo giro resti con quello che l\'altra metà ti dice di togliere.',
      'Balla trenta secondi in camera, solo per l\'altra metà.',
      'Manda in chat un\'istantanea di quello che indossi sotto.',
      'Dì una cosa sconcia guardando in camera, senza ridere.',
      'Racconta dove ti piacerebbe farlo almeno una volta.',
      'Confessa una cosa che hai pensato di lei oggi.',
      'Dille quale parte di lei preferisci e perché, nei dettagli.',
      'Promettile una cosa per la prossima volta che vi vedete. Ad alta voce.',
      'Scrivi in chat tre parole che descrivono cosa vorresti stanotte.',
      'Per i prossimi tre turni chiamala con un soprannome nuovo e piccante.',
      'L\'altra metà ti dà un ordine. Hai trenta secondi per eseguirlo in camera.',
      'Inquadra la tua spalla nuda per dieci secondi.',
      'Mostra in camera il capo di biancheria che le piace di più.',
      'Imita il modo in cui l\'altra metà ti guarda quando ha voglia.',
      'Spegni la luce e tieni solo una lampada accesa fino alla fine del gioco.',
      'Mettiti a letto con il telefono per il prossimo giro.',
      'Racconta la prima volta che l\'hai desiderata.',
      'Rispondi sinceramente: cosa ti fa impazzire di lei?',
      'Manda un\'istantanea delle tue labbra dopo esserti morso il labbro.',
      'Fai uno spogliarello di un solo capo, con musica a tua scelta.',
      'Leggi ad alta voce l\'ultimo messaggio piccante che le hai mandato.',
      'Mostra in camera come ti piace essere baciato sul collo, con la tua mano.',
      'Scegli tu cosa indosserà la prossima volta che vi vedete, e dillo.',
      'Passa un dito sulle labbra guardando in camera, poi bevi un sorso.',
      'Scegli un pegno per l\'altra metà. Deve farlo lei.',
      'Per un minuto rispondi solo con sguardi e gesti, niente parole.',
      'Descrivi in dettaglio cosa indossi in questo momento.',
      'Manda un vocale da riascoltare domani mattina.',
      'Avvicina la camera e sussurra il suo nome tre volte, sempre più piano.',
      'Togli un capo all\'altra metà a parole: scegli tu quale si toglie lei.',
      'Mostra in camera il posto di casa dove la vorresti adesso.',
      'Racconta il sogno più spinto che hai fatto su di lei.',
      'Bevi un sorso senza usare le mani, in camera.',
      'Fai un complimento al suo corpo, preciso e sincero, a voce bassa.',
      'Dille cosa ti piacerebbe ricevere in chat stanotte.',
      'Inquadra la tua mano e mostrale come la accarezzeresti.',
      'Per il prossimo giro tieni la camera più vicina, solo viso e collo.',
      'Proponi un gioco per dopo. Se accetta, beve lei.',
      'Fai finta che sia il vostro primo appuntamento: dille la frase con cui ci proveresti.',
      'Togli un accessorio o un capo e lancialo fuori dall\'inquadratura.',
      'Manda un\'istantanea che lei possa guardare una volta sola. Il soggetto lo scegli tu.',
      'Racconta il vostro bacio migliore come se fosse una scena di un film.',
      'Confessa una cosa che non le hai mai chiesto di fare.',
      'Guardatevi in camera per trenta secondi senza parlare.',
      'Accarezzati i capelli in camera come vorresti che facesse lei.',
      'Rispondi con un sì o un no: stanotte penserai a lei? Poi spiega.',
      'Chiudi gli occhi per un minuto e lasciati descrivere da lei cosa ti farebbe.',
      'Il prossimo sorso lo bevi alla sua salute, con un brindisi piccante.',
    ],
  },
  ib: {
    emoji: '🎯', name: 'Indovina o bevi', pre: '',
    rule: 'A turno. Chi è di turno risponde alla domanda pensando all\'altra metà. Se sbaglia beve. Se indovina, l\'altra metà paga un pegno.',
    items: [
      'Qual è il punto del corpo dove le piace di più essere baciata?',
      'Qual è il suo capo di biancheria preferito, tra quelli che ha?',
      'In che stanza di casa preferirebbe farlo, a parte il letto?',
      'Cosa le hai detto che l\'ha fatta arrossire di più?',
      'Qual è il momento della giornata in cui ha più voglia?',
      'Qual è la cosa che le piace di più di te, fisicamente?',
      'Preferisce la luce accesa o spenta?',
      'Qual è la canzone che le fa venire voglia di ballare stretta?',
      'Dove le piacerebbe fare un weekend solo per voi due?',
      'Che cosa la fa ridere anche nei momenti seri?',
      'Qual è la sua fantasia che conosci?',
      'Cosa ordinerebbe al ristorante per farti un dispetto?',
      'Qual è il complimento che le fa più piacere ricevere?',
      'Preferisce essere svegliata con un caffè o con un bacio?',
      'Qual è il vostro posto più audace di sempre?',
      'Cosa indosserebbe per farti impazzire?',
      'Qual è il suo profumo preferito?',
      'Che cosa le dà più fastidio quando siete a letto?',
      'Qual è la prima cosa che ha notato di te?',
      'Ricordi cosa indossava al vostro primo appuntamento?',
      'Qual è il suo bacio preferito: lento, rubato o lungo?',
      'Quanti sorsi regge prima di diventare sfacciata?',
      'Cosa le piace che le sussurri all\'orecchio?',
      'Qual è la sua posizione preferita per dormire con te?',
      'Qual è la cosa che vorrebbe provare e non ha ancora detto ad alta voce?',
      'Preferisce comandare o lasciarsi guidare?',
      'Qual è il suo film romantico preferito?',
      'Dove le piace essere toccata quando siete in pubblico?',
      'Qual è il messaggio tuo che ha riletto più volte?',
      'Qual è il suo punto debole: collo, orecchie o schiena?',
      'Cosa farebbe se avesse la casa libera per un giorno intero con te?',
      'Qual è il suo dolce preferito?',
      'In quale occasione ha avuto più voglia di te?',
      'Qual è il suo sogno nel cassetto più grande?',
      'Come preferisce essere chiamata quando siete soli?',
      'Qual è la cosa più pazza che farebbe per te?',
      'Quale tuo capo di vestiario preferisce toglierti?',
      'Le piace di più baciare o essere baciata?',
      'Qual è la sua stagione preferita per stare a letto fino a tardi?',
      'Cosa la fa sentire più desiderata?',
      'Qual è il suo vino o cocktail preferito?',
      'Cosa le hai fatto che non dimenticherà mai?',
      'Qual è il posto in pubblico dove ha avuto più voglia di baciarti?',
      'Preferisce un massaggio alla schiena o ai piedi?',
      'Che cosa le piace guardare di te quando non te ne accorgi?',
      'Qual è il ricordo più bello del vostro primo anno?',
      'Quanto tempo resiste senza toccarti quando è stanca?',
      'Qual è la sua parola preferita per dire che ha voglia?',
      'Doccia o vasca, in due?',
      'Cosa vuole fare stanotte, secondo te?',
    ],
  },
  ruota: {
    emoji: '🎡', name: 'Ruota dei sorsi', pre: '',
    rule: 'A turno. Gira la ruota e fai quello che esce. Se esce un pegno, si pesca dal mazzo.',
    items: [
      'Un sorso',
      'Due sorsi',
      'Fai bere l\'altra metà',
      'Brindate e bevete insieme',
      'Pegno per te',
      'Pegno per l\'altra metà',
      'Togli un capo, a tua scelta',
      'Bacio in camera, poi un sorso',
      'Istantanea in chat: il soggetto lo sceglie l\'altra metà',
      'Salvo: nessuno beve',
    ],
  },
};
const SERATA_ORDER = ['ruota', 'nhm', 'pp', 'bf', 'ib'];
/* La serata si gioca a distanza, ognuno sul suo telefono, di solito in chiamata o videochiamata.
   Lo stato della partita è uno solo per coppia (tabella drink_sessions, migrazione 033): ogni mossa
   lo aggiorna con un controllo di versione e l'altra metà lo riceve in tempo reale. */
const ser = { decks: [], sess: null, open: false, rot: 0, spinShown: 0, spinTimer: null };
const SER_ME_KEY = 'hb-serata-me';
const serMyName = () => { try { return (localStorage.getItem(SER_ME_KEY) || '').slice(0, 14); } catch { return ''; } };
const serEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const serOther = s => (s === 'a' ? 'b' : 'a');
const serName = (st, s) => st?.names?.[s] || (s === state.side ? 'Tu' : 'L\'altra metà');
const serLines = t => t.split('\n').map(x => x.trim().slice(0, 200)).filter(Boolean);
function serShuffle(a) { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; }
async function serLoad() {
  await ensureAuth();
  const { data, error } = await sb.from('drink_decks').select('*').eq('brain_id', state.brain.id).order('created_at');
  if (error) throw error;
  ser.decks = data || [];
}
async function serFetch() {
  await ensureAuth();
  const { data, error } = await sb.from('drink_sessions').select('*').eq('brain_id', state.brain.id).maybeSingle();
  if (error) throw error;
  ser.sess = data || null;
  return ser.sess;
}
// arriva dal canale in tempo reale (e dopo ogni mossa nostra)
function serRemote(row) {
  if (!row?.state || (ser.sess && row.ver <= ser.sess.ver)) return;
  const prev = ser.sess;
  ser.sess = row;
  const me = state.side, a = prev?.state?.sips?.[me] || 0, b = row.state.sips?.[me] || 0;
  if (prev && row.state.started === prev.state.started && Math.floor(b / 10) > Math.floor(a / 10)) note('Sei a ' + b + ' sorsi: un bicchiere d\'acqua ci sta bene.');
  if (ser.open) serRoom();
}
// una mossa: si applica allo stato più recente; se nel frattempo l'altra metà ha mosso, si riprova
async function serAct(fn) {
  for (let t = 0; t < 4; t++) {
    const cur = ser.sess;
    if (!cur) return;
    const st = JSON.parse(JSON.stringify(cur.state));
    if (fn(st) === false) return ser.open && serRoom();
    try {
      const { data, error } = await sb.from('drink_sessions')
        .update({ state: st, ver: cur.ver + 1, updated_at: new Date().toISOString() })
        .eq('brain_id', state.brain.id).eq('ver', cur.ver).select();
      if (error) throw error;
      if (data?.length) return serRemote(data[0]);
      await serFetch();
    } catch (e) { console.error(e); note('Mossa non riuscita: ' + errIt(e)); return ser.open && serRoom(); }
  }
  note('La serata si è mossa nel frattempo: riprova');
  if (ser.open) serRoom();
}
// pegno pescato dal mazzo dei pegni standard; who = 'a' | 'b' | 'both'; poi si va avanti (after = cambia turno)
function serPegno(st, who, after) {
  st.phase = 'pegno'; st.pegnoFor = who; st.after = !!after; st.pdone = { a: false, b: false };
  st.pegno = serShuffle(SERATA.bf.items)[0];
  if (who === 'both') st.pegno2 = serShuffle(SERATA.bf.items.filter(x => x !== st.pegno))[0];
}
function serNext(st, flip) {
  st.i++;
  if (st.i >= st.order.length) { st.order = serShuffle(st.order); st.i = 0; }
  st.done = { a: false, b: false }; st.pick = { a: null, b: null };
  st.phase = 'card'; st.pegno = null; st.n = null;
  if (flip) st.turn = serOther(st.turn);
}

// la schermata della serata: il tuo nome e i cinque giochi, ognuno con il mazzo standard e quelli vostri
async function serataOpen() {
  input.blur();
  const ov = diceOv();
  ser.open = false;
  ov.innerHTML = '<button class="dice-x" aria-label="Chiudi">✕</button><div class="dice-in ser-home"><h2>🥃 Serata</h2><p class="dice-sub">Carico…</p></div>';
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = serClose;
  try { await Promise.all([serLoad(), serFetch()]); } catch (e) { console.error(e); note('Non caricato tutto: ' + errIt(e)); }
  serHome();
}
function serClose() { const ov = diceOv(); ser.open = false; clearTimeout(ser.spinTimer); ov.hidden = true; ov.innerHTML = ''; }
function serHome() {
  const ov = diceOv();
  ser.open = false;
  const live = ser.sess?.state?.kind && SERATA[ser.sess.state.kind];
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in ser-home">
      <h2>🥃 Serata</h2>
      <p class="dice-sub">Si gioca a distanza, ognuno sul suo telefono, in chiamata o in videochiamata. Scegli un gioco: all'altra metà arriva l'invito in chat. Sorsi piccoli: deve durare la serata, non il bicchiere.</p>
      <button class="ser-info">ℹ️ Come si gioca</button>
      <label class="ser-me"><span>Il tuo nome</span><input maxlength="14" autocomplete="off" placeholder="come ti chiama l'altra metà"></label>
      ${live ? '<button class="ser-resume"></button>' : ''}
      <div class="ser-games"></div>
    </div>`;
  ov.querySelector('.dice-x').onclick = serClose;
  ov.querySelector('.ser-info').onclick = () => gamesInfo('serata');
  const me = ov.querySelector('.ser-me input');
  me.value = serMyName();
  me.oninput = () => { try { localStorage.setItem(SER_ME_KEY, me.value.trim().slice(0, 14)); } catch {} };
  if (live) {
    const r = ov.querySelector('.ser-resume');
    r.textContent = '▶ Rientra nella serata in corso · ' + live.emoji + ' ' + (ser.sess.state.title || live.name);
    r.onclick = () => serJoin();
  }
  const box = ov.querySelector('.ser-games');
  for (const kind of SERATA_ORDER) {
    const S = SERATA[kind], mine = ser.decks.filter(d => d.kind === kind);
    const g = document.createElement('div');
    g.className = 'ser-game';
    g.innerHTML = `<b>${S.emoji} ${serEsc(S.name)}</b><span>${serEsc(S.rule)}</span><div class="ser-decks"></div>`;
    const decks = g.querySelector('.ser-decks');
    const chip = (label, fn, cls) => { const b = document.createElement('button'); b.className = 'ser-chip' + (cls ? ' ' + cls : ''); b.textContent = label; b.onclick = fn; decks.append(b); };
    chip('▶ Standard', () => serStart(kind, S.items, S.name));
    mine.forEach(d => chip('▶ ' + d.title, () => serStart(kind, d.items, d.title)));
    chip('✎', () => serDecksMenu(kind), 'edit');
    box.append(g);
  }
}
function serDecksMenu(kind, back) {
  const S = SERATA[kind] || OGGI[kind];
  pickMenu(S.name + ': i vostri mazzi', [
    ['Personalizza lo standard', () => serEdit(kind, null, S.name + ' · nostro', S.items, back)],
    ['Nuovo mazzo da zero', () => serEdit(kind, null, '', [], back)],
    ...ser.decks.filter(d => d.kind === kind).map(d => ['✎ ' + d.title, () => serEdit(kind, d, d.title, d.items, back)]),
    ['Annulla', null, 'dim'],
  ]);
}
// una riga per carta (per la ruota: uno spicchio per riga, da 4 a 12)
function serEdit(kind, deck, title, items, back) {
  const S = SERATA[kind] || OGGI[kind], ov = diceOv(), wheel = kind === 'ruota';
  const done = () => { if (back) { ov.hidden = true; ov.innerHTML = ''; back(); } else serHome(); };
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in ser-edit">
      <h2>${S.emoji} ${serEsc(S.name)}</h2>
      <p class="dice-sub">Nome del mazzo</p>
      <input class="ser-title" maxlength="60" autocomplete="off">
      <p class="dice-sub">${S.note ? serEsc(S.note) : wheel ? 'Uno spicchio per riga, da 4 a 12' : 'Una carta per riga'}${S.pre ? ' · ogni carta comincia con «' + serEsc(S.pre) + '»' : ''}</p>
      <textarea class="ser-items" rows="14" autocomplete="off"></textarea>
      <p class="dice-note ser-count"></p>
      <div class="dice-acts"><button class="dice-take ser-save">Salva</button>${deck ? '<button class="dice-leave ser-del">Elimina mazzo</button>' : ''}<button class="dice-leave ser-back">Annulla</button></div>
    </div>`;
  const t = ov.querySelector('.ser-title'), ta = ov.querySelector('.ser-items'), cnt = ov.querySelector('.ser-count');
  t.value = title; ta.value = items.join('\n');
  const count = () => { const n = serLines(ta.value).length; cnt.textContent = n + (wheel ? ' spicchi' : n === 1 ? ' carta' : ' carte') + (wheel && (n < 4 || n > 12) ? ' · ne servono da 4 a 12' : ''); };
  ta.oninput = count; count();
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = done;
  ov.querySelector('.ser-back').onclick = done;
  ov.querySelector('.ser-save').onclick = async e => {
    const lines = serLines(ta.value), name = t.value.trim().slice(0, 60);
    if (!name) return note('Dai un nome al mazzo');
    if (!lines.length) return note('Scrivi almeno una carta');
    if (wheel && (lines.length < 4 || lines.length > 12)) return note('La ruota vuole da 4 a 12 spicchi');
    if (lines.length > 300) return note('Massimo 300 carte');
    e.target.disabled = true;
    try {
      await ensureAuth();
      const row = { title: name, items: lines, updated_at: new Date().toISOString() };
      const q = deck ? sb.from('drink_decks').update(row).eq('id', deck.id)
        : sb.from('drink_decks').insert({ ...row, brain_id: state.brain.id, kind, side: state.side });
      const { error } = await q;
      if (error) throw error;
      await serLoad();
      note('Mazzo salvato');
      done();
    } catch (err) { console.error(err); e.target.disabled = false; note('Non salvato: ' + errIt(err)); }
  };
  ov.querySelector('.ser-del')?.addEventListener('click', () => pickMenu('Eliminare il mazzo «' + deck.title + '»? Sparisce anche per l\'altra metà.', [
    ['Elimina', async () => {
      try {
        const { error } = await sb.from('drink_decks').delete().eq('id', deck.id);
        if (error) throw error;
        await serLoad(); done();
      } catch (err) { console.error(err); note('Non eliminato: ' + errIt(err)); }
    }, 'danger'],
    ['Annulla', null, 'dim'],
  ]));
}

// chi sceglie il gioco apre la partita (sostituisce quella vecchia) e manda l'invito in chat
async function serStart(kind, items, title) {
  const S = SERATA[kind], me = state.side;
  const list = (kind === 'ruota' ? items.slice(0, 12) : items.slice(0, 300)).map(x => String(x).slice(0, 200));
  try {
    const cur = await serFetch();
    const names = { ...(cur?.state?.names || {}) };
    if (serMyName()) names[me] = serMyName();
    const st = {
      kind, title, items: list, order: serShuffle(list.map((_, k) => k)), i: 0, turn: me,
      sips: { a: 0, b: 0 }, names, done: { a: false, b: false }, pick: { a: null, b: null },
      phase: 'card', pegno: null, n: null, spin: 0, started: Date.now(),
    };
    const { data, error } = await sb.from('drink_sessions')
      .upsert({ brain_id: state.brain.id, state: st, ver: (cur?.ver || 0) + 1, updated_at: new Date().toISOString() })
      .select();
    if (error) throw error;
    ser.sess = data?.[0] || { brain_id: state.brain.id, state: st, ver: (cur?.ver || 0) + 1 };
    ser.rot = 0; ser.spinShown = 0;
    await diceMsg({ body: '🥃 Serata: ' + S.name + (title && title !== S.name ? ' · ' + title : '') + '. Entra a giocare.', game: { k: 'serata', s: kind } });
    ser.open = true;
    serRoom();
  } catch (e) { console.error(e); note('Serata non partita: ' + errIt(e)); }
}
async function serJoin() {
  input.blur();
  try { await serFetch(); } catch (e) { return note('Serata non disponibile: ' + errIt(e)); }
  if (!ser.sess?.state?.kind) return serataOpen();
  const me = state.side, nm = serMyName();
  ser.spinShown = ser.sess.state.spin || 0;
  ser.open = true;
  diceOv().hidden = false;
  serRoom();
  if (nm && ser.sess.state.names?.[me] !== nm) serAct(st => { st.names = { ...(st.names || {}), [me]: nm }; });
}
const serInvite = m => m?.game?.k === 'serata';
function serCard(m) {
  const c = document.createElement('div');
  c.className = 'dice-card';
  c.setAttribute('role', 'button');
  c.innerHTML = '<b></b><span></span>';
  const S = SERATA[m.game.s] || SERATA.ruota;
  c.querySelector('b').textContent = '🥃 Serata · ' + S.name;
  c.querySelector('span').textContent = isMine(m) ? 'Invito mandato · tocca per rientrare' : 'Tocca per entrare a giocare';
  c.onclick = () => serJoin();
  return c;
}

// la stanza di gioco, ridisegnata a ogni mossa (nostra o dell'altra metà)
function serRoom() {
  const row = ser.sess, ov = diceOv();
  if (!row?.state) return serHome();
  const st = row.state, S = SERATA[st.kind] || SERATA.ruota, me = state.side, ot = serOther(me);
  const N = s => serName(st, s);
  const inCall = typeof callOn === 'function' && callOn();
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in ser-play">
      <div class="ser-head"><button class="ser-backlink">‹ Giochi</button><span class="ser-callbar"></span></div>
      <div class="ser-top"><button class="mine"></button><span class="theirs"></span></div>
      <p class="ser-turn"></p>
      <div class="ser-stage"></div>
      <div class="ser-acts"></div>
      <p class="dice-note ser-foot"></p>
    </div>`;
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = serClose;
  ov.querySelector('.ser-backlink').onclick = () => { ser.open = false; serataOpen(); };
  // la chiamata: se è in corso, l'altra metà in piccolo; altrimenti i pulsanti per chiamare
  const cb = ov.querySelector('.ser-callbar');
  if (inCall) {
    const hasVid = call.remote?.getVideoTracks?.().some(t => t.readyState === 'live');
    if (hasVid) {
      const v = document.createElement('video');
      v.className = 'ser-pip'; v.muted = true; v.playsInline = true; v.autoplay = true;
      v.srcObject = call.remote; v.play?.().catch(() => {});
      v.onclick = serClose;
      cb.append(v);
    }
    const b = document.createElement('button'); b.textContent = '((·)) Chiamata'; b.onclick = serClose; cb.append(b);
  } else {
    [['📞', false], ['📹', true]].forEach(([lab, vid]) => {
      const b = document.createElement('button'); b.textContent = lab; b.setAttribute('aria-label', vid ? 'Videochiama' : 'Chiama');
      b.onclick = () => { serClose(); callStart(vid); };
      cb.append(b);
    });
  }
  const mine = ov.querySelector('.ser-top .mine');
  mine.textContent = N(me) + ' 🥃 ' + (st.sips?.[me] || 0) + ' ＋';
  mine.onclick = () => serAct(s => { s.sips[me] = (s.sips[me] || 0) + 1; });
  ov.querySelector('.ser-top .theirs').textContent = N(ot) + ' 🥃 ' + (st.sips?.[ot] || 0);
  const turnTxt = ov.querySelector('.ser-turn'), stage = ov.querySelector('.ser-stage'), acts = ov.querySelector('.ser-acts');
  ov.querySelector('.ser-foot').textContent = S.name + (st.title && st.title !== S.name ? ' · ' + st.title : '') + ' · tocca il tuo nome se hai bevuto un sorso in più';
  const buttons = list => acts.replaceChildren(...list.map(([label, fn, cls]) => {
    const b = document.createElement('button');
    b.textContent = label; b.className = cls || '';
    if (fn) b.onclick = () => { acts.querySelectorAll('button').forEach(x => { x.disabled = true; }); fn(); };
    else b.disabled = true;
    return b;
  }));
  const wait = txt => { const p = document.createElement('p'); p.className = 'ser-wait'; p.textContent = txt; acts.replaceChildren(p); };
  const showCard = (pre, text) => {
    stage.innerHTML = '<div class="yn-card ser-card"><div>' + (pre ? '<em></em>' : '') + '<b></b></div></div>';
    if (pre) stage.querySelector('em').textContent = pre;
    stage.querySelector('b').textContent = text;
  };
  const card = st.items[st.order?.[st.i] ?? 0] || '—';
  const turn = st.turn, judge = serOther(turn);
  if (st.phase === 'pegno' && st.kind !== 'bf') {
    // pegno pescato dal mazzo: per uno dei due o per tutti e due (ognuno il suo)
    const pf = st.pegnoFor, both = pf === 'both', forMe = both || pf === me;
    showCard(both ? 'Pegno per te' : 'Pegno per ' + (pf === me ? 'te' : N(pf)), both && me === 'b' ? (st.pegno2 || st.pegno) : st.pegno || '—');
    turnTxt.textContent = (st.kind === 'ib' ? 'Indovinato. ' : '') + (both ? 'Pegno per tutti e due: anche ' + N(ot) + ' ha il suo.' : '');
    const done = (s, drink) => {
      if (drink) s.sips[me] += 2;
      if (s.pegnoFor === 'both') { s.pdone = { ...(s.pdone || {}), [me]: true }; if (s.pdone.a && s.pdone.b) serNext(s, s.after); }
      else serNext(s, s.after);
    };
    if (forMe && !(both && st.pdone?.[me])) buttons([
      ['Fatto', () => serAct(s => done(s, false)), 'main'],
      ['Preferisco bere due sorsi', () => serAct(s => done(s, true)), 'alt'],
    ]);
    else wait('Aspetta che ' + N(ot) + ' paghi il pegno.');
  } else if (st.kind === 'nhm') {
    showCard(S.pre, card);
    turnTxt.textContent = N(ot) + (st.done?.[ot] ? ' l\'ha fatto e beve 🥃' : ': ancora niente');
    buttons([
      [st.done?.[me] ? '🥃 L\'ho fatto (tocca per annullare)' : '🥃 L\'ho fatto', () => serAct(s => { s.done[me] = !s.done[me]; s.sips[me] += s.done[me] ? 1 : -1; }), 'alt' + (st.done?.[me] ? ' sel' : '')],
      ['Prossima carta', () => serAct(s => { if (s.done.a && s.done.b) serPegno(s, 'both', false); else serNext(s); }), 'main'],
    ]);
  } else if (st.kind === 'pp') {
    showCard(S.pre, card);
    const pm = st.pick?.[me], po = st.pick?.[ot];
    if (!pm) {
      turnTxt.textContent = 'Indica in segreto chi dei due. ' + (po ? N(ot) + ' ha già scelto.' : '');
      buttons([
        ['Io', () => serAct(s => { if (s.pick[me]) return false; s.pick[me] = me; if (s.pick[ot] && s.pick[ot] !== me) { s.sips.a++; s.sips.b++; } }), 'main'],
        [N(ot), () => serAct(s => { if (s.pick[me]) return false; s.pick[me] = ot; if (s.pick[ot] && s.pick[ot] !== ot) { s.sips.a++; s.sips.b++; } }), 'main'],
      ]);
    } else if (!po) {
      turnTxt.textContent = 'Hai scelto. Aspetta ' + N(ot) + '…';
      wait('');
    } else {
      const who = s => (s === me ? 'te' : N(ot));
      turnTxt.textContent = pm === po ? 'D\'accordo: avete indicato tutti e due ' + who(pm) + '. Paga un pegno.' : 'Non d\'accordo: tu hai indicato ' + who(pm) + ', ' + N(ot) + ' ha indicato ' + (po === ot ? 'sé' : 'te') + '. Bevete tutti e due 🥃';
      buttons([pm === po ? ['Pegno per ' + (pm === me ? 'te' : N(ot)), () => serAct(s => serPegno(s, s.pick[me], false)), 'main'] : ['Prossima carta', () => serAct(s => serNext(s)), 'main']]);
    }
  } else if (st.kind === 'bf') {
    showCard('', card);
    turnTxt.textContent = turn === me ? 'Tocca a te' : 'Tocca a ' + N(turn);
    if (turn === me) buttons([
      ['Fatto', () => serAct(s => serNext(s, true)), 'main'],
      ['Preferisco bere due sorsi', () => serAct(s => { s.sips[me] += 2; serNext(s, true); }), 'alt'],
    ]);
    else wait('Guarda ' + N(turn) + ': fa il pegno o beve due sorsi.');
  } else if (st.kind === 'ib') {
    {
      showCard('', card);
      if (turn === me) { turnTxt.textContent = 'Tocca a te: rispondi ad alta voce pensando a ' + N(ot) + '.'; wait(N(ot) + ' decide se hai indovinato.'); }
      else {
        turnTxt.textContent = N(turn) + ' risponde pensando a te. Giudichi tu.';
        buttons([
          ['Indovinato', () => serAct(s => serPegno(s, serOther(s.turn), true)), 'main'],
          ['Sbagliato: ' + N(turn) + ' beve', () => serAct(s => { s.sips[s.turn]++; serNext(s, true); }), 'alt'],
        ]);
      }
    }
  } else {
    const slices = st.items, count = slices.length;
    turnTxt.textContent = turn === me ? 'Tocca a te' : 'Tocca a ' + N(turn);
    stage.innerHTML = wheelHtml(count) + '<div class="ser-res"></div>' + diceListHtml(slices, 0);
    diceFillList(stage, slices);
    const w = stage.querySelector('.wheel-svg');
    const spun = st.phase === 'spun' && st.n;
    const fresh = spun && st.spin !== ser.spinShown;
    if (spun && !fresh) ser.rot = ser.rot || wheelAngle(st.n, count);
    w.style.transform = `rotate(${ser.rot}deg)`;
    const result = () => {
      stage.querySelectorAll('.dice-list li').forEach((li, k) => li.classList.toggle('won', k + 1 === st.n));
      const res = stage.querySelector('.ser-res');
      res.innerHTML = '<div class="dice-prize"><em></em><b></b></div>';
      res.querySelector('em').textContent = (turn === me ? 'Per te' : 'Per ' + N(turn)) + ', è uscito il ' + st.n;
      res.querySelector('b').textContent = slices[st.n - 1];
      const m = slices[st.n - 1].match(/^(un|due|tre|\d)\s+sors/i);
      const k = m ? ({ un: 1, due: 2, tre: 3 }[m[1].toLowerCase()] || +m[1]) : 0;
      const pg = /pegno/i.test(slices[st.n - 1]) ? (/altra metà|l'altr/i.test(slices[st.n - 1]) ? ot : me) : null;
      if (turn === me && pg) buttons([['Pesca il pegno per ' + (pg === me ? 'te' : N(ot)), () => serAct(s => serPegno(s, pg, true)), 'main']]);
      else if (turn === me) buttons([
        ...(k ? [['🥃 Bevo ' + (k === 1 ? 'un sorso' : k + ' sorsi'), () => serAct(s => { s.sips[me] += k; serNext(s, true); }), 'main']] : []),
        ['Fatto · passa a ' + N(ot), () => serAct(s => serNext(s, true)), k ? 'alt' : 'main'],
      ]);
      else wait('Guarda ' + N(turn) + '…');
    };
    if (!spun) {
      if (turn === me) buttons([['Gira la ruota', () => serAct(s => { if (s.phase !== 'card') return false; s.n = 1 + Math.floor(Math.random() * s.items.length); s.spin = (s.spin || 0) + 1; s.phase = 'spun'; }), 'main']]);
      else wait('Aspetta: gira ' + N(turn) + '.');
    } else if (fresh) {
      ser.spinShown = st.spin;
      wait('Gira…');
      ser.rot = (Math.floor(ser.rot / 360) + 6) * 360 + wheelAngle(st.n, count);
      navigator.vibrate?.([20, 60, 20, 60, 30]);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        w.style.transition = 'transform 4s cubic-bezier(.12,.6,.12,1)';
        w.style.transform = `rotate(${ser.rot}deg)`;
      }));
      clearTimeout(ser.spinTimer);
      ser.spinTimer = setTimeout(() => { navigator.vibrate?.(15); if (ser.open && ser.sess?.state?.spin === st.spin) result(); }, 4200);
    } else result();
  }
}

/* ---- Come si gioca: istruzioni e regole di tutti i giochi, da Games e dalla Serata */
const GAMES_INFO = [
  { id: 'premi', t: '🎲 Dado · 🎟️ Gratta e vinci · 🎡 Ruota', p: [
    'Sono giochi a premi: uno dei due li prepara, l\'altra metà li gioca.',
    'Chi crea il gioco scrive un titolo (facoltativo) e le vincite, una per riga: 6 per dado e gratta e vinci, da 4 a 12 per la ruota. Le vincite non viaggiano nel messaggio: restano sul server.',
    'Con 📷 si allega una foto a una vincita. Chi gioca sa solo che c\'è una foto. Se la vince e la ritira, gli arriva in chat come istantanea: si apre una volta e con "Salva" finisce nei preferiti ★ dell\'archivio. Le foto delle altre vincite non le vede.',
    'L\'interruttore "Mostra tutte le vincite dopo il lancio" decide cosa vede chi gioca. Acceso: dopo il lancio vede l\'elenco intero, con la sua vincita evidenziata (le foto delle altre no). Spento: vede solo la sua e per le altre deve chiedere; tu approvi o rifiuti dalla chat.',
    'Il risultato lo decide il server, una volta sola: non si può rilanciare. Il dado rotola, la ruota gira, nel gratta e vinci si sceglie una casella e la si gratta col dito.',
    'Dopo il risultato: "Ritiro il premio" oppure "Lo lascio lì". Lasciato lì resta disponibile e si può ritirare dopo. In chat arriva sempre cosa è uscito e cosa si è deciso.',
    'Chi ha creato il gioco, toccando l\'invito, vede tutte le vincite e il risultato. I giochi si cancellano dopo 7 giorni.',
  ] },
  { id: 'yn', t: '✅ Sì · no · forse', p: [
    'Si pescano a caso dieci idee piccanti, senza ripetere quelle già uscite.',
    'Ognuno risponde in segreto, una carta alla volta: Sì, Forse o No.',
    'Quando avete risposto tutti e due si vedono solo le idee dove avete detto sì entrambi. I no e i forse non li vede nessuno.',
  ] },
  { id: 'quiz', t: '❓ Quiz di coppia', p: [
    'Otto domande pescate a caso, con risposte a scelta. Per ognuna rispondi prima per te, poi provi a indovinare cosa risponderà l\'altra metà.',
    'Le risposte restano segrete finché non avete finito tutti e due. Poi vedete il punteggio di ognuno, quante risposte avete dato uguali e il dettaglio domanda per domanda.',
    'Le domande si cambiano con "✎ Le domande": una per riga, con le risposte separate da | (esempio: Mare o montagna?|Mare|Montagna).',
  ] },
  { id: 'jar', t: '🫙 Barattolo', p: [
    'Ognuno riempie un barattolo per l\'altra metà: desideri, promesse, coupon ("una cena cucinata da me", "un massaggio di mezz\'ora").',
    'L\'altra metà vede solo quanti bigliettini ci sono, mai cosa c\'è scritto. Quando vuole ne pesca uno a caso: in chat arriva "Ho pescato dal barattolo: …", così chi l\'ha scritto sa cosa deve mantenere.',
    'Con ✨ Un\'idea l\'app propone un bigliettino già scritto; con ✎ Le idee le cambi o ne aggiungi di vostre.',
  ] },
  { id: 'cine', t: '🎬 Cinema', p: [
    'Per guardare lo stesso film o la stessa serie a distanza. Il film lo fa partire ognuno sul suo schermo (TV, computer, tablet, qualsiasi app): il telefono fa da telecomando in comune.',
    'Apri 🎬 Cinema e manda l\'invito: quando anche l\'altra metà entra in sala, in alto lo vedi. Il titolo del film lo scrive uno dei due e compare a tutti e due.',
    '▶ Partenza insieme: parte un conto alla rovescia di 3 secondi uguale sui due telefoni. Su PLAY premete play tutti e due.',
    '⏸ Pausa: sull\'altro telefono compare "Pausa!" (e vibra, dove il telefono lo permette). Mettete in pausa, poi ripartite con ▶.',
    'Se vi siete disallineati: in pausa, aprite "⏱ Riallinea il film" e scrivete tutti e due il minuto e i secondi a cui siete. L\'app dice a chi è avanti di quanto tornare indietro. Poi ▶ insieme.',
    'Le faccine e le frasi veloci compaiono sullo schermo dell\'altra metà. Le frasi si cambiano con ✎. Durante una chiamata, il pulsante "🎬 Cinema" riporta in sala.',
  ] },
  { id: 'oggi', t: '☀️ Oggi', p: [
    '◐ Attimo: una volta al giorno, a un minuto a sorpresa, arriva ◐ a tutti e due. Aprendo l\'app la fotocamera scatta da sola dopo 3, 2, 1. Quando avete scattato entrambi, vedete l\'attimo dell\'altro per 5 secondi, una volta sola; le foto restano per l\'archivio di fine anno. In ☀️ Oggi si sceglie la fascia oraria e il tempo per scattare, e si prova la fotocamera.',
    'Dal menu, ☀️ Oggi. Carta del giorno: la stessa per tutti e due ogni giorno; la risposta dell\'altra metà si scopre quando avete risposto entrambi. Finché l\'altra metà non ha risposto puoi modificare la tua con ✎.',
    'Caccia alla foto: un tema al giorno; la foto dell\'altra metà si vede quando l\'avete mandata tutti e due. Finché l\'altra metà non ha mandato la sua puoi cambiare la tua.',
    'Con ✎ in alto personalizzi carte, temi e frasi: se create mazzi vostri, sostituiscono quelli standard.',
  ] },
  { id: 'serata', t: '🥃 Serata · giochi da bere', p: [
    'Si gioca a distanza, ognuno sul suo telefono, di solito in chiamata o in videochiamata. La partita è una sola e si aggiorna in tempo reale su tutti e due.',
    'Scrivi il tuo nome, scegli un gioco e un mazzo: all\'altra metà arriva l\'invito in chat, lo tocca ed entra. Una nuova partita sostituisce quella in corso. Dalla partita si chiama con 📞 o 📹; durante la chiamata il pulsante "🥃 Serata" riporta al gioco e "((·)) Chiamata" torna alla chiamata.',
    'In alto i sorsi di ognuno. Tocca il tuo nome se hai bevuto un sorso in più. Ogni 10 sorsi arriva un promemoria per l\'acqua: i sorsi sono piccoli, la serata deve durare.',
    '🎡 Ruota dei sorsi: a turno si gira la ruota e si fa quello che esce. Se lo spicchio dice "un sorso" o "due sorsi", il pulsante li conta da solo; se dice "pegno", si pesca un pegno dal mazzo.',
    'Pegni: ci sono in tutti i giochi e sono pensati per giocare a distanza (in camera, in chat, al microfono). Chi deve pagare un pegno può sempre rifiutarlo bevendo due sorsi.',
    '🙊 Non ho mai: esce una frase. Chi l\'ha fatto tocca "L\'ho fatto" e beve un sorso. Se l\'avete fatto tutti e due, alla carta dopo pagate un pegno a testa.',
    '👉 Più probabile che…: ognuno indica in segreto chi dei due. Quando avete scelto tutti e due si vede il risultato: se avete indicato la stessa persona, paga un pegno; se non siete d\'accordo, bevete tutti e due.',
    '🔥 Bevi o fai: a turno esce un pegno per chi tocca. O lo fa, o beve due sorsi.',
    '🎯 Indovina o bevi: chi è di turno risponde ad alta voce a una domanda sull\'altra metà, che giudica. Se sbaglia beve un sorso; se indovina, l\'altra metà paga un pegno (o beve due sorsi).',
    'Mazzi vostri: con la matita ✎ accanto a un gioco puoi personalizzare lo standard (ne fai una copia da modificare) o crearne uno da zero. Una carta per riga; la ruota vuole da 4 a 12 spicchi. I mazzi li vedete e li modificate tutti e due.',
    'Regole di casa: si può sempre dire di no a un pegno, bevendo. E se uno dei due vuole rallentare, il sorso si fa con l\'acqua.',
  ] },
];
function gamesInfo(open) {
  input.blur();
  const ov = diceOv(), back = open === 'serata';
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in g-info">
      ${back ? '<button class="ser-backlink">‹ Serata</button>' : ''}
      <h2>ℹ️ Come si gioca</h2>
      <div class="g-info-list"></div>
    </div>`;
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = () => { ov.hidden = true; ov.innerHTML = ''; };
  if (back) ov.querySelector('.ser-backlink').onclick = () => serataOpen();
  const box = ov.querySelector('.g-info-list');
  for (const sct of GAMES_INFO) {
    const d = document.createElement('details');
    d.className = 'g-info-sec';
    if (sct.id === open) d.open = true;
    const sm = document.createElement('summary'); sm.textContent = sct.t; d.append(sm);
    sct.p.forEach(t => { const q = document.createElement('p'); q.textContent = t; d.append(q); });
    box.append(d);
  }
}

/* ---- Liste in comune: più liste (film, posti, regali…), voci da spuntare, condivise in tempo reale */
const ls = { lists: [], items: [], open: null, loaded: false };
const LS_EMO = ['🎬', '📍', '🎁', '🛒', '✈️', '🍝', '📚', '🎵', '💡', '🔥', '🏠', '✨'];
async function lsLoad() {
  await ensureAuth();
  const [a, b] = await Promise.all([
    sb.from('lists').select('*').eq('brain_id', state.brain.id).order('created_at'),
    sb.from('list_items').select('*').eq('brain_id', state.brain.id).order('created_at'),
  ]);
  if (a.error) throw a.error;
  if (b.error) throw b.error;
  ls.lists = a.data || []; ls.items = b.data || []; ls.loaded = true;
}
function lsRemote(table, p) {
  if (!ls.loaded) return;
  const arr = table === 'lists' ? ls.lists : ls.items;
  const id = p.new?.id || p.old?.id;
  const k = arr.findIndex(x => x.id === id);
  if (p.eventType === 'DELETE') { if (k >= 0) arr.splice(k, 1); if (table === 'lists') ls.items = ls.items.filter(x => x.list_id !== id); }
  else if (k >= 0) arr[k] = p.new; else arr.push(p.new);
  if (table === 'lists' && p.eventType === 'DELETE' && ls.open === id) ls.open = null;
  if ($('#s-lists').classList.contains('active')) lsRender();
}
async function lsOpen(listId) {
  $('#menu').hidden = true;
  input.blur();
  show('s-lists');
  ls.open = listId || null;
  if (!ls.loaded) {
    $('#lists-box').innerHTML = '<p class="lists-empty">Carico…</p>';
    try { await lsLoad(); } catch (e) { console.error(e); $('#lists-box').innerHTML = '<p class="lists-empty">Liste non caricate: ' + errIt(e) + '</p>'; return; }
  }
  lsRender();
}
function lsRender() {
  const box = $('#lists-box'), L = ls.lists.find(x => x.id === ls.open);
  if (ls.open && !L) ls.open = null;
  $('#lists-add').hidden = !L;
  $('#b-lists-more').hidden = !L;
  $('#b-lists-back').textContent = L ? '‹ Liste' : '‹ Chat';
  $('#lists-title').textContent = L ? (L.emoji ? L.emoji + ' ' : '') + L.title : '☰ Liste';
  box.replaceChildren();
  if (!L) {
    for (const l of ls.lists) {
      const it = ls.items.filter(x => x.list_id === l.id), done = it.filter(x => x.done).length;
      const b = document.createElement('button');
      b.className = 'lists-card';
      b.innerHTML = '<i></i><b></b><span></span>';
      b.querySelector('i').textContent = l.emoji || '☰';
      b.querySelector('b').textContent = l.title;
      b.querySelector('span').textContent = it.length ? done + '/' + it.length : 'vuota';
      b.onclick = () => { ls.open = l.id; lsRender(); };
      box.append(b);
    }
    if (!ls.lists.length) box.insertAdjacentHTML('beforeend', '<p class="lists-empty">Nessuna lista. Creane una: film da vedere, posti dove andare, regali…</p>');
    const n = document.createElement('button');
    n.className = 'lists-new'; n.textContent = '＋ Nuova lista';
    n.onclick = () => lsEditList(null);
    box.append(n);
    return;
  }
  const it = ls.items.filter(x => x.list_id === L.id);
  const todo = it.filter(x => !x.done), done = it.filter(x => x.done);
  const row = x => {
    const r = document.createElement('div');
    r.className = 'lists-item' + (x.done ? ' done' : '');
    r.innerHTML = '<button class="lists-chk" aria-label="Spunta"></button><span></span>';
    r.querySelector('span').textContent = x.text;
    r.querySelector('.lists-chk').onclick = () => lsToggle(x);
    r.querySelector('span').onclick = () => lsItemMenu(x);
    return r;
  };
  todo.forEach(x => box.append(row(x)));
  if (!it.length) box.insertAdjacentHTML('beforeend', '<p class="lists-empty">Lista vuota. Scrivi qui sotto la prima voce.</p>');
  if (done.length) {
    const h = document.createElement('div');
    h.className = 'lists-sep';
    h.innerHTML = '<span></span><button>Togli le spuntate</button>';
    h.querySelector('span').textContent = 'Fatte · ' + done.length;
    h.querySelector('button').onclick = () => pickMenu('Togliere le ' + done.length + ' voci spuntate? Spariscono anche per l\'altra metà.', [
      ['Togli', async () => { const { error } = await sb.from('list_items').delete().in('id', done.map(x => x.id)); if (error) return note('Non riuscito: ' + errIt(error)); ls.items = ls.items.filter(x => !done.includes(x)); lsRender(); }, 'danger'],
      ['Annulla', null, 'dim'],
    ]);
    box.append(h);
    done.forEach(x => box.append(row(x)));
  }
}
async function lsToggle(x) {
  const on = !x.done;
  x.done = on; x.done_side = on ? state.side : null;
  navigator.vibrate?.(10);
  lsRender();
  const { error } = await sb.from('list_items').update({ done: on, done_side: x.done_side }).eq('id', x.id);
  if (error) { x.done = !on; lsRender(); note('Non salvato: ' + errIt(error)); }
}
function lsItemMenu(x) {
  pickMenu(x.text, [
    ['Modifica', () => lsAsk('Modifica la voce', x.text, 300, async t => {
      const { error } = await sb.from('list_items').update({ text: t }).eq('id', x.id);
      if (error) return note('Non salvato: ' + errIt(error));
      x.text = t; lsRender();
    })],
    ['Elimina', async () => {
      const { error } = await sb.from('list_items').delete().eq('id', x.id);
      if (error) return note('Non eliminato: ' + errIt(error));
      ls.items = ls.items.filter(y => y !== x); lsRender();
    }, 'danger'],
    ['Annulla', null, 'dim'],
  ]);
}
// piccolo campo di testo sopra la pagina (nome della lista, modifica di una voce)
function lsAsk(title, value, max, done, emoji) {
  const ov = document.createElement('div');
  ov.className = 'lists-ask';
  ov.innerHTML = `<form><b></b>${emoji ? '<div class="lists-emo"></div>' : ''}<input autocomplete="off" enterkeyhint="done"><div><button type="button" class="no">Annulla</button><button class="ok">Salva</button></div></form>`;
  ov.querySelector('b').textContent = title;
  const inp = ov.querySelector('input'); inp.maxLength = max; inp.value = value || '';
  let emo = emoji?.value || '';
  if (emoji) {
    const box = ov.querySelector('.lists-emo');
    LS_EMO.forEach(e => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = e;
      b.classList.toggle('on', e === emo);
      b.onclick = () => { emo = emo === e ? '' : e; box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.textContent === emo)); };
      box.append(b);
    });
  }
  const close = () => ov.remove();
  ov.querySelector('.no').onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const t = inp.value.trim().slice(0, max);
    if (!t) return inp.focus();
    close(); done(t, emo);
  };
  document.body.append(ov);
  setTimeout(() => inp.focus(), 50);
}
function lsEditList(L) {
  lsAsk(L ? 'Rinomina la lista' : 'Nuova lista', L?.title || '', 60, async (t, emo) => {
    if (L) {
      const { error } = await sb.from('lists').update({ title: t, emoji: emo || null }).eq('id', L.id);
      if (error) return note('Non salvato: ' + errIt(error));
      L.title = t; L.emoji = emo || null;
    } else {
      const { data, error } = await sb.from('lists').insert({ brain_id: state.brain.id, title: t, emoji: emo || null, side: state.side }).select();
      if (error) return note('Non creata: ' + errIt(error));
      if (data?.[0] && !ls.lists.some(x => x.id === data[0].id)) ls.lists.push(data[0]);
      ls.open = data?.[0]?.id || null;
    }
    lsRender();
  }, { value: L?.emoji || '' });
}
$('#b-lists').onclick = e => { e.stopPropagation(); lsOpen(); };
$('#b-lists-back').onclick = () => { if (ls.open) { ls.open = null; lsRender(); } else openChat(); };
$('#b-lists-more').onclick = () => {
  const L = ls.lists.find(x => x.id === ls.open);
  if (!L) return;
  pickMenu((L.emoji ? L.emoji + ' ' : '') + L.title, [
    ['Rinomina o cambia emoji', () => lsEditList(L)],
    ['Elimina la lista', () => pickMenu('Eliminare «' + L.title + '» con tutte le sue voci? Sparisce anche per l\'altra metà.', [
      ['Elimina', async () => {
        const { error } = await sb.from('lists').delete().eq('id', L.id);
        if (error) return note('Non eliminata: ' + errIt(error));
        ls.lists = ls.lists.filter(x => x !== L); ls.items = ls.items.filter(x => x.list_id !== L.id); ls.open = null; lsRender();
      }, 'danger'],
      ['Annulla', null, 'dim'],
    ]), 'danger'],
    ['Annulla', null, 'dim'],
  ]);
};
$('#lists-add').onsubmit = async e => {
  e.preventDefault();
  const inp = $('#lists-in'), t = inp.value.trim().slice(0, 300);
  if (!t || !ls.open) return;
  inp.value = '';
  const { data, error } = await sb.from('list_items').insert({ list_id: ls.open, brain_id: state.brain.id, text: t, side: state.side }).select();
  if (error) { inp.value = t; return note('Non aggiunta: ' + errIt(error)); }
  if (data?.[0] && !ls.items.some(x => x.id === data[0].id)) ls.items.push(data[0]);
  lsRender();
  $('#lists-box').scrollTop = 1e9;
};

/* ---- Oggi: carta del giorno e caccia alla foto (uguali per tutti e due), messaggi a orario.
   Mazzi standard qui; quelli vostri in drink_decks (kind carta, foto, orario). */
const OGGI = {
  carta: {
    emoji: '🃏', name: 'Carta del giorno', pre: '',
    rule: 'Ogni giorno la stessa carta per tutti e due. Rispondi quando vuoi: la risposta dell\'altra metà si scopre quando avete risposto entrambi. Finché l\'altra metà non risponde puoi ancora modificarla.',
    items: [
      'Qual è stato il momento più bello della tua giornata?',
      'Una cosa che ti ha fatto pensare a me oggi.',
      'Se stasera fossimo insieme, cosa faremmo per prima cosa?',
      'Descrivi il nostro primo bacio in cinque parole.',
      'Cosa ti manca di più di me in questo momento?',
      'Un posto dove vorresti portarmi e non l\'hai mai detto.',
      'Qual è la parte del mio corpo che ti viene in mente adesso?',
      'Una canzone che oggi ti fa pensare a noi.',
      'Raccontami un sogno che hai fatto di recente.',
      'Cosa indossi in questo momento? Nei dettagli.',
      'Una cosa che vorresti provare con me e non mi hai ancora chiesto.',
      'Il complimento più bello che hai ricevuto da me.',
      'Cosa ti ha fatto sorridere oggi?',
      'Se potessi rubarmi per un\'ora adesso, dove mi porteresti?',
      'Quando hai pensato a me oggi per la prima volta?',
      'Una cosa di te che vorresti che conoscessi meglio.',
      'Qual è il ricordo di noi che riguardi più spesso nella testa?',
      'Dimmi una cosa che ti piace di come ti guardo.',
      'Cosa ti farei stasera, secondo te?',
      'Il tuo programma perfetto per una domenica con me.',
      'Una piccola cosa che faccio e che ti fa impazzire.',
      'Qual è la cosa più audace che hai pensato oggi?',
      'Scegli tre parole per descrivere come ti senti adesso.',
      'Cosa ti piacerebbe ricevere da me in chat stanotte?',
      'Una sfida per oggi: mandami una foto di qualcosa che ti ricorda me.',
      'Sfida: scrivimi a un orario strano una frase che non mi aspetto.',
      'Sfida: mandami un vocale di dieci secondi, solo il tuo respiro e una parola.',
      'Sfida: oggi indossa qualcosa che mi piace, e dimmi cosa.',
      'Sfida: trova una canzone per noi due e mandamela.',
      'Quale abitudine mia ti piacerebbe rubare?',
      'In cosa siamo più bravi, noi due?',
      'Una volta in cui ti ho sorpreso.',
      'Se dovessi scegliere un profumo per me, quale sarebbe?',
      'Quale parola ti piacerebbe sentirmi sussurrare?',
      'Il bacio che ricordi meglio: dove eravamo?',
      'Una cosa che vorresti dirmi ma di solito non dici.',
      'Cosa ti calma nei momenti di agitazione?',
      'Il nostro viaggio dei sogni, in una frase.',
      'Quale mio messaggio ti ha fatto battere il cuore?',
      'Qual è la cosa più tenera che vorresti fare con me stasera?',
      'Cosa ti eccita di più: le parole, gli sguardi o le mani?',
      'Il momento della giornata in cui mi vorresti accanto.',
      'Se oggi fosse il nostro anniversario, cosa mi regaleresti?',
      'Un difetto mio che in fondo ti piace.',
      'Una fantasia leggera da raccontarmi, anche solo l\'inizio.',
      'Descrivi la nostra prossima volta insieme, minuto per minuto.',
      'Quando ti senti più desiderato o desiderata da me?',
      'Una foto di te di oggi che non manderesti a nessun altro.',
      'Dove vorresti un mio bacio in questo momento?',
      'La cosa più bella che hai visto oggi.',
      'Se potessi fermare il tempo per un momento con me, quale sceglieresti?',
      'Raccontami il tuo risveglio di stamattina.',
      'Cosa ti fa ridere di me?',
      'Il vestito con cui ti piaccio di più.',
      'Un posto di casa tua dove mi vorresti adesso.',
      'Scrivimi la prima frase di una lettera d\'amore per me.',
      'Cosa ti piacerebbe che facessimo più spesso?',
      'Qual è la promessa che mi faresti oggi?',
      'Sfida: stasera mandami una foto del tuo cuscino. Capirò.',
      'Sfida: scrivimi tre cose che ti piacciono di me, senza ripeterne di vecchie.',
      'Un desiderio piccolo e uno grande, per noi.',
      'Il dettaglio di me che noti per primo.',
      'Qual è il tuo modo preferito di farmi capire che mi vuoi?',
      'Cosa farai stasera prima di dormire? Prometti di pensarmi?',
      'Una parola per descrivere come ti faccio sentire.',
      'Se oggi potessimo scambiarci di posto, cosa faresti nella mia giornata?',
      'Il momento più piccante che ricordi di noi.',
      'Cosa vorresti trovare nella mia borsa, o nelle mie tasche, domani?',
      'Il tuo ricordo preferito di un nostro abbraccio.',
      'Raccontami una cosa che oggi ti ha fatto arrabbiare: la ascolto.',
      'Cosa ti fa sentire a casa quando sei con me?',
      'Il nostro piatto, quello che mangeremmo insieme stasera.',
      'Quale dei miei vocali conserveresti per sempre?',
      'Cosa mi diresti adesso se fossi lì, all\'orecchio?',
      'Una cosa nuova che hai scoperto su di te ultimamente.',
      'La cosa più dolce che hai fatto per me e che forse non ho notato.',
      'Sfida: oggi chiamami con un soprannome nuovo e spiegami perché.',
      'Sfida: mandami un\'istantanea di un dettaglio che scegli tu.',
      'Cosa ti piacerebbe che ti dicessi più spesso?',
      'Se ti scrivessi una sola parola adesso, quale vorresti?',
    ],
  },
  foto: {
    emoji: '📸', name: 'Caccia alla foto', pre: '',
    rule: 'Ogni giorno un tema uguale per tutti e due. Scatta la tua foto: quella dell\'altra metà si scopre quando le avete mandate entrambi. Finché l\'altra metà non manda la sua puoi cambiarla.',
    items: [
      'Qualcosa di rosso.', 'La vista dalla tua finestra adesso.', 'Le tue mani.', 'Le tue labbra.', 'Dove sei in questo momento.',
      'Una cosa che ti fa pensare a me.', 'Il tuo sorriso di oggi.', 'Qualcosa di morbido.', 'Le tue scarpe di oggi.', 'Il cielo sopra di te.',
      'Qualcosa che hai mangiato oggi.', 'Il tuo angolo preferito di casa.', 'Un dettaglio del tuo collo.', 'La tua tazza o il tuo bicchiere.', 'Una luce che ti piace.',
      'Qualcosa di vecchio che conservi.', 'I tuoi occhi.', 'Il tuo letto, così com\'è.', 'Un\'ombra.', 'Qualcosa di blu.',
      'La tua spalla.', 'Un oggetto che vorresti regalarmi.', 'Cosa vedi abbassando lo sguardo.', 'Una scritta che hai incontrato oggi.', 'Il tuo profilo.',
      'Qualcosa che profuma.', 'Il tuo riflesso, ovunque sia.', 'Un posto dove vorresti baciarmi.', 'La tua schiena.', 'Qualcosa di caldo.',
      'Il primo oggetto a portata di mano.', 'Un fiore, una pianta, una foglia.', 'La tua strada.', 'Qualcosa di trasparente.', 'Il tuo ombelico.',
      'Un dettaglio di quello che indossi.', 'Il tuo piede nudo.', 'Il tuo caffè.', 'Una cosa che ti fa ridere.', 'Qualcosa di dorato.',
      'Il tuo viso al risveglio.', 'Un libro o una pagina.', 'Qualcosa di bagnato.', 'Il tuo tatuaggio, un neo o un segno tuo.', 'La tua tasca svuotata.',
      'Un orologio.', 'Qualcosa a forma di cuore, anche per caso.', 'La tua faccia buffa.', 'Il tuo polso.', 'Un posto dove sei stato felice.',
      'Qualcosa di nero.', 'Il tuo cuscino.', 'Un dettaglio piccante, a tua scelta.', 'La cosa più bella intorno a te.', 'Qualcosa di dolce.',
      'La tua bocca che morde qualcosa.', 'Un\'ora precisa: le 22:22.', 'Qualcosa di geometrico.', 'Il tuo sguardo in camera, serio.', 'Una cosa che vorresti fare con me.',
      'Le tue gambe.', 'Una finestra di notte.', 'Il tuo bagno, uno specchio, il vapore.', 'Qualcosa di nuovo.', 'La tua mano che tiene qualcosa.',
      'Una cosa che ti rappresenta.', 'Qualcosa di verde.', 'Il tuo sorriso con gli occhi.', 'La tua pelle da vicino.', 'Un dettaglio che solo io capirei.',
    ],
  },
  orario: {
    emoji: '⏰', name: 'Messaggio a orario', pre: '',
    rule: 'Scrivi adesso, arriva quando scegli tu. Fino a quell\'ora lo vedi solo tu e puoi annullarlo.',
    items: [
      'Buongiorno. Sei il primo pensiero di oggi.',
      'Pausa caffè. Lo sto bevendo pensando a te.',
      'In questo momento ti sto immaginando.',
      'Ricordati di respirare. E di me.',
      'Stasera ti voglio. Fine del messaggio.',
      'Ti ho scritto questo ore fa. Ti pensavo già allora.',
      'Se stai leggendo, sorridi. Ordine.',
      'Sotto le coperte manca qualcuno.',
      'Buonanotte. Sognami bene.',
      'Indovina a cosa sto pensando. Suggerimento: a te, con pochi vestiti addosso.',
      'Hai una faccia bellissima quando leggi i miei messaggi.',
      'Messaggio programmato per farti battere il cuore. Funziona?',
      'Sto contando le ore.',
      'Questa giornata ha un difetto: non ci sei.',
      'Ti mando un bacio. Dove lo decidi tu.',
      'Ho voglia della tua voce.',
      'Promemoria: ti appartengo.',
      'Fra poco ti chiamo. O forse no. Tienimi un posto.',
      'Ho appena immaginato le tue mani.',
      'Se fossi lì adesso, non ti lascerei finire niente.',
    ],
  },
};
const og = { day: null, carta: null, foto: null, sched: [], open: false };
const ogDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
// il mazzo di oggi: i vostri mazzi (tutti insieme) se ce ne sono, altrimenti lo standard
function ogDeck(kind) {
  const mine = ser.decks.filter(d => d.kind === kind).flatMap(d => d.items);
  return mine.length ? mine : OGGI[kind].items;
}
function ogPick(kind, day) {
  const items = ogDeck(kind), n = Math.floor(Date.parse(day + 'T12:00:00Z') / 864e5);
  return items[(n * (kind === 'foto' ? 7919 : 104729)) % items.length];
}
async function oggiOpen() {
  $('#menu').hidden = true;
  input.blur();
  show('s-oggi');
  og.open = true;
  $('#oggi-box').innerHTML = '<p class="lists-empty">Carico…</p>';
  try {
    await ensureAuth();
    await serLoad().catch(() => {});
    og.day = ogDay();
    const [c, f] = await Promise.all([
      sb.rpc('day_get', { p_brain: state.brain.id, p_day: og.day, p_kind: 'carta', p_prompt: ogPick('carta', og.day) }),
      sb.rpc('day_get', { p_brain: state.brain.id, p_day: og.day, p_kind: 'foto', p_prompt: ogPick('foto', og.day) }),
    ]);
    if (c.error) throw c.error;
    if (f.error) throw f.error;
    og.carta = c.data; og.foto = f.data;
  } catch (e) { console.error(e); $('#oggi-box').innerHTML = '<p class="lists-empty">Non caricato: ' + errIt(e) + '</p>'; return; }
  oggiRender();
}
function ogSection(cls, title) {
  const s = document.createElement('section');
  s.className = 'og-sec ' + cls;
  s.innerHTML = '<h3></h3>';
  s.querySelector('h3').textContent = title;
  return s;
}
function oggiRender() {
  const box = $('#oggi-box');
  box.replaceChildren();
  box.append(attSection());
  // carta del giorno
  const c = og.carta, sc = ogSection('og-carta', '🃏 Carta del giorno');
  sc.insertAdjacentHTML('beforeend', '<p class="og-prompt"></p>');
  sc.querySelector('.og-prompt').textContent = c.prompt;
  const answerForm = (prev) => {
    sc.querySelector('.og-ans.mine')?.remove();
    sc.querySelector('.og-prompt').insertAdjacentHTML('afterend', `<form class="og-form"><textarea maxlength="1000" rows="3" placeholder="La tua risposta…"></textarea><div class="og-row">${prev != null ? '<button type="button" class="og-cancel">Annulla</button>' : ''}<button>${prev != null ? 'Salva' : 'Rispondi'}</button></div></form>`);
    const f = sc.querySelector('form'), ta = f.querySelector('textarea');
    if (prev != null) { ta.value = prev; setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0); }
    const cn = f.querySelector('.og-cancel'); if (cn) cn.onclick = () => oggiRender();
    f.onsubmit = async e => {
      e.preventDefault();
      const t = ta.value.trim();
      if (!t) return;
      if (prev != null && t === prev.trim()) return oggiRender();
      e.submitter && (e.submitter.disabled = true);
      const { data, error } = await sb.rpc('day_answer', { p_brain: state.brain.id, p_day: og.day, p_kind: 'carta', p_text: t, p_photo: null });
      if (error) {
        if (e.submitter) e.submitter.disabled = false;
        if (/MODIFICA_CHIUSA/.test(error.message || '')) { note('L\'altra metà ha appena risposto: la tua resta com\'era'); return ogRefresh(); }
        return note('Non salvata: ' + errIt(error));
      }
      og.carta = data; ogPing(); oggiRender();
    };
  };
  if (c.mine) {
    sc.insertAdjacentHTML('beforeend', '<div class="og-ans mine"><em>Tu</em><p></p></div>');
    sc.querySelector('.og-ans.mine p').textContent = c.mine.text || '—';
    if (!c.other_done) {
      sc.querySelector('.og-ans.mine').insertAdjacentHTML('beforeend', '<button type="button" class="og-edit">✎ Modifica · finché l\'altra metà non risponde</button>');
      sc.querySelector('.og-edit').onclick = () => answerForm(c.mine.text || '');
    }
  } else answerForm(null);
  if (c.other) {
    sc.insertAdjacentHTML('beforeend', '<div class="og-ans other"><em>L\'altra metà</em><p></p></div>');
    sc.querySelector('.og-ans.other p').textContent = c.other.text || '—';
  } else sc.insertAdjacentHTML('beforeend', `<p class="og-wait">${c.other_done ? 'L\'altra metà ha già risposto: rispondi per scoprirlo.' : c.mine ? 'L\'altra metà non ha ancora risposto.' : 'L\'altra metà non ha ancora risposto.'}</p>`);
  box.append(sc);
  // caccia alla foto
  const f = og.foto, sf = ogSection('og-foto', '📸 Caccia alla foto');
  sf.insertAdjacentHTML('beforeend', '<p class="og-prompt"></p><div class="og-pics"></div>');
  sf.querySelector('.og-prompt').textContent = f.prompt;
  const pics = sf.querySelector('.og-pics');
  const pic = (who, path) => {
    const d = document.createElement('figure');
    d.innerHTML = '<img alt=""><figcaption></figcaption>';
    d.querySelector('figcaption').textContent = who;
    const mine = who === 'Tu';
    const id = `og-foto-${og.day}-${mine ? state.side : (state.side === 'a' ? 'b' : 'a')}`;
    signedUrl(path).then(u => { if (u) { const im = d.querySelector('img'); im.src = u; im.onclick = () => {
      const done = arc.saved.has(id);
      openViewer(u, () => ogSavePic(u, id, mine), false, { label: done ? '★ Già nei salvati' : '★ Salva nei preferiti' });
    }; } });
    pics.append(d);
  };
  if (f.mine?.photo) pic('Tu', f.mine.photo);
  if (f.other?.photo) pic('L\'altra metà', f.other.photo);
  // si può cambiare la propria foto finché l'altra metà non ha mandato la sua
  if (!f.mine?.photo || !f.other_done) {
    const prev = f.mine?.photo || null;
    sf.insertAdjacentHTML('beforeend', `<label class="og-shot">${prev ? '✎ Cambia foto · finché l\'altra metà non manda la sua' : 'Scatta o scegli la foto'}<input type="file" accept="image/*" hidden></label>`);
    if (prev) sf.querySelector('.og-shot').classList.add('edit');
    sf.querySelector('input').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      note('Carico la foto…');
      let path = null;
      try {
        path = await dicePutPhoto(file);
        const { data, error } = await sb.rpc('day_answer', { p_brain: state.brain.id, p_day: og.day, p_kind: 'foto', p_text: '', p_photo: path });
        if (error) throw error;
        if (prev && prev !== path) sb.storage.from('files').remove([prev]).catch(() => {});
        og.foto = data; ogPing(); oggiRender();
      } catch (err) {
        console.error(err);
        if (path) sb.storage.from('files').remove([path]).catch(() => {});
        if (/MODIFICA_CHIUSA/.test(err?.message || '')) { note('L\'altra metà ha appena mandato la sua: la tua resta com\'era'); return ogRefresh(); }
        note('Foto non caricata: ' + errIt(err));
      }
    };
  }
  if (!f.other) sf.insertAdjacentHTML('beforeend', `<p class="og-wait">${f.other_done ? 'L\'altra metà ha già mandato la sua: manda la tua per vederla.' : 'L\'altra metà non ha ancora mandato la sua.'}</p>`);
  box.append(sf);
}
// salvare una foto della Caccia tra i preferiti (★ Salvati dell'archivio), con il tema del giorno
async function ogSavePic(url, id, mine) {
  if (arc.saved.has(id)) return note('È già tra i salvati');
  try {
    const blob = await (await fetch(url)).blob();
    await arcPut({
      id, brain_id: state.brain.id, created_at: new Date(og.day + 'T12:00:00').toISOString(), mine, body: null, gif_url: null,
      file_name: `caccia-${og.day}-${mine ? 'mia' : 'sua'}.jpg`, file_type: blob.type || 'image/jpeg', file_size: blob.size,
      quote: '📸 ' + (og.foto?.prompt || 'Caccia alla foto'), data: await blob.arrayBuffer(),
    });
    $('#b-view-save').textContent = '★ Salvata';
  } catch (e) { console.error(e); note('Non salvata: ' + errIt(e)); }
}
// all'altra metà, se ha la pagina aperta, la carta si aggiorna da sola
function ogRefresh() {
  Promise.all(['carta', 'foto'].map(k => sb.rpc('day_get', { p_brain: state.brain.id, p_day: og.day, p_kind: k, p_prompt: ogPick(k, og.day) })))
    .then(([c, f]) => { if (c.data) og.carta = c.data; if (f.data) og.foto = f.data; oggiRender(); }).catch(() => oggiRender());
}
function ogPing() { state.channel?.send({ type: 'broadcast', event: 'oggi', payload: { side: state.side } }).catch(() => {}); }
function ogRemote(p) {
  if (!p || p.side === state.side || !og.open || !$('#s-oggi').classList.contains('active')) return;
  Promise.all(['carta', 'foto'].map(k => sb.rpc('day_get', { p_brain: state.brain.id, p_day: og.day, p_kind: k, p_prompt: ogPick(k, og.day) })))
    .then(([c, f]) => { if (c.data) og.carta = c.data; if (f.data) og.foto = f.data; oggiRender(); }).catch(console.error);
}
$('#b-oggi').onclick = e => { e.stopPropagation(); oggiOpen(); };
$('#b-oggi-back').onclick = () => { og.open = false; openChat(); };
$('#b-oggi-edit').onclick = () => pickMenu('Personalizza', [
  ['🃏 Carte del giorno', () => serDecksMenu('carta', oggiOpen)],
  ['📸 Temi delle foto', () => serDecksMenu('foto', oggiOpen)],
  ['Annulla', null, 'dim'],
]);

/* ---- Barattolo e quiz di coppia: idee e domande standard; i vostri mazzi in drink_decks (kind jar, quiz) */
Object.assign(OGGI, {
  jar: {
    emoji: '🫙', name: 'Barattolo', pre: '',
    rule: 'Riempi il barattolo per l\'altra metà con desideri, promesse e coupon. Lei ne pesca uno a sorpresa quando vuole, e tu dal suo.',
    items: [
      'Una cena cucinata da me, menù a tua scelta.',
      'Un massaggio di mezz\'ora, dove decidi tu.',
      'Una serata in cui scegli tutto tu: film, cibo, regole.',
      'Un buono per svegliarti con la colazione a letto.',
      'Una lettera scritta a mano, solo per te.',
      'Un\'ora di coccole senza telefono.',
      'Un vocale che ti leggo prima di dormire.',
      'Un bacio lungo un minuto, la prossima volta che ci vediamo.',
      'Un "sì" a una cosa che mi chiedi, senza discutere.',
      'Una foto che sceglierai tu, quando vuoi.',
      'Un weekend fuori organizzato da me.',
      'Un ballo lento in cucina.',
      'Una doccia insieme, senza fretta.',
      'Una notte in cui comandi tu.',
      'Un completo nuovo scelto da te, indossato per te.',
      'Un pomeriggio a fare quello che ami tu.',
      'Una passeggiata al tramonto mano nella mano.',
      'Il bucato o i piatti: li faccio io per una settimana.',
      'Un appuntamento come la prima volta, con tutto il batticuore.',
      'Un massaggio ai piedi, quando lo chiedi.',
      'Una playlist fatta solo per te.',
      'Una giornata intera senza lamentele.',
      'Un regalo a sorpresa, entro un mese.',
      'Una videochiamata a orario inaspettato, solo per dirti una cosa.',
      'Una fantasia raccontata a voce, la tua preferita.',
      'Un picnic, anche sul pavimento di casa.',
      'Una sera di giochi da bere, con i pegni scelti da te.',
      'Una carezza sulla schiena finché non ti addormenti.',
      'Un "ti chiedo scusa" valido anche quando ho ragione.',
      'Un posto nuovo dove andare insieme, lo scegli tu.',
      'Dieci complimenti di fila, guardandoti negli occhi.',
      'Una serata in cui ti preparo il bagno.',
      'Un selfie insieme per ogni stanza della casa.',
      'Un risveglio con i baci.',
      'Un giro in macchina senza meta, con la tua musica.',
      'Una notte di film horror: ti stringo io.',
      'Una mattina in cui non metti la sveglia, ci penso io.',
      'Un cocktail preparato da me, con nome inventato per te.',
      'Un\'istantanea scelta da te, quando vuoi.',
      'Un abbraccio lungo finché non dici basta.',
    ],
  },
  quiz: {
    emoji: '❓', name: 'Quiz di coppia', pre: '',
    rule: 'Otto domande pescate a caso. Rispondi per te e prova a indovinare cosa risponderà l\'altra metà. Alla fine vedete quanto vi conoscete.',
    note: 'Una domanda per riga, poi le risposte separate da |  Esempio: Mare o montagna?|Mare|Montagna',
    items: [
      'Mare o montagna?|Mare|Montagna',
      'Colazione dolce o salata?|Dolce|Salata',
      'Serata ideale?|Divano e film|Cena fuori|Festa con amici',
      'Caffè o tè?|Caffè|Tè|Nessuno dei due',
      'Luce accesa o spenta?|Accesa|Spenta|Una lampada',
      'Mattiniero o nottambulo?|Mattiniero|Nottambulo',
      'Il regalo più gradito?|Un oggetto|Un viaggio|Un\'esperienza|Una lettera',
      'Doccia o vasca?|Doccia|Vasca',
      'Cosa ti attrae per primo?|Gli occhi|Il sorriso|La voce|Le mani',
      'In vacanza preferisci?|Città d\'arte|Spiaggia|Natura e silenzio',
      'Musica in macchina?|A tutto volume|Bassa|Silenzio',
      'Più romantico o più passionale?|Romantico|Passionale|Dipende dalla sera',
      'Il momento migliore per fare l\'amore?|Mattina|Pomeriggio|Notte',
      'Gelosia: quanto?|Per niente|Un pochino|Parecchio',
      'Pizza preferita?|Margherita|Diavola|Capricciosa|Bianca',
      'Film preferito per una serata insieme?|Commedia|Thriller|Romantico|Horror',
      'Pigiama o niente?|Pigiama|Niente|Una maglietta',
      'Messaggi o vocali?|Messaggi|Vocali|Chiamate',
      'Coccole: quante?|Sempre|Ogni tanto|Solo a letto',
      'Cosa trovi più sexy dell\'altra metà?|La voce|Lo sguardo|Le mani|Il profumo',
      'Weekend ideale?|Tutto a letto|In giro|Con gli amici',
      'Cane o gatto?|Cane|Gatto|Nessuno',
      'Dolce preferito?|Tiramisù|Gelato|Cioccolato|Frutta',
      'Il posto più audace in cui lo faresti?|In macchina|All\'aperto|In un hotel di lusso|A casa e basta',
      'Vino, birra o cocktail?|Vino|Birra|Cocktail|Analcolico',
      'Come ti piace essere svegliato?|Con un bacio|Col caffè|Lasciami dormire',
      'Estate o inverno?|Estate|Inverno',
      'Quale tra questi ti farebbe più piacere stasera?|Un massaggio|Una cena|Una sorpresa piccante',
      'Lingerie preferita?|Nera|Rossa|Bianca|Nessuna',
      'Viaggio dei sogni?|Giappone|Islanda|Caraibi|New York',
      'Film o serie?|Film|Serie',
      'Bacio preferito?|Lento|Rubato|Sul collo',
      'Quanto tempo resisteresti senza vederci?|Una settimana|Un mese|Nemmeno un giorno',
      'Il tuo superpotere ideale?|Volare|Teletrasporto|Leggere nel pensiero|Fermare il tempo',
      'Prima uscita: dove saresti andato?|Cena|Aperitivo|Passeggiata|Cinema',
      'Cosa ti fa ridere di più?|Le battute|Le figuracce|I video stupidi',
      'La parte del corpo che preferisci dell\'altra metà?|Gli occhi|La bocca|La schiena|Le gambe',
      'Sushi o carbonara?|Sushi|Carbonara',
      'Hai mai pensato all\'altra metà in un momento poco adatto?|Sì, spesso|A volte|Mai, giuro',
      'Prima cosa che fai la mattina?|Guardo il telefono|Caffè|Doccia|Resto a letto',
      'Il tuo modo di dire "ti voglio"?|Con le parole|Con uno sguardo|Con le mani',
      'In discoteca o in un locale tranquillo?|Discoteca|Locale tranquillo|A casa',
      'Il tuo profumo preferito sulla pelle dell\'altra metà?|Il suo naturale|Un profumo|Il bagnoschiuma',
      'Cosa non sopporti al mattino?|Il rumore|La luce|Chi parla troppo',
      'Una sorpresa ideale?|Un biglietto nascosto|Un viaggio|Una cena|Un regalo',
      'Ti piace essere guardato mentre ti spogli?|Sì|No|Dipende',
      'Quanto dormi idealmente?|Meno di 7 ore|7-8 ore|Più di 9 ore',
      'Fantasia: ruolo o sorpresa?|Gioco di ruolo|Sorpresa|Nessuna delle due',
    ],
  },
});
// mazzo in uso: i vostri (uniti) se ci sono, altrimenti lo standard
const deckItems = kind => { const mine = ser.decks.filter(d => d.kind === kind).flatMap(d => d.items); return mine.length ? mine : OGGI[kind].items; };

/* ---- 🫙 Barattolo */
async function jarOpen() {
  input.blur();
  const ov = diceOv();
  const close = () => { ov.hidden = true; ov.innerHTML = ''; };
  ov.innerHTML = '<button class="dice-x" aria-label="Chiudi">✕</button><div class="dice-in jar"><h2>🫙 Barattolo</h2><p class="dice-sub">Carico…</p></div>';
  ov.hidden = false;
  ov.querySelector('.dice-x').onclick = close;
  let cnt, mine;
  try {
    await ensureAuth();
    await serLoad().catch(() => {});
    const [c, m] = await Promise.all([
      sb.rpc('jar_count', { p_brain: state.brain.id }),
      sb.from('jar_items').select('*').eq('brain_id', state.brain.id).is('drawn_at', null).order('created_at'),
    ]);
    if (c.error) throw c.error;
    if (m.error) throw m.error;
    cnt = c.data || { for_me: 0, mine: 0 }; mine = m.data || [];
  } catch (e) { console.error(e); return note('Barattolo non disponibile: ' + errIt(e)); }
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in jar">
      <h2>🫙 Barattolo</h2>
      <div class="jar-draw"><div class="jar-pot">🫙<b></b></div><p class="dice-sub"></p><button class="dice-take jar-go">Pesca un bigliettino</button><div class="dice-prize jar-res" hidden><em>Hai pescato</em><b></b></div></div>
      <div class="jar-mine">
        <h3>Il tuo barattolo per l'altra metà</h3>
        <p class="dice-note"></p>
        <form class="jar-add"><textarea maxlength="300" rows="2" placeholder="Un desiderio, una promessa, un coupon…"></textarea>
          <div class="og-chips"><button type="button" class="jar-idea">✨ Un'idea</button><button type="button" class="jar-edit">✎ Le idee</button></div>
          <button class="dice-take">Metti nel barattolo</button></form>
        <ul class="jar-list"></ul>
      </div>
    </div>`;
  ov.querySelector('.dice-x').onclick = close;
  const paint = () => {
    ov.querySelector('.jar-pot b').textContent = cnt.for_me;
    ov.querySelector('.jar-draw .dice-sub').textContent = cnt.for_me
      ? (cnt.for_me === 1 ? 'C\'è un bigliettino' : 'Ci sono ' + cnt.for_me + ' bigliettini') + ' che l\'altra metà ha preparato per te.'
      : 'Il barattolo che ti ha preparato l\'altra metà è vuoto, per ora.';
    ov.querySelector('.jar-go').hidden = !cnt.for_me;
    ov.querySelector('.jar-mine .dice-note').textContent = mine.length
      ? 'Ci sono ' + mine.length + ' bigliettini ancora da pescare. Lei vede solo quanti sono, mai cosa c\'è scritto.'
      : 'Vuoto. Scrivi qualcosa che le farà piacere pescare.';
    const ul = ov.querySelector('.jar-list');
    ul.replaceChildren(...mine.map(x => {
      const li = document.createElement('li');
      li.innerHTML = '<span></span><button aria-label="Togli">✕</button>';
      li.querySelector('span').textContent = x.text;
      li.querySelector('button').onclick = async () => {
        const { error } = await sb.from('jar_items').delete().eq('id', x.id);
        if (error) return note('Non tolto: ' + errIt(error));
        mine = mine.filter(y => y !== x); cnt.mine = mine.length; paint();
      };
      return li;
    }));
  };
  paint();
  ov.querySelector('.jar-go').onclick = async e => {
    e.target.disabled = true;
    const pot = ov.querySelector('.jar-pot');
    pot.classList.add('shake');
    navigator.vibrate?.([15, 40, 15, 40, 15]);
    try {
      const [{ data, error }] = await Promise.all([sb.rpc('jar_draw', { p_brain: state.brain.id }), new Promise(r => setTimeout(r, 1100))]);
      if (error) throw error;
      pot.classList.remove('shake');
      if (!data) { cnt.for_me = 0; paint(); return; }
      cnt.for_me = Math.max(0, cnt.for_me - 1);
      paint();
      const res = ov.querySelector('.jar-res');
      res.querySelector('b').textContent = data.text;
      res.hidden = false;
      ov.querySelector('.jar-go').hidden = true;
    } catch (err) { console.error(err); pot.classList.remove('shake'); e.target.disabled = false; note('Non riuscito: ' + errIt(err)); }
  };
  const ta = ov.querySelector('.jar-add textarea');
  ov.querySelector('.jar-idea').onclick = () => { const it = deckItems('jar'); ta.value = it[Math.floor(Math.random() * it.length)]; };
  ov.querySelector('.jar-edit').onclick = () => serDecksMenu('jar', jarOpen);
  ov.querySelector('.jar-add').onsubmit = async e => {
    e.preventDefault();
    const t = ta.value.trim().slice(0, 300);
    if (!t) return ta.focus();
    const { data, error } = await sb.from('jar_items').insert({ brain_id: state.brain.id, side: state.side, text: t }).select();
    if (error) return note('Non aggiunto: ' + errIt(error));
    ta.value = '';
    mine.push(...(data || [])); cnt.mine = mine.length; paint();
    note('Nel barattolo');
  };
}

/* ---- ❓ Quiz di coppia */
const quizInvite = m => m?.game?.k === 'quiz' && !m.game.of;
const quizDone = id => [...state.messages.values()].filter(x => x.game?.k === 'quiz' && x.game.of === id && !isExpired(x));
function quizParse(line) {
  const p = String(line).split('|').map(x => x.trim()).filter(Boolean);
  return p.length >= 3 ? { q: p[0].slice(0, 200), o: p.slice(1, 5).map(x => x.slice(0, 80)) } : null;
}
function quizCard(m) {
  const c = document.createElement('div');
  c.className = 'dice-card';
  c.setAttribute('role', 'button');
  c.innerHTML = '<b>❓ Quiz di coppia</b><span></span>';
  c.onclick = () => { const cur = state.messages.get(m.id); if (cur) quizOpen(cur); };
  return c;
}
function quizCardPaint(el, m) {
  const c = el.querySelector('.dice-card');
  if (!c) return;
  const d = quizDone(m.id), me = d.some(isMine), other = d.some(x => !isMine(x));
  c.querySelector('span').textContent = me && other ? 'Avete risposto tutti e due · tocca per il risultato'
    : me ? 'Hai risposto · aspetta l\'altra metà' : other ? 'L\'altra metà ha risposto · tocca a te' : 'Rispondi per te e indovina l\'altra metà';
}
function quizStart() {
  pickMenu('Quiz di coppia: otto domande. Rispondi per te e indovina cosa risponderà l\'altra metà.', [
    ['Comincia', async () => {
      try {
        await ensureAuth();
        await serLoad().catch(() => {});
        const pool = serShuffle(deckItems('quiz').map(quizParse).filter(Boolean)).slice(0, 8);
        if (pool.length < 3) return note('Servono almeno 3 domande valide nel mazzo');
        const { data: r, error } = await sb.rpc('quiz_create', { p_brain: state.brain.id, p_qs: pool });
        if (error) throw error;
        const msg = await diceMsg({ body: '❓ Quiz di coppia: quanto mi conosci?', game: { k: 'quiz', r } });
        quizOpen(msg);
      } catch (err) { console.error(err); note('Non riuscito: ' + errIt(err)); }
    }],
    ['✎ Le domande', () => serDecksMenu('quiz', () => {})],
    ['Annulla', null, 'dim'],
  ]);
}
async function quizOpen(m) {
  input.blur();
  let v;
  try { const r = await sb.rpc('quiz_view', { p_round: m.game.r }); if (r.error) throw r.error; v = r.data; }
  catch (e) { return note('Quiz non disponibile: ' + errIt(e)); }
  const ov = diceOv();
  const close = () => { ov.hidden = true; ov.innerHTML = ''; };
  const shell = inner => {
    ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button><div class="dice-in yn quiz">${inner}</div>`;
    ov.querySelector('.dice-x').onclick = close;
    ov.hidden = false;
  };
  const qs = v.qs || [];
  if (v.mine) {
    if (!v.other) return shell('<h2>❓ Quiz di coppia</h2><p class="dice-sub">Hai già risposto. Quando risponde anche l\'altra metà, qui trovi il risultato.</p>');
    const me = v.mine, ot = v.other;
    const mine = qs.reduce((n, _, k) => n + (me.guess[k] === ot.self[k] ? 1 : 0), 0);
    const hers = qs.reduce((n, _, k) => n + (ot.guess[k] === me.self[k] ? 1 : 0), 0);
    const same = qs.reduce((n, _, k) => n + (me.self[k] === ot.self[k] ? 1 : 0), 0);
    shell(`<h2>❓ Risultato</h2><div class="quiz-score"><div><b>${mine}/${qs.length}</b><span>hai indovinato tu</span></div><div><b>${hers}/${qs.length}</b><span>ha indovinato l'altra metà</span></div></div>
      <p class="dice-sub"></p><ol class="quiz-res"></ol>`);
    ov.querySelector('.dice-sub').textContent = same === qs.length ? 'Avete risposto uguale a tutto. Inquietante.' : same === 0 ? 'Nessuna risposta uguale: opposti che si attraggono.' : 'Avete risposto uguale a ' + same + ' domande su ' + qs.length + '.';
    ov.querySelector('.quiz-res').replaceChildren(...qs.map((q, k) => {
      const li = document.createElement('li');
      li.innerHTML = '<b></b><span class="a"></span><span class="b"></span>';
      li.querySelector('b').textContent = q.q;
      li.querySelector('.a').textContent = 'Tu: ' + (q.o[me.self[k]] ?? '—') + (me.guess[k] === ot.self[k] ? '  ·  l\'hai indovinata ✓' : '  ·  avevi detto ' + (q.o[me.guess[k]] ?? '—'));
      li.querySelector('.b').textContent = 'L\'altra metà: ' + (q.o[ot.self[k]] ?? '—') + (ot.guess[k] === me.self[k] ? '  ·  ti ha indovinato ✓' : '  ·  pensava ' + (q.o[ot.guess[k]] ?? '—'));
      return li;
    }));
    return;
  }
  const self = [], guess = [];
  let k = 0, phase = 'self';
  const step = () => {
    if (k >= qs.length) return finish();
    const q = qs[k];
    shell(`<p class="dice-sub yn-prog">${k + 1} di ${qs.length} · ${phase === 'self' ? 'rispondi per te' : 'cosa risponderà l\'altra metà?'}</p>
      <div class="yn-card"><b></b></div><div class="quiz-opts"></div>`);
    ov.querySelector('.yn-card b').textContent = q.q;
    ov.querySelector('.quiz-opts').replaceChildren(...q.o.map((o, i) => {
      const b = document.createElement('button');
      b.textContent = o;
      b.className = phase === 'self' ? 's' : 'g';
      b.onclick = () => {
        navigator.vibrate?.(8);
        if (phase === 'self') { self[k] = i; phase = 'guess'; }
        else { guess[k] = i; phase = 'self'; k++; }
        step();
      };
      return b;
    }));
  };
  const finish = async () => {
    shell('<h2>❓ Fatto</h2><p class="dice-sub">Mando le risposte…</p>');
    try {
      const { error } = await sb.rpc('quiz_answer', { p_round: m.game.r, p_self: self, p_guess: guess });
      if (error) throw error;
      const after = (await sb.rpc('quiz_view', { p_round: m.game.r })).data || {};
      await diceMsg({ body: after.other ? '❓ Abbiamo risposto tutti e due: tocca il quiz per vedere il risultato.' : '❓ Ho risposto al quiz. Tocca a te.', game: { k: 'quiz', of: m.id, act: 'done' }, reply_to: m.id });
      close();
      quizOpen(m);
    } catch (err) { console.error(err); note('Non riuscito: ' + errIt(err)); close(); }
  };
  step();
}

boot();
/* ---- 🎬 Cinema: il film lo guarda ciascuno sul suo schermo, l'app tiene il ritmo comune.
   Tutto passa dal canale in tempo reale (evento 'cine'), niente sul database. */
OGGI.cine = {
  emoji: '🎬', name: 'Cinema · frasi veloci', pre: '',
  rule: 'Frasi da mandare durante il film: compaiono sullo schermo dell\'altra metà.',
  items: [
    'Che scena!', 'Abbracciami.', 'Non ci posso credere.', 'Lo sapevo!', 'Ho paura.', 'Rifacciamolo noi.',
    'Questo lo voglio.', 'Che noia…', 'Piango.', 'Vieni qui.', 'Guarda che faccia.', 'Bacio.',
    'Ti somiglia.', 'Che musica.', 'Stop, popcorn.', 'Questa la rivediamo.', 'Ti penso.', 'Ok, ora ho caldo.',
  ],
};
const CINE_EMO = ['😂', '🔥', '😱', '😍', '💋', '😢', '😴', '🍿'];
const cine = { open: false, here: false, title: '', mark: null, other: null, cd: null, wake: null };
function cineSend(t, extra = {}) { state.channel?.send({ type: 'broadcast', event: 'cine', payload: { t, side: state.side, ...extra } }).catch(() => {}); }
async function cineWake(on) {
  try {
    if (on && 'wakeLock' in navigator && !cine.wake) cine.wake = await navigator.wakeLock.request('screen');
    if (!on && cine.wake) { await cine.wake.release(); cine.wake = null; }
  } catch { /* non supportato */ }
}
function cineOpen() {
  input.blur();
  const cur = $('#dice');
  if (cine.open && cur?.querySelector('.cine')) { cur.hidden = false; cineSend('hello'); return; }
  serLoad().catch(() => {});
  const ov = diceOv();
  cine.open = true; cine.here = false; cine.mark = null; cine.other = null;
  ov.innerHTML = `<button class="dice-x" aria-label="Chiudi">✕</button>
    <div class="dice-in cine">
      <div class="ser-head"><span></span><span class="ser-callbar"></span></div>
      <h2>🎬 Cinema</h2>
      <p class="cine-who"></p>
      <button class="dice-leave cine-inv">Invita l'altra metà in sala</button>
      <input class="cine-title" maxlength="80" placeholder="Cosa guardate stasera?" autocomplete="off">
      <div class="cine-big"><button class="dice-take cine-go">▶ Partenza insieme</button><button class="dice-leave cine-pause">⏸ Pausa</button></div>
      <div class="cine-emo"></div>
      <div class="cine-say"><select class="cine-ph"></select><button class="cine-ph-go">Manda</button><button class="cine-ph-edit" aria-label="Personalizza le frasi">✎</button></div>
      <details class="cine-sync"><summary>⏱ Riallinea il film</summary>
        <p class="dice-note">Mettete in pausa tutti e due, poi scrivete il minuto esatto a cui siete arrivati.</p>
        <div class="cine-mark"><input class="cine-mm" inputmode="numeric" maxlength="3" placeholder="min"><b>:</b><input class="cine-ss" inputmode="numeric" maxlength="2" placeholder="sec"><button class="cine-mark-go">Invia</button></div>
        <p class="cine-diff"></p>
      </details>
      <p class="dice-note">Il film guardatelo su TV, computer o tablet: il telefono fa da telecomando in comune. Lo schermo resta acceso finché sei qui.</p>
      <div class="cine-cd" hidden></div>
    </div>`;
  ov.hidden = false;
  const close = () => { cine.open = false; cineSend('bye'); cineWake(false); clearInterval(cine.cd); ov.hidden = true; ov.innerHTML = ''; };
  ov.querySelector('.dice-x').onclick = close;
  const hide = () => { ov.hidden = true; };
  const cb = ov.querySelector('.ser-callbar');
  if (typeof callOn === 'function' && callOn()) {
    const b = document.createElement('button'); b.textContent = '((·)) Chiamata'; b.onclick = hide; cb.append(b);
  } else {
    [['📞', false], ['📹', true]].forEach(([lab, vid]) => {
      const b = document.createElement('button'); b.textContent = lab; b.setAttribute('aria-label', vid ? 'Videochiama' : 'Chiama');
      b.onclick = () => { hide(); callStart(vid); };
      cb.append(b);
    });
  }
  ov.querySelector('.cine-inv').onclick = async e => {
    e.target.disabled = true;
    try {
      await diceMsg({ body: '🎬 Cinema' + (cine.title ? ': ' + cine.title : '') + '. Entra in sala.', game: { k: 'cine' } });
      note('Invito mandato');
    } catch (err) { e.target.disabled = false; note('Non riuscito: ' + errIt(err)); }
  };
  const title = ov.querySelector('.cine-title');
  title.value = cine.title;
  title.onchange = () => { cine.title = title.value.trim(); cineSend('title', { title: cine.title }); };
  ov.querySelector('.cine-go').onclick = () => { const at = Date.now() + 4200; cineSend('go', { at }); cineCount(at, 'PLAY'); };
  ov.querySelector('.cine-pause').onclick = () => { cineSend('pause'); cinePause(state.side); };
  ov.querySelector('.cine-emo').replaceChildren(...CINE_EMO.map(e => {
    const b = document.createElement('button'); b.textContent = e;
    b.onclick = () => { cineSend('emo', { e }); cineFloat(e, false); navigator.vibrate?.(6); };
    return b;
  }));
  const fillPh = () => {
    const sel = ov.querySelector('.cine-ph');
    if (!sel) return;
    sel.replaceChildren(...deckItems('cine').map(p => { const o = document.createElement('option'); o.textContent = p; return o; }));
  };
  fillPh();
  ov.querySelector('.cine-ph-go').onclick = () => { const t = ov.querySelector('.cine-ph').value; if (t) { cineSend('say', { text: t }); cineFloat(t, false, true); } };
  ov.querySelector('.cine-ph-edit').onclick = () => serDecksMenu('cine', cineOpen);
  ov.querySelector('.cine-mark-go').onclick = () => {
    const mm = parseInt(ov.querySelector('.cine-mm').value || '0', 10), ss = parseInt(ov.querySelector('.cine-ss').value || '0', 10);
    if (isNaN(mm) || isNaN(ss) || ss > 59) return note('Scrivi minuti e secondi');
    cine.mark = mm * 60 + ss;
    cineSend('mark', { s: cine.mark });
    cineDiff();
  };
  cineSend('hello');
  cineWake(true);
  cinePaint();
}
function cinePaint() {
  const el = document.querySelector('.cine-who');
  if (el) el.textContent = cine.here ? 'L\'altra metà è in sala ✓' : 'L\'altra metà non è ancora in sala. Quando apre il Cinema lo vedi qui.';
}
function cineDiff() {
  const el = document.querySelector('.cine-diff');
  if (!el) return;
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  if (cine.mark == null) { el.textContent = cine.other != null ? 'L\'altra metà è a ' + fmt(cine.other) + '. Scrivi il tuo minuto.' : ''; return; }
  if (cine.other == null) { el.textContent = 'Tu sei a ' + fmt(cine.mark) + '. Aspetto il minuto dell\'altra metà…'; return; }
  const d = cine.mark - cine.other;
  el.textContent = Math.abs(d) <= 1 ? 'Siete allineati. Ripartite insieme con ▶.'
    : d > 0 ? 'Sei avanti di ' + d + ' secondi: torna indietro a ' + fmt(cine.other) + ', poi ▶ insieme.'
    : 'Sei indietro di ' + (-d) + ' secondi: vai avanti a ' + fmt(cine.other) + ', poi ▶ insieme.';
}
function cineCount(at, label) {
  const box = document.querySelector('.cine-cd');
  if (!box) return;
  clearInterval(cine.cd);
  box.hidden = false;
  const tick = () => {
    const left = Math.ceil((at - Date.now()) / 1000);
    if (left > 0) { box.textContent = left; navigator.vibrate?.(30); return; }
    box.textContent = label; navigator.vibrate?.([80, 40, 80]);
    clearInterval(cine.cd);
    setTimeout(() => { box.hidden = true; }, 1300);
  };
  tick();
  cine.cd = setInterval(tick, 250);
}
function cinePause(who) {
  const box = document.querySelector('.cine-cd');
  if (!box) return;
  clearInterval(cine.cd);
  box.hidden = false;
  box.innerHTML = '⏸ Pausa!<small></small>';
  box.querySelector('small').textContent = who === state.side ? 'Hai chiesto la pausa' : 'L\'altra metà ha chiesto la pausa';
  navigator.vibrate?.([120, 60, 120]);
  setTimeout(() => { if (box.querySelector('small')) box.hidden = true; }, 3500);
}
function cineFloat(text, theirs, phrase) {
  const ov = document.querySelector('.cine');
  if (!ov) return;
  const f = document.createElement('div');
  f.className = 'cine-float' + (theirs ? ' theirs' : '') + (phrase ? ' phrase' : '');
  f.textContent = text;
  f.style.left = (phrase ? 8 + Math.random() * 25 : 15 + Math.random() * 60) + '%';
  ov.append(f);
  setTimeout(() => f.remove(), 3200);
}
function cineRemote(p) {
  if (!p || p.side === state.side) return;
  if (p.t === 'hello') { cine.here = true; if (cine.open) { cineSend('here', { title: cine.title }); cinePaint(); } return; }
  if (p.t === 'here') { cine.here = true; if (p.title && !cine.title) { cine.title = p.title; const t = document.querySelector('.cine-title'); if (t) t.value = p.title; } cinePaint(); return; }
  if (p.t === 'bye') { cine.here = false; cinePaint(); return; }
  if (!cine.open) return;
  if (p.t === 'title') { cine.title = p.title || ''; const t = document.querySelector('.cine-title'); if (t) t.value = cine.title; }
  if (p.t === 'go') cineCount(p.at, 'PLAY');
  if (p.t === 'pause') cinePause(p.side);
  if (p.t === 'emo') { cineFloat(p.e, true); navigator.vibrate?.(10); }
  if (p.t === 'say') { cineFloat(p.text, true, true); navigator.vibrate?.(15); }
  if (p.t === 'mark') { cine.other = p.s; cineDiff(); }
}
document.addEventListener('visibilitychange', () => { if (cine.open && document.visibilityState === 'visible') cineWake(true); });
const cineInvite = m => m?.game?.k === 'cine';
function cineCard(m) {
  const c = document.createElement('div');
  c.className = 'dice-card';
  c.setAttribute('role', 'button');
  c.innerHTML = '<b>🎬 Cinema</b><span>Tocca per entrare in sala</span>';
  c.onclick = () => cineOpen();
  return c;
}
/* ---- ◐ Attimo: una volta al giorno, allo stesso minuto a sorpresa per tutti e due, si scatta.
   Aprendo l'app nella finestra, la fotocamera parte da sola: 3, 2, 1, foto. Niente seconde prove.
   Quando avete scattato entrambi, ognuno vede la foto dell'altro per 5 secondi, una volta sola.
   Le foto restano sul server per l'archivio di fine anno. */
const att = { st: null, busy: false, last: 0, skip: null, offered: null, wait: null };
const attSleep = ms => new Promise(r => setTimeout(r, ms));
// fake: sulla schermata finta (OFF) niente parte da solo, c'è solo il pulsante "snapshot"
function attCan(fake = false) {
  return !!state.brain?.half_b && !att.busy && !!state.disguised === fake && (fake || $('#lock').hidden)
    && !(typeof callOn === 'function' && callOn()) && document.visibilityState === 'visible';
}
async function attCheck(force) {
  const fake = !!state.disguised;
  if (!attCan(fake)) return;
  if (!force && Date.now() - att.last < 15000) return;
  att.last = Date.now();
  const { data, error } = await sb.rpc('attimo_state', { p_brain: state.brain.id });
  if (error) return console.error(error);
  att.st = data;
  if (fake) return attFakePaint(data);
  if (!data?.arrived || !attCan()) return;
  if (data.open && !data.mine && att.skip !== data.day) return attShoot();
  if (data.mine && data.other && !data.seen && att.offered !== data.day) {
    att.offered = data.day;
    pickMenu('◐ Anche l\'altra metà ha scattato il suo attimo. Lo guardi adesso? Resta 5 secondi, poi sparisce.', [
      ['Guarda', () => attPeekAlone()],
      ['Dopo', null, 'dim'],
    ]);
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(() => attCheck(true).catch(console.error), 900);
});
setInterval(() => attCheck(false).catch(console.error), 20000);
function attFakePaint(d) {
  const b = $('#fk-snap');
  if (!b || !state.disguised) return;
  const shoot = !!(d?.arrived && d.open && !d.mine), peek = !!(d?.arrived && d.mine && d.other && !d.seen);
  if (shoot && b.dataset.k !== 'shoot') fkLine(Date.now(), 'coordinator: snapshot richiesto su agent-01');
  if (peek && b.dataset.k !== 'peek') fkLine(Date.now(), 'sync-02: snapshot disponibile per il confronto');
  b.dataset.k = shoot ? 'shoot' : peek ? 'peek' : '';
  b.textContent = peek ? 'diff' : 'snap';
  b.hidden = !shoot && !peek;
}
$('#fk-snap').onclick = () => {
  const b = $('#fk-snap');
  b.hidden = true;
  if (b.dataset.k === 'shoot') attShoot(false, true);
  else if (b.dataset.k === 'peek') attPeekAlone(true);
  b.dataset.k = '';
};
function attRemote(p) {
  if (!p || p.side === state.side) return;
  if (att.wait) return att.wait();
  att.last = 0;
  attCheck(true).catch(console.error);
}

// testi della schermata: normali, o travestiti da diagnostica quando si scatta dalla schermata finta
const ATT_TX = {
  title: ['◐ Attimo', 'snapshot · agent-01'], skip: ['Salta', 'annulla'], close: ['Chiudi', 'chiudi'],
  ready: ['Quello che hai davanti, adesso.', 'acquisizione frame…'],
  saving: ['Salvo il tuo attimo…', 'upload snapshot…'],
  wait: ['Fatto. Aspetto l\'attimo dell\'altra metà', 'snapshot salvato · in attesa di sync-02'],
  waitTail: ['… Se chiudi, te lo propongo quando riapri.', ''],
  late: ['L\'altra metà non ha scattato in tempo. Il tuo attimo resta per l\'archivio.', 'sync-02: nessuno snapshot nella finestra. Confronto annullato.'],
  closed: ['Troppo tardi: l\'attimo di oggi si è chiuso.', 'finestra di acquisizione scaduta.'],
  theirs: ['Ecco il suo…', 'download snapshot sync-02…'], theirs2: ['L\'attimo dell\'altra metà', 'snapshot sync-02'],
  gone: ['Sparita. Le rivedrete insieme a fine anno.', 'snapshot rimosso dalla cache.'],
  seen: ['L\'hai già vista.', 'già confrontato.'],
};
const attT = (k, d) => ATT_TX[k][d ? 1 : 0];
// la schermata dello scatto; test: prova la fotocamera senza salvare niente; d: travestita (dalla schermata finta)
async function attShoot(test = false, d = false) {
  att.busy = true;
  input.blur();
  const ov = document.createElement('div');
  ov.className = 'att-ov' + (d ? ' disg' : '');
  ov.dataset.d = d ? '1' : '';
  ov.innerHTML = `<video playsinline muted autoplay></video><img class="att-shot" alt="" hidden>
    <div class="att-top"><b>${attT('title', d)}</b><button class="att-x">${test ? attT('close', d) : attT('skip', d)}</button></div>
    <div class="att-cd"></div><div class="att-flash"></div>
    <div class="att-bottom"><p class="att-msg"></p><div class="att-act"></div></div>`;
  document.body.append(ov);
  const v = ov.querySelector('video'), cd = ov.querySelector('.att-cd'), msg = ov.querySelector('.att-msg'), act = ov.querySelector('.att-act');
  let stream = null, gone = false;
  const stop = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
  const end = () => { gone = true; stop(); att.wait = null; ov.remove(); att.busy = false; };
  const btn = (label, fn, cls = '') => { const b = document.createElement('button'); b.textContent = label; b.className = cls; b.onclick = fn; act.append(b); return b; };
  ov.querySelector('.att-x').onclick = () => {
    if (!test && att.st?.day) att.skip = att.st.day;
    end();
  };
  const upload = async blob => {
    ov.querySelector('.att-x').hidden = true;
    msg.textContent = attT('saving', d);
    const path = `${state.brain.id}/attimo-${crypto.randomUUID()}.jpg`;
    try {
      const up = await sb.storage.from('files').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const { data, error } = await sb.rpc('attimo_shot', { p_brain: state.brain.id, p_path: path });
      if (error) {
        sb.storage.from('files').remove([path]).catch(() => {});
        throw error;
      }
      att.st = data;
      state.channel?.send({ type: 'broadcast', event: 'attimo', payload: { side: state.side } }).catch(() => {});
      if (data.other) return attPeek(ov, end);
      attWait(ov, end);
    } catch (e) {
      console.error(e);
      msg.textContent = /ATTIMO_CHIUSO/.test(e?.message || '') ? attT('closed', d) : (d ? 'errore: ' : 'Non salvato: ') + errIt(e);
      act.replaceChildren();
      btn(attT('close', d), end);
    }
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
  } catch (e) {
    console.error(e);
    msg.textContent = d ? 'camera non disponibile · acquisizione manuale' : 'La fotocamera non si è aperta. Scatta con quella del telefono: conta comunque come attimo.';
    const l = document.createElement('label');
    l.className = 'att-file';
    l.innerHTML = (d ? 'acquisisci' : 'Scatta') + '<input type="file" accept="image/*" capture="environment" hidden>';
    l.querySelector('input').onchange = async ev => {
      const f = ev.target.files?.[0];
      if (!f) return;
      if (test) { note('La fotocamera del telefono funziona'); return end(); }
      act.replaceChildren();
      try { await upload(await diceShrink(f)); } catch (err) { msg.textContent = 'Foto non leggibile'; btn('Chiudi', end); }
    };
    act.append(l);
    return;
  }
  if (gone) return stop();
  v.srcObject = stream;
  await v.play().catch(() => {});
  if (!v.videoWidth) await new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 2500); });
  msg.textContent = test ? 'Prova: niente viene salvato.' : attT('ready', d);
  for (const n of [3, 2, 1]) {
    if (gone) return;
    cd.textContent = n;
    cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
    navigator.vibrate?.(25);
    await attSleep(1000);
  }
  if (gone) return;
  cd.textContent = '';
  const w = v.videoWidth || 1280, h = v.videoHeight || 960, k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  ov.querySelector('.att-flash').classList.add('on');
  navigator.vibrate?.(60);
  stop();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  const img = ov.querySelector('.att-shot');
  img.src = URL.createObjectURL(blob);
  img.hidden = false; v.hidden = true;
  c.width = c.height = 0;
  if (test) {
    msg.textContent = 'La fotocamera funziona. Quando arriva ◐ farà così, e la foto si salva.';
    btn('Chiudi', end);
    return;
  }
  await upload(blob);
}

// scattato per primo: si aspetta l'altra metà fino alla chiusura della finestra
function attWait(ov, end) {
  const msg = ov.querySelector('.att-msg'), act = ov.querySelector('.att-act'), d = !!ov.dataset.d;
  act.replaceChildren();
  const b = document.createElement('button'); b.textContent = attT('close', d); b.onclick = end; act.append(b);
  const closes = Date.parse(att.st?.closes_at || 0);
  const tick = () => {
    const left = Math.max(0, Math.round((closes - Date.now()) / 1000));
    msg.textContent = left
      ? attT('wait', d) + ' (' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ')' + attT('waitTail', d)
      : attT('late', d);
    if (!left) clearInterval(t);
  };
  const t = setInterval(() => { if (!ov.isConnected) return clearInterval(t); tick(); }, 1000);
  tick();
  att.wait = () => { clearInterval(t); att.wait = null; attPeek(ov, end); };
}

// la foto dell'altra metà, 5 secondi
async function attPeek(ov, end) {
  const msg = ov.querySelector('.att-msg'), act = ov.querySelector('.att-act'), d = !!ov.dataset.d;
  act.replaceChildren();
  msg.textContent = attT('theirs', d);
  try {
    const { data: path, error } = await sb.rpc('attimo_peek', { p_brain: state.brain.id });
    if (error) throw error;
    if (!path) { msg.textContent = attT('seen', d); await attSleep(1500); return end(); }
    const url = (await sb.storage.from('files').createSignedUrl(path, 60)).data?.signedUrl;   // l'Attimo non resta nella cache
    if (!url) throw new Error('foto non trovata');
    const im = ov.querySelector('.att-shot');
    await new Promise(r => { im.onload = r; im.onerror = r; im.src = url; });
    im.hidden = false; ov.querySelector('video').hidden = true;
    ov.classList.add('theirs');
    msg.textContent = attT('theirs2', d);
    const bar = document.createElement('div'); bar.className = 'att-bar'; act.append(bar);
    navigator.vibrate?.(30);
    await attSleep(5000);
    im.src = ''; im.hidden = true;
    ov.classList.remove('theirs');
    msg.textContent = attT('gone', d);
    act.replaceChildren();
    await attSleep(1800);
    end();
  } catch (e) { console.error(e); msg.textContent = 'Non riuscito: ' + errIt(e); await attSleep(2000); end(); }
}
function attPeekAlone(d = false) {
  if (att.busy) return;
  att.busy = true;
  const ov = document.createElement('div');
  ov.className = 'att-ov' + (d ? ' disg' : '');
  ov.dataset.d = d ? '1' : '';
  ov.innerHTML = `<img class="att-shot" alt="" hidden><video hidden></video><div class="att-top"><b>${attT('title', d)}</b></div><div class="att-cd"></div><div class="att-flash"></div><div class="att-bottom"><p class="att-msg"></p><div class="att-act"></div></div>`;
  document.body.append(ov);
  attPeek(ov, () => { ov.remove(); att.busy = false; });
}

// in ☀️ Oggi: come funziona, le impostazioni e la prova della fotocamera
function attSection() {
  const s = ogSection('og-att', '◐ Attimo');
  s.insertAdjacentHTML('beforeend', '<p class="og-wait">Carico…</p>');
  sb.rpc('attimo_state', { p_brain: state.brain.id }).then(({ data, error }) => {
    if (error) { s.querySelector('.og-wait').textContent = 'Non caricato: ' + errIt(error); return; }
    att.st = data;
    const c = data.cfg, hours = (sel, from, to) => { for (let h = from; h <= to; h++) sel.add(new Option(String(h).padStart(2, '0') + ':00', h)); };
    s.querySelector('.og-wait').remove();
    s.insertAdjacentHTML('beforeend', `<p class="og-prompt att-info"></p>
      <p class="att-today"></p>
      <div class="att-cfg">
        <label><input type="checkbox" class="att-on"> Attivo</label>
        <label>Tra le <select class="att-from"></select> e le <select class="att-to"></select></label>
        <label>Tempo per scattare <select class="att-win"><option value="1">1 minuto</option><option value="5">5 minuti</option><option value="15">15 minuti</option></select></label>
      </div>
      <div class="og-chips"><button type="button" class="att-test">Prova la fotocamera</button><button type="button" class="att-now" hidden>Scatta ora</button></div>`);
    s.querySelector('.att-info').textContent = 'Una volta al giorno, a un minuto a sorpresa, a tutti e due arriva ◐. Aprendo l\'app la fotocamera scatta da sola dopo 3, 2, 1: quello che hai davanti, senza rifarla. Quando avete scattato entrambi, ognuno vede l\'attimo dell\'altro per 5 secondi. Poi le foto restano per l\'archivio di fine anno.';
    const today = s.querySelector('.att-today');
    today.textContent = 'Quest\'anno: ' + data.count + (data.count === 1 ? ' attimo' : ' attimi') + '. '
      + (!data.arrived ? 'Quello di oggi deve ancora arrivare.'
        : data.mine ? 'Oggi hai già scattato.' : data.open ? 'L\'attimo di oggi è aperto adesso!' : 'Quello di oggi è passato.');
    const on = s.querySelector('.att-on'), fr = s.querySelector('.att-from'), to = s.querySelector('.att-to'), win = s.querySelector('.att-win');
    hours(fr, 0, 23); hours(to, 1, 24);
    on.checked = c.enabled; fr.value = c.from_h; to.value = c.to_h; win.value = c.window_min;
    const save = async () => {
      if (+to.value <= +fr.value) { to.value = Math.min(24, +fr.value + 1); }
      const { error: e2 } = await sb.from('attimo_cfg').upsert({ brain_id: state.brain.id, enabled: on.checked, from_h: +fr.value, to_h: +to.value, window_min: +win.value, updated_at: new Date().toISOString() });
      if (e2) return note('Non salvato: ' + errIt(e2));
      note(on.checked ? 'Salvato: vale da domani, per tutti e due' : 'Attimo spento per tutti e due');
    };
    [on, fr, to, win].forEach(x => x.onchange = save);
    s.querySelector('.att-test').onclick = () => attShoot(true);
    const now = s.querySelector('.att-now');
    now.hidden = !(data.arrived && data.open && !data.mine);
    now.onclick = () => { att.skip = null; attShoot(); };
  });
  return s;
}
