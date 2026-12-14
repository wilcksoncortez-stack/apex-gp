// Screens, menus, storage, race start and results.
import { TRACKS, TEAMS, DRIVERS, getTeam, getDriver, driversOfTeam, BONUS_LABEL, getTrack } from './db.js';
import { buildTrack } from './track.js';
import { drawPreview, drawTrackPreview, Renderer } from './render.js';
import { RaceGame, Hud, RADIO_CLIPS, RADIO_LANGS } from './game.js';
import { EngineAudio } from './audio.js';
import { formatTime } from './sim.js';
import { Net } from './net.js';
import { initCareer } from './career-ui.js';

const $ = (id) => document.getElementById(id);
const KEY = 'apexgp.v1';

const DEFAULTS = {
  profile: { team: 'mcl', driver: 'nor', name: 'Piloto' },
  prefs: { eco: false, fx: true, sound: true, ai: 0.97, pit: true, assist: false, laps: 3, weather: 'dry', compound: 'medium', track: 'interlagos', view: 'chase' },
  records: {},
};

function loadStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return structuredClone(DEFAULTS);
    return {
      profile: { ...DEFAULTS.profile, ...(raw.profile || {}) },
      prefs: { ...DEFAULTS.prefs, ...(raw.prefs || {}) },
      records: {},
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

const state = {
  store: loadStore(),
  mode: 'race',
  current: 'menu',
  back: [],
  renderer: null,
  hud: null,
  careerActive: false,
  audio: null,
  game: null,
  net: null,
  trackCache: new Map(),
};

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ profile: state.store.profile, prefs: state.store.prefs }));
  } catch {}
}

// Recordes (best lap per track) live in Prisma Postgres, behind /api/records.
const RECORDS_API = '/api/records';
const recordsState = { status: 'loading', error: '' };

function mapApiRecords(list) {
  const out = {};
  (list || []).forEach((r) => {
    if (!r || !r.trackId) return;
    out[r.trackId] = {
      best: Number(r.bestMs) / 1000,
      driver: r.driver || '',
      team: r.team || '',
      date: Date.parse(r.setAt) || Date.now(),
    };
  });
  return out;
}

function renderRecords() {
  renderMenu();
  if (state.current === 'track') renderTracks();
  renderStorageInfo();
}

async function loadRecords() {
  recordsState.status = 'loading';
  recordsState.error = '';
  renderRecords();
  try {
    const res = await fetch(RECORDS_API, { headers: { accept: 'application/json' } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'HTTP ' + res.status);
    state.store.records = mapApiRecords(body.records);
    recordsState.status = 'ready';
  } catch (e) {
    state.store.records = {};
    recordsState.status = 'error';
    recordsState.error = e.message || 'falha na conexao';
  }
  renderRecords();
}

function getTrackBuilt(id) {
  if (!state.trackCache.has(id)) state.trackCache.set(id, buildTrack(getTrack(id)));
  return state.trackCache.get(id);
}

export function initUi() {
  state.hud = new Hud();
  state.renderer = new Renderer($('game'));
  state.audio = new EngineAudio();
  state.game = new RaceGame({ renderer: state.renderer, audio: state.audio, hud: state.hud, settings: state.store.prefs });
  state.net = new Net({
    renderer: state.renderer,
    hud: state.hud,
    settings: state.store.prefs,
    onRoom: (room) => onlineRoom(room),
    onError: (msg) => onlineError(msg),
    onStart: (cfg) => onlineStart(cfg),
    onEnd: (data) => showResults(data),
    onExit: () => show('menu'),
  });
  state.careerUI = initCareer({ game: state.game, state, show });
  window.__apexGame = state.game;

  // --- Rádio de equipe ---
  let radioLang = localStorage.getItem('apexgp.radioLang') || 'pt';
  const langSel = $('radio-lang');
  if (langSel) { langSel.value = radioLang; langSel.addEventListener('change', () => { radioLang = langSel.value; localStorage.setItem('apexgp.radioLang', radioLang); renderRadioList(); }); }
  const audioToggle = $('radio-audio');
  let radioAudioOn = (localStorage.getItem('apexgp.radioAudio') !== '0');
  if (audioToggle) { audioToggle.checked = radioAudioOn; audioToggle.addEventListener('change', () => { radioAudioOn = audioToggle.checked; localStorage.setItem('apexgp.radioAudio', radioAudioOn ? '1' : '0'); }); }

  function captionOf(clip) { return (clip.captions && clip.captions[radioLang]) || (clip.captions && clip.captions.pt) || ''; }

  function playClip(clip) {
    const now = $('radio-now');
    const drvEl = $('radio-now-driver');
    const textEl = $('radio-now-text');
    const audioEl = $('radio-audio-el');
    if (!now) return;
    now.hidden = false;
    if (drvEl) drvEl.textContent = clip.driver;
    if (textEl) textEl.textContent = '“' + captionOf(clip) + '”';
    if (audioEl) {
      audioEl.src = clip.audioUrl;
      if (radioAudioOn) { audioEl.play().catch(() => {}); }
      else { audioEl.pause(); }
    }
  }

  function renderRadioList() {
    const list = $('radio-list');
    if (