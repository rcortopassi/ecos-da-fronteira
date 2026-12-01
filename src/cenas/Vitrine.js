// Cena de fundo do menu: céu, pedestal, grama e o personagem escolhido girando (modelo KayKit).
import { DADOS } from '../sistemas/dados.js';
import { configurarTerreno } from '../motor/terreno.js';
import { posProcessamento, ceu, iluminacao, vegetacao } from '../motor/visual.js';
import { criarBiblioteca, animador, USADAS } from '../motor/modelos.js';
import { instanciarVrm } from '../motor/vrm.js';
import { criarBibliotecaMx } from '../motor/mixamo.js';
import { texGrama, texPedra } from '../motor/texturas.js';

export function criarVitrine(engine) {
  const cena = new BABYLON.Scene(engine);
  cena.clearColor = new BABYLON.Color4(0.75, 0.82, 0.95, 1);
  cena.fogMode = BABYLON.Scene.FOGMODE_EXP2; cena.fogDensity = 0.012; cena.fogColor = new BABYLON.Color3(0.78, 0.85, 0.95);
  const { sombras } = iluminacao(cena, { dirSol: [0.45, -0.6, -0.65] });
  ceu(cena, { zenite: [0.3, 0.5, 0.85], horizonte: [0.85, 0.88, 0.95], sol: [0.6, 0.35, -0.5], foto: (DADOS.modelos._texturas || 'assets/texturas/').replace('texturas/', 'ceu/') + 'dia.jpg' });
  configurarTerreno({ amp: 0, plano: 999, lagos: [], caminhos: [] });
  const chao = BABYLON.MeshBuilder.CreateGround('chao', { width: 200, height: 200 }, cena);
  const mc = new BABYLON.StandardMaterial('mc', cena); mc.diffuseTexture = DADOS.modelos._texturas ? new BABYLON.Texture(DADOS.modelos._texturas + 'leafy_grass.jpg', cena) : texGrama(cena); mc.diffuseTexture.uScale = mc.diffuseTexture.vScale = 40; mc.specularColor = BABYLON.Color3.Black();
  chao.material = mc; chao.receiveShadows = true;
  const ped = BABYLON.MeshBuilder.CreateCylinder('ped', { height: 0.5, diameterTop: 2.6, diameterBottom: 3, tessellation: 12 }, cena);
  const mp = new BABYLON.StandardMaterial('mp', cena); mp.diffuseTexture = texPedra(cena); ped.material = mp; ped.position.y = 0.25; ped.receiveShadows = true; sombras.addShadowCaster(ped);
  vegetacao(cena, { qtd: 2500, flores: 500, aceitar: (x, z) => Math.hypot(x, z) > 2 && Math.hypot(x, z) < 25 });
  const cam = new BABYLON.ArcRotateCamera('cam', Math.PI * 0.62, 1.38, 6.2, new BABYLON.Vector3(1.6, 1.25, 0.6), cena);
  cam.minZ = 0.2;
  posProcessamento(cena, cam, 'campo');
  const bib = criarBiblioteca(cena), bibMx = criarBibliotecaMx(cena);
  const giro = new BABYLON.TransformNode('giro', cena); giro.position.y = 0.5;
  cena.onBeforeRenderObservable.add(() => { giro.rotation.y += engine.getDeltaTime() / 1000 * 0.5; });
  let atual = null, chave = '';
  async function mostrar(f) {
    const k = [f.classe, f.raca, f.faccao, f.aparencia].join();
    if (k === chave) return; chave = k;
    const M = DADOS.modelos, cc = M.classes[f.classe], rc = M.racas[f.raca] || {};
    const vrm = f.aparencia && DADOS.personagens.find(p => p.id === f.aparencia);
    const mx = !vrm && M.mixamo?.classes?.[f.classe];
    let md = null;
    if (mx) md = await bibMx.instanciar({ ...mx, escala: rc.escala || 1, tinta: rc.tinta }, sombras).catch(() => null);
    if (!md) md = vrm ? await instanciarVrm(cena, vrm.url, sombras, USADAS, { escala: 1.08 * (rc.escala || 1) }) : await bib.instanciar({ ...cc, escala: rc.escala, largura: rc.largura, tinta: rc.tinta || cc.tinta, capa: M.faccoes[f.faccao] }, sombras);
    if (chave !== k) { md.pivo.dispose(); return; }
    atual?.dispose(); atual = md.pivo; md.pivo.parent = giro;
    const an = animador(md.anims, md.mixamo ? mx.anim : cc.anim); an.unico('vitoria'); setTimeout(() => an.laco('parado'), 1800);
  }
  return { cena, mostrar, destruir: () => cena.dispose() };
}
