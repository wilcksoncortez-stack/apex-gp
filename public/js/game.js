// Race engine, input, HUD and loop.
import { buildTrack } from './track.js';
import {
  createCar, placeOnGrid, stepCar, aiDrive, updateStandings, resolveCollisions,
  requestPit, COMPOUNDS, clamp, formatTime, formatGap,
} from './sim.js';
import { DRIVERS, getDriver, getTeam } from './db.js';
import { GamepadInput } from './gamepad.js';
import { rampSteer } from './steer.js';
import { TeamRadio } from './radio.js';
import { bindWheel } from './touchwheel.js';

const $ = (id) => document.getElementById(id);
const COMPOUND_LETTER = { soft: 'S', medium: 'M', hard: 'H', inter: 'I', wet: 'W' };
const TEAM_KEY = {
  mer: 'mercedes', fer: 'ferrari', rbr: 'redbull', mcl: 'mclaren',
  vca: 'rb', alp: 'alpine', haa: 'haas', aud: 'audi', wil: 'williams',
  ast: 'aston', cad: 'cadillac',
};
const LOGOS = {
  ferrari: `<svg viewBox="0 0 24 24"><path fill="#f5c71a" d="M5 3h14v11c0 4.5-7 7.5-7 7.5S5 18.5 5 14V3z"/><path fill="#111827" d="M9.5 16.5l1.5-5 2.5-2.5 2 1-1.5 2.5 1 4h-5.5z"/></svg>`,
  mercedes: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="#d1d5db" stroke-width="1.5"/><path fill="#d1d5db" d="M12 2.8l1.6 7.8 7.2 5.2-8.8-2.2-8.8 2.2 7.2-5.2z"/></svg>`,
  redbull: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="#f5c71a"/><path fill="#dc2626" d="M2 13c3-3 6-3 9-1l-2 3c-3 0-5-1-7-2zm20 0c-3-3-6-3-9-1l2 3c3 0 5-1 7-2z"/></svg>`,
  mclaren: `<svg viewBox="0 0 24 24"><path fill="#ff8000" d="M3 16.5C8.5 10.5 15.5 8 21.5 9.5c-4.5 1.2-10 4.2-14.5 9-2 .9-3.3 0-4-2z"/></svg>`,
  williams: `<svg viewBox="0 0 24 24"><path fill="#ffffff" d="M2.5 7.5h3.2l2.1 5.6 3.1-5.6h2.6l2.1 5.6 3.1-5.6h2.8L16.8 17h-2.5l-2.1-5.1L9.3 17H6.8L2.5 7.5z"/></svg>`,
  rb: `<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2" fill="#ffffff"/><text x="12" y="13.5" text-anchor="middle" fill="#111827" font-size="7.5" font-weight="900">RB</text></svg>`,
  haas: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.8" fill="none" stroke="#dc2626" stroke-width="1.6"/><path fill="#dc2626" d="M8.2 7.5h2.3v3.4h3V7.5h2.3v9h-2.3v-3.5h-3v3.5H8.2v-9z"/></svg>`,
  aston: `<svg viewBox="0 0 24 24"><path fill="#d1d5db" d="M1.5 11.5c6-2.5 15-2.5 21 0-6 1.5-15 1.5-21 0zm4.5-2.2c3.5-1.2 8.5-1.2 12 0"/></svg>`,
  cadillac: `<svg viewBox="0 0 24 24"><path fill="#e5e7eb" d="M3 8.5h18v1.6H3V8.5zm2 3.2h14v1.6H5v-1.6zm3 3.2h8v1.6H8v-1.6z"/></svg>`,
  audi: `<svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.4"><circle cx="6.2" cy="12" r="3"/><circle cx="10" cy="12" r="3"/><circle cx="13.8" cy="12" r="3"/><circle cx="17.6" cy="12" r="3"/></svg>`,
  alpine: `<svg viewBox="0 0 24 24"><path fill="#0ea5e9" d="M12 5.5L3.5 18.5h4.3l4.2-6.8 4.2 6.8h4.3L12 5.5z"/><path fill="#0ea5e9" d="M6.5 14h11v1.8h-11z"/></svg>`,
};

export const RADIO_LANGS = {
  pt: 'Português', en: 'English', es: 'Español', fr: 'Français',
  it: 'Italiano', de: 'Deutsch', ja: '日本語',
};

export const RADIO_CLIPS = [
  {
    id: 'r1', driver: 'VER', team: 'rbr', time: 'Volta 12', audioUrl: 'https://livetiming.formula1.com/static/2026/2026-03-15_Australian_Grand_Prix/2026-03-15_Race/VER_1_20260315_153000.mp3',
    captions: {
      pt: 'Pneus estão bons, posso continuar mais duas voltas.',
      en: 'Tyres are good, I can go two more laps.',
      es: 'Los neumáticos están bien, puedo dar dos vueltas más.',
      fr: 'Les pneus sont bons, je peux faire deux tours de plus.',
      it: 'Le gomme vanno bene, posso fare altri due giri.',
      de: 'Die Reifen sind gut, ich kann noch zwei Runden fahren.',
      ja: 'タイヤは良い、あと2周行ける。',
    },
  },
  {
    id: 'r2', driver: 'HAM', team: 'fer', time: 'Volta 18', audioUrl: 'https://livetiming.formula1.com/static/2026/2026-03-15_Australian_Grand_Prix/2026-03-15_Race/HAM_2_20260315_154200.mp3',
    captions: {
      pt: 'Box, box! Vou entrar agora.',
      en: 'Box, box! Coming in now.',
      es: 'Box, box! Entro ahora.',
      fr: 'Box, box ! J\'entre maintenant.',
      it: 'Box, box! Entro ora.',
      de: 'Box, box! Komme jetzt rein.',
      ja: 'ボックス、ボックス！今入る。',
    },
  },
  {
    id: 'r3', driver: 'NOR', team: 'mcl', time: 'Volta 24', audioUrl: 'https://livetiming.formula1.com/static/2026/2026-03-15_Australian_Grand_Prix/2026-03-15_Race/NOR_3_20260315_155500.mp3',
    captions: {
      pt: 'Safety car na pista, cuidado com o delta.',
      en: 'Safety car on track, watch the delta.',
      es: 'Safety car en pista, cuidado con el delta.',
      fr: 'Safety car en piste, attention au delta.',
      it: 'Safety car in pista, attenzione al delta.',
      de: 'Safety Car auf der Strecke, auf das Delta achten.',
      ja: 'セーフティカーが出た、デルタに注意。',
    },
  },
  {
    id: 'r4', driver: 'LEC', team: 'fer', time: 'Volta 31', audioUrl: 'https://livetiming.formula1.com/static/2026/2026-03-15_Austr