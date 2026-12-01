// Fórmulas de combate: acerto, crítico, mitigação por defesa. Sem efeitos visuais.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// a, d: objetos com { ataque, tipoDano, acerto, esquiva, critico, multCritico, defesa, resistMagica }
export function calcularGolpe(a, d, mult = 1) {
  const chance = clamp(0.9 + (a.acerto - d.acerto) * 0.005 - d.esquiva, 0.5, 0.98);
  if (Math.random() > chance) return { acertou: false, critico: false, dano: 0 };
  const critico = Math.random() < a.critico;
  const def = a.tipoDano === 'magico' ? d.resistMagica : d.defesa;
  const mitig = def / (def + 60);
  let dano = a.ataque * mult * (0.9 + Math.random() * 0.2) * (1 - mitig);
  if (critico) dano *= a.multCritico;
  return { acertou: true, critico, dano: Math.max(1, Math.round(dano)) };
}

// Aplica o dano numa entidade com { vida, morto, aoMorrer? } e devolve se matou.
export function aplicarDano(alvo, golpe) {
  if (alvo.morto || !golpe.acertou) return false;
  alvo.vida = Math.max(0, alvo.vida - golpe.dano);
  if (alvo.vida === 0) { alvo.morto = true; alvo.aoMorrer?.(); return true; }
  return false;
}
