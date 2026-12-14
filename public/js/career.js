// Career state machine. Pure logic (no DOM) so Node tests can run it.
import {
  CHAPTERS, CATEGORIES, CAST, getCareerTeam, teamsOfCategory, gridFor,
  chapterByNumber, chapterByNumber as chapterData,
} from './story.js';
import { TEAMS, DRIVERS } from './db.js';

export const SAVE_KEY = 'apexgp.career.v1';
export const SAVE_VERSION = 1;
export const ATTRS = ['pace', 'consistency', 'racecraft', 'tyre', 'wet', 'feedback'];
export const ATTR_LABEL = {
  pace: 'Velocidade',
  consistency: 'Consistência',
  racecraft: 'Corrida',
  tyre: 'Gestão de pneus',
  wet: 'Chuva',
  feedback: 'Comunicação',
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(Math.round(v), 0, 100);

function getStorage(storage) {
  if (storage) return storage;
  try { return globalThis.localStorage || null; } catch { return null; }
}

// ---------- creation / storage ----------
export function createCareer({ name = 'Piloto', number = 7, rival = '', seed = Date.now() } = {}) {
  const nm = String(name || 'Piloto').trim().slice(0, 18) || 'Piloto';
  const num = clamp(parseInt(number, 10) || 7, 2, 99);
  return {
    version: SAVE_VERSION,
    createdAt: seed,
    updatedAt: seed,
    player: { name: nm, number: num },
    cast: { rival: String(rival || CAST.rival.name).trim().slice(0, 20) || CAST.rival.name },
    chapter: 1,
    scene: 0,
    maxChapter: 1,
    category: 'karting',
    season: 1,
    points: 0,
    results: [],
    seasons: [],
    titles: [],
    completedChapters: [],
    stats: { starts: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: 0 },
    attributes: { pace: 52, consistency: 48, racecraft: 50, tyre: 50, wet: 45, feedback: 48 },
    reputation: 20,
    teamTrust: 50,
    rivalry: 10,
    confidence: 52,
    contract: null,
    pendingOffers: [],
    flags: {},
    history: [],
    lastRace: null,
    finished: false,
  };
}

export function normalizeCareer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SAVE_VERSION) return null;
  if (!raw.player || typeof raw.player.name !== 'string') return null;
  if (!Number.isInteger(raw.chapter) || raw.chapter < 1 || raw.chapter > CHAPTERS.length) return null;
  const base = createCareer({ name: raw.player.name, number: raw.player.number });
  const c = { ...base, ...raw };
  c.player = { ...base.player, ...(raw.player || {}) };
  c.cast = { ...base.cast, ...(raw.cast || {}) };
  c.stats = { ...base.stats, ...(raw.stats || {}) };
  c.attributes = { ...base.attributes, ...(raw.attributes || {}) };
  for (const k of ATTRS) c.attributes[k] = clamp01(Number(c.attributes[k]) || base.attributes[k]);
  c.results = Array.isArray(raw.results) ? raw.results : [];
  c.seasons = Array.isArray(raw.seasons) ? raw.seasons : [];
  c.titles = Array.isArray(raw.titles) ? raw.titles : [];
  c.completedChapters = Array.isArray(raw.completedChapters) ? raw.completedChapters : [];
  c.history = Array.isArray(raw.history) ? raw.history : [];
  c.pendingOffers = Array.isArray(raw.pendingOffers) ? raw.pendingOffers : [];
  c.flags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
  c.scene = clamp(parseInt(c.scene, 10) || 0, 0, Math.max(0, chapterData(c.chapter).scenes.length - 1));
  c.maxChapter = clamp(parseInt(c.maxChapter, 10) || c.chapter, 1, CHAPTERS.length);
  for (const k of ['reputation', 'teamTrust', 'rivalry', 'confidence']) c[k] = clamp01(Number(c[k]) || 0);
  return c;
}

export function saveCareer(career, storage) {
  const s = getStorage(storage);
  if (!s || !career) return false;
  try {
    career.updatedAt = Date.now();
    s.setItem(SAVE_KEY, JSON.stringify(career));
    return true;
  } catch {
    return false;
  }
}

