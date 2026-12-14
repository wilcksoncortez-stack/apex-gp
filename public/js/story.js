// Career story data: 15 chapters, cast, locations, categories and junior teams.
// Pure data: no DOM, so Node can import it for tests.
import { TEAMS, DRIVERS, getTrack } from './db.js';

// ---------- cast ----------
// Fictional people. Names can be changed by the player in the career setup.
export const CAST = {
  pilot: { name: 'Você', role: 'Piloto', suit: '#e10600', skin: '#c68b5f', hair: '#2a1a12' },
  familiar: { name: 'Familiar', role: 'Família', suit: '#5c6470', skin: '#b97a52', hair: '#3a3a3a' },
  academy: { name: 'Hélio Prado', role: 'Responsável da Academia', suit: '#232936', skin: '#d3a077', hair: '#6b6b6b' },
  coach: { name: 'Marta Vilela', role: 'Treinadora', suit: '#c94b2b', skin: '#e0b08a', hair: '#1b1b1b' },
  engineer: { name: 'Rui Bastos', role: 'Engenheiro de Corrida', suit: '#1c3f6e', skin: '#c98d63', hair: '#241a12' },
  principal: { name: 'Sofia Lemos', role: 'Chefe de Equipa', suit: '#2f6f5e', skin: '#e3b28c', hair: '#5a2c14' },
  director: { name: 'André Sá', role: 'Diretor Desportivo', suit: '#3b3b46', skin: '#b9835f', hair: '#202020' },
  rival: { name: 'Rafael Moura', role: 'Rival', suit: '#2456b8', skin: '#d6a179', hair: '#141414' },
  journalist: { name: 'Carla Nunes', role: 'Jornalista', suit: '#6b2c58', skin: '#e6b892', hair: '#3d2418' },
};

// ---------- locations ----------
// kind is the illustration used by the cinematic renderer.
export const LOCATIONS = {
  bedroom: { name: 'Quarto do piloto', kind: 'bedroom', time: '22:30', weather: 'rain', light: 'tv' },
  kitchen: { name: 'Cozinha', kind: 'kitchen', time: '07:10', weather: 'clear', light: 'morning' },
  kart: { name: 'Kartódromo', kind: 'kart', time: '08:15', weather: 'clear', light: 'low-sun' },
  garage: { name: 'Garagem', kind: 'workshop', time: '10:00', weather: 'clear', light: 'industrial' },
  office: { name: 'Sala de reuniões', kind: 'office', time: '14:00', weather: 'clear', light: 'neutral' },
  paddock: { name: 'Paddock', kind: 'paddock', time: '09:00', weather: 'clear', light: 'day' },
  nighttrack: { name: 'Circuito noturno', kind: 'nighttrack', time: '21:00', weather: 'clear', light: 'floodlight' },
  podium: { name: 'Pódio', kind: 'podium', time: '17:00', weather: 'clear', light: 'golden' },
  factory: { name: 'Fábrica', kind: 'factory', time: '09:00', weather: 'clear', light: 'white' },
  press: { name: 'Sala de imprensa', kind: 'press', time: '11:00', weather: 'clear', light: 'neutral' },
  hotel: { name: 'Hotel do paddock', kind: 'hotel', time: '18:15', weather: 'rain', light: 'warm' },
  hospitality: { name: 'Hospitality', kind: 'hospitality', time: '16:30', weather: 'clear', light: 'warm' },
  hall: { name: 'Hall da equipa', kind: 'hall', time: '16:00', weather: 'clear', light: 'neutral' },
  sunset: { name: 'Circuito ao pôr do sol', kind: 'sunset', time: '18:30', weather: 'clear', light: 'golden' },
};

// ---------- career categories ----------
export const CATEGORIES = {
  karting: {
    name: 'Karting', field: 14, ai: 0.74, laps: 6, pit: false,
    points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
    goal: 'mostrar controlo e consistência',
  },
  f4: {
    name: 'Fórmula 4', field: 18, ai: 0.84, laps: 7, pit: true,
    points: [15, 12, 10, 8, 6, 4, 2, 1],
    goal: 'aprender o monolugar e somar pontos',
  },
  f3: {
    name: 'Fórmula 3', field: 18, ai: 0.89, laps: 8, pit: true,
    points: [15, 12, 10, 8, 6, 4, 2, 1],
    goal: 'lutar pelo campeonato',
  },
  f2: {
    name: 'Fórmula 2', field: 18, ai: 0.93, laps: 8, pit: true,
    points: [15, 12, 10, 8, 6, 4, 2, 1],
    goal: 'provar que merece a Fórmula 1',
  },
  f1: {
    name: 'Fórmula 1', field: 22, ai: 0.97, laps: 8, pit: true,
    points: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
    goal: 'vencer corridas e o campeonato mundial',
  },
};

// ---------- junior teams ----------
// Fictional teams with the same fields as the F1 teams in db.js.
// spd/grip/brk scale the F1 physics down to each category.
const kartTeam = (id, name, c1, c2, c3, top) => ({
  id, name, short: name.slice(0, 3).toUpperCase(), car: 'Kart KZ', pu: 'Rotax', c1, c2, c3,
  top, df: 26, acc: 54, brake: 52, spd: 0.3, grip: 2.55, brk: 1.5, badge: 'peak', cat: 'karting',
});
const juniorTeam = (id, name, cat, c1, c2, c3, top, df, acc, brake, spd, grip, brk, car) => ({
  id, name, short: name.slice(0, 3).toUpperCase(), car, pu: 'Single Turbo', c1, c2, c3,
  top, df, acc, brake, spd, grip, brk, badge: 'swoosh', cat,
});

export const CAREER_TEAMS = [
  kartTeam('nova', 'Academia Nova', '#e10600', '#1b1b22', '#ffd400', 42),
  kartTeam('vega', 'Vega Karting', '#2b7cff', '#0c1424', '#ffffff', 40),

  juniorTeam('aurora', 'Aurora Motorsport', 'f4', '#ff7a1a', '#101014', '#ffffff', 62, 45, 65, 62, 0.62, 1.6, 1.2, 'F4-02'),
  juniorTeam('lynx', 'Lynx Racing', 'f4', '#27c2a0', '#07130f', '#e8ff4d', 61, 43, 63, 60, 0.62, 1.58, 1.2, 'F4-11'),
  juniorTeam('prisma', 'Prism