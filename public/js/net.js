// Online client: rooms over Socket.IO, server-authoritative snapshots.
import { COMPOUNDS, clamp } from './sim.js';
import { rampSteer } from './steer.js';
import { buildTrack } from './track.js';
import { getTrack, getDriver, getTeam } from './db.js';
import { GamepadInput } from './gamepad.js';

const COMP_ORDER = ['soft', 'medium', 'hard', 'inter', 'wet'];

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.io) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

export class Net {
  constructor(opts) {
    this.opts = opts;
    this.socket = null;
    this.room = null;
    this.id = null;
    this.race = null;
  }

  async connect() {
    if (this.socket && this.socket.connected) return this.socket;
    try {
      await loadScript('/socket.io/socket.io.js');
    } catch {
      this.opts.onError && this.opts.onError('Servidor online indisponível neste host.');
      throw new Error('no socket.io');
    }
    this.socket = window.io({ transports: ['websocket', 'polling'], reconnectionAttempts: 3 });
    this.id = this.socket.id;
    this.socket.on('connect', () => { this.id = this.socket.id; });
    this.socket.on('room', (r) => {
      this.room = r;
      this.opts.onRoom && this.opts.onRoom(r);
    });
    this.socket.on('err', (m) => this.opts.onError && this.opts.onError(m));
    this.socket.on('snap', (s) => { if (this.race) this.race.push(s); });
    this.socket.on('start', (cfg) => this.begin(cfg));
    this.socket.on('end', (res) => { if (this.race) this.race.finish(res); });
    await new Promise((resolve) => {
      if (this.socket.connected) return resolve();
      this.socket.once('connect', resolve);
      setTimeout(resolve, 4000);
    });
    return this.socket;
  }

  async createRoom(payload) {
    try {
      await this.connect();
    } catch { return; }
    const p = {
      ...payload,
      teamId: getTeam(payload.team ? payload.team.id : 'mcl').id,
      driverId: payload.driver ? payload.driver.id : 'nor',
    };
    this.socket.emit('create', p);
  }

  async joinRoom(code, payload) {
    try {
      await this.connect();
    } catch { return; }
    this.socket.emit('join', {
      code,
      nick: payload.nick,
      teamId: payload.team ? payload.team.id : 'mcl',
      driverId: payload.driver ? payload.driver.id : 'nor',
    });
  }

  ready() {
    if (this.socket) this.socket.emit('ready');
  }

  setLaps(n) {
    if (this.socket) this.socket.emit('laps', n);
  }

  startRace() {
    if (this.socket) this.socket.emit('start');
    else this.opts.onError && this.opts.onError('Não conectado.');
  }

  leave() {
    if (this.race) { this.race.stop(); this.race = null; }
    if (this.socket) { this.socket.emit('leave'); this.socket.disconnect(); this.socket = null; }
    this.room = null;
    this.opts.onRoom && this.opts.onRoom(null);
  }

  begin(cfg) {
    this.opts.onStart && this.opts.onStart(cfg);
    const track = buildTrack(getTrack(cfg.trackId));
    this.opts.renderer.setTrack(track);
    const cars = cfg.cars.map((c) => {
      const driver = getDriver(c.driverId);
      const team = getTeam(c.teamId);
      return {
        driver: driver || { code: c.code || '???', name: c.nick, bonus: 'tyres', num: 0 },
        team,
        compound: COMPOUNDS.medium,
        wear: 0, ers: 1, gear: 1, rpm: 4000,
        x: 0, y: 0, ang: 0, vx: 0, vy: 0,
        lap: 0, place: 1, dist: 0, best: null, penalty: 0,
        finished: false, pit: { state: 'none' },
        drsOn: false, drsOk: false, lat: 0, s: 0, idx: 0,
      };
    });
    this.race = new OnlineRace({
      socket: this.socket,
      renderer: this.opts.renderer,
      hud: this.opts.hud,
      settings: this.opts.settings,
      track,
      laps: cfg.laps,
      cars,
      meIndex: cfg.cars.findIndex((c) => c.id === this.socket.id),
      onEnd: this.opts.onEnd,
      net: this,
    });
    this.race.start();
  }
}

class OnlineRace {
  constructor(o) {
    Object.assign(this, o);
    this.running = false;
    this.keys = {};
    this.steer = 0;
    this.last = 0;
    this.lastSend = 0;
    this.padState = null;
    this.padDrs = false;
    this.pad = new GamepadInput({
      onConnect: (name) => this.hud.toast(name + ' conectado', 'ok'),
      onDisconnect: () => this.hud.toast('Controle desconectado', 'warn'),
    });
    this.smooth = 1;
    this.stateLabel = 'countdown';
    this.countdown = 3;
    this.hud.buildBoard(this.cars);
    this.hud.show(true);
    this.hud.message('', '');
    this.player = this.cars[this.meIndex] || this.cars[0];
    this.renderer.snapCamera(this.player);
    this._down = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      this.keys[k] = true;
      if (k === 'escape') this.quit();
    };
    this._up = (e) => { this.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', this._down);
    window.addEventListener('keyup', this._up);
    this.hud.el.center.style.opacity = '1';
  }

  start() {
    this.running = true;
    this.last = performance.now();
    document.getElementById('hud').hidden = false;
    this.loop(this.last);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this._down);
    window.removeEventListener('keyup', this._up);
  }

  loop(ts) {
    this.raf = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.player = this.cars[this.meIndex] || this.player;
    if (this.running && this.player && !this.player.finished) {
      const cars = this.cars;
      const k = this.keys;
      const pad = this.padState;
      const steerT = (k['arrowleft'] || k['a'] ? -1 : 0) + (k['arrowright'] || k['e'] ? 1 : 0);
      if (steerT === 0 && pad && pad.steer !== 0) steerT = pad.steer;
      this.player.steer += (steerT * 0.28 - this.player.steer) * 4 * dt;
      const draw = this.player.steer * 0.05;
      this.player.ang += draw;
      this.player.vx += Math.cos(this.player.ang) * this.player.compound.top * 0.0016 * dt;
      this.player.vy += Math.sin(this.player.ang) * this.player.compound.top * 0.0016 * dt;
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      const ds = Math.hyp(this.player.vx, this.player.vy);
      this.player.raceDist = (this.player.raceDist || 0) + ds * dt;
      const da = this.player.ang - this.raceMove.ang;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      this.player.ang += da * 0.08;
    }
    this.sendInput(ts);
    this.renderer.updateCamera(this.player, 1 / 60);
    this.renderer.draw({ cars: this.cars, player: this.player, wetness: this.wetness || 0 });
    const label = this.stateLabel === 'racing' ? 'Seco' : 'Luzes';
    this.hud.update({
      cars: this.cars,
      player: this.player,
      track: this.track,
      raceTime: this.raceTime || 0,
      laps: this.laps,
      weatherLabel: label,
      renderer: this.renderer,
    });
  }

  quit() {
    if (this.race) this.race.stop();
    window.location.href = '/';
  }

  destroy() {
    this.stop();
    if (this.pad) this.pad.destroy();
    this.race = null;
  }
}
