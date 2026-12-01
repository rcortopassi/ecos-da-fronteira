// Zona de guerra: definição dos soldados de cada facção, patentes por abates e bônus da patente.
import { DADOS } from './dados.js';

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
export function defSoldado(faccao, tipo) {
  const G = DADOS.guerra, base = G.soldados[faccao][tipo];
  const def = { ...G.baseCorpo, ...(base.distancia ? G.baseDistancia : {}), ...base, faccao, soldado: true, agressivo: true, id: 'soldado' };
  const md = DADOS.modelos.soldados[faccao][tipo];
  def.modelo = { ...md, capa: DADOS.modelos.faccoes[faccao] };
  const mx = DADOS.modelos.mixamo?.soldados?.[faccao]?.[tipo]; if (mx) def._mx = mx;
  return def;
}
