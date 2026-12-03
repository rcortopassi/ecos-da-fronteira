// Sons e música gerados por código (Web Audio), sem arquivos externos: originais e livres.
let ctx, mestre, musicaGanho, musicaAtiva = null;
const vol = { efeitos: 0.5, musica: 0.25 };

function iniciar() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  mestre = ctx.createGain(); mestre.gain.value = vol.efeitos; mestre.connect(ctx.destination);
  musicaGanho = ctx.createGain(); musicaGanho.gain.value = vol.musica; musicaGanho.connect(ctx.destination);
  return ctx;
}
window.addEventListener('pointerdown', () => { iniciar(); ctx.resume(); }, { once: false });

let fator = 1; // volume pela distância (somEm)
function tom(freq, dur, { tipo = 'sine', ganho = 0.3, ate = null, atraso = 0, destino } = {}) {
  if (!destino) ganho *= fator;
  const t0 = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(freq, t0);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(ganho, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(destino || mestre); o.start(t0); o.stop(t0 + dur + 0.05);
}
let bufRuido = null;
function ruidoBuf() {
  if (bufRuido) return bufRuido;
  const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return (bufRuido = b);
}
// ruído filtrado com envelope: ataque (subida), decaimento exponencial; 'ate' varre o filtro
function ruido(dur, { ganho = 0.3, filtro = 2000, tipoFiltro = 'bandpass', atraso = 0, ate = null, q = 1, ataque = 0.005 } = {}) {
  ganho *= fator;
  const t0 = ctx.currentTime + atraso, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruidoBuf(); f.type = tipoFiltro; f.Q.value = q; f.frequency.setValueAtTime(filtro, t0);
  if (ate) f.frequency.exponentialRampToValueAtTime(ate, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, ganho), t0 + Math.max(0.003, ataque));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(mestre); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
}
// voz sintética (esforço, dor): onda dente-de-serra passando por dois formantes de vogal
function voz(f0, dur, { ate = null, f1 = 700, f2 = 1200, ganho = 0.3, atraso = 0, ataque = 0.02 } = {}) {
  ganho *= fator;
  const t0 = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain(), sai = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t0 + dur);
  const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 7 + Math.random() * 4; vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(o.frequency);
  for (const [fr, qq, k] of [[f1, 6, 1], [f2, 8, 0.55], [f2 * 2.1, 9, 0.2]]) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = qq; const kg = ctx.createGain(); kg.gain.value = k; o.connect(b); b.connect(kg); kg.connect(g); }
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(ganho * 2.2, t0 + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g.connect(sai); sai.connect(mestre); o.start(t0); vib.start(t0); o.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
  ruido(dur * 0.8, { filtro: f1 * 1.6, q: 0.8, ganho: ganho * 0.25 / fator, atraso, ataque }); // fôlego
}
const r = (a, b) => a + Math.random() * (b - a);
const estalos = (n, dur, ganho, atraso = 0) => { for (let i = 0; i < n; i++) ruido(r(0.008, 0.025), { filtro: r(2500, 6000), tipoFiltro: 'highpass', ganho: ganho * r(0.4, 1), atraso: atraso + Math.random() * dur }); };
const sinos = (n, f0, f1, dur, ganho, esp = 0.04) => { for (let i = 0; i < n; i++) tom(r(f0, f1), dur * r(0.6, 1.2), { ganho: ganho * r(0.5, 1), atraso: i * esp * r(0.5, 1.5) }); };
const vozM = () => r(100, 150), vozF = () => r(210, 270);

