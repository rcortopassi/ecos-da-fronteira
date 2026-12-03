// Modelos glTF (KayKit, CC0) carregados uma vez por cena em AssetContainer e clonados com
// animações próprias. Mostra só as peças pedidas (arma da classe etc.), tinge corpo e capa.
import { DADOS } from '../sistemas/dados.js?v=20261203095106';

export const USADAS = new Set(['Idle', '2H_Melee_Idle', '2H_Ranged_Aiming', 'Walking_A', 'Running_A', 'Running_B', 'Dodge_Forward', 'Dodge_Backward', 'Death_A', 'Death_B', 'Hit_A', 'Hit_B',
  '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Jump_Chop', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Spin',
  '2H_Melee_Attack_Spinning', '2H_Melee_Attack_Stab', 'Block_Attack', 'Dualwield_Melee_Attack_Stab', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Slice', '2H_Ranged_Shoot',
  'Spellcast_Shoot', 'Spellcast_Long', 'Spellcast_Raise', 'Cheer', 'Interact', 'Sit_Chair_Idle', 'Unarmed_Idle']);

// Na versão publicada os modelos vêm como texto base64 (.glb.txt), pois a página não serve binários.
// Decodificado uma vez e reaproveitado entre mapas (evita refazer 30 MB a cada portal)
const cacheBytes = new Map();
function bytesEmbutidos(url) {
  if (!cacheBytes.has(url)) cacheBytes.set(url, (async () => {
    const b64 = (await (await fetch(url)).text()).trim(), bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  })().catch(e => { cacheBytes.delete(url); throw e; }));
  return cacheBytes.get(url).then(u => u.slice()); // cópia: o carregador pode consumir o buffer
}
const embutido = () => DADOS.modelos._embutido;
const nomeEmb = a => a.replace(/\.gltf$/, '.glb') + '.txt';
// Peça avulsa (arma, escudo) carregada sem esqueleto; usada também pelos personagens VRM
export async function carregarAvulso(cena, fonte, arquivo, sombras) {
  const base = DADOS.modelos._fontes[fonte];
  const r = embutido() ? await BABYLON.SceneLoader.ImportMeshAsync('', '', await bytesEmbutidos(base + nomeEmb(arquivo)), cena, null, '.glb') : await BABYLON.SceneLoader.ImportMeshAsync('', base, arquivo, cena);
  r.meshes.forEach(x => { x.isPickable = false; sombras?.addShadowCaster(x); });
  return r.meshes[0];
}

export function criarBiblioteca(cena) {
  const cache = new Map(), mats = new Map();
  const F = () => DADOS.modelos._fontes;
  function container(arquivo, fonte = 'aventureiros') {
    const chave = fonte + arquivo;
    const carga = embutido() ? bytesEmbutidos(F()[fonte] + nomeEmb(arquivo)).then(u => BABYLON.SceneLoader.LoadAssetContainerAsync('', u, cena, null, '.glb')) : BABYLON.SceneLoader.LoadAssetContainerAsync(F()[fonte], arquivo, cena);
    if (!cache.has(chave)) cache.set(chave, carga.then(c => {
      for (const g of [...c.animationGroups]) if (!USADAS.has(g.name)) { c.animationGroups.splice(c.animationGroups.indexOf(g), 1); g.dispose(); }
      return c;
    }));
    return cache.get(chave);
  }
  // cfg: { arquivo, fonte, mostrar[], tinta[], capa[], brilho[], arma, escudo, escala, largura }
  async function instanciar(cfg, sombras) {
    const c = await container(cfg.arquivo, cfg.fonte);
    const inst = c.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
    const raiz = inst.rootNodes[0];
    const pivo = new BABYLON.TransformNode('modelo', cena); raiz.parent = pivo;
    const esc = DADOS.modelos._escala * (cfg.escala || 1);
    pivo.scaling.set(esc * (cfg.largura || 1), esc, esc * (cfg.largura || 1));
    const extras = new Set(DADOS.modelos._extras), mostrar = new Set(cfg.mostrar || []), capas = new Set(DADOS.modelos._capas);
    const malhas = raiz.getChildMeshes(false);
    for (const m of malhas) {
      const base = m.name.split('.').pop().replace(/^Clone of /, '');
      const nome = [...extras].find(e => m.name.endsWith(e));
      if (nome && !mostrar.has(nome)) { m.setEnabled(false); continue; }
      if (m.material) { // PBR do glTF vira material simples: mesma luz do cenário, sem depender de ambiente externo
        const ehCapa = nome && capas.has(nome), cor = ehCapa && cfg.capa ? cfg.capa : cfg.tinta;
        const chave = m.material.name + '|' + (cor || '') + '|' + (cfg.brilho || '');
        if (!mats.has(chave)) {
          const o = m.material, mat = new BABYLON.StandardMaterial(chave, cena);
          mat.diffuseTexture = o.albedoTexture || o.diffuseTexture || null;
          const base = o.albedoColor || o.diffuseColor || BABYLON.Color3.White();
          mat.diffuseColor = cor ? new BABYLON.Color3(base.r * cor[0], base.g * cor[1], base.b * cor[2]) : base.clone();
          mat.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12); mat.specularPower = 24;
          if (ehCapa && cfg.capa) { mat.diffuseTexture = null; mat.diffuseColor = new BABYLON.Color3(...cfg.capa); } // capa na cor da facção/NPC
          mat.emissiveTexture = mat.diffuseTexture; // tom de desenho: a textura brilha um pouco por si
          const k = 0.32, b = cfg.brilho || [0, 0, 0];
          mat.emissiveColor = new BABYLON.Color3(mat.diffuseColor.r * k + b[0], mat.diffuseColor.g * k + b[1], mat.diffuseColor.b * k + b[2]);
          mats.set(chave, mat);
        }
        m.material = mats.get(chave);
      }
      m.isPickable = false; m.receiveShadows = true; sombras?.addShadowCaster(m);
      void base;
    }
    // Arma/escudo avulsos (esqueletos) presos aos ossos da mão
    const esqueleto = inst.skeletons[0];
    const prender = async (arquivo, osso, fonte = 'armasEsq') => {
      const base = F()[fonte];
      const r = embutido() ? await BABYLON.SceneLoader.ImportMeshAsync('', '', await bytesEmbutidos(base + nomeEmb(arquivo)), cena, null, '.glb') : await BABYLON.SceneLoader.ImportMeshAsync('', base, arquivo, cena);
      const ossoN = esqueleto?.bones.find(b => b.name.toLowerCase().includes(osso));
      const malha = r.meshes[0];
      if (ossoN) { const tn = ossoN.getTransformNode(); malha.parent = tn || null; if (!tn) malha.attachToBone(ossoN, raiz); }
      r.meshes.forEach(x => { x.isPickable = false; sombras?.addShadowCaster(x); });
      return malha;
    };
    if (cfg.arma && esqueleto) await prender(cfg.arma, 'handslot.r').catch(() => {});
    if (cfg.escudo && esqueleto) await prender(cfg.escudo, 'handslot.l').catch(() => {});
    const anims = {};
    for (const g of inst.animationGroups) { g.stop(); anims[g.name.replace(/^Clone of /, '')] = g; }
    return { pivo, raiz, anims, malhas, prender };
  }
  // Libera os modelos do mapa que está saindo (memória de vídeo)
  const liberar = async () => { for (const p of cache.values()) { try { (await p).dispose(); } catch {} } cache.clear(); mats.forEach(m => m.dispose()); mats.clear(); };
  return { instanciar, liberar, precarregar: lista => Promise.all(lista.map(([a, f]) => container(a, f))) };
}

