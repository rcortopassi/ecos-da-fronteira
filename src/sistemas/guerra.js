// Zona de guerra: definição dos soldados de cada facção, patentes por abates e bônus da patente.
import { DADOS } from './dados.js?v=20261203100021';

export function patenteDe(ficha) {
  const ps = DADOS.patentes, a = ficha.abates || 0;
  let atual = ps[0];
  for (const p of ps) if (a >= p.abates) atual = p;
  return atual;
}
export function proximaPatente(ficha) {
  return DADOS.patentes.find(p => p.abates > (ficha.abates || 0)) || null;
}
export const bonusPatente = ficha => patenteDe(ficha).bonus;

// Monta o "def" de um soldado (mesmo formato dos mobs) a partir de guerra.json.
// O nível acompanha o do jogador (do mesmo nível a 2 acima) e os atributos sobem com ele;
// soldados são de elite. Todos ganham o multiplicador 'forca.todos'; a facção inimiga do jogador
// ganha ainda 'forca.inimigos', para o jogador fazer diferença sem atropelar a batalha.
const INTEIROS = new Set(['vidaMax', 'ataque', 'defesa', 'resistMagica', 'acerto', 'xp']);
function multiplicar(def, m) { if (m) for (const [k, v] of Object.entries(m)) if (typeof def[k] === 'number') def[k] = INTEIROS.has(k) ? Math.round(def[k] * v) : def[k] * v; }

export function sortearTipo(faccao) {
  const l = DADOS.guerra.soldados[faccao], tot = l.reduce((s, b) => s + (b.peso || 1), 0);
  let x = Math.random() * tot;
  for (let i = 0; i < l.length; i++) if ((x -= l[i].peso || 1) <= 0) return i;
  return 0;
}

export function defSoldado(faccao, tipo, nivelJogador = 4, inimigo = false) {
  const G = DADOS.guerra, base = G.soldados[faccao][tipo];
  const def = { ...G.baseCorpo, ...(base.distancia ? G.baseDistancia : {}), ...(base.magia ? G.baseMagia : {}), ...base, faccao, soldado: true, agressivo: true, id: 'soldado' };
  delete def.mult;
  const nv = Math.max(G.baseCorpo.nivel, nivelJogador + Math.floor(Math.random() * 3)), k = nv - G.baseCorpo.nivel;
  def.nivel = nv;
  def.vidaMax = Math.round(def.vidaMax * 1.7 * (1 + 0.2 * k));
  def.ataque = Math.round(def.ataque * 1.45 * (1 + 0.13 * k));
  def.defesa = Math.round(def.defesa * 1.25 * (1 + 0.12 * k)); def.resistMagica = Math.round(def.resistMagica * (1 + 0.12 * k));
  def.acerto = Math.round(def.acerto * (1 + 0.1 * k)); def.xp = Math.round(def.xp * (1 + 0.25 * k));
  def.esquiva = Math.min(0.2, def.esquiva + 0.004 * k); def.critico = Math.min(0.3, def.critico + 0.004 * k);
  def.intervalo *= 0.85; def.velocidade *= 1.08; def.visao = 28;
  multiplicar(def, base.mult); multiplicar(def, G.forca?.todos); if (inimigo) { multiplicar(def, G.forca?.inimigos); def.xp = Math.round(def.xp * 1.4); }
  def.fugirAbaixo = 0.22; // recuam feridos para se curar e voltam
  def.elite = true;
  if (base.elementos) { def.elemento = base.elementos[Math.floor(Math.random() * base.elementos.length)]; def.nome = base.nomes?.[def.elemento] || def.nome; }
  const md = DADOS.modelos.soldados[faccao]?.[tipo];
  if (md) def.modelo = { ...md, capa: DADOS.modelos.faccoes[faccao] };
  const cls = base.mx && DADOS.modelos.mixamo?.classes?.[base.mx.classe];
  const mx = base.mx ? { ...base.mx, anim: { ...(cls?.anim || {}), ...(base.mx.anim || {}) } } : DADOS.modelos.mixamo?.soldados?.[faccao]?.[tipo];
  if (mx) def._mx = mx;
  delete def.mx;
  return def;
}
