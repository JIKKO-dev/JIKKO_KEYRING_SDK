/*! jikko-keyring.js — 직코 AI 키링 웹 시리얼 SDK v0.1 (애니멀키링 Web Serial JSON 프로토콜 v2용)
 *  메이크잇나우 수업용. 학생이 만든 웹페이지는 아래 함수만 쓰면 된다.
 *
 *  연결    keyring.connect()            ← 반드시 버튼 클릭 안에서. 키링 없이 시험: keyring.connect({demo:true})
 *          keyring.disconnect()  keyring.onConnect(fn)  keyring.onDisconnect(fn)  keyring.connected
 *  버튼    keyring.onPress('left'|'right'|'touch', fn)      누를 때 한 번
 *          keyring.onRelease(key, fn(heldMs))                뗄 때 한 번 (누른 시간 ms)
 *          keyring.onHold(key, ms, fn)                       ms 동안 계속 누르고 있으면 한 번
 *          keyring.isPressed(key)
 *  센서    keyring.onSound(fn(db))     소리 크기(dB), 0.2초마다     → keyring.db
 *          keyring.onLight(fn(lux))    밝기(lux), 0.5초마다          → keyring.lux
 *          keyring.onTilt(fn(t))       기울기 t.x(왼쪽 −, 오른쪽 +) t.y t.z (°), 0.05초마다 → keyring.tilt
 *          keyring.onShake(fn(g), 기준=1.5)  기준보다 세게 흔들면 한 번 (0.5초에 한 번까지)
 *  출력    keyring.face('happy')       표정 20가지 (한글 '하트' '웃음'도 됨)
 *          keyring.led('#FF66AA', 30)  LED 4개 색 · 밝기(0~100). 색 이름 'red' '분홍'도 됨
 *          keyring.ledOne(1, 'blue')   LED 하나 (1~4)    keyring.ledOff()
 *          keyring.play('coin')        효과음 8가지      keyring.tone(440, 300)   keyring.stopSound()
 *  확인    keyring.showLog('아이디', 10)  주고받는 쪽지를 그 요소에 보여 준다
 *          keyring.onMessage(fn(msg, dir))  dir: 'in' 키링→웹, 'out' 웹→키링
 */
