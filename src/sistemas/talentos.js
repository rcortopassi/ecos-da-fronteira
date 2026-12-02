// Talentos passivos: 1 ponto por nível a partir do 5; cada talento até 5 níveis.
import { DADOS } from './dados.js?v=20261202113457';
export const pontosTotais = f => Math.max(0, f.nivel - 4);
export const gastos = f => Object.values(f.talentos || {}).reduce((a, b) => a + b, 0);
export const livres = f => pontosTotais(f) - gastos(f);
export const rankT = (f, id) => f.talentos?.[id] || 0;
export function aprenderTalento(f, id) {
  const t = DADOS.talentos.find(x => x.id === id);
  if (livres(f) < 1) return { ok: false, motivo: 'Sem pontos de talento (1 por nível a partir do 5)' };
  if (rankT(f, id) >= t.max) return { ok: false, motivo: 'Talento no máximo' };
  f.talentos ??= {}; f.talentos[id] = rankT(f, id) + 1; return { ok: true };
}
// Aplica nos atributos derivados (depois de equipamento e buffs)
export function aplicarTalentos(st, f) {
  for (const t of DADOS.talentos) {
    const r = rankT(f, t.id); if (!r) continue;
    for (const [k, v] of Object.entries(t.efeito)) {
      if (k === 'recargaEsquiva') st.multEsquiva = (st.multEsquiva || 1) * (1 + v * r);
      else if (['critico', 'esquiva'].includes(k)) st[k] += v * r;
      else st[k] = +(st[k] * (1 + v * r)).toFixed(2);
    }
  }
  for (const k of ['vidaMax', 'manaMax', 'ataque', 'defesa', 'resistMagica']) st[k] = Math.round(st[k]);
  return st;
}
