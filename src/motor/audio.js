// Sons e música gerados por código (Web Audio), sem arquivos externos: originais e livres.
let ctx, mestre, musicaGanho, musicaAtiva = null;
const vol = { efeitos: 0.5, musica: 0.25 };

function iniciar() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  mestre = ctx.createGain(); mestre.gain.value = vol.efeitos; mestre.connect(ctx.destination);
  carregarAmostras();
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

// Gravações reais (assets/sons; CC0 e CC-BY, ver CREDITOS.md). Cada grupo tem variações sorteadas.
const amostras = {}; let indiceAmostras = null;
async function carregarAmostras() {
  if (indiceAmostras) return; indiceAmostras = {};
  const base = window.__sonsBase ?? 'assets/sons/';
  try { indiceAmostras = await (await fetch(base + 'indice.json')).json(); } catch { return; }
  for (const [g, n] of Object.entries(indiceAmostras)) for (let i = 1; i <= n; i++)
    fetch(`${base}${g}_${i}.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => (amostras[g] ||= []).push(buf)).catch(() => {});
}
function amostra(g, { vol = 1, taxa = 1, atraso = 0, varia = 0.06 } = {}) {
  const l = amostras[g]; if (!l?.length) return false;
  const s = ctx.createBufferSource(), gn = ctx.createGain();
  s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = taxa * (1 + (Math.random() * 2 - 1) * varia);
  gn.gain.value = vol * fator * 0.8; s.connect(gn); gn.connect(mestre); s.start(ctx.currentTime + atraso); return true;
}
const ou = (g, op, sint) => () => { if (!amostra(g, op)) sint?.(); };

const SONS = {
  espada: () => SONS.corte(),
  flecha: () => SONS.arco_solta(),
  magia: ou('magia_lanca', { vol: 0.75 }, () => tom(500, 0.35, { ate: 1200, ganho: 0.15 })),
  acerto: ou('hit', { vol: 0.65 }, () => ruido(0.08, { filtro: 900, ganho: 0.4 })),
  critico: () => { amostra('hit', { vol: 0.8 }); amostra('choque', { vol: 0.5 }) || ruido(0.12, { filtro: 1200, ganho: 0.5 }); },
  dano: ou('hit', { vol: 0.7, taxa: 0.85 }, () => ruido(0.1, { filtro: 600, ganho: 0.3 })),
  esquiva: () => ruido(0.25, { filtro: 1500, ganho: 0.2, tipoFiltro: 'lowpass' }),
  aviso: () => tom(320, 0.12, { tipo: 'square', ganho: 0.05 }),
  nivel: () => [523, 659, 784, 1047].forEach((f, i) => tom(f, 0.35, { tipo: 'triangle', ganho: 0.15, atraso: i * 0.1 })),
  moeda: () => { tom(1320, 0.08, { tipo: 'square', ganho: 0.06 }); tom(1760, 0.12, { tipo: 'square', ganho: 0.06, atraso: 0.07 }); },
  item: () => tom(880, 0.2, { tipo: 'triangle', ate: 1320, ganho: 0.1 }),
  habilidade: ou('feitico', { vol: 0.7 }),
  cura: ou('agua', { vol: 0.7 }, () => [660, 880, 990].forEach((f, i) => tom(f, 0.4, { ganho: 0.1, atraso: i * 0.08 }))),
  morte: () => [392, 330, 262, 196].forEach((f, i) => tom(f, 0.5, { tipo: 'triangle', ganho: 0.15, atraso: i * 0.18 })),
  clique: () => tom(600, 0.05, { tipo: 'square', ganho: 0.04 }),
  refino_ok: () => [784, 988, 1319].forEach((f, i) => tom(f, 0.3, { tipo: 'triangle', ganho: 0.12, atraso: i * 0.08 })),
  refino_falha: () => { tom(300, 0.5, { tipo: 'sawtooth', ate: 100, ganho: 0.12 }); ruido(0.3, { filtro: 400, ganho: 0.3 }); },
  agua: () => { ruido(0.35, { filtro: 900, ganho: 0.35, tipoFiltro: 'lowpass' }); ruido(0.2, { filtro: 2500, ganho: 0.15, atraso: 0.08 }); },
  braçada: () => ruido(0.18, { filtro: 1200, ganho: 0.12, tipoFiltro: 'lowpass' }),
  portal: () => tom(200, 0.8, { tipo: 'sine', ate: 800, ganho: 0.15 }),
  // combate (estilo MMO): esforço, lâmina, metal, arco, magias por elemento
  esforco: ou('esforco', { vol: 0.8 }, () => { const f = vozM(); voz(f, 0.2, { ate: f * 0.72, ganho: 0.3 }); }),
  esforco_f: ou('esforco_f', { vol: 0.8 }, () => { const f = vozF(); voz(f, 0.2, { ate: f * 0.78, f1: 880, f2: 1650, ganho: 0.26 }); }),
  dor: ou('dor', { vol: 0.85 }),
  dor_f: ou('dor_f', { vol: 0.85 }),
  grito_morte: ou('grito_morte', { vol: 0.9 }),
  grito_morte_f: ou('grito_morte_f', { vol: 0.9 }),
  corte: ou('corte', { vol: 0.8 }, () => ruido(0.24, { filtro: 500, ate: 3500, q: 1.6, ganho: 0.32, ataque: 0.09 })),
  choque: ou('choque', { vol: 0.85 }, () => ruido(0.05, { filtro: 5000, tipoFiltro: 'highpass', ganho: 0.45 })),
  carne: ou('hit', { vol: 0.7 }, () => ruido(0.1, { filtro: 650, tipoFiltro: 'lowpass', ganho: 0.55 })),
  arco_tensao: ou('rangido', { vol: 0.45, taxa: 1.2 }, () => ruido(0.5, { filtro: 280, ate: 950, q: 9, ganho: 0.22, ataque: 0.35 })),
  arco_solta: () => { amostra('corte', { vol: 0.6, taxa: 1.8 }) || ruido(0.3, { filtro: 2600, ate: 1100, q: 2, ganho: 0.15 }); ruido(0.06, { filtro: 3000, ganho: 0.2 }); },
  flecha_crava: () => { amostra('madeira', { vol: 0.6, taxa: 1.3 }) || amostra('flecha_crava', { vol: 0.7 }) || ruido(0.05, { filtro: 1800, q: 2, ganho: 0.45 }); },
  conjurar: ou('conjurar', { vol: 0.55 }),
  fogo_lanca: ou('feitico_fogo', { vol: 0.9 }, () => ruido(0.6, { filtro: 300, ate: 2400, tipoFiltro: 'lowpass', ganho: 0.5, ataque: 0.05 })),
  fogo_explode: ou('fogo_explode', { vol: 0.9 }, () => ruido(1.1, { filtro: 1400, ate: 120, tipoFiltro: 'lowpass', ganho: 0.75 })),
  gelo_lanca: () => { amostra('magia_lanca', { vol: 0.7, taxa: 1.3 }); amostra('vento', { vol: 0.35, taxa: 1.8 }); },
  gelo_quebra: ou('gelo_quebra', { vol: 0.9 }, () => ruido(0.3, { filtro: 3500, tipoFiltro: 'highpass', ganho: 0.45 })),
  vento_lanca: ou('vento', { vol: 0.85 }, () => ruido(1.1, { filtro: 300, ate: 1900, q: 4, ganho: 0.42, ataque: 0.3 })),
  vento_atinge: () => { amostra('vento', { vol: 0.7, taxa: 1.4 }); amostra('hit', { vol: 0.6 }) || ruido(0.3, { filtro: 400, tipoFiltro: 'lowpass', ganho: 0.4 }); },
};
// Som próprio de cada habilidade: [grupo, atraso, taxa, volume]; '@esforco'/'@grito' seguem a voz do personagem
const HAB = {
  golpe_brutal: [['slam'], ['@esforco']], giro_cortante: [['blade'], ['corte', 0.15], ['@esforco']], grito_guerra: [['@grito', 0, 1.05], ['corrente', 0.1, 1, 0.4]],
  pancada_escudo: [['metal_pesado'], ['slam', 0.05, 1, 0.6], ['@esforco']], tremor: [['terra'], ['explosao', 0, 0.6, 0.7], ['pedras', 0.15]], muralha: [['corrente'], ['metal_pesado', 0.25, 0.8, 0.6]],
  punhalada: [['faca'], ['hit', 0.08, 1, 0.6]], lamina_venenosa: [['faca'], ['veneno', 0.1], ['gosma', 0.2, 1, 0.5]], passo_sombrio: [['estranho'], ['pano', 0.05]],
  tiro_certeiro: [['rangido', 0, 1.3, 0.5], ['corte', 0.25, 1.8]], chuva_flechas: [['rangido', 0, 1.2, 0.5], ...[0.2, 0.3, 0.4, 0.5, 0.65].map(t => ['corte', t, 2, 0.55])],
  flecha_atordoante: [['rangido', 0, 1.3, 0.5], ['corte', 0.25, 1.8], ['metal_pesado', 0.35, 1.4, 0.5]],
  lanca_gelo: [['magia_lanca', 0, 1.3], ['gelo_quebra', 0.1, 1, 0.6]], bola_fogo: [['feitico_fogo'], ['conjurar', 0, 1, 0.5]], escudo_arcano: [['feitico'], ['conjurar', 0.05, 1, 0.5]],
  luz_restauradora: [['agua'], ['feitico', 0.1, 1.2, 0.5]], castigo_sagrado: [['trovao'], ['feitico', 0.05]], bencao: [['feitico', 0, 1.15], ['agua', 0.1, 1, 0.5]],
  corte_runico: [['blade'], ['terra', 0.1, 1, 0.6]], explosao_runica: [['explosao'], ['terra', 0.05]], egide_runica: [['pedras'], ['metal_pesado', 0.15, 0.8]],
  machadada: [['machado'], ['slam', 0.05, 1, 0.7], ['@esforco']], redemoinho_sangue: [['blade'], ['corte', 0.12], ['corte', 0.26], ['@esforco']], sede_sangue: [['rugido', 0, 1.1, 0.7], ['@esforco', 0.1]],
};
export function somHabilidade(id, voz = 'm') {
  const l = HAB[id]; if (!l || !ctx || ctx.state !== 'running') return false;
  let ok = false;
  for (const [g0, atraso = 0, taxa = 1, vol = 1] of l) {
    const g = g0 === '@esforco' ? (voz === 'f' ? 'esforco_f' : 'esforco') : g0 === '@grito' ? (voz === 'f' ? 'grito_morte_f' : 'grito_morte') : g0;
    ok = amostra(g, { atraso, taxa, vol }) || ok;
  }
  return ok;
}
export const vozDaClasse = classe => (classe === 'arqueiro' || classe === 'curandeiro' ? 'f' : 'm');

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
