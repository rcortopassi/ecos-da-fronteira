// Personagens VRM (VRoid Studio): carrega o arquivo como glTF, lê a extensão VRM (0.x ou 1.0),
// reaproveita as animações do KayKit no esqueleto humanoide (retarget de rotações), dá visual de anime
// (textura com brilho próprio e contorno), pisca os olhos e simula cabelo/roupa (spring bones).
import { DADOS } from '../sistemas/dados.js?v=20261203104413';
import { carregarAvulso } from './modelos.js?v=20261203104413';

const Q = BABYLON.Quaternion;
const MAPA = { hips: 'hips', spine: 'spine', chest: 'chest', head: 'head',
  'upperarm.l': 'leftUpperArm', 'lowerarm.l': 'leftLowerArm', 'wrist.l': 'leftHand', 'upperarm.r': 'rightUpperArm', 'lowerarm.r': 'rightLowerArm', 'wrist.r': 'rightHand',
  'upperleg.l': 'leftUpperLeg', 'lowerleg.l': 'leftLowerLeg', 'foot.l': 'leftFoot', 'toes.l': 'leftToes', 'upperleg.r': 'rightUpperLeg', 'lowerleg.r': 'rightLowerLeg', 'foot.r': 'rightFoot', 'toes.r': 'rightToes' };

// ---------- leitura do glb ----------
const jsonDeGlb = buf => { const dv = new DataView(buf); const n = dv.getUint32(12, true); return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))); };
const cacheArq = new Map();
export function baixarVrm(url) {
  if (!cacheArq.has(url)) cacheArq.set(url, (async () => {
    let buf;
    if (url.endsWith('.txt')) { const b = atob((await (await fetch(url)).text()).trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); buf = u.buffer; }
    else buf = await (await fetch(url)).arrayBuffer();
    return { buf, js: jsonDeGlb(buf) };
  })());
  return cacheArq.get(url);
}

// Rotações de repouso em espaço do mundo glTF, por índice de nó
function repousos(js) {
  const pai = {}; js.nodes.forEach((n, i) => (n.children || []).forEach(c => (pai[c] = i)));
  const local = i => { const r = js.nodes[i].rotation; return r ? new Q(r[0], r[1], r[2], r[3]) : Q.Identity(); };
  const mundo = {}, pos = {};
  const w = i => { if (mundo[i]) return mundo[i]; const p = pai[i]; return (mundo[i] = p === undefined ? local(i) : w(p).multiply(local(i))); };
  const posW = i => { if (pos[i]) return pos[i]; const p = pai[i], t = js.nodes[i].translation || [0, 0, 0], s = js.nodes[i].scale || [1, 1, 1];
    const v = new BABYLON.Vector3(t[0], t[1], t[2]); if (p === undefined) return (pos[i] = v);
    const pr = w(p), pp = posW(p); const r = new BABYLON.Vector3(); v.rotateByQuaternionToRef(pr, r); void s; return (pos[i] = pp.add(r)); };
  return { pai, local, mundo: w, posMundo: posW };
}
// Humanoide: nome VRM -> índice de nó
function humanoide(js) {
  const v1 = js.extensions?.VRMC_vrm, v0 = js.extensions?.VRM;
  if (v1) return { versao: 1, ossos: Object.fromEntries(Object.entries(v1.humanoid.humanBones).map(([k, b]) => [k, b.node])) };
  if (v0) return { versao: 0, ossos: Object.fromEntries(v0.humanoid.humanBones.map(b => [b.bone, b.node])) };
  throw new Error('Arquivo não é VRM');
}

