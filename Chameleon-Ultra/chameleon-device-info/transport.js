(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ChameleonStandaloneTransport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var SOF = 0x11;
  var MAX_LEN = 4096;
  var BLE_CHUNK = 20;
  var NUS = {
    service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    rx: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
    tx: '6e400003-b5a3-f393-e0a9-e50e24dcca9e'
  };

  function makeError(code, message, cause) {
    var error = new Error(message || code || 'DEVICE_ERROR');
    error.code = code || 'DEVICE_ERROR';
    if (cause) error.cause = cause;
    return error;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function lrc(bytes) {
    var sum = 0;
    for (var i = 0; i < bytes.length; i++) sum = (sum + bytes[i]) & 0xff;
    return (0x100 - sum) & 0xff;
  }

  function readU16BE(bytes, offset) {
    return ((bytes[offset] << 8) | bytes[offset + 1]) & 0xffff;
  }

  function writeU16BE(bytes, offset, value) {
    bytes[offset] = (value >>> 8) & 0xff;
    bytes[offset + 1] = value & 0xff;
  }

  function encodeFrame(cmd, data, status) {
    data = data || new Uint8Array(0);
    status = status || 0;
    if (data.length > MAX_LEN) throw makeError('DEVICE_PROTOCOL', 'payload too large');
    var out = new Uint8Array(10 + data.length);
    out[0] = SOF;
    out[1] = lrc(out.subarray(0, 1));
    writeU16BE(out, 2, cmd);
    writeU16BE(out, 4, status);
    writeU16BE(out, 6, data.length);
    out[8] = lrc(out.subarray(0, 8));
    out.set(data, 9);
    out[9 + data.length] = lrc(data);
    return out;
  }

  function FrameParser(onFrame) {
    this.onFrame = onFrame;
    this.buf = new Uint8Array(0);
  }
  FrameParser.prototype.push = function (chunk) {
    if (!chunk || !chunk.length) return;
    var merged = new Uint8Array(this.buf.length + chunk.length);
    merged.set(this.buf, 0);
    merged.set(chunk, this.buf.length);
    this.buf = merged;
    for (;;) {
      if (this.buf.length === 0) return;
      if (this.buf[0] !== SOF) {
        var next = this.buf.indexOf(SOF);
        if (next < 0) { this.buf = new Uint8Array(0); return; }
        this.buf = this.buf.slice(next);
      }
      if (this.buf.length < 10) return;
      if (this.buf[1] !== lrc(this.buf.subarray(0, 1))) { this.buf = this.buf.slice(1); continue; }
      var len = readU16BE(this.buf, 6);
      if (len > MAX_LEN) { this.buf = this.buf.slice(1); continue; }
      if (this.buf[8] !== lrc(this.buf.subarray(0, 8))) { this.buf = this.buf.slice(1); continue; }
      var total = 10 + len;
      if (this.buf.length < total) return;
      if (this.buf[total - 1] !== lrc(this.buf.subarray(9, 9 + len))) { this.buf = this.buf.slice(1); continue; }
      var cmd = readU16BE(this.buf, 2);
      var status = readU16BE(this.buf, 4);
      var data = this.buf.slice(9, 9 + len);
      this.buf = this.buf.slice(total);
      this.onFrame({ cmd: cmd, status: status, data: data });
    }
  };

  function toBytes(value) {
    if (value == null) return new Uint8Array(0);
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (Array.isArray(value)) return new Uint8Array(value);
    if (value.buffer) return new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength);
    return new Uint8Array(0);
  }

  function supportedModes() {
    var out = [];
    try {
      if (root.navigator && root.navigator.bluetooth) out.push('ble');
      if (root.navigator && root.navigator.serial) out.push('cdc');
    } catch (_) {}
    return out;
  }

  function ChameleonTransport() {
    var self = this;
    this.kind = '';
    this._connected = false;
    this._closing = false;
    this._pending = null;
    this._queue = Promise.resolve();
    this._ble = null;
    this._serial = null;
    this._stateListeners = [];
    this._parser = new FrameParser(function (frame) { self._onFrame(frame); });
    this._onBleDisconnected = function () {
      if (self._closing || !self._ble) return;
      self._handleDrop('BLE disconnected');
    };
    this._onSerialDisconnected = function (event) {
      if (self._closing || !self._serial) return;
      var target = event && (event.target || event.port);
      if (!target || target === self._serial.port) self._handleDrop('USB disconnected');
    };
  }

  ChameleonTransport.prototype.isConnected = function () { return this._connected; };
  ChameleonTransport.prototype.transport = function () { return this.kind; };
  ChameleonTransport.prototype.supportedModes = supportedModes;

  ChameleonTransport.prototype.onStateChange = function (fn) {
    if (typeof fn !== 'function') return function () {};
    this._stateListeners.push(fn);
    var self = this;
    return function () {
      var idx = self._stateListeners.indexOf(fn);
      if (idx >= 0) self._stateListeners.splice(idx, 1);
    };
  };

  ChameleonTransport.prototype._emitState = function () {
    var state = { connected: this._connected, transport: this.kind };
    this._stateListeners.slice().forEach(function (fn) {
      try { fn(state); } catch (_) {}
    });
  };

  ChameleonTransport.prototype._onBytes = function (bytes) {
    try { this._parser.push(toBytes(bytes)); } catch (_) {}
  };

  ChameleonTransport.prototype._onFrame = function (frame) {
    var pending = this._pending;
    if (!pending || pending.cmd !== frame.cmd) return;
    clearTimeout(pending.timer);
    this._pending = null;
    if (frame.status === 0x00 || frame.status === 0x68) {
      pending.resolve({ status: frame.status, data: frame.data });
      return;
    }
    pending.reject(makeError('DEVICE_STATUS', 'command ' + frame.cmd + ' failed status=0x' + frame.status.toString(16)));
  };

  ChameleonTransport.prototype._failPending = function (error) {
    var pending = this._pending;
    if (!pending) return;
    this._pending = null;
    clearTimeout(pending.timer);
    pending.reject(error);
  };

  ChameleonTransport.prototype._write = function (bytes) {
    if (this.kind === 'ble' && this._ble) return this._writeBle(bytes);
    if (this.kind === 'cdc' && this._serial) return this._writeSerial(bytes);
    return Promise.reject(makeError('DEVICE_DISCONNECTED', 'device disconnected'));
  };

  ChameleonTransport.prototype._writeBle = async function (bytes) {
    var ble = this._ble;
    if (!ble || !ble.rx) throw makeError('DEVICE_DISCONNECTED', 'BLE channel unavailable');
    for (var offset = 0; offset < bytes.length; offset += BLE_CHUNK) {
      var chunk = bytes.subarray(offset, Math.min(offset + BLE_CHUNK, bytes.length));
      var written = false;
      var lastError = null;
      for (var attempt = 0; attempt < 2 && !written; attempt++) {
        try {
          if (typeof ble.rx.writeValueWithResponse === 'function') await ble.rx.writeValueWithResponse(chunk);
          else if (typeof ble.rx.writeValueWithoutResponse === 'function') await ble.rx.writeValueWithoutResponse(chunk);
          else await ble.rx.writeValue(chunk);
          written = true;
        } catch (error) {
          lastError = error;
          if (attempt === 0) await sleep(120);
        }
      }
      if (!written) throw makeError('DEVICE_CONNECT_FAILED', 'BLE write failed: ' + ((lastError && lastError.message) || lastError || 'unknown'), lastError);
    }
  };

  ChameleonTransport.prototype._writeSerial = async function (bytes) {
    var serial = this._serial;
    if (!serial || !serial.port || !serial.port.writable) throw makeError('DEVICE_DISCONNECTED', 'USB write channel unavailable');
    var writer = serial.port.writable.getWriter();
    try { await writer.write(bytes); } finally { writer.releaseLock(); }
  };

  ChameleonTransport.prototype._connectBle = async function () {
    var nav = root.navigator;
    if (!nav || !nav.bluetooth) throw makeError('DEVICE_UNSUPPORTED', 'Web Bluetooth is not supported');
    var self = this;
    var device = await nav.bluetooth.requestDevice({
      filters: [{ namePrefix: 'Chameleon' }, { services: [NUS.service] }],
      optionalServices: [NUS.service]
    });
    var lastError = null;
    var activeTx = null;
    var activeHandler = null;
    for (var attempt = 0; attempt < 2; attempt++) {
      var server = null;
      try {
        if (device.gatt.connected) {
          try { device.gatt.disconnect(); } catch (_) {}
          await sleep(150);
        }
        server = await device.gatt.connect();
        if (!device.gatt.connected) throw new Error('GATT Server is disconnected');
        var service = await server.getPrimaryService(NUS.service);
        var rx = await service.getCharacteristic(NUS.rx);
        var tx = await service.getCharacteristic(NUS.tx);
        var handler = function (event) {
          var value = event && event.target && event.target.value;
          if (!value) return;
          self._onBytes(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
        };
        activeTx = tx;
        activeHandler = handler;
        tx.addEventListener('characteristicvaluechanged', handler);
        await tx.startNotifications();
        this._ble = { device: device, rx: rx, tx: tx, notifyHandler: handler };
        device.addEventListener('gattserverdisconnected', this._onBleDisconnected);
        this.kind = 'ble';
        this._parser = new FrameParser(function (frame) { self._onFrame(frame); });
        this._connected = true;
        return;
      } catch (error) {
        lastError = error;
        if (activeTx && activeHandler) {
          try { activeTx.removeEventListener('characteristicvaluechanged', activeHandler); } catch (_) {}
          activeTx = null;
          activeHandler = null;
        }
        try { if (server && device.gatt.connected) device.gatt.disconnect(); } catch (_) {}
        var message = String((error && error.message) || error);
        if (attempt === 0 && /gatt|disconnect|network|not connected/i.test(message)) {
          await sleep(250);
          continue;
        }
        break;
      }
    }
    throw makeError('DEVICE_CONNECT_FAILED', 'BLE connect failed: ' + ((lastError && lastError.message) || lastError || 'unknown'), lastError);
  };

  ChameleonTransport.prototype._readSerialLoop = async function (serial) {
    var self = this;
    try {
      for (;;) {
        var result = await serial.reader.read();
        if (result.done) break;
        if (result.value && result.value.length) self._onBytes(result.value);
        if (serial.closing) break;
      }
      if (!serial.closing && !self._closing && self._serial === serial) self._handleDrop('USB disconnected');
    } catch (error) {
      if (!serial.closing && !self._closing) self._handleDrop((error && error.message) || 'USB read failed');
    }
  };

  ChameleonTransport.prototype._connectSerial = async function () {
    var nav = root.navigator;
    if (!nav || !nav.serial) throw makeError('DEVICE_UNSUPPORTED', 'Web Serial is not supported');
    var port = await nav.serial.requestPort({
      filters: [{ usbVendorId: 0x6868, usbProductId: 0x8686 }]
    });
    await port.open({ baudRate: 115200 });
    try {
      if (typeof port.setSignals === 'function') await port.setSignals({ dataTerminalReady: true, requestToSend: true });
    } catch (_) {}
    while (!port.readable) await sleep(20);
    var reader = port.readable.getReader();
    var self = this;
    this._serial = { port: port, reader: reader, closing: false };
    this.kind = 'cdc';
    this._parser = new FrameParser(function (frame) { self._onFrame(frame); });
    try {
      if (nav.serial.addEventListener) nav.serial.addEventListener('disconnect', this._onSerialDisconnected);
    } catch (_) {}
    this._connected = true;
    void this._readSerialLoop(this._serial);
  };

  ChameleonTransport.prototype.connect = async function (mode) {
    if (this._connected) return;
    if (mode !== 'ble' && mode !== 'cdc') throw makeError('DEVICE_PROTOCOL', 'unsupported transport');
    this._closing = false;
    try {
      if (mode === 'ble') await this._connectBle();
      else await this._connectSerial();
    } catch (error) {
      this._connected = false;
      this.kind = '';
      this._ble = null;
      this._serial = null;
      if (error && (error.name === 'NotFoundError' || error.name === 'AbortError')) {
        throw makeError('CONNECT_CANCELLED', 'connection cancelled', error);
      }
      if (error && !error.code) error.code = 'DEVICE_CONNECT_FAILED';
      throw error;
    }
    this._emitState();
  };

  ChameleonTransport.prototype._handleDrop = function (reason) {
    this._failPending(makeError('DEVICE_DISCONNECTED', reason || 'device disconnected'));
    if (!this._connected && !this._ble && !this._serial) return;
    this._connected = false;
    this.kind = '';
    this._cleanupLinks();
    this._emitState();
  };

  ChameleonTransport.prototype._cleanupLinks = function () {
    var ble = this._ble;
    var serial = this._serial;
    this._ble = null;
    this._serial = null;
    if (ble) {
      try { ble.tx.removeEventListener('characteristicvaluechanged', ble.notifyHandler); } catch (_) {}
      try { ble.device.removeEventListener('gattserverdisconnected', this._onBleDisconnected); } catch (_) {}
      try { if (ble.device.gatt.connected) ble.device.gatt.disconnect(); } catch (_) {}
    }
    if (serial) {
      serial.closing = true;
      try {
        if (root.navigator && root.navigator.serial && root.navigator.serial.removeEventListener) {
          root.navigator.serial.removeEventListener('disconnect', this._onSerialDisconnected);
        }
      } catch (_) {}
      var reader = serial.reader;
      var port = serial.port;
      Promise.resolve().then(function () {
        try { return reader.cancel(); } catch (_) { return null; }
      }).catch(function () {}).then(function () {
        try { reader.releaseLock(); } catch (_) {}
        try { return port.close(); } catch (_) { return null; }
      }).catch(function () {});
    }
  };

  ChameleonTransport.prototype.disconnect = async function () {
    var self = this;
    this._closing = true;
    this._failPending(makeError('DEVICE_DISCONNECTED', 'device disconnected'));
    var wasConnected = this._connected || !!this._ble || !!this._serial;
    this._connected = false;
    this.kind = '';
    this._cleanupLinks();
    this._parser = new FrameParser(function (frame) { self._onFrame(frame); });
    this._closing = false;
    if (wasConnected) this._emitState();
  };

  ChameleonTransport.prototype.request = function (cmd, data, timeoutMs) {
    var self = this;
    var run = function () {
      if (!self._connected) return Promise.reject(makeError('DEVICE_NOT_CONNECTED', 'device not connected'));
      return new Promise(function (resolve, reject) {
        if (self._pending) {
          reject(makeError('DEVICE_OPERATION_IN_PROGRESS', 'duplicate command'));
          return;
        }
        var frame;
        try {
          frame = encodeFrame(cmd, toBytes(data));
        } catch (error) {
          reject(error);
          return;
        }
        var limit = Math.max(100, Number(timeoutMs) || 3000);
        var timer = setTimeout(function () {
          if (self._pending && self._pending.cmd === cmd) {
            self._pending = null;
            reject(makeError('DEVICE_TIMEOUT', 'command ' + cmd + ' timeout'));
          }
        }, limit);
        self._pending = { cmd: cmd, resolve: resolve, reject: reject, timer: timer };
        self._write(frame).catch(function (error) {
          if (self._pending && self._pending.cmd === cmd) {
            clearTimeout(self._pending.timer);
            self._pending = null;
            reject(error);
          }
        });
      });
    };
    var next = this._queue.then(run, run);
    this._queue = next.catch(function () {});
    return next;
  };

  return {
    create: function () { return new ChameleonTransport(); },
    supportedModes: supportedModes,
    encodeFrame: encodeFrame,
    FrameParser: FrameParser,
    lrc: lrc,
    NUS: NUS
  };
});