const SONS = {
  espada: () => ruido(r(0.2, 0.26), { filtro: 600, ate: 3800, q: 1.6, ganho: 0.34, ataque: 0.08 }),
  flecha: () => SONS.arco_solta(),
  magia: () => { tom(500, 0.35, { tipo: 'sine', ate: 1200, ganho: 0.15 }); tom(750, 0.3, { tipo: 'triangle', ate: 1500, ganho: 0.06 }); },
  acerto: () => { ruido(0.08, { filtro: 900, ganho: 0.4 }); tom(160, 0.1, { tipo: 'square', ate: 80, ganho: 0.08 }); },
  critico: () => { ruido(0.12, { filtro: 1200, ganho: 0.5 }); tom(220, 0.18, { tipo: 'sawtooth', ate: 90, ganho: 0.12 }); },
  dano: () => { tom(140, 0.2, { tipo: 'sawtooth', ate: 70, ganho: 0.15 }); ruido(0.1, { filtro: 600, ganho: 0.3 }); },
  esquiva: () => ruido(0.25, { filtro: 1500, ganho: 0.2, tipoFiltro: 'lowpass' }),
  aviso: () => tom(320, 0.12, { tipo: 'square', ganho: 0.05 }),
  nivel: () => [523, 659, 784, 1047].forEach((f, i) => tom(f, 0.35, { tipo: 'triangle', ganho: 0.15, atraso: i * 0.1 })),
  moeda: () => { tom(1320, 0.08, { tipo: 'square', ganho: 0.06 }); tom(1760, 0.12, { tipo: 'square', ganho: 0.06, atraso: 0.07 }); },
  item: () => tom(880, 0.2, { tipo: 'triangle', ate: 1320, ganho: 0.1 }),
  habilidade: () => { tom(300, 0.4, { tipo: 'sawtooth', ate: 900, ganho: 0.08 }); ruido(0.3, { filtro: 2500, ganho: 0.15 }); },
  cura: () => [660, 880, 990].forEach((f, i) => tom(f, 0.4, { tipo: 'sine', ganho: 0.1, atraso: i * 0.08 })),
  morte: () => [392, 330, 262, 196].forEach((f, i) => tom(f, 0.5, { tipo: 'triangle', ganho: 0.15, atraso: i * 0.18 })),
  clique: () => tom(600, 0.05, { tipo: 'square', ganho: 0.04 }),
  refino_ok: () => [784, 988, 1319].forEach((f, i) => tom(f, 0.3, { tipo: 'triangle', ganho: 0.12, atraso: i * 0.08 })),
  refino_falha: () => { tom(300, 0.5, { tipo: 'sawtooth', ate: 100, ganho: 0.12 }); ruido(0.3, { filtro: 400, ganho: 0.3 }); },
  agua: () => { ruido(0.35, { filtro: 900, ganho: 0.35, tipoFiltro: 'lowpass' }); ruido(0.2, { filtro: 2500, ganho: 0.15, atraso: 0.08 }); },
  braçada: () => ruido(0.18, { filtro: 1200, ganho: 0.12, tipoFiltro: 'lowpass' }),
  portal: () => tom(200, 0.8, { tipo: 'sine', ate: 800, ganho: 0.15 }),
  // combate (estilo MMO): esforço, lâmina, metal, arco, magias por elemento
  esforco: () => { const f = vozM(); voz(f, r(0.16, 0.26), { ate: f * 0.72, f1: r(600, 780), f2: r(1050, 1250), ganho: 0.3 }); },
  esforco_f: () => { const f = vozF(); voz(f, r(0.15, 0.24), { ate: f * 0.78, f1: r(800, 950), f2: r(1500, 1800), ganho: 0.26 }); },
  dor: () => { const f = vozM() * 1.15; voz(f, r(0.25, 0.35), { ate: f * 0.6, f1: 720, f2: 1150, ganho: 0.32, ataque: 0.01 }); },
  dor_f: () => { const f = vozF() * 1.15; voz(f, r(0.25, 0.35), { ate: f * 0.65, f1: 900, f2: 1700, ganho: 0.28, ataque: 0.01 }); },
  grito_morte: () => { const f = vozM() * 1.25; voz(f, 0.9, { ate: f * 0.45, f1: 650, f2: 1050, ganho: 0.35, ataque: 0.03 }); },
  grito_morte_f: () => { const f = vozF() * 1.2; voz(f, 0.85, { ate: f * 0.5, f1: 850, f2: 1600, ganho: 0.3, ataque: 0.03 }); },
  corte: () => ruido(r(0.2, 0.28), { filtro: 500, ate: r(3000, 4200), q: 1.6, ganho: 0.32, ataque: 0.09 }),
  choque: () => { ruido(0.035, { filtro: 5000, tipoFiltro: 'highpass', ganho: 0.45 }); const k = r(0.85, 1.2); for (const [f, d] of [[1240, 0.7], [1870, 0.55], [2710, 0.45], [3530, 0.35], [4460, 0.25]]) tom(f * k, d, { ganho: 0.05 }); },
  carne: () => { ruido(0.1, { filtro: 650, tipoFiltro: 'lowpass', ganho: 0.55 }); tom(115, 0.13, { ate: 55, ganho: 0.28 }); },
  arco_tensao: () => { ruido(0.5, { filtro: 280, ate: 950, q: 9, ganho: 0.22, ataque: 0.35 }); tom(65, 0.5, { tipo: 'sawtooth', ate: 92, ganho: 0.025 }); },
  arco_solta: () => { tom(r(170, 200), 0.28, { tipo: 'triangle', ate: 140, ganho: 0.22 }); tom(380, 0.12, { tipo: 'triangle', ate: 300, ganho: 0.08 }); ruido(0.09, { filtro: 4500, ganho: 0.25 }); ruido(0.35, { filtro: 2600, ate: 1100, q: 2, ganho: 0.1, atraso: 0.05 }); },
  flecha_crava: () => { ruido(0.05, { filtro: 1800, q: 2, ganho: 0.45 }); tom(230, 0.09, { tipo: 'square', ate: 120, ganho: 0.05 }); },
  conjurar: () => { tom(170, 1.0, { ate: 520, ganho: 0.1 }); tom(255, 1.0, { tipo: 'triangle', ate: 780, ganho: 0.05 }); ruido(1.0, { filtro: 700, ate: 2600, q: 3, ganho: 0.09, ataque: 0.7 }); },
  fogo_lanca: () => { ruido(0.6, { filtro: 300, ate: 2400, tipoFiltro: 'lowpass', ganho: 0.5, ataque: 0.05 }); tom(85, 0.45, { tipo: 'sawtooth', ate: 45, ganho: 0.07 }); estalos(14, 0.6, 0.22); },
  fogo_explode: () => { ruido(1.1, { filtro: 1400, ate: 120, tipoFiltro: 'lowpass', ganho: 0.75, ataque: 0.01 }); tom(68, 0.7, { ate: 32, ganho: 0.5 }); estalos(22, 0.9, 0.25, 0.05); },
  gelo_lanca: () => { sinos(7, 1800, 4200, 0.45, 0.06); ruido(0.4, { filtro: 6000, tipoFiltro: 'highpass', ganho: 0.18, ataque: 0.03 }); tom(900, 0.4, { ate: 2400, ganho: 0.04 }); },
  gelo_quebra: () => { ruido(0.3, { filtro: 3500, tipoFiltro: 'highpass', ganho: 0.45 }); sinos(12, 2500, 6500, 0.25, 0.05, 0.018); tom(320, 0.15, { tipo: 'triangle', ate: 150, ganho: 0.1 }); ruido(0.5, { filtro: 900, ate: 300, tipoFiltro: 'lowpass', ganho: 0.25 }); },
  vento_lanca: () => { ruido(1.1, { filtro: 300, ate: 1900, q: 4, ganho: 0.42, ataque: 0.3 }); ruido(1.1, { filtro: 650, ate: 2800, q: 7, ganho: 0.22, ataque: 0.25, atraso: 0.06 }); },
  vento_atinge: () => { ruido(0.7, { filtro: 2400, ate: 350, q: 2, ganho: 0.5, ataque: 0.02 }); ruido(0.3, { filtro: 400, tipoFiltro: 'lowpass', ganho: 0.4 }); },
};
const ultimoSom = {};
export function som(nome, f = 1) {
  if (!ctx || ctx.state !== 'running' || !SONS[nome]) return;
  const t = ctx.currentTime; if (t - (ultimoSom[nome] || -1) < 0.045) return; // o mesmo som não empilha no mesmo instante
  ultimoSom[nome] = t; fator = f; try { SONS[nome](); } finally { fator = 1; }
}
// som posicionado: some com a distância até o jogador (ouvinte definido pelo mundo)
let ouvinte = null;
export const definirOuvinte = f => (ouvinte = f);
export function somEm(nome, pos) {
  const o = ouvinte?.(); if (!o || !pos) return som(nome);
  const d = Math.hypot(pos.x - o.x, pos.z - o.z); if (d > 45) return;
  som(nome, Math.pow(1 - d / 45, 1.6));
}

