/* SPDX-License-Identifier: AGPL-3.0-only */
(function () {
  'use strict';

  var model = window.AirFilterModel || null;
  var SCOPE = 'chameleon_air_filter';
  var PAGE_SIZE = 4;
  var KEY_PAGES = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 41: 1, 42: 1, 43: 1, 44: 1 };
  var standalone = !!(window.parent === window);
  var bridge = window.EthsThirdParty;
  var PARENT_ORIGIN = 'https://lab.geekrepo.com';
  try {
    var ancestors = window.location && window.location.ancestorOrigins;
    if (ancestors && ancestors.length && ancestors[0] && ancestors[0] !== 'null') {
      PARENT_ORIGIN = String(ancestors[0]).replace(/\/+$/, '');
    }
  } catch (_) {}
  if (bridge) bridge.init({ parentOrigin: PARENT_ORIGIN, timeoutMs: 60000 });

  function el(id) { return document.getElementById(id); }
  var els = {
    scan: el('xfScan'), clear: el('xfClear'), importBtn: el('xfImport'), exportBtn: el('xfExport'), file: el('xfFile'), resetBtn: el('xfReset'),
    status: el('statusBar'), statusText: el('statusText'), statusBar: el('statusProgress'),
    cardPanel: el('cardPanel'), pagesPanel: el('pagesPanel'), configPanel: el('configPanel'), logPanel: el('logPanel'),
    cardType: el('xfCardType'), uid: el('xfUid'), type: el('xfType'), product: el('xfProduct'),
    timestamp: el('xfTimestamp'), serial: el('xfSerial'), usage: el('xfUsage'), state: el('xfState'),
    pwd: el('xfPwd'), pack: el('xfPack'), productWarn: el('xfProductWarn'),
    cfgAuth0: el('xfCfgAuth0'), cfgProt: el('xfCfgProt'), cfgCfglck: el('xfCfgCfglck'),
    cfgAuthlim: el('xfCfgAuthlim'), cfgPwd: el('xfCfgPwd'), cfgPack: el('xfCfgPack'), cfgUsage: el('xfCfgUsage'),
    pages: el('xfPages'), pagesEmpty: el('xfPagesEmpty'), pagesMeta: el('xfPagesMeta'), cardState: el('xfCardState'), importName: el('xfImportName'),
    log: el('xfLog'), logCopy: el('xfLogCopy'), logClear: el('xfLogClear'),
    appTip: el('appTip'), appTipText: el('appTipText'), appTipClose: el('appTipClose'),
    helpBtn: el('helpBtn'), appInfoBtn: el('appInfoBtn'), openBrowserBtn: el('openBrowserBtn'),
    headerBackBtn: el('headerBackBtn'), pageTitleRow: el('pageTitleRow'),
    bottomNav: el('bottomNav'), siteFooter: el('siteFooter'),
    contentWrap: el('contentWrap'), content: el('content')
  };

  var state = {
    card: null,
    typeName: '',
    pages: [],
    pageCount: 0,
    complete: false,
    parsed: null,
    derived: null,
    pack: null,
    authed: false,
    authFailUid: '',
    authFailCount: 0,
    localFile: false,
    importName: '',
    cardStale: false,
    busy: false,
    op: null,
    token: 0,
    prevMode: null,
    mode: null,
    statusKey: 'noTag',
    statusLevel: '',
    statusArgs: null,
    context: null,
    platform: standalone ? '' : '__pending__',
    frameworkReady: false,
    bridgeError: ''
  };

  /* ---------- i18n ---------- */
  function normalizeLang(value) {
    var v = String(value || '').trim();
    if (v === 'zh_CN' || v === 'zh_TW' || v === 'en_US') return v;
    if (/^zh[-_]tw$/i.test(v) || /^zh[-_]hk$/i.test(v)) return 'zh_TW';
    if (/^zh/i.test(v)) return 'zh_CN';
    return 'en_US';
  }
  function detectLang() {
    try {
      if (standalone && typeof window.ethGetLang === 'function') return normalizeLang(window.ethGetLang());
    } catch (_) {}
    try {
      var raw = String(navigator.language || 'zh-CN').toLowerCase();
      if (raw.indexOf('zh-tw') === 0 || raw.indexOf('zh-hk') === 0) return 'zh_TW';
      if (raw.indexOf('zh') === 0) return 'zh_CN';
      return 'en_US';
    } catch (_) { return 'zh_CN'; }
  }
  var currentLang = detectLang();
  function t(key, params) {
    var out = null;
    try {
      if (typeof window.ethI18nText === 'function') {
        var frameworkText = window.ethI18nText(SCOPE, key);
        if (frameworkText != null && frameworkText !== key) out = frameworkText;
      }
    } catch (_) {}
    if (out == null) {
      var table = (window.__AF_I18N && (window.__AF_I18N[currentLang] || window.__AF_I18N.zh_CN)) || {};
      out = table[key] != null ? table[key] : key;
    }
    if (params) {
      Object.keys(params).forEach(function (name) {
        out = String(out).replace(new RegExp('\\{' + name + '\\}', 'g'), String(params[name]));
      });
    }
    return String(out);
  }
  function escapeHtml(text) {
    return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function renderHelpText() {
    if (!els.appTipText) return;
    els.appTipText.innerHTML = escapeHtml(t('appTip')).replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function hex(bytes) {
    return Array.from(bytes || []).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').toUpperCase();
  }

  /* ---------- device transport (bridge / standalone framework) ---------- */
  var HF_STATUS = {
    0x01: { code: 'HF_NO_TAG', message: 'no tag found' },
    0x02: { code: 'HF_COMM_ERROR', message: 'card communication error' },
    0x03: { code: 'HF_CRC_ERROR', message: 'card CRC error' },
    0x04: { code: 'HF_COLLISION', message: 'card collision' },
    0x05: { code: 'HF_BCC_ERROR', message: 'card BCC error' },
    0x06: { code: 'MF1_AUTH_FAILED', message: 'MIFARE authentication failed' },
    0x07: { code: 'HF_PARITY_ERROR', message: 'card parity error' },
    0x08: { code: 'HF_ATS_ERROR', message: 'card ATS error' },
    0x60: { code: 'HF_PARAM_ERROR', message: 'invalid parameters' },
    0x66: { code: 'HF_MODE_ERROR', message: 'device mode does not allow this command' },
    0x67: { code: 'HF_INVALID_COMMAND', message: 'command not supported by firmware' }
  };
  function deviceError(code, message) {
    var e = new Error(message || code);
    e.code = code;
    return e;
  }
  function hfStatusError(status) {
    var info = HF_STATUS[status];
    var e = new Error(info ? info.message : 'HF command failed');
    e.code = info ? info.code : 'DEVICE_STATUS';
    e.status = status;
    return e;
  }
  function normBytes(data) {
    if (!data) return new Uint8Array(0);
    if (data instanceof Uint8Array) return data;
    if (typeof ArrayBuffer !== 'undefined' && data instanceof ArrayBuffer) return new Uint8Array(data);
    if (Array.isArray(data)) return new Uint8Array(data);
    if (data.buffer instanceof ArrayBuffer) return new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength);
    return new Uint8Array(0);
  }
  function profilePermitted() {
    if (!standalone) return true;
    var access = window.FIXEVE_ACCESS;
    var list = access && Array.isArray(access.active_profiles) ? access.active_profiles : [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i] || '').toLowerCase() === 'chameleon') return true;
    }
    return false;
  }
  function brokerClient() {
    var broker = window.ethDevice;
    var c = broker && typeof broker.current === 'function' ? broker.current() : null;
    return c && !c.closed ? c : null;
  }
  function standaloneContext() {
    var broker = window.ethDevice;
    var client = brokerClient();
    var ctx = broker && typeof broker.context === 'function' ? broker.context() : null;
    return {
      connected: !!(client || (ctx && ctx.state === 'connected')),
      profileId: (client && client.profileId) || (ctx && ctx.profileId) || 'chameleon',
      transport: (client && client.transport) || (ctx && ctx.transport) || ''
    };
  }
  function hasConnectedContext() {
    if (standalone) {
      if (!state.frameworkReady) return false;
      if (!profilePermitted()) return false;
      var c = brokerClient();
      return !!(c && (c.profileId || 'chameleon') === 'chameleon');
    }
    var ctx = state.context;
    return !!(ctx && ctx.connected && ctx.allowed !== false && ctx.profileId === 'chameleon');
  }
  function connectionProfileWrong() {
    if (standalone) {
      var c = brokerClient();
      return !!(c && c.profileId && c.profileId !== 'chameleon');
    }
    var ctx = state.context;
    return !!(ctx && ctx.connected && ctx.profileId && ctx.profileId !== 'chameleon');
  }
  async function rawDeviceCall(id, data, timeout) {
    var payload = data instanceof Uint8Array ? data : new Uint8Array(data || []);
    var ms = Number(timeout) > 0 ? Number(timeout) : 3000;
    if (standalone) {
      var c = brokerClient();
      if (!c || typeof c.command !== 'function') throw deviceError('DEVICE_NOT_CONNECTED', 'device not connected');
      var frame = await c.command(id, payload, Math.max(3000, ms));
      var st = frame && frame.status !== undefined ? frame.status : 0;
      if (st !== 0 && st !== 0x40 && st !== 0x68) throw hfStatusError(st);
      return normBytes(frame && frame.data);
    }
    if (!bridge || typeof bridge.call !== 'function') throw deviceError('NOT_EMBEDDED', 'bridge unavailable');
    try {
      var res = await bridge.call('chameleonultra:' + id, payload, { timeout: Math.max(3000, ms) });
      if (res && typeof res.status === 'number' && res.status !== 0 && res.status !== 0x40 && res.status !== 0x68) {
        throw hfStatusError(res.status);
      }
      return normBytes(res && res.data);
    } catch (error) {
      if (error && error.code === 'DEVICE_STATUS') throw hfStatusError(error.status);
      throw error;
    }
  }
  function deviceAdapter() {
    if (!hasConnectedContext()) return null;
    return {
      profileId: 'chameleon',
      command: rawDeviceCall,
      info: {
        getMode: async function () {
          var d = await rawDeviceCall(1002, new Uint8Array(0), 3000);
          return d[0] === 1 ? 'reader' : 'tag';
        },
        setMode: async function (mode) {
          await rawDeviceCall(1001, new Uint8Array([mode === 'reader' ? 1 : 0]), 3000);
        }
      },
      hf: {
        scan: async function () {
          var data = await rawDeviceCall(2000, new Uint8Array(0), 4000);
          if (!data || data.length < 6) throw deviceError('DEVICE_PROTOCOL', 'invalid scan response');
          var uidLen = data[0];
          if (uidLen < 4 || uidLen > 10) throw deviceError('DEVICE_PROTOCOL', 'invalid UID length');
          var offset = 1;
          if (data.length < offset + uidLen + 4) throw deviceError('DEVICE_PROTOCOL', 'truncated scan response');
          var uid = data.slice(offset, offset + uidLen); offset += uidLen;
          var atqa = [data[offset], data[offset + 1]]; offset += 2;
          var sak = data[offset++];
          var atsLen = data[offset++];
          var ats = data.slice(offset, offset + atsLen);
          return { uid: uid, atqa: atqa, sak: sak, ats: ats };
        },
        raw: async function (options) {
          var opts = options || {};
          var source = opts.data || [];
          var data = new Uint8Array(source.length || 0);
          for (var i = 0; i < data.length; i++) data[i] = source[i] & 0xff;
          var bitLength = Number(opts.dataBitLength);
          if (!Number.isFinite(bitLength) || bitLength <= 0) bitLength = data.length * 8;
          var timeout = Number(opts.timeout);
          if (!Number.isFinite(timeout) || timeout <= 0) timeout = 1000;
          var flags = 0;
          if (opts.activateRfField || data.length || opts.autoSelect) flags |= 0x80;
          if (opts.waitResponse !== false) flags |= 0x40;
          if (opts.appendCrc) flags |= 0x20;
          if (opts.autoSelect) flags |= 0x10;
          if (opts.keepRfField) flags |= 0x08;
          if (opts.checkResponseCrc) flags |= 0x04;
          var payload = new Uint8Array(5 + data.length);
          payload[0] = flags;
          payload[1] = (timeout >> 8) & 0xff;
          payload[2] = timeout & 0xff;
          payload[3] = (bitLength >> 8) & 0xff;
          payload[4] = bitLength & 0xff;
          payload.set(data, 5);
          return await rawDeviceCall(2010, payload, Math.max(4000, timeout + 1000));
        }
      }
    };
  }
  function client() { return deviceAdapter(); }
  function hasTag() { return !!state.card; }
  function complete() { return hasTag() && state.pageCount > 0 && state.pages.length === state.pageCount && state.pages.every(function (p) { return !!p; }); }

  /* ---------- status & log ---------- */
  function setStatus(key, level, params) {
    state.statusKey = key;
    state.statusLevel = level || '';
    state.statusArgs = params || null;
    var progress = !!(els.status && els.status.classList.contains('is-progress'));
    var indeterminate = !!(els.status && els.status.classList.contains('is-indeterminate'));
    if (els.status) els.status.className = 'eth-page-status' + (level ? ' is-' + level : '') + (progress ? ' is-progress' : '') + (indeterminate ? ' is-indeterminate' : '');
    if (els.statusText) els.statusText.textContent = t(key, params);
  }
  function setProgress(value) {
    if (!els.statusBar || !els.status) return;
    if (value == null) {
      els.status.classList.remove('is-progress', 'is-indeterminate');
      els.status.style.removeProperty('--eth-status-progress');
      els.statusBar.hidden = true;
      return;
    }
    var percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
    els.status.classList.add('is-progress');
    els.status.classList.remove('is-indeterminate');
    els.status.style.setProperty('--eth-status-progress', percent + '%');
    els.statusBar.hidden = false;
  }
  function log(text, level) {
    if (!els.log) return;
    var line = document.createElement('div');
    line.className = 'nt-log-line' + (level === 'error' ? ' is-error' : '');
    line.textContent = '[' + new Date().toLocaleTimeString('zh-CN', { hour12: false }) + '] ' + text;
    els.log.appendChild(line);
    els.log.scrollTop = els.log.scrollHeight;
  }
  function errorText(error) {
    var code = error && error.code;
    var status = error && typeof error.status === 'number' ? error.status : null;
    if (code === 'HF_NO_TAG') return t('errNoTag');
    if (code === 'MF1_AUTH_FAILED' || code === 'DEVICE_ACCESS_DENIED') return t(code === 'DEVICE_ACCESS_DENIED' ? 'errAccessDenied' : 'errAuth');
    if (code === 'HF_COLLISION') return t('errCollision');
    if (code === 'HF_COMM_ERROR' || code === 'HF_CRC_ERROR' || code === 'HF_PARITY_ERROR' || code === 'HF_BCC_ERROR' || code === 'HF_ATS_ERROR') return t('errComm');
    if (code === 'HF_PARAM_ERROR') return t('errParam');
    if (code === 'HF_MODE_ERROR' || code === 'HF_INVALID_COMMAND') return t('errMode');
    if (code === 'COMMAND_NOT_ALLOWED') return t('errNotAllowed');
    if (code === 'DEVICE_PROFILE_MISMATCH') return t('errWrongDevice');
    if (code === 'DEVICE_NOT_CONNECTED' || code === 'DEVICE_DISCONNECTED' || code === 'DEVICE_OFFLINE' || code === 'DEVICE_TIMEOUT' || code === 'REQUEST_TIMEOUT' || code === 'REQUEST_FAILED') return t('errDevice');
    if (code === 'LIBRARY_DISABLED') return t('libraryDisabled');
    if (code === 'NOT_EMBEDDED' || code === 'NOT_INITIALIZED') return t('notEmbedded');
    if (code === 'DEVICE_PROTOCOL' || code === 'DEVICE_STATUS') {
      if (status != null) return errorText({ code: '', status: status });
      return t('errDevice');
    }
    if (status != null) {
      if (status === 0x01) return t('errNoTag');
      if (status === 0x04) return t('errCollision');
      if (status === 0x02 || status === 0x03 || status === 0x05 || status === 0x08) return t('errComm');
      if (status === 0x06) return t('errAuth');
      if (status === 0x60) return t('errParam');
      if (status === 0x66 || status === 0x67) return t('errMode');
    }
    return (error && error.message) || t('errGeneric');
  }
  function authErrorText(error) {
    var code = error && error.code;
    if (code === 'MF1_AUTH_FAILED' || code === 'HF_COMM_ERROR' || code === 'HF_CRC_ERROR' || code === 'HF_PARITY_ERROR') {
      return t('errAuthMismatch');
    }
    return errorText(error);
  }
  function isNoTagError(error) {
    var code = error && error.code;
    var status = error && typeof error.status === 'number' ? error.status : null;
    return code === 'HF_NO_TAG' || status === 0x01;
  }
  function setBusy(flag) {
    state.busy = flag;
    updateButtons();
  }
  function resetEligible() {
    return !!(client() && state.complete && state.authed && state.card && !state.cardStale && !state.localFile && state.parsed && !state.parsed.isNew);
  }
  function updateButtons() {
    var c = !!client();
    var cancellable = state.busy && state.op === 'scan';
    if (els.scan) {
      els.scan.textContent = cancellable ? t('stopOperation') : t('scanTag');
      els.scan.disabled = cancellable ? false : (state.busy || !c);
    }
    if (els.clear) els.clear.disabled = state.busy;
    if (els.importBtn) els.importBtn.disabled = state.busy;
    if (els.exportBtn) els.exportBtn.disabled = state.busy || !state.complete;
    if (els.resetBtn) els.resetBtn.disabled = state.busy || !resetEligible();
  }

  /* ---------- rendering ---------- */
  function updateConfigPanel() {
    var p = state.parsed;
    var set = function (node, text) { if (node) node.textContent = text; };
    if (!p) {
      set(els.cfgAuth0, '—'); set(els.cfgProt, '—'); set(els.cfgCfglck, '—'); set(els.cfgAuthlim, '—');
      set(els.cfgPwd, '—'); set(els.cfgPack, '—'); set(els.cfgUsage, '—');
      return;
    }
    if (p.auth0 == null) set(els.cfgAuth0, '—');
    else if (p.auth0 === 0xFF) set(els.cfgAuth0, t('valuePair', { value: '0xFF', text: t('cfgDisabled') }));
    else set(els.cfgAuth0, '0x' + p.auth0.toString(16).toUpperCase().padStart(2, '0'));
    if (p.prot == null) set(els.cfgProt, '—');
    else set(els.cfgProt, t('valuePair', { value: String(p.prot), text: p.prot === 1 ? t('cfgProtRead') : t('cfgProtWrite') }));
    if (p.cfglck == null) set(els.cfgCfglck, '—');
    else set(els.cfgCfglck, t('valuePair', { value: p.cfglck ? '1' : '0', text: p.cfglck ? t('cfgLocked') : t('cfgUnlocked') }));
    if (p.authlim == null) set(els.cfgAuthlim, '—');
    else set(els.cfgAuthlim, p.authlim === 0 ? t('valuePair', { value: '0', text: t('cfgDisabled') }) : String(p.authlim));
    if (els.cfgPwd) {
      if (!p.pwdPageHex) els.cfgPwd.textContent = '—';
      else {
        var chk = model ? model.pwdCheck(state.derived ? hex(state.derived) : '', p.pwdPageHex) : 'blank';
        var suffix = chk === 'match' ? t('cfgPwdMatch') : (chk === 'mismatch' ? t('cfgPwdMismatch') : t('cfgPwdBlank'));
        els.cfgPwd.textContent = t('valuePair', { value: p.pwdPageHex, text: suffix });
      }
    }
    set(els.cfgPack, p.packPageHex || '—');
    set(els.cfgUsage, p.usageHex ? t('valuePair', { value: p.usageHex, text: String(p.usageCount) }) : '—');
  }
  function updateCardState() {
    if (!els.cardState) return;
    var cls = 'nt-card-state';
    if (!state.card || !state.complete) {
      els.cardState.textContent = '';
      els.cardState.className = cls;
      return;
    }
    if (state.localFile) {
      els.cardState.textContent = t('cardStateLocal');
      els.cardState.className = cls;
      return;
    }
    if (state.cardStale) {
      els.cardState.textContent = t('cardStateStale');
      els.cardState.className = cls + ' is-warn';
    } else if (state.authed) {
      els.cardState.textContent = t('cardStateAuthed');
      els.cardState.className = cls + ' is-ok';
    } else {
      els.cardState.textContent = t('cardStateNotAuthed');
      els.cardState.className = cls + ' is-warn';
    }
  }
  function renderCard() {
    if (!els.uid) return;
    var card = state.card;
    var p = state.parsed;
    if (els.cardType) els.cardType.textContent = p && p.productCode ? p.productCode : (state.typeName || '—');
    if (els.uid) els.uid.textContent = card ? hex(card.uid) : '—';
    if (els.type) els.type.textContent = card ? (state.typeName || t('typeUnknown')) : '—';
    if (els.product) els.product.textContent = p && p.productCode ? p.productCode : '—';
    if (els.timestamp) els.timestamp.textContent = p ? p.timestampHex : '—';
    if (els.serial) els.serial.textContent = p ? p.serialHex : '—';
    if (els.usage) {
      els.usage.textContent = p ? String(p.usageCount) : '—';
      els.usage.classList.toggle('is-danger', !!p);
    }
    if (els.state) els.state.textContent = p ? t(p.isNew ? 'stateNew' : 'stateUsed') : '—';
    if (els.pwd) els.pwd.textContent = state.derived ? hex(state.derived) : '—';
    if (els.pack) els.pack.textContent = state.pack || '—';
    if (els.productWarn) els.productWarn.hidden = !(p && p.productCode && !p.productKnown);
    updateConfigPanel();
    updateCardState();
    updateButtons();
  }
  function pageNote(page) {
    if (!model) return '';
    var field = model.describe(state.pages, page);
    if (!field) return '';
    return t(field.key, field.params || {});
  }
  function pageRow(page) {
    var row = document.createElement('div');
    row.className = 'nt-page-row' + (KEY_PAGES[page] ? ' is-key' : '');
    row.dataset.page = String(page);
    var idx = document.createElement('span');
    idx.className = 'nt-page-index';
    idx.textContent = 'P' + String(page).padStart(3, '0');
    var val = document.createElement('span');
    val.className = 'nt-page-hex';
    if (page === 43 && state.derived && state.derived.length === 4) {
      val.textContent = hex(state.derived);
      val.classList.add('nt-page-secret');
    } else {
      val.textContent = state.pages[page] ? hex(state.pages[page]) : '--------';
      if (page === 8 && state.pages[page]) val.classList.add('nt-page-danger');
    }
    var flag = document.createElement('span');
    flag.className = 'nt-page-flag';
    var flagText = document.createElement('span');
    flagText.className = 'nt-page-flag-text';
    flagText.textContent = pageNote(page);
    flag.appendChild(flagText);
    row.append(idx, val, flag);
    return row;
  }
  function renderPages() {
    if (!els.pages || !els.pagesEmpty) return;
    if (els.importName) {
      var importLabel = state.importName || '';
      els.importName.textContent = importLabel;
      els.importName.title = importLabel;
      els.importName.hidden = !importLabel;
    }
    els.pages.querySelectorAll('.nt-page-row').forEach(function (row) { row.remove(); });
    els.pagesEmpty.hidden = state.pageCount > 0;
    if (els.pagesMeta) {
      els.pagesMeta.textContent = state.complete && state.pageCount ? t('pagesMeta', { total: state.pageCount }) : '';
    }
    if (!state.pageCount) {
      updateCardState();
      updateConfigPanel();
      updateButtons();
      return;
    }
    var frag = document.createDocumentFragment();
    for (var i = 0; i < state.pageCount; i++) frag.appendChild(pageRow(i));
    els.pages.appendChild(frag);
    updateCardState();
    updateConfigPanel();
    updateButtons();
  }

  /* ---------- reader mode & tag flow ---------- */
  async function ensureReader(c) {
    var lastError = null;
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        var mode = await c.info.getMode();
        if (state.prevMode === null) state.prevMode = mode;
        state.mode = mode;
        if (mode === 'reader') return;
        await c.info.setMode('reader');
        await new Promise(function (resolve) { setTimeout(resolve, 150); });
        if (await c.info.getMode() === 'reader') {
          state.mode = 'reader';
          log(t('logModeSwitch'));
          return;
        }
      } catch (error) {
        lastError = error;
        await new Promise(function (resolve) { setTimeout(resolve, 150); });
      }
    }
    if (lastError) throw lastError;
    throw deviceError('HF_MODE_ERROR', 'reader mode not available');
  }
  function restoreMode() {
    var c = client();
    if (!c || !state.prevMode || state.prevMode === 'reader' || state.mode !== 'reader') return Promise.resolve();
    try {
      return c.info.setMode(state.prevMode).then(function () { state.mode = state.prevMode; }).catch(function () {});
    } catch (_) { return Promise.resolve(); }
  }
  function rawCommand(c, data, options) {
    var opts = options || {};
    var auto = opts.autoSelect === true ? true : (opts.autoSelect === false ? false : !state.authed);
    return c.hf.raw({
      data: data,
      appendCrc: opts.appendCrc !== false,
      checkResponseCrc: !!opts.checkResponseCrc,
      autoSelect: auto,
      keepRfField: true,
      timeout: opts.timeout || 900
    });
  }
  async function readVersion(c) {
    try {
      var data = await rawCommand(c, [0x60], { checkResponseCrc: true });
      return data && data.length >= 8 ? new Uint8Array(data.slice(0, 8)) : null;
    } catch (_) { return null; }
  }
  async function readPlainPages(c, token, total) {
    var pages = new Array(total).fill(null);
    var start = 0;
    while (start < total) {
      if (token !== state.token) throw Object.assign(new Error('CANCELLED'), { code: 'CANCELLED' });
      var count = Math.min(32, total - start);
      var end = start + count - 1;
      var chunk = null;
      try {
        var fast = await rawCommand(c, [0x3A, start & 0xff, end & 0xff], { checkResponseCrc: true, timeout: 1500 });
        if (token !== state.token) throw Object.assign(new Error('CANCELLED'), { code: 'CANCELLED' });
        if (fast && fast.length >= count * PAGE_SIZE) chunk = new Uint8Array(fast.slice(0, count * PAGE_SIZE));
      } catch (error) {
        if (error && error.code === 'CANCELLED') throw error;
        chunk = null;
      }
      if (!chunk) {
        var fallback = new Uint8Array(count * PAGE_SIZE);
        for (var p = 0; p < count; p += 4) {
          if (token !== state.token) throw Object.assign(new Error('CANCELLED'), { code: 'CANCELLED' });
          var take = Math.min(4, count - p);
          var readStart = take < 4 ? Math.max(start, start + count - 4) : start + p;
          var block = await rawCommand(c, [0x30, readStart & 0xff], { checkResponseCrc: true });
          if (token !== state.token) throw Object.assign(new Error('CANCELLED'), { code: 'CANCELLED' });
          if (!block || block.length < 16) throw Object.assign(new Error('SHORT_READ'), { code: 'HF_COMM_ERROR' });
          var sourceOffset = (start + p - readStart) * PAGE_SIZE;
          fallback.set(block.slice(sourceOffset, sourceOffset + take * PAGE_SIZE), p * PAGE_SIZE);
        }
        chunk = fallback;
      }
      for (var i = 0; i < count; i++) pages[start + i] = chunk.slice(i * PAGE_SIZE, i * PAGE_SIZE + PAGE_SIZE);
      start += count;
      setProgress(start / total);
      setStatus('readingPages', '', { done: start, total: total });
    }
    return pages;
  }
  async function readSinglePage(c, page) {
    try {
      var fast = await rawCommand(c, [0x3A, page & 0xff, page & 0xff], { checkResponseCrc: true });
      if (fast && fast.length >= 4) return new Uint8Array(fast.slice(0, 4));
    } catch (_) {}
    var block = await rawCommand(c, [0x30, page & 0xff], { checkResponseCrc: true });
    return new Uint8Array(block.slice(0, 4));
  }
  function clearCardData() {
    state.card = null;
    state.typeName = '';
    state.pages = [];
    state.pageCount = 0;
    state.complete = false;
    state.parsed = null;
    state.derived = null;
    state.pack = null;
    state.authed = false;
    state.localFile = false;
    state.importName = '';
    state.cardStale = false;
  }
  function clearPartialRead() {
    if (state.complete) return;
    state.pages = [];
    state.pageCount = 0;
    state.parsed = null;
  }
  function promptOriginalCard(expectedUid) {
    state.cardStale = true;
    var message = t('originalCardRequired', { uid: expectedUid });
    setStatus('originalCardRequired', 'warn', { uid: expectedUid });
    log(message, 'warn');
    renderCard();
    return false;
  }
  async function readUidDirect(c) {
    try {
      var fast = await rawCommand(c, [0x3A, 0, 1], { checkResponseCrc: true, timeout: 600 });
      if (fast && fast.length >= 8) {
        return hex(new Uint8Array([fast[0], fast[1], fast[2], fast[4], fast[5], fast[6], fast[7]]));
      }
    } catch (error) {
      if (error && error.code === 'HF_NO_TAG') throw error;
    }
    var block = await rawCommand(c, [0x30, 0], { checkResponseCrc: true, timeout: 600 });
    if (!block || block.length < 8) throw Object.assign(new Error('SHORT_READ'), { code: 'HF_COMM_ERROR' });
    return hex(new Uint8Array([block[0], block[1], block[2], block[4], block[5], block[6], block[7]]));
  }
  async function readUidForGuard(c) {
    var directError = null;
    if (state.authed) {
      for (var attempt = 0; attempt < 2; attempt++) {
        try {
          return { uid: await readUidDirect(c), reselected: false };
        } catch (error) {
          directError = error;
          var code = error && error.code;
          if (!client() || code === 'DEVICE_DISCONNECTED' || code === 'DEVICE_OFFLINE' || code === 'DEVICE_NOT_CONNECTED') throw error;
          if (code === 'HF_NO_TAG' || attempt === 1) break;
          await new Promise(function (resolve) { setTimeout(resolve, 100); });
        }
      }
    }
    if (directError) log(t('logGuardFallback', { reason: errorText(directError) }), 'warn');
    var raw = await c.hf.scan();
    state.authed = false;
    return { uid: hex(new Uint8Array(raw.uid)), reselected: true };
  }
  async function reauthDerived(c) {
    if (!state.derived) return false;
    try {
      var res = await rawCommand(c, [0x1B, state.derived[0], state.derived[1], state.derived[2], state.derived[3]], { checkResponseCrc: true, autoSelect: true });
      if (!res || res.length < 2) throw Object.assign(new Error('PWD_AUTH_NAK'), { code: 'MF1_AUTH_FAILED' });
      state.authed = true;
      state.pack = hex(res.slice(0, 2));
      log(t('logReauthOk'));
      renderCard();
      return true;
    } catch (error) {
      state.authed = false;
      log(t('logReauthFail', { reason: errorText(error) }), 'warn');
      renderCard();
      return false;
    }
  }
  async function ensureOriginalCard(c, token) {
    function cancelled() { return token != null && token !== state.token; }
    if (!state.card) { setStatus('noTag', 'warn'); return false; }
    var expected = hex(state.card.uid);
    var lastError = null;
    for (var attempt = 0; attempt < 3; attempt++) {
      if (cancelled()) return false;
      try {
        var result = await readUidForGuard(c);
        if (cancelled()) return false;
        if (result.uid === expected) {
          state.cardStale = false;
          if (result.reselected && state.derived) {
            await reauthDerived(c);
            if (cancelled()) return false;
          }
          return true;
        }
        state.authed = false;
        return promptOriginalCard(expected);
      } catch (error) {
        if (cancelled()) return false;
        lastError = error;
        var code = error && error.code;
        if (!client() || code === 'DEVICE_DISCONNECTED' || code === 'DEVICE_OFFLINE' || code === 'DEVICE_NOT_CONNECTED') return false;
        var retryable = code === 'HF_NO_TAG' || code === 'HF_COLLISION' || code === 'HF_COMM_ERROR';
        if (!retryable || attempt >= 2) break;
        await new Promise(function (resolve) { setTimeout(resolve, 250); });
      }
    }
    if (cancelled()) return false;
    if (lastError) return promptOriginalCard(expected);
    return false;
  }
  async function scanAndRead() {
    var c = client();
    if (!c) { syncConnectionState(); return; }
    if (state.busy) return;
    var token = ++state.token;
    state.op = 'scan';
    setBusy(true);
    setProgress(null);
    setStatus('scanning', '');
    if (els.status) {
      els.status.classList.add('is-progress', 'is-indeterminate');
      els.status.style.removeProperty('--eth-status-progress');
    }
    if (els.statusBar) els.statusBar.hidden = false;
    log(t('logScan'));
    try {
      await ensureReader(c);
      var raw = await c.hf.scan();
      if (token !== state.token) return;
      clearCardData();
      var card = { uid: new Uint8Array(raw.uid), atqa: [raw.atqa[0], raw.atqa[1]], sak: raw.sak, ats: new Uint8Array(raw.ats || []) };
      state.card = card;
      if (!model) throw Object.assign(new Error('MODEL_UNAVAILABLE'), { code: 'HF_COMM_ERROR' });
      var uidHex = hex(card.uid);
      if (card.uid.length !== 7) {
        renderCard();
        renderPages();
        setStatus('unsupportedUid', 'warn', { uid: uidHex });
        log(t('logUnsupportedUid', { uid: uidHex }), 'error');
        return;
      }
      state.derived = model.derivePassword(card.uid);
      log(t('logDerived', { pwd: hex(state.derived) }));
      if (state.authFailUid !== uidHex) {
        state.authFailUid = uidHex;
        state.authFailCount = 0;
      }
      if (state.authFailCount > 0) {
        var retry = await uiConfirm(
          function () { return t('authRetryConfirm', { count: state.authFailCount }); },
          function () { return t('authRetryTitle'); }, { danger: true });
        if (token !== state.token) return;
        if (!retry) {
          setStatus('authCancelled', 'warn');
          log(t('logAuthCancelled'), 'warn');
          renderCard();
          renderPages();
          return;
        }
      }
      var version = await readVersion(c);
      if (token !== state.token) return;
      state.typeName = model.ntagName(version);
      renderCard();
      log(t('logAuth'));
      var authOk = false;
      try {
        var authRes = await rawCommand(c, [0x1B, state.derived[0], state.derived[1], state.derived[2], state.derived[3]], { checkResponseCrc: true, autoSelect: true });
        if (token !== state.token) return;
        if (authRes && authRes.length >= 2) {
          state.authed = true;
          state.pack = hex(authRes.slice(0, 2));
          state.authFailCount = 0;
          authOk = true;
        }
      } catch (authError) {
        if (token !== state.token) return;
        var acode = authError && authError.code;
        if (!client() || acode === 'DEVICE_DISCONNECTED' || acode === 'DEVICE_OFFLINE' || acode === 'DEVICE_NOT_CONNECTED') throw authError;
        state.authed = false;
        state.pack = null;
        state.authFailCount++;
        var authReason = authErrorText(authError);
        renderCard();
        renderPages();
        setStatus('authFail', 'error', { reason: authReason });
        log(t('logAuthFail', { reason: authReason }) + (authError && authError.message ? ' — ' + authError.message : ''), 'error');
        log(t('logAuthFailedCount', { count: state.authFailCount }), 'warn');
        return;
      }
      if (!authOk) {
        state.authed = false;
        state.pack = null;
        state.authFailCount++;
        renderCard();
        renderPages();
        setStatus('authFail', 'error', { reason: t('errAuthMismatch') });
        log(t('logAuthFail', { reason: t('errAuthMismatch') }), 'error');
        log(t('logAuthFailedCount', { count: state.authFailCount }), 'warn');
        return;
      }
      log(t('logAuthOk', { pack: state.pack }));
      state.pageCount = model.TOTAL_PAGES;
      state.pages = new Array(state.pageCount).fill(null);
      state.complete = false;
      setStatus('readingPages', '', { done: 0, total: state.pageCount });
      setProgress(0);
      log(t('logReadAll'));
      var pages = await readPlainPages(c, token, state.pageCount);
      if (token !== state.token) { clearPartialRead(); return; }
      state.pages = pages;
      state.complete = pages.every(function (p) { return !!p; });
      state.parsed = state.complete ? model.parse(pages) : null;
      if (!state.complete || !state.parsed) {
        state.cardStale = true;
        clearPartialRead();
        renderCard();
        renderPages();
        setStatus('readFail', 'error', { reason: t('errComm') });
        log(t('logReadFail', { reason: t('errComm') }), 'error');
        return;
      }
      renderCard();
      renderPages();
      setProgress(null);
      var summary = { product: state.parsed.productCode || '—', count: state.parsed.usageCount };
      setStatus('readDone', 'ok', summary);
      log(t('logReadDone', summary));
    } catch (error) {
      if (error && error.code === 'CANCELLED') {
        clearPartialRead();
        renderPages();
        return;
      }
      if (token !== state.token) return;
      state.cardStale = true;
      clearPartialRead();
      var reason = errorText(error);
      if (isNoTagError(error)) setStatus('errNoTag', 'error');
      else setStatus('readFail', 'error', { reason: reason });
      log(reason + (error && error.message ? ' — ' + error.message : ''), 'error');
      renderCard();
      renderPages();
    } finally {
      state.op = null;
      setProgress(null);
      setBusy(false);
    }
  }
  function primaryAction() {
    if (state.busy && state.op === 'scan') {
      state.token++;
      setStatus('readStopped', 'warn');
      log(t('readStopped'), 'warn');
      if (els.scan) els.scan.disabled = true;
      return;
    }
    if (state.busy) return;
    if (!client()) {
      void refreshContext().then(syncConnectionState);
      return;
    }
    scanAndRead();
  }
  function clearData() {
    if (state.busy) return;
    state.token++;
    clearCardData();
    state.authFailUid = '';
    state.authFailCount = 0;
    setProgress(null);
    if (client()) setStatus('noTag', '');
    else syncConnectionState();
    if (els.log) els.log.innerHTML = '';
    renderCard();
    renderPages();
  }

  /* 点击遮罩关闭：按下与松开都必须在遮罩上，避免在对话框内选中文字后拖到窗外松手时误关闭。 */
  function bindOverlayDismiss(overlay, onDismiss) {
    var press = false;
    var release = false;
    overlay.addEventListener('pointerdown', function (event) {
      press = event.target === overlay;
      release = false;
    });
    overlay.addEventListener('pointerup', function (event) {
      release = event.target === overlay;
    });
    overlay.addEventListener('click', function (event) {
      var dismiss = press && release && event.target === overlay;
      press = false;
      release = false;
      if (dismiss) onDismiss();
    });
  }

  /* ---------- confirm / choice dialog ---------- */
  var dialogOverlay = null;
  var dialogState = null;
  function ensureDialogOverlay() {
    if (dialogOverlay) return dialogOverlay;
    var overlay = document.createElement('div');
    overlay.className = 'eth-app-info-overlay';
    overlay.id = 'cafDialogOverlay';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="eth-app-info-dialog" role="dialog" aria-modal="true">'
      + '<div class="eth-app-info-titlebar"><h3 class="caf-dialog-title"></h3>'
      + '<button type="button" class="eth-app-info-close" aria-label=""></button></div>'
      + '<div class="eth-app-info-body"><p class="caf-dialog-body-text"></p><div class="caf-dialog-hint-rows"></div></div>'
      + '<div class="caf-dialog-buttons"></div></div>';
    bindOverlayDismiss(overlay, function () { closeDialog(false); });
    overlay.querySelector('.eth-app-info-close').addEventListener('click', function () { closeDialog(false); });
    document.body.appendChild(overlay);
    dialogOverlay = overlay;
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && dialogOverlay && !dialogOverlay.hidden) closeDialog(false);
    });
    return overlay;
  }
  function renderDialog() {
    if (!dialogState || !dialogOverlay) return;
    var cfg = dialogState.config;
    var title = typeof cfg.title === 'function' ? cfg.title() : cfg.title;
    var body = typeof cfg.body === 'function' ? cfg.body() : cfg.body;
    dialogOverlay.querySelector('.caf-dialog-title').textContent = title || '';
    var closeBtn = dialogOverlay.querySelector('.eth-app-info-close');
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', t('appInfoClose'));
    var bodyEl = dialogOverlay.querySelector('.caf-dialog-body-text');
    bodyEl.textContent = body || '';
    var rows = typeof cfg.hintRows === 'function' ? cfg.hintRows() : cfg.hintRows;
    rows = Array.isArray(rows) ? rows : [];
    var rowsEl = dialogOverlay.querySelector('.caf-dialog-hint-rows');
    clearNode(rowsEl);
    rows.forEach(function (row) {
      var rowEl = document.createElement('div');
      rowEl.className = 'caf-dialog-hint-row';
      var labelEl = document.createElement('span');
      labelEl.className = 'caf-dialog-hint-label';
      labelEl.textContent = typeof row.label === 'function' ? row.label() : (row.label || '');
      var valueEl = document.createElement('span');
      valueEl.className = 'caf-dialog-hint-value';
      valueEl.textContent = typeof row.value === 'function' ? row.value() : (row.value || '');
      rowEl.appendChild(labelEl);
      rowEl.appendChild(valueEl);
      rowsEl.appendChild(rowEl);
    });
    rowsEl.hidden = rows.length === 0;
    bodyEl.hidden = !body || rows.length > 0;
    var foot = dialogOverlay.querySelector('.caf-dialog-buttons');
    clearNode(foot);
    (cfg.buttons || []).forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn' + (item.primary ? ' primary' : '') + (item.danger ? ' danger' : '');
      btn.textContent = typeof item.label === 'function' ? item.label() : item.label;
      btn.addEventListener('click', function () { closeDialog(item.value); });
      foot.appendChild(btn);
    });
  }
  function showDialog(config) {
    return new Promise(function (resolve) {
      ensureDialogOverlay();
      dialogState = { config: config, resolve: resolve };
      renderDialog();
      dialogOverlay.hidden = false;
      var first = dialogOverlay.querySelector('.caf-dialog-buttons .btn');
      if (first && first.focus) { try { first.focus(); } catch (_) {} }
    });
  }
  function closeDialog(value) {
    if (!dialogState || !dialogOverlay) return;
    var resolve = dialogState.resolve;
    dialogState = null;
    dialogOverlay.hidden = true;
    resolve(value);
  }
  function uiConfirm(bodyFn, titleFn, options) {
    return showDialog({
      title: titleFn,
      body: bodyFn,
      buttons: [
        { label: function () { return t('confirmCancel'); }, value: false },
        { label: function () { return t('confirmOk'); }, value: true, primary: true, danger: !!(options && options.danger) }
      ]
    });
  }

  /* ---------- reset ---------- */
  async function resetCounter() {
    var c = client();
    if (!c) { syncConnectionState(); return; }
    if (state.busy) return;
    if (!state.complete || !state.authed || !state.card || state.cardStale || state.localFile) { setStatus('resetNotReady', 'warn'); return; }
    if (!state.parsed || state.parsed.isNew) { setStatus('resetAlreadyZero', 'warn'); return; }
    var count = state.parsed.usageCount;
    var usageHex = state.parsed.usageHex;
    var ok = await uiConfirm(
      function () { return t('resetConfirm', { count: count, hex: usageHex }); },
      function () { return t('resetConfirmTitle'); }, { danger: true });
    if (!ok) return;
    var token = ++state.token;
    state.op = 'reset';
    setBusy(true);
    setProgress(null);
    setStatus('resetting', '');
    log(t('logReset', { count: count, hex: usageHex }));
    try {
      await ensureReader(c);
      if (!await ensureOriginalCard(c, token)) {
        if (token === state.token && !state.cardStale) setStatus('resetFail', 'error', { reason: t('errGeneric') });
        return;
      }
      if (token !== state.token) return;
      if (!state.authed) throw Object.assign(new Error('AUTH_REQUIRED'), { code: 'MF1_AUTH_FAILED' });
      var cmd = new Uint8Array(6);
      cmd[0] = 0xA2;
      cmd[1] = 0x08;
      var ack = await rawCommand(c, Array.from(cmd), { checkResponseCrc: false });
      if (!ack || !ack.length || ack[0] !== 0x0A) throw Object.assign(new Error('WRITE_NAK'), { code: 'HF_COMM_ERROR' });
      var back = await readSinglePage(c, 8);
      if (token !== state.token) return;
      if (hex(back) !== '00000000') {
        setStatus('resetVerifyFail', 'error');
        log(t('resetVerifyFail'), 'error');
        return;
      }
      state.pages[8] = new Uint8Array(4);
      state.parsed = model.parse(state.pages);
      renderCard();
      renderPages();
      setStatus('resetDone', 'ok');
      log(t('resetDone'));
    } catch (error) {
      if (error && error.code === 'CANCELLED') return;
      if (token !== state.token) return;
      setStatus('resetFail', 'error', { reason: errorText(error) });
      log(t('resetFail', { reason: errorText(error) }) + (error && error.message ? ' — ' + error.message : ''), 'error');
    } finally {
      if (token === state.token) {
        state.op = null;
        setProgress(null);
        setBusy(false);
      }
    }
  }

  /* ---------- export / import ---------- */
  function localDownload(name, bytes) {
    var blob = new Blob([bytes], { type: 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (_) {} }, 4000);
  }
  async function exportFile() {
    if (!state.complete) { setStatus('exportEmpty', 'warn'); return; }
    var bytes = new Uint8Array(state.pageCount * PAGE_SIZE);
    for (var i = 0; i < state.pageCount; i++) bytes.set(state.pages[i], i * PAGE_SIZE);
    if (state.authed && state.derived && model) {
      var filled = model.fillWriteOnlyExport(bytes, state.derived, state.pack);
      if (filled.pwd || filled.pack) log(t('logExportFilled'));
    }
    var uid = state.card ? hex(state.card.uid) : 'TAG';
    var stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
    var name = String(state.importName || '').trim() || ('air_filter_' + uid + '_' + stamp + '.ntag');
    if (!standalone && bridge && bridge.library) {
      try {
        var st = await bridge.library.status();
        if (st && st.enabled) {
          var saved = await bridge.library.save({ name: name, cardType: 'hf.ntag.213', mime: 'application/octet-stream', bytes: bytes });
          if (!saved) return;
          var savedName = saved.name || name;
          log(t('logExport') + ' ' + savedName);
          setStatus('exportOk', 'ok', { name: savedName });
          return;
        }
      } catch (error) {
        setStatus('exportFail', 'error', { reason: errorText(error) });
        return;
      }
    }
    try {
      localDownload(name, bytes);
      log(t('logExport') + ' ' + name);
      setStatus('exportOk', 'ok', { name: name });
    } catch (error) {
      setStatus('exportFail', 'error', { reason: (error && error.message) || String(error) });
    }
  }
  function base64ToBytes(text) {
    try {
      var bin = atob(String(text || ''));
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xff;
      return out;
    } catch (_) { return new Uint8Array(0); }
  }
  function applyImportBytes(name, rawBytes) {
    var bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes || []);
    if (!bytes.length || bytes.length % PAGE_SIZE !== 0 || !model || bytes.length / PAGE_SIZE !== model.TOTAL_PAGES) {
      setStatus('importSize', 'error');
      return;
    }
    var pages = [];
    for (var i = 0; i < model.TOTAL_PAGES; i++) pages.push(new Uint8Array(bytes.slice(i * PAGE_SIZE, i * PAGE_SIZE + PAGE_SIZE)));
    var uid = new Uint8Array([
      pages[0][0], pages[0][1], pages[0][2],
      pages[1][0], pages[1][1], pages[1][2], pages[1][3]
    ]);
    clearCardData();
    state.localFile = true;
    state.importName = name || '';
    state.card = { uid: uid, atqa: [], sak: null, ats: new Uint8Array(0) };
    state.typeName = 'NTAG213';
    state.pages = pages;
    state.pageCount = model.TOTAL_PAGES;
    state.complete = true;
    state.parsed = model.parse(pages);
    state.derived = model.derivePassword(uid);
    renderCard();
    renderPages();
    setStatus('importLoaded', 'ok', { name: state.importName, pages: model.TOTAL_PAGES });
    log(t('logImport') + ' ' + state.importName);
  }
  async function importFile(file, ctx) {
    if (!file) return;
    var fromLibrary = !!(ctx && ctx.target === 'library');
    if (!fromLibrary && !/\.(?:ntag|bin)$/i.test(file.name || '')) { setStatus('importBadFile', 'error'); return; }
    var bytes;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch (error) {
      setStatus('importFail', 'error', { reason: (error && error.message) || String(error) });
      return;
    }
    applyImportBytes(file.name || '', bytes);
  }
  function chooseImportFile() {
    if (els.file) { els.file.value = ''; els.file.click(); }
  }
  async function importFromLibrary() {
    if (standalone || !bridge || !bridge.library) { chooseImportFile(); return; }
    try {
      var picked = await bridge.library.pick({ cardType: 'hf.ntag.213' });
      if (!picked) return;
      applyImportBytes(picked.name || 'card.ntag', base64ToBytes(picked.dataBase64 || ''));
    } catch (error) {
      setStatus('importFail', 'error', { reason: errorText(error) });
    }
  }
  function chooseImportSource() {
    if (standalone || !bridge || !bridge.library) { chooseImportFile(); return; }
    bridge.library.status().then(function (st) {
      if (!st || !st.enabled) { chooseImportFile(); return; }
      showDialog({
        title: function () { return t('importSourceTitle'); },
        hintRows: [
          { label: function () { return t('importHintTypesLabel'); }, value: function () { return t('importHintTypes'); } },
          { label: function () { return t('importHintFormatLabel'); }, value: function () { return t('importHintFormat'); } }
        ],
        buttons: [
          { label: function () { return t('confirmCancel'); }, value: 'cancel' },
          { label: function () { return t('importFromFile'); }, value: 'file' },
          { label: function () { return t('importFromLibrary'); }, value: 'library', primary: true }
        ]
      }).then(function (choice) {
        if (choice === 'file') chooseImportFile();
        else if (choice === 'library') void importFromLibrary();
      });
    }, function () { chooseImportFile(); });
  }

  /* ---------- context / shell helpers ---------- */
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
    var footer = els.siteFooter;
    if (!footer) return;
    if (state.platform === '__pending__') { footer.style.display = 'none'; return; }
    var site = window.ETH_SITE || {};
    var mobileShell = state.platform === 'android' || state.platform === 'ios';
    var copyright = site.copyright != null ? String(site.copyright).trim() : 'Copyright © 2025-2027 GeekRepo.com All rights reserved.';
    var copyrightOn = siteFlag(site.copyrightEnabled, true) && !!copyright && (!mobileShell || siteFlag(site.copyrightMobileEnabled, true));
    clearNode(footer);
    if (!copyrightOn) { footer.style.display = 'none'; return; }
    var span = document.createElement('span');
    span.textContent = copyright;
    footer.appendChild(span);
    footer.style.display = '';
  }
  async function refreshContext() {
    if (standalone) {
      state.context = standaloneContext();
      return state.context;
    }
    if (!bridge || typeof bridge.state !== 'function') {
      state.context = null;
      state.bridgeError = 'NOT_EMBEDDED';
      renderFooter();
      return null;
    }
    try {
      var ctx = await bridge.state({ timeout: 8000 });
      state.context = ctx || null;
      state.platform = ctx && ctx.platform ? String(ctx.platform).toLowerCase() : '';
      state.bridgeError = '';
      renderFooter();
      return state.context;
    } catch (error) {
      state.context = null;
      state.platform = '';
      state.bridgeError = (error && error.code) || 'stateFailed';
      renderFooter();
      return null;
    }
  }
  function syncConnectionState() {
    var connected = !!client();
    if (!connected) {
      if (!state.busy) {
        if (standalone) {
          if (!state.frameworkReady) setStatus('frameworkRequired', 'warn');
          else if (!profilePermitted()) setStatus('permissionRequired', 'warn');
          else if (connectionProfileWrong()) setStatus('wrongDevice', 'warn');
          else setStatus('standaloneConnectHint', 'warn');
        } else if (state.bridgeError === 'NOT_EMBEDDED' || state.bridgeError === 'NOT_INITIALIZED') {
          setStatus('notEmbedded', 'warn');
        } else if (connectionProfileWrong()) {
          setStatus('wrongDevice', 'warn');
        } else if (state.bridgeError) {
          setStatus('stateFailed', 'warn');
        } else {
          setStatus('connectHint', 'warn');
        }
      }
    } else if (!state.busy && !state.card) {
      setStatus('noTag', '');
    }
    updateButtons();
    renderFooter();
  }
  function applyPushedContext(ctx) {
    if (!ctx || typeof ctx !== 'object') return;
    var wasConnected = hasConnectedContext();
    state.context = {
      allowed: ctx.allowed !== false,
      connected: !!ctx.connected,
      transport: ctx.transport || '',
      profileId: ctx.profileId || '',
      reason: ctx.reason || '',
      platform: ctx.platform || ''
    };
    state.platform = ctx.platform ? String(ctx.platform).toLowerCase() : '';
    state.bridgeError = '';
    renderFooter();
    var nowConnected = hasConnectedContext();
    if (wasConnected && !nowConnected) {
      state.token++;
      state.op = null;
      if (!state.localFile) {
        state.authed = false;
        state.cardStale = true;
      }
      setBusy(false);
      setProgress(null);
      log(t('logDisconnected'), 'warn');
      renderCard();
      renderPages();
    } else if (!wasConnected && nowConnected) {
      log(t('logConnected'));
    }
    syncConnectionState();
  }
  function onDisconnected() {
    state.token++;
    state.op = null;
    if (!state.localFile) {
      state.authed = false;
      state.cardStale = true;
    }
    setBusy(false);
    log(t('logDisconnected'), 'warn');
    renderCard();
    renderPages();
    void refreshContext().then(syncConnectionState);
  }
  function bindStandaloneDeviceEvents() {
    var broker = window.ethDevice;
    if (!broker || typeof broker.on !== 'function' || broker.__cafEventsBound) return;
    broker.__cafEventsBound = true;
    broker.on('connected', function () {
      log(t('logConnected'));
      void refreshContext().then(syncConnectionState);
    });
    broker.on('context', function () {
      if (!state.busy) void refreshContext().then(syncConnectionState);
    });
    broker.on('disconnected', function () { onDisconnected(); });
  }
  function initStandaloneFramework() {
    var loader = window.EthsThirdPartyStandalone;
    if (!loader || !loader.ready) {
      state.frameworkReady = false;
      state.bridgeError = 'frameworkRequired';
      state.context = null;
      syncConnectionState();
      return Promise.resolve();
    }
    return loader.ready.then(function () {
      state.frameworkReady = true;
      state.bridgeError = '';
      if (typeof window.ethGetLang === 'function') currentLang = normalizeLang(window.ethGetLang());
      bindStandaloneDeviceEvents();
      applyI18n();
      return refreshContext().then(syncConnectionState);
    }, function () {
      state.frameworkReady = false;
      state.bridgeError = 'frameworkRequired';
      state.context = null;
      syncConnectionState();
    });
  }

  /* ---------- shell UI: footer scroll, app info, help, header, bottom nav ---------- */
  function manifestLangText(value) {
    if (!value) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value !== 'object') return '';
    if (value[currentLang]) return String(value[currentLang]).trim();
    if (currentLang === 'zh_TW' && value.zh_CN) return String(value.zh_CN).trim();
    return String(value.zh_CN || value.en_US || '').trim();
  }
  var appInfoOverlay = null;
  var appInfoManifest = null;
  var appInfoManifestPromise = null;
  function loadAppInfoManifest() {
    if (appInfoManifest) return Promise.resolve(appInfoManifest);
    if (!appInfoManifestPromise) {
      appInfoManifestPromise = fetch('manifest.json', { cache: 'no-store' }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then(function (data) {
        appInfoManifest = data && typeof data === 'object' ? data : {};
        return appInfoManifest;
      }).catch(function () { appInfoManifest = {}; return appInfoManifest; });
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
    bindOverlayDismiss(overlay, closeAppInfo);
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
    if (market.acknowledgements) appInfoRow(dl, t('appInfoAcknowledgements'), market.acknowledgements);
    panel.appendChild(dl);
    content.appendChild(panel);
    var descCol = document.createElement('div');
    descCol.className = 'eth-app-info-desc-col';
    var descTitle = document.createElement('h4');
    descTitle.textContent = t('appInfoIntro');
    descCol.appendChild(descTitle);
    var desc = document.createElement('p');
    desc.className = 'eth-app-info-desc-text';
    desc.textContent = manifestLangText(market.description) || manifestLangText(market.summary) || t('appInfoFallbackDesc');
    descCol.appendChild(desc);
    content.appendChild(descCol);
  }
  function openAppInfo() {
    var overlay = ensureAppInfoOverlay();
    renderAppInfo();
    overlay.hidden = false;
    loadAppInfoManifest().then(function () { if (appInfoOverlay && !appInfoOverlay.hidden) renderAppInfo(); });
    var focusBtn = overlay.querySelector('.eth-app-info-close');
    if (focusBtn && focusBtn.focus) { try { focusBtn.focus(); } catch (_) {} }
  }
  function closeAppInfo() { if (appInfoOverlay) appInfoOverlay.hidden = true; }

  function helpDismissKey() { return 'eth_app_tip_dismissed:' + location.pathname; }
  function isHelpDismissed() { try { return localStorage.getItem(helpDismissKey()) === '1'; } catch (_) { return false; } }
  function setHelpDismissed(dismissed) {
    try {
      if (dismissed) localStorage.setItem(helpDismissKey(), '1');
      else localStorage.removeItem(helpDismissKey());
    } catch (_) {}
  }
  function initHelp() {
    if (els.appTip && isHelpDismissed()) els.appTip.hidden = true;
    function hideHelp() { if (els.appTip) els.appTip.hidden = true; setHelpDismissed(true); }
    function toggleHelp() {
      if (!els.appTip) return;
      var show = !!els.appTip.hidden;
      els.appTip.hidden = !show;
      setHelpDismissed(!show);
    }
    if (els.appTipClose) els.appTipClose.addEventListener('click', hideHelp);
    if (els.helpBtn) els.helpBtn.addEventListener('click', toggleHelp);
  }
  function goHome() {
    if (standalone) return;
    try { window.parent.postMessage({ type: 'eth-open-page', page: 'home' }, PARENT_ORIGIN); } catch (_) {}
  }
  function initHeaderBack() {
    if (!els.pageTitleRow || !els.headerBackBtn) return;
    if (standalone) { els.headerBackBtn.style.display = 'none'; return; }
    els.pageTitleRow.classList.add('is-back-home');
    els.pageTitleRow.addEventListener('click', function (event) {
      var target = event.target;
      if (target && target.closest && target.closest('.eth-page-header-back, .caf-header-icon, .eth-page-header-title')) goHome();
    });
  }
  function initOpenBrowserLink() {
    var openBtn = els.openBrowserBtn;
    if (!openBtn) return;
    if (standalone) { openBtn.style.display = 'none'; return; }
    if (!bridge || typeof bridge.standaloneLaunch !== 'function') return;
    openBtn.removeAttribute('href');
    var pluginId = (document.body && document.body.getAttribute('data-plugin-id')) || '';
    var launchExpiresAt = 0;
    var launchReady = false;
    var refreshing = null;
    function isFresh() { return launchReady && launchExpiresAt > Math.floor(Date.now() / 1000) + 15; }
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
      refreshing = bridge.standaloneLaunch(pluginId).then(function (data) { refreshing = null; return apply(data); }, function () { refreshing = null; launchReady = false; openBtn.removeAttribute('href'); return ''; });
      return refreshing;
    }
    refresh();
    setInterval(refresh, 120000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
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

  var NAV_ITEMS = [
    { key: 'navCard', icon: 'eth-icon-ble', blocks: ['cardPanel'] },
    { key: 'navPages', icon: 'eth-icon-box', blocks: ['pagesPanel'] },
    { key: 'navConfig', icon: 'eth-icon-setup', blocks: ['configPanel'] },
    { key: 'navLog', icon: 'eth-icon-document', blocks: ['logPanel'] }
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
      node.style.display = show ? '' : 'none';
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
    img.onerror = function () { if (img.parentNode !== btn) return; img.remove(); fallbackIcon.style.display = ''; };
    img.src = url;
    btn.appendChild(img);
  }
  function initBottomNav() {
    var nav = els.bottomNav;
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

  function applyTheme(theme) {
    document.body.setAttribute('data-theme', String(theme || 'light').toLowerCase() === 'dark' ? 'dark' : 'light');
  }
  function applyI18n() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    var langAttr = currentLang === 'zh_TW' ? 'zh-TW' : (currentLang === 'en_US' ? 'en' : 'zh-CN');
    document.documentElement.setAttribute('lang', langAttr);
    document.title = t('pageTitle');
    if (els.helpBtn) {
      var helpLabel = t('helpBtn');
      els.helpBtn.setAttribute('title', helpLabel);
      els.helpBtn.setAttribute('aria-label', helpLabel);
    }
    if (els.appInfoBtn) {
      var infoLabel = t('appInfoBtn');
      els.appInfoBtn.setAttribute('title', infoLabel);
      els.appInfoBtn.setAttribute('aria-label', infoLabel);
    }
    if (els.openBrowserBtn) {
      var openLabel = t('openInBrowser');
      els.openBrowserBtn.setAttribute('title', openLabel);
      els.openBrowserBtn.setAttribute('aria-label', openLabel);
      if (standalone) els.openBrowserBtn.style.display = 'none';
    }
    if (els.headerBackBtn) {
      var backLabel = t('backHome');
      els.headerBackBtn.setAttribute('title', backLabel);
      els.headerBackBtn.setAttribute('aria-label', backLabel);
    }
    if (els.appTip) els.appTip.setAttribute('aria-label', t('helpTitle'));
    if (els.appTipClose) els.appTipClose.setAttribute('aria-label', t('closeHelp'));
    renderHelpText();
    if (dialogState) renderDialog();
    if (appInfoOverlay && !appInfoOverlay.hidden) renderAppInfo();
    renderCard();
    renderPages();
    if (state.statusKey) setStatus(state.statusKey, state.statusLevel, state.statusArgs);
    renderBottomNavTexts();
    renderFooter();
  }

  function initLog() {
    if (els.logCopy) els.logCopy.addEventListener('click', async function () {
      var text = els.log ? els.log.textContent : '';
      try {
        await navigator.clipboard.writeText(text);
        setStatus('copied', 'ok');
      } catch (_) {
        try {
          var area = document.createElement('textarea');
          area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
          document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
          setStatus('copied', 'ok');
        } catch (e) { setStatus('copyFailed', 'error'); }
      }
    });
    if (els.logClear) els.logClear.addEventListener('click', function () { if (els.log) els.log.innerHTML = ''; });
  }

  function bind() {
    window.__AF_AFTER_LANG = function () {
      if (typeof window.ethGetLang === 'function') currentLang = normalizeLang(window.ethGetLang());
      applyI18n();
    };
    if (els.scan) els.scan.addEventListener('click', primaryAction);
    if (els.clear) els.clear.addEventListener('click', clearData);
    if (els.importBtn) els.importBtn.addEventListener('click', chooseImportSource);
    if (els.exportBtn) els.exportBtn.addEventListener('click', exportFile);
    if (els.file) els.file.addEventListener('change', function () {
      importFile(els.file.files && els.file.files[0]);
      els.file.value = '';
    });
    if (els.resetBtn) els.resetBtn.addEventListener('click', resetCounter);
    if (els.appInfoBtn) els.appInfoBtn.addEventListener('click', openAppInfo);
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
        applyPushedContext(data.state);
      }
    });
    window.addEventListener('focus', function () { if (!standalone) void refreshContext().then(syncConnectionState); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !standalone) void refreshContext().then(syncConnectionState);
    });
    window.addEventListener('pagehide', function () { restoreMode(); });
    initBottomNav();
    initHeaderBack();
    initHelp();
    initOpenBrowserLink();
    initLog();
  }

  async function boot() {
    bind();
    applyTheme('light');
    applyI18n();
    if (standalone) await initStandaloneFramework();
    else {
      await refreshContext();
      syncConnectionState();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { void boot(); });
  else void boot();
})();
