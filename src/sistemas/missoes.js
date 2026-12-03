// Missões: aceitar com o NPC, progresso por abates (mobs ou soldados inimigos) ou itens na mochila,
// entrega com recompensa (XP, moedas, itens). Estado em ficha.missoes = { id: { estado, prog } }.
import { DADOS } from './dados.js?v=20261203094105';
import { adicionar, item } from './itens.js?v=20261203094105';

const lista = () => DADOS.missoes;
// texto conforme a facção (no Pacto a história é contada do outro lado)
export const txt = (f, m, campo) => (f.faccao === 'pacto' && m.pacto?.[campo]) || m[campo];
export const missao = id => lista().find(m => m.id === id);
const est = (f, id) => f.missoes?.[id];
const contar = (f, id) => f.inventario.reduce((t, s) => t + (s?.id === id ? s.qtd : 0), 0);

export function progresso(f, m) {
  const e = est(f, m.id); if (!e) return 0;
  if (m.tipo === 'falar') return m.qtd; // capítulo de conversa: pronto ao aceitar
  return m.tipo === 'coletar' ? Math.min(m.qtd, contar(f, m.item)) : Math.min(m.qtd, e.prog || 0);
}
export const pronta = (f, m) => est(f, m.id)?.estado === 'ativa' && progresso(f, m) >= m.qtd;

// Situação de cada missão do NPC: disponivel | ativa | pronta | (oculta)
export function doNpc(f, npcId) {
  return lista().filter(m => m.npc === npcId).map(m => {
    const e = est(f, m.id);
    if (e?.estado === 'concluida') return null;
    if (e?.estado === 'ativa') return { m, sit: pronta(f, m) ? 'pronta' : 'ativa' };
    if (m.requer && est(f, m.requer)?.estado !== 'concluida') return null;
    return { m, sit: f.nivel >= m.nivel ? 'disponivel' : 'bloqueada' };
  }).filter(Boolean);
}
export const marcadorNpc = (f, npcId) => { const s = doNpc(f, npcId).map(x => x.sit); return s.includes('pronta') ? '?' : s.includes('disponivel') ? '!' : ''; };
export const ativas = f => lista().filter(m => est(f, m.id)?.estado === 'ativa');

export function aceitar(f, id) { f.missoes ??= {}; f.missoes[id] = { estado: 'ativa', prog: 0 }; }

export function registrarAbate(f, alvo) {
  let mudou = false;
  for (const m of ativas(f)) {
    const e = f.missoes[m.id];
    const conta = m.tipo === 'matar' ? m.alvo.includes(alvo.def?.id) : m.tipo === 'abates' ? (alvo.def?.soldado && alvo.def.faccao !== f.faccao) : false;
    if (conta && e.prog < m.qtd) { e.prog++; mudou = true; }
  }
  return mudou;
}

// Entrega: consome itens de coleta, dá recompensa. darXp é do jogador (sobe nível).
export function entregar(f, id, darXp) {
  const m = missao(id); if (!pronta(f, m)) return { ok: false, motivo: 'Ainda não concluída' };
  const livres = f.inventario.filter(s => !s).length;
  if (livres < (m.recompensa.itens?.length || 0)) return { ok: false, motivo: 'Libere espaço na mochila' };
  if (m.tipo === 'coletar') {
    let falta = m.qtd;
    for (let i = 0; i < f.inventario.length && falta; i++) { const s = f.inventario[i]; if (s?.id === m.item) { const n = Math.min(falta, s.qtd); s.qtd -= n; falta -= n; if (!s.qtd) f.inventario[i] = null; } }
  }
  f.missoes[id].estado = 'concluida';
  f.moedas += m.recompensa.moedas || 0;
  for (const [iid, q] of m.recompensa.itens || []) adicionar(f, iid, q);
  darXp(m.recompensa.xp || 0);
  return { ok: true, conclusao: txt(f, m, 'conclusao'), fim: !!m.fim, titulo: txt(f, m, 'nome'), texto: `+${m.recompensa.xp} XP${m.recompensa.moedas ? `, +${m.recompensa.moedas} moedas` : ''}${(m.recompensa.itens || []).map(([iid, q]) => `, ${q > 1 ? q + 'x ' : ''}${item(iid).nome}`).join('')}` };
}
