// Câmera orbital em 3a pessoa. Gira arrastando com botão direito, botão do meio ou Ctrl/Alt/Cmd + clique
// (trackpad do Mac), ou deslizando dois dedos para os lados; roda / pinça dá zoom; setas giram (Mundo).
export function criarCamera(cena, canvas, alvo) {
  const cam = new BABYLON.ArcRotateCamera('cam', -Math.PI / 2, 1.1, 12, alvo, cena);
  cam.lowerRadiusLimit = 4;
  cam.upperRadiusLimit = 30;
  cam.lowerBetaLimit = 0.3;
  cam.upperBetaLimit = 1.45;
  cam.wheelDeltaPercentage = 0.02;
  cam.attachControl(canvas, true);
  cam.inputs.removeByType('ArcRotateCameraPointersInput'); cam.inputs.removeByType('ArcRotateCameraKeyboardMoveInput'); // setas: só o giro do Mundo // giro próprio abaixo (o do Babylon brigava com o clique de ataque)
  const limitar = () => { cam.beta = Math.max(cam.lowerBetaLimit, Math.min(cam.upperBetaLimit, cam.beta)); };
  let arrastando = null;
  const giraBotao = e => e.button === 2 || e.button === 1 || (e.button === 0 && (e.ctrlKey || e.altKey || e.metaKey));
  const pd = e => { if (!giraBotao(e)) return; arrastando = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); };
  const pm = e => { if (arrastando !== e.pointerId) return; cam.alpha -= e.movementX * 0.006; cam.beta -= e.movementY * 0.005; limitar(); };
  const pu = e => { if (arrastando === e.pointerId) { arrastando = null; try { canvas.releasePointerCapture(e.pointerId); } catch {} } };
  const rd = e => { // trackpad: dois dedos para os lados giram; para cima/baixo continua dando zoom (Babylon)
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) { cam.alpha -= e.deltaX * 0.004; e.preventDefault(); e.stopImmediatePropagation(); }
  };
  canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm);
  window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
  canvas.addEventListener('wheel', rd, { passive: false, capture: true });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  cam.girando = () => arrastando !== null;
  cam.onDisposeObservable.add(() => {
    canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm);
    window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu);
    canvas.removeEventListener('wheel', rd, { capture: true });
  });
  return cam;
}
