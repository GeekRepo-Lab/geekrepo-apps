(function () {
  'use strict';

  var P = window.ChameleonInfoParsers;
  var bridge = window.EthsThirdParty;
  var PARENT_ORIGIN = 'https://lab.geekrepo.com';
  if (bridge) bridge.init({ parentOrigin: PARENT_ORIGIN, timeoutMs: 60000 });

  var TASKS = [
    { key: 'appVersion', id: 1000, parse: P.parseVersion },
    { key: 'gitVersion', id: 1017, parse: P.parseGitVersion },
    { key: 'model', id: 1033, parse: P.parseModel },
    { key: 'chipId', id: 1011, parse: P.parseChipId },
    { key: 'deviceAddress', id: 1012, parse: P.parseDeviceAddress },
    { key: 'mode', id: 1002, parse: P.parseMode },
    { key: 'activeSlot', id: 1018, parse: P.parseActiveSlot },
    { key: 'deviceSettingsRaw', id: 1034, parse: P.rawHex },
    { key: 'battery', id: 1025, parse: P.parseBattery, timeout: 3000 },
    { key: 'batteryEx', id: 1043, parse: P.parseBattery, timeout: 2000 },
    { key: 'animation', id: 1016, parse: P.parseAnimation },
    { key: 'sleepTimeout', id: 1039, parse: P.parseByteInt },
    { key: 'longPressThreshold', id: 1041, parse: P.parseThreshold },
    { key: 'blePairing', id: 1036, parse: P.parseBool },
    { key: 'buttonAShort', id: 1026, payload: [0x41], parse: P.parseButtonAction },
    { key: 'buttonBShort', id: 1026, payload: [0x42], parse: P.parseButtonAction },
    { key: 'buttonALong', id: 1028, payload: [0x41], parse: P.parseButtonAction },
    { key: 'buttonBLong', id: 1028, payload: [0x42], parse: P.parseButtonAction },
    { key: 'slotInfo', id: 1019, parse: P.parseSlotInfo },
    { key: 'enabledSlots', id: 1023, parse: P.parseEnabledSlots },
    { key: 'slotNicks', id: 1038, parse: P.parseSlotNicks },
    { key: 'capabilities', id: 1035, parse: P.parseCapabilities }
  ];

  var BASIC_ROWS = [
    { key: 'appVersion', label: 'appVersion' },
    { key: 'gitVersion', label: 'gitVersion', mono: true },
    { key: 'model', label: 'model', format: formatModel },
    { key: 'chipId', label: 'chipId', mono: true },
    { key: 'deviceAddress', label: 'deviceAddress', mono: true },
    { key: 'mode', label: 'mode', format: formatMode },
    { key: 'activeSlot', label: 'activeSlot', format: function (v) { return t('slotNumber', { n: v }); } }
  ];

  var BATTERY_ROWS = [
    { key: 'battery', label: 'battery', format: formatBattery },
    { key: 'batteryEx', label: 'batteryEx', format: formatBattery },
    { key: 'animation', label: 'animation', format: formatAnimation },
    { key: 'sleepTimeout', label: 'sleepTimeout', format: function (v) { return t('seconds', { n: v }); } },
    { key: 'longPressThreshold', label: 'longPressThreshold', format: function (v) { return t('ms', { n: v }); } },
    { key: 'blePairing', label: 'blePairing', format: formatBool },
    { key: 'buttonAShort', label: 'buttonAShort', format: formatAction },
    { key: 'buttonBShort', label: 'buttonBShort', format: formatAction },
    { key: 'buttonALong', label: 'buttonALong', format: formatAction },
    { key: 'buttonBLong', label: 'buttonBLong', format: formatAction }
  ];

  var state = {
    busy: false,
    context: null,
    results: {},
    errorKey: '',
    errorDetail: '',
    generatedAt: '',
    progress: '',
    flash: null
  };
  var refreshToken = 0;
  var flashTimer = null;

  var currentLang = detectLang();
  function detectLang() {
    try {
      var raw = String(navigator.language || 'zh-CN').toLowerCase();
      if (raw.indexOf('zh-tw') === 0 || raw.indexOf('zh-hk') === 0) return 'zh_TW';
      if (raw.indexOf('zh') === 0) return 'zh_CN';
      return 'en_US';
    } catch (_) { return 'zh_CN'; }
  }
  function normalizeLang(value) {
    var v = String(value || '').trim();
    if (v === 'zh_CN' || v === 'zh_TW' || v === 'en_US') return v;
    if (/^zh[-_]tw$/i.test(v) || /^zh[-_]hk$/i.test(v)) return 'zh_TW';
    if (/^zh/i.test(v)) return 'zh_CN';
    return 'en_US';
  }
  function t(key, vars) {
    var table = (window.__CDI_I18N && (window.__CDI_I18N[currentLang] || window.__CDI_I18N.zh_CN)) || {};
    var out = table[key] != null ? table[key] : key;
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        out = String(out).replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
      });
    }
    return String(out);
  }
  function applyI18n() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    var langAttr = currentLang === 'zh_TW' ? 'zh-TW' : (currentLang === 'en_US' ? 'en' : 'zh-CN');
    document.documentElement.setAttribute('lang', langAttr);
    document.title = t('pageTitle');
    var openBtn = el('openBrowserBtn');
    if (openBtn) {
      var label = t('openInBrowser');
      openBtn.setAttribute('title', label);
      openBtn.setAttribute('aria-label', label);
    }
    renderBottomNavTexts();
    renderAll();
  }
  function applyTheme(theme) {
    document.body.setAttribute('data-theme', String(theme || 'light').toLowerCase() === 'dark' ? 'dark' : 'light');
  }
  function el(id) { return document.getElementById(id); }
  function errText(error) {
    if (!error) return 'ERROR';
    return error.message || error.code || String(error);
  }
  function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function formatModel(v) {
    if (v === 'ultra') return t('modelUltra');
    if (v === 'lite') return t('modelLite');
    return t('modelUnknown');
  }
  function formatMode(v) { return v === 'reader' ? t('modeReader') : t('modeTag'); }
  function formatBool(v) { return v ? t('on') : t('off'); }
  function formatBattery(v) {
    if (!v || !v.voltageMv) return t('batteryUnavailable');
    return (Number(v.voltageMv) / 1000).toFixed(2) + ' V · ' + (v.level == null ? '—' : v.level + '%');
  }
  function formatAnimation(v) {
    if (!v) return '—';
    if (!v.name || v.name === 'unknown') return t('unknown');
    return t('anim_' + v.name);
  }
  function formatAction(v) {
    if (!v) return '—';
    if (!v.name || v.name === 'unknown') return t('unknown');
    return t('action_' + v.name);
  }
  function valueOf(key) {
    var r = state.results[key];
    return r && r.ok ? r.value : null;
  }
  function resultText(row) {
    var r = state.results[row.key];
    if (!r || !r.ok) return '—';
    try { return row.format ? row.format(r.value) : r.value; }
    catch (_) { return '—'; }
  }
  function successCount() {
    var n = 0;
    TASKS.forEach(function (task) {
      var r = state.results[task.key];
      if (r && r.ok) n++;
    });
    return n;
  }
  function renderStatus() {
    var bar = el('statusBar');
    var text = el('statusText');
    if (!bar || !text) return;
    var cls = 'eth-page-status';
    var label = t('statusIdle');
    if (state.flash) {
      cls += state.flash.kind === 'error' ? ' is-error' : ' is-ok';
      label = state.flash.text;
    } else if (state.busy) {
      cls += ' is-progress is-indeterminate';
      label = t('readingHint') + (state.progress ? ' ' + state.progress : '');
    } else if (state.errorKey) {
      if (state.errorKey === 'notEmbedded' || state.errorKey === 'notInitialized') {
        cls += ' is-warn';
        label = t(state.errorKey);
      } else {
        cls += ' is-error';
        label = t('stateFailed') + (state.errorDetail ? ': ' + state.errorDetail : '');
      }
    } else if (state.context) {
      if (!state.context.connected) {
        cls += ' is-warn';
        label = t('connectHint');
      } else if (state.context.profileId !== 'chameleon') {
        cls += ' is-warn';
        label = t('wrongDevice');
      } else {
        cls += ' is-ok';
        var transport = state.context.transport ? ' · ' + String(state.context.transport).toUpperCase() : '';
        label = t('statusConnected') + transport + ' · ' + successCount() + '/' + TASKS.length;
      }
    } else {
      cls += ' is-warn';
      label = t('connectHint');
    }
    bar.className = cls;
    text.textContent = label;
    var btn = el('refreshBtn');
    if (btn) btn.disabled = state.busy;
  }
  function rowHtml(label, value, mono) {
    var row = document.createElement('div');
    var dt = document.createElement('dt');
    dt.textContent = label;
    var dd = document.createElement('dd');
    if (mono) dd.className = 'mono';
    dd.textContent = value == null || value === '' ? '—' : String(value);
    row.appendChild(dt);
    row.appendChild(dd);
    return row;
  }
  function renderKv(id, rows) {
    var box = el(id);
    if (!box) return;
    clearNode(box);
    rows.forEach(function (row) {
      box.appendChild(rowHtml(t(row.label), resultText(row), row.mono));
    });
  }
  function renderRawSettings() {
    var wrap = el('rawSettingsBox');
    var val = el('rawSettingsValue');
    if (!wrap || !val) return;
    var r = state.results.deviceSettingsRaw;
    var show = !!(r && r.ok && r.value);
    wrap.hidden = !show;
    val.textContent = show ? r.value : '—';
  }
  function renderSlots() {
    var body = el('slotTableBody');
    if (!body) return;
    clearNode(body);
    var info = valueOf('slotInfo');
    var enabled = valueOf('enabledSlots');
    var nicks = valueOf('slotNicks');
    for (var i = 0; i < 8; i++) {
      var tr = document.createElement('tr');
      var sInfo = Array.isArray(info) ? info[i] : null;
      var sEnabled = Array.isArray(enabled) ? enabled[i] : null;
      var hfNick = Array.isArray(nicks) ? (nicks[i * 2] || '') : '';
      var lfNick = Array.isArray(nicks) ? (nicks[i * 2 + 1] || '') : '';
      var cells = [
        t('slotNumber', { n: i + 1 }),
        sInfo && sInfo.hfName ? sInfo.hfName : '—',
        sInfo && sInfo.lfName ? sInfo.lfName : '—',
        sEnabled ? (sEnabled.hf ? t('on') : t('off')) : '—',
        sEnabled ? (sEnabled.lf ? t('on') : t('off')) : '—',
        hfNick || '—',
        lfNick || '—'
      ];
      cells.forEach(function (cell) {
        var td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    }
  }
  function renderCapabilities() {
    var box = el('capabilityList');
    var sub = el('capabilitiesSub');
    if (!box) return;
    clearNode(box);
    var r = state.results.capabilities;
    if (r && r.ok && Array.isArray(r.value)) {
      if (sub) sub.textContent = t('capabilitiesSub', { n: r.value.length });
      if (!r.value.length) {
        var empty = document.createElement('span');
        empty.className = 'cdi-sub';
        empty.textContent = '—';
        box.appendChild(empty);
        return;
      }
      r.value.forEach(function (cap) {
        var tag = document.createElement('span');
        tag.className = 'cdi-tag';
        tag.textContent = cap.name + ' (' + cap.id + ')';
        box.appendChild(tag);
      });
      return;
    }
    if (sub) sub.textContent = '—';
    var err = document.createElement('span');
    err.className = 'cdi-tag is-err';
    err.textContent = r && r.error ? r.error : '—';
    box.appendChild(err);
  }
  function taskLabelKey(task) {
    if (task.key === 'capabilities') return 'capabilitiesTitle';
    if (task.key === 'deviceSettingsRaw') return 'settingsRaw';
    return task.key;
  }
  function renderErrors() {
    var section = el('errorSection');
    var list = el('errorList');
    if (!section || !list) return;
    clearNode(list);
    var errors = [];
    TASKS.forEach(function (task) {
      var r = state.results[task.key];
      if (r && !r.ok) errors.push(t(taskLabelKey(task)) + ' (' + task.id + '): ' + r.error);
    });
    section.hidden = !errors.length;
    errors.forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    });
  }
  function renderAll() {
    renderStatus();
    renderKv('basicKv', BASIC_ROWS);
    renderRawSettings();
    renderKv('batteryKv', BATTERY_ROWS);
    renderSlots();
    renderCapabilities();
    renderErrors();
  }
  function flash(text, kind) {
    state.flash = { text: text, kind: kind || 'ok' };
    if (flashTimer) clearTimeout(flashTimer);
    renderStatus();
    flashTimer = setTimeout(function () {
      flashTimer = null;
      state.flash = null;
      renderStatus();
    }, 2200);
  }

  async function refresh() {
    var token = ++refreshToken;
    state.busy = true;
    state.results = {};
    state.errorKey = '';
    state.errorDetail = '';
    state.generatedAt = '';
    state.progress = '';
    renderAll();
    try {
      if (!bridge || typeof bridge.state !== 'function') throw { code: 'NOT_EMBEDDED' };
      var ctx;
      try {
        ctx = await bridge.state();
      } catch (error) {
        state.errorKey = (error && (error.code === 'NOT_EMBEDDED' || error.code === 'NOT_INITIALIZED')) ? error.code : 'stateFailed';
        state.errorDetail = errText(error);
        return;
      }
      if (token !== refreshToken) return;
      state.context = ctx || null;
      if (!state.context || !state.context.connected || state.context.profileId !== 'chameleon') {
        renderAll();
        return;
      }
      var next = {};
      for (var i = 0; i < TASKS.length; i++) {
        if (token !== refreshToken) return;
        var task = TASKS[i];
        state.progress = (i + 1) + '/' + TASKS.length;
        renderStatus();
        try {
          var payload = task.payload ? new Uint8Array(task.payload) : new Uint8Array(0);
          var res = await bridge.call('chameleonultra:' + task.id, payload, { timeout: task.timeout || 3000 });
          var bytes = P.bytesOf(res && res.data);
          next[task.key] = { ok: true, value: task.parse(bytes), rawHex: P.hex(bytes) };
        } catch (error) {
          next[task.key] = { ok: false, error: errText(error), rawHex: '' };
        }
      }
      if (token !== refreshToken) return;
      state.results = next;
      state.generatedAt = new Date().toISOString();
    } finally {
      if (token === refreshToken) {
        state.busy = false;
        renderAll();
      }
    }
  }

  function copyFallback(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(area);
    return ok;
  }
  function copyJson() {
    var info = {};
    TASKS.forEach(function (task) {
      var r = state.results[task.key];
      if (!r) return;
      info[task.key] = {
        command: 'chameleonultra:' + task.id,
        ok: r.ok,
        value: r.value,
        error: r.error || undefined,
        rawHex: r.rawHex || undefined
      };
    });
    var payload = {
      generatedAt: state.generatedAt || new Date().toISOString(),
      state: state.context || null,
      info: info
    };
    var text = JSON.stringify(payload, null, 2);
    var done = function (ok) { flash(t(ok ? 'copied' : 'copyFailed'), ok ? 'ok' : 'error'); };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(copyFallback(text)); });
    } else {
      done(copyFallback(text));
    }
  }

  var NAV_ITEMS = [
    { key: 'navInfo', icon: 'eth-icon-box', blocks: ['basicPanel', 'prefsPanel'] },
    { key: 'navSlots', icon: 'eth-icon-list', blocks: ['slotsPanel'] },
    { key: 'navCaps', icon: 'eth-icon-document', blocks: ['capsPanel', 'errorSection'] }
  ];
  var navState = { nav: null, buttons: [], backBtn: null, backLabel: null, mq: null, active: 0, onChange: null };
  function navBlockEls() {
    var map = {};
    NAV_ITEMS.forEach(function (item) {
      item.blocks.forEach(function (id) {
        var node = el(id);
        if (node) map[id] = node;
      });
    });
    return map;
  }
  function activateBottomNav(index) {
    var item = NAV_ITEMS[index];
    if (!item) return;
    navState.active = index;
    var activeIds = {};
    item.blocks.forEach(function (id) { activeIds[id] = true; });
    var all = navBlockEls();
    Object.keys(all).forEach(function (id) {
      var node = all[id];
      var show = !!activeIds[id];
      node.classList.toggle('eth-bottom-block-active', show);
      if (id === 'errorSection' && node.hidden) node.style.display = '';
      else node.style.display = show ? '' : 'none';
    });
    navState.buttons.forEach(function (btn, i) {
      var on = i === index;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-current', on ? 'page' : 'false');
    });
  }
  function restoreBottomNavBlocks() {
    var all = navBlockEls();
    Object.keys(all).forEach(function (id) {
      var node = all[id];
      node.classList.remove('eth-bottom-block-active');
      node.style.display = '';
    });
    navState.buttons.forEach(function (btn) {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-current', 'false');
    });
  }
  function renderBottomNavTexts() {
    var nav = navState.nav;
    if (!nav) return;
    nav.setAttribute('aria-label', t('navLabel'));
    if (navState.backLabel) navState.backLabel.textContent = t('backHome');
    if (navState.backBtn) {
      navState.backBtn.title = t('backHome');
      navState.backBtn.setAttribute('aria-label', t('backHome'));
    }
    navState.buttons.forEach(function (btn, i) {
      var label = btn.querySelector('.eth-bottom-nav-label');
      if (label) label.textContent = t(NAV_ITEMS[i].key);
    });
  }
  function initBottomNav() {
    var nav = el('bottomNav');
    if (!nav) return;
    navState.nav = nav;
    clearNode(nav);
    navState.buttons = [];
    var embedded = !!(window.parent && window.parent !== window);
    var backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'eth-bottom-nav-item eth-bottom-nav-back';
    var backIcon = document.createElement('i');
    backIcon.className = 'eth-icon-shome eth-bottom-nav-icon';
    backIcon.setAttribute('aria-hidden', 'true');
    var backLabel = document.createElement('span');
    backLabel.className = 'eth-bottom-nav-label';
    backBtn.appendChild(backIcon);
    backBtn.appendChild(backLabel);
    backBtn.addEventListener('click', function () {
      if (!embedded) return;
      try { window.parent.postMessage({ type: 'eth-open-page', page: 'home' }, 'https://lab.geekrepo.com'); }
      catch (_) {}
    });
    navState.backBtn = backBtn;
    navState.backLabel = backLabel;
    nav.appendChild(backBtn);
    if (!embedded) backBtn.style.display = 'none';

    NAV_ITEMS.forEach(function (item, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eth-bottom-nav-item';
      var icon = document.createElement('i');
      icon.className = item.icon + ' eth-bottom-nav-icon';
      icon.setAttribute('aria-hidden', 'true');
      var label = document.createElement('span');
      label.className = 'eth-bottom-nav-label';
      btn.appendChild(icon);
      btn.appendChild(label);
      btn.addEventListener('click', function () { activateBottomNav(i); });
      nav.appendChild(btn);
      navState.buttons.push(btn);
    });

    if (window.matchMedia) {
      navState.mq = window.matchMedia('(max-width: 760px)');
      navState.onChange = function () {
        if (navState.mq && navState.mq.matches) activateBottomNav(navState.active);
        else restoreBottomNavBlocks();
      };
      if (navState.mq.addEventListener) navState.mq.addEventListener('change', navState.onChange);
      else if (navState.mq.addListener) navState.mq.addListener(navState.onChange);
      if (navState.mq.matches) activateBottomNav(navState.active);
    }
    renderBottomNavTexts();
  }

  function bind() {
    var refreshBtn = el('refreshBtn');
    var copyBtn = el('copyBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { void refresh(); });
    if (copyBtn) copyBtn.addEventListener('click', copyJson);
    window.addEventListener('message', function (event) {
      var data = event.data || {};
      if (data.type === 'eth-theme') { applyTheme(data.theme); return; }
      if (data.type === 'eth-lang') {
        var next = normalizeLang(data.lang);
        if (next !== currentLang) { currentLang = next; applyI18n(); }
      }
    });
    initBottomNav();
    applyTheme('light');
    applyI18n();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bind(); void refresh(); });
  } else {
    bind();
    void refresh();
  }
})();