// ---------- retarget KayKit -> VRM (cache por VRM e clipe) ----------
const cacheClipes = new Map();
async function clipesKayKit(cena) {
  const F = DADOS.modelos._fontes, emb = DADOS.modelos._embutido;
  const arq = 'Knight.glb';
  const { buf, js } = await baixarVrm(F.aventureiros + (emb ? arq + '.txt' : arq));
  const c = await BABYLON.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(buf), cena, null, '.glb');
  return { js, grupos: c.animationGroups, container: c };
}
function retargetar(fonte, vrm, usadas) {
  const rs = repousos(fonte.js), rt = repousos(vrm.js), hum = humanoide(vrm.js);
  const idxFonte = nome => fonte.js.nodes.findIndex(n => n.name === nome);
  const F = hum.versao === 0 ? Q.RotationAxis(BABYLON.Axis.Y, Math.PI) : Q.Identity(), Fi = Q.Inverse(F);
  const conj = q => F.multiply(q).multiply(Fi);
  const pares = [];
  for (const [ks, vn] of Object.entries(MAPA)) {
    const s = idxFonte(ks), t = hum.ossos[vn]; if (s < 0 || t === undefined) continue;
    const sp = rs.pai[s], tp = rt.pai[t];
    const Rs = conj(rs.mundo(s)), Rsp = sp === undefined ? Q.Identity() : conj(rs.mundo(sp));
    const Rt = rt.mundo(t), Rtp = tp === undefined ? Q.Identity() : rt.mundo(tp);
    pares.push({ ks, t, A: Q.Inverse(Rtp).multiply(Rsp), B: Q.Inverse(Rs).multiply(Rt), nomeT: vrm.js.nodes[t].name });
  }
  const hipS = idxFonte('hips'), hipT = hum.ossos.hips;
  const escala = rt.posMundo(hipT).y / Math.max(0.01, rs.posMundo(hipS).y);
  const restS = fonte.js.nodes[hipS].translation || [0, 0, 0], restT = vrm.js.nodes[hipT].translation || [0, 0, 0];
  const clipes = {};
  for (const g of fonte.grupos) {
    if (!usadas.has(g.name)) continue;
    const trilhas = [];
    for (const ta of g.targetedAnimations) {
      const nome = ta.target.name, par = pares.find(p => p.ks === nome); if (!par) continue;
      if (ta.animation.targetProperty === 'rotationQuaternion')
        trilhas.push({ no: par.nomeT, prop: 'rotationQuaternion', tipo: BABYLON.Animation.ANIMATIONTYPE_QUATERNION,
          keys: ta.animation.getKeys().map(k => ({ frame: k.frame, value: par.A.multiply(conj(k.value)).multiply(par.B) })) });
      else if (ta.animation.targetProperty === 'position' && nome === 'hips')
        trilhas.push({ no: par.nomeT, prop: 'position', tipo: BABYLON.Animation.ANIMATIONTYPE_VECTOR3,
          keys: ta.animation.getKeys().map(k => { const d = new BABYLON.Vector3(k.value.x - restS[0], k.value.y - restS[1], k.value.z - restS[2]).scale(escala);
            if (hum.versao === 0) { d.x = -d.x; d.z = -d.z; } return { frame: k.frame, value: new BABYLON.Vector3(restT[0] + d.x, restT[1] + d.y, restT[2] + d.z) }; }) });
    }
    clipes[g.name] = { trilhas, from: g.from, to: g.to };
  }
  return clipes;
}

