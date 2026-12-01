// Opções gráficas salvas no navegador: qualidade (alta, média, baixa), sombras, grama, brilho, resolução.
const CHAVE = 'jogo-rpg-opcoes';
const PRESETS = { alta: { sombras: true, grama: true, brilho: true, escala: 1 }, media: { sombras: true, grama: true, brilho: false, escala: 1.25 }, baixa: { sombras: false, grama: false, brilho: false, escala: 1.6 } };
export function lerOpcoes() { try { return { qualidade: 'alta', ...PRESETS.alta, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return { qualidade: 'alta', ...PRESETS.alta }; } }
export function salvarOpcoes(o) { try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch {} }
export const preset = q => ({ qualidade: q, ...PRESETS[q] });
export function aplicarOpcoes(o, { engine, sol, pipeline, cena }) {
  engine.setHardwareScalingLevel(o.escala || 1);
  if (sol) sol.shadowEnabled = !!o.sombras;
  if (pipeline) pipeline.bloomEnabled = !!o.brilho;
  for (const m of cena.meshes) if (m.name === 'grama' || m.name === 'flor_merged') m.setEnabled(!!o.grama);
}
export function telaCheia() {
  const d = document;
  if (d.fullscreenElement) d.exitFullscreen?.(); else d.documentElement.requestFullscreen?.().catch(() => {});
}
