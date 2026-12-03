// ============================================================
//  Act Like NPC - Oyun görünümü (istemci)
//  Sunucudan gelen durumu çizer, girdileri gönderir.
//  Hiçbir oyun mantığı burada çalışmaz.
// ============================================================
window.GameView = (() => {
  const INTERP_DELAY = 100;   // ms: iki sunucu güncellemesi arasında yumuşak geçiş
  const DEFAULT_FADE_MS = 150;// ms: görünür alana girip çıkan karakterlerin belirme/kaybolma süresi
  const LONG_HIDE_GAP = 600;  // ms: uzun süre gizli kaldıktan sonra uzak noktada belirirse yumuşak çapa
  const SPARKLE_MS = 420;     // elmas alma parlamasının süresi

  const CHAR_INK = '#361f14';
  const OUTFITS = ['#e04235', '#4982c9', '#6ba845', '#f0c42d', '#8b5ea6', '#ef8733', '#2ca89b', '#e36496', '#677078'];
  const OUTFIT_DARKS = ['#b32d22', '#33609c', '#4f8230', '#c79b14', '#684080', '#c46519', '#1e7d73', '#b84272', '#4a5259'];
  const OUTFIT_INNERS = ['#fff7ec', '#d9ecff', '#6ba845', '#f0c42d', '#e5d4f2', '#ffe6c7', '#d8f5f0', '#ffdce9', '#eef1f5'];
  const OUTFIT_PANTS = ['#3b4856', '#3a3b42', '#4f463d', '#5c402c', '#453b4a', '#4a433d', '#4f463d', '#3c3b42', '#32373d'];
  const SKINS = ['#f6d1ad', '#e6b88e', '#c68e5f', '#9c6b43', '#75492e'];
  const HAIR_COLORS = ['#6b3e24', '#2b1d16', '#9e5d2c', '#c9933b', '#473024'];
  const HAT_COLORS = ['#e04235', '#484a56', '#59963a', '#8f5932', '#993d6b', '#ff6b6b'];

  // ---------- durum ----------
  let socket = null;
  let canvas, ctx, groundCanvas;
  let canopyCanvas = null;        // Önceden çizilmiş ağaç tepesi sprite'ı
  let roofCache = new Map();      // roofId -> önceden çizilmiş çatı yüzeyi canvas'ı
  let peekMaskCanvas = null;      // Yumuşak kenarlı delik maskesi (destination-out sprite)
  let peekRimCanvas = null;       // Yumuşak delik kenarı gölge halkası sprite'ı
  let bodySpriteCache = new Map();// "outfit|skin|dir|pose|k" -> önbellekli gövde canvas'ı
  let headSpriteCache = new Map();// "skin|hat|hair|dir|k" -> önbellekli kafa+şapka canvas'ı
  let deadSpriteCache = new Map();// "outfit|hat|skin|k" -> önbellekli ölü karakter canvas'ı
  let running = false;
  let data = null;          // game:init verisi
  let map = null;
  let role = 'hider';
  let myCharId = null;
  let myId = null;          // kendi socket id'm
  let eliminated = false;
  let looks = new Map();    // id -> { outfit, hat, skin }
  let chars = new Map();    // id -> { buf: [{t,x,y,a}], flags, prog, lastSeen, last, visible, alpha }
  let firstStateReceived = false;
  let diamonds = [];        // [{ id, x, y }]
  let tasks = null;         // { stage, diamonds, diamondsNeeded, statue, vip, vipId }
  let statues = new Map();  // statueId -> { shape, color }
  let shots = [];           // { x, y, t0 }
  let puffs = [];           // { x, y, t0, dur } silinen NPC puf efektleri
  let sparkles = [];        // { x, y, t0 } elmas alınınca küçük parlama
  let flashUntil = 0;
  let lockUntil = 0;
  let lockTotal = 1;
  let lastCursorLocked = false;
  let lastGunKey = '';
  let lastScoreKey = '';
  let timeLeft = 0;
  let raf = null;
  let mouseTimer = null;
  let pingTimer = null;
  let lastMouseSent = '';
  let roofBuf = null;
  let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
  let mouse = { x: 0, y: 0, inside: false };
  let input = { u: false, d: false, l: false, r: false };
  let scoreList = [];
  let overlayTimer = null;
  let lastTopBar = '';
  let lastPrompt = '';
  let phase = 'intro';        // 'intro' | 'play'
  let introLeft = 3;
  let skillQ = null;          // { id, icon, name, usesLeft, cdUntil, cdTotal } (Avcı: cull, Saklanan: disguise)
  let skillE = null;          // { id, icon, name, usesLeft, cdUntil, cdTotal } (Avcı: radar, Saklanan: smoke)
  let radarAiming = false;    // avcı E'ye basıp haritada hedef seçiyor mu
  let skillMeta = new Map();  // skillId -> { id, key, icon, name, desc }
  let smokes = [];            // [{ id, x, y, leftMs, totalMs }]
  let radars = [];            // [{ id, x, y, landed, leftMs, totalMs, count }]
  let disguiseRing = null;    // { t0, dur } kıyafet değiştirince kendi ekranında 1 sn parlak halka
  let seekerVips = new Map(); // charId -> kalanCan (sadece avcıya gelen aktif VIP'ler)
  let hiderArrows = new Map();// charId -> colorHex (sadece saklananlara gelen ok renkleri; avcıda boş)
  let lastTickSoundSec = null;
  let lastSkillQKey = '';
  let lastSkillEKey = '';
  let lastCdQKey = '';
  let lastCdEKey = '';
  let lastCullBadgeKey = '';
  let lastFrameAt = 0;

  // F3 performans göstergesi ölçümleri
  let perfVisible = false;
  let perfFps = 60;
  let perfPps = 20;
  let perfPingMs = 0;
  let perfLastPacketKb = 0;
  let perfDrawMs = 0;
  let perfFrameCount = 0;
  let perfFpsWindowStart = 0;
  let perfPacketCount = 0;
  let perfPpsWindowStart = 0;
  let perfLastDomUpdate = 0;

  const sfx = (name) => { if (window.SoundFX) window.SoundFX.play(name); };

  const $ = (id) => document.getElementById(id);
  const now = () => performance.now();
  const lerp = (a, b, t) => a + (b - a) * t;
  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // ============================================================
  //  KURULUM
  // ============================================================
  function init(sock) {
    socket = sock;
    canvas = $('game-canvas');
    ctx = canvas.getContext('2d');

    socket.on('game:state', onState);
    socket.on('game:shot', onShot);
    socket.on('game:notify', onNotify);
    socket.on('game:scores', onScores);
    socket.on('game:eliminated', onEliminated);
    socket.on('game:diamonds', (list) => { if (running) diamonds = list.map(([id, x, y]) => ({ id, x, y })); });
    socket.on('game:tasks', onTasks);
    socket.on('game:hint', ({ text }) => { if (running) { notice(text, 'warn'); sfx('notify'); } });
    socket.on('game:statue', ({ id, shape, color }) => { if (running) statues.set(id, { shape, color }); });
    socket.on('game:puffs', (list) => {
      if (!running || !Array.isArray(list)) return;
      const t0 = now();
      const dur = (data && data.skillsCfg && data.skillsCfg.puffTimeMs) || 450;
      for (const p of list) {
        chars.delete(p.id);
        puffs.push({ x: p.x, y: p.y, t0, dur });
      }
    });
    socket.on('game:sparkle', ({ x, y }) => { if (running) sparkles.push({ x, y, t0: now() }); });
    socket.on('game:look', ([id, outfit, hat, skin]) => { if (running) looks.set(id, { outfit, hat, skin }); });
    socket.on('game:disguiseFx', ({ durationMs } = {}) => {
      if (!running || role !== 'hider') return;
      disguiseRing = {
        t0: now(),
        dur: durationMs || (data && data.skillsCfg && data.skillsCfg.disguiseRingMs) || 1000,
      };
    });
    socket.on('game:sfx', ({ name }) => { if (running) sfx(name); });
    socket.on('game:skillState', onSkillState);
    socket.on('game:playStart', onPlayStart);
    socket.on('game:hiderArrows', (list) => {
      if (running && role === 'hider' && Array.isArray(list)) {
        hiderArrows = new Map(list.map(([id, hex]) => [id, hex]));
      }
    });

    $('skill-btn').addEventListener('click', activateSkillQ);
    if ($('skill-e-btn')) $('skill-e-btn').addEventListener('click', activateSkillE);

    window.addEventListener('resize', () => { if (running) resize(); });
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', () => { if (running) setInput({ u: false, d: false, l: false, r: false }); });

    canvas.addEventListener('mousemove', (e) => {
      const p = toWorld(e.clientX, e.clientY);
      mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      mouse.inside = false;
      sendMousePos(true);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!running || phase !== 'play' || role !== 'seeker') return;
      if (e.button === 2 && radarAiming) {
        radarAiming = false;
        renderSkillHud();
        return;
      }
      if (e.button !== 0) return;
      const p = toWorld(e.clientX, e.clientY);
      if (p.x < 0 || p.y < 0 || p.x > map.width || p.y > map.height) return;
      mouse.x = p.x; mouse.y = p.y; mouse.inside = true;
      sendMousePos(true);
      if (radarAiming) {
        radarAiming = false;
        if (skillE && skillE.id === 'radar' && now() >= (skillE.cdUntil || 0)) {
          socket.emit('game:useSkill', { skillId: 'radar', x: p.x, y: p.y });
        }
        renderSkillHud();
        return;
      }
      socket.emit('game:shoot', { x: p.x, y: p.y });
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function sendMousePos(force = false) {
    if (!running || role !== 'seeker' || phase !== 'play' || !map) return;
    const inMap = mouse.inside && mouse.x >= 0 && mouse.y >= 0 && mouse.x <= map.width && mouse.y <= map.height;
    const mx = Math.round(mouse.x);
    const my = Math.round(mouse.y);
    const key = inMap ? `${mx},${my}` : 'off';
    if (!force && key === lastMouseSent) return;
    lastMouseSent = key;
    socket.emit('game:mouse', inMap ? { x: mx, y: my } : null);
  }

  function measurePing() {
    if (!running || !socket) return;
    const t0 = now();
    socket.emit('game:ping', t0, () => {
      perfPingMs = Math.max(0, Math.round(now() - t0));
    });
  }

  function start(initData, socketId) {
    data = initData;
    myId = socketId || (socket && socket.id);
    map = data.map;
    role = data.role;
    myCharId = data.youCharId;
    eliminated = false;
    looks = new Map(data.appearances.map(([id, outfit, hat, skin]) => [id, { outfit, hat, skin }]));
    chars = new Map();
    firstStateReceived = false;
    diamonds = [];
    tasks = null;
    statues = new Map(Object.entries(data.statues || {}).map(([id, fig]) => [Number(id), fig]));
    shots = [];
    puffs = [];
    sparkles = [];
    flashUntil = 0;
    lockUntil = 0;
    lastCursorLocked = false;
    lastGunKey = '';
    lastScoreKey = '';
    timeLeft = data.roundTime;
    input = { u: false, d: false, l: false, r: false };
    scoreList = [];
    lastTopBar = '';
    lastPrompt = '';
    phase = data.phase || 'intro';
    introLeft = data.introTime || 3;
    skillMeta = new Map((data.skillOptions || []).map((o) => [o.id, o]));
    const assigned = Array.isArray(data.assignedSkills) ? data.assignedSkills : [];
    const buildSkill = (entry) => {
      if (!entry) return null;
      const meta = skillMeta.get(entry.skillId) || { id: entry.skillId, icon: '✨', name: entry.skillId };
      const cdMs = entry.cooldownMs || 0;
      const cdTotal = Math.max(1, entry.cooldownTotalMs || cdMs || 1);
      return {
        ...meta,
        id: entry.skillId,
        usesLeft: entry.usesLeft,
        cdUntil: cdMs > 0 ? now() + cdMs : 0,
        cdTotal,
      };
    };
    skillQ = buildSkill(assigned[0]);
    skillE = buildSkill(assigned[1]);
    radarAiming = false;
    disguiseRing = null;
    smokes = [];
    radars = [];
    seekerVips = new Map();
    hiderArrows = role === 'hider' && Array.isArray(data.hiderArrows)
      ? new Map(data.hiderArrows.map(([id, hex]) => [id, hex]))
      : new Map();
    lastMouseSent = '';
    lastTickSoundSec = null;
    lastSkillQKey = '';
    lastSkillEKey = '';
    lastCdQKey = '';
    lastCdEKey = '';
    lastCullBadgeKey = '';
    lastFrameAt = now();
    perfFpsWindowStart = lastFrameAt;
    perfPpsWindowStart = lastFrameAt;
    perfFrameCount = 0;
    perfPacketCount = 0;
    $('notices').innerHTML = '';
    hideOverlay();
    running = true;

    clearInterval(mouseTimer);
    if (role === 'seeker') {
      const hz = data.mouseSendHz || 20;
      mouseTimer = setInterval(() => sendMousePos(false), Math.max(25, Math.round(1000 / hz)));
    }
    clearInterval(pingTimer);
    measurePing();
    pingTimer = setInterval(measurePing, 1000);

    renderRole();
    renderScores();
    renderTasks();
    renderRoundIntro();
    renderSkillHud();
    resize();
    canvas.classList.toggle('seeker-cursor', role === 'seeker');
    canvas.classList.remove('gun-locked');
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    clearInterval(mouseTimer);
    mouseTimer = null;
    clearInterval(pingTimer);
    pingTimer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    chars = new Map();
    shots = [];
    puffs = [];
    sparkles = [];
    smokes = [];
    radars = [];
    disguiseRing = null;
    seekerVips = new Map();
    hiderArrows = new Map();
    radarAiming = false;
    canvas.classList.remove('seeker-cursor', 'gun-locked');
    $('notices').innerHTML = '';
    if ($('round-intro')) $('round-intro').hidden = true;
    $('skill-btn').hidden = true;
    if ($('skill-e-btn')) $('skill-e-btn').hidden = true;
    if ($('cull-badge')) $('cull-badge').hidden = true;
    hideOverlay();
  }

  // ============================================================
  //  AĞ OLAYLARI
  // ============================================================
  function onState(st) {
    if (!running) return;
    const t = now();

    // Performans ölçümü: paket boyutu (KB) ve saniyedeki paket sayısı
    perfPacketCount++;
    try {
      perfLastPacketKb = JSON.stringify(st).length / 1024;
    } catch { /* yok say */ }
    if (t - perfPpsWindowStart >= 1000) {
      perfPps = Math.round((perfPacketCount * 1000) / Math.max(1, t - perfPpsWindowStart));
      perfPacketCount = 0;
      perfPpsWindowStart = t;
    }

    if (st.looks) {
      for (const [id, outfit, hat, skin] of st.looks) looks.set(id, { outfit, hat, skin });
    }

    const seenInPacket = new Set();
    // Kısa dizi: [id, x, y, açıDerece, bayraklar?, ilerleme%?] (0 bayrak / halka yoksa eleman yok)
    for (const [id, x, y, deg, flags, pct] of st.c) {
      seenInPacket.add(id);
      const a = (deg * Math.PI) / 180;
      let c = chars.get(id);
      if (!c) {
        c = {
          buf: [],
          flags: 0,
          prog: -1,
          lastSeen: t,
          last: { x, y },
          visible: true,
          alpha: firstStateReceived ? 0 : 1,
        };
        chars.set(id, c);
      } else if (c.buf.length > 0) {
        // Geçmiş konumlar silinmez; eğer karakter uzun süre (>600 ms) gizli kalıp uzağa yürüdüyse
        // 100 ms öncesine yakın bir geçiş çapası eklenir ki haritayı boydan boya uçmasın
        const prev = c.buf[c.buf.length - 1];
        if (t - prev.t > LONG_HIDE_GAP && Math.hypot(x - prev.x, y - prev.y) > 45) {
          c.buf.push({
            t: t - INTERP_DELAY,
            x: x - Math.cos(a) * 3,
            y: y - Math.sin(a) * 3,
            a,
          });
        }
      }
      c.buf.push({ t, x, y, a });
      if (c.buf.length > 20) c.buf.shift();
      c.flags = flags || 0;
      c.prog = pct === undefined ? -1 : pct / 100;
      c.lastSeen = t;
      c.last = { x, y };
      c.visible = true;
    }
    for (const [id, c] of chars) {
      if (!seenInPacket.has(id)) c.visible = false;
    }
    firstStateReceived = true;

    if (typeof st.g === 'number') {
      if (st.g > 0) {
        const until = t + st.g;
        if (until > lockUntil + 40) { lockUntil = until; lockTotal = st.g; }
      } else lockUntil = 0;
    }
    smokes = (st.sm || []).map(([id, x, y, leftMs, totalMs]) => ({ id, x, y, leftMs, totalMs }));
    radars = (st.rb || []).map(([id, x, y, landed, leftMs, totalMs, count]) => ({
      id,
      x,
      y,
      landed: !!landed,
      leftMs,
      totalMs,
      count: typeof count === 'number' ? count : null,
    }));
    if (role === 'seeker') {
      seekerVips = new Map((st.vips || []).map(([id, hp]) => [id, hp]));
    } else {
      seekerVips.clear();
    }

    if (typeof st.phase === 'string') {
      phase = st.phase;
      if (phase === 'intro' && typeof st.introLeft === 'number') {
        if (introLeft !== st.introLeft) {
          introLeft = st.introLeft;
          if ($('intro-timer')) $('intro-timer').innerHTML = `${ico('timer', 'sm')} ${introLeft}`;
        }
      }
      if (phase === 'play' && $('round-intro') && !$('round-intro').hidden) {
        $('round-intro').hidden = true;
      }
    }

    if (typeof st.left === 'number' && st.left !== timeLeft) {
      timeLeft = st.left;
      if (phase === 'play' && timeLeft <= 10 && timeLeft > 0 && timeLeft !== lastTickSoundSec) {
        lastTickSoundSec = timeLeft;
        sfx('tick');
      }
      renderTopBar();
    }
  }

  function onShot({ x, y }) {
    if (!running) return;
    const t = now();
    shots.push({ x, y, t0: t });
    flashUntil = t + 90;
    sfx('shoot');
  }

  function onNotify({ kind, text, sfx: sfxName }) {
    if (!running) return;
    let tone = 'warn';
    if (kind === 'caught') tone = role === 'seeker' ? 'good' : 'bad';
    else if (kind === 'npc') tone = role === 'seeker' ? 'bad' : 'good';
    else if (kind === 'good' || kind === 'bad' || kind === 'warn') tone = kind;
    notice(text, tone);
    if (sfxName) sfx(sfxName);
    else if (kind === 'caught') sfx('caught');
    else if (kind === 'npc') sfx('npcHit');
    else sfx('notify');
  }

  function onSkillState({ skillId, usesLeft, cooldownMs, cooldownTotalMs }) {
    let target = null;
    if (skillQ && skillQ.id === skillId) target = skillQ;
    else if (skillE && skillE.id === skillId) target = skillE;
    if (!target) {
      const meta = skillMeta.get(skillId) || { id: skillId, icon: '✨', name: skillId };
      target = { ...meta, id: skillId, usesLeft: 0, cdUntil: 0, cdTotal: 1 };
      if (skillId === 'radar' || skillId === 'smoke') skillE = target;
      else skillQ = target;
    }
    if (typeof usesLeft === 'number' || usesLeft === null) target.usesLeft = usesLeft;
    if (typeof cooldownMs === 'number') {
      target.cdUntil = cooldownMs > 0 ? now() + cooldownMs : 0;
      target.cdTotal = Math.max(1, cooldownTotalMs || cooldownMs || target.cdTotal || 1);
    }
    if (skillId === 'radar') radarAiming = false;
    renderSkillHud();
  }

  function onPlayStart({ roundTime }) {
    if (!running) return;
    phase = 'play';
    if (typeof roundTime === 'number') timeLeft = roundTime;
    if ($('round-intro')) $('round-intro').hidden = true;
    sendMousePos(true);
    renderTopBar();
    renderSkillHud();
    sfx('roundStart');
  }

  function onScores(list) {
    scoreList = list;
    if (running) { renderScores(); renderTopBar(); }
  }

  function onEliminated() {
    eliminated = true;
    setInput({ u: false, d: false, l: false, r: false });
    renderRole();
    renderTasks();
    renderSkillHud();
  }

  function onTasks(t) {
    if (!running) return;
    tasks = t;
    renderTasks();
  }

  // ============================================================
  //  GİRDİ
  // ============================================================
  const KEYS = {
    KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd',
    KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r',
  };
  function onKey(e) {
    if (e.code === 'F3') {
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) {
        perfVisible = !perfVisible;
        if ($('perf-hud')) $('perf-hud').hidden = !perfVisible;
        renderPerfHud(true);
      }
      return;
    }
    if (!running) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (phase === 'play' && e.type === 'keydown' && !e.repeat && role === 'hider' && !eliminated) {
        socket.emit('game:interact');
      }
      return;
    }
    if (phase !== 'play') return;
    if (e.code === 'KeyQ') {
      if (e.type === 'keydown' && !e.repeat) activateSkillQ();
      return;
    }
    if (e.code === 'KeyE') {
      if (e.type === 'keydown' && !e.repeat) activateSkillE();
      return;
    }
    if (e.code === 'Escape') {
      if (e.type === 'keydown' && radarAiming) {
        radarAiming = false;
        renderSkillHud();
      }
      return;
    }
    const k = KEYS[e.code];
    if (!k) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (role !== 'hider' || eliminated) return;
    const next = { ...input, [k]: e.type === 'keydown' };
    if (next[k] !== input[k]) setInput(next);
  }

  function toggleRadarAim() {
    if (!running || phase !== 'play' || role !== 'seeker' || !skillE || skillE.id !== 'radar') return;
    if (now() < (skillE.cdUntil || 0)) return;
    radarAiming = !radarAiming;
    renderSkillHud();
  }

  function activateSkillQ() {
    if (!running || phase !== 'play' || !skillQ) return;
    if (role === 'hider') {
      if (eliminated) return;
      if (skillQ.usesLeft !== null && skillQ.usesLeft <= 0) return;
      if (now() < (skillQ.cdUntil || 0)) return;
      socket.emit('game:useSkill', { skillId: 'disguise' });
      return;
    }
    const unlockLeft = (data && data.skillsCfg && data.skillsCfg.cullUnlockLeft) || 90;
    if (skillQ.usesLeft <= 0 || timeLeft > unlockLeft) return;
    socket.emit('game:useSkill', { skillId: 'cull' });
  }

  function activateSkillE() {
    if (!running || phase !== 'play' || !skillE) return;
    if (role === 'seeker') {
      toggleRadarAim();
      return;
    }
    if (eliminated) return;
    if (now() < (skillE.cdUntil || 0)) return;
    socket.emit('game:useSkill', { skillId: 'smoke' });
  }
  function setInput(next) {
    input = next;
    socket.emit('game:input', input);
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.ox) / view.scale,
      y: (clientY - rect.top - view.oy) / view.scale,
    };
  }

  // ============================================================
  //  ARAYÜZ (DOM)
  // ============================================================
  const ico = (name, size = 'sm') => (window.GameIcons ? window.GameIcons.html(name, `gi-${size}`) : '');

  function renderRole() {
    const badge = $('role-badge');
    const hint = $('role-hint');
    $('gun-panel').hidden = role !== 'seeker';
    $('spectator-note').hidden = !(role === 'hider' && eliminated);
    if (role === 'seeker') {
      badge.innerHTML = `${ico('seeker', 'md')}<span>AVCI</span>`;
      badge.className = 'role-badge seeker';
      hint.innerHTML = `Tıkla: ateş · Q: Kalabalığı Azalt · E: Radar Bombası. Aktif VIP (${ico('crown', 'xs')}) vurmak −10 puan!`;
    } else if (eliminated) {
      badge.innerHTML = `${ico('ghost', 'md')}<span>İZLEYİCİ</span>`;
      badge.className = 'role-badge out';
      hint.textContent = 'Yakalandın. Puanların sende kalır, turun bitmesini bekle.';
    } else {
      badge.innerHTML = `${ico('hider', 'md')}<span>SAKLANAN</span>`;
      badge.className = 'role-badge hider';
      hint.textContent = 'WASD / oklar: yürü · Boşluk: görev · Q: Kıyafet · E: Sis. NPC gibi davran!';
    }
  }

  function renderRoundIntro() {
    const box = $('round-intro');
    if (!box) return;
    if (phase !== 'intro' || !data || !data.skillOptions) {
      box.hidden = true;
      return;
    }
    const pill = $('intro-role-pill');
    pill.innerHTML = role === 'seeker'
      ? `${ico('seeker', 'sm')} AVCI`
      : `${ico('hider', 'sm')} SAKLANAN`;
    pill.className = `pick-role-pill ${role}`;
    $('intro-timer').innerHTML = `${ico('timer', 'sm')} ${introLeft}`;
    // Turdan önce: "Tur 2/5 · Avcı: Ayşe"
    $('intro-round').textContent = `Tur ${data.round}/${data.totalRounds} · Avcı: ${data.seekerName}`;
    $('intro-title').textContent = 'Senin yeteneklerin: Q ve E';
    $('intro-sub').textContent = role === 'seeker'
      ? 'İki yeteneğin de tur boyunca sende. Hazır ol!'
      : 'İki yeteneğin de tur boyunca sende. Görev etkileşimi için Boşluk tuşunu kullan.';

    const cards = $('intro-cards');
    cards.innerHTML = '';
    cards.classList.remove('single');

    for (const opt of data.skillOptions) {
      const card = document.createElement('div');
      card.className = 'skill-card info-only';
      const icon = document.createElement('span');
      icon.className = 'skill-card-icon';
      icon.innerHTML = (window.GameIcons && window.GameIcons.has(opt.id)) ? ico(opt.id, 'xl') : opt.icon;
      const name = document.createElement('strong');
      name.className = 'skill-card-name';
      name.textContent = `${opt.key ? `${opt.key}: ` : ''}${opt.name}`;
      const desc = document.createElement('span');
      desc.className = 'skill-card-desc';
      desc.textContent = opt.desc;
      card.append(icon, name, desc);
      cards.append(card);
    }
    box.hidden = false;
  }

  function renderCullBadge() {
    const el = $('cull-badge');
    if (!el) return;
    if (role !== 'seeker' || !skillQ) {
      if (lastCullBadgeKey !== 'hidden') {
        lastCullBadgeKey = 'hidden';
        el.hidden = true;
      }
      return;
    }
    const unlockLeft = (data && data.skillsCfg && data.skillsCfg.cullUnlockLeft) || 90;
    const pct = Math.round(((data && data.skillsCfg && data.skillsCfg.cullRatio) || 0.25) * 100);
    let text = '';
    let stateCls = '';
    if (skillQ.usesLeft <= 0) {
      text = 'Q: Hakkın kullanıldı';
      stateCls = 'used';
    } else if (phase !== 'play' || timeLeft > unlockLeft) {
      text = `Q: %${pct} azaltma hakkın var · ${fmtTime(unlockLeft)}'da açılır`;
      stateCls = 'locked';
    } else {
      text = `Q: %${pct} azaltma hakkın var`;
      stateCls = 'ready';
    }
    const key = `${stateCls}|${text}`;
    if (key !== lastCullBadgeKey) {
      lastCullBadgeKey = key;
      el.hidden = false;
      el.className = `cull-badge ${stateCls}`;
      el.innerHTML = `${ico('cull', 'sm')}<span>${escapeHtml(text)}</span>`;
    }
  }

  function renderSkillHud() {
    renderCullBadge();
    const btn = $('skill-btn');
    if (!skillQ || (role === 'hider' && eliminated)) {
      if (lastSkillQKey !== 'hidden') {
        lastSkillQKey = 'hidden';
        btn.hidden = true;
      }
      renderCooldownRing('skill-cd', 'skill-cd-text', 0, 1, 'q');
      renderSkillEHud();
      return;
    }

    let status = '';
    let disabled = phase !== 'play';
    let readySeeker = false;
    const cdLeftQ = Math.max(0, (skillQ.cdUntil || 0) - now());

    if (role === 'seeker') {
      const unlockLeft = (data && data.skillsCfg && data.skillsCfg.cullUnlockLeft) || 90;
      if (skillQ.usesLeft <= 0) {
        status = 'Kullanıldı';
        disabled = true;
      } else if (phase !== 'play' || timeLeft > unlockLeft) {
        status = `${fmtTime(unlockLeft)}'da açılır`;
        disabled = true;
      } else {
        status = 'Hazır · Q veya tıkla';
        disabled = false;
        readySeeker = true;
      }
    } else {
      // Saklanan Q: Kıyafet Değiştirme (3 hak, 5 sn bekleme)
      if (skillQ.usesLeft <= 0) {
        status = 'Kullanım hakkı bitti';
        disabled = true;
      } else if (phase !== 'play') {
        status = `${skillQ.usesLeft} hak (hazırlanıyor)`;
        disabled = true;
      } else if (cdLeftQ > 0) {
        status = `Bekleme: ${Math.ceil(cdLeftQ / 1000)} sn · ${skillQ.usesLeft} hak`;
        disabled = true;
      } else {
        status = `Kalan hak: ${skillQ.usesLeft} · Q`;
        disabled = false;
      }
    }

    const key = `${skillQ.id}|${skillQ.icon}|${skillQ.name}|${status}|${disabled}|${readySeeker}`;
    if (key !== lastSkillQKey) {
      lastSkillQKey = key;
      btn.hidden = false;
      $('skill-icon').innerHTML = (window.GameIcons && window.GameIcons.has(skillQ.id)) ? ico(skillQ.id, 'lg') : skillQ.icon;
      $('skill-name').textContent = skillQ.name;
      $('skill-status').textContent = status;
      btn.disabled = disabled;
      btn.classList.toggle('ready-seeker', readySeeker);
    }
    renderCooldownRing('skill-cd', 'skill-cd-text', skillQ.usesLeft === 0 ? 0 : cdLeftQ, skillQ.cdTotal, 'q');
    renderSkillEHud();
  }

  function renderSkillEHud() {
    const eBtn = $('skill-e-btn');
    if (!eBtn) return;
    if (!skillE || (role === 'hider' && eliminated)) {
      if (lastSkillEKey !== 'hidden') {
        lastSkillEKey = 'hidden';
        eBtn.hidden = true;
      }
      renderCooldownRing('skill-e-cd', 'skill-e-cd-text', 0, 1, 'e');
      return;
    }

    const cdLeft = Math.max(0, (skillE.cdUntil || 0) - now());
    let status = '';
    let disabled = phase !== 'play';
    let aiming = false;
    let readySeeker = false;

    if (role === 'seeker') {
      if (phase !== 'play') {
        status = 'Hazırlanıyor';
        disabled = true;
      } else if (cdLeft > 0) {
        status = `Yeniden doluyor · ${Math.ceil(cdLeft / 1000)} sn`;
        disabled = true;
      } else if (radarAiming) {
        status = 'Haritada bir yere tıkla (İptal: E)';
        disabled = false;
        aiming = true;
      } else {
        status = 'Hazır · E veya tıkla';
        disabled = false;
        readySeeker = true;
      }
    } else {
      // Saklanan E: Sis Bombası (10 sn, 15 sn bekleme, sınırsız)
      if (phase !== 'play') {
        status = 'Hazırlanıyor';
        disabled = true;
      } else if (cdLeft > 0) {
        status = `Yeniden doluyor · ${Math.ceil(cdLeft / 1000)} sn`;
        disabled = true;
      } else {
        status = 'Hazır · E veya tıkla';
        disabled = false;
      }
    }

    const icon = skillE.icon || '✨';
    const name = skillE.name || skillE.id;
    const eKey = `${skillE.id}|${icon}|${name}|${status}|${disabled}|${aiming}|${readySeeker}`;
    if (eKey !== lastSkillEKey) {
      lastSkillEKey = eKey;
      eBtn.hidden = false;
      $('skill-e-icon').innerHTML = (window.GameIcons && window.GameIcons.has(skillE.id)) ? ico(skillE.id, 'lg') : icon;
      $('skill-e-name').textContent = name;
      $('skill-e-status').textContent = status;
      eBtn.disabled = disabled;
      eBtn.classList.toggle('aiming', aiming);
      eBtn.classList.toggle('ready-seeker', readySeeker);
    }
    renderCooldownRing('skill-e-cd', 'skill-e-cd-text', cdLeft, skillE.cdTotal, 'e');
  }

  function renderCooldownRing(ringId, textId, left, total, slot) {
    const cd = $(ringId);
    if (!cd) return;
    const isQ = slot === 'q';
    if (left <= 0) {
      if (isQ) { if (lastCdQKey !== 'off') { lastCdQKey = 'off'; cd.hidden = true; } }
      else { if (lastCdEKey !== 'off') { lastCdEKey = 'off'; cd.hidden = true; } }
      return;
    }
    const p = Math.max(0, Math.min(1, 1 - left / Math.max(1, total)));
    const sec = Math.ceil(left / 1000);
    const key = `${Math.round(p * 200)}|${sec}`;
    if (isQ) {
      if (key === lastCdQKey) return;
      lastCdQKey = key;
    } else {
      if (key === lastCdEKey) return;
      lastCdEKey = key;
    }
    cd.hidden = false;
    cd.style.setProperty('--p', p.toFixed(3));
    $(textId).textContent = sec;
  }

  function renderScores() {
    const key = scoreList.map((p) => `${p.id}:${p.role}:${p.out ? 1 : 0}:${p.score}`).join('|');
    if (key === lastScoreKey) return;
    lastScoreKey = key;
    const ul = $('score-list');
    ul.innerHTML = '';
    for (const p of scoreList) {
      const li = document.createElement('li');
      if (p.out) li.classList.add('out');
      if (p.id === myId) li.classList.add('me');
      const name = document.createElement('span');
      name.className = 'score-name';
      const roleIcon = p.role === 'seeker' ? 'seeker' : p.out ? 'dead' : 'hider';
      name.innerHTML = `${ico(roleIcon, 'xs')} ${escapeHtml(p.name)}`;
      const score = document.createElement('span');
      score.className = 'score-value';
      score.textContent = p.score;
      li.append(name, score);
      ul.append(li);
    }
  }

  function renderTopBar() {
    if (!data) return;
    const hiders = scoreList.filter((p) => p.role === 'hider');
    const alive = hiders.filter((p) => !p.out).length;
    const low = timeLeft <= 30 ? ' low' : '';
    const html = `Tur ${data.round}/${data.totalRounds} · Avcı: ${escapeHtml(data.seekerName)} · ` +
      `<span class="${low.trim()}">${ico('timer', 'xs')} ${fmtTime(timeLeft)}</span> · Kalan saklanan: ${alive}/${hiders.length}`;
    if (html !== lastTopBar) { $('top-bar').innerHTML = html; lastTopBar = html; }
  }

  function renderGun() {
    const t = now();
    const locked = t < lockUntil;
    if (locked !== lastCursorLocked) {
      lastCursorLocked = locked;
      if (canvas) canvas.classList.toggle('gun-locked', role === 'seeker' && locked);
    }
    const pct = locked ? Math.round(Math.max(0, Math.min(1, 1 - (lockUntil - t) / lockTotal)) * 100) : 100;
    const txt = locked ? `${((lockUntil - t) / 1000).toFixed(1)} sn` : 'Hazır';
    const key = `${locked ? 1 : 0}|${pct}|${txt}`;
    if (key === lastGunKey) return;
    lastGunKey = key;
    const panel = $('gun-panel');
    panel.classList.toggle('locked', locked);
    $('gun-fill').style.width = `${pct}%`;
    $('gun-text').textContent = txt;
  }

  function renderPerfHud(force = false) {
    if (!perfVisible) return;
    const t = now();
    if (!force && t - perfLastDomUpdate < 200) return;
    perfLastDomUpdate = t;
    const fpsEl = $('perf-fps');
    if (!fpsEl) return;
    fpsEl.textContent = String(perfFps);
    $('perf-pps').textContent = String(perfPps);
    $('perf-ping').textContent = `${perfPingMs} ms`;
    $('perf-size').textContent = `${perfLastPacketKb.toFixed(2)} KB`;
    $('perf-draw').textContent = `${perfDrawMs.toFixed(2)} ms`;
  }

  function renderTasks() {
    const panel = $('task-panel');
    if (role !== 'hider' || eliminated || !tasks) { panel.hidden = true; return; }
    panel.hidden = false;
    const ul = $('task-list');
    ul.innerHTML = '';
    const pts = data.points || {};
    const items = [
      { key: 'diamonds', icon: 'diamond', label: `Elmas topla (${tasks.diamonds}/${tasks.diamondsNeeded})`, pts: `+${pts.diamond} / elmas`, done: tasks.diamonds >= tasks.diamondsNeeded },
      { key: 'statue', icon: 'statue', label: 'Heykeli incele', pts: `+${pts.statue}`, done: tasks.statue },
      { key: 'vip', icon: 'target', label: `VIP ${tasks.vipHits || 0}/${tasks.vipHitsNeeded || 3}`, pts: `+${pts.vip}`, done: tasks.vip },
    ];
    for (const it of items) {
      const li = document.createElement('li');
      if (it.done) li.classList.add('done');
      else if (it.key === tasks.stage) li.classList.add('current');
      else li.classList.add('locked');
      const a = document.createElement('span');
      a.innerHTML = `${ico(it.icon, 'xs')} ${escapeHtml(it.label)}`;
      const b = document.createElement('span'); b.textContent = it.pts;
      li.append(a, b);
      ul.append(li);
    }
  }

  // Bir görevin yanındaysa "Boşluk'a bas" ipucu (sunucudan bağımsız, sadece görsel)
  function updatePrompt() {
    let key = '';
    let html = '';
    const me = myCharId && chars.get(myCharId);
    if (tasks && me && me.last && role === 'hider' && !eliminated) {
      const range = data.interactRange || 40;
      const { x, y } = me.last;
      if (tasks.stage === 'diamonds') {
        const near = diamonds.some((d) => Math.hypot(d.x - x, d.y - y) <= range);
        if (near) { key = 'd'; html = `Boşluk'a bas: ${ico('diamond', 'xs')} Elması al`; }
      } else if (tasks.stage === 'statue') {
        const near = (map.statues || []).some((st) => Math.hypot(st.x - x, st.y - y) <= st.r + range);
        if (near) { key = 's'; html = `Boşluk'a bas: ${ico('statue', 'xs')} Heykeli incele`; }
      } else if (tasks.stage === 'vip' && tasks.vipId) {
        const v = chars.get(tasks.vipId);
        const hitRange = data.vipHitRange || 30;
        if (v && v.last && !(v.flags & 2) && Math.hypot(v.last.x - x, v.last.y - y) <= hitRange) {
          key = `v:${tasks.vipHits || 0}`;
          html = `Boşluk'a bas: ${ico('target', 'xs')} VIP'ye vur (${tasks.vipHits || 0}/${tasks.vipHitsNeeded || 3})`;
        }
      }
    }
    if (key !== lastPrompt) {
      lastPrompt = key;
      const el = $('task-prompt');
      el.innerHTML = html;
      el.hidden = !key;
    }
  }

  function notice(text, tone) {
    const box = $('notices');
    const n = document.createElement('div');
    n.className = `notice notice-${tone}`;
    n.textContent = text;
    box.append(n);
    setTimeout(() => n.classList.add('fade'), 1600);
    setTimeout(() => n.remove(), 2000);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- tur sonu / final ekranları ----------
  function hideOverlay() {
    clearInterval(overlayTimer);
    overlayTimer = null;
    $('overlay').hidden = true;
  }

  function countdown(seconds, fmt) {
    const foot = $('overlay-foot');
    let left = Math.round(seconds);
    foot.textContent = fmt(left);
    clearInterval(overlayTimer);
    overlayTimer = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(overlayTimer); overlayTimer = null; }
      foot.textContent = fmt(Math.max(0, left));
    }, 1000);
  }

  function showRoundEnd(d) {
    running = false;               // çizim donar, tablo üstte görünür
    clearInterval(mouseTimer);
    mouseTimer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    if ($('round-intro')) $('round-intro').hidden = true;
    $('task-prompt').hidden = true;
    if ($('overlay-card')) $('overlay-card').classList.remove('leaderboard-card');
    if ($('overlay-actions')) $('overlay-actions').hidden = true;
    $('overlay-title').textContent = d.reasonText;
    $('overlay-sub').textContent = `Tur ${d.round}/${d.totalRounds} bitti`;
    const table = $('overlay-table');
    table.innerHTML = '';
    const head = table.insertRow();
    for (const h of ['Oyuncu', 'Görevler', 'Bu tur', 'Toplam']) {
      const th = document.createElement('th'); th.textContent = h; head.append(th);
    }
    const rows = [...d.players].sort((a, b) => b.roundScore - a.roundScore);
    for (const p of rows) {
      const tr = table.insertRow();
      if (p.id === myId) tr.classList.add('me');
      const roleIcon = p.role === 'seeker' ? 'seeker' : p.alive ? 'hider' : 'dead';
      tr.insertCell().innerHTML = `${ico(roleIcon, 'xs')} ${escapeHtml(p.name)}`;
      let taskHtml = '—';
      if (p.role === 'hider' && p.tasks) {
        taskHtml = `${ico('diamond', 'xs')} ${p.tasks.diamonds}/${p.tasks.diamondsNeeded} · ${ico('statue', 'xs')} ${p.tasks.statue ? '✔' : '✖'} · ${ico('target', 'xs')} ${p.tasks.vip ? '✔' : '✖'}`;
      }
      tr.insertCell().innerHTML = taskHtml;
      const rc = tr.insertCell();
      rc.className = 'num ' + (p.roundScore > 0 ? 'plus' : p.roundScore < 0 ? 'minus' : '');
      rc.textContent = (p.roundScore > 0 ? '+' : '') + p.roundScore;
      const tc = tr.insertCell(); tc.className = 'num'; tc.textContent = p.score;
    }
    $('overlay').hidden = false;
    const last = d.round >= d.totalRounds;
    const nextInfo = d.next ? `Sıradaki: Tur ${d.next.round}/${d.next.totalRounds} · Avcı: ${d.next.seekerName} · ` : 'Sonraki tur ';
    countdown(d.seconds || 7, (s) => (last ? `Liderlik tablosu ${s} sn içinde` : `${nextInfo}${s} sn içinde başlıyor...`));
  }

  function showFinal(d) {
    running = false;
    clearInterval(mouseTimer);
    mouseTimer = null;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    if ($('round-intro')) $('round-intro').hidden = true;
    if ($('overlay-card')) $('overlay-card').classList.add('leaderboard-card');
    if ($('overlay-actions')) $('overlay-actions').hidden = false;
    sfx('final');
    $('overlay-title').innerHTML = `${ico('trophy', 'md')} Liderlik Tablosu`;
    const winners = (d.players || []).filter((p) => p.rank === 1);
    $('overlay-sub').textContent = winners.length
      ? `${winners.length > 1 ? 'Kazananlar' : 'Kazanan'}: ${winners.map((w) => w.name).join(', ')}`
      : '';
    const table = $('overlay-table');
    table.innerHTML = '';
    const head = table.insertRow();
    for (const h of ['Sıra', 'Oyuncu ve İstatistikler', 'Toplam']) {
      const th = document.createElement('th'); th.textContent = h; head.append(th);
    }
    const MEDALS = { 1: 'medal1', 2: 'medal2', 3: 'medal3' };
    (d.players || []).forEach((p, idx) => {
      const tr = table.insertRow();
      if (p.rank === 1) tr.classList.add('winner');
      if (idx === 0 || p.rank === 1) tr.classList.add('first-row');
      if (p.id === myId) tr.classList.add('me');

      const rankCell = tr.insertCell();
      rankCell.className = 'lb-rank';
      const medal = MEDALS[p.rank];
      rankCell.innerHTML = medal ? `${ico(medal, 'sm')} ${p.rank}` : String(p.rank);

      const playerCell = tr.insertCell();
      const wrap = document.createElement('div');
      wrap.className = 'lb-player';
      const nameEl = document.createElement('span');
      nameEl.className = 'lb-name';
      nameEl.textContent = p.name;
      const statsEl = document.createElement('div');
      statsEl.className = 'lb-stats';
      const st = p.stats || {};
      const seekerLine = document.createElement('span');
      seekerLine.innerHTML = `${ico('seeker', 'xs')} Avcıyken: ${st.caughtPlayers || 0} yakalama · ${st.hitNpcs || 0} masum NPC · ${st.hitVips || 0} VIP`;
      const hiderLine = document.createElement('span');
      hiderLine.innerHTML = `${ico('hider', 'xs')} Saklanırken: ${ico('diamond', 'xs')} ${st.diamonds || 0} elmas · ${ico('statue', 'xs')} ${st.statues || 0} heykel · ${ico('target', 'xs')} ${st.vipsKilled || 0} VIP · ${ico('timer', 'xs')} ${st.survivedRounds || 0} tur hayatta`;
      statsEl.append(seekerLine, hiderLine);
      wrap.append(nameEl, statsEl);
      playerCell.append(wrap);

      const c = tr.insertCell();
      c.className = 'num';
      c.textContent = p.score;
    });
    $('overlay').hidden = false;
    countdown(d.seconds || 15, (s) => `Lobiye dönülüyor... ${s} sn`);
  }

  // ============================================================
  //  ÇİZİM
  // ============================================================
  // Offscreen canvas boyutu: sonlu bir sayı ve en az 1 piksel olmalı (0 / NaN / Infinity asla)
  function safeDim(v) {
    return Number.isFinite(v) && v >= 1 ? Math.ceil(v) : 1;
  }
  // drawImage'a verilecek canvas çizilebilir mi? (genişlik ve yükseklik >= 1)
  function canDraw(c) {
    return !!c && c.width >= 1 && c.height >= 1;
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = safeDim(w);
    c.height = safeDim(h);
    return c;
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    // Pencere küçültülmüş / henüz yerleşmemişse 0 gelebilir: en az 1 piksel kullan
    const w = Math.max(1, canvas.clientWidth || window.innerWidth || 1);
    const h = Math.max(1, canvas.clientHeight || window.innerHeight || 1);
    canvas.width = safeDim(Math.round(w * dpr));
    canvas.height = safeDim(Math.round(h * dpr));
    let scale = Math.min(w / map.width, h / map.height);
    if (!Number.isFinite(scale) || scale <= 0) scale = (view && view.scale) || 1;
    view = { scale, dpr, ox: (w - map.width * scale) / 2, oy: (h - map.height * scale) / 2 };
    buildGround();
  }

  // Zemin, yollar, meydan, ağaç gövdeleri, direkler, çeşme tabanı, heykel kaideleri,
  // çatı yüzeyleri ve yumuşak delik sprite'ları oyun başında / boyut değişiminde BİR KEZ çizilir.
  function buildGround() {
    const k = view.scale * view.dpr;
    bodySpriteCache.clear();
    headSpriteCache.clear();
    deadSpriteCache.clear();
    roofCache.clear();
    roofBuf = null; // Yeni ölçekte yeniden oluşturulsun

    groundCanvas = makeCanvas(map.width * k, map.height * k);
    const g = groundCanvas.getContext('2d');
    g.scale(k, k);

    // Zemin: sıcak Arnavut kaldırımı taş döşeme (belirleyici doku, oyun başında bir kez çizilir)
    const gr = map.ground;
    g.fillStyle = '#d7c6a6';
    g.fillRect(0, 0, map.width, map.height);
    const T = gr.tile || 40;
    const cobbleShades = ['#d9c9aa', '#d1bf9d', '#cbb894', '#dfd0b4'];
    const hashTile = (tx, ty) => {
      const n = Math.sin(tx * 127.1 + ty * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };
    g.strokeStyle = 'rgba(110, 88, 58, 0.24)';
    g.lineWidth = 1.2;
    for (let y = 0; y < map.height; y += T) {
      const rowOff = ((Math.round(y / T)) & 1) ? T * 0.5 : 0;
      for (let x = -T; x < map.width + T; x += T) {
        const hv = hashTile(Math.floor(x / T), Math.floor(y / T));
        g.fillStyle = cobbleShades[Math.floor(hv * cobbleShades.length)];
        rrect(g, x + rowOff + 1.5, y + 1.5, T - 3, T - 3, 5);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255, 250, 238, 0.22)';
        g.fillRect(x + rowOff + 5, y + 3, T - 10, 2);
      }
    }

    // Yürüme yolları + kesme taş kenarlıklar
    for (const p of map.paths) {
      g.fillStyle = '#bca57e';
      g.fillRect(p.x - 3, p.y - 3, p.w + 6, p.h + 6);
      g.fillStyle = '#ebe0c9';
      g.fillRect(p.x, p.y, p.w, p.h);
      g.strokeStyle = 'rgba(128, 102, 68, 0.34)';
      g.lineWidth = 1.2;
      g.beginPath();
      if (p.w > p.h) {
        g.moveTo(p.x, p.y + 4); g.lineTo(p.x + p.w, p.y + 4);
        g.moveTo(p.x, p.y + p.h - 4); g.lineTo(p.x + p.w, p.y + p.h - 4);
        for (let px = p.x + 24; px < p.x + p.w; px += 32) {
          g.moveTo(px, p.y); g.lineTo(px, p.y + 4);
          g.moveTo(px, p.y + p.h - 4); g.lineTo(px, p.y + p.h);
        }
      } else {
        g.moveTo(p.x + 4, p.y); g.lineTo(p.x + 4, p.y + p.h);
        g.moveTo(p.x + p.w - 4, p.y); g.lineTo(p.x + p.w - 4, p.y + p.h);
        for (let py = p.y + 24; py < p.y + p.h; py += 32) {
          g.moveTo(p.x, py); g.lineTo(p.x + 4, py);
          g.moveTo(p.x + p.w - 4, py); g.lineTo(p.x + p.w, py);
        }
      }
      g.stroke();
    }

    // Çeşme etrafındaki radyal taş döşemeli meydan
    if (map.plaza) {
      const { x: px, y: py, r: pr } = map.plaza;
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fillStyle = '#eee3cc';
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = '#bda57c';
      g.stroke();
      g.strokeStyle = 'rgba(135, 110, 74, 0.28)';
      g.lineWidth = 1.4;
      for (const rr of [pr * 0.56, pr * 0.82]) {
        g.beginPath(); g.arc(px, py, rr, 0, Math.PI * 2); g.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        g.beginPath();
        g.moveTo(px + Math.cos(a) * pr * 0.56, py + Math.sin(a) * pr * 0.56);
        g.lineTo(px + Math.cos(a) * pr, py + Math.sin(a) * pr);
        g.stroke();
      }
    }

    // Çatı altındaki zemin tonu
    for (const r of map.roofs) {
      g.fillStyle = r.accent;
      g.globalAlpha = 0.28;
      g.fillRect(r.x, r.y, r.w, r.h);
      g.globalAlpha = 1;
    }

    // Banklar (ahşap + ferforje kolçak), ağaç gövdeleri ve oymalı taş direkler
    for (const o of map.obstacles) {
      if (o.kind === 'bench') {
        const horiz = o.w >= o.h;
        g.fillStyle = 'rgba(48, 30, 16, 0.24)';
        rrect(g, o.x + 3, o.y + 4, o.w, o.h, 4); g.fill();
        g.fillStyle = '#9c663b';
        g.strokeStyle = CHAR_INK;
        g.lineWidth = 1.8;
        rrect(g, o.x, o.y, o.w, o.h, 3.5); g.fill(); g.stroke();
        if (horiz) {
          g.fillStyle = '#b87d4b';
          g.fillRect(o.x + 4, o.y + 2.5, o.w - 8, o.h * 0.34);
          g.strokeStyle = CHAR_INK; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(o.x + 2, o.y + o.h * 0.5); g.lineTo(o.x + o.w - 2, o.y + o.h * 0.5); g.stroke();
          g.fillStyle = '#3b3736';
          rrect(g, o.x + 2, o.y - 1, 5, o.h + 2, 1.5); g.fill(); g.stroke();
          rrect(g, o.x + o.w - 7, o.y - 1, 5, o.h + 2, 1.5); g.fill(); g.stroke();
        } else {
          g.fillStyle = '#b87d4b';
          g.fillRect(o.x + 2.5, o.y + 4, o.w * 0.34, o.h - 8);
          g.strokeStyle = CHAR_INK; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(o.x + o.w * 0.5, o.y + 2); g.lineTo(o.x + o.w * 0.5, o.y + o.h - 2); g.stroke();
          g.fillStyle = '#3b3736';
          rrect(g, o.x - 1, o.y + 2, o.w + 2, 5, 1.5); g.fill(); g.stroke();
          rrect(g, o.x - 1, o.y + o.h - 7, o.w + 2, 5, 1.5); g.fill(); g.stroke();
        }
      } else if (o.kind === 'tree') {
        g.fillStyle = 'rgba(48, 30, 16, 0.24)';
        g.beginPath(); g.ellipse(o.x + 4, o.y + 9, o.r + 11, (o.r + 11) * 0.56, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#734d30';
        g.strokeStyle = CHAR_INK; g.lineWidth = 1.8;
        rrect(g, o.x - 6, o.y - 4, 12, 14, 3); g.fill(); g.stroke();
      } else if (o.kind === 'pillar') {
        g.fillStyle = 'rgba(48, 30, 16, 0.25)';
        g.beginPath(); g.ellipse(o.x + 2, o.y + 3.5, o.r + 2, (o.r + 2) * 0.65, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#999082';
        g.strokeStyle = CHAR_INK; g.lineWidth = 1.6;
        g.beginPath(); g.arc(o.x, o.y, o.r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#cfc5b4';
        g.beginPath(); g.arc(o.x - 0.8, o.y - 0.8, o.r * 0.62, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }

    // Çeşme havuzu tabanı (kesme taş kenarlık + oyma orta sütun)
    if (map.fountain) {
      const { x, y, r } = map.fountain;
      g.fillStyle = 'rgba(48, 30, 16, 0.26)';
      g.beginPath(); g.ellipse(x + 3, y + 6, r + 4, (r + 4) * 0.88, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#a59a8c';
      g.strokeStyle = CHAR_INK; g.lineWidth = 2.2;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#d4cab9';
      g.beginPath(); g.arc(x, y, r - 4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(54, 31, 20, 0.42)'; g.lineWidth = 1.2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.moveTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10));
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.stroke();
      }
      const water = g.createRadialGradient(x - 4, y - 4, 4, x, y, r - 9);
      water.addColorStop(0, '#9be4ff');
      water.addColorStop(0.6, '#48b2e3');
      water.addColorStop(1, '#2b7ea8');
      g.fillStyle = water;
      g.strokeStyle = CHAR_INK; g.lineWidth = 1.6;
      g.beginPath(); g.arc(x, y, r - 9, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#c4b9a6';
      g.strokeStyle = CHAR_INK; g.lineWidth = 1.8;
      g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ebe3d3';
      g.beginPath(); g.arc(x - 1, y - 1, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // 6 küçük heykelin yivli taş kaideleri
    for (const s of map.statues || []) {
      g.fillStyle = 'rgba(48, 30, 16, 0.25)';
      g.beginPath(); g.ellipse(s.x + 3, s.y + 5, s.r + 4, (s.r + 4) * 0.62, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#998f82'; g.strokeStyle = CHAR_INK; g.lineWidth = 1.8;
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#cdc3b2';
      g.beginPath(); g.arc(s.x, s.y - 1, s.r - 3.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#b4aa9a';
      rrect(g, s.x - 7, s.y - 19, 14, 18, 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(54, 31, 20, 0.3)'; g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(s.x - 2.5, s.y - 17); g.lineTo(s.x - 2.5, s.y - 3);
      g.moveTo(s.x + 2.5, s.y - 17); g.lineTo(s.x + 2.5, s.y - 3);
      g.stroke();
      g.fillStyle = '#dad1c1'; g.strokeStyle = CHAR_INK; g.lineWidth = 1.7;
      rrect(g, s.x - 9.5, s.y - 23, 19, 5, 2); g.fill(); g.stroke();
    }

    g.strokeStyle = CHAR_INK;
    g.lineWidth = 4;
    g.strokeRect(2, 2, map.width - 4, map.height - 4);

    // Ağaç tepesi (çok katmanlı yaprak kümeli canopy sprite'ı bir kez hazırlanır)
    const cr = 30;
    const canopyHalf = 44;
    const cSize = safeDim(canopyHalf * 2 * k);
    canopyCanvas = makeCanvas(cSize, cSize);
    const cc = canopyCanvas.getContext('2d');
    cc.scale(k, k);
    cc.translate(canopyHalf, canopyHalf);
    const puffs = [
      [0, 0, cr * 0.92], [-cr * 0.45, -cr * 0.12, cr * 0.56], [cr * 0.48, -cr * 0.08, cr * 0.54],
      [-cr * 0.22, -cr * 0.48, cr * 0.52], [cr * 0.25, -cr * 0.45, cr * 0.5],
      [-cr * 0.3, cr * 0.35, cr * 0.48], [cr * 0.3, cr * 0.34, cr * 0.48],
    ];
    cc.fillStyle = CHAR_INK;
    for (const [px, py, pr] of puffs) { cc.beginPath(); cc.arc(px, py, pr + 2.2, 0, Math.PI * 2); cc.fill(); }
    cc.fillStyle = '#3f7f38';
    for (const [px, py, pr] of puffs) { cc.beginPath(); cc.arc(px, py, pr, 0, Math.PI * 2); cc.fill(); }
    cc.fillStyle = '#5ca849';
    for (const [px, py, pr] of puffs.slice(0, 5)) { cc.beginPath(); cc.arc(px - 1.5, py - 2.5, pr * 0.84, 0, Math.PI * 2); cc.fill(); }
    cc.fillStyle = '#85cc5e';
    cc.beginPath(); cc.arc(-cr * 0.3, -cr * 0.32, cr * 0.42, 0, Math.PI * 2); cc.fill();
    cc.beginPath(); cc.arc(cr * 0.14, -cr * 0.42, cr * 0.26, 0, Math.PI * 2); cc.fill();
    cc.fillStyle = '#ffd166';
    for (const [fx, fy] of [[-8, -10], [9, -4], [-3, 6]]) {
      cc.beginPath(); cc.arc(fx, fy, 2.2, 0, Math.PI * 2); cc.fill();
    }

    // 4 çatı yüzeyi bir kez kendi offscreen canvas'larına çizilir:
    // opak (avcı) ve yarı saydam (saklanan) sürüm + piksel boyutu (bw, bh)
    for (const r of map.roofs) {
      const bw = safeDim(r.w * k);
      const bh = safeDim(r.h * k);
      const opaqueC = makeCanvas(bw, bh);
      const og = opaqueC.getContext('2d');
      og.scale(k, k);
      og.translate(-r.x, -r.y);
      drawRoofSurface(og, r, 1);
      const transC = makeCanvas(bw, bh);
      const tg = transC.getContext('2d');
      tg.globalAlpha = 0.46;
      tg.drawImage(opaqueC, 0, 0);
      tg.globalAlpha = 0.9;
      tg.scale(k, k);
      tg.translate(-r.x, -r.y);
      drawRoofLabel(tg, r);
      roofCache.set(r.id, { opaque: opaqueC, translucent: transC, bw, bh });
    }

    // Yumuşak kenarlı nişangâh deliği (maske + kenar gölgesi) sprite'ları bir kez hazırlanır
    const peekR = (data && data.peekRadius) || 80;
    const pSize = safeDim(peekR * 2 * k);
    peekMaskCanvas = makeCanvas(pSize, pSize);
    const pm = peekMaskCanvas.getContext('2d');
    pm.scale(k, k);
    const mGrad = pm.createRadialGradient(peekR, peekR, peekR * 0.72, peekR, peekR, peekR);
    mGrad.addColorStop(0, 'rgba(0,0,0,1)');
    mGrad.addColorStop(1, 'rgba(0,0,0,0)');
    pm.fillStyle = mGrad;
    pm.beginPath();
    pm.arc(peekR, peekR, peekR, 0, Math.PI * 2);
    pm.fill();

    peekRimCanvas = makeCanvas(pSize, pSize);
    const pr = peekRimCanvas.getContext('2d');
    pr.scale(k, k);
    const rGrad = pr.createRadialGradient(peekR, peekR, peekR * 0.72, peekR, peekR, peekR);
    rGrad.addColorStop(0, 'rgba(0,0,0,0)');
    rGrad.addColorStop(0.85, 'rgba(20,12,8,0.28)');
    rGrad.addColorStop(1, 'rgba(20,12,8,0)');
    pr.fillStyle = rGrad;
    pr.beginPath();
    pr.arc(peekR, peekR, peekR, 0, Math.PI * 2);
    pr.fill();
  }

  // Aynı çizim hatası konsola saniyede en fazla bir kez yazılır
  let lastDrawErrMsg = '';
  let lastDrawErrAt = 0;
  function reportDrawError(err) {
    const msg = (err && err.message) || String(err);
    const tNow = now();
    if (msg !== lastDrawErrMsg || tNow - lastDrawErrAt >= 1000) {
      lastDrawErrMsg = msg;
      lastDrawErrAt = tNow;
      console.error('[çizim hatası]', err);
    }
  }

  // Her karenin başında canvas durumunu sıfırla (transform, saydamlık, birleştirme modu)
  function resetCtxState() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame() {
    if (!running) return;
    // Döngü bir hatada durmasın: bir sonraki kare en başta istenir
    raf = requestAnimationFrame(frame);
    const t0 = now();
    try {
      resetCtxState();
      draw(t0);
    } catch (err) {
      reportDrawError(err);
      // Yarıda kalan save() yığınını temizle ki sonraki karelere taşmasın
      if (typeof ctx.reset === 'function') ctx.reset();
      else { const w = canvas.width; canvas.width = w; }
    }
    const drawCost = now() - t0;
    perfDrawMs = perfDrawMs ? perfDrawMs * 0.85 + drawCost * 0.15 : drawCost;
    perfFrameCount++;
    if (t0 - perfFpsWindowStart >= 500) {
      perfFps = Math.min(144, Math.round((perfFrameCount * 1000) / Math.max(1, t0 - perfFpsWindowStart)));
      perfFrameCount = 0;
      perfFpsWindowStart = t0;
    }
    try {
      updatePrompt();
      renderSkillHud();
      if (role === 'seeker') renderGun();
      renderPerfHud(false);
    } catch (err) {
      reportDrawError(err);
    }
  }

  // Ara doldurma: render zamanı için konum/açı örnekle (100 ms geriden yumuşak geçiş)
  function sample(c, rt) {
    const b = c.buf;
    if (b.length === 0) return null;
    if (rt <= b[0].t) return b[0];
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= rt) {
        if (i === b.length - 1) return b[i];
        const p = b[i], q = b[i + 1];
        const f = (rt - p.t) / Math.max(1, q.t - p.t);
        return { x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f), a: lerpAngle(p.a, q.a, f) };
      }
    }
    return b[0];
  }

  function isPointUnderAnyRoof(x, y) {
    if (!map || !map.roofs) return false;
    for (const rf of map.roofs) {
      if (x >= rf.x && x <= rf.x + rf.w && y >= rf.y && y <= rf.y + rf.h) return true;
    }
    return false;
  }

  function draw(t = now()) {
    const frameDt = Math.min(50, Math.max(1, t - (lastFrameAt || t)));
    lastFrameAt = t;
    const fadeMs = (data && data.charFadeMs) || DEFAULT_FADE_MS;
    const rt = t - INTERP_DELAY;
    const W = canvas.width, H = canvas.height;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1f1a17';
    ctx.fillRect(0, 0, W, H);

    const k = view.scale * view.dpr;
    ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, map.width, map.height);
    ctx.clip();

    // Sabit arka planı tek seferde kopyala
    ctx.setTransform(1, 0, 0, 1, view.ox * view.dpr, view.oy * view.dpr);
    if (canDraw(groundCanvas)) ctx.drawImage(groundCanvas, 0, 0);
    ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);

    // Çeşme su halkası ve 6 heykelin değişebilen üst figürleri
    if (map.fountain) drawFountainRipples(map.fountain, t);
    for (const st of map.statues || []) drawStatueFigure(st);

    const peekR = (data && data.peekRadius) || 80;
    const peekOn = role === 'seeker' && phase === 'play' && mouse.inside && isPointUnderAnyRoof(mouse.x, mouse.y);

    // Karakterleri Y koordinatına göre sırala; görünür alana girip çıkanları 150 ms'de yumuşakça belir/kaybol
    const vipId = tasks && tasks.vipId;
    const items = [];
    const roofVipOverlay = [];
    for (const [id, c] of chars) {
      if (c.visible) {
        c.alpha = Math.min(1, (c.alpha ?? 1) + frameDt / fadeMs);
      } else {
        c.alpha = Math.max(0, (c.alpha ?? 0) - frameDt / fadeMs);
      }
      if (c.alpha <= 0.01) continue;

      const s = sample(c, rt);
      if (!s) continue;
      const look = looks.get(id);
      if (!look) continue;
      const dead = (c.flags & 2) !== 0;
      const moving = (c.flags & 1) !== 0;
      const seekerVipHp = role === 'seeker' && !dead ? seekerVips.get(id) : undefined;
      const alpha = c.alpha;

      // Avcıda çatı altındaki normal karakterler (140 br ön yükleme ile gelenler) farenin GERÇEK konumundaki
      // 80 birimlik deliğe göre kırpılır (clip); 80 br dışındakiler çizilmez.
      const underRoofChar = role === 'seeker' && seekerVipHp === undefined && isPointUnderAnyRoof(s.x, s.y);
      if (underRoofChar) {
        if (!peekOn || Math.hypot(s.x - mouse.x, s.y - mouse.y) > peekR + 18) continue;
      }

      const renderFn = () => {
        if (underRoofChar) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(mouse.x, mouse.y, peekR, 0, Math.PI * 2);
          ctx.clip();
          drawChar(
            s.x, s.y, s.a, moving, dead, look, c.prog,
            id === myCharId && !eliminated, id === vipId && !dead, seekerVipHp, id, t, alpha,
          );
          ctx.restore();
        } else {
          drawChar(
            s.x, s.y, s.a, moving, dead, look, c.prog,
            id === myCharId && !eliminated, id === vipId && !dead, seekerVipHp, id, t, alpha,
          );
        }
      };

      items.push({
        y: s.y + (dead ? -6 : 0),
        fn: renderFn,
      });
      if (seekerVipHp !== undefined) {
        roofVipOverlay.push({ y: s.y, fn: renderFn });
      }
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.fn();

    for (const o of map.obstacles) if (o.kind === 'tree') drawCanopy(o, k);

    for (const r of map.roofs) drawRoof(r, peekOn, peekR, k);

    // Elmaslar çatının üstüne çizilir; avcı kapalı alandaki elmasları da her zaman görür
    for (const d of diamonds) drawDiamond(d, t);

    // Aktif VIP'ler kapalı alanlarda da avcıya görünür
    if (roofVipOverlay.length) {
      roofVipOverlay.sort((a, b) => a.y - b.y);
      for (const it of roofVipOverlay) it.fn();
    }

    // Heykel görevi açıkken saklananın ekranında heykellerin üstünde küçük 🗿 işareti
    if (role === 'hider' && !eliminated && tasks && tasks.stage === 'statue') {
      drawStatueMarkers(t);
    }

    // Kalabalığı Azalt puf efektleri
    puffs = puffs.filter((p) => t - p.t0 < p.dur);
    for (const p of puffs) drawPuff(p, t);

    // Elmas alma parlaması
    sparkles = sparkles.filter((s) => t - s.t0 < SPARKLE_MS);
    for (const s of sparkles) drawSparkle(s, t);

    // Sis bulutları (avcıya opak, saklananlara yarı saydam)
    for (const sm of smokes) drawSmoke(sm, t);

    // Radar bombaları (0,8 sn düşüş + gölge, 3 sn 130 br alan + avcıya oyuncu sayısı)
    for (const rb of radars) drawRadar(rb, t);

    // Kıyafet değiştirme: sadece kendi ekranında karakterin etrafında 1 sn parlak halka patlaması
    if (disguiseRing && role === 'hider' && myCharId) {
      const f = (t - disguiseRing.t0) / Math.max(1, disguiseRing.dur);
      if (f >= 1 || f < 0) {
        disguiseRing = null;
      } else {
        const me = chars.get(myCharId);
        const s = me && sample(me, rt);
        if (s) drawDisguiseRing(s.x, s.y, f);
      }
    }

    // Saklananların ok işaretleri: çatıların ve sisin üstüne çizilir; avcı ekranında ASLA çizilmez
    if (role === 'hider') {
      drawHiderArrows(t, rt);
    }

    shots = shots.filter((s) => t - s.t0 < 320);
    for (const s of shots) drawShot(s, t);

    ctx.restore();

    if (t < flashUntil) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, 0, W, H);
      ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);
    }

    if (role === 'seeker' && mouse.inside && radarAiming) drawRadarAim();
  }

  // ---------- elmas (çok yüzeyli parlak kristal) ----------
  function drawDiamond(d, t) {
    const x = d.x, y = d.y;
    const bob = Math.sin(t / 380 + d.id) * 1.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(48, 30, 16, 0.22)';
    ctx.beginPath(); ctx.ellipse(0, 8, 7.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bob);
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.65;
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#47d9ff';
    ctx.beginPath();
    ctx.moveTo(0, -9.5); ctx.lineTo(8.5, -1.5); ctx.lineTo(0, 8.5); ctx.lineTo(-8.5, -1.5); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1ba4cc';
    ctx.beginPath(); ctx.moveTo(0, -1.5); ctx.lineTo(8.5, -1.5); ctx.lineTo(0, 8.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8f8ff';
    ctx.beginPath(); ctx.moveTo(0, -9.5); ctx.lineTo(4.2, -1.5); ctx.lineTo(-4.2, -1.5); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -9.5); ctx.lineTo(8.5, -1.5); ctx.lineTo(0, 8.5); ctx.lineTo(-8.5, -1.5); ctx.closePath();
    ctx.stroke();
    const sp = 0.55 + Math.sin(t / 240 + d.id) * 0.45;
    ctx.fillStyle = `rgba(255, 255, 255, ${sp})`;
    ctx.beginPath(); ctx.arc(-3.2, -4.5, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- dekor, çeşme ve 6 küçük heykel ----------
  function drawCanopy(o, k) {
    const half = 44;
    if (canDraw(canopyCanvas)) {
      ctx.drawImage(canopyCanvas, 0, 0, canopyCanvas.width, canopyCanvas.height, o.x - half, o.y - 8 - half, half * 2, half * 2);
      return;
    }
    const r = o.r + 10;
    ctx.fillStyle = '#4f9d48';
    ctx.beginPath(); ctx.arc(o.x, o.y - 8, r, 0, Math.PI * 2); ctx.fill();
  }

  function drawFountainRipples(f, t) {
    const { x, y, r } = f;
    // Su dalgası halkaları + 4 köşeli fıskiye su yayları
    for (let i = 0; i < 2; i++) {
      const p = ((t / 1300) + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 9 + p * (r - 20), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(230, 250, 255, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const reach = (r - 15) * (0.78 + Math.sin(t / 220 + i) * 0.08);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * reach, y + Math.sin(a) * reach, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#d9f6ff';
    ctx.beginPath(); ctx.arc(x, y - 1, 2.5 + Math.sin(t / 150) * 0.7, 0, Math.PI * 2); ctx.fill();
  }

  function drawStatueFigure(s) {
    // Yivli kaide groundCanvas'ta önbellekli; burada yalnız üstteki kalın konturlu parlak figür çizilir
    const fig = statues.get(s.id) || { shape: 'star', color: '#d4a62a' };
    const cx = s.x, cy = s.y - 33, R = 9.5;
    ctx.save();
    ctx.fillStyle = fig.color;
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (fig.shape) {
      case 'circle': ctx.arc(cx, cy, R, 0, Math.PI * 2); break;
      case 'square': rrect(ctx, cx - R + 1, cy - R + 1, (R - 1) * 2, (R - 1) * 2, 2.5); break;
      case 'triangle': ctx.moveTo(cx, cy - R); ctx.lineTo(cx + R, cy + R - 1); ctx.lineTo(cx - R, cy + R - 1); ctx.closePath(); break;
      case 'diamond': ctx.moveTo(cx, cy - R); ctx.lineTo(cx + R, cy); ctx.lineTo(cx, cy + R); ctx.lineTo(cx - R, cy); ctx.closePath(); break;
      default: // star
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 === 0 ? R + 1 : R * 0.45;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath(); ctx.arc(cx - 2.6, cy - 3, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawStatueMarkers(t) {
    ctx.save();
    for (const s of map.statues || []) {
      const y = s.y - 52 + Math.sin(t / 280 + s.id) * 2.5;
      ctx.save();
      ctx.translate(s.x, y);
      // Koyu konturlu parlayan yönlendirme oku / elmas işaretçi
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = CHAR_INK;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-6.5, -2);
      ctx.lineTo(-2.5, -2);
      ctx.lineTo(-2.5, -8);
      ctx.lineTo(2.5, -8);
      ctx.lineTo(2.5, -2);
      ctx.lineTo(6.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRoofLabel(g, r) {
    g.save();
    g.font = '700 20px Fredoka, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(30, 16, 8, 0.55)';
    g.fillText(r.name, r.x + r.w / 2 + 1.5, r.y + r.h / 2 + 1.5);
    g.fillStyle = '#fff';
    g.fillText(r.name, r.x + r.w / 2, r.y + r.h / 2);
    g.restore();
  }

  function drawRoofSurface(g, r, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.beginPath();
    g.rect(r.x, r.y, r.w, r.h);
    g.clip();
    g.fillStyle = r.color;
    g.fillRect(r.x, r.y, r.w, r.h);

    if (r.style === 'tiles') {
      // Kavisli terracotta kiremit dizileri + orta mahya kirişi
      const rowH = 16, colW = 22;
      for (let y = r.y - 4; y < r.y + r.h + rowH; y += rowH) {
        const off = (Math.floor((y - r.y) / rowH) & 1) ? colW * 0.5 : 0;
        for (let x = r.x - colW; x < r.x + r.w + colW; x += colW) {
          g.fillStyle = ((Math.floor(x / colW) + Math.floor(y / rowH)) & 1) ? '#b85035' : '#9f4129';
          g.strokeStyle = 'rgba(54, 31, 20, 0.45)';
          g.lineWidth = 1.3;
          rrect(g, x + off, y, colW - 1, rowH + 2, [0, 0, 7, 7]);
          g.fill(); g.stroke();
          g.fillStyle = 'rgba(255, 220, 180, 0.16)';
          g.fillRect(x + off + 3, y + 2, colW - 7, 2.5);
        }
      }
      g.fillStyle = '#7d2f1d';
      g.fillRect(r.x, r.y + r.h / 2 - 5, r.w, 10);
      g.strokeStyle = CHAR_INK; g.lineWidth = 1.8;
      g.strokeRect(r.x, r.y + r.h / 2 - 5, r.w, 10);
    } else if (r.style === 'planks') {
      // Sıcak ahşap kalaslar + çivi başları + üst/alt ahşap kiriş
      const pw = 22;
      for (let x = r.x; x < r.x + r.w; x += pw) {
        g.fillStyle = ((Math.floor((x - r.x) / pw)) & 1) ? '#7a4d2c' : '#6b4224';
        g.fillRect(x, r.y, pw, r.h);
        g.strokeStyle = 'rgba(42, 22, 10, 0.45)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x, r.y); g.lineTo(x, r.y + r.h); g.stroke();
        g.fillStyle = '#3a2415';
        for (const ny of [r.y + 12, r.y + r.h - 12]) {
          g.beginPath(); g.arc(x + pw * 0.5, ny, 1.7, 0, Math.PI * 2); g.fill();
        }
      }
      g.fillStyle = '#59351c';
      g.fillRect(r.x, r.y + 8, r.w, 8);
      g.fillRect(r.x, r.y + r.h - 16, r.w, 8);
    } else if (r.style === 'glass') {
      // Ferforje çerçeveli cam pasaj + çapraz güneş yansımaları
      const grad = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      grad.addColorStop(0, '#4f82a3');
      grad.addColorStop(0.5, '#3b6785');
      grad.addColorStop(1, '#2f536e');
      g.fillStyle = grad;
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = 'rgba(220, 246, 255, 0.22)';
      g.beginPath();
      g.moveTo(r.x + r.w * 0.12, r.y); g.lineTo(r.x + r.w * 0.34, r.y);
      g.lineTo(r.x + r.w * 0.06, r.y + r.h); g.lineTo(r.x - r.w * 0.12, r.y + r.h);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(r.x + r.w * 0.56, r.y); g.lineTo(r.x + r.w * 0.68, r.y);
      g.lineTo(r.x + r.w * 0.4, r.y + r.h); g.lineTo(r.x + r.w * 0.28, r.y + r.h);
      g.closePath(); g.fill();
      g.strokeStyle = '#253947'; g.lineWidth = 3.2;
      for (let x = r.x; x <= r.x + r.w; x += 40) { g.beginPath(); g.moveTo(x, r.y); g.lineTo(x, r.y + r.h); g.stroke(); }
      for (let y = r.y; y <= r.y + r.h; y += 40) { g.beginPath(); g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); g.stroke(); }
    } else {
      // Pazar Tentesi: kırmızı-krem çizgili kumaş + yumuşak kat gölgesi + alt fırfır şeridi
      const sw = 22;
      for (let x = r.x; x < r.x + r.w + sw; x += sw) {
        g.fillStyle = ((Math.floor((x - r.x) / sw)) & 1) ? '#f7eedb' : '#d6453c';
        g.fillRect(x, r.y, sw, r.h);
        g.fillStyle = 'rgba(54, 31, 20, 0.08)';
        g.fillRect(x + sw - 3, r.y, 3, r.h);
      }
      g.fillStyle = 'rgba(54, 31, 20, 0.15)';
      g.fillRect(r.x, r.y + r.h - 14, r.w, 14);
    }
    g.restore();

    if (alpha >= 0.9) drawRoofLabel(g, r);
  }

  function circleIntersectsRect(cx, cy, cr, r) {
    const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
    const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= cr * cr;
  }

  function drawRoof(r, peekOn, peekR, k) {
    const opaque = role === 'seeker';
    const cached = roofCache.get(r.id);
    // Çatı zemin gölgesi
    ctx.fillStyle = opaque ? 'rgba(42, 24, 12, 0.28)' : 'rgba(42, 24, 12, 0.12)';
    ctx.fillRect(r.x + 5, r.y + 6, r.w, r.h);
    if (!opaque) {
      if (cached && canDraw(cached.translucent)) {
        ctx.drawImage(cached.translucent, 0, 0, cached.translucent.width, cached.translucent.height, r.x, r.y, r.w, r.h);
      } else {
        drawRoofSurface(ctx, r, 0.45);
      }
    } else if (!peekOn || !circleIntersectsRect(mouse.x, mouse.y, peekR, r)) {
      drawOpaqueRoof(r, cached);
    } else {
      // Delik tamponu her zaman çatının TAMAMI kadar (kesişim kadar değil), en az 1 piksel
      const bw = cached ? safeDim(cached.bw) : safeDim(r.w * k);
      const bh = cached ? safeDim(cached.bh) : safeDim(r.h * k);
      if (!roofBuf) roofBuf = makeCanvas(bw, bh);
      if (roofBuf.width !== bw || roofBuf.height !== bh) {
        roofBuf.width = bw;
        roofBuf.height = bh;
      }
      if (!canDraw(roofBuf) || !Number.isFinite(mouse.x) || !Number.isFinite(mouse.y)) {
        // Güvenli geri dönüş: çatıyı normal (opak, deliksiz) çiz
        drawOpaqueRoof(r, cached);
      } else {
        const rc = roofBuf.getContext('2d');
        rc.setTransform(1, 0, 0, 1, 0, 0);
        rc.globalAlpha = 1;
        rc.globalCompositeOperation = 'source-over';
        rc.clearRect(0, 0, bw, bh);
        if (cached && canDraw(cached.opaque)) {
          rc.drawImage(cached.opaque, 0, 0, cached.opaque.width, cached.opaque.height, 0, 0, bw, bh);
        } else {
          rc.save();
          rc.scale(k, k);
          rc.translate(-r.x, -r.y);
          drawRoofSurface(rc, r, 1);
          rc.restore();
        }
        rc.save();
        rc.scale(k, k);
        rc.translate(-r.x, -r.y);
        rc.globalCompositeOperation = 'destination-out';
        if (canDraw(peekMaskCanvas)) {
          rc.drawImage(peekMaskCanvas, 0, 0, peekMaskCanvas.width, peekMaskCanvas.height, mouse.x - peekR, mouse.y - peekR, peekR * 2, peekR * 2);
        } else {
          rc.fillStyle = 'rgba(0,0,0,1)';
          rc.beginPath();
          rc.arc(mouse.x, mouse.y, peekR, 0, Math.PI * 2);
          rc.fill();
        }
        rc.restore();

        ctx.drawImage(roofBuf, 0, 0, bw, bh, r.x, r.y, r.w, r.h);

        // Yumuşak delik kenarı gölgesi (hazır sprite ile, her karede gradyan oluşturmadan)
        if (canDraw(peekRimCanvas)) {
          ctx.save();
          ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
          ctx.drawImage(peekRimCanvas, 0, 0, peekRimCanvas.width, peekRimCanvas.height, mouse.x - peekR, mouse.y - peekR, peekR * 2, peekR * 2);
          ctx.restore();
        }
      }
    }

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = CHAR_INK;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }

  function drawOpaqueRoof(r, cached) {
    if (cached && canDraw(cached.opaque)) {
      ctx.drawImage(cached.opaque, 0, 0, cached.opaque.width, cached.opaque.height, r.x, r.y, r.w, r.h);
    } else {
      drawRoofSurface(ctx, r, 1);
    }
  }

  // ---------- 2D chibi karakter önbelleği (gövde + kafa/şapka + ölü) ----------
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    if (typeof g.roundRect === 'function') {
      g.roundRect(x, y, w, h, r);
      return;
    }
    const rad = Array.isArray(r) ? r[0] : r;
    const rr = Math.min(rad, w / 2, h / 2);
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rr);
    g.lineTo(x + w, y + h - rr);
    g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    g.lineTo(x + rr, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rr);
    g.lineTo(x, y + rr);
    g.quadraticCurveTo(x, y, x + rr, y);
    g.closePath();
  }

  function normIdx(v, len) {
    return ((v | 0) % len + len) % len;
  }

  // Açıyı 4 yöne (down/up/right/left) çevirir; sola bakış sağın aynalanmış halidir
  function angleToDir(a) {
    const cx = Math.cos(a), cy = Math.sin(a);
    if (Math.abs(cx) >= Math.abs(cy)) return cx >= 0 ? 'right' : 'left';
    return cy >= 0 ? 'down' : 'up';
  }

  // Gövde sprite'ı: bacaklar, ayakkabılar, ceket/gövde ve kollar (dir: 'down'|'up'|'side', pose: 'idle'|'walkA'|'walkB'|'inspect')
  function getBodySprite(outfitIdx, skinIdx, dir, pose, k) {
    const oIdx = normIdx(outfitIdx, OUTFITS.length);
    const sIdx = normIdx(skinIdx, SKINS.length);
    const key = `${oIdx}:${sIdx}:${dir}:${pose}:${Math.round(k * 100)}`;
    let sp = bodySpriteCache.get(key);
    if (sp) return sp;

    const half = 22;
    const size = half * 2;
    const pw = safeDim(size * k);
    const c = makeCanvas(pw, pw);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(half, half);

    const shirt = OUTFITS[oIdx];
    const shirtDark = OUTFIT_DARKS[oIdx];
    const inner = OUTFIT_INNERS[oIdx];
    const pants = OUTFIT_PANTS[oIdx];
    const skin = SKINS[sIdx];
    const isSide = dir === 'side';
    const isUp = dir === 'up';
    const step = pose === 'walkA' ? 1 : pose === 'walkB' ? -1 : 0;

    g.strokeStyle = CHAR_INK;
    g.lineWidth = 1.65;
    g.lineJoin = 'round';

    // 1) Bacaklar & ayakkabılar
    if (isSide) {
      const legSwing = step * 3.6;
      // Arka bacak
      g.fillStyle = pants;
      rrect(g, -2.8 - legSwing * 0.65, 4.6, 4.2, 5.6, 1.8); g.fill(); g.stroke();
      g.fillStyle = '#4a3224';
      g.beginPath(); g.ellipse(-0.3 - legSwing * 0.65, 10.6, 3.2, 2.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      // Ön bacak
      g.fillStyle = pants;
      rrect(g, -1.0 + legSwing * 0.65, 4.6, 4.2, 5.6, 1.8); g.fill(); g.stroke();
      g.fillStyle = '#5c3f2e';
      g.beginPath(); g.ellipse(1.6 + legSwing * 0.65, 10.6, 3.2, 2.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      const lY = step > 0 ? -2.4 : 0;
      const rY = step < 0 ? -2.4 : 0;
      g.fillStyle = pants;
      rrect(g, -5.0, 4.4 + lY, 4.1, 5.6, 1.8); g.fill(); g.stroke();
      g.fillStyle = '#523727';
      g.beginPath(); g.ellipse(-3.0, 10.4 + lY, 2.9, 1.9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = pants;
      rrect(g, 0.9, 4.4 + rY, 4.1, 5.6, 1.8); g.fill(); g.stroke();
      g.fillStyle = '#523727';
      g.beginPath(); g.ellipse(3.0, 10.4 + rY, 2.9, 1.9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // 2) Yan profilde arka kol
    if (isSide) {
      const backArm = -step * 3.3;
      g.fillStyle = shirtDark;
      g.beginPath(); g.ellipse(-4.0 + backArm * 0.45, 1.2, 2.7, 4.3, 0.32, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = skin;
      g.beginPath(); g.arc(-4.0 + backArm * 0.65, 4.8, 2.0, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // 3) Gövde / ceket
    const bw = isSide ? 11.4 : 14.8;
    g.fillStyle = shirt;
    rrect(g, -bw / 2, -4.4, bw, 11.0, 4.6); g.fill();
    g.fillStyle = shirtDark;
    rrect(g, -bw / 2, 3.0, bw, 3.6, [0, 0, 4.6, 4.6]); g.fill();
    if (!isUp && inner !== shirt) {
      g.fillStyle = inner;
      if (isSide) g.fillRect(bw / 2 - 3.8, -3.4, 2.8, 9.0);
      else g.fillRect(-2.2, -3.4, 4.4, 9.2);
    }
    rrect(g, -bw / 2, -4.4, bw, 11.0, 4.6); g.stroke();

    // 4) Ön kollar
    if (isSide) {
      if (pose === 'inspect') {
        // Heykele uzanan inceleme eli (oyuncu ve NPC aynı)
        g.fillStyle = shirt;
        rrect(g, 1.8, -0.8, 6.8, 3.8, 1.8); g.fill(); g.stroke();
        g.fillStyle = skin;
        g.beginPath(); g.arc(9.4, 1.1, 2.2, 0, Math.PI * 2); g.fill(); g.stroke();
      } else {
        const frontArm = step * 3.6;
        g.fillStyle = shirt;
        g.beginPath(); g.ellipse(2.5 + frontArm * 0.45, 1.5, 2.7, 4.3, -0.22 - step * 0.22, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = skin;
        g.beginPath(); g.arc(3.4 + frontArm * 0.68, 4.9, 2.05, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else if (pose === 'inspect') {
      // Ön/arka heykel incelemede hafif öne toplanmış kollar
      for (const side of [-1, 1]) {
        g.fillStyle = shirt;
        g.beginPath(); g.ellipse(side * 7.8, 0.8, 2.6, 4.0, side * -0.22, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = skin;
        g.beginPath(); g.arc(side * 7.2, 4.0, 2.0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else {
      for (const side of [-1, 1]) {
        const sw = side * step * 2.2;
        g.fillStyle = shirt;
        g.beginPath(); g.ellipse(side * 8.6, 1.2 + sw, 2.6, 4.3, side * 0.16, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = skin;
        g.beginPath(); g.arc(side * 8.8, 4.8 + sw, 2.0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }

    sp = { canvas: c, pw, half, size };
    bodySpriteCache.set(key, sp);
    return sp;
  }

  // Kafa + saç + şapka sprite'ı (dir: 'down'|'up'|'side')
  function getHeadSprite(skinIdx, hatIdx, hairIdx, dir, k) {
    const sIdx = normIdx(skinIdx, SKINS.length);
    const hIdx = hatIdx >= 0 ? normIdx(hatIdx, HAT_COLORS.length) : -1;
    const hrIdx = normIdx(hairIdx, HAIR_COLORS.length);
    const key = `${sIdx}:${hIdx}:${hrIdx}:${dir}:${Math.round(k * 100)}`;
    let sp = headSpriteCache.get(key);
    if (sp) return sp;

    const half = 28;
    const size = half * 2;
    const pw = safeDim(size * k);
    const c = makeCanvas(pw, pw);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(half, half);

    const skin = SKINS[sIdx];
    const hair = HAIR_COLORS[hrIdx];
    const isSide = dir === 'side';
    const isUp = dir === 'up';
    const hy = -10.0;
    const hr = 7.6;

    g.strokeStyle = CHAR_INK;
    g.lineWidth = 1.65;
    g.lineJoin = 'round';

    // Kulaklar
    g.fillStyle = skin;
    if (!isSide) {
      g.beginPath(); g.arc(-hr + 0.3, hy + 1.0, 2.2, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(hr - 0.3, hy + 1.0, 2.2, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      g.beginPath(); g.arc(-hr + 1.4, hy + 1.2, 2.1, 0, Math.PI * 2); g.fill(); g.stroke();
    }

    // Kafa
    g.beginPath(); g.arc(0, hy, hr, 0, Math.PI * 2); g.fill(); g.stroke();

    if (isUp) {
      // Yukarı yürürken arka saç görünümü
      g.fillStyle = hair;
      g.beginPath(); g.arc(0, hy, hr, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      // Üst saç / kahkül
      g.fillStyle = hair;
      g.beginPath();
      g.arc(0, hy - 0.7, hr, Math.PI * 1.05, -0.05);
      g.quadraticCurveTo(1.8, hy - 2.0, 0, hy - 3.8);
      g.quadraticCurveTo(-2.7, hy - 1.6, -hr * 0.96, hy - 1.1);
      g.closePath();
      g.fill(); g.stroke();

      // Gözler ve sevimli gülümseme
      const fx = isSide ? 2.5 : 0;
      g.fillStyle = CHAR_INK;
      if (isSide) {
        g.beginPath();
        g.arc(fx - 1.1, hy + 1.1, 1.35, 0, Math.PI * 2);
        g.arc(fx + 2.7, hy + 1.1, 1.35, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        g.arc(-2.5, hy + 1.1, 1.35, 0, Math.PI * 2);
        g.arc(2.5, hy + 1.1, 1.35, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(fx + (isSide ? 0.8 : 0), hy + 3.1, 1.8, 0.2, Math.PI - 0.2);
      g.stroke();
    }

    if (hIdx >= 0) drawHatOn(g, hIdx, hy, hr, dir);

    sp = { canvas: c, pw, half, size };
    headSpriteCache.set(key, sp);
    return sp;
  }

  // Ölü karakter sprite'ı: yerde yatış, X gözler ve yana düşmüş şapka
  function getDeadSprite(outfitIdx, hatIdx, skinIdx, k) {
    const oIdx = normIdx(outfitIdx, OUTFITS.length);
    const sIdx = normIdx(skinIdx, SKINS.length);
    const hIdx = hatIdx >= 0 ? normIdx(hatIdx, HAT_COLORS.length) : -1;
    const key = `${oIdx}:${hIdx}:${sIdx}:${Math.round(k * 100)}`;
    let sp = deadSpriteCache.get(key);
    if (sp) return sp;

    const half = 28;
    const size = half * 2;
    const pw = safeDim(size * k);
    const c = makeCanvas(pw, pw);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(half, half);

    g.globalAlpha = 0.94;
    g.fillStyle = 'rgba(48, 30, 16, 0.28)';
    g.beginPath(); g.ellipse(0, 4, 15.5, 6.2, 0, 0, Math.PI * 2); g.fill();

    g.strokeStyle = CHAR_INK;
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    // Ayaklar
    g.fillStyle = '#4a3224';
    g.beginPath(); g.ellipse(-12, -1.2, 2.9, 2.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-12, 3.0, 2.9, 2.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // Pantolon + gövde
    g.fillStyle = OUTFIT_PANTS[oIdx];
    rrect(g, -10.5, -3.4, 6.0, 8.2, 2.2); g.fill(); g.stroke();
    g.fillStyle = OUTFITS[oIdx];
    rrect(g, -5.5, -5.0, 10.2, 11.4, 3.6); g.fill(); g.stroke();
    // Kafa
    g.fillStyle = SKINS[sIdx];
    g.beginPath(); g.arc(8.4, 0.4, 6.6, 0, Math.PI * 2); g.fill(); g.stroke();
    // X gözler
    g.lineWidth = 1.45;
    for (const ey of [-1.8, 2.7]) {
      g.beginPath();
      g.moveTo(7.0, ey - 1.3); g.lineTo(9.8, ey + 1.3);
      g.moveTo(9.8, ey - 1.3); g.lineTo(7.0, ey + 1.3);
      g.stroke();
    }
    if (hIdx >= 0) {
      g.save();
      g.translate(13.2, 0.4);
      g.rotate(Math.PI / 2);
      drawHatOn(g, hIdx, 6.0, 6.0, 'down');
      g.restore();
    }

    sp = { canvas: c, pw, half, size };
    deadSpriteCache.set(key, sp);
    return sp;
  }

  // ---------- karakter ----------
  function drawChar(x, y, a, moving, dead, look, prog, isMe, isVip, seekerVipHp, id, t, alpha = 1) {
    const R = data.charRadius || 12;
    const k = view.scale * view.dpr;
    ctx.save();
    ctx.translate(x, y);
    if (alpha < 0.999) ctx.globalAlpha = alpha;

    if (dead) {
      const sp = getDeadSprite(look.outfit, look.hat, look.skin, k);
      if (Math.cos(a) < 0) ctx.scale(-1, 1);
      ctx.drawImage(sp.canvas, 0, 0, sp.pw, sp.pw, -sp.half, -sp.half, sp.size, sp.size);
      ctx.restore();
      return;
    }

    const dir4 = angleToDir(a);
    const spriteDir = dir4 === 'left' || dir4 === 'right' ? 'side' : dir4;
    const flipX = dir4 === 'left' ? -1 : 1;
    const inspecting = prog >= 0;

    let pose = 'idle';
    let bob = 0;
    let tilt = 0;
    if (inspecting) {
      pose = 'inspect';
      bob = Math.sin(t / 280 + id) * 0.6;
      tilt = 0.06 * flipX;
    } else if (moving) {
      const cycle = Math.floor(t / 115 + id) & 3;
      pose = cycle === 0 ? 'walkA' : cycle === 2 ? 'walkB' : 'idle';
      const wPhase = t / 115 + id;
      bob = Math.abs(Math.sin(wPhase)) * -2.0;
      tilt = Math.sin(wPhase) * 0.05;
    } else {
      bob = Math.sin(t / 580 + id) * 0.4;
    }

    // VIP işareti: kırmızı kesikli halka (sadece hedefin sahibi görür)
    if (isVip) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -t / 40;
      ctx.strokeStyle = 'rgba(255, 50, 50, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, R + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Yumuşak zemin gölgesi
    ctx.fillStyle = 'rgba(48, 30, 16, 0.25)';
    ctx.beginPath(); ctx.ellipse(0, R - 1, R * 0.9, R * 0.42, 0, 0, Math.PI * 2); ctx.fill();

    const bodySp = getBodySprite(look.outfit, look.skin, spriteDir, pose, k);
    const hairIdx = (look.outfit + look.skin) % HAIR_COLORS.length;
    const headSp = getHeadSprite(look.skin, look.hat, hairIdx, spriteDir, k);

    ctx.save();
    ctx.translate(0, bob);
    if (tilt !== 0) ctx.rotate(tilt);
    if (flipX < 0) ctx.scale(-1, 1);
    ctx.drawImage(bodySp.canvas, 0, 0, bodySp.pw, bodySp.pw, -bodySp.half, -bodySp.half, bodySp.size, bodySp.size);
    ctx.drawImage(headSp.canvas, 0, 0, headSp.pw, headSp.pw, -headSp.half, -headSp.half, headSp.size, headSp.size);
    ctx.restore();

    if (prog >= 0) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(0, 0, R + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, R + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
    }

    const hy = -10.0 + bob;
    const hr = 7.6;
    if (isVip) {
      const fl = Math.sin(t / 300) * 2;
      drawTargetMarker(0, hy - hr - 15 + fl);
      const need = (tasks && tasks.vipHitsNeeded) || 3;
      const hits = (tasks && tasks.vipHits) || 0;
      drawVipNotches(0, hy - hr - 30 + fl, need, Math.max(0, need - hits));
    } else if (seekerVipHp !== undefined) {
      // Avcının gördüğü aktif VIP: özel altın taç ve 3 çentikli can göstergesi (sahibi gizli)
      const fl = Math.sin(t / 300 + id) * 2;
      drawCrownMarker(0, hy - hr - 14 + fl);
      const need = (data && data.vipHitsNeeded) || 3;
      drawVipNotches(0, hy - hr - 30 + fl, need, seekerVipHp);
    }

    ctx.restore();
  }

  // Saklananların başının üstündeki renkli ok işaretleri (çatıların ve sisin üstünde; isim yazmaz)
  function drawHiderArrows(t, rt) {
    if (role !== 'hider' || !hiderArrows.size) return;
    const R = (data && data.charRadius) || 12;
    const ac = (data && data.arrowCfg) || {};
    const baseW = ac.width || 14;
    const baseH = ac.height || 12;
    const headGap = (ac.headGap || 10) + 2;
    const bobAmp = ac.bobAmp || 2.5;
    const hy = -R * 0.85;
    const hr = R * 0.64;
    const bob = Math.sin(t / 460) * bobAmp;

    // Önce diğer saklananların okları, en üste kendi okumuz çizilsin
    const entries = [...hiderArrows.entries()].sort((a, b) => (a[0] === myCharId ? 1 : b[0] === myCharId ? -1 : 0));
    for (const [charId, colorHex] of entries) {
      const c = chars.get(charId);
      if (!c || (c.alpha !== undefined && c.alpha <= 0.01)) continue;
      if ((c.flags & 2) !== 0) continue; // Vurulan (elenen) saklananın oku kaybolur
      const s = sample(c, rt);
      if (!s) continue;

      const isMine = charId === myCharId;
      const w = isMine ? baseW + 2.5 : baseW;
      const h = isMine ? baseH + 2 : baseH;
      const tipY = s.y + hy - hr - headGap + bob;

      ctx.save();
      ctx.translate(s.x, tipY);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w / 2, -h);
      ctx.lineTo(0, -h * 0.78);
      ctx.lineTo(w / 2, -h);
      ctx.closePath();
      ctx.fillStyle = colorHex || '#e74c3c';
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.lineWidth = isMine ? 2.8 : 1.7;
      ctx.strokeStyle = isMine ? '#140c08' : 'rgba(20, 12, 8, 0.88)';
      ctx.stroke();
      ctx.restore();
    }
  }

  // Özel kalın konturlu VIP hedef işareti (saklanan ekranında)
  function drawTargetMarker(cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.6;
    ctx.fillStyle = '#e04235';
    ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e04235';
    ctx.beginPath(); ctx.arc(0, 0, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Özel kalın konturlu altın taç (avcı ekranında aktif VIP üstünde)
  function drawCrownMarker(cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-7.5, 4);
    ctx.lineTo(-6.2, -4.5);
    ctx.lineTo(-2.5, -0.5);
    ctx.lineTo(0, -6.5);
    ctx.lineTo(2.5, -0.5);
    ctx.lineTo(6.2, -4.5);
    ctx.lineTo(7.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e04235';
    ctx.beginPath(); ctx.arc(0, 1.2, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 3 çentikli VIP can göstergesi (her vuruşta 1 çentik eksilir)
  function drawVipNotches(cx, cy, total, hpLeft) {
    const w = 8, h = 5, gap = 3;
    const fullW = total * w + (total - 1) * gap;
    const x0 = cx - fullW / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 8, 0.72)';
    ctx.fillRect(x0 - 2, cy - h / 2 - 2, fullW + 4, h + 4);
    for (let i = 0; i < total; i++) {
      const nx = x0 + i * (w + gap);
      const filled = i < hpLeft;
      ctx.fillStyle = filled ? (hpLeft === 1 ? '#ff4757' : hpLeft === 2 ? '#ffa502' : '#2ed573') : 'rgba(90, 75, 70, 0.55)';
      ctx.fillRect(nx, cy - h / 2, w, h);
      ctx.strokeStyle = filled ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(nx, cy - h / 2, w, h);
    }
    ctx.restore();
  }

  function drawHatOn(g, type, hy, hr, dir = 'down') {
    const col = HAT_COLORS[type % HAT_COLORS.length];
    const top = hy - hr;
    const isSide = dir === 'side';
    const isUp = dir === 'up';
    g.save();
    g.strokeStyle = CHAR_INK;
    g.lineWidth = 1.6;
    g.lineJoin = 'round';

    switch (type) {
      case 0: // kasket
        g.fillStyle = col;
        g.beginPath(); g.arc(0, top + 3.2, hr * 1.05, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        if (!isUp) {
          g.fillStyle = '#fff9f0';
          g.beginPath();
          if (isSide) g.arc(2.2, top + 2.9, hr * 0.62, Math.PI * 1.15, 0);
          else g.arc(0, top + 2.9, hr * 0.6, Math.PI * 1.05, -0.05);
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = col;
          g.beginPath();
          if (isSide) g.ellipse(5.8, top + 3.1, hr * 0.7, 2.2, 0.08, 0, Math.PI * 2);
          else g.ellipse(1.0, top + 3.4, hr * 1.02, 2.4, 0.04, 0, Math.PI * 2);
          g.fill(); g.stroke();
        } else {
          g.fillStyle = CHAR_INK;
          g.beginPath(); g.arc(0, top + 2.9, 2.2, Math.PI, 0); g.fill();
        }
        g.fillStyle = col;
        g.beginPath(); g.arc(0, top - 4.0, 1.35, 0, Math.PI * 2); g.fill(); g.stroke();
        break;
      case 1: // silindir
        g.fillStyle = col;
        g.beginPath(); g.ellipse(0, top + 2.5, hr * 1.35, 3.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        rrect(g, -hr * 0.82, top - 9.5, hr * 1.64, 11.2, 2.2); g.fill(); g.stroke();
        g.fillStyle = '#7ec4f2';
        g.fillRect(-hr * 0.78, top - 2.4, hr * 1.56, 2.7);
        g.strokeRect(-hr * 0.78, top - 2.4, hr * 1.56, 2.7);
        break;
      case 2: // bere (ponponlu)
        g.fillStyle = col;
        g.beginPath(); g.arc(0, top + 3.4, hr * 1.06, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#7fc257';
        rrect(g, -hr * 1.08, top + 0.9, hr * 2.16, 3.4, 1.8); g.fill(); g.stroke();
        g.fillStyle = '#c9f0a1';
        g.beginPath(); g.arc(0, top - 5.6, 3.0, 0, Math.PI * 2); g.fill(); g.stroke();
        break;
      case 3: // kovboy
        g.fillStyle = col;
        g.beginPath(); g.ellipse(0, top + 2.5, hr * 1.62, 4.0, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#a66b3f';
        g.beginPath();
        g.moveTo(-hr * 0.8, top + 2.0);
        g.quadraticCurveTo(-hr * 0.85, top - 7.0, -hr * 0.24, top - 6.0);
        g.quadraticCurveTo(0, top - 4.0, hr * 0.24, top - 6.0);
        g.quadraticCurveTo(hr * 0.85, top - 7.0, hr * 0.8, top + 2.0);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#4a2b18';
        g.fillRect(-hr * 0.74, top - 1.1, hr * 1.48, 2.2);
        break;
      case 4: // bere (fransız)
        g.fillStyle = col;
        g.beginPath(); g.ellipse(isSide ? -0.8 : 1.4, top + 0.5, hr * 1.28, 5.1, isSide ? 0.14 : -0.18, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(0, top - 4.4); g.lineTo(1.6, top - 7.0); g.stroke();
        break;
      default: // parti külahı
        g.fillStyle = col;
        g.beginPath(); g.moveTo(0, top - 11.2); g.lineTo(-hr * 0.8, top + 2.4); g.lineTo(hr * 0.8, top + 2.4); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#ffd166'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-3.2, top - 2.0); g.lineTo(3.2, top - 2.0); g.moveTo(-1.8, top - 5.6); g.lineTo(1.8, top - 5.6); g.stroke();
        g.strokeStyle = CHAR_INK; g.lineWidth = 1.4;
        g.fillStyle = '#ffd166'; g.beginPath(); g.arc(0, top - 11.4, 2.2, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();
  }

  // Kıyafet değiştirince sadece kendi ekranında karakterin etrafında 1 saniyelik parlak halka patlar
  function drawDisguiseRing(x, y, f) {
    const R = (data && data.charRadius) || 12;
    const ease = 1 - (1 - f) * (1 - f);
    const alpha = Math.max(0, 1 - f);
    const outerR = R + 6 + ease * 34;
    const innerR = R + 2 + ease * 20;

    ctx.save();
    ctx.translate(x, y);

    // Parlak dış hale
    ctx.globalAlpha = alpha * 0.45;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 9 * (1 - f * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Ana parlak halka
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 3.5 * (1 - f * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // İkinci iç parlak halka
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = '#5ee7ff';
    ctx.lineWidth = 2.2 * (1 - f * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Kısa parlama ışınları
    if (f < 0.7) {
      const rf = f / 0.7;
      ctx.globalAlpha = (1 - rf) * 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + rf * 0.25;
        const d0 = R + 4 + rf * 16;
        const d1 = d0 + 8 * (1 - rf * 0.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0);
        ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // ---------- puf ve sis efektleri ----------
  function drawPuff(p, t) {
    const f = Math.max(0, Math.min(1, (t - p.t0) / p.dur));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = 1 - f;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + f * 0.4;
      const dist = 4 + f * 18;
      const r = Math.max(2, 9 * (1 - f * 0.45));
      ctx.fillStyle = i % 2 ? '#f5efe6' : '#ffffff';
      ctx.beginPath(); ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Elmas alınınca: büyüyüp sönen halka + dışa saçılan 4 köşeli yıldızcıklar
  function drawSparkle(s, t) {
    const f = Math.max(0, Math.min(1, (t - s.t0) / SPARKLE_MS));
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(0, 0, 6 * (1 - f) + 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5ee7ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 4 + f * 16, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const d = 5 + f * 18;
      const r = 3.2 * (1 - f * 0.6);
      const px = Math.cos(a) * d, py = Math.sin(a) * d;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#bff6ff';
      ctx.beginPath();
      ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.35, py - r * 0.35);
      ctx.lineTo(px + r, py); ctx.lineTo(px + r * 0.35, py + r * 0.35);
      ctx.lineTo(px, py + r); ctx.lineTo(px - r * 0.35, py + r * 0.35);
      ctx.lineTo(px - r, py); ctx.lineTo(px - r * 0.35, py - r * 0.35);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- 1. Çizgi Film Puf Sis Bombası (kalın konturlu, açılış patlaması + dağılış) ----------
  function drawSmoke(sm, t) {
    const r = (data.skillsCfg && data.skillsCfg.smokeRadius) || 90;
    const opaque = role === 'seeker';
    const sec = Math.max(0, Math.ceil(sm.leftMs / 1000));
    const totalMs = Math.max(1, sm.totalMs || 10000);
    const elapsed = Math.max(0, totalMs - sm.leftMs);

    // Açılış zıplamalı büyüme (260 ms) ve son 0,9 sn yumuşak dağılış
    const pop = Math.min(1, elapsed / 260);
    const popScale = pop < 1
      ? 0.35 + (1 - Math.pow(1 - pop, 3)) * 0.65 + Math.sin(pop * Math.PI) * 0.08
      : 1;
    const fade = sm.leftMs < 900 ? Math.max(0.18, sm.leftMs / 900) : 1;
    const rr = r * popScale;

    ctx.save();
    ctx.translate(sm.x, sm.y);
    ctx.globalAlpha = (opaque ? 1 : 0.44) * fade;

    const lobes = 10;
    const pts = [];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2 + t / 4200 + sm.id;
      const wobble = Math.sin(t / 460 + i * 1.7 + sm.id) * 3.2;
      pts.push([Math.cos(a) * (rr * 0.62 + wobble), Math.sin(a) * (rr * 0.62 + wobble), rr * 0.4]);
    }

    // Kalın koyu çizgi film dış silueti
    ctx.fillStyle = '#47525e';
    ctx.beginPath(); ctx.arc(0, 0, rr * 0.88 + 2.6, 0, Math.PI * 2); ctx.fill();
    for (const [px, py, pr] of pts) { ctx.beginPath(); ctx.arc(px, py, pr + 2.6, 0, Math.PI * 2); ctx.fill(); }

    // Alt gölge bulut tabanı
    ctx.fillStyle = '#bcc7d1';
    ctx.beginPath(); ctx.arc(0, 0, rr * 0.88, 0, Math.PI * 2); ctx.fill();
    for (const [px, py, pr] of pts) { ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill(); }

    // Üst parlak kabarık bulut kümeleri
    ctx.fillStyle = '#eef3f7';
    ctx.beginPath(); ctx.arc(-2, -3, rr * 0.72, 0, Math.PI * 2); ctx.fill();
    for (const [px, py, pr] of pts) { ctx.beginPath(); ctx.arc(px - 2, py - 3, pr * 0.76, 0, Math.PI * 2); ctx.fill(); }

    // İnce dönen çizgi film kıvrımları
    ctx.strokeStyle = 'rgba(95, 110, 125, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + t / 2400 + sm.id;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr * 0.25, Math.sin(a) * rr * 0.25, rr * 0.22, a, a + 1.9);
      ctx.stroke();
    }

    // İlk 380 ms açılış şok halkası
    if (elapsed < 380) {
      const bf = elapsed / 380;
      ctx.globalAlpha = (1 - bf) * 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2 * (1 - bf);
      ctx.beginPath(); ctx.arc(0, 0, rr * (0.6 + bf * 0.55), 0, Math.PI * 2); ctx.stroke();
    }

    // Ortada temiz geri sayım kapsülü
    ctx.globalAlpha = (opaque ? 0.92 : 0.82) * fade;
    ctx.fillStyle = 'rgba(54, 65, 74, 0.84)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.4;
    rrect(ctx, -22, -11, 44, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 13px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${sec}s`, 0, 0.5);
    ctx.restore();
  }

  // ---------- radar bombası ----------
  function drawRadar(rb, t) {
    const r = (data && data.skillsCfg && data.skillsCfg.radarRadius) || 130;
    ctx.save();
    ctx.translate(rb.x, rb.y);

    if (!rb.landed) {
      // 0,8 sn düşüş: yerde büyüyen gölge + yukarıdan inen radar bombası
      const p = 1 - Math.max(0, Math.min(1, rb.leftMs / Math.max(1, rb.totalMs)));
      const shadowRx = 6 + p * 14;
      const shadowRy = 3 + p * 7;
      ctx.fillStyle = `rgba(0, 0, 0, ${0.15 + p * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(94, 231, 255, ${0.25 + p * 0.45})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.2 + 0.8 * p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const dropY = -(1 - p * p) * 115;
      drawRadarPod(0, dropY, 10, t, false);
      ctx.restore();
      return;
    }

    // Yere düştü: 3 sn boyunca 130 br alan görünür; sayıyı sadece avcı görür
    const pulse = ((t / 900) % 1);
    ctx.fillStyle = 'rgba(46, 213, 115, 0.13)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(94, 231, 255, ${(1 - pulse) * 0.65})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, pulse * r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(46, 213, 115, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Yerdeki bomba gövdesi ve gölgesi
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    drawRadarPod(0, 0, 11, t, true);

    // Gerçek oyuncu sayısı (sadece avcıya gönderilir ve sadece avcı görür)
    if (role === 'seeker' && typeof rb.count === 'number') {
      const label = String(rb.count);
      ctx.font = '700 36px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(20, 12, 8, 0.88)';
      ctx.strokeText(label, 0, -14);
      ctx.fillStyle = rb.count > 0 ? '#ffd166' : '#dfe6e9';
      ctx.fillText(label, 0, -14);
    }

    ctx.restore();
  }

  // Özel kalın konturlu radar kapsülü (emoji yerine vektör çizim)
  function drawRadarPod(cx, cy, rad, t, active) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#24303a';
    ctx.strokeStyle = CHAR_INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = active ? '#2ed573' : '#47d9ff';
    ctx.beginPath(); ctx.arc(0, 0, rad * 0.64, 0, Math.PI * 2); ctx.fill();

    // Dönen sonar ibresi
    const ang = t / (active ? 260 : 420);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * rad * 0.56, Math.sin(ang) * rad * 0.56);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------- efektler ----------
  function drawShot(s, t) {
    const f = (t - s.t0) / 320;
    const r = 4 + f * 26;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Nişangâh artık gerçek işletim sistemi imlecidir (cursor: url(nisangah.png) / nisangah-kilitli.png).
  // Canvas üzerinde yalnız Radar Bombası nişan modundayken 130 birimlik hedef dairesi sıfır gecikmeyle çizilir.
  function drawRadarAim() {
    if (!radarAiming) return;
    const x = mouse.x, y = mouse.y;
    const r = (data && data.skillsCfg && data.skillsCfg.radarRadius) || 130;
    ctx.save();
    ctx.fillStyle = 'rgba(94, 231, 255, 0.14)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(46, 213, 115, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 13px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Radar (Tıkla)', x, y - 18);
    ctx.restore();
  }

  function getPerfStats() {
    return {
      fps: perfFps,
      pps: perfPps,
      pingMs: perfPingMs,
      lastPacketKb: perfLastPacketKb,
      drawMs: perfDrawMs,
    };
  }

  return { init, start, stop, showRoundEnd, showFinal, getPerfStats };
})();