// ---------- instância ----------
export async function instanciarVrm(cena, url, sombras, usadas, { escala = 1.08, faccaoCor = null } = {}) {
  const vrm = await baixarVrm(url);
  const r = await BABYLON.SceneLoader.ImportMeshAsync('', '', new Uint8Array(vrm.buf), cena, null, '.glb');
  const hum = humanoide(vrm.js);
  const raiz = r.meshes[0], pivo = new BABYLON.TransformNode('vrm', cena); raiz.parent = pivo;
  pivo.scaling.setAll(escala); if (hum.versao === 0) pivo.rotation.y = Math.PI;
  const porNome = n => r.transformNodes.find(t => t.name === n) || r.meshes.find(m => m.name === n);
  // visual anime: textura com brilho próprio, sem especular, contorno escuro
  const mats = new Map();
  for (const m of r.meshes) {
    if (!m.material || !m.getTotalVertices()) continue;
    const o = m.material;
    if (!mats.has(o)) {
      const n = new BABYLON.StandardMaterial(o.name + '_anime', cena);
      n.diffuseTexture = o.albedoTexture || o.diffuseTexture || null;
      const base = o.albedoColor || BABYLON.Color3.White();
      n.diffuseColor = base.clone(); n.specularColor = BABYLON.Color3.Black();
      n.emissiveTexture = n.diffuseTexture; n.emissiveColor = base.scale(0.42);
      if (o.transparencyMode || o.needAlphaTesting?.() || o.needAlphaBlending?.()) { n.useAlphaFromDiffuseTexture = true; if (n.diffuseTexture) n.diffuseTexture.hasAlpha = true; n.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; n.alphaCutOff = 0.5; }
      n.backFaceCulling = o.backFaceCulling;
      mats.set(o, n);
    }
    m.material = mats.get(o);
    m.isPickable = false; m.receiveShadows = true; sombras?.addShadowCaster(m);
    m.renderOutline = true; m.outlineColor = new BABYLON.Color3(0.12, 0.08, 0.1); m.outlineWidth = 0.004;
  }
  // animações retargetadas
  if (!cacheClipes.has(url)) cacheClipes.set(url, clipesKayKit(cena).then(f => { const c = retargetar(f, vrm, usadas); f.container.dispose(); return c; }));
  const clipes = await cacheClipes.get(url);
  const anims = {};
  for (const [nome, c] of Object.entries(clipes)) {
    const g = new BABYLON.AnimationGroup(nome, cena);
    for (const tr of c.trilhas) {
      const alvo = porNome(tr.no); if (!alvo) continue;
      if (tr.prop === 'rotationQuaternion' && !alvo.rotationQuaternion) alvo.rotationQuaternion = Q.FromEulerVector(alvo.rotation);
      const a = new BABYLON.Animation(nome + tr.no, tr.prop, 30, tr.tipo, BABYLON.Animation.ANIMATIONLOOPMODE_CYCLE);
      a.setKeys(tr.keys); g.addTargetedAnimation(a, alvo);
    }
    g.normalize(c.from, c.to); anims[nome] = g;
  }
  // mão direita/esquerda para armas
  const ossoMao = lado => porNome(vrm.js.nodes[hum.ossos[lado === 'r' ? 'rightHand' : 'leftHand']].name);
  // piscar
  const binds = piscarBinds(vrm.js, hum.versao);
  const alvosPiscar = binds.flatMap(({ nos, indice, peso }) => nos.flatMap(nome => r.meshes.filter(m => m.name === nome || m.name.startsWith(nome + '_primitive')).map(m => ({ m, indice, peso }))));
  let proximo = 2 + Math.random() * 3, t = 0;
  const molas = criarMolas(vrm.js, hum.versao, porNome);
  const obs = cena.onAfterAnimationsObservable.add(() => {
    const dt = Math.min(0.05, cena.getEngine().getDeltaTime() / 1000);
    t += dt;
    let piscada = 0; if (t > proximo) { const f = (t - proximo) / 0.16; piscada = f < 1 ? Math.sin(f * Math.PI) : 0; if (f >= 1) { proximo = t + 2 + Math.random() * 4; } }
    for (const { m, indice, peso } of alvosPiscar) { const tg = m.morphTargetManager?.getTarget(indice); if (tg) tg.influence = piscada * peso; }
    molas(dt);
  });
  cena.onDisposeObservable.add(() => cena.onAfterAnimationsObservable.remove(obs));
  void faccaoCor;
  // arma avulsa presa ao osso da mão (mesma interface do KayKit)
  const prender = async (arquivo, osso, fonte) => {
    const malha = await carregarAvulso(cena, fonte, arquivo, sombras);
    const mao = ossoMao(osso.endsWith('.l') ? 'l' : 'r');
    malha.parent = mao; malha.position.set(0, 0.03, 0); malha.scaling.setAll(0.62 / escala);
    malha.rotationQuaternion = Q.RotationYawPitchRoll(0, 0, osso.endsWith('.l') ? Math.PI / 2 : -Math.PI / 2);
    return malha;
  };
  return { pivo, raiz, anims, malhas: r.meshes, ossoMao, prender, versao: hum.versao, destruir: () => { cena.onAfterAnimationsObservable.remove(obs); pivo.dispose(); } };
}

