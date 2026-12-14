// APEX GP server: static game + authoritative race rooms over Socket.IO.
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import { getTrack, TRACKS, DRIVERS, getTeam } from './public/js/db.js';
import { buildTrack } from './public/js/track.js';
import { createCar, placeOnGrid, stepCar, aiDrive, updateStandings, resolveCollisions, formatTime } from './public/js/sim.js';
import { pool } from './server/db.mjs';

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.static('public', { maxAge: 0, etag: true }));
app.use('/api', express.json({ limit: '10kb' }));
app.get('/health', (req, res) => res.json({ ok: true, rooms: rooms.size }));

// ---------- recordes (best lap per track), stored in Prisma Postgres ----------
const RECORD_TRACKS = new Set(TRACKS.map((t) => t.id));

function recordRow(row) {
  return { trackId: row.track_id, bestMs: row.best_ms, driver: row.driver_code, team: row.team_code, setAt: row.set_at };
}

app.get('/api/records', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Banco de dados nao configurado.' });
  try {
    const { rows } = await pool.query(
      'select track_id, best_ms, driver_code, team_code, set_at from lap_records order by best_ms asc'
    );
    res.json({ records: rows.map(recordRow) });
  } catch (e) {
    console.error('GET /api/records: ' + e.message);
    res.status(500).json({ error: 'Falha ao carregar os recordes.' });
  }
});

app.post('/api/records', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Banco de dados nao configurado.' });
  const body = req.body || {};
  const trackId = String(body.trackId || '');
  const bestMs = Math.round(Number(body.bestMs));
  const driver = String(body.driver || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 3);
  const team = String(body.team || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 4);
  if (!RECORD_TRACKS.has(trackId)) return res.status(400).json({ error: 'Pista invalida.' });
  if (!Number.isFinite(bestMs) || bestMs < 1000 || bestMs > 3600000) {
    return res.status(400).json({ error: 'Tempo de volta invalido.' });
  }
  try {
    const { rows } = await pool.query(
      `insert into lap_records (track_id, best_ms, driver_code, team_code)
       values ($1, $2, $3, $4)
       on conflict (track_id) do update
         set best_ms = excluded.best_ms, driver_code = excluded.driver_code,
             team_code = excluded.team_code, set_at = now()
         where excluded.best_ms < lap_records.best_ms
       returning track_id, best_ms, driver_code, team_code, set_at`,
      [trackId, bestMs, driver, team]
    );
    res.json({ record: rows[0] ? recordRow(rows[0]) : null });
  } catch (e) {
    console.error('POST /api/records: ' + e.message);
    res.status(500).json({ error: 'Falha ao salvar o recorde.' });
  }
});

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e5 });

const rooms = new Map();

function code() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c = '';
  for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

function roomPayload(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    laps: room.laps,
    trackId: room.trackId,
    started: !!room.sim,
    players: room.players.map((p) => ({
      id: p.id, nick: p.nick, ready: p.ready,
      color: getTeam(p.teamId).c1, driver: p.driverId,
    })),
  };
}

function broadcastRoom(room) {
  io.to(room.code).emit('room', roomPayload(room));
}

function stopSim(room) {
  if (room.timer) clearInterval(room.timer);
  room.timer = null;
}

function findRoomOf(socket) {
  for (const room of rooms.values()) {
    if (room.players.some((p) => p.id === socket.id)) return room;
  }
  return null;
}

io.on('connection', (socket) => {
  socket.on('create', (payload = {}) => {
    const existing = findRoomOf(socket);
    if (existing) return;
    const c = code();
    const room = {
      code: c,
      hostId: socket.id,
      laps: Math.min(50, Math.max(1, Number(payload.laps) || 3)),
      trackId: getTrack(payload.trackId).id,
      weather: payload.weather || 'dry',
      started: false,
      players: [],
      sim: null,
    };
    room.players.push({
      id: socket.id,
      nick: String(payload.nick || 'Piloto').slice(0, 12),
      teamId: getTeam(payload.teamId).id,
      driverId: String(payload.driverId || 'nor'),
      ready: false,
    });
    rooms.set(c, room);
    socket.join(c);
    socket.data.room = c;
    broadcastRoom(room);
  });

  socket.on('join', (payload = {}) => {
    const c = String(payload.code || '').toUpperCase();
    const room = rooms.get(c);
    if (!room) return socket.emit('err', 'Sala nao encontrada.');
    if (room.started) return socket.emit('err', 'A corrida ja comecou.');
    if (room.players.length >= 22) return soc