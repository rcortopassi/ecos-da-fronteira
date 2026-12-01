// Câmera orbital em 3a pessoa: botão direito gira, roda dá zoom.
export function criarCamera(cena, canvas, alvo) {
  const cam = new BABYLON.ArcRotateCamera('cam', -Math.PI / 2, 1.1, 12, alvo, cena);
  cam.lowerRadiusLimit = 4;
  cam.upperRadiusLimit = 30;
  cam.lowerBetaLimit = 0.3;
  cam.upperBetaLimit = 1.45;
  cam.wheelDeltaPercentage = 0.02;
  cam.attachControl(canvas, true);
  cam.inputs.attached.pointers.buttons = [2]; // só botão direito gira
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  return cam;
}
