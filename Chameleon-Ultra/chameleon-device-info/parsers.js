/* SPDX-License-Identifier: AGPL-3.0-only */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ChameleonInfoParsers = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CAPABILITY_NAMES = {
    2000: 'hf14a_scan',
    2001: 'mf1_detect_support',
    2002: 'mf1_detect_prng',
    2003: 'mf1_static_nested',
    2004: 'mf1_darkside',
    2005: 'mf1_nt_distance',
    2006: 'mf1_nested',
    2007: 'mf1_auth',
    2008: 'mf1_read',
    2009: 'mf1_write',
    2010: 'hf14a_raw',
    2011: 'mf1_value_block',
    2012: 'mf1_key_check_sectors',
    2013: 'mf1_hardnested',
    2014: 'mf1_enc_nested',
    2015: 'mf1_key_check_block',
    2017: 'hf14a_auth_trace',
    2018: 'mf0_ulc_auth',
    2019: 'mf0_ulc_read',
    2020: 'hf14a_sniff',
    2021: 'mf0_ulc_write',
    2022: 'mf0_ulc_set_key',
    3000: 'em410x_scan',
    3001: 'em410x_write',
    3002: 'hidprox_scan',
    3003: 'hidprox_write',
    3016: 'lf_t55xx_write',
    4000: 'mf1_emu_write',
    4001: 'hf14a_anti_coll',
    4004: 'mf1_detection_enable',
    4005: 'mf1_detection_count',
    4006: 'mf1_detection_log',
    4007: 'mf1_detection_get',
    4008: 'mf1_emu_read',
    6010: 'hf14a_4_debug_counters'
  };

  var TYPE_NAMES = {
    100: 'EM410x', 101: 'EM410x-16', 102: 'EM410x-32', 103: 'EM410x-64', 104: 'EM410x Electra',
    150: 'PAC / Stanley', 170: 'Viking', 180: 'Jablotron', 200: 'HID Prox', 201: 'ioProx',
    310: 'IDTECK', 1000: 'MIFARE Mini', 1001: 'MIFARE 1K', 1002: 'MIFARE 2K', 1003: 'MIFARE 4K',
    1100: 'NTAG213', 1101: 'NTAG215', 1102: 'NTAG216', 1103: 'MF0ICU1', 1104: 'MF0ICU2',
    1105: 'MF0UL11', 1106: 'MF0UL21', 1107: 'NTAG210', 1108: 'NTAG212',
    3000: 'ISO14443-4', 3001: 'SEOS'
  };

  var ANIMATION_NAMES = { 0: 'full', 1: 'minimal', 2: 'none', 3: 'symmetric' };
  var BUTTON_ACTIONS = { 0: 'disabled', 1: 'next', 2: 'prev', 3: 'clone', 4: 'battery', 5: 'fieldGen' };

  function bytesOf(value) {
    if (value instanceof Uint8Array) return value;
    if (Array.isArray(value)) return new Uint8Array(value);
    if (value && value.buffer) return new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength);
    return new Uint8Array(0);
  }

  function readU16BE(bytes, offset) {
    return ((bytes[offset] << 8) | bytes[offset + 1]) & 0xffff;
  }

  function hex(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out.toUpperCase();
  }

  function text(bytes) {
    var raw = bytesOf(bytes);
    try {
      if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(raw).replace(/\0+$/, '').trim();
    } catch (_) {}
    var out = '';
    for (var i = 0; i < raw.length; i++) out += String.fromCharCode(raw[i]);
    return out.replace(/\0+$/, '').trim();
  }

  function parseVersion(bytes) {
    var b = bytesOf(bytes);
    if (b.length < 2) throw new Error('invalid version payload');
    return b[0] + '.' + b[1];
  }

  function parseGitVersion(bytes) {
    return text(bytes);
  }

  function parseModel(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid model payload');
    return b[0] === 0 ? 'ultra' : (b[0] === 1 ? 'lite' : 'unknown');
  }

  function parseChipId(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid chip id payload');
    return hex(b);
  }

  function parseDeviceAddress(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid address payload');
    var h = hex(b);
    if (b.length === 6) return h.match(/../g).join(':');
    return h;
  }

  function parseMode(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid mode payload');
    return b[0] === 1 ? 'reader' : 'tag';
  }

  function parseActiveSlot(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid active slot payload');
    return b[0] + 1;
  }

  function parseBattery(bytes) {
    var b = bytesOf(bytes);
    if (b.length < 3) throw new Error('invalid battery payload');
    return { voltageMv: readU16BE(b, 0), level: b[2] };
  }

  function parseByteInt(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid byte payload');
    return b[0];
  }

  function parseThreshold(bytes) {
    var b = bytesOf(bytes);
    if (b.length < 2) throw new Error('invalid threshold payload');
    return readU16BE(b, 0);
  }

  function parseBool(bytes) {
    var b = bytesOf(bytes);
    if (!b.length) throw new Error('invalid boolean payload');
    return b[0] === 1;
  }

  function parseAnimation(bytes) {
    var value = parseByteInt(bytes);
    return { code: value, name: ANIMATION_NAMES[value] || 'unknown' };
  }

  function parseButtonAction(bytes) {
    var value = parseByteInt(bytes);
    return { code: value, name: BUTTON_ACTIONS[value] || 'unknown' };
  }

  function parseCapabilities(bytes) {
    var b = bytesOf(bytes);
    var list = [];
    for (var i = 0; i + 1 < b.length; i += 2) {
      var id = readU16BE(b, i);
      list.push({ id: id, name: CAPABILITY_NAMES[id] || ('cap_' + id) });
    }
    return list;
  }

  function parseSlotInfo(bytes) {
    var b = bytesOf(bytes);
    if (b.length < 32) throw new Error('invalid slot info payload');
    var slots = [];
    for (var slot = 0; slot < 8; slot++) {
      var off = slot * 4;
      var hfType = readU16BE(b, off);
      var lfType = readU16BE(b, off + 2);
      slots.push({
        slot: slot + 1,
        hfType: hfType,
        lfType: lfType,
        hfName: hfType ? (TYPE_NAMES[hfType] || ('Type ' + hfType)) : '',
        lfName: lfType ? (TYPE_NAMES[lfType] || ('Type ' + lfType)) : ''
      });
    }
    return slots;
  }

  function parseEnabledSlots(bytes) {
    var b = bytesOf(bytes);
    if (b.length < 16) throw new Error('invalid enabled slots payload');
    var slots = [];
    for (var slot = 0; slot < 8; slot++) {
      var off = slot * 2;
      slots.push({ slot: slot + 1, hf: b[off] === 1, lf: b[off + 1] === 1 });
    }
    return slots;
  }

  function parseSlotNicks(bytes) {
    var b = bytesOf(bytes);
    var names = [];
    var off = 0;
    for (var i = 0; i < 16; i++) {
      if (off >= b.length) { names.push(''); continue; }
      var len = b[off++];
      var end = Math.min(off + len, b.length);
      names.push(len ? text(b.slice(off, end)) : '');
      off = end;
    }
    return names;
  }

  function rawHex(bytes) {
    return hex(bytesOf(bytes));
  }

  function typeName(id) {
    return id ? (TYPE_NAMES[id] || ('Type ' + id)) : '';
  }

  return {
    CAPABILITY_NAMES: CAPABILITY_NAMES,
    TYPE_NAMES: TYPE_NAMES,
    ANIMATION_NAMES: ANIMATION_NAMES,
    BUTTON_ACTIONS: BUTTON_ACTIONS,
    bytesOf: bytesOf,
    hex: hex,
    text: text,
    parseVersion: parseVersion,
    parseGitVersion: parseGitVersion,
    parseModel: parseModel,
    parseChipId: parseChipId,
    parseDeviceAddress: parseDeviceAddress,
    parseMode: parseMode,
    parseActiveSlot: parseActiveSlot,
    parseBattery: parseBattery,
    parseByteInt: parseByteInt,
    parseThreshold: parseThreshold,
    parseBool: parseBool,
    parseAnimation: parseAnimation,
    parseButtonAction: parseButtonAction,
    parseCapabilities: parseCapabilities,
    parseSlotInfo: parseSlotInfo,
    parseEnabledSlots: parseEnabledSlots,
    parseSlotNicks: parseSlotNicks,
    rawHex: rawHex,
    typeName: typeName
  };
});
