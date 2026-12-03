// Ponto de entrada: carrega dados, mostra o menu e troca entre mapas (cada mapa é uma cena).
import { carregarDados } from './sistemas/dados.js?v=20261203102947';
import { criarMundo } from './cenas/Mundo.js?v=20261203102947';
import { mostrarMenu } from './cenas/Menu.js?v=20261203102947';
import { criarVitrine } from './cenas/Vitrine.js?v=20261203102947';
import { salvar } from './sistemas/save.js?v=20261203102947';

const canvas = document.getElementById('jogo');
const engine = new BABYLON.Engine(canvas, true, { stencil: true });
await carregarDados();
let mundo = null, vitrine = null;

const carregando = txt => { const d = document.createElement('div'); d.className = 'carregando'; d.textContent = txt; document.body.appendChild(d); return () => d.remove(); };

async function iniciar(estado) {
  if (vitrine) { vitrine.destruir(); vitrine = null; }
  const fim = carregando('Carregando ' + (estado.mapa ? '...' : ''));
  try { mundo = await criarMundo(engine, canvas, estado, nav); }
  catch (e) { console.error(e); alert('Erro ao carregar o mapa: ' + e.message); }
  fim();
}
const nav = {
  irMenu() { if (mundo) { mundo.salvar(); mundo.destruir(); mundo = null; } menu(); },
  trocarMapa(m, para) {
    const est = m.estado(); est.mapa = para; est.pos = null;
    salvar(est); mundo = null; m.destruir(); iniciar(est);
  },
};
function menu() {
  vitrine = criarVitrine(engine);
  mostrarMenu({
    aoEscolher: f => vitrine?.mostrar(f)?.catch(e => console.warn("vitrine", e)),
    aoNovo: ficha => { const est = { ficha, mapa: 'vila', pos: null }; salvar(est); iniciar(est); },
    aoContinuar: est => iniciar(est),
  });
}
// Uma exceção num quadro não pode derrubar o laço (senão a tela congela); registra e segue.
let ultimoErro = 0;
engine.runRenderLoop(() => {
  const c = mundo?.cena || vitrine?.cena;
  if (!c || !c.activeCamera) return;
  try { c.render(); } catch (e) { if (performance.now() - ultimoErro > 2000) { ultimoErro = performance.now(); console.error('[quadro]', e); } }
});
window.addEventListener('resize', () => engine.resize());
window.addEventListener('beforeunload', () => mundo?.salvar());
window.__jogo = { engine, nav, get mundo() { return mundo; } };
menu();
