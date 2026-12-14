// Real 2026 Formula 1 data: 11 teams, 22 drivers, 23 circuits.
// Circuit outlines come from public GPS traces (see tracks-geo.js).
import { TRACK_GEO } from './tracks-geo.js';

// top / df / acc / brake are 0-100 ratings used by the physics.
// Order follows the 2026 constructors' championship.
export const TEAMS = [
  { id: 'mer', name: 'Mercedes-AMG Petronas', short: 'MER', car: 'F1 W17', pu: 'Mercedes', c1: '#27f4d2', c2: '#0f1518', c3: '#c8ccd0', top: 94, df: 88, acc: 92, brake: 88, badge: 'star' },
  { id: 'fer', name: 'Scuderia Ferrari HP', short: 'FER', car: 'SF-26', pu: 'Ferrari', c1: '#e8002d', c2: '#5c0010', c3: '#ffffff', top: 93, df: 86, acc: 90, brake: 87, badge: 'shield' },
  { id: 'rbr', name: 'Oracle Red Bull Racing', short: 'RBR', car: 'RB22', pu: 'Red Bull Ford', c1: '#3671c6', c2: '#0b1638', c3: '#ffd700', top: 92, df: 90, acc: 88, brake: 85, badge: 'bull' },
  { id: 'mcl', name: 'McLaren F1 Team', short: 'MCL', car: 'MCL40', pu: 'Mercedes', c1: '#ff8000', c2: '#131313', c3: '#47c7fc', top: 91, df: 92, acc: 87, brake: 90, badge: 'swoosh' },
  { id: 'vca', name: 'Visa Cash App Racing Bulls', short: 'VRB', car: 'VCARB 03', pu: 'Red Bull Ford', c1: '#6692ff', c2: '#0d1830', c3: '#ffffff', top: 87, df: 82, acc: 84, brake: 80, badge: 'bull' },
  { id: 'alp', name: 'BWT Alpine F1 Team', short: 'ALP', car: 'A526', pu: 'Mercedes', c1: '#00a1e8', c2: '#0a1b2e', c3: '#ff87bc', top: 86, df: 80, acc: 82, brake: 78, badge: 'peak' },
  { id: 'haa', name: 'TGR Haas F1 Team', short: 'HAA', car: 'VF-26', pu: 'Ferrari', c1: '#d6d9dc', c2: '#101014', c3: '#e6002b', top: 85, df: 78, acc: 81, brake: 78, badge: 'block' },
  { id: 'aud', name: 'Audi Revolut F1 Team', short: 'AUD', car: 'R26', pu: 'Audi', c1: '#e4e7ea', c2: '#0c0c0f', c3: '#f50537', top: 84, df: 79, acc: 80, brake: 79, badge: 'rings' },
  { id: 'wil', name: 'Atlassian Williams F1', short: 'WIL', car: 'FW48', pu: 'Mercedes', c1: '#64c4ff', c2: '#04143c', c3: '#ffffff', top: 88, df: 76, acc: 83, brake: 77, badge: 'arrow' },
  { id: 'ast', name: 'Aston Martin Aramco', short: 'AST', car: 'AMR26', pu: 'Honda', c1: '#229971', c2: '#04170f', c3: '#cedc00', top: 83, df: 84, acc: 78, brake: 82, badge: 'wing' },
  { id: 'cad', name: 'Cadillac F1 Team', short: 'CAD', car: 'MAC-26', pu: 'Ferrari', c1: '#1b2a4a', c2: '#07070a', c3: '#d40026', top: 80, df: 74, acc: 76, brake: 74, badge: 'crest' },
];

export const DRIVERS = [
  { id: 'ant', code: 'ANT', name: 'Kimi Antonelli', team: 'mer', bonus: 'rain', num: 12 },
  { id: 'rus', code: 'RUS', name: 'George Russell', team: 'mer', bonus: 'launch', num: 63 },
  { id: 'lec', code: 'LEC', name: 'Charles Leclerc', team: 'fer', bonus: 'tyres', num: 16 },
  { id: 'ham', code: 'HAM', name: 'Lewis Hamilton', team: 'fer', bonus: 'rain', num: 44 },
  { id: 'ver', code: 'VER', name: 'Max Verstappen', team: 'rbr', bonus: 'launch', num: 3 },
  { id: 'had', code: 'HAD', name: 'Isack Hadjar', team: 'rbr', bonus: 'rain', num: 6 },
  { id: 'nor', code: 'NOR', name: 'Lando Norris', team: 'mcl', bonus: 'tyres', num: 1 },
  { id: 'pia', code: 'PIA', name: 'Oscar Piastri', team: 'mcl', bonus: 'launch', num: 81 },
  { id: 'law', code: 'LAW', name: 'Liam Lawson', team: 'vca', bonus: 'rain', num: 30 },
  { id: 'lin', code: 'LIN', name: 'Arvid Lindblad', team: 'vca', bonus: 'launch', num: 41 },
  { id: 'gas', code: 'GAS', name: 'Pierre Gasly', team: 'alp', bonus: 'rain', num: 10 },
  { id: 'col', code: 'COL', name: 'Franco Colapinto', team: 'alp', bonus: 'launch', num: 43 },
  { id: 'oco', code: 'OCO', name: 'Esteban Ocon', team: 'haa', bonus: 'tyres', num: 31 },
  { id: 'bea', code: 'BEA', name: 'Oliver Bearman', team: 'haa', bonus: 'launch', num: 87 },
  { id: 'hul', code: 'HUL', name: 'Nico Hülkenberg', team: 'aud', bonus: 'rain', num: 27 },
  { id: 'bor', code: 'BOR', name: 'Gabriel Bortoleto', team: 'aud', bonus: 'launch', num: 5 },
  { id: 'alb', code: 'ALB', name: 'Alex Albon', team: 'wil', bonus: 'launch', num: 23 },
  { id: 'sai', code: 'SAI', name: 'Carlos Sainz', team: 'wil', bonus: 'tyres', num: 55 },
  { id: 'alo', code: 'ALO', name: 'Fernando Alonso', team: 'ast', bonus: 'tyres', num: 14 },
  { id: 'str', code: 'STR', name: 'Lance Stroll', team: 'ast', bonus: 'rain', num: 18 },
  { id: 'per', code: 'PER', name: 'Sergio Pérez', team: 'cad', bonus: 'tyres', num: 11 },
  { id: 'bot', code: 'BOT', name: 'Valtteri Bottas', team: 'cad', bonus: 'rain', num: 77 },
];

export const BONUS_LABEL = {
  tyres: 'Gestão de pneus: 15% menos desgaste',
  rain: 'Chuva: menos perda de aderência na chuva',
  launch: 'Largada: bônus de tração nos 3 primeiros segundos',
};

export function getTeam(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}
export function getDriver(id) {
  return DRIVERS.find((d) => d.id === id) || DRIVERS[0];
}
export function driversOfTeam(teamId) {
  return DRIVERS.filter((d) => d.team === teamId);
}

// --