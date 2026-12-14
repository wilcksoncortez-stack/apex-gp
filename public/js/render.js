// Canvas 2D renderer with two views:
//   'chase' - 3D perspective chase camera (default)
//   'top'   - flat top-down view, drawn from a pre-rendered track image
// Both are cheap: only a short window of the track is drawn each frame.
const GROUND = { grass: '#1b3024', street: '#191a1f' };
const SKY = ['#0a1220', '#122a44'];

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// Compact kart silhouette, used by the career karting category.
function drawKartShape(ctx, team, s = 1, number) {
  ctx.save();
  ctx.scale(s * 0.72, s * 0.72);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 2.4, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.c2;
  ctx.fillRect(-1.9, -0.9, 3.8, 1.8);
  const g = ctx.createLinearGradient(-1.9, -0.9, -1.9, 0.9);
  g.addColorStop(0, team.c1);
  g.addColorStop(1, team.c2);
  ctx.fillStyle = g;
  ctx.fillRect(-1.5, -0.7, 3.0, 1.4);
  ctx.fillStyle = '#111';
  for (const [wx, wy] of [[-1.0, -1.2], [-1.0, 1.2], [1.0, -1.2], [1.0, 1.2]]) {
    ctx.beginPath();
    ctx.arc(wx, wy, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f0f0f0';
  ctx.beginPath();
  ctx.arc(0.2, 0, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1b22';
  ctx.beginPath();
  ctx.arc(0.2, 0, 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Top-down Formula car, about 5.6 m long. +x is the nose, +y the left side.
export function drawCarShape(ctx, team, s = 1, number) {
  if (kind === 'kart') { drawKartShape(ctx, team, s, number); return; }
  ctx.save();
  ctx.scale(s, s);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  rr(ctx, -2.9, -1.25, 5.9, 2.5, 0.9);
  ctx.fill();
  // front wing
  ctx.fillStyle = team.c2;
  ctx.fillRect(2.35, -1.15, 0.55, 2.3);
  ctx.fillStyle = team.c3;
  ctx.fillRect(2.5, -1.15, 0.12, 0.75);
  ctx.fillRect(2.5, 0.4, 0.12, 0.75);
  // rear wing
  ctx.fillStyle = team.c2;
  ctx.fillRect(-2.95, -0.92, 0.5, 1.84);
  ctx.fillStyle = team.c3;
  ctx.fillRect(-2.99, -0.92, 0.26, 1.84);
  // tyres
  ctx.fillStyle = '#0b0b0d';
  for (const [wx, tw] of [[1.35, 0.72], [-1.65, 0.82]]) {
    for (const sy of [-1.18, 1.18]) rr(ctx, wx - tw / 2, sy - 0.42, tw, 0.84, 0.2), ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const [wx, tw] of [[1.35, 0.72], [-1.65, 0.82]]) {
    ctx.fillRect(wx - tw / 2, -1.16, tw, 0.1);
    ctx.fillRect(wx - tw / 2, 1.06, tw, 0.1);
  }
  // floor
  ctx.fillStyle = '#111116';
  rr(ctx, -2.2, -0.82, 4.1, 1.64, 0.3);
  ctx.fill();
  // main body
  const g = ctx.createLinearGradient(0, -0.9, 0, 0.9);
  g.addColorStop(0, team.c1);
  g.addColorStop(0.5, '#ffffff22');
  g.addColorStop(1, team.c2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(2.85, 0);
  ctx.lineTo(2.0, -0.32);
  ctx.lineTo(1.0, -0.52);
  ctx.lineTo(0.35, -0.74);
  ctx.lineTo(-1.55, -0.86);
  ctx.lineTo(-2.35, -0.55);
  ctx.lineTo(-2.45, 0.55);
  ctx.lineTo(-1.55, 0.86);
  ctx.lineTo(0.35, 0.74);
  ctx.lineTo(1.0, 0.52);
  ctx.lineTo(2.0, 0.32);
  ctx.closePath();
  ctx.fill();
  // livery accent
  ctx.fillStyle = team.c1;
  ctx.fillRect(-2.05, -0.78, 1.4, 0.3);
  ctx.fillRect(-2.05, 0.48, 1.4, 0.3);
  ctx.fillStyle = team.c3;
  ctx.fillRect(-0.9, -0.13, 2.1, 0.26);
  // airbox / engine cover
  ctx.fillStyle = team.c2;
  ctx.beginPath();
  ctx.moveTo(-0.4, -0.26);
  ctx.lineTo(-1.9, -0.16);
  ctx.lineTo(-1.9, 0.16);
  ctx.lineTo(-0.4, 0.26);
  ctx.closePath();
  ctx.fill();
  // halo + cockpit
  ctx.fillStyle = '#0b0b0e';
  ctx.beginPath();
  ctx.ellipse(-0.15, 0, 0.46, 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a2a30';
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.arc(-0.05, 0, 0.52, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // helmet
  ctx.fillStyle = team.c3;
  ctx.beginPath();
  ctx.ellipse(-0.1, 0, 0.22, 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // nose number
  if (number != null) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = '700 0.9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 1.95, 0);
  }
  ctx.restore();
}

// Original team mark: a badge in the team colours, no official artwork.
export function drawTeamBadge(ctx, team, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, team.c1);
  g.addColorStop(1, team.c2);
  ctx.fillStyle = g;
  ctx.beginPath();
  const pts = team.badge === 'shield' || team.badge === 'crest'
    ? [[-r, -r * 0.9], [r, -r * 0.9], [r, r * 0.2], [0, r], [-r, r * 0.2]]
    : [[-r * 0.85, -r], [r * 0.85, -r], [r, r * 0.2], [0, r * 0.95], [-r, r * 0.2]];
  pts.forEach(([px, 