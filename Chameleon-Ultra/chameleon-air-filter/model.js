/* SPDX-License-Identifier: AGPL-3.0-only */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AirFilterModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOTAL_PAGES = 45;
  var IDLE_PAGES = { 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1, 27: 1, 28: 1, 29: 1, 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1 };
  var KNOWN_PRODUCTS = ['AP11', 'JDA0', 'JD26'];

  function hex(bytes) {
    return Array.from(bytes || []).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').toUpperCase();
  }
  function ascii(bytes) {
    var out = '';
    Array.from(bytes || []).forEach(function (b) {
      if (b >= 0x20 && b <= 0x7e) out += String.fromCharCode(b);
    });
    return out;
  }
  function u32le(bytes) {
    return (((bytes[0] | 0) | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24)) >>> 0);
  }
  function isZeroPage(pg) {
    if (!pg) return true;
    for (var i = 0; i < pg.length; i++) if (pg[i] !== 0) return false;
    return true;
  }

  /* SHA-1（纯 JS，FIPS 180-4），仅用于 Xiaomi 滤芯 UID 派生密码。 */
  function sha1(input) {
    var msg = input instanceof Uint8Array ? input : new Uint8Array(input || []);
    var len = msg.length;
    var bitLen = len * 8;
    var padded = new Uint8Array((((len + 8) >> 6) + 1) << 6);
    padded.set(msg);
    padded[len] = 0x80;
    var hi = Math.floor(bitLen / 4294967296);
    var lo = bitLen >>> 0;
    var p = padded.length - 8;
    padded[p] = (hi >>> 24) & 0xff;
    padded[p + 1] = (hi >>> 16) & 0xff;
    padded[p + 2] = (hi >>> 8) & 0xff;
    padded[p + 3] = hi & 0xff;
    padded[p + 4] = (lo >>> 24) & 0xff;
    padded[p + 5] = (lo >>> 16) & 0xff;
    padded[p + 6] = (lo >>> 8) & 0xff;
    padded[p + 7] = lo & 0xff;
    var h0 = 0x67452301;
    var h1 = 0xefcdab89;
    var h2 = 0x98badcfe;
    var h3 = 0x10325476;
    var h4 = 0xc3d2e1f0;
    var w = new Array(80);
    for (var offset = 0; offset < padded.length; offset += 64) {
      var t;
      for (t = 0; t < 16; t++) {
        var i = offset + t * 4;
        w[t] = ((padded[i] << 24) | (padded[i + 1] << 16) | (padded[i + 2] << 8) | padded[i + 3]) | 0;
      }
      for (t = 16; t < 80; t++) {
        var x = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16];
        w[t] = (x << 1) | (x >>> 31);
      }
      var a = h0, b = h1, c = h2, d = h3, e = h4;
      for (t = 0; t < 80; t++) {
        var f, k;
        if (t < 20) { f = (b & c) | ((~b) & d); k = 0x5a827999; }
        else if (t < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        var temp = ((((a << 5) | (a >>> 27)) + f + e + k + w[t]) | 0);
        e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = temp;
      }
      h0 = (h0 + a) | 0;
      h1 = (h1 + b) | 0;
      h2 = (h2 + c) | 0;
      h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0;
    }
    var out = new Uint8Array(20);
    [h0, h1, h2, h3, h4].forEach(function (value, idx) {
      var base = idx * 4;
      out[base] = (value >>> 24) & 0xff;
      out[base + 1] = (value >>> 16) & 0xff;
      out[base + 2] = (value >>> 8) & 0xff;
      out[base + 3] = value & 0xff;
    });
    return out;
  }

  /* 密码完全由 7 字节 UID 派生：SHA1(UID) 取 h[h[0]%20]、h[(h[0]+5)%20]、h[(h[0]+13)%20]、h[(h[0]+17)%20]。 */
  function derivePassword(uid) {
    if (!uid || uid.length !== 7) return null;
    var h = sha1(uid);
    return new Uint8Array([
      h[h[0] % 20],
      h[(h[0] + 5) % 20],
      h[(h[0] + 13) % 20],
      h[(h[0] + 17) % 20]
    ]);
  }

  function ntagName(version) {
    if (!version || version.length < 8 || version[2] !== 0x04) return '';
    if (version[6] === 0x0f) return 'NTAG213';
    if (version[6] === 0x11) return 'NTAG215';
    if (version[6] === 0x13) return 'NTAG216';
    return '';
  }

  function parse(pages) {
    if (!pages || pages.length < TOTAL_PAGES) return null;
    var p4 = pages[4], p5 = pages[5], p6 = pages[6], p7 = pages[7], p8 = pages[8];
    if (!p4 || !p5 || !p6 || !p7 || !p8) return null;
    var productCode = ascii(p4.slice(2, 4)) + ascii(p5.slice(2, 4));
    var cfg0 = pages[41], cfg1 = pages[42];
    var access = cfg1 ? cfg1[0] : null;
    var usageCount = u32le(p8);
    return {
      productCode: productCode,
      productKnown: KNOWN_PRODUCTS.indexOf(productCode.toUpperCase()) >= 0,
      timestampHex: hex(p6),
      serialHex: hex(p7),
      usageCount: usageCount,
      usageHex: hex(p8),
      isNew: usageCount === 0,
      auth0: cfg0 ? cfg0[3] : null,
      access: access,
      prot: access == null ? null : ((access & 0x80) ? 1 : 0),
      cfglck: access == null ? null : !!(access & 0x40),
      authlim: access == null ? null : ((access >> 3) & 0x07),
      pwdPageHex: pages[43] ? hex(pages[43]) : '',
      packPageHex: pages[44] ? hex(pages[44]) : ''
    };
  }

  /* 页 43/PWD 为只写页（READ 通常回读 00h）；非零时与 UID 派生值做算法自证。 */
  function pwdCheck(derivedHex, pwdPageHex) {
    var value = String(pwdPageHex || '').toUpperCase();
    if (!value || /^0+$/.test(value)) return 'blank';
    return value === String(derivedHex || '').toUpperCase() ? 'match' : 'mismatch';
  }

  /* 页 43/44 为只写页，READ/FAST_READ 恒回读 00h；导出镜像时用 UID 派生密码与认证返回的 PACK 补齐，便于回灌模拟。 */
  function fillWriteOnlyExport(bytes, derived, packHex) {
    var out = { pwd: false, pack: false };
    if (!bytes || bytes.length < TOTAL_PAGES * 4) return out;
    var pwdOffset = 43 * 4;
    if (derived && derived.length === 4
      && bytes[pwdOffset] === 0 && bytes[pwdOffset + 1] === 0 && bytes[pwdOffset + 2] === 0 && bytes[pwdOffset + 3] === 0) {
      for (var i = 0; i < 4; i++) bytes[pwdOffset + i] = derived[i];
      out.pwd = true;
    }
    var pack = String(packHex || '').toUpperCase();
    var packOffset = 44 * 4;
    if (/^[0-9A-F]{4}$/.test(pack) && bytes[packOffset] === 0 && bytes[packOffset + 1] === 0) {
      bytes[packOffset] = parseInt(pack.slice(0, 2), 16);
      bytes[packOffset + 1] = parseInt(pack.slice(2, 4), 16);
      out.pack = true;
    }
    return out;
  }

  function describe(pages, page) {
    if (!pages || !pages[page]) return null;
    var pg = pages[page];
    var val = function (from, to) { return hex(pg.slice(from == null ? 0 : from, to == null ? pg.length : to)); };
    if (page === 0) return { key: 'noteUid0', params: { uid: val(0, 3), bcc0: hex([pg[3]]) } };
    if (page === 1) return { key: 'noteUid1', params: { uid: val() } };
    if (page === 2) {
      return { key: 'noteP2', params: { bcc1: hex([pg[0]]), internal: val(1, 2), l0: hex([pg[2]]), l1: hex([pg[3]]) } };
    }
    if (page === 3) return { key: 'noteCc', params: { value: val() } };
    if (page === 4) return { key: 'noteProductA', params: { ascii: ascii(pg.slice(2, 4)) || '??', value: val() } };
    if (page === 5) return { key: 'noteProductB', params: { ascii: ascii(pg.slice(2, 4)) || '??', value: val() } };
    if (page === 6) return { key: 'noteTimestamp', params: { value: val() } };
    if (page === 7) return { key: 'noteSerial', params: { value: val() } };
    if (page === 8) {
      var count = u32le(pg);
      return { key: 'noteUsage', params: { count: count, hex: val() } };
    }
    if (IDLE_PAGES[page] && isZeroPage(pg)) return { key: 'noteUnused', params: {} };
    if (page === 41) return { key: 'noteCfg0', params: { value: val(), auth0: String(pg[3]) } };
    if (page === 42) {
      var access = pg[0];
      return {
        key: 'noteCfg1',
        params: {
          value: val(), access: hex([access]),
          prot: (access & 0x80) ? '1' : '0',
          cfglck: (access & 0x40) ? '1' : '0',
          authlim: String((access >> 3) & 0x07)
        }
      };
    }
    if (page === 43) return { key: 'notePwd', params: {} };
    if (page === 44) return { key: 'notePack', params: {} };
    return null;
  }

  return {
    TOTAL_PAGES: TOTAL_PAGES,
    KNOWN_PRODUCTS: KNOWN_PRODUCTS,
    sha1: sha1,
    derivePassword: derivePassword,
    ntagName: ntagName,
    parse: parse,
    pwdCheck: pwdCheck,
    fillWriteOnlyExport: fillWriteOnlyExport,
    describe: describe,
    hex: hex
  };
});
