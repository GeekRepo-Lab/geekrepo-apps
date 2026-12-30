/* SPDX-License-Identifier: AGPL-3.0-only */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PcrGpInfoParsers = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function responseValue(res) {
    var payload = res && res.payload != null ? String(res.payload).trim() : '';
    if (payload) return payload;
    var code = res && res.code != null ? Number(res.code) : null;
    if (code === 120) return '0';
    if (code === 121) return '1';
    var statusText = res && res.statusText ? String(res.statusText).trim() : '';
    if (statusText && !/^(OK|OK WITH TEXT|FALSE|TRUE)$/i.test(statusText)) return statusText;
    if (/^FALSE$/i.test(statusText)) return '0';
    if (/^TRUE$/i.test(statusText)) return '1';
    return '';
  }

  function parseBanner(res) {
    var raw = responseValue(res);
    if (!raw) throw new Error('invalid firmware banner payload');
    var whole = /^([\s\S]*?)\s+compiled at\s+([\s\S]+)$/i.exec(raw);
    var model = whole ? whole[1].trim() : raw;
    var compiled = whole ? whole[2].trim() : '';
    var dateMatch = /([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})\s+(\d{2}:\d{2}:\d{2})/.exec(compiled);
    var firmware = dateMatch
      ? dateMatch[1] + ' ' + Number(dateMatch[2]) + ' ' + dateMatch[3] + ' ' + dateMatch[4]
      : compiled;
    return { model: model, firmware: firmware, compiledRaw: compiled, raw: raw };
  }

  function parseText(res) {
    var value = responseValue(res);
    if (!value) throw new Error('invalid text payload');
    return value;
  }

  function parseSlotNumber(res) {
    var value = parseText(res);
    var match = /\d+/.exec(value);
    if (!match) throw new Error('invalid slot payload');
    var n = Number(match[0]);
    if (!Number.isFinite(n) || n < 1 || n > 9) throw new Error('invalid slot payload');
    return n;
  }

  function parseGroupNumber(res) {
    var value = parseText(res);
    var match = /\d+/.exec(value);
    if (!match) throw new Error('invalid group payload');
    var n = Number(match[0]);
    if (!Number.isFinite(n) || n < 1 || n > 8) throw new Error('invalid group payload');
    return n;
  }

  function parseSize(res) {
    var value = parseText(res);
    if (/^\d+$/.test(value)) return Number(value);
    return value;
  }

  function parseUid(res) {
    var value = parseText(res).replace(/\s+/g, '').toUpperCase();
    if (!value || !/^[0-9A-F]+$/.test(value) || value.length % 2 !== 0) {
      throw new Error('invalid uid payload');
    }
    return value;
  }

  return {
    responseValue: responseValue,
    parseBanner: parseBanner,
    parseText: parseText,
    parseSlotNumber: parseSlotNumber,
    parseGroupNumber: parseGroupNumber,
    parseSize: parseSize,
    parseUid: parseUid
  };
});
