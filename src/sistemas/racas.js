// Raças: nome de classe próprio de cada raça e visual Mixamo por raça e classe.
import { DADOS } from './dados.js?v=20261203101428';

export const nomeClasse = (f) => DADOS.racas[f.raca]?.nomes?.[f.classe] || DADOS.classes[f.classe]?.nome || f.classe;
export const descClasse = (raca, classe) => DADOS.racas[raca]?.descricoes?.[classe] || '';

// Visual Mixamo: o da raça e classe, senão o padrão da classe com a tinta da raça
export function visualMx(raca, classe) {
  const mx = DADOS.modelos.mixamo, rc = DADOS.modelos.racas[raca] || {};
  const base = mx?.classes?.[classe]; if (!base) return null;
  const pr = mx.racas?.[raca]?.[classe];
  if (!pr) return { ...base, escala: rc.escala || 1, tinta: rc.tinta };
  return { ...base, ...pr, anim: { ...base.anim, ...pr.anim }, armaPropria: !!pr.armaPropria };
}

// Saves antigos: raças e classes que mudaram
const RACA_VELHA = { silvano: 'elfo', anao: 'humano', umbral: 'veil', gigante: 'nodor', feral: 'nodor' };
const CLASSE_TROCA = { aurora: { furtivo: 'lutador', mago: 'curandeiro', runico: 'guardiao', carrasco: 'lutador' }, pacto: { lutador: 'carrasco', guardiao: 'runico', arqueiro: 'furtivo', curandeiro: 'mago' } };
export function migrarFicha(f) {
  if (!f) return f;
  if (RACA_VELHA[f.raca]) f.raca = RACA_VELHA[f.raca];
  const r = DADOS.racas[f.raca]; if (!r) { f.raca = DADOS.faccoes[f.faccao].racas[0]; }
  const rr = DADOS.racas[f.raca];
  if (!rr.classes.includes(f.classe)) f.classe = CLASSE_TROCA[f.faccao]?.[f.classe] || rr.classes[0];
  return f;
}