// Música: faixas orquestrais gravadas (CC0, OpenGameArt) em assets/musica, com troca suave.
// Sem o arquivo, cai na música gerada por código (abaixo).
let faixa = null, faixaNome = '';
export function musica(clima) {
  iniciar();
  const nome = { campo: 'campo', cidade: 'cidade', sombrio: 'sombrio', ruinas: 'ruinas', guerra: 'guerra', menu: 'menu', chefe: 'chefe' }[clima];
  if (nome && nome === faixaNome) return;
  const base = window.__musicaBase ?? 'assets/musica/';
  const antiga = faixa; faixaNome = nome || '';
  if (antiga) { const a0 = antiga; let v = a0.volume; const t = setInterval(() => { v = Math.max(0, v - 0.03); a0.volume = v; if (!v) { clearInterval(t); a0.pause(); } }, 60); }
  if (musicaAtiva) { clearInterval(musicaAtiva); musicaAtiva = null; }
  if (!nome) return;
  const a = new Audio(base + nome + '.mp3'); a.loop = true; a.volume = 0; faixa = a;
  const alvo = () => vol.musica * 1.6;
  a.play().then(() => { let v = 0; const t = setInterval(() => { v = Math.min(alvo(), v + 0.02); a.volume = Math.min(1, v); if (v >= alvo()) clearInterval(t); }, 80); })
    .catch(() => { // sem permissão de som ainda: toca no primeiro clique
      const tentar = () => { if (faixa === a) a.play().then(() => (a.volume = Math.min(1, alvo()))).catch(() => {}); };
      window.addEventListener('pointerdown', tentar, { once: true });
    });
  a.onerror = () => { if (faixa === a) { faixa = null; faixaNome = ''; musicaProcedural(clima); } };
}
function musicaProcedural(clima) {
  if (musicaAtiva) { clearInterval(musicaAtiva); musicaAtiva = null; }
  const c = CLIMAS[clima]; if (!c) return;
  const nota = g => c.base * Math.pow(2, (c.escala[((g % c.escala.length) + c.escala.length) % c.escala.length] + 12 * Math.floor(g / c.escala.length)) / 12);
  let passo = 0;
  const compasso = () => {
    if (ctx.state !== 'running') return;
    const grau = [0, 3, 4, 2, 5, 3][passo % 6];
    for (const k of [0, 2, 4]) tom(nota(grau + k) / 2, c.tempo * 1.1, { tipo: 'sine', ganho: 0.05, destino: musicaGanho });
    passo++;
  };
  compasso(); musicaAtiva = setInterval(compasso, c.tempo * 1000);
}
const CLIMAS = {
  campo: { base: 220, escala: [0, 2, 4, 7, 9], tempo: 2.4 }, cidade: { base: 262, escala: [0, 2, 4, 5, 7, 9, 11], tempo: 2.0 },
  sombrio: { base: 147, escala: [0, 1, 3, 5, 7, 8, 10], tempo: 2.8 }, ruinas: { base: 147, escala: [0, 1, 3, 5, 7, 8, 10], tempo: 2.8 },
  guerra: { base: 165, escala: [0, 3, 5, 7, 10], tempo: 1.4 }, menu: { base: 196, escala: [0, 2, 3, 7, 9], tempo: 3.0 }, chefe: { base: 147, escala: [0, 3, 5, 7, 10], tempo: 1.2 },
};
export function volumes(efeitos, musicaV) {
  vol.efeitos = efeitos; vol.musica = musicaV;
  if (ctx) { mestre.gain.value = efeitos; musicaGanho.gain.value = musicaV; }
  if (faixa) faixa.volume = Math.min(1, musicaV * 1.6);
}
export const volumesAtuais = () => ({ ...vol });

// Chuva: ruído filtrado contínuo
let chuvaNo = null;
export function chuvaSom(ligar) {
  if (!ligar) { try { chuvaNo?.stop(); } catch {} chuvaNo = null; return; }
  iniciar(); if (chuvaNo) return;
  const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0.12;
  s.connect(f); f.connect(g); g.connect(mestre); s.start(); chuvaNo = s;
}