// Controlador de animação: laço (parado/andar/correr) e golpes únicos que voltam ao laço.
export function animador(anims, mapa = {}) {
  const nome = k => {
    const v = mapa[k]; const opc = Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v;
    return opc && anims[opc] ? opc : ({ parado: 'Idle', andar: 'Walking_A', correr: 'Running_A', esquiva: 'Dodge_Forward', nadar: 'Running_A', boiar: 'Idle', morte: 'Death_A', golpe: 'Hit_A', ataque: '1H_Melee_Attack_Chop', habilidade: 'Spellcast_Long', especial: '2H_Melee_Attack_Spin', vitoria: 'Cheer', sentado: 'Sit_Chair_Idle' })[k];
  };
  // Transição suave: cada animação de laço tem um peso que caminha para 1 (a atual) ou 0 (as outras);
  // só é parada quando chega a 0 e não é a atual. Uma única rotina cuida de todas (sem transições acumuladas).
  let laco = null, unico = null, rotina = null;
  const pesos = new Map();
  const passo = () => {
    for (const [g, w] of pesos) {
      const alvo = g === laco ? 1 : 0, nw = alvo > w ? Math.min(1, w + 0.18) : Math.max(0, w - 0.18);
      pesos.set(g, nw); g.setWeightForAllAnimatables(nw);
      if (nw === 0 && g !== laco) { g.stop(); pesos.delete(g); }
    }
    if ([...pesos].every(([g, w]) => (g === laco ? w === 1 : false))) { clearInterval(rotina); rotina = null; }
  };
  const tocarLaco = (k, vel = 1) => {
    if (unico) return;
    const n = nome(k), g = anims[n]; if (!g) return;
    if (laco === g) { g.speedRatio = vel; return; }
    laco = g;
    if (!g.isStarted) { g.start(true, vel, g.from, g.to, false); pesos.set(g, pesos.size ? 0 : 1); g.setWeightForAllAnimatables(pesos.get(g)); }
    else { g.speedRatio = vel; if (!pesos.has(g)) pesos.set(g, 1); }
    if (!rotina) rotina = setInterval(passo, 25);
  };
  const pararLacos = () => { clearInterval(rotina); rotina = null; for (const g of pesos.keys()) g.stop(); pesos.clear(); laco = null; };
  const tocarUnico = (k, vel = 1, segurar = false) => {
    const n = nome(k); const g = anims[n]; if (!g) return 0;
    if (unico && unico !== g) unico.stop();
    pararLacos();
    unico = g; g.start(false, vel, g.from, g.to, false); g.setWeightForAllAnimatables(1);
    g.onAnimationGroupEndObservable.addOnce(() => { if (unico === g && !segurar) unico = null; });
    return (g.to - g.from) / 30 / vel;
  };
  return { laco: tocarLaco, unico: tocarUnico, livre: () => !unico, soltar: () => { unico?.stop(); unico = null; } };
}
