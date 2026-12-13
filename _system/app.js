// 전시 화면. 구형 Safari/Chrome에서도 돌도록 최신 문법(?. ?? 등)은 쓰지 않는다.
(function () {
  'use strict';

  var defaults = {
    title: '', idleSeconds: 90, idleSecondsWhileViewing: 180,
    refreshSeconds: 5, columnWidth: 300, thumbMaxHeight: 520, theme: 1
  };
  // 1 = 영수증 웹(typing)의 쿨화이트 종이, 2~5 = 방명록(guestbook theme.js)과 같은 BI 색 짝
  var THEMES = [
    // line = 썸네일 가장자리 선. 밝은 바탕에서 흰 작업(PDF·웹)의 경계가 보이게(영수증 웹의 날실 색)
    { paper: '#f2f4f7', ink: '#253a80', mute: '#5b74ad', tc: '#9eb8e0', line: 'rgba(66,105,178,.3)' }, // 1 쿨화이트 바탕 + 남색 글자
    { paper: '#bfc7e5', ink: '#111111', mute: '#4269b2', tc: '#263a80', line: 'transparent' },          // 2 연보라 바탕 + 남색
    { paper: '#a6d9e0', ink: '#111111', mute: '#3e7f8a', tc: '#096c7b', line: 'transparent' },          // 3 연청록 바탕 + 진청록
    { paper: '#263a80', ink: '#ffffff', mute: '#9eb8e0', tc: '#bfc7e5', line: 'transparent' },          // 4 남색 바탕 + 연보라
    { paper: '#096c7b', ink: '#ffffff', mute: '#71c7d5', tc: '#a6d9e0', line: 'transparent' }           // 5 진청록 바탕 + 연청록
  ];
  var cfg = {};
  var userCfg = window.EXHIBIT_CONFIG || {};
  Object.keys(defaults).forEach(function (k) {
    cfg[k] = userCfg[k] !== undefined && userCfg[k] !== null ? userCfg[k] : defaults[k];
  });

  var TYPE_LABEL = { image: '이미지', video: '영상', pdf: 'PDF', html: '웹', link: '링크' };
  var DATA_URL = '_system/cache/works.js';

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    title: $('exhibit-title'), filters: $('filters'), grid: $('grid'), empty: $('empty'),
    viewer: $('viewer'), body: $('viewer-body'), author: $('v-author'), vtitle: $('v-title'),
    vtype: $('v-type'), prev: $('prev'), next: $('next'), close: $('close')
  };

  var state = {
    works: {},      // id → 작업
    order: [],      // 화면에 보이는 순서(셔플됨)
    filter: '',     // '' = 전체
    version: null,
    pending: null,  // 상세 화면을 보는 동안 들어온 새 목록
    openId: null,
    loaded: false,
    lastActive: Date.now()
  };

  var theme = THEMES[(parseInt(cfg.theme, 10) || 1) - 1] || THEMES[0];
  Object.keys(theme).forEach(function (k) { document.documentElement.style.setProperty('--' + k, theme[k]); });
  document.documentElement.style.setProperty('--col', cfg.columnWidth + 'px');
  document.documentElement.style.setProperty('--thumb-max', cfg.thumbMaxHeight + 'px');
  if (cfg.title) { el.title.textContent = cfg.title; el.title.hidden = false; document.title = cfg.title; }

  // ---------- 도구 ----------
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function visibleIds() {
    if (!state.filter) return state.order.slice();
    return state.order.filter(function (id) { return state.works[id].category === state.filter; });
  }

  // ---------- 데이터 받기 ----------
  // works.js 를 script 태그로 다시 불러온다(file:// 에서도 동작하는 유일한 방법).
  function loadData() {
    var s = document.createElement('script');
    s.src = DATA_URL + '?t=' + Date.now();
    s.onload = function () {
      s.parentNode.removeChild(s);
      state.loaded = true;
      if (window.EXHIBIT_DATA) receive(window.EXHIBIT_DATA);
    };
    s.onerror = function () {
      s.parentNode.removeChild(s);
      if (!state.loaded) showEmpty('아직 작업 목록이 없습니다.\n폴더 안의 「전시시작.command」를 더블클릭해 주세요.');
    };
    document.body.appendChild(s);
  }

  function receive(data) {
    if (data.version === state.version) return;
    if (state.openId) { state.pending = data; return; } // 보는 중에는 방해하지 않음
    apply(data);
  }

  function apply(data) {
    state.version = data.version;
    state.pending = null;
    var next = {};
    (data.works || []).forEach(function (w) { next[w.id] = w; });
    // 기존 순서 유지, 사라진 것은 빼고, 새 작업은 아무 위치에나 끼워 넣기
    var order = state.order.filter(function (id) { return next[id]; });
    Object.keys(next).forEach(function (id) {
      if (order.indexOf(id) === -1) order.splice(Math.floor(Math.random() * (order.length + 1)), 0, id);
    });
    if (!state.version || state.order.length === 0) shuffle(order);
    state.works = next;
    state.order = order;
    if (state.filter && !order.some(function (id) { return next[id].category === state.filter; })) state.filter = '';
    render();
  }

  // ---------- 목록 ----------
  function render() {
    renderFilters();
    var ids = visibleIds();
    el.grid.innerHTML = '';
    if (!ids.length) {
      showEmpty('works 폴더에 작업 파일을 넣으면 여기에 나타납니다.');
      return;
    }
    el.empty.hidden = true;
    var frag = document.createDocumentFragment();
    ids.forEach(function (id) { frag.appendChild(card(state.works[id])); });
    el.grid.appendChild(frag);
  }

  function showEmpty(msg) {
    el.grid.innerHTML = '';
    el.empty.textContent = '';
    msg.split('\n').forEach(function (line, i) {
      if (i) el.empty.appendChild(document.createElement('br'));
      el.empty.appendChild(document.createTextNode(line));
    });
    el.empty.hidden = false;
  }

  function renderFilters() {
    var cats = [];
    state.order.forEach(function (id) {
      var c = state.works[id].category;
      if (c && cats.indexOf(c) === -1) cats.push(c);
    });
    cats.sort();
    el.filters.innerHTML = '';
    if (!cats.length) { el.filters.hidden = true; return; }
    el.filters.hidden = false;
    [''].concat(cats).forEach(function (c) {
      var b = make('button', c === state.filter ? 'on' : '', c || '전체');
      b.type = 'button';
      b.addEventListener('click', function () { state.filter = c; render(); window.scrollTo(0, 0); });
      el.filters.appendChild(b);
    });
  }

  function card(w) {
    var b = make('button', 'card');
    b.type = 'button';
    var thumb = make('span', 'card-thumb');
    thumb.appendChild(thumbNode(w));
    b.appendChild(thumb);

    var meta = make('span', 'card-meta');
    if (w.author) meta.appendChild(make('span', 'card-author', w.author));
    meta.appendChild(make('span', 'card-title', w.title));
    meta.appendChild(make('span', 'card-type', TYPE_LABEL[w.type] || ''));
    b.appendChild(meta);

    b.addEventListener('click', function () { openViewer(w.id); });
    return b;
  }

  function thumbNode(w) {
    var img;
    if (w.thumb) {
      img = make('img');
      img.src = w.thumb;
      if (w.tw && w.th) { img.width = w.tw; img.height = w.th; }
      img.alt = '';
      img.onerror = function () { img.parentNode.replaceChild(placeholder(w), img); };
      return img;
    }
    // 썸네일을 못 만든 경우 브라우저가 직접 보여줄 수 있는 것은 원본으로
    if (w.type === 'image') {
      img = make('img'); img.src = w.file; img.alt = '';
      img.onerror = function () { img.parentNode.replaceChild(placeholder(w), img); };
      return img;
    }
    if (w.type === 'video') {
      var v = make('video');
      v.muted = true; v.preload = 'metadata'; v.src = w.file + '#t=0.5';
      v.setAttribute('playsinline', '');
      v.onerror = function () { v.parentNode.replaceChild(placeholder(w), v); };
      return v;
    }
    return placeholder(w);
  }

  function placeholder(w) {
    var box = make('span', 'card-placeholder');
    box.style.display = 'block';
    var label = TYPE_LABEL[w.type] || '';
    if (w.type === 'link' && w.url) label += ' · ' + w.url.replace(/^https?:\/\//, '');
    box.appendChild(make('span', '', label));
    return box;
  }

  // ---------- 상세 보기 ----------
  function openViewer(id) {
    var w = state.works[id];
    if (!w) return;
    state.openId = id;
    el.author.textContent = w.author || '';
    el.vtitle.textContent = w.title;
    el.vtype.textContent = TYPE_LABEL[w.type] || '';
    el.body.innerHTML = '';
    el.body.className = 'viewer-body';
    el.body.appendChild(viewerContent(w));
    autoplay(el.body.querySelector('video'));
    var ids = visibleIds();
    el.prev.hidden = el.next.hidden = ids.length < 2;
    el.viewer.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function viewerContent(w) {
    var n, frag = document.createDocumentFragment();
    if (w.type === 'image') {
      n = make('img', 'viewer-media'); n.src = w.file; n.alt = '';
    } else if (w.type === 'video') {
      n = make('video', 'viewer-media');
      n.src = w.file; n.controls = true; n.autoplay = true;
      n.setAttribute('playsinline', '');
    } else if (w.type === 'pdf') {
      n = make('iframe', 'viewer-frame'); n.src = w.file + '#toolbar=0&navpanes=0&view=FitH'; // 다운로드·인쇄 버튼 숨김
    } else if (w.type === 'html') {
      n = make('iframe', 'viewer-frame'); n.src = w.file;
    } else if (w.type === 'link') {
      return linkContent(w);
    }
    if (n) frag.appendChild(n);
    return frag;
  }

  // 소리 있는 자동재생이 막히면 음소거로라도 재생(관람객이 소리를 켤 수 있음)
  function autoplay(v) {
    if (!v) return;
    var p = v.play();
    if (p && p.catch) p.catch(function () { v.muted = true; v.play(); });
  }

  function qrBox(src) {
    var box = make('div', 'qr');
    var img = make('img'); img.src = src; img.alt = 'QR';
    box.appendChild(img);
    return box;
  }

  function linkContent(w) {
    var frag = document.createDocumentFragment();
    var url = w.url || '';
    var shortUrl = url.replace(/^https?:\/\//, '');
    if (w.embed) {
      el.body.className = 'viewer-body link-split';
      var f = make('iframe', 'viewer-frame'); f.src = url;
      var side = make('div', 'link-side');
      if (w.qr) side.appendChild(qrBox(w.qr));
      side.appendChild(make('div', '', '휴대폰으로 QR을 찍으면 직접 열어볼 수 있습니다.'));
      side.appendChild(make('div', '', shortUrl));
      frag.appendChild(f); frag.appendChild(side);
      return frag;
    }
    var wrap = make('div', 'link-only');
    if (w.thumb) { var shot = make('img', 'link-only-shot'); shot.src = w.thumb; shot.alt = ''; wrap.appendChild(shot); }
    var box = make('div', 'link-only-qr');
    if (w.qr) box.appendChild(qrBox(w.qr));
    box.appendChild(make('div', '', '이 작업은 휴대폰으로 QR을 찍어 확인해 주세요.'));
    box.appendChild(make('div', '', shortUrl));
    wrap.appendChild(box);
    frag.appendChild(wrap);
    return frag;
  }

  function closeViewer() {
    if (!state.openId) return;
    state.openId = null;
    el.body.innerHTML = ''; // 영상·웹 작업 정지
    el.viewer.hidden = true;
    document.body.style.overflow = '';
    if (state.pending) apply(state.pending);
  }

  function step(dir) {
    var ids = visibleIds();
    var i = ids.indexOf(state.openId);
    if (i === -1 || ids.length < 2) return;
    openViewer(ids[(i + dir + ids.length) % ids.length]);
  }

  el.close.addEventListener('click', closeViewer);
  el.prev.addEventListener('click', function () { step(-1); });
  el.next.addEventListener('click', function () { step(1); });
  document.addEventListener('keydown', function (e) {
    if (!state.openId) return;
    if (e.key === 'Escape' || e.keyCode === 27) closeViewer();
    else if (e.key === 'ArrowLeft' || e.keyCode === 37) step(-1);
    else if (e.key === 'ArrowRight' || e.keyCode === 39) step(1);
  });

  // ---------- 대기 → 처음 화면 + 셔플 ----------
  function touch() { state.lastActive = Date.now(); }
  ['mousemove', 'mousedown', 'touchstart', 'keydown', 'wheel'].forEach(function (ev) {
    document.addEventListener(ev, touch, { passive: true, capture: true });
  });
  window.addEventListener('scroll', touch, { passive: true });
  // 웹 작업(iframe) 안을 클릭하면 부모 창이 포커스를 잃는다 → 그 순간도 조작으로 본다
  window.addEventListener('blur', touch);

  function viewingSomethingLive() {
    if (!state.openId) return false;
    return !!el.body.querySelector('iframe') || isVideoPlaying();
  }

  function isVideoPlaying() {
    var v = el.body.querySelector('video');
    return !!(v && !v.paused && !v.ended);
  }

  function goHome() {
    closeViewer();
    state.filter = '';
    shuffle(state.order);
    render();
    window.scrollTo(0, 0);
  }

  setInterval(function () {
    if (isVideoPlaying()) touch(); // 영상 재생 중에는 끊지 않음
    var limit = (viewingSomethingLive() ? cfg.idleSecondsWhileViewing : cfg.idleSeconds) * 1000;
    if (Date.now() - state.lastActive >= limit) {
      goHome();
      touch();
    }
  }, 1000);

  // ---------- 시작 ----------
  loadData();
  setInterval(loadData, Math.max(2, cfg.refreshSeconds) * 1000);
})();
