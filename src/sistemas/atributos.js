// Atributos primários (FOR, DES, VIT, INT, SAB, SOR) -> valores derivados.
// Fórmulas centralizadas aqui; constantes ajustáveis no balanceamento (etapa 14).
import { DADOS } from './dados.js?v=20261203100021';

export const PRIMARIOS = ['FOR', 'DES', 'VIT', 'INT', 'SAB', 'SOR'];

// Soma raça + bônus de classe + pontos distribuídos + bônus de equipamento.
export function primarios(ficha, extras = {}) {
  const raca = DADOS.racas[ficha.raca], classe = DADOS.classes[ficha.classe];
  const r = {};
  for (const a of PRIMARIOS)
    r[a] = raca.base[a] + (classe.bonus[a] || 0) + (ficha.pontos?.[a] || 0) + (extras[a] || 0);
  return r;
}

export function derivados(ficha, extras = {}) {
  const p = primarios(ficha, extras), classe = DADOS.classes[ficha.classe], n = ficha.nivel || 1;
  const atk = p[classe.atributoAtaque];
  return {
    primarios: p,
    vidaMax: Math.round(80 + p.VIT * 10 + n * classe.porNivel.vida),
    manaMax: Math.round(30 + p.SAB * 6 + p.INT * 3 + n * classe.porNivel.mana),
    ataque: Math.round(atk * 2 + n * 1.5 + (extras.ataque || 0)),
    tipoDano: classe.tipoDano,
    alcance: classe.alcance,
    defesa: Math.round(p.VIT * 1.2 + p.FOR * 0.3 + (extras.defesa || 0)),
    resistMagica: Math.round(p.SAB * 1.2 + p.INT * 0.3 + (extras.resistMagica || 0)),
    acerto: Math.round(p.DES * 1.5 + n + (extras.acerto || 0)),
    esquiva: Math.min(0.4, p.DES * 0.004),          // fração
    critico: Math.min(0.5, 0.03 + p.SOR * 0.004),  // fração
    multCritico: 1.5 + p.SOR * 0.005,
    regenVida: +(p.VIT * 0.05).toFixed(2),          // por segundo, fora de combate
    regenMana: +(p.SAB * 0.08).toFixed(2),
  };
}

// Valida combinação facção/raça/classe vinda da criação de personagem.
export function combinacaoValida(faccao, raca, classe) {
  const r = DADOS.racas[raca];
  return !!r && r.faccao === faccao && r.classes.includes(classe);
}
