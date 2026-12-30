/* SPDX-License-Identifier: AGPL-3.0-only */
(function () {
  'use strict';

  var P = window.PcrGpInfoParsers;
  var bridge = window.EthsThirdParty;
  var standalone = !!(window.parent === window);
  var SCOPE = 'pcrgp_device_info';
  var PARENT_ORIGIN = 'https://lab.geekrepo.com';
  try {
    var ancestors = window.location && window.location.ancestorOrigins;
    if (ancestors && ancestors.length && ancestors[0] && ancestors[0] !== 'null') {
      PARENT_ORIGIN = String(ancestors[0]).replace(/\/+$/, '');
    }
  } catch (_) {}
  if (bridge) bridge.init({ parentOrigin: PARENT_ORIGIN, timeoutMs: 60000 });

  var TASKS = [
    { key: 'banner', cmd: 'PCRPANDA?', timeout: 3500, parse: P.parseBanner },
    { key: 'group', cmd: 'groups?', timeout: 1000, parse: P.parseGroupNumber },
    { key: 'activeSlot', cmd: 'SETTING?', timeout: 1000, parse: P.parseSlotNumber },
    { key: 'cardConfig', cmd: 'CONFIG?', timeout: 1000, parse: P.parseText },
    { key: 'memsize', cmd: 'MEMSIZE?', timeout: 1000, parse: P.parseSize },
    { key: 'uidsize', cmd: 'UIDSIZE?', timeout: 1500, parse: P.parseSize },
    { key: 'uid', cmd: 'UID?', timeout: 2500, parse: P.parseUid },
    { key: 'uidMode', cmd: 'UIDMODE?', timeout: 1000, parse: P.parseText },
    { key: 'sakMode', cmd: 'SAKMODE?', timeout: 1000, parse: P.parseText },
    { key: 'gdmMode', cmd: 'GDMMODE?', timeout: 1000, parse: P.parseText },
    { key: 'autoChange', cmd: 'AUTOCHANGEMODE?', timeout: 1000, parse: P.parseText },
    { key: 'firewall', cmd: 'FIREWALLMODE?', timeout: 1000, parse: P.parseText },
    { key: 'threshold', cmd: 'THRESHOLD?', timeout: 1000, parse: P.parseText },
    { key: 'historyMode', cmd: 'historymode?', timeout: 1000, parse: P.parseText },
    { key: 'lButton', cmd: 'LBUTTON?', timeout: 1000, parse: P.parseText },
    { key: 'lButtonLong', cmd: 'LBUTTON_LONG?', timeout: 1000, parse: P.parseText },
    { key: 'rButtonLong', cmd: 'RBUTTON_LONG?', timeout: 1000, parse: P.parseText },
    { key: 'nickname', cmd: 'NICKNAME?', timeout: 1000, parse: P.parseText }
  ];

  var BASIC_ROWS = [
    { key: 'banner', label: 'firmwareVersion', pick: function (v) { return v && v.firmware; }, mono: true },
    { key: 'banner', label: 'model', pick: function (v) { return v && v.model; } },
    { key: 'activeSlot', label: 'activeSlot', format: formatSlot },
    { key: 'group', label: 'group', format: formatGroup },
    { key: 'cardConfig', label: 'cardConfig', format: formatConfig },
    { key: 'memsize', label: 'memsize' },
    { key: 'uidsize', label: 'uidsize' },
    { key: 'uid', label: 'uid', mono: true, format: formatUid }
  ];

  var PREFS_ROWS = [
    { key: 'uidMode', label: 'uidMode', format: formatUidMode },
    { key: 'sakMode', label: 'sakMode', format: formatBinaryMode },
    { key: 'gdmMode', label: 'gdmMode', format: formatBinaryMode },
    { key: 'autoChange', label: 'autoChange', format: formatBinaryMode },
    { key: 'firewall', label: 'firewall', format: formatBinaryMode },
    { key: 'threshold', label: 'threshold' },
    { key: 'historyMode', label: 'historyMode' },
    { key: 'lButton', label: 'lButton', format: formatAction },
    { key: 'lButtonLong', label: 'lButtonLong', format: formatAction },
    { key: 'rButtonLong', label: 'rButtonLong', format: formatAction },
    { key: 'nickname', label: 'nickname' }
  ];

  var state = {
    busy: false,
    frameworkReady: false,
    platform: standalone ? '' : '__pending__',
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
      if (standalone && window.ethGetLang) return normalizeLang(window.ethGetLang());
    } catch (_) {}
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
    var out = null;
    try {
      if (typeof window.ethI18nText === 'function') {
        var frameworkText = window.ethI18nText(SCOPE, key);
        if (frameworkText != null && frameworkText !== key) out = frameworkText;
      }
    } catch (_) {}
    if (out == null) {
      var table = (window.__PGI_I18N && (window.__PGI_I18N[currentLang] || window.__PGI_I18N.zh_CN)) || {};
      out = table[key] != null ? table[key] : key;
    }
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        out = String(out).replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
      });
    }
    return String(out);
  }
  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
  function renderHelpText() {
    var node = el('appTipText');
    if (!node) return;
    node.innerHTML = escapeHtml(t('appTip'))
      .replace(/\n/g, '<br>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function siteFlag(value, fallback) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      var normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true;
      if (normalized === 'false' || normalized === '0') return false;
    }
    return fallback;
  }
  function renderFooter() {
    var footer = el('siteFooter');
    if (!footer) return;
    if (state.platform === '__pending__') {
      footer.style.display = 'none';
      return;
    }
    var site = window.ETH_SITE || {};
    var mobileShell = state.platform === 'android' || state.platform === 'ios';
    var copyright = site.copyright != null ? String(site.copyright).trim() : 'Copyright © 2025-2027 GeekRepo.com All rights reserved.';
    var copyrightOn = siteFlag(site.copyrightEnabled, true) && !!copyright
      && (!mobileShell || siteFlag(site.copyrightMobileEnabled, true));
    clearNode(footer);
    if (!copyrightOn) {
      footer.style.display = 'none';
      return;
    }
    var span = document.createElement('span');
    span.textContent = copyright;
    footer.appendChild(span);
    footer.style.display = '';
  }
  function updateContentScrollFade() {
    var wrap = el('contentWrap');
    var content = el('content');
    if (!wrap || !content) return;
    var max = content.scrollHeight - content.clientHeight;
    wrap.classList.toggle('can-fade-up', content.scrollTop > 1);
    wrap.classList.toggle('can-fade-down', max > 1 && content.scrollTop < max - 1);
  }
  function initContentScrollFade() {
    var wrap = el('contentWrap');
    var content = el('content');
    if (!wrap || !content) return;
    content.addEventListener('scroll', updateContentScrollFade, { passive: true });
    window.addEventListener('resize', updateContentScrollFade);
    if (window.ResizeObserver) {
      try {
        contentScrollObserver = new ResizeObserver(updateContentScrollFade);
        contentScrollObserver.observe(content);
        contentScrollObserver.observe(wrap);
      } catch (_) {}
    }
    updateContentScrollFade();
    setTimeout(updateContentScrollFade, 0);
  }
  function manifestLangText(value) {
    if (!value) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value !== 'object') return '';
    if (value[currentLang]) return String(value[currentLang]).trim();
    if (currentLang === 'zh_TW' && value.zh_CN) return String(value.zh_CN).trim();
    return String(value.zh_CN || value.en_US || '').trim();
  }
  function loadAppInfoManifest() {
    if (appInfoManifest) return Promise.resolve(appInfoManifest);
    if (!appInfoManifestPromise) {
      appInfoManifestPromise = fetch('manifest.json', { cache: 'no-store' }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then(function (data) {
        appInfoManifest = data && typeof data === 'object' ? data : {};
        return appInfoManifest;
      }).catch(function () {
        appInfoManifest = {};
        return appInfoManifest;
      });
    }
    return appInfoManifestPromise;
  }
  function ensureAppInfoOverlay() {
    if (appInfoOverlay) return appInfoOverlay;
    var overlay = document.createElement('div');
    overlay.className = 'eth-app-info-overlay';
    overlay.id = 'appInfoOverlay';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="eth-app-info-dialog" role="dialog" aria-modal="true" aria-labelledby="appInfoTitle">'
      + '<div class="eth-app-info-titlebar"><h3 id="appInfoTitle"></h3>'
      + '<button type="button" class="eth-app-info-close" aria-label=""></button></div>'
      + '<div class="eth-app-info-body"><div id="appInfoContent"></div></div></div>';
    overlay.addEventListener('click', function (event) { if (event.target === overlay) closeAppInfo(); });
    overlay.querySelector('.eth-app-info-close').addEventListener('click', closeAppInfo);
    document.body.appendChild(overlay);
    appInfoOverlay = overlay;
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && appInfoOverlay && !appInfoOverlay.hidden) closeAppInfo();
    });
    return overlay;
  }
  function appInfoRow(dl, label, value, isLink) {
    var row = document.createElement('div');
    var dt = document.createElement('dt');
    dt.textContent = label;
    var dd = document.createElement('dd');
    var text = value == null || value === '' ? '-' : String(value);
    if (isLink && text !== '-') {
      var link = document.createElement('a');
      link.href = text;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = text;
      link.style.color = 'var(--eth-primary, #409EFF)';
      link.style.textDecoration = 'underline';
      link.style.wordBreak = 'break-all';
      dd.appendChild(link);
    } else {
      dd.textContent = text;
    }
    row.appendChild(dt);
    row.appendChild(dd);
    dl.appendChild(row);
  }
  function renderAppInfo() {
    var overlay = ensureAppInfoOverlay();
    overlay.querySelector('#appInfoTitle').textContent = t('appInfoTitle');
    var closeBtn = overlay.querySelector('.eth-app-info-close');
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', t('appInfoClose'));
    var content = overlay.querySelector('#appInfoContent');
    clearNode(content);
    if (!appInfoManifest) {
      var loading = document.createElement('p');
      loading.className = 'eth-app-info-desc-text';
      loading.textContent = t('appInfoLoading');
      content.appendChild(loading);
      return;
    }
    var market = appInfoManifest.market && typeof appInfoManifest.market === 'object' ? appInfoManifest.market : {};
    var panel = document.createElement('div');
    panel.className = 'eth-app-info-panel';
    var panelTitle = document.createElement('h4');
    panelTitle.textContent = t('appInfoPanel');
    panel.appendChild(panelTitle);
    var dl = document.createElement('dl');
    var license = market.license && typeof market.license === 'object'
      ? (market.license.name || market.license.spdx || '')
      : (market.license || '');
    appInfoRow(dl, t('appInfoVersion'), market.version || '-');
    appInfoRow(dl, t('appInfoAuthor'), market.author || '-');
    appInfoRow(dl, t('appInfoPluginId'), appInfoManifest.plugin_id || '-');
    appInfoRow(dl, t('appInfoLicense'), license || '-');
    if (market.project_url) appInfoRow(dl, t('appInfoProjectUrl'), market.project_url, true);
    if (market.backup_project_url) appInfoRow(dl, t('appInfoBackupUrl'), market.backup_project_url, true);
    panel.appendChild(dl);
    content.appendChild(panel);
    var descCol = document.createElement('div');
    descCol.className = 'eth-app-info-desc-col';
    var descTitle = document.createElement('h4');
    descTitle.textContent = t('appInfoIntro');
    descCol.appendChild(descTitle);
    var desc = document.createElement('p');
    desc.className = 'eth-app-info-desc-text';
    desc.textContent = manifestLangText(market.description)
      || manifestLangText(market.summary)
      || t('appInfoFallbackDesc');
    descCol.appendChild(desc);
    content.appendChild(descCol);
  }
  function openAppInfo() {
    var overlay = ensureAppInfoOverlay();
    renderAppInfo();
    overlay.hidden = false;
    loadAppInfoManifest().then(function () {
      if (appInfoOverlay && !appInfoOverlay.hidden) renderAppInfo();
    });
    var focusBtn = overlay.querySelector('.eth-app-info-close');
    if (focusBtn && focusBtn.focus) { try { focusBtn.focus(); } catch (_) {} }
  }
  function closeAppInfo() {
    if (appInfoOverlay) appInfoOverlay.hidden = true;
  }
  function initAppInfo() {
    var btn = el('appInfoBtn');
    if (!btn) return;
    btn.addEventListener('click', openAppInfo);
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
      if (standalone) openBtn.style.display = 'none';
    }
    var helpBtn = el('helpBtn');
    if (helpBtn) {
      var helpLabel = t('helpBtn');
      helpBtn.setAttribute('title', helpLabel);
      helpBtn.setAttribute('aria-label', helpLabel);
    }
    var appInfoBtn = el('appInfoBtn');
    if (appInfoBtn) {
      var infoLabel = t('appInfoBtn');
      appInfoBtn.setAttribute('title', infoLabel);
      appInfoBtn.setAttribute('aria-label', infoLabel);
    }
    var headerBack = el('headerBackBtn');
    if (headerBack) {
      var backLabel = t('backHome');
      headerBack.setAttribute('title', backLabel);
      headerBack.setAttribute('aria-label', backLabel);
    }
    var tip = el('appTip');
    if (tip) tip.setAttribute('aria-label', t('helpTitle'));
    var closeBtn = el('appTipClose');
    if (closeBtn) closeBtn.setAttribute('aria-label', t('closeHelp'));
    renderHelpText();
    renderFooter();
    renderBottomNavTexts();
    renderAll();
    if (appInfoOverlay && !appInfoOverlay.hidden) renderAppInfo();
  }
  function applyTheme(theme) {
    document.body.setAttribute('data-theme', String(theme || 'light').toLowerCase() === 'dark' ? 'dark' : 'light');
  }
  function el(id) { return document.getElementById(id); }
  function goHome() {
    if (standalone) return;
    try { window.parent.postMessage({ type: 'eth-open-page', page: 'home' }, PARENT_ORIGIN); }
    catch (_) {}
  }
  function errText(error) {
    if (!error) return 'ERROR';
    if (error.code === 'DEVICE_STATUS' && error.status != null) return 'DEVICE_STATUS ' + error.status + (error.message && error.message !== 'DEVICE_STATUS' ? ': ' + error.message : '');
    return error.message || error.code || String(error);
  }
  function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function isReaderConfig(v) {
    return /ONLINE_READER/i.test(String(v || '').trim());
  }
  function formatSlot(v) {
    if (v === 9) return t('readerSlot');
    return t('slotNumber', { n: v });
  }
  function formatGroup(v) {
    return t('groupNumber', { n: v });
  }
  function formatConfig(v) {
    var s = String(v == null ? '' : v).trim();
    if (isReaderConfig(s)) return t('configReader') + ' (' + s + ')';
    return s;
  }
  function formatUidMode(v) {
    var s = String(v == null ? '' : v).trim().toUpperCase();
    if (s === '0' || s === 'FALSE') return t('uidMode4');
    if (s === '1' || s === 'TRUE') return t('uidMode7');
    return s;
  }
  function formatBinaryMode(v) {
    var s = String(v == null ? '' : v).trim().toUpperCase();
    if (s === '1' || s === 'TRUE') return t('on') + ' (1)';
    if (s === '0' || s === 'FALSE') return t('off') + ' (0)';
    return s;
  }
  function formatAction(v) {
    var raw = String(v == null ? '' : v).trim();
    if (!raw) return '—';
    var key = 'action_' + raw.toUpperCase();
    var out = t(key);
    return out === key ? raw : out;
  }
  function uidLimit() {
    var cfg = String(valueOf('cardConfig') || '').trim();
    var mode = String(valueOf('uidMode') || '').trim().toUpperCase();
    if (cfg === 'ID_EM4100') return 10;
    if (/^NTAG/.test(cfg)) return 14;
    if (/_7B$/.test(cfg)) return 14;
    if (/^MF_DETECTION_/.test(cfg)) return (mode === '1' || mode === 'TRUE') ? 14 : 8;
    return 8;
  }
  function formatUid(raw) {
    var compact = String(raw == null ? '' : raw).replace(/\s+/g, '').toUpperCase();
    if (!compact) return '';
    var limit = uidLimit();
    return limit > 0 && compact.length > limit ? compact.slice(0, limit) : compact;
  }
  function valueOf(key) {
    var r = state.results[key];
    return r && r.ok ? r.value : null;
  }
  function resultText(row) {
    var r = state.results[row.key];
    if (!r || !r.ok) return '—';
    try {
      var value = row.pick ? row.pick(r.value) : r.value;
      if (value == null || value === '') return '—';
      return row.format ? row.format(value) : value;
    } catch (_) { return '—'; }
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
      cls += state.flash.kind === 'error' ? ' is-error' : (state.flash.kind === 'warn' ? ' is-warn' : ' is-ok');
      label = state.flash.text;
    } else if (state.busy) {
      cls += ' is-progress is-indeterminate';
      label = t('readingHint') + (state.progress ? ' ' + state.progress : '');
    } else if (state.errorKey) {
      if (state.errorKey === 'notEmbedded' || state.errorKey === 'notInitialized'
          || state.errorKey === 'frameworkRequired' || state.errorKey === 'permissionRequired') {
        cls += ' is-warn';
        label = t(state.errorKey);
      } else {
        cls += ' is-error';
        label = t('stateFailed') + (state.errorDetail ? ': ' + state.errorDetail : '');
      }
    } else if (state.context) {
      if (!state.context.connected) {
        cls += ' is-warn';
        label = t(standalone ? 'standaloneConnectHint' : 'connectHint');
      } else if (state.context.profileId !== 'pcrgp') {
        cls += ' is-warn';
        label = t('wrongDevice');
      } else {
        cls += ' is-ok';
        var transport = state.context.transport ? ' · ' + String(state.context.transport).toUpperCase() : '';
        label = t('statusConnected') + transport + ' · ' + successCount() + '/' + TASKS.length;
      }
    } else {
      cls += ' is-warn';
      label = t(standalone ? 'standaloneConnectHint' : 'connectHint');
    }
    bar.className = cls;
    text.textContent = label;
    var btn = el('refreshBtn');
    if (btn) btn.disabled = state.busy || state.errorKey === 'frameworkRequired' || state.errorKey === 'permissionRequired';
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
  function renderBannerRaw() {
    var wrap = el('rawBannerBox');
    var val = el('rawBannerValue');
    if (!wrap || !val) return;
    var r = state.results.banner;
    var raw = r && r.ok && r.value ? r.value.raw : '';
    var show = !!raw;
    wrap.hidden = !show;
    val.textContent = show ? raw : '—';
  }
  function renderSlots() {
    var body = el('slotTableBody');
    if (!body) return;
    clearNode(body);
    var config = valueOf('cardConfig');
    var active = valueOf('activeSlot');
    if (isReaderConfig(config)) active = 9;
    if (typeof active !== 'number' || active < 1 || active > 9) active = 0;
    var group = valueOf('group');
    var memsize = valueOf('memsize');
    var uidsize = valueOf('uidsize');
    var uid = formatUid(valueOf('uid'));
    for (var i = 1; i <= 9; i++) {
      var tr = document.createElement('tr');
      var current = i === active;
      if (current) tr.className = 'is-current';
      var label = i === 9 ? t('readerSlot') : t('slotNumber', { n: i });
      var cells = [
        label,
        current ? t('slotCurrent') : '—',
        current && group != null ? formatGroup(group) : '—',
        current && config ? formatConfig(config) : '—',
        current && memsize != null ? String(memsize) : '—',
        current && uidsize != null ? String(uidsize) : '—',
        current && uid && active !== 9 ? uid : '—'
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
    var count = 0;
    TASKS.forEach(function (task) {
      var r = state.results[task.key];
      if (!r || !r.ok) return;
      count++;
      var tag = document.createElement('span');
      tag.className = 'pgi-tag';
      tag.textContent = t(taskLabelKey(task)) + ' (' + task.cmd + ')';
      box.appendChild(tag);
    });
    if (sub) sub.textContent = count ? t('capabilitiesSub', { n: count }) : '—';
    if (!count) {
      var empty = document.createElement('span');
      empty.className = 'pgi-sub';
      empty.textContent = '—';
      box.appendChild(empty);
    }
  }
  function taskLabelKey(task) {
    if (task.key === 'banner') return 'firmwareVersion';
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
      if (r && !r.ok) errors.push(t(taskLabelKey(task)) + ' (' + task.cmd + '): ' + r.error);
    });
    section.hidden = !errors.length;
    if (navState.mq && navState.mq.matches && navState.nav) activateBottomNav(navState.active);
    errors.forEach(function (line) {
      var li = document.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    });
  }
  function renderAll() {
    renderStatus();
    renderKv('basicKv', BASIC_ROWS);
    renderBannerRaw();
    renderKv('prefsKv', PREFS_ROWS);
    renderSlots();
    renderCapabilities();
    renderErrors();
    updateContentScrollFade();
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

  function profilePermitted() {
    if (!standalone) return true;
    var access = window.FIXEVE_ACCESS;
    var list = access && Array.isArray(access.active_profiles) ? access.active_profiles : [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i] || '').toLowerCase() === 'pcrgp') return true;
    }
    return false;
  }
  function standaloneContext() {
    var broker = window.ethDevice;
    var client = broker && typeof broker.current === 'function' ? broker.current() : null;
    var ctx = broker && typeof broker.context === 'function' ? broker.context() : null;
    var connected = !!(client && !client.closed) || !!(ctx && ctx.state === 'connected');
    return {
      connected: connected,
      profileId: (client && client.profileId) || (ctx && ctx.profileId) || 'pcrgp',
      transport: (client && client.transport) || (ctx && ctx.transport) || ''
    };
  }
  function payloadValue(lines) {
    var list = Array.isArray(lines) ? lines : [];
    var index = -1;
    for (var i = 0; i < list.length; i++) {
      if (/^\d{3}:/.test(list[i])) { index = i; break; }
    }
    return (index >= 0 ? list.slice(index + 1) : list).join('\n').trim();
  }
  function normalizeResponse(res) {
    res = res && typeof res === 'object' ? res : {};
    var lines = Array.isArray(res.lines) ? res.lines.slice() : [];
    if (!lines.length && typeof res.text === 'string' && res.text) lines = res.text.split(/\r?\n/);
    if (!lines.length && typeof res.payload === 'string' && res.payload) lines = res.payload.split(/\r?\n/);
    var code = res.code != null ? Number(res.code) : (res.status != null ? Number(res.status) : null);
    var statusText = String(res.statusText || '');
    if (code != null && code >= 200) {
      var error = new Error(statusText || ('status ' + code));
      error.code = 'DEVICE_STATUS';
      error.status = code;
      throw error;
    }
    var payload = res.payload != null ? String(res.payload).trim() : payloadValue(lines);
    return { code: code, statusText: statusText, lines: lines, payload: payload, rawText: lines.join('\n') };
  }
  async function standaloneTaskCall(task, token) {
    if (token !== refreshToken) throw { code: 'CANCELLED' };
    var broker = window.ethDevice;
    var client = broker && typeof broker.current === 'function' ? broker.current() : null;
    if (!client || client.closed) throw { code: 'DEVICE_NOT_CONNECTED', message: 'device not connected' };
    if (String(client.profileId || '').toLowerCase() !== 'pcrgp') throw { code: 'DEVICE_PROFILE_MISMATCH', message: 'device profile mismatch' };
    var res = await client.command(task.cmd, { timeout: task.timeout || 1000 });
    return normalizeResponse(res);
  }
  function bridgeTaskCall(task, token) {
    if (token !== refreshToken) return Promise.reject({ code: 'CANCELLED' });
    return bridge.call('pcrgp:' + task.cmd, [], { timeout: task.timeout || 1000 }).then(function (res) {
      var raw = res && res.raw && typeof res.raw === 'object' ? res.raw : {};
      var lines = Array.isArray(raw.lines) ? raw.lines.slice() : [];
      var dataText = res && typeof res.data === 'string' ? res.data : '';
      return normalizeResponse({
        lines: lines,
        text: dataText,
        code: res && res.status != null ? res.status : raw.code,
        statusText: raw.statusText || ''
      });
    });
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
      var ctx;
      if (standalone) {
        if (!state.frameworkReady) {
          state.errorKey = 'frameworkRequired';
          state.context = null;
          renderAll();
          return;
        }
        if (!profilePermitted()) {
          state.errorKey = 'permissionRequired';
          state.context = { connected: false, profileId: 'pcrgp', transport: '' };
          renderAll();
          return;
        }
        ctx = standaloneContext();
      } else {
        if (!bridge || typeof bridge.state !== 'function') throw { code: 'NOT_EMBEDDED' };
        try {
          ctx = await bridge.state({ timeout: 8000 });
          state.platform = ctx && ctx.platform ? String(ctx.platform).toLowerCase() : '';
          renderFooter();
        } catch (error) {
          state.platform = '';
          renderFooter();
          state.errorKey = (error && (error.code === 'NOT_EMBEDDED' || error.code === 'NOT_INITIALIZED')) ? error.code : 'stateFailed';
          state.errorDetail = errText(error);
          return;
        }
      }
      if (token !== refreshToken) return;
      state.context = ctx || null;
      if (!state.context || !state.context.connected || state.context.profileId !== 'pcrgp') {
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
          var res = standalone
            ? await standaloneTaskCall(task, token)
            : await bridgeTaskCall(task, token);
          next[task.key] = { ok: true, value: task.parse(res), rawText: res.rawText || res.payload || '', code: res.code == null ? null : res.code };
        } catch (error) {
          next[task.key] = { ok: false, error: errText(error), rawText: '' };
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

  function applyPushedState(ctx) {
    if (!ctx || typeof ctx !== 'object') return;
    var prevConnected = !!(state.context && state.context.connected && state.context.profileId === 'pcrgp');
    state.platform = ctx.platform ? String(ctx.platform).toLowerCase() : state.platform;
    state.errorKey = '';
    state.errorDetail = '';
    state.context = {
      allowed: ctx.allowed !== false,
      connected: !!ctx.connected,
      transport: ctx.transport || '',
      profileId: ctx.profileId || '',
      reason: ctx.reason || '',
      platform: ctx.platform || ''
    };
    renderFooter();
    var connected = !!(state.context.connected && state.context.profileId === 'pcrgp');
    if (!connected) {
      refreshToken++;
      state.busy = false;
      state.results = {};
      state.generatedAt = '';
      state.progress = '';
      renderAll();
      return;
    }
    if (!prevConnected) {
      renderAll();
      void refresh();
      return;
    }
    if (!state.busy) renderAll();
    else renderStatus();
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
        command: 'pcrgp:' + task.cmd,
        ok: r.ok,
        value: r.value,
        error: r.error || undefined,
        rawText: r.rawText || undefined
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
    { key: 'navInfo', icon: 'eth-icon-setup', blocks: ['basicPanel', 'prefsPanel', 'errorSection'] },
    { key: 'navSlots', icon: 'eth-icon-ble', blocks: ['slotsPanel'] },
    { key: 'navCaps', icon: 'eth-icon-cdc', blocks: ['capsPanel'] }
  ];
  var navState = { nav: null, buttons: [], backBtn: null, backLabel: null, mq: null, active: 0, onChange: null };
  var appInfoOverlay = null;
  var appInfoManifest = null;
  var appInfoManifestPromise = null;
  var contentScrollObserver = null;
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
    setTimeout(updateContentScrollFade, 0);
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
    setTimeout(updateContentScrollFade, 0);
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
  function attachNavSvg(btn, fallbackIcon, url) {
    fallbackIcon.style.display = 'none';
    var img = document.createElement('img');
    img.className = 'eth-bottom-nav-icon eth-nav-svg';
    img.alt = '';
    img.style.display = 'none';
    img.onload = function () {
      if (img.parentNode !== btn) return;
      var span = document.createElement('span');
      span.className = 'eth-bottom-nav-icon eth-nav-svg eth-mask-icon';
      span.setAttribute('aria-hidden', 'true');
      var src = img.currentSrc || img.src;
      span.style.webkitMaskImage = "url('" + src + "')";
      span.style.maskImage = "url('" + src + "')";
      btn.replaceChild(span, img);
    };
    img.onerror = function () {
      if (img.parentNode !== btn) return;
      img.remove();
      fallbackIcon.style.display = '';
    };
    img.src = url;
    btn.appendChild(img);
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
    attachNavSvg(backBtn, backIcon, 'assets/nav_home.svg');
    backBtn.addEventListener('click', goHome);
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
      attachNavSvg(btn, icon, 'assets/nav_icon0' + (i + 1) + '.svg');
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

  function initHeaderBack() {
    var row = el('pageTitleRow');
    var backBtn = el('headerBackBtn');
    if (!row || !backBtn) return;
    if (standalone) {
      backBtn.style.display = 'none';
      return;
    }
    row.classList.add('is-back-home');
    row.addEventListener('click', function (event) {
      var target = event.target;
      if (target && target.closest && target.closest('.eth-page-header-back, .pgi-header-icon, .eth-page-header-title')) {
        goHome();
      }
    });
  }
  function helpDismissKey() {
    return 'eth_app_tip_dismissed:' + location.pathname;
  }
  function isHelpDismissed() {
    try { return localStorage.getItem(helpDismissKey()) === '1'; } catch (_) { return false; }
  }
  function setHelpDismissed(dismissed) {
    try {
      if (dismissed) localStorage.setItem(helpDismissKey(), '1');
      else localStorage.removeItem(helpDismissKey());
    } catch (_) {}
  }
  function initHelp() {
    var tip = el('appTip');
    var helpBtn = el('helpBtn');
    var closeBtn = el('appTipClose');
    if (tip && isHelpDismissed()) tip.hidden = true;
    function hideHelp() {
      if (tip) tip.hidden = true;
      setHelpDismissed(true);
      setTimeout(updateContentScrollFade, 0);
    }
    function toggleHelp() {
      if (!tip) return;
      var show = !!tip.hidden;
      tip.hidden = !show;
      setHelpDismissed(!show);
      setTimeout(updateContentScrollFade, 0);
    }
    if (closeBtn) closeBtn.addEventListener('click', hideHelp);
    if (helpBtn) helpBtn.addEventListener('click', toggleHelp);
  }
  function initOpenBrowserLink() {
    var openBtn = el('openBrowserBtn');
    if (!openBtn) return;
    if (standalone) {
      openBtn.style.display = 'none';
      return;
    }
    if (!bridge || typeof bridge.standaloneLaunch !== 'function') return;
    openBtn.removeAttribute('href');
    var pluginId = (document.body && document.body.getAttribute('data-plugin-id')) || '';
    var launchExpiresAt = 0;
    var launchReady = false;
    var refreshing = null;
    function isFresh() {
      return launchReady && launchExpiresAt > Math.floor(Date.now() / 1000) + 15;
    }
    function apply(data) {
      var url = data && data.launch_url ? String(data.launch_url) : '';
      if (url && url.indexOf('#eth_standalone=') >= 0) {
        openBtn.href = url;
        launchExpiresAt = Number(data.expires_at) || 0;
        launchReady = true;
        return url;
      }
      launchReady = false;
      openBtn.removeAttribute('href');
      return '';
    }
    function refresh() {
      if (refreshing) return refreshing;
      refreshing = bridge.standaloneLaunch(pluginId).then(function (data) {
        refreshing = null;
        return apply(data);
      }, function () {
        refreshing = null;
        launchReady = false;
        openBtn.removeAttribute('href');
        return '';
      });
      return refreshing;
    }
    refresh();
    setInterval(refresh, 120000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) refresh();
    });
    window.addEventListener('focus', refresh);
    openBtn.addEventListener('click', function (event) {
      if (isFresh()) return;
      event.preventDefault();
      refresh().then(function (url) {
        if (!url || !isFresh()) return;
        openBtn.href = url;
        try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (_) {}
      });
    });
  }
  function bindStandaloneDeviceEvents() {
    var broker = window.ethDevice;
    if (!broker || typeof broker.on !== 'function' || broker.__pgiEventsBound) return;
    broker.__pgiEventsBound = true;
    broker.on('connected', function () {
      renderAll();
      void refresh();
    });
    broker.on('context', function () {
      if (!state.busy) renderAll();
    });
    broker.on('disconnected', function () {
      refreshToken++;
      state.busy = false;
      state.results = {};
      state.generatedAt = '';
      state.errorKey = '';
      state.context = { connected: false, profileId: 'pcrgp', transport: '' };
      renderAll();
    });
  }
  function initStandaloneFramework() {
    var loader = window.EthsThirdPartyStandalone;
    if (!loader || !loader.ready) {
      state.frameworkReady = false;
      state.errorKey = 'frameworkRequired';
      state.context = null;
      applyI18n();
      return Promise.resolve();
    }
    return loader.ready.then(function () {
      state.frameworkReady = true;
      state.errorKey = '';
      if (typeof window.ethGetLang === 'function') currentLang = normalizeLang(window.ethGetLang());
      bindStandaloneDeviceEvents();
      applyI18n();
      return refresh();
    }, function (error) {
      state.frameworkReady = false;
      state.errorKey = 'frameworkRequired';
      state.errorDetail = errText(error);
      state.context = null;
      applyI18n();
    });
  }

  function bind() {
    window.__PGI_AFTER_LANG = function () {
      if (typeof window.ethGetLang === 'function') currentLang = normalizeLang(window.ethGetLang());
      applyI18n();
    };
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
        return;
      }
      if (data.type === 'eths-third-party-state' && !standalone) {
        if (event.source !== window.parent) return;
        if (PARENT_ORIGIN && event.origin !== PARENT_ORIGIN) return;
        applyPushedState(data.state);
      }
    });
    initBottomNav();
    initContentScrollFade();
    initHeaderBack();
    initHelp();
    initAppInfo();
    initOpenBrowserLink();
    applyTheme('light');
    applyI18n();
  }

  async function boot() {
    bind();
    if (standalone) await initStandaloneFramework();
    else await refresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { void boot(); });
  } else {
    void boot();
  }
})();