(function (g) {
  'use strict';
  var FACES = ['neutral','happy','sad','angry','confused','tired','sleep','curious','mischievous','squint','dizzy','wink','exhausted','shy','realized','crying','scared','broken','love','sparkling'];
  var EFFECTS = ['jump','coin','laser','alarm','success','countdown','failure','magic'];
  var FACE_KO = {'기본':'neutral','보통':'neutral','웃음':'happy','웃는':'happy','행복':'happy','기쁨':'happy','슬픔':'sad','화남':'angry','당황':'confused','졸림':'tired','졸린':'tired','잠':'sleep','자는':'sleep','궁금':'curious','장난':'mischievous','찡그림':'squint','어지러움':'dizzy','어지러운':'dizzy','윙크':'wink','지침':'exhausted','부끄러움':'shy','깨달음':'realized','놀람':'realized','깜짝':'realized','울음':'crying','우는':'crying','무서움':'scared','고장':'broken','하트':'love','사랑':'love','반짝':'sparkling','반짝반짝':'sparkling'};
  var FX_KO = {'점프':'jump','코인':'coin','동전':'coin','레이저':'laser','경보':'alarm','알람':'alarm','성공':'success','카운트다운':'countdown','실패':'failure','마법':'magic'};
  var COLORS = {red:'#FF0000','빨강':'#FF0000','빨간색':'#FF0000',orange:'#FF8800','주황':'#FF8800','주황색':'#FF8800',yellow:'#FFC800','노랑':'#FFC800','노란색':'#FFC800',green:'#00CC44','초록':'#00CC44','초록색':'#00CC44',blue:'#0066FF','파랑':'#0066FF','파란색':'#0066FF',sky:'#33BBFF','하늘색':'#33BBFF',purple:'#8A2BE2','보라':'#8A2BE2','보라색':'#8A2BE2',pink:'#FF66AA','분홍':'#FF66AA','분홍색':'#FF66AA',white:'#FFFFFF','흰색':'#FFFFFF','하양':'#FFFFFF',black:'#000000','검정':'#000000'};
  var INTERVAL = { mic: 200, light: 500, motion: 50 };
  var KEYS = ['left', 'right', 'touch'];
  var warn = function (t) { console.warn('[키링 SDK] ' + t); };

  function Keyring() {
    this.connected = false; this.demo = false;
    this.db = null; this.lux = null; this.tilt = { x: 0, y: 0, z: 0 }; this.shake = 0;
    this._L = {}; this._pressed = { left: false, right: false, touch: false }; this._pressId = { left: 0, right: 0, touch: 0 };
    this._holds = []; this._timers = []; this._shakes = []; this._want = {};
    this._lastFace = ''; this._lastLed = ''; this._lastFx = 0; this._q = Promise.resolve();
  }
  var P = Keyring.prototype;
  P._on = function (ev, fn) { if (typeof fn !== 'function') { warn(ev + '에 함수를 넣어 주세요.'); return this; } (this._L[ev] = this._L[ev] || []).push(fn); return this; };
  P._emit = function (ev) { var a = [].slice.call(arguments, 1); (this._L[ev] || []).forEach(function (f) { try { f.apply(null, a); } catch (e) { console.error('[키링 SDK] 내 코드에서 오류가 났어요:', e); } }); };
  P._key = function (k) { k = String(k || '').toLowerCase(); var ko = { '왼쪽': 'left', '오른쪽': 'right', '터치': 'touch', '머리': 'touch' }; k = ko[k] || k; if (KEYS.indexOf(k) < 0) warn('버튼 이름은 left, right, touch 중 하나예요: ' + k); return k; };

  // ── 연결 ──
  P.connect = async function (opt) {
    opt = opt || {};
    if (this.connected) return true;
    if (opt.demo) return this._demoStart();
    if (!('serial' in navigator)) { alert('이 브라우저에서는 키링을 연결할 수 없어요. PC의 크롬이나 엣지로 열어 주세요.'); return false; }
    try { this.port = await navigator.serial.requestPort(); }
    catch (e) { warn('포트를 고르지 않았어요.'); return false; }
    try { await this.port.open({ baudRate: 115200 }); }
    catch (e) { alert('키링을 열 수 없어요. 다른 탭이나 프로그램이 키링을 쓰고 있지 않은지 확인해 주세요.'); return false; }
    var self = this;
    this.writer = this.port.writable.getWriter();
    this.connected = true;
    this._onSerialGone = function (e) { if (e.target === self.port) self._lost(); };
    navigator.serial.addEventListener('disconnect', this._onSerialGone);
    this._readLoop();
    await this._send({ cmd: 'hello' });
    this._applyWants();
    this._emit('connect');
    return true;
  };
  P.disconnect = async function () {
    if (!this.connected) return;
    if (this.demo) { this._demoStop(); return; }
    await this._send({ cmd: 'bye' });
    await new Promise(function (r) { setTimeout(r, 150); });
    this._closing = true;
    try { if (this.reader) await this.reader.cancel(); } catch (e) {}
    try { this.writer.releaseLock(); } catch (e) {}
    try { await this.port.close(); } catch (e) {}
    this._lost();
  };
  P._lost = function () {
    if (!this.connected) return;
    this.connected = false; this._closing = false;
    if (this._onSerialGone) navigator.serial.removeEventListener('disconnect', this._onSerialGone);
    var self = this;
    KEYS.forEach(function (k) { if (self._pressed[k]) { self._pressed[k] = false; self._emit('release', k, 0); } });
    this._timers.forEach(clearTimeout); this._timers = [];
    this._lastFace = ''; this._lastLed = '';
    this._emit('disconnect');
  };
  P.onConnect = function (fn) { return this._on('connect', fn); };
  P.onDisconnect = function (fn) { return this._on('disconnect', fn); };

  P._readLoop = async function () {
    var dec = new TextDecoder(), buf = '';
    try {
      this.reader = this.port.readable.getReader();
      while (true) {
        var r = await this.reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        var i;
        while ((i = buf.indexOf('\n')) >= 0) {
          var line = buf.slice(0, i).replace(/\r$/, '').trim(); buf = buf.slice(i + 1);
          if (!line) continue;
          var msg; try { msg = JSON.parse(line); } catch (e) { warn('읽을 수 없는 줄: ' + line); continue; }
          this._in(msg);
        }
        if (buf.length > 4096) buf = '';
      }
    } catch (e) { if (!this._closing) warn('키링과 연결이 끊겼어요.'); }
    try { this.reader.releaseLock(); } catch (e) {}
    this._lost();
  };

  // ── 받은 쪽지 처리 ──
  P._in = function (m) {
    var self = this;
    this._emit('message', m, 'in');
    switch (m.type) {
      case 'input':
        var k = m.key;
        if (KEYS.indexOf(k) < 0) return;
        if (m.state === 'press') {
          if (this._pressed[k]) return;
          this._pressed[k] = true; var id = ++this._pressId[k];
          this._emit('press', k);
          this._holds.forEach(function (h) {
            if (h.key !== k) return;
            self._timers.push(setTimeout(function () { if (self._pressed[k] && self._pressId[k] === id) { try { h.fn(); } catch (e) { console.error('[키링 SDK] 내 코드에서 오류가 났어요:', e); } } }, h.ms));
          });
        } else if (m.state === 'release') {
          if (!this._pressed[k]) return;
          this._pressed[k] = false; this._emit('release', k, m.held_ms || 0);
        }
        return;
      case 'motion':
        this.tilt = { x: m.tilt_x, y: m.tilt_y, z: m.tilt_z }; this.shake = m.shake_g;
        this._emit('tilt', this.tilt, m);
        var now = Date.now();
        this._shakes.forEach(function (s) { if (m.shake_g > s.min && now - s.last > 500) { s.last = now; try { s.fn(m.shake_g); } catch (e) { console.error('[키링 SDK] 내 코드에서 오류가 났어요:', e); } } });
        return;
      case 'mic': this.db = m.db; this._emit('sound', m.db); return;
      case 'light': this.lux = m.lux; this._emit('light', m.lux); return;
      case 'error': warn('키링이 거절했어요: ' + JSON.stringify(m)); return;
      default: return; // hello, ok, state
    }
  };

  // ── 버튼 · 터치 ──
  P.onPress = function (key, fn) { key = this._key(key); return this._on('press', function (k) { if (k === key) fn(); }); };
  P.onRelease = function (key, fn) { key = this._key(key); return this._on('release', function (k, ms) { if (k === key) fn(ms); }); };
  P.onHold = function (key, ms, fn) { if (typeof ms === 'function') { fn = ms; ms = 600; } this._holds.push({ key: this._key(key), ms: +ms || 600, fn: fn }); return this; };
  P.isPressed = function (key) { return !!this._pressed[this._key(key)]; };

  // ── 센서: 부르면 키링에 '계속 보내 줘'를 자동으로 부탁한다 ──
  P._need = function (kind) { if (this._want[kind]) return; this._want[kind] = INTERVAL[kind]; if (this.connected) this._send({ cmd: kind, interval_ms: INTERVAL[kind] }); };
  P._applyWants = function () { for (var k in this._want) this._send({ cmd: k, interval_ms: this._want[k] }); };
  P.onSound = function (fn) { this._need('mic'); return this._on('sound', fn); };
  P.onLight = function (fn) { this._need('light'); return this._on('light', fn); };
  P.onTilt = function (fn) { this._need('motion'); return this._on('tilt', fn); };
  P.onShake = function (fn, min) { if (typeof fn === 'number') { var t = fn; fn = min; min = t; } this._need('motion'); this._shakes.push({ fn: fn, min: min == null ? 1.5 : +min, last: 0 }); return this; };
  P.onMessage = function (fn) { return this._on('message', fn); };

  // ── 출력 ──
  P.face = function (name) {
    var n = String(name || '').trim(); n = FACE_KO[n] || n.toLowerCase();
    if (FACES.indexOf(n) < 0) { warn('없는 표정이에요: ' + name + ' → 쓸 수 있는 표정: ' + FACES.join(' ')); return; }
    if (n === this._lastFace) return;           // 같은 표정은 다시 보내지 않는다 (게임 반복문에서 불러도 괜찮다)
    this._lastFace = n; this._send({ cmd: 'face', name: n });
  };
  function color(c) {
    if (c == null) return null; c = String(c).trim();
    if (COLORS[c] || COLORS[c.toLowerCase()]) return COLORS[c] || COLORS[c.toLowerCase()];
    if (/^#?[0-9a-f]{6}$/i.test(c)) return ('#' + c.replace('#', '')).toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(c)) return ('#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]).toUpperCase();
    warn('색을 알 수 없어요: ' + c + ' (예: "#FF66AA", "red", "분홍")'); return null;
  }
  var clampB = function (b) { b = Math.round(+b); return isNaN(b) ? 30 : Math.max(0, Math.min(100, b)); };
  P.led = function (c, brightness) {
    var col = color(c); if (!col) return;
    var b = brightness == null ? 30 : clampB(brightness), key = col + '/' + b;
    if (key === this._lastLed) return;
    this._lastLed = key; this._send({ cmd: 'pixels', color: col, brightness: b });
  };
  P.ledOne = function (n, c) {
    n = Math.round(+n); if (!(n >= 1 && n <= 4)) { warn('LED 번호는 1~4예요.'); return; }
    var col = color(c); if (!col) return; this._lastLed = ''; this._send({ cmd: 'pixels', index: n, color: col });
  };
  P.ledOff = function () { if (this._lastLed === 'off') return; this._lastLed = 'off'; this._send({ cmd: 'pixels', brightness: 0 }); };
  P.play = function (fx) {
    var n = String(fx || '').trim(); n = FX_KO[n] || n.toLowerCase();
    if (EFFECTS.indexOf(n) < 0) { warn('없는 효과음이에요: ' + fx + ' → ' + EFFECTS.join(' ')); return; }
    var now = Date.now(); if (now - this._lastFx < 100) return; this._lastFx = now;   // 너무 빠른 반복은 건너뛴다
    this._send({ cmd: 'buzzer', effect: n });
  };
  P.tone = function (hz, ms) { var o = { cmd: 'buzzer', tone: Math.max(1, Math.min(20000, Math.round(+hz) || 440)) }; if (ms != null) o.duration_ms = Math.max(0, Math.round(+ms)); this._send(o); };
  P.stopSound = function () { this._send({ cmd: 'buzzer', stop: true }); };

  P._send = function (o) {
    if (!this.connected) return Promise.resolve();
    this._emit('message', o, 'out');
    if (this.demo) { this._demoOut(o); return Promise.resolve(); }
    var w = this.writer, line = new TextEncoder().encode(JSON.stringify(o) + '\n');
    this._q = this._q.then(function () { return w.write(line); }).catch(function () { warn('보내지 못했어요: ' + JSON.stringify(o)); });
    return this._q;
  };

  // ── 쪽지 보기 ──
  P.showLog = function (el, max) {
    if (typeof el === 'string') el = document.getElementById(el);
    if (!el) { warn('showLog: 그 아이디의 요소가 없어요.'); return; }
    max = max || 10; el.style.fontFamily = el.style.fontFamily || 'Consolas, Menlo, monospace';
    this._on('message', function (m, dir) {
      var d = document.createElement('div');
      d.textContent = (dir === 'in' ? '키링 → 웹  ' : '웹 → 키링  ') + JSON.stringify(m);
      d.style.color = dir === 'in' ? '#7165AB' : '#D9661F'; d.style.whiteSpace = 'pre-wrap'; d.style.wordBreak = 'break-all';
      el.appendChild(d); while (el.children.length > max) el.removeChild(el.firstChild);
    });
  };

  // ── 키링 없이 시험하기 (demo) : 화면 오른쪽 아래에 가짜 키링 조작판 ──
  P._demoStart = function () {
    var self = this; this.demo = true; this.connected = true;
    var s = this._dm = { dark: false, clapUntil: 0, tiltX: 0, shakeUntil: 0, timers: [] };
    var box = s.box = document.createElement('div');
    box.setAttribute('style', 'position:fixed;right:12px;bottom:12px;z-index:2147483647;width:250px;background:#2E2652;color:#fff;border-radius:12px;padding:10px 12px;font:13px/1.4 sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35)');
    box.innerHTML = '<b style="font-size:14px">가짜 키링 (시험용)</b><div data-f style="margin:6px 0;background:#05060A;color:#80FF60;font:600 15px monospace;text-align:center;padding:8px;border-radius:6px">neutral</div>' +
      '<div data-l style="display:flex;gap:6px;justify-content:center;margin-bottom:8px"><i></i><i></i><i></i><i></i></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px"><button data-k=left>◀ 왼쪽</button><button data-k=touch>터치</button><button data-k=right>오른쪽 ▶</button>' +
      '<button data-a=clap>박수</button><button data-a=dark>어둡게</button><button data-a=shake>흔들기</button></div>' +
      '<label style="display:block;margin-top:8px">기울기 <span data-tv>0</span>°<input data-t type=range min=-60 max=60 value=0 style="width:100%"></label><div data-s style="opacity:.8;min-height:18px"></div>';
    [].forEach.call(box.querySelectorAll('button'), function (b) { b.setAttribute('style', 'font:12px sans-serif;padding:6px 2px;border:0;border-radius:6px;background:#7165AB;color:#fff;cursor:pointer'); });
    [].forEach.call(box.querySelectorAll('[data-l] i'), function (i) { i.setAttribute('style', 'width:16px;height:16px;border-radius:50%;background:#000;border:1px solid #888;display:inline-block'); });
    document.body.appendChild(box);
    var t0 = {};
    [].forEach.call(box.querySelectorAll('[data-k]'), function (b) {
      var k = b.getAttribute('data-k');
      var down = function (e) { e.preventDefault(); t0[k] = Date.now(); self._in({ type: 'input', key: k, state: 'press' }); };
      var up = function () { if (t0[k] == null) return; self._in({ type: 'input', key: k, state: 'release', held_ms: Date.now() - t0[k] }); t0[k] = null; };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
    });
    box.querySelector('[data-a=clap]').onclick = function () { s.clapUntil = Date.now() + 400; };
    box.querySelector('[data-a=dark]').onclick = function () { s.dark = !s.dark; this.textContent = s.dark ? '밝게' : '어둡게'; };
    box.querySelector('[data-a=shake]').onclick = function () { s.shakeUntil = Date.now() + 250; };
    box.querySelector('[data-t]').oninput = function () { s.tiltX = +this.value; box.querySelector('[data-tv]').textContent = this.value; };
    this._in({ type: 'hello', device: 'animal_keyring', v: 2, inputs: { left: false, right: false, touch: false }, demo: true });
    this._emit('connect');
    this._applyWants();
    return Promise.resolve(true);
  };
  P._demoOut = function (o) {
    var s = this._dm, self = this; if (!s) return;
    var say = function (t) { s.box.querySelector('[data-s]').textContent = t; };
    if (o.cmd === 'face') s.box.querySelector('[data-f]').textContent = o.name;
    if (o.cmd === 'pixels') {
      var L = s.box.querySelectorAll('[data-l] i'), c = o.color, b = o.brightness;
      [].forEach.call(L, function (i, n) { if (o.index && o.index !== n + 1) return; if (c) i.dataset.c = c; if (b != null) i.dataset.b = b; var on = i.dataset.c && +(i.dataset.b == null ? 20 : i.dataset.b) > 0; i.style.background = on ? i.dataset.c : '#000'; i.style.boxShadow = on ? '0 0 8px ' + i.dataset.c : 'none'; });
    }
    if (o.cmd === 'buzzer') say(o.stop ? '♪ 소리 끔' : '♪ ' + (o.effect || o.tone + 'Hz'));
    if (o.cmd === 'mic' || o.cmd === 'light' || o.cmd === 'motion') {
      var k = o.cmd; clearInterval(s.timers[k]);
      self._in({ type: 'ok', cmd: k, interval_ms: o.interval_ms });
      if (o.interval_ms > 0) s.timers[k] = setInterval(function () {
        var now = Date.now();
        if (k === 'mic') self._in({ type: 'mic', db: +(now < s.clapUntil ? 90 + Math.random() * 6 : 42 + Math.random() * 8).toFixed(1) });
        if (k === 'light') self._in({ type: 'light', lux: +(s.dark ? 110 + Math.random() * 30 : 300 + Math.random() * 40).toFixed(1) });
        if (k === 'motion') { var sh = now < s.shakeUntil ? 1.8 + Math.random() : Math.random() * 0.1, tx = s.tiltX + (now < s.shakeUntil ? (Math.random() - .5) * 30 : 0);
          self._in({ type: 'motion', x: +(Math.sin(tx * Math.PI / 180)).toFixed(2), y: 0, z: +(Math.cos(tx * Math.PI / 180)).toFixed(2), tilt_x: Math.round(tx), tilt_y: 0, tilt_z: Math.abs(Math.round(tx)), shake_g: +sh.toFixed(2) }); }
      }, o.interval_ms);
    }
  };
  P._demoStop = function () { var s = this._dm; if (s) { for (var k in s.timers) clearInterval(s.timers[k]); s.box.remove(); } this._dm = null; this.demo = false; this._lost(); };

  g.keyring = new Keyring();
  g.JikkoKeyring = Keyring;
})(typeof window !== 'undefined' ? window : this);
