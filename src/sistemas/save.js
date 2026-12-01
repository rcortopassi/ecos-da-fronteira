// Salvar/carregar no localStorage. Um espaço de save (v1).
const CHAVE = 'jogo-rpg-save-v1';
export function salvar(estado) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...estado, data: new Date().toISOString() })); return true; }
  catch (e) { console.warn('Falha ao salvar', e); return false; }
}
export function carregar() {
  try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { return null; }
}
export function apagar() { localStorage.removeItem(CHAVE); }
