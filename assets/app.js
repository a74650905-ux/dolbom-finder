/* 돌봄 찾기 — 화면 로직 (프레임워크 없음) */
(() => {
  'use strict';

  const PAGE = 20;
  const LS = { font: 'dolbom.font', docs: 'dolbom.docs', sgg: 'dolbom.sgg' };

  const state = {
    all: [],
    sgg: '',
    q: '',
    filter: 'all',
    sort: 'name',
    loc: null,        // {lat, lng}
    shown: PAGE,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ───────── 데이터 ───────── */
  const load = async () => {
    const res = await fetch('data/agencies.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  };

  /* ───────── 거리 ───────── */
  const toRad = (d) => (d * Math.PI) / 180;
  const distanceKm = (a, b) => {
    if (!a || !b) return null;
    const R = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  };
  const fmtDist = (km) => {
    if (km == null) return '';
    if (km < 1) return Math.max(0.1, Math.round(km * 10) / 10).toFixed(1) + 'km';
    if (km < 10) return (Math.round(km * 10) / 10).toFixed(1) + 'km';
    return Math.round(km) + 'km';
  };

  const sggCenter = (sgg) => {
    const pts = state.all.filter((a) => a.s === sgg && a.la && a.ln);
    if (!pts.length) return null;
    return {
      lat: pts.reduce((s, a) => s + a.la, 0) / pts.length,
      lng: pts.reduce((s, a) => s + a.ln, 0) / pts.length,
    };
  };

  const origin = () => {
    if (state.loc) return { point: state.loc, label: '내 위치' };
    if (state.sgg) {
      const c = sggCenter(state.sgg);
      if (c) return { point: c, label: state.sgg + ' 중심' };
    }
    return { point: null, label: '' };
  };

  /* ───────── 렌더 ───────── */
  const listEl = $('#list');
  const emptyEl = $('#empty');
  const moreEl = $('#more');
  const countEl = $('#result-count');
  const noteEl = $('#geo-note');

  const matches = (a) => {
    if (state.sgg && a.s !== state.sgg) return false;
    if (state.filter === 'bath' && !a.b) return false;
    if (state.filter === 'nurse' && !a.u) return false;
    if (state.q) {
      const hay = (a.n + ' ' + a.r + ' ' + a.s).toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  };

  const card = (a, org) => {
    const km = a.la && a.ln && org.point ? distanceKm(org.point, { lat: a.la, lng: a.ln }) : null;
    const li = document.createElement('li');
    li.className = 'card';

    const top = document.createElement('div');
    top.className = 'card-top';
    const h = document.createElement('h3');
    h.textContent = a.n;
    top.append(h);
    if (km != null) {
      const d = document.createElement('span');
      d.className = 'dist';
      d.textContent = fmtDist(km);
      if (org.label) d.title = org.label + '에서 직선거리';
      top.append(d);
    }

    li.append(top);

    if (a.b || a.u) {
      const tags = document.createElement('div');
      tags.className = 'tags';
      if (a.b) tags.append(tag('방문목욕'));
      if (a.u) tags.append(tag('방문간호'));
      li.append(tags);
    }

    const p = document.createElement('p');
    p.className = 'addr';
    p.textContent = a.r;
    li.append(p);

    const acts = document.createElement('div');
    acts.className = 'actions';
    if (a.t) {
      const tel = document.createElement('a');
      tel.className = 'btn btn-tel';
      tel.href = 'tel:' + a.t.replace(/[^\d+]/g, '');
      tel.textContent = a.t;
      tel.setAttribute('aria-label', a.n + ' 전화 ' + a.t);
      acts.append(tel);
    }
    const map = document.createElement('a');
    map.className = 'btn';
    map.href = 'https://map.kakao.com/link/search/' + encodeURIComponent(a.r);
    map.target = '_blank';
    map.rel = 'noopener';
    map.textContent = '지도';
    acts.append(map);
    if (a.h) {
      const home = document.createElement('a');
      home.className = 'btn';
      home.href = a.h;
      home.target = '_blank';
      home.rel = 'noopener noreferrer';
      home.textContent = '홈페이지';
      acts.append(home);
    }
    li.append(acts);
    return li;
  };

  const tag = (text) => {
    const s = document.createElement('span');
    s.className = 'tag';
    s.textContent = text;
    return s;
  };

  const render = () => {
    const org = origin();
    let rows = state.all.filter(matches);

    if (state.sort === 'dist') {
      rows = rows.slice().sort((x, y) => {
        const kx = x.la && x.ln ? distanceKm(org.point, { lat: x.la, lng: x.ln }) : Infinity;
        const ky = y.la && y.ln ? distanceKm(org.point, { lat: y.la, lng: y.ln }) : Infinity;
        return kx - ky || x.n.localeCompare(y.n, 'ko');
      });
    }

    listEl.innerHTML = '';
    const slice = rows.slice(0, state.shown);
    const frag = document.createDocumentFragment();
    slice.forEach((a, i) => {
      const el = card(a, org);
      el.style.animationDelay = Math.min(i, 8) * 18 + 'ms';
      frag.append(el);
    });
    listEl.append(frag);

    emptyEl.hidden = rows.length > 0;
    moreEl.hidden = rows.length <= state.shown;
    moreEl.textContent = '기관 더 보기 (' + (rows.length - state.shown) + '곳)';

    const where = state.sgg || '경기도';
    countEl.innerHTML = where + ' <b>' + rows.length + '</b>곳';
    if (state.sort === 'dist' && org.point) countEl.innerHTML += ' · 가까운 순';

    noteEl.hidden = true;
    if (state.loc) {
      noteEl.hidden = false;
      noteEl.textContent = '지금 계신 곳에서 가까운 순서로 보여드려요. (직선거리)';
    } else if (state.sgg && state.sort === 'dist') {
      noteEl.hidden = false;
      noteEl.textContent = state.sgg + ' 중심에서 가까운 순서예요. 내 위치를 누르면 실제 거리로 바뀝니다.';
    }
  };

  /* ───────── 필터 UI ───────── */
  const setSgg = (v) => {
    state.sgg = v;
    state.shown = PAGE;
    try { localStorage.setItem(LS.sgg, v); } catch (e) { /* 저장 안 되면 무시 */ }
    render();
  };

  const syncSeg = () => {
    $$('.seg-btn').forEach((b) => {
      const on = b.dataset.sort === state.sort;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const hasOrigin = Boolean(origin().point);
    $$('.seg-btn').forEach((b) => {
      if (b.dataset.sort === 'dist') b.disabled = !hasOrigin;
    });
  };

  const bind = () => {
    $('#q').addEventListener('input', (e) => {
      state.q = e.target.value.trim();
      state.shown = PAGE;
      render();
    });

    $('#sgg').addEventListener('change', (e) => {
      setSgg(e.target.value);
      syncSeg();
    });

    $$('.chip').forEach((c) => c.addEventListener('click', () => {
      state.filter = c.dataset.filter;
      state.shown = PAGE;
      $$('.chip').forEach((x) => {
        const on = x === c;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', String(on));
      });
      render();
    }));

    $$('.seg-btn').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled) return;
      state.sort = b.dataset.sort;
      state.shown = PAGE;
      syncSeg();
      render();
    }));

    moreEl.addEventListener('click', () => {
      state.shown += PAGE;
      render();
    });

    $('#reset-filter').addEventListener('click', () => {
      state.q = '';
      state.filter = 'all';
      state.shown = PAGE;
      $('#q').value = '';
      $('#sgg').value = '';
      setSgg('');
      $$('.chip').forEach((x) => {
        const on = x.dataset.filter === 'all';
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', String(on));
      });
      syncSeg();
    });

    $('#geo-btn').addEventListener('click', () => {
      const btn = $('#geo-btn');
      if (!navigator.geolocation) {
        noteEl.hidden = false;
        noteEl.textContent = '이 브라우저에서는 위치를 쓸 수 없어요. 시·군·구를 골라 주세요.';
        return;
      }
      btn.disabled = true;
      naviGps(btn);
    });

    window.addEventListener('scroll', () => {
      document.querySelector('.top').classList.toggle('is-scrolled', window.scrollY > 4);
    }, { passive: true });
  };

  const naviGps = (btn) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        state.sort = 'dist';
        state.shown = PAGE;
        btn.disabled = false;
        btn.classList.add('is-on');
        syncSeg();
        render();
      },
      (err) => {
        btn.disabled = false;
        noteEl.hidden = false;
        noteEl.textContent = err && err.code === 1
          ? '위치 권한을 허용하지 않으셨어요. 시·군·구를 고르면 그 중심에서 가까운 순으로 보여드려요.'
          : '위치를 확인하지 못했어요. 시·군·구를 골라 주세요.';
        syncSeg();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  /* ───────── 탭 ───────── */
  const tabs = $$('.tab');
  const views = { find: $('#view-find'), apply: $('#view-apply'), move: $('#view-move'), journal: $('#view-journal') };
  const HASH_ALIAS = {
    journal: 'journal',
    find: 'find', agencies: 'find',
    apply: 'apply', guide: 'apply',
    move: 'move',
  };
  const DEFAULT_TAB = 'journal';
  const keyFromHash = () => HASH_ALIAS[(location.hash || '').replace('#', '')] || DEFAULT_TAB;

  const show = (key, push) => {
    if (!views[key]) key = DEFAULT_TAB;
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== key; });
    tabs.forEach((t) => {
      const on = t.id === 'tab-' + key;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    if (push && location.hash !== '#' + key) {
      try { history.pushState(null, '', '#' + key); } catch (e) { location.hash = key; }
    }
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  };

  tabs.forEach((t) => {
    t.addEventListener('click', () => show(t.id.replace('tab-', ''), true));
  });

  window.addEventListener('popstate', () => {
    show(keyFromHash(), false);
  });
  window.addEventListener('hashchange', () => {
    show(keyFromHash(), false);
  });

  /* ───────── 글씨 크기 ───────── */
  const initFont = () => {
    let large = false;
    try { large = localStorage.getItem(LS.font) === 'large'; } catch (e) { /* 무시 */ }
    document.documentElement.classList.toggle('large', large);
    $('#font-toggle').setAttribute('aria-pressed', String(large));
  };
  $('#font-toggle').addEventListener('click', () => {
    const next = !document.documentElement.classList.contains('large');
    document.documentElement.classList.toggle('large', next);
    $('#font-toggle').setAttribute('aria-pressed', String(next));
    try { localStorage.setItem(LS.font, next ? 'large' : 'normal'); } catch (e) { /* 무시 */ }
  });

  /* ───────── 서류 체크리스트 ───────── */
  const initDocs = () => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LS.docs) || '{}') || {}; } catch (e) { saved = {}; }
    const boxes = $$('#checklist input[type="checkbox"]');
    boxes.forEach((b) => {
      b.checked = Boolean(saved[b.dataset.doc]);
      b.addEventListener('change', () => {
        const map = {};
        boxes.forEach((x) => { if (x.checked) map[x.dataset.doc] = 1; });
        try { localStorage.setItem(LS.docs, JSON.stringify(map)); } catch (e) { /* 무시 */ }
        paintProgress();
      });
    });
    $('#check-reset').addEventListener('click', () => {
      boxes.forEach((b) => { b.checked = false; });
      try { localStorage.removeItem(LS.docs); } catch (e) { /* 무시 */ }
      paintProgress();
    });
    paintProgress();
  };

  const paintProgress = () => {
    const boxes = $$('#checklist input[type="checkbox"]');
    const done = boxes.filter((b) => b.checked).length;
    $('#check-done').textContent = String(done);
    const bar = $('#progress-bar');
    bar.style.width = (done / boxes.length) * 100 + '%';
    const p = $('#progress');
    p.setAttribute('aria-valuenow', String(done));
    p.setAttribute('aria-valuemax', String(boxes.length));
  };

  /* ───────── 돌봄 일지 ───────── */
  const JK = { entries: 'dolbom.journal', alloc: 'dolbom.journal.alloc' };
  const JTYPE = ['활동보조', '방문목욕', '방문간호', '기타 돌봄'];
  const J = {
    month: '',
    entries: [],
    alloc: {},
    editing: null,
    confirm: null,
    manual: false,
    timer: null,
    parsed: null,
  };

  const pad2 = (n) => String(n).padStart(2, '0');
  const todayISO = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  };
  const ymOf = (iso) => iso.slice(0, 7);
  const ymLabel = (ym) => ym.slice(0, 4) + '년 ' + Number(ym.slice(5, 7)) + '월';
  const shiftYm = (ym, delta) => {
    const y = Number(ym.slice(0, 4));
    const mo = Number(ym.slice(5, 7)) - 1 + delta;
    const d = new Date(y, mo, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  };
  const hmToMin = (v) => {
    if (!v) return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(v);
    if (!m) return null;
    const h = Number(m[1]);
    const mi = Number(m[2]);
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  };
  const minToHM = (n) => pad2(Math.floor((n % 1440) / 60)) + ':' + pad2(n % 60);
  const fmtDur = (n) => {
    n = Math.max(0, Math.round(n));
    if (n < 60) return n + '분';
    const h = Math.floor(n / 60);
    const m = n % 60;
    return m ? h + '시간 ' + m + '분' : h + '시간';
  };
  const WDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const dateLabel = (iso) => {
    const y = Number(iso.slice(0, 4));
    const mo = Number(iso.slice(5, 7));
    const d = Number(iso.slice(8, 10));
    return mo + '월 ' + d + '일 (' + WDAY[new Date(y, mo - 1, d).getDay()] + ')';
  };
  const dupDate = (e) => e && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date);

  const jReadEntries = () => {
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem(JK.entries) || '[]'); } catch (e) { arr = []; }
    if (!Array.isArray(arr)) return [];
    return arr.filter(dupDate).map((e) => ({
      id: String(e.id || ''),
      date: e.date,
      start: /^\d{2}:\d{2}$/.test(e.start || '') ? e.start : '',
      end: /^\d{2}:\d{2}$/.test(e.end || '') ? e.end : '',
      min: Math.round(Number(e.min) || 0),
      type: JTYPE.includes(e.type) ? e.type : '활동보조',
      memo: String(e.memo || '').slice(0, 120),
      at: Number(e.at) || 0,
    })).filter((e) => e.min > 0);
  };
  const jReadAlloc = () => {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(JK.alloc) || '{}'); } catch (e) { o = {}; }
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  };
  const jSaveEntries = () => {
    try { localStorage.setItem(JK.entries, JSON.stringify(J.entries)); return true; } catch (e) { return false; }
  };
  const jSaveAlloc = () => {
    try { localStorage.setItem(JK.alloc, JSON.stringify(J.alloc)); return true; } catch (e) { return false; }
  };
  const jAllocHours = (ym) => {
    const v = J.alloc[ym];
    const n = Number(v);
    return Number.isFinite(n) && v !== null && v !== '' ? Math.min(744, Math.max(0, n)) : 120;
  };
  const jAllocMin = (ym) => Math.round(jAllocHours(ym) * 60);
  const jUsed = (ym) => J.entries.reduce((s, e) => (ymOf(e.date) === ym ? s + e.min : s), 0);
  const jMonthRows = (ym) => J.entries
    .filter((e) => ymOf(e.date) === ym)
    .sort((a, b) => (a.date === b.date
      ? ((b.start || '').localeCompare(a.start || '') || (b.at - a.at))
      : b.date.localeCompare(a.date)));

  const toast = (msg, isError) => {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.toggle('is-error', Boolean(isError));
    window.clearTimeout(J.timer);
    J.timer = window.setTimeout(() => { el.hidden = true; }, 3200);
  };

  const jSetTimeHint = (text, on) => {
    const el = $('#time-hint');
    el.textContent = text;
    el.classList.toggle('is-on', Boolean(on));
  };

  const jRenderSummary = () => {
    const ym = J.month;
    const used = jUsed(ym);
    const allocMin = jAllocMin(ym);
    const left = allocMin - used;
    $('#month-label').textContent = ymLabel(ym);
    $('#used-value').textContent = fmtDur(used);
    const leftEl = $('#left-value');
    leftEl.textContent = left < 0 ? '초과 ' + fmtDur(-left) : fmtDur(left);
    leftEl.classList.toggle('is-over', left < 0);

    const pct = allocMin > 0 ? Math.min(100, Math.round((used / allocMin) * 100)) : 0;
    const bar = $('#voucher-bar');
    bar.style.width = pct + '%';
    bar.classList.toggle('is-over', used > allocMin);
    const prog = $('#voucher-progress');
    prog.setAttribute('aria-valuenow', String(pct));
    prog.setAttribute('aria-valuetext',
      '배정 ' + fmtDur(allocMin) + ' 중 ' + fmtDur(used) + ' 사용, ' +
      (left < 0 ? '배정보다 ' + fmtDur(-left) + ' 많음' : '남은 ' + fmtDur(left)));

    const n = jMonthRows(ym).length;
    const note = $('#voucher-note');
    note.classList.toggle('is-over', used > allocMin);
    if (!n) {
      note.textContent = '이번 달 기록이 아직 없어요. 아래에서 첫 기록을 남겨 보세요.';
    } else if (used > allocMin) {
      note.textContent = '배정 시간보다 ' + fmtDur(used - allocMin) + ' 더 적었어요. 기관 기록과 맞는지 확인해 보세요.';
    } else {
      note.textContent = '기록 ' + n + '건 · 배정의 ' + pct + '%를 썼어요. 남은 시간은 기관 정산서와 대조해 보세요.';
    }

    const ah = $('#alloc-hours');
    if (document.activeElement !== ah) ah.value = String(jAllocHours(ym));
  };

  const jRenderList = () => {
    const ym = J.month;
    const rows = jMonthRows(ym);
    const list = $('#journal-list');
    list.innerHTML = '';
    $('#entry-count').textContent = rows.length + '건';
    $('#journal-list-title').textContent = Number(ym.slice(5, 7)) + '월 일지';
    $('#journal-empty').hidden = rows.length > 0;

    const frag = document.createDocumentFragment();
    rows.forEach((e, i) => {
      const li = document.createElement('li');
      li.className = 'jitem' + (J.editing === e.id ? ' is-editing' : '');
      li.style.animationDelay = Math.min(i, 8) * 18 + 'ms';

      const top = document.createElement('div');
      top.className = 'jitem-top';
      const d = document.createElement('span');
      d.className = 'jdate';
      d.textContent = dateLabel(e.date);
      const du = document.createElement('span');
      du.className = 'jdur';
      du.textContent = fmtDur(e.min);
      top.append(d, du);
      li.append(top);

      const meta = document.createElement('p');
      meta.className = 'jmeta';
      const timeText = e.start && e.end ? e.start + ' ~ ' + e.end : e.start ? e.start + ' 시작' : '';
      if (timeText) meta.append(document.createTextNode(timeText + ' · '));
      const t = document.createElement('span');
      t.className = 'jtype';
      t.textContent = e.type;
      meta.append(t);
      li.append(meta);

      if (e.memo) {
        const mm = document.createElement('p');
        mm.className = 'jmemo';
        mm.textContent = e.memo;
        li.append(mm);
      }

      if (J.confirm === e.id) {
        const box = document.createElement('div');
        box.className = 'jconfirm';
        const q = document.createElement('p');
        q.textContent = '이 기록을 지울까요?';
        const yes = document.createElement('button');
        yes.type = 'button';
        yes.className = 'btn danger';
        yes.textContent = '지우기';
        yes.dataset.del = e.id;
        const no = document.createElement('button');
        no.type = 'button';
        no.className = 'btn ghost';
        no.textContent = '취소';
        no.dataset.cancel = e.id;
        box.append(q, yes, no);
        li.append(box);
      } else {
        const acts = document.createElement('div');
        acts.className = 'jacts';
        const ed = document.createElement('button');
        ed.type = 'button';
        ed.className = 'btn';
        ed.textContent = '수정';
        ed.dataset.edit = e.id;
        const dl = document.createElement('button');
        dl.type = 'button';
        dl.className = 'btn danger';
        dl.textContent = '삭제';
        dl.dataset.delask = e.id;
        acts.append(ed, dl);
        li.append(acts);
      }
      frag.append(li);
    });
    list.append(frag);
  };

  const jRenderAll = () => {
    jRenderSummary();
    jRenderList();
    const cmp = $('#cmp-result');
    if (J.parsed && cmp && !cmp.hidden) renderCompare(J.parsed);
  };

  const jFormDefaults = (keep) => {
    J.editing = null;
    J.confirm = null;
    J.manual = false;
    $('#entry-form-title').textContent = '일지 쓰기';
    $('#entry-save').textContent = '저장';
    $('#entry-cancel').hidden = true;
    $('#entry-date').value = keep && dupDate({ date: keep.date }) ? keep.date : todayISO();
    $('#entry-start').value = '';
    $('#entry-end').value = '';
    $('#entry-min').value = '';
    $('#entry-type').value = keep && JTYPE.includes(keep.type) ? keep.type : '활동보조';
    $('#entry-memo').value = '';
    $('#form-error').hidden = true;
    jSetTimeHint('종료가 시작보다 이르면 다음 날 끝난 것으로 계산해요.', false);
    const hint = $('#min-hint');
    hint.textContent = '시간을 넣으면 자동으로 계산돼요. 실제와 다르면 직접 고쳐 주세요.';
    hint.classList.remove('is-on');
  };

  const jShowError = (msg) => {
    const el = $('#form-error');
    el.textContent = msg;
    el.hidden = false;
  };

  const jRecalc = () => {
    const s = hmToMin($('#entry-start').value);
    const e = hmToMin($('#entry-end').value);
    if (s === null || e === null) return;
    let d = e - s;
    let overnight = false;
    if (d < 0) { d += 1440; overnight = true; }
    const minEl = $('#entry-min');
    if (d === 0) {
      if (!J.manual) minEl.value = '';
      jSetTimeHint('시작과 종료가 같아요. 소요 시간을 직접 넣어 주세요.', true);
      $('#min-hint').textContent = '시작과 종료가 같으면 시간을 직접 넣어 주세요.';
      return;
    }
    minEl.value = String(d);
    J.manual = false;
    $('#min-hint').textContent = fmtDur(d) + '으로 계산했어요. 실제와 다르면 직접 고쳐 주세요.';
    $('#min-hint').classList.add('is-on');
    jSetTimeHint(overnight ? '종료가 시작보다 이르러 다음 날로 계산했어요.' : '종료가 시작보다 이르면 다음 날 끝난 것으로 계산해요.', overnight);
  };

  const jSaveEntry = (ev) => {
    ev.preventDefault();
    const date = $('#entry-date').value;
    if (!dupDate({ date })) { jShowError('날짜를 넣어 주세요.'); return; }
    const min = Math.round(Number($('#entry-min').value));
    if (!Number.isFinite(min) || min <= 0) { jShowError('소요 시간을 1분 이상 넣어 주세요.'); return; }
    if (min > 1440) { jShowError('한 기록은 24시간(1440분)을 넘을 수 없어요.'); return; }
    const start = $('#entry-start').value;
    const end = $('#entry-end').value;
    const type = $('#entry-type').value;
    const memo = $('#entry-memo').value.trim().slice(0, 120);
    const editing = J.editing;

    if (editing) {
      const i = J.entries.findIndex((x) => x.id === editing);
      if (i < 0) { jShowError('고치려던 기록을 찾지 못했어요. 목록에서 다시 눌러 주세요.'); return; }
      J.entries[i] = Object.assign({}, J.entries[i], { date, start, end, min, type, memo });
    } else {
      J.entries.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        date, start, end, min, type, memo, at: Date.now(),
      });
    }

    const ok = jSaveEntries();
    J.month = ymOf(date);
    jRenderAll();
    jFormDefaults({ date, type });
    toast(ok
      ? (editing ? '기록을 고쳤어요.' : '일지를 저장했어요. ' + fmtDur(min) + ' · ' + fmtDur(jUsed(J.month)) + ' 사용')
      : '브라우저에 저장하지 못했어요. 이 화면에만 남아 있어요.', !ok);
  };

  const jEdit = (id) => {
    const e = J.entries.find((x) => x.id === id);
    if (!e) return;
    J.editing = id;
    J.confirm = null;
    J.manual = true;
    $('#entry-date').value = e.date;
    $('#entry-start').value = e.start;
    $('#entry-end').value = e.end;
    $('#entry-min').value = String(e.min);
    $('#entry-type').value = e.type;
    $('#entry-memo').value = e.memo;
    $('#entry-form-title').textContent = '일지 수정';
    $('#entry-save').textContent = '수정 저장';
    $('#entry-cancel').hidden = false;
    $('#form-error').hidden = true;
    const hint = $('#min-hint');
    hint.textContent = '적어 둔 시간이에요. 고쳐도 됩니다.';
    hint.classList.add('is-on');
    jSetTimeHint('종료가 시작보다 이르면 다음 날 끝난 것으로 계산해요.', false);
    jRenderList();
    const card = $('.jform');
    if (card) {
      card.scrollIntoView({ block: 'start', behavior: 'smooth' });
      window.setTimeout(() => window.scrollBy(0, -72), 340);
    }
    $('#entry-date').focus({ preventScroll: true });
  };

  const jDelete = (id) => {
    const e = J.entries.find((x) => x.id === id);
    const before = e ? e.min : 0;
    J.entries = J.entries.filter((x) => x.id !== id);
    if (J.editing === id) jFormDefaults(null);
    J.confirm = null;
    const ok = jSaveEntries();
    jRenderAll();
    toast(ok ? '기록을 지웠어요. (' + fmtDur(before) + ')' : '지우지 못했어요. 다시 시도해 주세요.', !ok);
  };

  /* ── 월말 내보내기 ── */
  const jSummaryText = () => {
    const ym = J.month;
    const rows = jMonthRows(ym);
    const used = jUsed(ym);
    const allocMin = jAllocMin(ym);
    const left = allocMin - used;
    const lines = [];
    lines.push('[돌봄 일지] ' + ymLabel(ym));
    lines.push('배정 ' + fmtDur(allocMin) + ' · 사용 ' + fmtDur(used) + ' · ' +
      (left < 0 ? '초과 ' + fmtDur(-left) : '남음 ' + fmtDur(left)));
    lines.push('');
    if (!rows.length) lines.push('기록 없음');
    rows.forEach((e) => {
      const span = e.start && e.end ? e.start + '~' + e.end : '';
      lines.push(dateLabel(e.date) + (span ? ' ' + span : '') + ' · ' + fmtDur(e.min) + ' · ' + e.type);
      if (e.memo) lines.push('  ' + e.memo);
    });
    lines.push('');
    lines.push('총 ' + rows.length + '건 · 사용 ' + fmtDur(used) + ' / 배정 ' + fmtDur(allocMin) + ' · ' +
      (left < 0 ? '초과 ' + fmtDur(-left) : '남은 ' + fmtDur(left)));
    lines.push('개인 확인용 수첩 · 전자바우처에 전송되지 않음');
    return lines.join('\n');
  };

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 아래 방법으로 다시 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  };

  const jCopySummary = async () => {
    const text = jSummaryText();
    const ok = await copyText(text);
    const prev = $('#summary-preview');
    if (ok) {
      prev.hidden = true;
      toast(ymLabel(J.month) + ' 요약을 복사했어요. 카톡·메모장에 붙여넣으세요.');
    } else {
      prev.textContent = text;
      prev.hidden = false;
      toast('자동 복사가 안 돼서 아래에 띄웠어요. 길게 눌러 복사해 주세요.', true);
    }
  };

  const jSaveCsv = () => {
    const rows = jMonthRows(J.month);
    const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const out = [['날짜', '요일', '시작', '종료', '구분', '소요시간(분)', '소요시간', '메모']];
    rows.forEach((e) => {
      const dt = new Date(Number(e.date.slice(0, 4)), Number(e.date.slice(5, 7)) - 1, Number(e.date.slice(8, 10)));
      out.push([e.date, WDAY[dt.getDay()] + '요일', e.start, e.end, e.type, e.min, fmtDur(e.min), e.memo]);
    });
    const csv = '\uFEFF' + out.map((r) => r.map(cell).join(',')).join('\r\n');
    const name = '돌봄일지_' + J.month + '.csv';
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast(rows.length + '건을 ' + name + ' 파일로 내려받았어요.');
    } catch (e) {
      toast('CSV 파일을 만들지 못했어요. 다시 시도해 주세요.', true);
    }
  };

  /* ── 전자바우처 내역 붙여넣기 대조 ── */
  const readDuration = (seg) => {
    let m = /(\d{1,3}(?:\.\d+)?)\s*시간(?:\s*(\d{1,2})\s*분)?/.exec(seg);
    if (m) {
      const total = Math.round(parseFloat(m[1]) * 60 + (m[2] ? Number(m[2]) : 0));
      if (total > 0 && total <= 1440) return total;
    }
    m = /(\d{1,4})\s*분/.exec(seg);
    if (m) {
      const total = Number(m[1]);
      if (total > 0 && total <= 1440) return total;
    }
    return 0;
  };

  const readType = (seg) => {
    if (/방문\s*목욕|목욕/.test(seg)) return '방문목욕';
    if (/방문\s*간호|간호/.test(seg)) return '방문간호';
    if (/기타/.test(seg)) return '기타 돌봄';
    return '활동보조';
  };

  const parseVoucher = (text) => {
    const src = String(text || '').replace(/\r/g, '');
    const dateRe = /(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/g;
    const marks = [];
    let m;
    while ((m = dateRe.exec(src))) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      marks.push({ idx: m.index, end: dateRe.lastIndex, date: y + '-' + pad2(mo) + '-' + pad2(d) });
    }
    const out = [];
    marks.forEach((mk, i) => {
      const segEnd = i + 1 < marks.length ? marks[i + 1].idx : src.length;
      const seg = src.slice(mk.end, Math.min(segEnd, mk.end + 600));
      let start = '';
      let end = '';
      let min = 0;
      const range = /(\d{1,2}):(\d{2})\s*(?:~|～|-|–|—|부터|to)\s*(\d{1,2}):(\d{2})/i.exec(seg);
      if (range && Number(range[1]) < 24 && Number(range[2]) < 60 && Number(range[3]) < 24 && Number(range[4]) < 60) {
        const s = Number(range[1]) * 60 + Number(range[2]);
        const e = Number(range[3]) * 60 + Number(range[4]);
        start = minToHM(s);
        end = minToHM(e);
        min = e >= s ? e - s : e - s + 1440;
      }
      if (!min) {
        const dur = readDuration(seg);
        if (dur) {
          min = dur;
          const single = /(?:^|[^\d])(\d{1,2}):(\d{2})(?!\d)/.exec(seg);
          if (single && Number(single[1]) < 24 && Number(single[2]) < 60) {
            const s = Number(single[1]) * 60 + Number(single[2]);
            start = minToHM(s);
            end = minToHM(s + dur);
          }
        }
      }
      if (!min) return;
      out.push({ date: mk.date, start, end, min, type: readType(seg) });
    });
    return out;
  };

  const compareVoucher = (ym, vRows) => {
    const jRows = J.entries.filter((e) => ymOf(e.date) === ym);
    const used = jRows.reduce((s, e) => s + e.min, 0);
    const vMin = vRows.reduce((s, e) => s + e.min, 0);
    const taken = new Set();
    const items = vRows.map((v) => {
      let best = null;
      let bestScore = Infinity;
      jRows.forEach((e) => {
        if (e.date !== v.date || taken.has(e.id)) return;
        const startDiff = v.start && e.start ? Math.abs(hmToMin(e.start) - hmToMin(v.start)) : 0;
        const score = Math.abs(e.min - v.min) * 100 + startDiff;
        if (score < bestScore) { bestScore = score; best = e; }
      });
      if (!best) return { v, state: 'missing' };
      taken.add(best.id);
      const sameStart = !v.start || !best.start || v.start === best.start;
      const sameMin = v.min === best.min;
      return { v, j: best, state: sameStart && sameMin ? 'same' : 'diff' };
    });
    const extra = jRows.filter((e) => !taken.has(e.id));
    return { ym, vRows, items, extra, used, vMin, jCount: jRows.length, jMinutes: used };
  };

  const cmpEl = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };

  const renderCompare = (rows) => {
    const box = $('#cmp-result');
    box.innerHTML = '';
    const months = Array.from(new Set(rows.map((r) => ymOf(r.date)))).sort().reverse();
    const totalMin = rows.reduce((s, r) => s + r.min, 0);
    const head = cmpEl('p', 'cmp-head');
    head.append(document.createTextNode('붙여넣기에서 '));
    head.append(cmpEl('b', null, rows.length + '건'));
    head.append(document.createTextNode(' · '));
    head.append(cmpEl('b', null, fmtDur(totalMin)));
    head.append(document.createTextNode('을 읽었어요.' + (months.length > 1 ? ' (' + months.length + '개월)' : '')));
    box.append(head);

    months.forEach((ym) => {
      const vRows = rows.filter((r) => ymOf(r.date) === ym);
      const res = compareVoucher(ym, vRows);
      const same = res.items.filter((i) => i.state === 'same').length;
      const missing = res.items.filter((i) => i.state === 'missing');
      const diff = res.items.filter((i) => i.state === 'diff').length;
      const block = cmpEl('div', 'cmp-block');
      const month = cmpEl('p', 'cmp-month');
      month.textContent = ymLabel(ym) + ' · 바우처 ' + vRows.length + '건 ' + fmtDur(res.vMin) +
        ' / 내 일지 ' + res.jCount + '건 ' + fmtDur(res.jMinutes);
      block.append(month);

      const grid = cmpEl('ul', 'cmp-sum');
      [['same', '일치', same], ['missing', '바우처에만 (일지 누락)', missing.length], ['extra', '일지에만', res.extra.length], ['diff', '시간 차이', diff]]
        .forEach(([k, label, n]) => {
          const li = cmpEl('li');
          li.append(cmpEl('span', 'cmp-k ' + k, label));
          li.append(cmpEl('b', 'cmp-n ' + k, n + '건'));
          grid.append(li);
        });
      block.append(grid);

      const verdict = cmpEl('p', 'cmp-verdict ' + (missing.length ? 'is-missing' : 'is-ok'));
      if (!missing.length && !diff && !res.extra.length) verdict.textContent = '일지와 전자바우처 내역이 모두 맞아요.';
      else if (!missing.length && !diff) verdict.textContent = '바우처에 있는 내역은 일지에 모두 있어요. 일지에만 있는 ' + res.extra.length + '건을 확인해 보세요.';
      else verdict.textContent = '확인이 필요한 내역이 ' + (missing.length + diff) + '건 있어요.';
      block.append(verdict);

      if (missing.length) {
        const btn = cmpEl('button', 'btn primary cmp-add', '누락된 내역 일지에 일괄 추가 (' + missing.length + '건)');
        btn.type = 'button';
        btn.dataset.add = ym;
        block.append(btn);
        const help = cmpEl('p', 'cmp-help', '추가하면 일지에 「전자바우처 대조로 추가」로 표시돼요. 이미 있는 내역은 다시 넣지 않아요.');
        block.append(help);
      }

      const det = document.createElement('details');
      det.className = 'cmp-detail';
      const sum = document.createElement('summary');
      sum.textContent = '건별로 보기 (' + (res.items.length + res.extra.length) + '건)';
      det.append(sum);
      const ul = cmpEl('ul', 'cmp-list');
      res.items.forEach((it) => {
        const li = cmpEl('li', 'cmp-item ' + it.state);
        const line = cmpEl('p', 'cmp-item-top');
        line.append(cmpEl('span', 'cmp-badge ' + it.state,
          it.state === 'same' ? '일치' : it.state === 'missing' ? '일지 누락' : '시간 차이'));
        line.append(cmpEl('span', 'cmp-date', dateLabel(it.v.date)));
        li.append(line);
        const vTxt = (it.v.start && it.v.end ? it.v.start + '~' + it.v.end + ' · ' : '') + fmtDur(it.v.min) + ' · ' + it.v.type;
        li.append(cmpEl('p', 'cmp-line', '바우처 ' + vTxt));
        if (it.j) {
          const jTxt = (it.j.start && it.j.end ? it.j.start + '~' + it.j.end + ' · ' : '') + fmtDur(it.j.min) + ' · ' + it.j.type;
          li.append(cmpEl('p', 'cmp-line', '일지 ' + jTxt));
        } else {
          li.append(cmpEl('p', 'cmp-line cmp-none', '일지에 이 날짜 기록이 없어요.'));
        }
        ul.append(li);
      });
      res.extra.forEach((e) => {
        const li = cmpEl('li', 'cmp-item extra');
        const line = cmpEl('p', 'cmp-item-top');
        line.append(cmpEl('span', 'cmp-badge extra', '일지에만'));
        line.append(cmpEl('span', 'cmp-date', dateLabel(e.date)));
        li.append(line);
        const jTxt = (e.start && e.end ? e.start + '~' + e.end + ' · ' : '') + fmtDur(e.min) + ' · ' + e.type;
        li.append(cmpEl('p', 'cmp-line', '일지 ' + jTxt));
        li.append(cmpEl('p', 'cmp-line cmp-none', '전자바우처 내역에는 없어요.'));
        ul.append(li);
      });
      det.append(ul);
      block.append(det);
      box.append(block);
    });

    box.hidden = false;
    const err = $('#cmp-error');
    err.hidden = true;
  };

  const cmpMessage = (msg) => {
    const err = $('#cmp-error');
    err.textContent = msg;
    err.hidden = false;
    const box = $('#cmp-result');
    box.hidden = true;
    box.innerHTML = '';
  };

  const initJournal = () => {
    J.entries = jReadEntries();
    J.alloc = jReadAlloc();
    J.month = ymOf(todayISO());
    jFormDefaults(null);
    jRenderAll();

    $('#month-prev').addEventListener('click', () => {
      J.month = shiftYm(J.month, -1);
      J.confirm = null;
      if (J.editing) jFormDefaults(null);
      jRenderAll();
    });
    $('#month-next').addEventListener('click', () => {
      J.month = shiftYm(J.month, 1);
      J.confirm = null;
      if (J.editing) jFormDefaults(null);
      jRenderAll();
    });

    $('#alloc-hours').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (!Number.isFinite(v)) return;
      J.alloc[J.month] = Math.min(744, Math.max(0, Math.round(v)));
      jSaveAlloc();
      jRenderSummary();
    });
    $('#alloc-hours').addEventListener('change', (e) => {
      const v = Math.min(744, Math.max(0, Math.round(Number(e.target.value) || 0)));
      e.target.value = String(v);
      J.alloc[J.month] = v;
      jSaveAlloc();
      jRenderSummary();
    });

    $('#entry-start').addEventListener('change', jRecalc);
    $('#entry-end').addEventListener('change', jRecalc);
    $('#entry-min').addEventListener('input', () => {
      J.manual = true;
      const hint = $('#min-hint');
      hint.textContent = '직접 넣은 시간이에요.';
      hint.classList.add('is-on');
    });
    $('#entry-form').addEventListener('submit', jSaveEntry);
    $('#entry-cancel').addEventListener('click', () => { jFormDefaults(null); jRenderList(); });

    $('#journal-list').addEventListener('click', (ev) => {
      const t = ev.target.closest('button');
      if (!t) return;
      if (t.dataset.edit) jEdit(t.dataset.edit);
      else if (t.dataset.delask) { J.confirm = t.dataset.delask; jRenderList(); }
      else if (t.dataset.cancel) { J.confirm = null; jRenderList(); }
      else if (t.dataset.del) jDelete(t.dataset.del);
    });

    $('#copy-summary').addEventListener('click', jCopySummary);
    $('#save-csv').addEventListener('click', jSaveCsv);

    $('#cmp-run').addEventListener('click', () => {
      const text = $('#cmp-text').value;
      if (!text.trim()) { cmpMessage('전자바우처 내역을 먼저 붙여넣어 주세요.'); return; }
      const rows = parseVoucher(text);
      if (!rows.length) {
        cmpMessage('날짜와 시간을 찾지 못했어요. 표를 그대로 드래그해 복사했는지 확인해 주세요. (예: 2026-12-01 09:00 ~ 11:00 활동보조 2시간)');
        return;
      }
      J.parsed = rows;
      renderCompare(rows);
    });

    $('#cmp-result').addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-add]');
      if (!btn || !J.parsed) return;
      const ym = btn.dataset.add;
      const vRows = J.parsed.filter((r) => ymOf(r.date) === ym);
      const res = compareVoucher(ym, vRows);
      let added = 0;
      res.items.filter((i) => i.state === 'missing').forEach((it) => {
        const v = it.v;
        const dup = J.entries.some((e) => e.date === v.date && e.min === v.min && (e.start || '') === (v.start || '') && e.type === v.type);
        if (dup) return;
        J.entries.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
          date: v.date, start: v.start, end: v.end, min: v.min, type: v.type,
          memo: '전자바우처 대조로 추가', at: Date.now(),
        });
        added += 1;
      });
      if (!added) {
        toast('이미 일지에 있는 내역이에요. 새로 넣지 않았어요.', true);
        return;
      }
      const ok = jSaveEntries();
      jRenderAll();
      renderCompare(J.parsed);
      toast(ok
        ? ymLabel(ym) + ' 누락 ' + added + '건을 일지에 추가했어요.'
        : '브라우저에 저장하지 못했어요. 이 화면에만 남아 있어요.', !ok);
    });

    const openIfHash = () => {
      if ((location.hash || '') === '#journal') $('.cmp-card').setAttribute('open', '');
    };
    openIfHash();
  };

  /* ───────── 시작 ───────── */
  const boot = async () => {
    initFont();
    bind();
    initJournal();

    try {
      state.all = await load();
    } catch (e) {
      countEl.textContent = '기관 목록을 불러오지 못했어요';
      noteEl.hidden = false;
      noteEl.textContent = '인터넷 연결을 확인한 뒤 새로고침해 주세요.';
      return;
    }

    // 시·군·구 목록
    const sggs = Array.from(new Set(state.all.map((a) => a.s))).sort((a, b) => a.localeCompare(b, 'ko'));
    const sel = $('#sgg');
    sggs.forEach((s) => {
      const o = document.createElement('option');
      o.value = s;
      o.textContent = s;
      sel.append(o);
    });

    let saved = '';
    try { saved = localStorage.getItem(LS.sgg) || ''; } catch (e) { saved = ''; }
    if (saved && sggs.includes(saved)) {
      sel.value = saved;
      state.sgg = saved;
    }

    render();
    syncSeg();
    initDocs();

    const foot = document.querySelector('.foot-small');
    if (foot) foot.textContent = '기관 ' + state.all.length + '곳 · 데이터 기준 2026-01-22 (누림센터) / 2026-12-03 (전자바우처)';

    const key = keyFromHash();
    show(key, false);
    if (location.hash === '#journal') $('.cmp-card').setAttribute('open', '');
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
