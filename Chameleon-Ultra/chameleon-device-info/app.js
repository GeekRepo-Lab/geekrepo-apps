(function () {
  'use strict';

  var P = window.ChameleonInfoParsers;
  var bridge = window.EthsThirdParty;
  var PARENT_ORIGIN = 'https://lab.geekrepo.com';
  if (bridge) bridge.init({ parentOrigin: PARENT_ORIGIN, timeoutMs: 60000 });

  var I18N = {
    zh_CN: {
      pageTitle: '变色龙设备信息',
      pageSubtitle: '一页读取 Chameleon Ultra 设备信息（只读）',
      refresh: '刷新信息',
      copyJson: '复制 JSON',
      statusIdle: '等待读取',
      statusReading: '读取中',
      statusConnected: '已连接',
      statusDisconnected: '未连接',
      statusWrongDevice: '设备不匹配',
      statusError: '读取失败',
      readingHint: '正在读取设备信息',
      connectHint: '请先在控制端连接 Chameleon Ultra 设备，再点击刷新。',
      wrongDevice: '当前连接的不是 Chameleon Ultra 设备，请切换设备后重试。',
      notEmbedded: '请在控制端「功能组件 → 扩展组件」中打开本组件。',
      notInitialized: '桥接尚未初始化，请重新打开组件。',
      stateFailed: '读取连接状态失败',
      copied: '已复制 JSON 报告',
      copyFailed: '复制失败，请手动复制',
      readOnlyHint: '仅调用只读设备信息命令',
      basicTitle: '基本信息',
      settingsRaw: '设备设置原始数据（1034）',
      batteryTitle: '电量、按键与偏好',
      slotsTitle: '8 个槽位信息',
      slotsHint: '类型、启用状态与昵称',
      slotInfo: '槽位类型信息',
      enabledSlots: '槽位启用状态',
      slotNicks: '槽位昵称',
      capabilitiesTitle: '设备能力',
      capabilitiesSub: '共 {n} 项',
      errorsTitle: '读取异常',
      slotCol: '槽位',
      hfTypeCol: 'HF 类型',
      lfTypeCol: 'LF 类型',
      hfEnabledCol: 'HF 开启',
      lfEnabledCol: 'LF 开启',
      hfNickCol: 'HF 昵称',
      lfNickCol: 'LF 昵称',
      slotNumber: '槽位 {n}',
      appVersion: '固件版本',
      gitVersion: 'Git 版本',
      model: '型号',
      chipId: '芯片 ID',
      deviceAddress: '设备地址',
      mode: '当前模式',
      activeSlot: '活动槽位',
      battery: '电量（1025）',
      batteryEx: '电量扩展（1043）',
      animation: '动画模式',
      sleepTimeout: '休眠超时',
      longPressThreshold: '长按阈值',
      blePairing: 'BLE 配对',
      buttonAShort: 'A 键短按',
      buttonBShort: 'B 键短按',
      buttonALong: 'A 键长按',
      buttonBLong: 'B 键长按',
      modelUltra: 'Ultra',
      modelLite: 'Lite',
      modelUnknown: '未知型号',
      modeReader: '读卡器',
      modeTag: '模拟器',
      on: '开启',
      off: '关闭',
      seconds: '{n} 秒',
      ms: '{n} ms',
      batteryUnavailable: '未就绪 / USB',
      capsCount: '能力项',
      slotsEnabledCount: '启用槽位',
      anim_full: '完整动画',
      anim_minimal: '简约动画',
      anim_none: '无动画',
      anim_symmetric: '对称动画',
      action_disabled: '禁用',
      action_next: '向前',
      action_prev: '向后',
      action_clone: '克隆 UID',
      action_battery: '显示电量',
      action_fieldGen: '场检测',
      unknown: '未知'
    },
    zh_TW: {
      pageTitle: '變色龍裝置資訊',
      pageSubtitle: '一頁讀取 Chameleon Ultra 裝置資訊（唯讀）',
      refresh: '重新整理',
      copyJson: '複製 JSON',
      statusIdle: '等待讀取',
      statusReading: '讀取中',
      statusConnected: '已連線',
      statusDisconnected: '未連線',
      statusWrongDevice: '裝置不符',
      statusError: '讀取失敗',
      readingHint: '正在讀取裝置資訊',
      connectHint: '請先在控制端連線 Chameleon Ultra 裝置，再點重新整理。',
      wrongDevice: '目前連線的不是 Chameleon Ultra 裝置，請切換裝置後重試。',
      notEmbedded: '請在控制端「功能組件 → 擴充組件」中開啟本組件。',
      notInitialized: '橋接尚未初始化，請重新開啟組件。',
      stateFailed: '讀取連線狀態失敗',
      copied: '已複製 JSON 報告',
      copyFailed: '複製失敗，請手動複製',
      readOnlyHint: '僅呼叫唯讀裝置資訊命令',
      basicTitle: '基本資訊',
      settingsRaw: '裝置設定原始資料（1034）',
      batteryTitle: '電量、按鍵與偏好',
      slotsTitle: '8 個槽位資訊',
      slotsHint: '類型、啟用狀態與暱稱',
      slotInfo: '槽位類型資訊',
      enabledSlots: '槽位啟用狀態',
      slotNicks: '槽位暱稱',
      capabilitiesTitle: '裝置能力',
      capabilitiesSub: '共 {n} 項',
      errorsTitle: '讀取異常',
      slotCol: '槽位',
      hfTypeCol: 'HF 類型',
      lfTypeCol: 'LF 類型',
      hfEnabledCol: 'HF 開啟',
      lfEnabledCol: 'LF 開啟',
      hfNickCol: 'HF 暱稱',
      lfNickCol: 'LF 暱稱',
      slotNumber: '槽位 {n}',
      appVersion: '韌體版本',
      gitVersion: 'Git 版本',
      model: '型號',
      chipId: '晶片 ID',
      deviceAddress: '裝置位址',
      mode: '目前模式',
      activeSlot: '活動槽位',
      battery: '電量（1025）',
      batteryEx: '電量擴充（1043）',
      animation: '動畫模式',
      sleepTimeout: '休眠逾時',
      longPressThreshold: '長按閾值',
      blePairing: 'BLE 配對',
      buttonAShort: 'A 鍵短按',
      buttonBShort: 'B 鍵短按',
      buttonALong: 'A 鍵長按',
      buttonBLong: 'B 鍵長按',
      modelUltra: 'Ultra',
      modelLite: 'Lite',
      modelUnknown: '未知型號',
      modeReader: '讀卡器',
      modeTag: '模擬器',
      on: '開啟',
      off: '關閉',
      seconds: '{n} 秒',
      ms: '{n} ms',
      batteryUnavailable: '未就緒 / USB',
      capsCount: '能力項',
      slotsEnabledCount: '啟用槽位',
      anim_full: '完整動畫',
      anim_minimal: '簡約動畫',
      anim_none: '無動畫',
      anim_symmetric: '對稱動畫',
      action_disabled: '停用',
      action_next: '向前',
      action_prev: '向後',
      action_clone: '複製 UID',
      action_battery: '顯示電量',
      action_fieldGen: '場檢測',
      unknown: '未知'
    },
    en_US: {
      pageTitle: 'Chameleon Device Info',
      pageSubtitle: 'Read Chameleon Ultra device information on one page (read-only)',
      refresh: 'Refresh',
      copyJson: 'Copy JSON',
      statusIdle: 'Idle',
      statusReading: 'Reading',
      statusConnected: 'Connected',
      statusDisconnected: 'Disconnected',
      statusWrongDevice: 'Wrong device',
      statusError: 'Read failed',
      readingHint: 'Reading device information',
      connectHint: 'Connect a Chameleon Ultra in the controller first, then press Refresh.',
      wrongDevice: 'The connected device is not a Chameleon Ultra. Switch device and try again.',
      notEmbedded: 'Open this component in the controller under Components → Extensions.',
      notInitialized: 'Bridge is not initialized. Reopen the component.',
      stateFailed: 'Failed to read connection state',
      copied: 'JSON report copied',
      copyFailed: 'Copy failed; please copy manually',
      readOnlyHint: 'Read-only device information commands',
      basicTitle: 'Basic Information',
      settingsRaw: 'Raw device settings (1034)',
      batteryTitle: 'Battery, Buttons & Preferences',
      slotsTitle: 'Eight Slots',
      slotsHint: 'Type, enabled state and nickname',
      slotInfo: 'Slot type info',
      enabledSlots: 'Slot enabled state',
      slotNicks: 'Slot nicknames',
      capabilitiesTitle: 'Capabilities',
      capabilitiesSub: '{n} items',
      errorsTitle: 'Read Errors',
      slotCol: 'Slot',
      hfTypeCol: 'HF Type',
      lfTypeCol: 'LF Type',
      hfEnabledCol: 'HF On',
      lfEnabledCol: 'LF On',
      hfNickCol: 'HF Nick',
      lfNickCol: 'LF Nick',
      slotNumber: 'Slot {n}',
      appVersion: 'Firmware Version',
      gitVersion: 'Git Version',
      model: 'Model',
      chipId: 'Chip ID',
      deviceAddress: 'Device Address',
      mode: 'Current Mode',
      activeSlot: 'Active Slot',
      battery: 'Battery (1025)',
      batteryEx: 'Battery Extended (1043)',
      animation: 'Animation',
      sleepTimeout: 'Sleep Timeout',
      longPressThreshold: 'Long-press Threshold',
      blePairing: 'BLE Pairing',
      buttonAShort: 'Button A Short',
      buttonBShort: 'Button B Short',
      buttonALong: 'Button A Long',
      buttonBLong: 'Button B Long',
      modelUltra: 'Ultra',
      modelLite: 'Lite',
      modelUnknown: 'Unknown model',
      modeReader: 'Reader',
      modeTag: 'Emulator',
      on: 'On',
      off: 'Off',
      seconds: '{n} s',
      ms: '{n} ms',
      batteryUnavailable: 'Not ready / USB',
      capsCount: 'Capabilities',
      slotsEnabledCount: 'Slots enabled',
      anim_full: 'Full',
      anim_minimal: 'Minimal',
      anim_none: 'None',
      anim_symmetric: 'Symmetric',
      action_disabled: 'Disabled',
      action_next: 'Next',
      action_prev: 'Previous',
      action_clone: 'Clone UID',
      action_battery: 'Show Battery',
      action_fieldGen: 'Field Detect',
      unknown: 'Unknown'
    }
  };

  var TASKS = [
    { key: 'appVersion', id: 1000, group: 'basic', parse: P.parseVersion },
    { key: 'gitVersion', id: 1017, group: 'basic', parse: P.parseGitVersion },
    { key: 'model', id: 1033, group: 'basic', parse: P.parseModel },
    { key: 'chipId', id: 1011, group: 'basic', parse: P.parseChipId },
    { key: 'deviceAddress', id: 1012, group: 'basic', parse: P.parseDeviceAddress },
    { key: 'mode', id: 1002, group: 'basic', parse: P.parseMode },
    { key: 'activeSlot', id: 1018, group: 'basic', parse: P.parseActiveSlot },
    { key: 'deviceSettingsRaw', id: 1034, group: 'basic', parse: P.rawHex },
    { key: 'battery', id: 1025, group: 'battery', parse: P.parseBattery, timeout: 3000 },
    { key: 'batteryEx', id: 1043, group: 'battery', parse: P.parseBatteryEx || P.parseBattery, timeout: 2000 },
    { key: 'animation', id: 1016, group: 'battery', parse: P.parseAnimation },
    { key: 'sleepTimeout', id: 1039, group: 'battery', parse: P.parseByteInt },
    { key: 'longPressThreshold', id: 1041, group: 'battery', parse: P.parseThreshold },
    { key: 'blePairing', id: 1036, group: 'battery', parse: P.parseBool },
    { key: 'buttonAShort', id: 1026, payload: [0x41], group: 'battery', parse: P.parseButtonAction },
    { key: 'buttonBShort', id: 1026, payload: [0x42], group: 'battery', parse: P.parseButtonAction },
    { key: 'buttonALong', id: 1028, payload: [0x41], group: 'battery', parse: P.parseButtonAction },
    { key: 'buttonBLong', id: 1028, payload: [0x42], group: 'battery', parse: P.parseButtonAction },
    { key: 'slotInfo', id: 1019, group: 'slots', parse: P.parseSlotInfo },
    { key: 'enabledSlots', id: 1023, group: 'slots', parse: P.parseEnabledSlots },
    { key: 'slotNicks', id: 1038, group: 'slots', parse: P.parseSlotNicks },
    { key: 'capabilities', id: 1035, group: 'caps', parse: P.parseCapabilities }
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

  var lang = detectLang();
  var state = { busy: false, context: null, results: {}, errorKey: '', generatedAt: '', progress: '' };
  var refreshToken = 0;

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
    var dict = I18N[lang] || I18N.zh_CN;
    var out = dict[key] != null ? dict[key] : (I18N.zh_CN[key] != null ? I18N.zh_CN[key] : key);
    if (vars) {
      Object.keys(vars).forEach(function (name) {
        out = out.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
      });
    }
    return String(out);
  }
  function el(id) { return document.getElementById(id); }
  function errText(error) {
    if (!error) return 'ERROR';
    return error.message || error.code || String(error);
  }
  function applyTheme(theme) {
    var value = String(theme || 'light').toLowerCase() === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', value);
  }
  function applyStaticText() {
    document.title = t('pageTitle') + ' · Chameleon Device Info';
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    if (el('refreshBtn')) el('refreshBtn').disabled = state.busy;
    renderAll();
  }
  function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function rowHtml(label, value, mono) {
    var row = document.createElement('div');
    row.className = 'kv-row';
    var dt = document.createElement('dt');
    dt.textContent = label;
    var dd = document.createElement('dd');
    if (mono) dd.className = 'mono';
    dd.textContent = value == null || value === '' ? '—' : String(value);
    row.appendChild(dt);
    row.appendChild(dd);
    return row;
  }
  function formatModel(v) {
    if (v === 'ultra') return t('modelUltra');
    if (v === 'lite') return t('modelLite');
    return t('modelUnknown');
  }
  function formatMode(v) {
    return v === 'reader' ? t('modeReader') : t('modeTag');
  }
  function formatBool(v) { return v ? t('on') : t('off'); }
  function formatBattery(v) {
    if (!v || !v.voltageMv) return t('batteryUnavailable');
    var volts = (Number(v.voltageMv) / 1000).toFixed(2);
    return volts + ' V · ' + (v.level == null ? '—' : v.level + '%');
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
  function isConnected() {
    return !!(state.context && state.context.connected && state.context.profileId === 'chameleon');
  }
  function valueOf(key) {
    var r = state.results[key];
    return r && r.ok ? r.value : null;
  }
  function resultText(row) {
    var r = state.results[row.key];
    if (!r) return '—';
    if (!r.ok) return '—';
    try { return row.format ? row.format(r.value) : r.value; }
    catch (_) { return '—'; }
  }
  function renderStatus() {
    var pill = el('statusPill');
    if (!pill) return;
    var kind = '';
    var labelKey = 'statusIdle';
    if (state.busy) { labelKey = 'statusReading'; kind = 'is-warn'; }
    else if (state.errorKey) { labelKey = state.errorKey === 'notEmbedded' || state.errorKey === 'notInitialized' ? 'statusWrongDevice' : 'statusError'; kind = 'is-error'; }
    else if (state.context) {
      if (!state.context.connected) { labelKey = 'statusDisconnected'; kind = 'is-warn'; }
      else if (state.context.profileId !== 'chameleon') { labelKey = 'statusWrongDevice'; kind = 'is-warn'; }
      else { labelKey = 'statusConnected'; kind = 'is-ok'; }
    }
    pill.className = 'pill' + (kind ? ' ' + kind : '');
    pill.textContent = t(labelKey);
    var btn = el('refreshBtn');
    if (btn) btn.disabled = state.busy;
  }
  function renderMessage() {
    var box = el('message');
    if (!box) return;
    var text = '';
    var kind = '';
    if (state.busy) text = t('readingHint') + (state.progress ? ' ' + state.progress : '');
    else if (state.errorKey) {
      if (state.errorKey === 'notEmbedded' || state.errorKey === 'notInitialized') { text = t(state.errorKey); kind = 'is-warn'; }
      else { text = t('stateFailed') + (state.errorDetail ? ': ' + state.errorDetail : ''); kind = 'is-error'; }
    } else if (state.context && !state.context.connected) { text = t('connectHint'); kind = 'is-warn'; }
    else if (state.context && state.context.profileId !== 'chameleon') { text = t('wrongDevice'); kind = 'is-warn'; }
    box.hidden = !text;
    box.className = 'message' + (kind ? ' ' + kind : '');
    box.textContent = text;
  }
  function pickBattery() {
    var b = valueOf('battery');
    if (b && b.voltageMv) return b;
    var ex = valueOf('batteryEx');
    if (ex && ex.voltageMv) return ex;
    return b || ex;
  }
  function renderSummary() {
    var grid = el('summaryGrid');
    if (!grid) return;
    clearNode(grid);
    var caps = valueOf('capabilities');
    var enabled = valueOf('enabledSlots');
    var enabledCount = 0;
    if (Array.isArray(enabled)) enabled.forEach(function (slot) { if (slot && (slot.hf || slot.lf)) enabledCount++; });
    var cards = [
      { label: t('model'), value: resultText({ key: 'model', format: formatModel }) },
      { label: t('appVersion'), value: resultText({ key: 'appVersion' }) },
      { label: t('mode'), value: resultText({ key: 'mode', format: formatMode }) },
      { label: t('activeSlot'), value: state.results.activeSlot && state.results.activeSlot.ok ? t('slotNumber', { n: valueOf('activeSlot') }) : '—' },
      { label: t('battery'), value: pickBattery() ? formatBattery(pickBattery()) : '—' },
      { label: t('capsCount'), value: Array.isArray(caps) ? String(caps.length) : '—' },
      { label: t('slotsEnabledCount'), value: Array.isArray(enabled) ? String(enabledCount) : '—' }
    ];
    cards.forEach(function (item) {
      var box = document.createElement('div');
      box.className = 'stat';
      var label = document.createElement('div');
      label.className = 'stat-label';
      label.textContent = item.label;
      var value = document.createElement('div');
      value.className = 'stat-value' + (String(item.value).length > 12 ? ' is-small' : '');
      value.textContent = item.value;
      box.appendChild(label);
      box.appendChild(value);
      grid.appendChild(box);
    });
  }
  function renderKv(id, rows) {
    var box = el(id);
    if (!box) return;
    clearNode(box);
    rows.forEach(function (row) { box.appendChild(rowHtml(t(row.label), resultText(row), row.mono)); });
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
        empty.className = 'empty';
        empty.textContent = '—';
        box.appendChild(empty);
        return;
      }
      r.value.forEach(function (cap) {
        var tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = cap.name + ' (' + cap.id + ')';
        box.appendChild(tag);
      });
      return;
    }
    if (sub) sub.textContent = '—';
    var err = document.createElement('span');
    err.className = 'tag is-err';
    err.textContent = r && r.error ? r.error : '—';
    box.appendChild(err);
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
  function taskLabelKey(task) {
    return task.group === 'caps' ? 'capabilitiesTitle' : (task.key === 'deviceSettingsRaw' ? 'settingsRaw' : task.key);
  }
  function renderAll() {
    renderStatus();
    renderMessage();
    renderSummary();
    renderKv('basicKv', BASIC_ROWS);
    renderRawSettings();
    renderKv('batteryKv', BATTERY_ROWS);
    renderSlots();
    renderCapabilities();
    renderErrors();
  }

  function bytesOf(value) { return P.bytesOf(value); }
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
        renderMessage();
        try {
          var payload = task.payload ? new Uint8Array(task.payload) : new Uint8Array(0);
          var res = await bridge.call('chameleonultra:' + task.id, payload, { timeout: task.timeout || 3000 });
          var bytes = bytesOf(res && res.data);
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
      info[task.key] = { command: 'chameleonultra:' + task.id, ok: r.ok, value: r.value, error: r.error || undefined, rawHex: r.rawHex || undefined };
    });
    var payload = {
      generatedAt: state.generatedAt || new Date().toISOString(),
      state: state.context || null,
      info: info
    };
    var text = JSON.stringify(payload, null, 2);
    var done = function (ok) {
      var box = el('message');
      if (!box) return;
      box.hidden = false;
      box.className = 'message' + (ok ? '' : ' is-error');
      box.textContent = ok ? t('copied') : t('copyFailed');
      setTimeout(function () { if (box.textContent === t('copied') || box.textContent === t('copyFailed')) renderMessage(); }, 2200);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(copyFallback(text)); });
    } else {
      done(copyFallback(text));
    }
  }

  function bind() {
    var refreshBtn = el('refreshBtn');
    var copyBtn = el('copyBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { void refresh(); });
    if (copyBtn) copyBtn.addEventListener('click', copyJson);
    window.addEventListener('message', function (event) {
      var data = event.data || {};
      if (data.type === 'eth-theme') applyTheme(data.theme);
      if (data.type === 'eth-lang') { lang = normalizeLang(data.lang); applyStaticText(); }
    });
    applyTheme('light');
    applyStaticText();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { bind(); void refresh(); });
  else { bind(); void refresh(); }
})();
