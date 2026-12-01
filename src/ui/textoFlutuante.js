// Números de dano e barras de vida sobre as entidades (Babylon GUI).
let tela;
export function iniciarGui() {
  tela = BABYLON.GUI.AdvancedDynamicTexture.CreateFullscreenUI('gui');
  return tela;
}

export function textoFlutuante(no, texto, cor = 'white', tamanho = 22) {
  const t = new BABYLON.GUI.TextBlock();
  t.text = texto; t.color = cor; t.fontSize = tamanho; t.fontWeight = 'bold';
  t.outlineWidth = 3; t.outlineColor = 'black';
  tela.addControl(t); t.linkWithMesh(no); t.linkOffsetY = -110;
  let idade = 0;
  const obs = no.getScene().onBeforeRenderObservable.add(() => {
    idade += no.getScene().getEngine().getDeltaTime() / 1000;
    t.linkOffsetY = -110 - idade * 60; t.alpha = 1 - idade;
    if (idade >= 1) { no.getScene().onBeforeRenderObservable.remove(obs); t.dispose(); }
  });
}

export function barraVida(no, largura = 70, offset = -90, cor = '#d33') {
  const fundo = new BABYLON.GUI.Rectangle();
  fundo.width = largura + 'px'; fundo.height = '8px'; fundo.background = '#300'; fundo.color = 'black'; fundo.thickness = 1;
  const barra = new BABYLON.GUI.Rectangle();
  barra.horizontalAlignment = BABYLON.GUI.Control.HORIZONTAL_ALIGNMENT_LEFT;
  barra.width = 1; barra.height = 1; barra.background = cor; barra.thickness = 0;
  fundo.addControl(barra); tela.addControl(fundo);
  fundo.linkWithMesh(no); fundo.linkOffsetY = offset;
  return { set: f => (barra.width = Math.max(0, f)), visivel: v => (fundo.isVisible = v), dispose: () => fundo.dispose() };
}

export function rotulo(no, texto, cor = 'white', offset = -110) {
  const t = new BABYLON.GUI.TextBlock();
  t.text = texto; t.color = cor; t.fontSize = 13; t.outlineWidth = 3; t.outlineColor = 'black';
  t.resizeToFit = true;
  tela.addControl(t); t.linkWithMesh(no); t.linkOffsetY = offset;
  return t;
}
