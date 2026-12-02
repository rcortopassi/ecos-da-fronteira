// Zona de guerra: definição dos soldados de cada facção, patentes por abates e bônus da patente.
import { DADOS } from './dados.js?v=20261202113457';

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
// soldados são de elite: bem mais fortes que mobs comuns do mesmo nível.
export function defSoldado(faccao, tipo, nivelJogador = 4) {
  const G = DADOS.guerra, base = G.soldados[faccao][tipo];
  const def = { ...G.baseCorpo, ...(base.distancia ? G.baseDistancia : {}), ...base, faccao, soldado: true, agressivo: true, id: 'soldado' };
  const nv = Math.max(G.baseCorpo.nivel, nivelJogador + Math.floor(Math.random() * 3)), k = nv - G.baseCorpo.nivel;
  def.nivel = nv;
  def.vidaMax = Math.round(def.vidaMax * 1.7 * (1 + 0.2 * k));
  def.ataque = Math.round(def.ataque * 1.45 * (1 + 0.13 * k));
  def.defesa = Math.round(def.defesa * 1.25 * (1 + 0.12 * k)); def.resistMagica = Math.round(def.resistMagica * (1 + 0.12 * k));
  def.acerto = Math.round(def.acerto * (1 + 0.1 * k)); def.xp = Math.round(def.xp * (1 + 0.25 * k));
  def.esquiva = Math.min(0.2, def.esquiva + 0.004 * k); def.critico = Math.min(0.25, def.critico + 0.004 * k);
  def.intervalo *= 0.85; def.velocidade *= 1.08; def.visao = 28;
  def.fugirAbaixo = 0.22; // recuam feridos para se curar e voltam
  def.elite = true;
  const md = DADOS.modelos.soldados[faccao][tipo];
  def.modelo = { ...md, capa: DADOS.modelos.faccoes[faccao] };
  const mx = DADOS.modelos.mixamo?.soldados?.[faccao]?.[tipo]; if (mx) def._mx = mx;
  return def;
}