function piscarBinds(js, versao) {
  if (versao === 1) {
    const e = js.extensions.VRMC_vrm.expressions?.preset?.blink; if (!e) return [];
    return (e.morphTargetBinds || []).map(b => ({ nos: [js.nodes[b.node].name], indice: b.index, peso: b.weight ?? 1 }));
  }
  const g = js.extensions.VRM.blendShapeMaster?.blendShapeGroups?.find(x => (x.presetName || '').toLowerCase() === 'blink'); if (!g) return [];
  return (g.binds || []).map(b => ({ nos: js.nodes.filter(n => n.mesh === b.mesh).map(n => n.name), indice: b.index, peso: (b.weight ?? 100) / 100 }));
}

// Spring bones simplificados (sem colisores): cabelo, saia, acessórios balançam com inércia e gravidade.
function criarMolas(js, versao, porNome) {
  const cadeias = [];
  if (versao === 1) for (const s of js.extensions.VRMC_springBone?.springs || []) cadeias.push(s.joints.map(j => ({ idx: j.node, rig: j.stiffness ?? 1, grav: j.gravityPower ?? 0, dir: j.gravityDir || [0, -1, 0], atrito: j.dragForce ?? 0.4 })));
  else for (const g of js.extensions.VRM.secondaryAnimation?.boneGroups || []) for (const raizIdx of g.bones || []) {
    const lista = []; let i = raizIdx;
    while (i !== undefined) { lista.push({ idx: i, rig: g.stiffiness ?? 1, grav: g.gravityPower ?? 0, dir: [g.gravityDir?.x ?? 0, g.gravityDir?.y ?? -1, g.gravityDir?.z ?? 0], atrito: g.dragForce ?? 0.4 }); i = js.nodes[i].children?.[0]; }
    cadeias.push(lista);
  }
  const juntas = [];
  for (const c of cadeias) for (let k = 0; k < c.length - 1; k++) {
    const no = porNome(js.nodes[c[k].idx].name), filho = porNome(js.nodes[c[k + 1].idx].name); if (!no || !filho) continue;
    if (!no.rotationQuaternion) no.rotationQuaternion = Q.FromEulerVector(no.rotation);
    juntas.push({ no, filho, ...c[k], ini: no.rotationQuaternion.clone(), eixo: filho.position.clone().normalize(), comp: null, cauda: null, ant: null });
  }
  // Contas em espaço do mundo usando matrizes (o nó raiz do glTF espelha o eixo Z; matrizes lidam com isso)
  const V = BABYLON.Vector3;
  return dt => {
    for (const j of juntas) {
      const pai = j.no.parent; if (!pai) continue;
      pai.computeWorldMatrix(true); j.no.computeWorldMatrix(true);
      const Mp = pai.getWorldMatrix(), MpInv = Mp.clone().invert();
      const pos = j.no.getAbsolutePosition().clone();
      if (!j.cauda) { j.filho.computeWorldMatrix(true); j.cauda = j.filho.getAbsolutePosition().clone(); j.ant = j.cauda.clone(); j.comp = V.Distance(pos, j.cauda); }
      const restoW = V.TransformNormal(j.eixo.applyRotationQuaternion(j.ini), Mp).normalize();
      const prox = j.cauda.add(j.cauda.subtract(j.ant).scale(1 - j.atrito)).add(restoW.scale(dt * j.rig * j.comp)).add(new V(...j.dir).scale(dt * j.grav * j.comp));
      const dirW = prox.subtract(pos).normalize();
      j.ant = j.cauda; j.cauda = pos.add(dirW.scale(j.comp));
      const dirB = V.TransformNormal(dirW, MpInv).normalize().applyRotationQuaternion(Q.Inverse(j.ini));
      const ax = V.Cross(j.eixo, dirB), d = V.Dot(j.eixo, dirB);
      const rot = ax.lengthSquared() < 1e-10 ? Q.Identity() : Q.RotationAxis(ax.normalize(), Math.acos(Math.max(-1, Math.min(1, d))));
      j.no.rotationQuaternion = j.ini.multiply(rot);
    }
  };
}
