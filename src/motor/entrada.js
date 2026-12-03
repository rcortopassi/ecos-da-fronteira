// Entrada: WASD move (Shift anda), setas giram a câmera, mouse mira no chão (ponto sob o cursor), botão esquerdo
// segurado ataca, botão direito gira a câmera, Espaço esquiva. Teclas ignoradas ao digitar em campos.
export function criarEntrada(cena, canvas) {
  const teclas = new Set();
  const ent = { teclas, mira: null, atacando: false, aoTecla: null };
  const digitando = e => ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName);
  const kd = e => {
    if (digitando(e)) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) ent.aoTecla?.(e.code);
    teclas.add(e.code);
  };
  const ku = e => teclas.delete(e.code);
  // ataque só com clique esquerdo puro (Ctrl/Alt/Cmd + clique gira a câmera no trackpad do Mac)
  const pd = e => { if (e.button === 0 && !e.ctrlKey && !e.altKey && !e.metaKey) ent.atacando = true; ent.usandoGp = false; };
  // qualquer evento de mouse que mostre o botão esquerdo solto encerra o ataque (soltou fora da janela, sobre o HUD
  // ou em acorde com o botão direito da câmera, quando o navegador não manda pointerup do esquerdo)
  const pm = e => { if (e.type === 'pointermove' && e.target === canvas) ent.usandoGp = false; if (ent.atacando && e.pointerType !== 'touch' && !(e.buttons & 1)) ent.atacando = false; };
  const pu = e => { if (e.button === 0 || e.type === 'pointercancel' || !(e.buttons & 1)) ent.atacando = false; };
  const bl = () => { teclas.clear(); ent.atacando = false; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  canvas.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm, true); window.addEventListener('mousemove', pm, true); window.addEventListener('mouseup', pu, true); window.addEventListener('lostpointercapture', pu, true); window.addEventListener('pointerup', pu, true); window.addEventListener('pointercancel', pu); window.addEventListener('blur', bl); document.addEventListener('visibilitychange', bl);
  ent.destruir = () => {
    window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
    canvas.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm, true); window.removeEventListener('mousemove', pm, true); window.removeEventListener('mouseup', pu, true); window.removeEventListener('lostpointercapture', pu, true); window.removeEventListener('pointerup', pu, true); window.removeEventListener('pointercancel', pu); window.removeEventListener('blur', bl); document.removeEventListener('visibilitychange', bl);
  };
  // Gamepad: analógico esquerdo move, direito gira a câmera (Mundo), RT ataca, botões viram teclas
  const MAPA_GP = { 0: 'Space', 1: 'Digit4', 2: 'Digit2', 3: 'Digit3', 4: 'KeyQ', 5: 'KeyR', 6: 'KeyP', 8: 'KeyM', 9: 'Escape', 12: 'KeyI', 13: 'KeyC', 14: 'KeyK', 15: 'KeyT' };
  let antes = [];
  const zona = v => Math.abs(v) < 0.2 ? 0 : v;
  cena.onBeforeRenderObservable.add(() => {
    const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
    ent.gp = gp || null;
    if (!gp) return;
    const bt = gp.buttons.map(b => b.pressed);
    bt.forEach((p, i) => { if (p && !antes[i] && MAPA_GP[i]) { ent.usandoGp = true; ent.aoTecla?.(MAPA_GP[i]); } });
    // gatilho: só vale controle no mapeamento padrão e movimento em relação ao repouso medido ao conectar
    // (há controles cujo gatilho descansa em 0,5 ou 1, o que fazia o personagem atirar sem parar)
    const v7 = gp.buttons[7]?.value || 0;
    if (ent.gpId !== gp.id) { ent.gpId = gp.id; ent.gpRepouso = v7; }
    const rt = gp.mapping === 'standard' && v7 > 0.4 && v7 - ent.gpRepouso > 0.3;
    if (rt || (antes[7] && !rt)) { ent.atacando = rt; ent.usandoGp = true; }
    if (gp.mapping === 'standard' && gp.axes.some(a => Math.abs(a) > 0.3)) ent.usandoGp = true;
    antes = bt;
  });
  cena.onBeforeRenderObservable.add(() => {
    if (ent.usandoGp) return; // com gamepad a mira é automática (Mundo)
    const hit = cena.pick(cena.pointerX, cena.pointerY, m => m.name === 'chao');
    if (hit?.hit) ent.mira = hit.pickedPoint;
  });
  ent.eixo = () => {
    const t = c => teclas.has(c) ? 1 : 0;
    return {
      frente: Math.max(-1, Math.min(1, t('KeyW') - t('KeyS') - zona(ent.gp?.axes[1] || 0))),
      lado: Math.max(-1, Math.min(1, t('KeyD') - t('KeyA') + zona(ent.gp?.axes[0] || 0))),
      // setas giram a câmera (Mundo)
      camGiro: t('ArrowRight') - t('ArrowLeft'), camAltura: t('ArrowDown') - t('ArrowUp'),
      devagar: teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
    };
  };
  return ent;
}
