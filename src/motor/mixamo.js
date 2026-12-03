// Personagens do Mixamo (Adobe): modelo convertido para GLB em mixamo/glb/<id>.glb e animações
// em mixamo/glb/anim_<nome>.glb, todas no mesmo esqueleto "mixamorig". As animações são ligadas por
// nome de osso (vale para qualquer personagem do Mixamo). Unidades em centímetros: escala 0,01.
import { DADOS } from '../sistemas/dados.js?v=20261203104413';
import { carregarAvulso } from './modelos.js?v=20261203104413';

const cacheBytes = new Map();
function bytes(url) {
  if (!cacheBytes.has(url)) cacheBytes.set(url, (async () => {
    if (url.endsWith('.txt')) { const b = atob((await (await fetch(url)).text()).trim()), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    const r = await fetch(url); if (!r.ok) throw new Error('não achei ' + url); return new Uint8Array(await r.arrayBuffer());
  })().catch(e => { cacheBytes.delete(url); throw e; }));
  return cacheBytes.get(url).then(u => u.slice());
}
const caminho = nome => { const base = DADOS.modelos._mixamo || 'mixamo/glb/'; return base + nome + '.glb' + (DADOS.modelos._embutido ? '.txt' : ''); };

export function criarBibliotecaMx(cena) {
  const conts = new Map(), anims = new Map(), mats = new Map();
  const container = nome => { if (!conts.has(nome)) conts.set(nome, bytes(caminho(nome)).then(u => BABYLON.SceneLoader.LoadAssetContainerAsync('', u, cena, null, '.glb'))); return conts.get(nome); };
  const animacao = nome => { if (!anims.has(nome)) anims.set(nome, container('anim_' + nome).then(c => c.animationGroups[0])); return anims.get(nome); };

  // trajes do Mixamo são muito escuros (couro preto, aço): reprocessa cada textura uma vez, erguendo os tons
  // escuros por curva de luminância (preserva matiz) e realçando a saturação; o resultado vira uma RawTexture.
  const clareadas = new Map();
  function clarear(tex, aplicar) {
    if (!clareadas.has(tex)) clareadas.set(tex, new Promise(ok => {
      const fazer = () => {
        const sz = tex.getSize(); const p = tex.readPixels();
        if (!p || !sz.width) return ok(null);
        p.then(px => {
          const d = new Uint8Array(px.length);
          for (let i = 0; i < px.length; i += 4) {
            let r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
            const L = 0.3 * r + 0.59 * g + 0.11 * b, L2 = Math.pow(Math.max(L, 0.004), 0.44) * 0.9 + 0.05;
            const k = L2 / Math.max(L, 0.004); r *= k; g *= k; b *= k;
            const m = 0.3 * r + 0.59 * g + 0.11 * b; r = m + (r - m) * 1.3; g = m + (g - m) * 1.3; b = m + (b - m) * 1.3;
            const mx = Math.max(r, g, b, 1); d[i] = Math.min(255, Math.max(0, r / mx * 255)); d[i + 1] = Math.min(255, Math.max(0, g / mx * 255)); d[i + 2] = Math.min(255, Math.max(0, b / mx * 255)); d[i + 3] = px[i + 3];
          }
          const n = BABYLON.RawTexture.CreateRGBATexture(d, sz.width, sz.height, cena, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
          n.name = tex.name + ' (clara)'; n.hasAlpha = tex.hasAlpha; n.wrapU = tex.wrapU; n.wrapV = tex.wrapV; n.uScale = tex.uScale; n.vScale = tex.vScale; n.coordinatesIndex = tex.coordinatesIndex;
          ok(n);
        }).catch(() => ok(null));
      };
      tex.isReady() ? fazer() : tex.onLoadObservable?.addOnce(fazer);
    }));
    clareadas.get(tex).then(n => n && aplicar(n));
  }

  // cfg: { personagem, anim: { parado: 'nome' | [...], ... }, escala, tinta }
  async function instanciar(cfg, sombras) {
    const c = await container(cfg.personagem);
    const inst = c.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
    inst.animationGroups.forEach(g => g.dispose());
    const raiz = inst.rootNodes[0], pivo = new BABYLON.TransformNode('mx', cena); raiz.parent = pivo;
    pivo.scaling.setAll(0.01 * (cfg.escala || 1));
    const malhas = raiz.getChildMeshes(false);
    // FBX com unidade errada (feiticeira 10x menor, rúnico 10x maior): normaliza para ~1,8 m
    let fatorUn = 1; // ≠ 1 quando o arquivo veio em outra unidade
    { let mn = 1e9, mx = -1e9; raiz.computeWorldMatrix(true); raiz.getDescendants(false).forEach(n => n.computeWorldMatrix?.(true));
      for (const m of malhas) { if (!m.getTotalVertices()) continue; m.refreshBoundingInfo({ applySkeleton: true }); const b = m.getBoundingInfo().boundingBox; mn = Math.min(mn, b.minimumWorld.y); mx = Math.max(mx, b.maximumWorld.y); }
      const h = (mx - mn) / pivo.scaling.y; // em unidades do arquivo (esperado ~180)
      if (h > 0 && (h < 90 || h > 360)) { fatorUn = 180 / h; pivo.scaling.scaleInPlace(fatorUn); } }
    for (const m of malhas) {
      if (!m.material) continue;
      const o = m.material, chave = o.name + '|' + (cfg.tinta || '');
      if (!mats.has(chave)) {
        const s = new BABYLON.StandardMaterial(chave, cena);
        s.diffuseTexture = o.albedoTexture || null; if (o.bumpTexture) { s.bumpTexture = o.bumpTexture; s.invertNormalMapY = true; }
        const t = cfg.tinta || [1, 1, 1]; // o fator 0,6 que o conversor grava escurecia tudo: ignorado
        s.diffuseColor = new BABYLON.Color3(t[0], t[1], t[2]);
        if (s.diffuseTexture) clarear(s.diffuseTexture, n => { const alfa = s.diffuseTexture?.hasAlpha; s.diffuseTexture = n; s.emissiveTexture = n; if (alfa) n.hasAlpha = true; });
        s.specularColor = new BABYLON.Color3(0.45, 0.45, 0.45); s.specularPower = 40; // brilho de metal e couro
        s.emissiveTexture = s.diffuseTexture; s.emissiveColor = s.diffuseColor.scale(0.38); // texturas do Mixamo são escuras: luz própria realça o detalhe
        if (s.bumpTexture) s.bumpTexture.level = 0.8;
        if (o.needAlphaTesting?.() || o.transparencyMode) { s.useAlphaFromDiffuseTexture = true; if (s.diffuseTexture) s.diffuseTexture.hasAlpha = true; s.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; }
        s.backFaceCulling = false; mats.set(chave, s);
      }
      m.useVertexColors = false; m.hasVertexAlpha = false; // o FBX traz cores de vértice pretas que escurecem a textura
      m.material = mats.get(chave); m.isPickable = false; m.receiveShadows = true; sombras?.addShadowCaster(m);
      m.alwaysSelectAsActiveMesh = true; // malhas com pele: a caixa de seleção não acompanha a animação
    }
    // nós por nome (o FBX convertido pode repetir o esqueleto por malha)
    const porNome = new Map(); raiz.getDescendants(false).forEach(n => { if (!porNome.has(n.name)) porNome.set(n.name, []); porNome.get(n.name).push(n); });
    const nomes = new Set(Object.values(cfg.anim || {}).flat());
    const grupos = {};
    await Promise.all([...nomes].map(async n => {
      const fonte = await animacao(n).catch(() => null); if (!fonte) return;
      const g = new BABYLON.AnimationGroup(n, cena);
      for (const ta of fonte.targetedAnimations) {
        const prop = ta.animation.targetProperty;
        if (prop === 'scaling') continue;
        if (prop === 'position' && fatorUn !== 1) continue; // posições das animações estão em cm: no modelo em outra unidade o quadril voaria
        for (const alvo of porNome.get(ta.target.name) || []) {
          if (prop === 'rotationQuaternion' && !alvo.rotationQuaternion) alvo.rotationQuaternion = BABYLON.Quaternion.FromEulerVector(alvo.rotation);
          g.addTargetedAnimation(ta.animation, alvo);
        }
      }
      g.normalize(fonte.from, fonte.to); grupos[n] = g;
    }));
    const ossoMao = lado => (porNome.get(lado === 'l' ? 'mixamorigLeftHand' : 'mixamorigRightHand') || [])[0];
    const prender = async (arquivo, osso, fonte) => { // arma avulsa (KayKit) na mão; a cadeia está em centímetros
      const malha = await carregarAvulso(cena, fonte, arquivo, sombras), mao = ossoMao(osso.endsWith('.l') ? 'l' : 'r');
      // Encaixe pela anatomia da mão (no repouso): cabo atravessa a palma, lâmina sai do lado do polegar
      const lado = osso.endsWith('.l') ? 'Left' : 'Right', V = BABYLON.Vector3;
      const dedo = (porNome.get('mixamorig' + lado + 'HandMiddle1') || [])[0], polegar = (porNome.get('mixamorig' + lado + 'HandThumb1') || [])[0];
      malha.parent = mao;
      if (dedo && polegar) {
        const fd = dedo.position.clone(), fp = polegar.position.clone();
        const eixoDedos = fd.normalize(), lamina = fp.subtract(eixoDedos.scale(V.Dot(fp, eixoDedos))).normalize();
        const x = V.Cross(lamina, eixoDedos).normalize();
        const rot = BABYLON.Matrix.Identity(); BABYLON.Matrix.FromXYZAxesToRef(x, lamina, V.Cross(x, lamina), rot);
        malha.rotationQuaternion = BABYLON.Quaternion.FromRotationMatrix(rot);
        malha.position.copyFrom(dedo.position.scale(0.55)).addInPlace(lamina.scale(-dedo.position.length() * 0.15));
      } else { malha.position.set(0, 8, 2); malha.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(0, Math.PI / 2, -Math.PI / 2); }
      malha.scaling.setAll(72 / (cfg.escala || 1) / fatorUn);
      return malha;
    };
    return { pivo, raiz, anims: grupos, malhas, ossoMao, prender, mixamo: true, armaPropria: !!cfg.armaPropria, versao: 1 };
  }
  const liberar = async () => { for (const p of conts.values()) { try { (await p).dispose(); } catch {} } conts.clear(); anims.clear(); mats.forEach(m => m.dispose()); mats.clear(); };
  return { instanciar, liberar };
}
