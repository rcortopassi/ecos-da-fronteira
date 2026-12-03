// XP, nível e pontos de atributo/habilidade conforme o modo de dificuldade.
// ficha: { nivel, xp, modo, pontosLivres, pontosHabilidade, pontos:{FOR..SOR} }
import { DADOS } from './dados.js?v=20261203094105';
import { PRIMARIOS } from './atributos.js?v=20261203094105';

export const modo = ficha => DADOS.dificuldade[ficha.modo] || DADOS.dificuldade.normal;

export function xpNecessario(nivel) {
  const c = DADOS.dificuldade._curva;
  return Math.round(c.base * Math.pow(nivel, c.expoente));
}

export function prepararFicha(ficha) {
  ficha.nivel ??= 1; ficha.xp ??= 0; ficha.modo ??= 'normal';
  ficha.pontosLivres ??= 0; ficha.pontosHabilidade ??= modo(ficha).pontosHabilidade; ficha.habilidades ??= {};
  ficha.pontos ??= Object.fromEntries(PRIMARIOS.map(a => [a, 0]));
  return ficha;
}

// XP de um mob ajustado pela diferença de nível e pelo modo.
export function xpDoMob(ficha, mobDef) {
  const dif = mobDef.nivel - ficha.nivel;
  if (dif <= -8) return 0;
  const mult = Math.max(0.1, Math.min(1.5, 1 + dif * 0.1));
  return Math.round(mobDef.xp * mult * modo(ficha).xpMult);
}

// Soma XP e sobe de nível quantas vezes couber. Devolve quantos níveis subiu.
export function ganharXp(ficha, qtd) {
  const max = DADOS.dificuldade._curva.nivelMax;
  let subiu = 0;
  ficha.xp += qtd;
  while (ficha.nivel < max && ficha.xp >= xpNecessario(ficha.nivel)) {
    ficha.xp -= xpNecessario(ficha.nivel);
    ficha.nivel++; subiu++;
    ficha.pontosLivres += modo(ficha).pontosAtributo;
    ficha.pontosHabilidade += modo(ficha).pontosHabilidade;
  }
  if (ficha.nivel >= max) ficha.xp = 0;
  return subiu;
}

export function distribuirPonto(ficha, atributo) {
  if (ficha.pontosLivres <= 0 || !PRIMARIOS.includes(atributo)) return false;
  ficha.pontos[atributo]++; ficha.pontosLivres--;
  return true;
}

// Penalidade de morte: perde fração do XP do nível atual (nunca desce de nível).
export function penalidadeMorte(ficha) {
  const perda = Math.round(xpNecessario(ficha.nivel) * modo(ficha).perdaXpMorte);
  ficha.xp = Math.max(0, ficha.xp - perda);
  return { perda, definitiva: modo(ficha).morteDefinitiva };
}