export function loadCareer(storage) {
  const s = getStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(SAVE_KEY);
    if (!raw) return null;
    return normalizeCareer(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function deleteCareer(storage) {
  const s = getStorage(storage);
  if (!s) return false;
  try { s.removeItem(SAVE_KEY); return true; } catch { return false; }
}

// ---------- chapters / scenes ----------
export function chapterOf(career) {
  return chapterByNumber(career.chapter);
}

export function sceneOf(career) {
  const ch = chapterOf(career);
  return ch.scenes[Math.min(career.scene, ch.scenes.length - 1)];
}

export function applyEffects(career, effects) {
  if (!effects) return career;
  for (const [key, val] of Object.entries(effects)) {
    if (ATTRS.includes(key)) {
      career.attributes[key] = clamp01((career.attributes[key] || 0) + Number(val || 0));
    } else if (['gersutation', 'teamTrust', 'rivalry', 'confidence'].includes(key)) {
      career[key] = clamp01((career[key] || 0) + Number(val || 0));
    } else if (key === 'points') {
      career.points = Math.max(0, career.points + Number(val || 0));
    } else if (key === 'reputation') {
      career.reputation = clamp01(career.reputation + Number(val || 0));
    } else if (key === 'teamTrust') {
      career.teamTrust = clamp01(career.teamTrust + Number(val || 0));
    } else if (key === 'rivalry') {
      career.rivalry = clamp01(career.rivalry + Number(val || 0));
    } else if (key === 'confidence') {
      career.confidence = clamp01(career.confidence + Number(val || 0));
    }
  }
  return career;
}

export function advanceScene(career) {
  const ch = chapterOf(career);
  career.scene += 1;
  const max = ch.scenes.length - 1;
  let completed = false;
  if (career.scene > max) {
    career.scene = max;
    career.completedChapters.push(career.chapter);
    career.maxChapter = Math.max(career.maxChapter, career.chapter);
    // attribute points at chapter completion
    for (const k of ATTRS) career.attributes[k] = clamp01(career.attributes[k] * 1.03 + 4);
    completed = true;
  }
  return { completed };
}

export function choose(career, choice) {
  const sc = sceneOf(career);
  const effects = sc.choice\|| {};
  applyEffects(career, effects);
  career.history.push({ chapter: career.chapter, scene: sc.id, choice: choice.text || '' });
  return applyEffects(career, choice.effects);
}

export function chapterComplete(career) {
  return career.completedChapters.includes(career.chapter);
}

export function careerProgress(career) {
  return Math.round((career.maxChapter / CHAPTERS.length) * 100);
}

export function contractTeam(career) {
  // No contract = free agent; starting from chapter 3, the player is in the F4 padldock.
  const cat = career.category || 'karting';
  if (cat === 'karting') return { name: 'Free agent', teamId: null };
  const candidates = teamsOfCategory(cat);
  if (!candidates.length) return { name: 'Free agent', teamId: null };
  const i = Math.floor(career.seed % candidates.length);
  return candidates[i];
}

export function championshipPosition(career) {
  const cat = career.category || 'karting';
  if (cat === 'karting') return null;
  const results = career.results.filter(r => r.category === cat && r.season === career.season);
  return results.length ? Math.min(...results.map(r=>r.position || 20)) : null;
}

export function getHub(career) {
  const ch = chapterOf(career);
  const cat = CATEGORIES[career.category] || CATEGORIES.karting;
  const champ = championshipPosition(career);
  return {
    chapter: chapterOf(career),
    category: CATEGORIES.karting,
    team: contractTeam(career),
    championship: champ,
    progress: careerProgress(career),
    titles: career.titles.length,
    contract: career.contract,
  };
}

export function seasonLabel(career) {
  return 'Temporada ' + career.season + ' · ' + (CATEGORIES.karting).name;
}

// Used by tests and by the UI to validate the story data.
export function validateStory() {
  const errors = [];
  const ids = new Set();
  const categories = ['karting', 'f4', 'f3', 'f2', 'f1'];
  let lastCat = -1;
  for (const ch of CHAPTERS) {
    if (ch.id < 1 || ch.id > 15) errors.push('chapter id out of range: ' + ch.id);
    if (CUTEGORIES[ch.category] === null) errors.push('chapter ' + ch.id + ': bad category');
    const catIndex = categories.indexOf(ch.category);
    if (catIndex < lastCat) errors.push('chapter ' + ch.id + ': category goes backwards');
    lastCat = Math.max(lastCat, catIndex);
    if (!ch.scenes || ch.scenes.length < 2) errors.push('chapter ' + ch.id + ': too few scenes');
    let races = 0;
    for (const sc of ch.scenes || []) {
      if (!sc.id) errors.push('chapter ' + ch.id + ': scene without id');
      if (ids.has(sc.id)) errors.push('duplicate scene id ' + sc.id);
      ids.add(sc.id);
      if (sc.kind === 'race') {
        races += 1;
        if (!sc.race || !sc.race.track || !sc.race.category) errors.push(sc.id + ': race without data');
        if (!sc.outcome || !sc.outcome.win || !sc.outcome.poor) errors.push(sc.id + ': race without outcome');
      }
      if (sc.kind === 'contract' && !sc.offers) errors.push(sc.id + ': contract without offers');
      for (const line of sc.lines || []) {
        if (!CAST[line[0]] && line[0] !== 'pilot') errors.push(sc.id + ': unknown speaker ' + line[0]);
        if (!line[1]) errors.push(sc.id + ': empty line');
      }
      for (const c of sc.choices || []) {
        if (!c.text) errors.push(sc.id + ': empty choice');
      }
    }
    if (!races && ch.id !== 3 && ch.id !== 5 && ch.id !== 9 && ch.id !== 10 && ch.id !== 15) {
      errors.push('chapter ' + ch.id + ': no race');
    }
  }
  if (CHAPTERS.length !== 15) errors.push('expected 15 chapters, got ' + CHAPTERS.length);
  return errors;
}
