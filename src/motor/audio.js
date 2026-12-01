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

function tom(freq, dur, { tipo = 'sine', ganho = 0.3, ate = null, atraso = 0, destino } = {}) {
  const t0 = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(freq, t0);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(ganho, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(destino || mestre); o.start(t0); o.stop(t0 + dur + 0.05);
}
function ruido(dur, { ganho = 0.3, filtro = 2000, tipoFiltro = 'bandpass', atraso = 0 } = {}) {
  const t0 = ctx.currentTime + atraso, n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = tipoFiltro; f.frequency.value = filtro; g.gain.value = ganho;
  s.connect(f); f.connect(g); g.connect(mestre); s.start(t0);
}

const SONS = {
  espada: () => ruido(0.18, { filtro: 3500, ganho: 0.35 }),
  flecha: () => { ruido(0.12, { filtro: 5000, ganho: 0.25 }); tom(900, 0.1, { tipo: 'triangle', ate: 400, ganho: 0.08 }); },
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
};
export function som(nome) { if (!ctx || ctx.state !== 'running') return; SONS[nome]?.(); }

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
