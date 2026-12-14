// Team radio: the player hears only his own radio, from his engineer.
// Messages enter a queue by priority. Critical news cuts the line.
// Non-critical news waits, and is dropped if it is 10 s old.
import { formatGap } from './sim.js';

const MAX_WAIT_MS = 10000;
const COOLDOWN_S = { 1: 0, 2: 15, 3: 20, 4: 30 };

// Mapa completo de eventos da rádio.
// id, prioridade (1 fura a fila), quem fala, ttl (validade na fila) e fala.
export const RADIO_EVENTS = {
  // P1: segurança, regras e danos graves
  SAFETY_CAR_DEPLOYED: { priority: 1, speaker: 'engineer', ttlMs: 8000, text: 'Safety Car na pista. Reduz o ritmo e mantém a distância.' },
  VSC_DEPLOYED: { priority: 1, speaker: 'engineer', ttlMs: 8000, text: 'VSC ativo. Respeita o delta no painel.' },
  RED_FLAG: { priority: 1, speaker: 'engineer', ttlMs: 10000, text: 'Bandeira vermelha. Volta com calma para as boxes.' },
  YELLOW_FLAG_SECTOR: { priority: 1, speaker: 'engineer', ttlMs: 6000, text: 'Bandeira amarela à frente. Sem ultrapassar e atenção na curva.' },
  BLUE_FLAG: { priority: 1, speaker: 'engineer', ttlMs: 7000, text: 'Bandeira azul. Carro mais rápido a aproximar-se atrás.' },
  PENALTY_RECEIVED: { priority: 1, speaker: 'engineer', ttlMs: 9000, text: 'Direção de prova aplicou uma penalização de tempo.' },
  TRACK_LIMITS_WARNING: { priority: 1, speaker: 'engineer', ttlMs: 7000, text: 'Atenção aos limites de pista. Mantém-te dentro das linhas.' },
  PUNCTURE_DETECTED: { priority: 1, speaker: 'engineer', ttlMs: 8000, text: 'Furo detetado. Traz o carro para as boxes.' },
  DRIVER_PUNCTURE_REACTION: { priority: 1, speaker: 'driver', ttlMs: 6000, text: 'Tenho um furo! O carro puxa muito para o lado.' },
  CAR_DAMAGE_SEVERE: { priority: 1, speaker: 'engineer', ttlMs: 8000, text: 'Há dano no carro. Perdemos carga aerodinâmica.' },

  // P2: estratégia, clima e avisos do carro
  PIT_WINDOW_OPEN: { priority: 2, speaker: 'engineer', ttlMs: 12000, text: 'Janela aberta. Prepara-te para parar nas próximas voltas.' },
  BOX_THIS_LAP: { priority: 2, speaker: 'engineer', ttlMs: 12000, text: 'Box, box nesta volta. Confirmamos novo jogo de pneus.' },
  RAIN_INCOMING: { priority: 2, speaker: 'engineer', ttlMs: 15000, text: 'Chuva prevista em poucos minutos. Fica atento à aderência.' },
  TRACK_CONDITIONS_CHANGING: { priority: 2, speaker: 'engineer', ttlMs: 12000, text: 'A pista está a mudar. Avalia o ritmo antes da próxima curva.' },
  UNDERCUT_OPPORTUNITY: { priority: 2, speaker: 'engineer', ttlMs: 10000, text: 'Temos ritmo para undercut contra o carro à frente.' },
  HIGH_TEMPS: { priority: 2, speaker: 'engineer', ttlMs: 10000, text: 'Temperaturas a subir. Alivia a travagem e faz gestão.' },
  HIGH_TYRE_WEAR: { priority: 2, speaker: 'engineer', ttlMs: 12000, text: 'Pneus gastos. O ritmo vai cair se não pararmos.' },

  // P3: duelos, posição e energia
  PIT_EXIT_BATTLE: { priority: 3, speaker: 'engineer', ttlMs: 8000, text: 'Estamos a lutar à saída das boxes. Mantém a linha.' },
  DRIVER_TRAFFIC_REACTION: { priority: 3, speaker: 'driver', ttlMs: 6000, text: 'Não tenho espaço aqui! Está muito apertado.' },
  RIVAL_DRS_CLOSE: { priority: 3, speaker: 'engineer', ttlMs: 8000, text: 'Carro de trás a menos de um segundo com DRS.' },
  OVERTAKE_COMPLETED: { priority: 3, speaker: 'engineer', ttlMs: 8000, text: 'Boa ultrapassagem. Abre vantagem agora.' },
  POSITION_LOST: { priority: 3, speaker: 'engineer', ttlMs: 8000, text: 'Posição perdida. Mantém o foco e recupera o ritmo.' },
  ERS_READY: { priority: 3, speaker: 'engineer', ttlMs: 10000, text: 'Bateria carregada. Podes usar mais energia nas retas.' },

  // P4: início, volta rápida e fim de corrida
  PRE_RACE_GRID: { priority: 4, speaker: 'engineer', ttlMs: 15000, text: 'Aquecimentos feitos. Concentra-te na largada e na travagem.' },
  LAP_ONE_SUMMARY: { priority: 4, speaker: 'engineer', ttlMs: 12000, text: 'Boa primeira volta. Carro limpo e temperaturas estáveis.' },
  FASTEST_LAP: { priority: 4, speaker: 'engineer', ttlMs: 12000, text: 'Volta mais rápida. Excelente setor final.' },
  CHECKERED_FLAG: { priority: 4, speaker: 'engineer', ttlMs: 20000, text: 'Bandeirada final. Grande trabalho da equipa hoje.' },
};
const HOLD_MS = 1400; // card stays after the voice ends

function $(id) { return document.getElementById(id); }

export class TeamRadio {
  constructor({ audio = null } = {}) {
    this.audio = audio;
    this.queue = [];
    this.current = null;
    this.ready = { 1: 0, 2: 0, 3: 0, 4: 0 };
    this.fired = {};
    this.memo = {};
    this.game = null;
    this.ctx = null;
    this.voice = null;
    this.timer = null;
    this.duckTimer = null;
    this.soundOn = typeof localStorage === 'undefined' || localStorage.getItem('apexgp.radioAudio') !== '0';
    this.voiceGender = 'male';
    this.voiceVolume = 1;
    this.voiceLang = 'pt-BR';
    this.voiceTone = 'normal';
    th