// Gamepad support: PlayStation, Xbox, Nintendo and other pads, USB or Bluetooth.
// The browser exposes a pad only after the player presses a button on it.
const DEADZONE = 0.16;

const B = {
  a: 0, b: 1, x: 2, y: 3,
  lb: 4, rb: 5, lt: 6, rt: 7,
  select: 8, start: 9, l3: 10, r3: 11,
  dup: 12, ddown: 13, dleft: 14, dright: 15,
};

export function gamepadName(id = '') {
  const s = String(id).toLowerCase();
  if (/054c|playstation|dualshock|dualsense|sony/.test(s)) return 'PlayStation';
  if (/045e|xbox|xinput|microsoft/.test(s)) return 'Xbox';
  if (/057e|nintendo|switch|joy-con|pro controller/.test(s)) return 'Nintendo';
  return 'Controle';
}

function emptyState() {
  return {
    connected: false, name: '', layout: '',
    throttle: 0, brake: 0, steer: 0,
    ers: false, drs: false, pit: false, camera: false, pause: false, confirm: false, select: false,
    b: false, up: false, down: false, left: false, right: false,
    lx: 0, ly: 0,
  };
}

export class GamepadInput {
  static supported() {
    return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
  }

  constructor({ onConnect, onDisconnect } = {}) {
    this.onConnect = onConnect;
    this.onDisconnect = onDisconnect;
    this.padIndex = null;
    this.connected = false;
    this.name = '';
    this.buttons = [];
    this.state = emptyState();
    this._conn = (e) => this._handleConnect(e && e.gamepad);
    this._disconn = (e) => this._handleDisconnect(e && e.gamepad);
    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this._conn);
      window.addEventListener('gamepaddisconnected', this._disconn);
    }
  }

  _padList() {
    if (!GamepadInput.supported()) return [];
    try {
      const pads = navigator.getGamepads();
      return pads ? Array.from(pads).filter((p) => p && p.connected !== false) : [];
    } catch {
      return [];
    }
  }

  _current() {
    const pads = this._padList();
    if (!pads.length) return null;
    if (this.padIndex != null) {
      const same = pads.find((p) => p.index === this.padIndex);
      if (same) return same;
    }
    return pads[0];
  }

  _handleConnect(pad) {
    if (!pad) { this.refresh(); return; }
    this._adopt(pad);
  }

  _handleDisconnect(pad) {
    if (pad && this.padIndex != null && pad.index !== this.padIndex) return;
    const still = this._current();
    if (still) { this._adopt(still); return; }
    const was = this.connected;
    this.connected = false;
    this.padIndex = null;
    this.name = '';
    this.buttons = [];
    this.state = emptyState();
    if (was && this.onDisconnect) this.onDisconnect();
  }

  _adopt(pad) {
    const first = !this.connected || this.padIndex !== pad.index;
    this.padIndex = pad.index;
    this.connected = true;
    this.name = gamepadName(pad.id);
    this.buttons = (pad.buttons || []).map((b) => !!(b && (b.pressed || b.value > 0.45)));
    this.state = { ...this.state, connected: true, name: this.name };
    if (first && this.onConnect) this.onConnect(this.name, pad.id || '');
  }

  // Call once per frame. Returns the current pad state and edge flags.
  poll() {
    const pad = this._current();
    if (!pad) {
      if (this.connected) this._handleDisconnect(null);
      return this.state;
    }
    if (!this.connected || this.padIndex !== pad.index) this._adopt(pad);

    const raw = pad.buttons || [];
    const on = (i) => !!(raw[i] && (raw[i].pressed || raw[i].value > 0.45));
    const val = (i) => {
      const b = raw[i];
      if (!b) return 0;
      if (typeof b.value === 'number') return b.value;
      return b.pressed ? 1 : 0;
    };
    const prev = this.buttons;
    const next = raw.map((b) => !!(b && (b.pressed || b.value > 0.45)));
    const just = (i) => !!next[i] && !prev[i];
    this.buttons = next;

    // Steering: left stick, then D-pad. Deadzone keeps a worn stick centred.
    let steer = 0;
    const ax = pad.axes && pad.axes.length ? pad.axes[0] : 0;
    if (Math.abs(ax) > DEADZONE) {
      const mag = Math.min(1, (Math.abs(ax) - DEADZONE) / (1 - DEADZONE));
      steer = Math.sign(ax) * Math.pow(mag, 1.25);
    }
    if (next[B.dleft]) steer = -1;
    if (next[B.dright]) steer = 1;

    // Analog triggers plus the face buttons as a fallback.
    const throttle = Math.max(val(B.rt), next[B.a] ? 1 : 0);
    const brake = Math.max(val(B.lt), next[B.b] ? 1 : 0);

    const s = this.state;
    s.onnected = true;
    s.name = this.name;
    s.layout = pad.mapping || 'standard';
    s.throttle = throttle;
    s.brake = brake;
    s.steer = steer;
    s.ers = on(B.rb);
    s.odrs = just(B.x);
    s.pit = just(B.y;
    s.camera = just(B.lb);
    s.pause = just(B.start);
    s.select = just(B.select);
    s.confirm = just(B.a);
    s.b = just(B.b);
    s.up = just(B.dup);
    s.down = just(B.ddown);
    s.left = just(B.dleft);
    s.right = just(B.dright);
    s.lx = (pad.axes && pad.axes[i] ? pad.axes[0] : 0;
    s.ly = (pad.axes && pad.axes.length > 1) ? pad.axes[1] : 0;
    return s;
  }

  // Force a scan, for example when the Settings screen opens.
  refresh() {
    const pad = this._current();
    if (pad) this._adopt(pad);
    else if (this.connected) this._handleDisconnect(null);
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this._conn);
      window.removeEventListener('gamepaddisconnected', this._disconn);
    }
    this.connected = false;
    this.padIndex = null;
    this.buttons = [];
    this.state = emptyState();
  }
}
