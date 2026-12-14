// Career screens: hub, cinematic story playback, choices, contracts and races.
// The career never touches the multiplayer engine: it only reuses the local
// race engine and saves to localStorage.
import { CHAPTERS, CATEGORIES, CAST, LOCATIONS, getCareerTeam, getCareerTrack, categoryName } from './story.js';
import * as Career from './career.js';
import { Cinema } from './career-cinema.js';
import { buildTrack } from './track.js';
import { TEAMS } from './db.js';
import { formatTime } from './sim.js';

const $ = (id) => document.getElementById(id);

const WEATHER_LABEL = { clear: 'C√©u limpo', rain: 'Chuva', cloudy: 'Nublado' };
const ATTRS = Career.ATTRS;

let init = null; // { game, state, show }
let career = null;
let cinema = null;
let view = null; // current story playback
let racing = false;
let toastTimer = 0;

function toast(msg) {
  const t = $('career-toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

function teamOf(id) {
  return getCareerTeam(id);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function speakerName(id) {
  if (!career) return id;
  if (id === 'pilot') return career.player.name;
  if (id === 'rival') return career.cast.rival;
  return (CAST[id] && CAST[id].name) || 'Narrador';
}

function effectSummary(effects) {
  if (!effects) return '';
  const parts = [];
  for (const [k, v] of Object.entries(effects)) {
    const label = Career.ATTR_LABEL[k];
    if (label) parts.push(label + (v > 0 ? ' +' : ' ') + v);
    else if (k === 'reputation') parts.push('Reputa√ß√£o ' + (v > 0 ? '+' : '') + v);
    else if (k === 'teamTrust') parts.push('Confian√ßa da equipa ' + (v > 0 ? '+' : '') + v);
    else if (k === 'confidence') parts.push('Confian√ßa ' + (v > 0 ? '+' : '') + v);
    else if (k === 'rivalry') parts.push('Rivalidade +' + v);
    else if (k === 'feedback') parts.push('Comunica√ß√£o +' + v);
  }
  return parts.join(' ¬∑ ');
}

// ---------- setup ----------
export function initCareer(ctx) {
  init = ctx;
  cinema = new Cinema($('story-canvas'));
  career = Career.loadCareer();

  $('career-continue').addEventListener('click', continueCareer);
  $('career-new').addEventListener('click', () => openSetup(true));
  $('career-delete').addEventListener('click', deleteCareer);
  $('career-newseason').addEventListener('click', startNewSeason);
  $('career-offers-btn').addEventListener('click', openOffers);
  $('setup-start').addEventListener('click', createNewCareer);
  $('setup-cancel').addEventListener('click', () => openSetup(false));
  $('offers-close').addEventListener('click', () => { $('career-offers').hidden = true; });

  $('story-next').addEventListener('click', () => advanceStory());
  $('story-skip').addEventListener('click', () => skipScene());
  $('prep-start').addEventListener('click', startCareerRace);
  $('prep-back').addEventListener('click', backToCareer);

  document.addEventListener('keydown', (e) => {
    if (!$('screen-story').classList.contains('active')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if ($('story-prep').hidden === false) return;
      e.preventDefault();
      advanceStory();
    }
    if (e.key === 'Escape') skipScene();
  });

  renderHub();
  return {
    render: renderHub,
    abort,
    isRacing: () => racing,
    hasSave: () => !!career);
  };
}

function openSetup(on) {
  if (!on && career) {
    $('setup-name').value = career.player.name;
    $('setup-number').value = career.player.number;
    $('setup-rival').value = career.cast.rival;
  } else if (on && career) {
    $('setup-name').value = career.player.name;
    $('setup-number').value = career.player.number;
    $('setup-rival').value = career.cast.rival;
  } else if (on && !career) {
    const st = init && init.state;
    $('setup-name').value = (st && st.store.profile.name !== 'Piloto') ? st.store.profile.name : '';
    $('setup-number').value = 7;
    $('setup-rival').value = '';
  }
  document.getElementById('career-setup').hidden = !on;
}

// ---------- really leave out ---------
function continueCareer() {
  if (!career) return;
  renderHub();
  showScreen('career');
}

function deleteCareer() {
  if (!career) return;
  if (!confirm('Apagar a carreira guardada? Esta a√ß√£o n√£o se pode desfazer.')) return;
  Career.deleteCareer();
  career = null;
  renderHub();
  toast('Carreira apagada.');
}

// ---------- hub ----------
export function renderHub() {
  if (!career) {
    $('career-chapter-label').textContent = 'MODO CARREIRA';
    $('career-chapter-title').textContent = 'Comece a sua hist√≥ria';
    $('career-chapter-brief').textContent = 'Do karting ao t√≠tulo mundial, com decis√µes, contratos, rivalidade÷XßzÕµÛ^‹Ö™ÏrÎSÖÎh¢V•≠Êù ∂ßNäﬁi€azjﬁi€h¢Z.∂õ≠â◊eW<d‘Q¯ûï€-vã≠°˜Ïzﬁπ„à(ººÄ¥¥¥¥¥¥¥¥¥¥ÅçΩπ—…Öç—ÃÄ¥¥¥¥¥¥¥¥¥¥)ô’πç—•Ω∏ÅΩ¡ïπ=ôôï…Ã†§ÅÏ(ÄÅ•òÄ†ÖçÖ…ïï»ÅÒÄÖçÖ…ïï»π¡ïπë•πù=ôôï…Ãπ±ïπù—†§ÅÏÅ—ΩÖÕ–†ùMï¥Å¡…Ω¡ΩÕ—ÖÃÅπïÕ—îÅµΩµïπ—º∏ú§ÏÅ…ï—’…∏ÏÅÙ(ÄÅçΩπÕ–Å±•Õ–ÄÙÄê†ùΩôôï»µ±•Õ–ú§Ï(ÄÅ±•Õ–π•ππï…!Q50ÄÙÄúúÏ(ÄÅôΩ»Ä°çΩπÕ–ÅΩôôï»ÅΩòÅçÖ…ïï»π¡ïπë•πù=ôôï…Ã§ÅÏ(ÄÄÄÅçΩπÕ–ÅçÖ…êÄÙÅëΩç’µïπ–πç…ïÖ—ï±ïµïπ–†ùë•ÿú§Ï(ÄÄÄÅçÖ…êπç±ÖÕÕ9ÖµîÄÙÄùΩôôï»ÅçÖ…êúÏ(ÄÄÄÅçÖ…êπÕ—Â±îπâΩ…ëï…Ω±Ω»ÄÙÅΩôôï»πçΩ±Ω…Õl¡tÄ¨ÄúÿÿúÏ(ÄÄÄÅçÖ…êπ•ππï…!Q50ÄÙ(ÄÄÄÄÄÄúÒë•ÿÅç±ÖÕÃÙâΩôôï»µ°ïÖêà¯ÒÕ¡Ö∏Åç±ÖÕÃÙâÕ›Ö—ç†àÅÕ—Â±îÙââÖç≠ù…Ω’πêÈ±•πïÖ»µù…Öë•ïπ–†ƒÃ’ëïú∞úÄ¨ÅΩôôï»πçΩ±Ω…Õl¡tÄ¨Äú∞úÄ¨ÅΩôôï»πçΩ±Ω…Õl≈tÄ¨Äú§à¯ΩÕ¡Ö∏¯úÄ¨(ÄÄÄÄÄÄúÒë•ÿ¯Òà¯úÄ¨ÅïÕçÖ¡ï!—µ∞°Ωôôï»π—ïÖµ9Öµî§Ä¨ÄúΩà¯Òâ»¯ÒÕ¡Ö∏Åç±ÖÕÃÙâµ’—ïêÅÕµÖ±∞à¯úÄ¨ÅçÖ—ïùΩ…Â9Öµî°Ωôôï»πçÖ—ïùΩ…‰§Ä¨ÄúÉ
‹ÄúÄ¨ÅΩôôï»πë’…Ö—•Ω∏Ä¨ÄúÅ—ïµ¡Ω…ÖëÑ°Ã§ΩÕ¡Ö∏¯Ωë•ÿ¯Ωë•ÿ¯úÄ¨(ÄÄÄÄÄÄúÒë•ÿÅç±ÖÕÃÙâÕï¿à¯Ωë•ÿ¯úÄ¨(ÄÄÄÄÄÄúÒ¿Åç±ÖÕÃÙâÕµÖ±∞à¯Òà˘=â©ï—•ŸºËΩà¯Å—ï…µ•πÖ»Åïπ—…îÅΩÃÄúÄ¨ÅΩôôï»πΩâ©ïç—•ŸïÃπ¡ΩÕ•—•Ω∏Ä¨ÄúÅ¡…•µï•…ΩÃúÄ¨(ÄÄÄÄÄÄ°Ωôôï»πΩâ©ïç—•ŸïÃπ¡Ωë•’µÃÄ¸ÄúÅîÅçΩπ≈’•Õ—Ö»ÄúÄ¨ÅΩôôï»πΩâ©ïç—•ŸïÃπ¡Ωë•’µÃÄ¨ÄúÅ√Õë•º°Ã§∏úÄËÄú∏ú§Ä¨ÄúΩ¿¯úÄ¨(ÄÄÄÄÄÄúÒ¿Åç±ÖÕÃÙâÕµÖ±∞à¯Òà˘·¡ïç—Ö—•ŸÖÃËΩà¯ÄúÄ¨ÅïÕçÖ¡ï!—µ∞°Ωôôï»πï·¡ïç—Ö—•ΩπÃ§Ä¨ÄúΩ¿¯úÄ¨(ÄÄÄÄÄÄúÒ¿Åç±ÖÕÃÙâÕµÖ±∞à¯Òà˘Õπ’ÃËΩà¯ÄúÄ¨ÅïÕçÖ¡ï!—µ∞°Ωôôï»πâΩπ’Ã§Ä¨ÄúΩ¿¯úÄ¨(ÄÄÄÄÄÄúÒ¿Åç±ÖÕÃÙâÕµÖ±∞Åµ’—ïêà¯Òà˘IïπΩŸáüçºËΩà¯ÄúÄ¨ÅïÕçÖ¡ï!—µ∞°Ωôôï»π…ïπï›Ö∞§Ä¨ÄúΩ¿¯úÄ¨(ÄÄÄÄÄÄúÒâ’——Ω∏Åç±ÖÕÃÙââ—∏Å¡…•µÖ…‰àÅëÖ—ÑµΩôôï»ÙàúÄ¨ÅïÕçÖ¡ï!—µ∞°Ωôôï»π•ê§Ä¨Äúà˘ÕÕ•πÖ»ÅçΩπ—…Ö—ºΩâ’——Ω∏¯úÏ(ÄÄÄÅçÖ…êπ≈’ï…ÂMï±ïç—Ω»†ùâ’——Ω∏ú§πÖëëŸïπ—1•Õ—ïπï»†ùç±•ç¨ú∞Ä†§ÄÙ¯ÅÕ•ùπ=ôôï»°Ωôôï»π•ê§§Ï(ÄÄÄÅ±•Õ–πÖ¡¡ïπë°•±ê°çÖ…ê§Ï(ÄÅÙ(ÄÄê†ùçÖ…ïï»µΩôôï…Ãú§π°•ëëï∏ÄÙÅôÖ±ÕîÏ)Ù()ô’πç—•Ω∏ÅÕ•ùπ=ôôï»°•ê§ÅÏ(ÄÅçΩπÕ–ÅçΩπ—…Öç–ÄÙÅÖ…ïï»πÖççï¡—=ôôï»°çÖ…ïï»∞Å•ê§Ï(ÄÅ•òÄ†ÖçΩπ—…Öç–§Å…ï—’…∏Ï(ÄÅÖ…ïï»πÕÖŸïÖ…ïï»°çÖ…ïï»§Ï(ÄÄê†ùçÖ…ïï»µΩôôï…Ãú§π°•ëëï∏ÄÙÅ—…’îÏ(ÄÅçΩπÕ–Å…ïÕ’±–ÄÙÅÖ…ïï»πÖëŸÖπçïMçïπî°çÖ…ïï»§Ï(ÄÅÖ…ïï»πÕÖŸïÖ…ïï»°çÖ…ïï»§Ï(ÄÅ…ïπëï…!’à†§Ï(ÄÅ—ΩÖÕ–†ùΩπ—…Ö—ºÅÖÕÕ•πÖëºÅçΩ¥ÄúÄ¨ÅçΩπ—…Öç–π—ïÖµ9ÖµîÄ¨Äú∏ú§Ï(ÄÅ•òÄ°…ïÕ’±–πçΩµ¡±ï—ïê§ÅÏ(ÄÄÄÅç•πïµÑπÕ—Ω¿†§Ï(ÄÄÄÅ…ïπëï…!’à†§Ï(ÄÄÄÅÕ°Ω›Mç…ïï∏†ùçÖ…ïï»ú§Ï(ÄÄÄÅ…ï—’…∏Ï(ÄÅÙ(ÄÅ¡±ÖÂMçïπî°Ö…ïï»πÕçïπï=ò°çÖ…ïï»§§Ï)Ù()ô’πç—•Ω∏ÅÕ—Ö…—9ï›MïÖÕΩ∏†§ÅÏ(ÄÅ•òÄ†ÖçÖ…ïï»§Å…ï—’…∏Ï(ÄÅÖ…ïï»ππï›MïÖÕΩ∏°çÖ…ïï»§Ï(ÄÅÖ…ïï»πÕÖŸïÖ…ïï»°çÖ…ïï»§Ï(ÄÅ…ïπëï…!’à†§Ï(ÄÅÕ°Ω›Mç…ïï∏†ùçÖ…ïï»ú§Ï(ÄÅ—ΩÖÕ–†ù9ΩŸÑÅ—ïµ¡Ω…ÖëÑËÅçÖ√µ—’±ºÄƒÃ∏Å<Å”µ—’±ºÅŸΩ±—ÑÅÑÅïÕ—Ö»Åï¥Å©Ωùº∏ú§Ï)Ù()ô’πç—•Ω∏ÅÕ°Ω›Mç…ïï∏°•ê§ÅÏ(ÄÅ•òÄ°•π•–ÄòòÅ•π•–πÕ°Ω‹§Å•π•–πÕ°Ω‹°•ê∞ÅôÖ±Õî§Ï(ÄÅï±ÕîÅëΩç’µïπ–π≈’ï…ÂMï±ïç—Ω…±∞†úπÕç…ïï∏ú§πôΩ…Öç††°Ã§ÄÙ¯ÅÃπç±ÖÕÕ1•Õ–π—Ωùù±î†ùÖç—•Ÿîú∞ÅÃπ•êÄÙÙÙÄùÕç…ïï∏¥úÄ¨Å•ê§§Ï)Ù()ï·¡Ω…–Åô’πç—•Ω∏Åùï—Ö…ïï»†§ÅÏÅ…ï—’…∏ÅçÖ…ïï»ÏÅÙ(