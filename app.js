/* 60초 스피드 퀴즈 — 게임 엔진 (앱팩 스낵 시리즈) */
(function () {
  'use strict';

  var S = window.SPEED;
  if (!S || !S.words) return;

  var KEY = S.storageKey || 'ap_speed_quiz_v1';
  var CATS = S.categories || [{ key: 'all', label: '랜덤 전체' }];
  var CAT_LABEL = {};
  CATS.forEach(function (c) { CAT_LABEL[c.key] = c.label; });

  /* 전체 카테고리용 합본(중복 제거) */
  function allPool() {
    var out = [], seen = {};
    CATS.forEach(function (c) {
      if (c.key === 'all') return;
      (S.words[c.key] || []).forEach(function (w) {
        if (!seen[w]) { seen[w] = 1; out.push(w); }
      });
    });
    return out;
  }
  var ALL = allPool();

  function pool(cat) { return cat === 'all' ? ALL : (S.words[cat] || []); }

  var state = {
    teams: [{ name: '1팀', score: 0, rounds: 0 }, { name: '2팀', score: 0, rounds: 0 }],
    teamCount: 2,
    cat: 'all',
    dur: 60,
    cur: 0,
    round: 1,
    seen: {},      // cat -> {word:1}
    queue: {},     // cat -> [words]
    history: []
  };

  function defaultTeams(n) {
    var arr = [];
    for (var i = 0; i < n; i++) arr.push({ name: (i + 1) + '팀', score: 0, rounds: 0 });
    return arr;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (!raw) return;
    try {
      var p = JSON.parse(raw);
      if (!p || p.v !== 1) return;
      if (Array.isArray(p.teams) && p.teams.length >= 2 && p.teams.length <= 4) {
        state.teams = p.teams.map(function (t, i) {
          return {
            name: (t && t.name) || (i + 1) + '팀',
            score: (t && +t.score) || 0,
            rounds: (t && +t.rounds) || 0
          };
        });
        state.teamCount = state.teams.length;
      }
      if (CAT_LABEL[p.cat]) state.cat = p.cat;
      if ([30, 60, 90].indexOf(+p.dur) >= 0) state.dur = +p.dur;
      if (typeof p.cur === 'number') state.cur = Math.max(0, Math.min(state.teamCount - 1, p.cur));
      if (typeof p.round === 'number' && p.round > 0) state.round = p.round;
      if (p.seen && typeof p.seen === 'object') state.seen = p.seen;
      if (Array.isArray(p.history)) state.history = p.history.slice(-40);
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1, teams: state.teams, cat: state.cat, dur: state.dur,
        cur: state.cur, round: state.round, seen: state.seen,
        history: state.history.slice(-40)
      }));
    } catch (e) {}
  }

  /* ── 랜덤 ─────────────────────────────── */
  function rnd(n) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1); window.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ── 제시어 큐 ─────────────────────────── */
  var roundUsed = {};
  function refill(cat) {
    var liked = state.seen[cat] || (state.seen[cat] = {});
    var left = pool(cat).filter(function (w) { return !liked[w]; });
    if (!left.length) {
      // 한 바퀴 다 썼으면 기록을 비우고 다시 섞는다(이번 라운드에 나온 말은 제외)
      state.seen[cat] = {};
      liked = state.seen[cat];
      left = pool(cat).filter(function (w) { return !roundUsed[cat + '|' + w]; });
      if (!left.length) left = pool(cat).slice();
    }
    state.queue[cat] = shuffle(left);
  }
  function nextWord(cat) {
    var q = state.queue[cat];
    if (!q || !q.length) { refill(cat); q = state.queue[cat]; }
    var w = q.shift();
    if (w == null) return null;
    state.seen[cat] = state.seen[cat] || {};
    state.seen[cat][w] = 1;
    roundUsed[cat + '|' + w] = 1;
    return w;
  }

  /* ── DOM ──────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var setup = $('setup'), play = $('play'), result = $('result');
  var catsBox = $('cats'), dursBox = $('durs'), countBox = $('teamCount'), namesBox = $('teamNames');
  var wordEl = $('word'), timerEl = $('timer'), timefill = $('timefill');
  var okCountEl = $('okCount'), passCountEl = $('passCount');
  var playTeam = $('playTeam'), roundLabel = $('roundLabel'), playCat = $('playCat');
  var boardList = $('boardList');

  function catLabel(k) { return CAT_LABEL[k] || k; }

  /* ── 설정 화면 ─────────────────────────── */
  function buildChips(box, items, isOn, onPick, labelOf) {
    box.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      b.textContent = labelOf ? labelOf(it) : it.label;
      b.setAttribute('aria-pressed', isOn(it) ? 'true' : 'false');
      b.addEventListener('click', function () { onPick(it); });
      box.appendChild(b);
    });
  }

  function paintTeamCount() {
    Array.prototype.forEach.call(countBox.children, function (b) {
      b.setAttribute('aria-pressed', (+b.dataset.teams === state.teamCount) ? 'true' : 'false');
    });
  }
  function paintCats() {
    Array.prototype.forEach.call(catsBox.children, function (b) {
      b.setAttribute('aria-pressed', (b.dataset.key === state.cat) ? 'true' : 'false');
    });
  }
  function paintDurs() {
    Array.prototype.forEach.call(dursBox.children, function (b) {
      b.setAttribute('aria-pressed', (+b.dataset.dur === state.dur) ? 'true' : 'false');
    });
  }

  function renderNames() {
    namesBox.innerHTML = '';
    state.teams.forEach(function (t, i) {
      var lab = document.createElement('label');
      var no = document.createElement('span');
      no.className = 'no'; no.textContent = (i + 1);
      var input = document.createElement('input');
      input.type = 'text'; input.maxLength = 12; input.value = t.name;
      input.setAttribute('aria-label', (i + 1) + '번 팀 이름');
      input.addEventListener('input', function () { t.name = input.value; save(); renderBoard(); });
      lab.appendChild(no); lab.appendChild(input);
      namesBox.appendChild(lab);
    });
  }

  function renderSetup() {
    paintTeamCount(); paintCats(); paintDurs(); renderNames(); renderBoard();
    setup.hidden = false; play.hidden = true; result.hidden = true;
    document.body.classList.remove('is-playing');
  }

  /* ── 점수판 ───────────────────────────── */
  function renderBoard() {
    var max = 0;
    state.teams.forEach(function (t) { if (t.score > max) max = t.score; });
    boardList.innerHTML = '';
    state.teams.forEach(function (t, i) {
      var row = document.createElement('div');
      row.className = 'board-row' + (i === state.cur ? ' current' : '') + (max > 0 && t.score === max ? ' top' : '');
      var name = document.createElement('div');
      name.className = 'name'; name.textContent = t.name || ((i + 1) + '팀');
      var rd = document.createElement('div');
      rd.className = 'rounds'; rd.textContent = t.rounds + '라운드';
      var tot = document.createElement('div');
      tot.className = 'total'; tot.innerHTML = t.score + '<small>개</small>';
      row.appendChild(name); row.appendChild(rd); row.appendChild(tot);
      boardList.appendChild(row);
    });
  }

  /* ── 진행 ─────────────────────────────── */
  var live = { correct: [], pass: [], word: null };
  var t0 = 0, durMs = 0, raf = null, running = false;

  function setWords(cat) {
    wordEl.textContent = '준비…';
    live.word = null;
    advanceWord();
  }
  function advanceWord() {
    var w = nextWord(state.cat);
    if (w == null) { w = '제시어 없음'; }
    live.word = w;
    wordEl.textContent = w;
    wordEl.classList.remove('pop');
    void wordEl.offsetWidth;
    wordEl.classList.add('pop');
    save();
  }

  function paintClock(leftMs) {
    var sec = Math.max(0, Math.ceil(leftMs / 1000));
    timerEl.textContent = sec;
    var ratio = Math.max(0, Math.min(1, leftMs / durMs));
    timefill.style.width = (ratio * 100).toFixed(2) + '%';
    var warn = leftMs <= 10000;
    timerEl.classList.toggle('warn', warn);
    timefill.classList.toggle('warn', warn);
  }

  function tick() {
    if (!running) return;
    var left = durMs - (performance.now() - t0);
    if (left <= 0) { paintClock(0); finishRound(); return; }
    paintClock(left);
    raf = requestAnimationFrame(tick);
  }

  function startRound() {
    var team = state.teams[state.cur] || state.teams[0];
    setup.hidden = true; result.hidden = true; play.hidden = false;
    document.body.classList.add('is-playing');
    playTeam.textContent = team.name || ((state.cur + 1) + '팀');
    roundLabel.textContent = state.round + '라운드';
    playCat.textContent = catLabel(state.cat);
    live.correct = []; live.pass = [];
    okCountEl.textContent = '0'; passCountEl.textContent = '0';
    roundUsed = {};
    setWords(state.cat);
    durMs = state.dur * 1000;
    t0 = performance.now();
    paintClock(durMs);
    running = true;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
    save();
  }

  function mark(kind) {
    if (!running || !live.word) return;
    if (kind === 'ok') { live.correct.push(live.word); okCountEl.textContent = live.correct.length; }
    else { live.pass.push(live.word); passCountEl.textContent = live.pass.length; }
    if (navigator.vibrate) { try { navigator.vibrate(kind === 'ok' ? 12 : 20); } catch (e) {} }
    advanceWord();
  }

  function finishRound() {
    if (!running) return;
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (navigator.vibrate) { try { navigator.vibrate([90, 60, 90]); } catch (e) {} }

    var team = state.teams[state.cur] || state.teams[0];
    var rec = {
      team: state.cur,
      name: team.name || ((state.cur + 1) + '팀'),
      cat: state.cat,
      dur: state.dur,
      round: state.round,
      correct: live.correct.slice(),
      pass: live.pass.slice()
    };
    team.score += rec.correct.length;
    team.rounds += 1;
    state.history.push(rec);
    if (state.history.length > 40) state.history = state.history.slice(-40);

    var next = state.cur + 1;
    if (next >= state.teamCount) { next = 0; state.round += 1; }
    state.cur = next;

    save();
    showResult(rec);
  }

  function showResult(rec) {
    play.hidden = true; setup.hidden = true; result.hidden = false;
    document.body.classList.remove('is-playing');
    $('resultKicker').textContent = rec.name + ' · ' + rec.round + '라운드';
    $('resScore').textContent = rec.correct.length;
    $('resultMeta').textContent = catLabel(rec.cat) + ' · ' + rec.dur + '초 · 패스 ' + rec.pass.length + '개';
    $('okTotal').textContent = rec.correct.length;
    $('passTotal').textContent = rec.pass.length;

    var okBox = $('resOkList'), passBox = $('resPassList');
    okBox.innerHTML = ''; passBox.innerHTML = '';
    if (!rec.correct.length) okBox.innerHTML = '<span class="more">아직 없어요</span>';
    rec.correct.forEach(function (w) {
      var s = document.createElement('span'); s.className = 'tag'; s.textContent = w; okBox.appendChild(s);
    });
    if (!rec.pass.length) passBox.innerHTML = '<span class="more">패스 없음</span>';
    rec.pass.forEach(function (w) {
      var s = document.createElement('span'); s.className = 'tag pass'; s.textContent = w; passBox.appendChild(s);
    });

    var nt = state.teams[state.cur];
    $('nextRound').textContent = '다음 팀(' + ((nt && nt.name) || '1팀') + ') 시작';
    renderBoard();
    result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* ── 공유 ─────────────────────────────── */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div'); toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function summary(rec) {
    var lines = [];
    lines.push(rec.name + ' · ' + rec.round + '라운드 · ' + catLabel(rec.cat) + ' ' + rec.dur + '초');
    lines.push('정답 ' + rec.correct.length + '개 / 패스 ' + rec.pass.length + '개');
    if (rec.correct.length) lines.push('맞힌 제시어: ' + rec.correct.join(', '));
    lines.push('앱팩 60초 스피드 퀴즈 ' + location.origin + '/');
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function lastRec() { return state.history.length ? state.history[state.history.length - 1] : null; }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function wrapLines(g, text, maxW, maxLines) {
    var lines = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var test = line + ch;
      if (g.measureText(test).width > maxW && line) {
        lines.push(line);
        line = ch;
        if (lines.length === maxLines) break;
      } else { line = test; }
    }
    if (lines.length < maxLines && line) lines.push(line);
    if (lines.length === maxLines) {
      var last = lines[maxLines - 1];
      if (last.length > 2 && g.measureText(last).width > maxW - 30) lines[maxLines - 1] = last.slice(0, -2) + '…';
    }
    return lines;
  }

  function makeCard(rec) {
    var W = 1080, H = 1350;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');

    var fontBlack = '"Black Han Sans", "Gothic A1", sans-serif';
    /* 카드의 한글은 시스템 폰트로 그린다. 웹폰트는 유니코드 서브셋이라
       캔버스에서 처음 쓰는 음절이 두부(□)로 나올 수 있다. */
    var fontBody = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Gothic A1",sans-serif';

    /* 배경 */
    var bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#FFF9F5');
    bg.addColorStop(1, '#FFE9DD');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    /* 상단 띠 */
    g.fillStyle = '#F4511E';
    g.fillRect(0, 0, W, 22);

    g.fillStyle = '#7A655C';
    g.font = '800 30px ' + fontBody;
    g.fillText('앱팩 스낵 · 60초 스피드 퀴즈', 80, 118);

    g.fillStyle = '#241711';
    g.font = '800 62px ' + fontBody;
    g.fillText(rec.name, 80, 210);

    /* 점수 */
    g.fillStyle = '#F4511E';
    g.font = '400 250px ' + fontBlack;
    g.fillText(String(rec.correct.length), 70, 530);

    g.fillStyle = '#241711';
    g.font = '800 46px ' + fontBody;
    g.fillText('개 정답', 84, 610);

    g.fillStyle = '#7A655C';
    g.font = '700 32px ' + fontBody;
    g.fillText(catLabel(rec.cat) + ' · ' + rec.dur + '초 · ' + rec.round + '라운드', 84, 668);

    /* 구분선 */
    g.strokeStyle = '#E7D3C8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(80, 716); g.lineTo(W - 80, 716); g.stroke();

    /* 맞힌 제시어 */
    var y = 776;
    g.fillStyle = '#15803D';
    g.font = '800 32px ' + fontBody;
    g.fillText('맞힌 제시어 ' + rec.correct.length + '개', 84, y);
    y += 46;
    g.fillStyle = '#3F3129';
    g.font = '600 30px ' + fontBody;
    var okText = rec.correct.length ? rec.correct.join(' · ') : '아직 없어요';
    wrapLines(g, okText, W - 168, 5).forEach(function (ln) { g.fillText(ln, 84, y); y += 40; });

    /* 패스한 제시어 */
    y += 26;
    g.fillStyle = '#6B7280';
    g.font = '800 30px ' + fontBody;
    g.fillText('패스한 제시어 ' + rec.pass.length + '개', 84, y);
    y += 42;
    g.fillStyle = '#6B7280';
    g.font = '600 28px ' + fontBody;
    var passText = rec.pass.length ? rec.pass.join(' · ') : '패스 없음';
    wrapLines(g, passText, W - 168, 3).forEach(function (ln) { g.fillText(ln, 84, y); y += 36; });

    /* 푸터 */
    g.fillStyle = '#241711';
    g.fillRect(0, H - 130, W, 130);
    g.fillStyle = '#FFE9DD';
    g.font = '800 30px ' + fontBody;
    g.fillText('snack-speed-quiz.pages.dev', 80, H - 66);
    g.textAlign = 'right';
    g.fillStyle = '#FFB59B';
    g.font = '700 28px ' + fontBody;
    g.fillText('폰 하나로 하는 모임 게임', W - 80, H - 66);
    g.textAlign = 'left';

    return cv;
  }

  function canvasBlob(cv) {
    return new Promise(function (resolve) {
      if (cv.toBlob) cv.toBlob(function (b) { resolve(b); }, 'image/png');
      else {
        var url = cv.toDataURL('image/png');
        var bin = atob(url.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: 'image/png' }));
      }
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }

  function safeName(s) { return String(s).replace(/[\\/:*?"<>|\s]+/g, '-'); }

  /* 파일 공유 시트는 손가락으로 쓰는 기기에서만 쓴다.
     PC 브라우저는 canShare가 true여도 공유 창이 뜨지 않고 멈추는 경우가 있어 다운로드로 보낸다. */
  function canShareFiles(file) {
    if (!navigator.canShare || !navigator.share) return false;
    try {
      if (!navigator.canShare({ files: [file] })) return false;
    } catch (e) { return false; }
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  function shareCard() {
    var rec = lastRec();
    if (!rec) { toast('먼저 라운드를 진행해 주세요'); return; }
    var fonts = [];
    var sample = '가나다라마바사아자차카타파하 60초 스피드 퀴즈 0123456789';
    try {
      fonts.push(document.fonts.load('400 100px "Black Han Sans"', sample));
      fonts.push(document.fonts.load('800 40px "Gothic A1"', sample));
      fonts.push(document.fonts.load('600 32px "Gothic A1"', sample));
    } catch (e) {}
    Promise.all(fonts).catch(function () {}).then(function () {
      return canvasBlob(makeCard(rec));
    }).then(function (blob) {
      if (!blob) { toast('카드 이미지를 만들지 못했어요'); return; }
      var file = new File([blob], 'speed-quiz-' + safeName(rec.name) + '.png', { type: 'image/png' });
      var text = summary(rec);
      if (canShareFiles(file)) {
        return navigator.share({ files: [file], title: '60초 스피드 퀴즈 결과', text: text }).then(function () {
          toast('공유 창을 열었어요');
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          downloadBlob(blob, file.name);
          return copyText(text).then(function (ok) {
            toast(ok ? '이미지를 저장하고 결과 문구를 복사했어요' : '이미지를 다운로드 폴더에 저장했어요');
          });
        });
      }
      downloadBlob(blob, file.name);
      return copyText(text).then(function (ok) {
        toast(ok ? '이미지를 저장하고 결과 문구를 복사했어요' : '이미지를 다운로드 폴더에 저장했어요');
      });
    }).catch(function () { toast('카드 만들기에 실패했어요'); });
  }

  /* ── 초기화 ───────────────────────────── */
  var resetArm = 0;
  function resetGame() {
    var btn = $('resetGame');
    var now = Date.now();
    if (now - resetArm > 3500) {
      resetArm = now;
      btn.textContent = '한 번 더 누르면 초기화';
      setTimeout(function () { if (Date.now() - resetArm >= 3400) btn.textContent = '새 게임'; }, 3600);
      return;
    }
    resetArm = 0;
    btn.textContent = '새 게임';
    state.teams = defaultTeams(state.teamCount);
    state.cur = 0; state.round = 1; state.seen = {}; state.queue = {}; state.history = [];
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    save(); renderSetup(); toast('점수를 새로 시작합니다');
  }

  /* ── 이벤트 ───────────────────────────── */
  countBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-teams]');
    if (!b) return;
    var n = +b.dataset.teams;
    if (n === state.teamCount) return;
    state.teamCount = n;
    state.teams = defaultTeams(n);
    state.cur = 0; state.round = 1; state.history = []; state.seen = {}; state.queue = {};
    save(); renderSetup(); toast(n + '팀으로 새로 시작해요');
  });
  catsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-key]');
    if (!b) return;
    state.cat = b.dataset.key; save(); paintCats();
  });
  dursBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-dur]');
    if (!b) return;
    state.dur = +b.dataset.dur; save(); paintDurs();
  });
  $('startBtn').addEventListener('click', startRound);
  $('okBtn').addEventListener('click', function () { mark('ok'); });
  $('passBtn').addEventListener('click', function () { mark('pass'); });
  $('nextRound').addEventListener('click', startRound);
  $('toSetup').addEventListener('click', function () { running = false; if (raf) cancelAnimationFrame(raf); renderSetup(); });
  $('shareCard').addEventListener('click', shareCard);
  $('copyResult').addEventListener('click', function () {
    var rec = lastRec();
    if (!rec) { toast('먼저 라운드를 진행해 주세요'); return; }
    copyText(summary(rec)).then(function (ok) { toast(ok ? '결과 문구를 복사했어요' : '복사에 실패했어요'); });
  });
  $('resetGame').addEventListener('click', resetGame);

  document.addEventListener('keydown', function (e) {
    if (play.hidden) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); mark('ok'); }
    else if (e.key === 'ArrowLeft' || e.key === 'Backspace') { e.preventDefault(); mark('pass'); }
  });

  /* 탭이 다시 보이면 남은 시간을 즉시 반영 */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && running) tick();
  });

  /* ── 게임 방법 시트 ───────────────────── */
  (function () {
    var m = document.getElementById('helpModal');
    if (!m) return;
    var o = document.getElementById('helpBtn'), c = document.getElementById('helpClose');
    if (o) o.addEventListener('click', function () { if (m.showModal) m.showModal(); else m.setAttribute('open',''); });
    if (c) c.addEventListener('click', function () { if (m.close) m.close(); else m.removeAttribute('open'); });
    m.addEventListener('click', function (e) { if (e.target === m && m.close) m.close(); });
  })();

  /* ── 시작 ─────────────────────────────── */
  CATS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.key = c.key; b.textContent = c.label;
    catsBox.appendChild(b);
  });
  load();
  renderSetup();
})();
