// Mundo: monta o mapa atual (dados/mapas.json) com terreno, cenário, construções, NPCs, portais,
// mobs, chefe, zona de guerra, saque, HUD e painéis. Troca de mapa recria a cena (main.js).
import { criarCamera } from '../motor/camera.js?v=20261203102947';
import { criarTerreno, configurarTerreno, espalharCenario, alturaEm, distCaminho, naAgua, naLavoura, paramsTerreno } from '../motor/terreno.js?v=20261203102947';
import { posProcessamento, ceu, iluminacao, agua, vegetacao, ambiente } from '../motor/visual.js?v=20261203102947';
import { criarBiblioteca, animador } from '../motor/modelos.js?v=20261203102947';
import { criarBibliotecaMx } from '../motor/mixamo.js?v=20261203102947';
import { criarCorcel } from '../entidades/Montaria.js?v=20261203102947';
import { registrarAbate as missaoAbate, marcadorNpc } from '../sistemas/missoes.js?v=20261203102947';
import { texPedra } from '../motor/texturas.js?v=20261203102947';
import { criarCiclo, criarChuva } from '../motor/tempo.js?v=20261203102947';
import { construirCenario } from '../motor/cenario.js?v=20261203102947';
import { lerOpcoes, aplicarOpcoes } from '../motor/opcoes.js?v=20261203102947';
import { criarPet } from '../entidades/Pet.js?v=20261203102947';
import { coletar } from '../sistemas/profissoes.js?v=20261203102947';
import { criarEntrada } from '../motor/entrada.js?v=20261203102947';
import { faisca, rastroArco, criarTremor, criarAura, criarRetículo, criarPortal } from '../motor/efeitos.js?v=20261203102947';
import { musica, som, definirOuvinte } from '../motor/audio.js?v=20261203102947';
import { criarJogador } from '../entidades/Jogador.js?v=20261203102947';
import { criarAlvo } from '../entidades/Alvo.js?v=20261203102947';
import { criarMob } from '../entidades/Mob.js?v=20261203102947';
import { criarSaque } from '../entidades/Saque.js?v=20261203102947';
import { DADOS } from '../sistemas/dados.js?v=20261203102947';
import { rolarDrop, adicionar, usar, indiceDe, item } from '../sistemas/itens.js?v=20261203102947';
import { defSoldado, patenteDe, sortearTipo } from '../sistemas/guerra.js?v=20261203102947';
import { salvar as salvarJogo, apagar as apagarSave } from '../sistemas/save.js?v=20261203102947';
import { iniciarGui, textoFlutuante, rotulo } from '../ui/textoFlutuante.js?v=20261203102947';
import { criarHud } from '../ui/hud.js?v=20261203102947';
import { criarPaineis } from '../ui/paineis.js?v=20261203102947';

export async function criarMundo(engine, canvas, estado, nav) {
  const mapaId = estado.mapa, M = DADOS.mapas[mapaId], ficha = estado.ficha;
  const espelhar = M.guerra && ficha.faccao === 'pacto'; // na guerra, o Pacto começa do outro lado
  const ez = z => espelhar ? -z : z;
  const cena = new BABYLON.Scene(engine);
  const ceuCor = M.ceu, escuro = M.clima === 'sombrio';
  const horizonte = ceuCor.map(c => Math.min(1, c * 1.15 + 0.12)), zenite = ceuCor.map((c, i) => c * [0.55, 0.7, 0.95][i]);
  cena.clearColor = new BABYLON.Color4(...horizonte, 1);
  cena.fogMode = BABYLON.Scene.FOGMODE_EXP2; cena.fogDensity = M.neblina * 0.8; cena.fogColor = new BABYLON.Color3(...horizonte.map(c => c * 0.95));
  const corSol = M.guerra ? [1, 0.75, 0.5] : escuro ? [0.75, 0.8, 1] : [1, 0.93, 0.78];
  const { sombras, sol, amb } = iluminacao(cena, { luz: M.luz || 1, corSol, ceuCor: escuro ? [0.45, 0.55, 0.7] : [0.65, 0.78, 1], chaoCor: escuro ? [0.15, 0.2, 0.15] : [0.35, 0.4, 0.22] });
  const baseCeu = (DADOS.modelos._texturas || 'assets/texturas/').replace('texturas/', 'ceu/');
  const fotoCeu = baseCeu + (M.guerra ? 'por' : escuro ? 'nublado' : 'dia') + '.jpg';
  const ceuMalha = ceu(cena, { zenite, horizonte, corSol, nuvens: escuro ? 0.6 : 1, foto: fotoCeu });
  cena.ambientColor = new BABYLON.Color3(0.25, 0.25, 0.3);

  configurarTerreno({ ...M.terreno, lagos: M.lagos || [], caminhos: M.caminhos || [], rios: M.rios || [], montanhas: M.montanhas || [], penhascos: M.penhascos || [], lavouras: M.lavouras || [], plataformas: [], semente: [...mapaId].reduce((a, c) => a + c.charCodeAt(0), 0) % 7 });
  criarTerreno(cena);

  iniciarGui();

  const mundo = { cena, mapa: M, mapaId, faccaoJogador: ficha.faccao, limite: M.limite };
  ficha.descobertos ??= ['vila']; if (!ficha.descobertos.includes(mapaId)) ficha.descobertos.push(mapaId);
  mundo.modelos = criarBiblioteca(cena);
  mundo.mixamo = criarBibliotecaMx(cena);
  const obstaculos = [], mobs = [], alvos = [], npcs = [], soldados = [], sacos = [], portais = [];
  const livres = [{ x: M.inicio[0], z: ez(M.inicio[1]), r: 8 }];

  // Construções (cidade): base de pedra, paredes claras, vigas, telhado com beiral, chaminé, janelas acesas
  const mt = (c, e) => { const m = new BABYLON.StandardMaterial('m', cena); m.diffuseColor = new BABYLON.Color3(...c); m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05); if (e) m.emissiveColor = new BABYLON.Color3(...e); return m; };
  const matPedraC = mt([0.62, 0.6, 0.56]); matPedraC.diffuseTexture = texPedra(cena); matPedraC.diffuseTexture.uScale = matPedraC.diffuseTexture.vScale = 2;
  const matViga = mt([0.32, 0.2, 0.12]), matJanela = mt([0.3, 0.2, 0.1], [1, 0.72, 0.35]);
  const telhados = [mt([0.62, 0.22, 0.16]), mt([0.22, 0.32, 0.55]), mt([0.35, 0.42, 0.25])];
  const parteCasa = (m, mat, sombra = true) => { m.material = mat; m.name = 'casa'; if (sombra) sombras.addShadowCaster(m); m.receiveShadows = true; return m; };
  // Construções estilizadas (KayKit Medieval Hexagon, CC0): o modelo ocupa a área w x d e vira de frente para a praça
  const contCasas = {};
  const casaModelo = (c, y) => {
    const url = `modelos/casas/${c.modelo}.glb`;
    contCasas[url] ||= fetch(url).then(r => r.arrayBuffer()).then(b => BABYLON.SceneLoader.LoadAssetContainerAsync('', new Uint8Array(b), cena, null, '.glb'));
    contCasas[url].then(cont => {
      if (cena.isDisposed) return;
      const inst = cont.instantiateModelsToScene(n => n, false, { doNotInstantiate: true });
      const raiz = new BABYLON.TransformNode('casa', cena); inst.rootNodes.forEach(n => (n.parent = raiz));
      const malhas = raiz.getChildMeshes(false);
      raiz.computeWorldMatrix(true); malhas.forEach(m => m.computeWorldMatrix(true));
      let mn = new BABYLON.Vector3(1e9, 1e9, 1e9), mx = mn.scale(-1);
      for (const m of malhas) { const b = m.getBoundingInfo().boundingBox; mn = BABYLON.Vector3.Minimize(mn, b.minimumWorld); mx = BABYLON.Vector3.Maximize(mx, b.maximumWorld); }
      const k = Math.max(c.w, c.d) * 1.2 / Math.max(mx.x - mn.x, mx.z - mn.z, 0.01);
      raiz.scaling.setAll(k); raiz.position.set(c.x - (mn.x + mx.x) / 2 * k, y - mn.y * k - 0.05, c.z - (mn.z + mx.z) / 2 * k);
      const piv = new BABYLON.TransformNode('casaPiv', cena); piv.position.set(c.x, 0, c.z); raiz.setParent(piv);
      piv.rotation.y = c.rot ?? Math.atan2(-c.x, -c.z) + FRENTE_CASA;
      for (const m of malhas) { m.name = 'casa'; m.isPickable = true; m.receiveShadows = true; sombras.addShadowCaster(m); if (m.material?.metallic !== undefined) { m.material.metallic = 0; m.material.roughness = 0.85; } m.freezeWorldMatrix(); }
    }).catch(e => console.warn('casa', c.modelo, e));
  };
  const FRENTE_CASA = 0;
  (M.construcoes || []).forEach((c, ci) => {
    const y = alturaEm(c.x, c.z), base = 0.9;
    if (c.modelo) { casaModelo(c, y); obstaculos.push({ x: c.x, z: c.z, w: c.w + 0.4, d: c.d + 0.4 }); livres.push({ x: c.x, z: c.z, r: Math.max(c.w, c.d) * 0.8 }); return; }
    parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: c.w + 0.3, depth: c.d + 0.3, height: base }, cena), matPedraC).position.set(c.x, y + base / 2, c.z);
    parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: c.w, depth: c.d, height: c.h - base }, cena), mt(c.cor)).position.set(c.x, y + base + (c.h - base) / 2, c.z);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: 0.25, depth: 0.25, height: c.h - base }, cena), matViga).position.set(c.x + dx * c.w / 2, y + base + (c.h - base) / 2, c.z + dz * c.d / 2);
    parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: c.w + 0.1, depth: c.d + 0.1, height: 0.22 }, cena), matViga).position.set(c.x, y + c.h - 0.1, c.z);
    const tel = parteCasa(BABYLON.MeshBuilder.CreateCylinder('telhado', { height: c.h * 0.65, diameterTop: 0, diameterBottom: 1, tessellation: 4 }, cena), telhados[ci % 3]);
    tel.name = 'telhado'; tel.rotation.y = Math.PI / 4; tel.scaling.set((c.w + 1.4) * 1.414, 1, (c.d + 1.4) * 1.414); tel.position.set(c.x, y + c.h + c.h * 0.325, c.z);
    parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: 0.7, depth: 0.7, height: 2 }, cena), matPedraC).position.set(c.x + c.w * 0.25, y + c.h + 1.1, c.z + c.d * 0.15);
    const porta = parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: 1.3, height: 2.1, depth: 0.12 }, cena), matViga, false); porta.position.set(c.x, y + 1.05 + 0.2, c.z - c.d / 2 - 0.06);
    for (const dx of [-c.w * 0.3, c.w * 0.3]) { const jn = parteCasa(BABYLON.MeshBuilder.CreatePlane('casa', { width: 0.9, height: 0.9 }, cena), matJanela, false); jn.position.set(c.x + dx, y + base + 1.4, c.z - c.d / 2 - 0.02); }
    obstaculos.push({ x: c.x, z: c.z, w: c.w + 0.4, d: c.d + 0.4 });
    livres.push({ x: c.x, z: c.z, r: Math.max(c.w, c.d) * 0.8 });
  });
  const matLuz = mt([1, 0.8, 0.4], [1, 0.75, 0.35]);
  for (const [x, z] of M.lampioes || []) {
    const y = alturaEm(x, z);
    parteCasa(BABYLON.MeshBuilder.CreateCylinder('casa', { height: 3, diameter: 0.14 }, cena), matViga).position.set(x, y + 1.5, z);
    parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: 0.32, height: 0.42, depth: 0.32 }, cena), matLuz, false).position.set(x, y + 3.1, z);
    obstaculos.push({ x, z, r: 0.25 });
  }
  for (const [x, z] of M.ruinas || []) {
    const y = alturaEm(x, z);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, cx = x + Math.cos(a) * 5, cz = z + Math.sin(a) * 5, h = i % 3 === 0 ? 1.2 + Math.random() : 3.5 + Math.random() * 2;
      const col = parteCasa(BABYLON.MeshBuilder.CreateCylinder('casa', { height: h, diameter: 0.9, tessellation: 10 }, cena), matPedraC); col.position.set(cx, alturaEm(cx, cz) + h / 2 - 0.2, cz);
      if (i % 3 === 0) { const b = parteCasa(BABYLON.MeshBuilder.CreateCylinder('casa', { height: 1.6, diameter: 0.85, tessellation: 10 }, cena), matPedraC); b.rotation.z = Math.PI / 2; b.rotation.y = a; b.position.set(cx + 1.2, alturaEm(cx + 1.2, cz) + 0.4, cz); }
      obstaculos.push({ x: cx, z: cz, r: 0.5 });
    }
    const muro = parteCasa(BABYLON.MeshBuilder.CreateBox('casa', { width: 6, height: 1.4, depth: 0.7 }, cena), matPedraC); muro.position.set(x, y + 0.5, z - 6.5);
    obstaculos.push({ x, z: z - 6.5, w: 6, d: 0.7 });
    livres.push({ x, z, r: 7 });
  }
  if (M.praca) { // fonte
    const fonte = BABYLON.MeshBuilder.CreateCylinder('fonte', { height: 0.8, diameter: 4, tessellation: 24 }, cena);
    fonte.position.set(M.praca.x, alturaEm(M.praca.x, M.praca.z) + 0.4, M.praca.z);
    const mf = new BABYLON.StandardMaterial('matFonte', cena); mf.diffuseColor = new BABYLON.Color3(0.7, 0.7, 0.72); fonte.material = mf;
    const agua = BABYLON.MeshBuilder.CreateDisc('agua', { radius: 1.8, tessellation: 24 }, cena);
    agua.rotation.x = Math.PI / 2; agua.position.set(M.praca.x, fonte.position.y + 0.41, M.praca.z);
    const ma = new BABYLON.StandardMaterial('matAgua', cena); ma.diffuseColor = new BABYLON.Color3(0.3, 0.5, 0.8); ma.specularColor = new BABYLON.Color3(0.8, 0.8, 0.9); ma.alpha = 0.85; agua.material = ma;
    obstaculos.push({ x: M.praca.x, z: M.praca.z, r: 2 });
    livres.push({ ...M.praca, r: M.praca.raio });
  }

  // Portais
  for (const p of M.portais || []) {
    const pz = ez(p.z);
    const anel = criarPortal(cena, p.x, pz);
    anel.rotation.y = Math.atan2(-p.x, -pz);
    rotulo(anel, p.rotulo, '#9fd0ff', -70);
    portais.push({ ...p, z: pz });
    livres.push({ x: p.x, z: pz, r: 6 });
  }
  for (const s of M.spawns || []) livres.push({ x: s.x, z: s.z, r: s.raio + 2 });
  if (M.guerra) for (const b of Object.values(DADOS.guerra.bases)) livres.push({ x: b.x, z: b.z, r: 12 });
  for (const l of paramsTerreno().lagos) agua(cena, l.x, l.z, l.raio + 1.5, l.nivel, [ceuMalha, cena.getMeshByName('chao')], lerOpcoes().qualidade === 'alta');
  const cenario = construirCenario(cena, sombras, M);
  obstaculos.push(...cenario.obst); livres.push(...cenario.livres);
  mundo.respingo = cenario.respingo;
  obstaculos.push(...espalharCenario(cena, sombras, { arvores: M.arvores, pedras: M.pedras, livres, escuro: M.clima === 'sombrio' && !M.seco, seco: M.seco }));
  const qtdGrama = Math.round(({ vila: 9000, campos: 26000, bosque: 16000, fronteira: 7000, ruinas: 4000 }[mapaId] ?? 10000) * (lerOpcoes().qualidade === 'alta' ? 1.6 : 1));
  const casas = (M.construcoes || []).map(c => ({ x: c.x, z: c.z, r: Math.max(c.w, c.d) * 0.75 }));
  vegetacao(cena, { qtd: qtdGrama, flores: M.seco || M.guerra ? 200 : escuro ? 500 : 2200, cor: M.seco ? [1.1, 0.95, 0.6] : M.guerra ? [1.15, 1.0, 0.7] : escuro ? [0.7, 0.85, 0.75] : [1, 1, 1],
    aceitar: (x, z) => distCaminho(x, z) > 2.2 && !naAgua(x, z, 2.5) && !naLavoura(x, z) && cenario.livres.every(l => Math.hypot(x - l.x, z - l.z) > l.r * 0.6) && casas.every(c => Math.hypot(x - c.x, z - c.z) > c.r) && (!M.praca || Math.hypot(x - M.praca.x, z - M.praca.z) > M.praca.raio) });

  // Nós de coleta: veios de minério e plantas (tecla E), voltam após 60 s
  const nos = [];
  {
    const mat = (c, e) => { const m = new BABYLON.StandardMaterial('mc', cena); m.diffuseColor = new BABYLON.Color3(...c); if (e) m.emissiveColor = new BABYLON.Color3(...e); m.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3); return m; };
    const estilos = { minerio_ferro: [mat([0.45, 0.42, 0.4]), mat([0.85, 0.45, 0.2], [0.35, 0.12, 0.02])], minerio_prata: [mat([0.4, 0.42, 0.48]), mat([0.75, 0.85, 1], [0.25, 0.35, 0.5])],
      erva_verde: [mat([0.25, 0.55, 0.2]), mat([0.95, 0.95, 0.7], [0.2, 0.2, 0.1])], flor_lunar: [mat([0.2, 0.35, 0.3]), mat([0.6, 0.75, 1], [0.3, 0.45, 0.9])] };
    const rnd = () => Math.random();
    for (const [id, qtd] of M.coleta || []) for (let k = 0, n = 0; n < qtd && k < qtd * 20; k++) {
      const x = (rnd() - 0.5) * 170, z = (rnd() - 0.5) * 170;
      if (distCaminho(x, z) < 3 || naAgua(x, z, 3) || livres.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 2) || obstaculos.some(o => o.x !== undefined && Math.hypot(x - o.x, z - o.z) < (o.r || 1) + 1.2)) continue;
      n++;
      const no = new BABYLON.TransformNode('coleta', cena); no.position.set(x, alturaEm(x, z), z);
      const [m1, m2] = estilos[id];
      if (id.startsWith('minerio')) {
        const rocha = BABYLON.MeshBuilder.CreateIcoSphere('c', { radius: 0.7, subdivisions: 1, flat: true }, cena); rocha.scaling.y = 0.7; rocha.position.y = 0.3; rocha.material = m1; rocha.parent = no;
        for (let i = 0; i < 4; i++) { const cr = BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.5, diameterTop: 0, diameterBottom: 0.18, tessellation: 5 }, cena); cr.material = m2; cr.parent = no; cr.position.set((rnd() - 0.5) * 0.7, 0.55, (rnd() - 0.5) * 0.7); cr.rotation.set(rnd() - 0.5, 0, rnd() - 0.5); }
      } else {
        for (let i = 0; i < 5; i++) { const f = BABYLON.MeshBuilder.CreateCylinder('c', { height: 0.5, diameterTop: 0, diameterBottom: 0.12, tessellation: 4 }, cena); f.material = m1; f.parent = no; f.position.set((rnd() - 0.5) * 0.4, 0.25, (rnd() - 0.5) * 0.4); f.rotation.set(rnd() * 0.6 - 0.3, 0, rnd() * 0.6 - 0.3); }
        for (let i = 0; i < 3; i++) { const b = BABYLON.MeshBuilder.CreateSphere('c', { diameter: 0.14 }, cena); b.material = m2; b.parent = no; b.position.set((rnd() - 0.5) * 0.4, 0.5, (rnd() - 0.5) * 0.4); }
      }
      no.getChildMeshes().forEach(c => { c.isPickable = false; sombras.addShadowCaster(c); });
      nos.push({ id, no, x, z, volta: 0 });
    }
  }
  const noPerto = () => j && nos.find(n => !n.volta && Math.hypot(n.x - j.pivo.position.x, n.z - j.pivo.position.z) < 2.4);
  function coletarPerto() {
    const n = noPerto(); if (!n) return;
    const r = coletar(ficha, n.id);
    textoFlutuante(j.pivo, r.ok ? r.texto : r.motivo, r.ok ? '#9be37a' : '#ff6666', 17);
    if (!r.ok) return;
    som('item'); j.anim?.unico('habilidade', 2); n.volta = 60; n.no.setEnabled(false); mundo.aoMudar();
  }

  // NPCs (modelo KayKit quando houver; marcador ! ou ? de missão)
  for (const n0 of M.npcs || []) {
    const n = ficha.faccao === 'pacto' && n0.pacto ? { ...n0, ...n0.pacto } : n0; // no Pacto, a vila é um acampamento de outro lado
    const no = new BABYLON.TransformNode('npc', cena);
    no.position.set(n.x, alturaEm(n.x, n.z), n.z); no.rotation.y = Math.atan2(-n.x, -n.z + 6);
    const cfg = DADOS.modelos.npcs[n.id], mxn = DADOS.modelos.mixamo?.npcs?.[n.id];
    const kay = () => cfg && mundo.modelos.instanciar(cfg, sombras).then(md => { md.pivo.parent = no; animador(md.anims, cfg.anim).laco('parado'); }).catch(() => {});
    if (mxn) mundo.mixamo.instanciar(mxn, sombras).then(md => { md.pivo.parent = no; animador(md.anims, mxn.anim).laco('parado'); }).catch(kay); else kay();
    const anc = new BABYLON.TransformNode('npcA', cena); anc.parent = no; anc.position.y = 2.2;
    rotulo(anc, n.nome, '#9be37a', -20);
    const marca = rotulo(anc, '', '#ffd23f', -48); marca.fontSize = 30; marca.fontWeight = 'bold';
    npcs.push({ ...n, no, marca });
    obstaculos.push({ x: n.x, z: n.z, r: 0.5 });
  }

  // Bonecos de treino
  const matAlvo = new BABYLON.StandardMaterial('matAlvo', cena); matAlvo.diffuseColor = new BABYLON.Color3(0.75, 0.6, 0.35);
  for (const [x, z] of M.bonecos || []) alvos.push(criarAlvo(cena, sombras, x, z, matAlvo));
  obstaculos.push(...alvos);

  // Mobs
  for (const s of M.spawns || []) for (let i = 0; i < s.qtd; i++) mobs.push(criarMob(cena, sombras, DADOS.mobs[s.mob], s, mundo, obstaculos));
  obstaculos.push(...mobs);

  // Guerra
  const placar = { aurora: 0, pacto: 0 };
  function novoSoldado(fac) {
    const G = DADOS.guerra, base = G.bases[fac], tipo = sortearTipo(fac);
    const def = defSoldado(fac, tipo, ficha.nivel, fac !== ficha.faccao);
    const area = { x: (Math.random() - 0.5) * 30, z: base.z * 0.05, raio: 12 }; // avançam para o centro
    const m = criarMob(cena, sombras, def, area, mundo, obstaculos);
    m.no.position.x = base.x + (Math.random() - 0.5) * 16; m.no.position.z = base.z + (Math.random() - 0.5) * 8;
    m.nome = def.nome; soldados.push(m); obstaculos.push(m);
    return m;
  }
  let reforcoT = 0;
  if (M.guerra) for (const fac of ['aurora', 'pacto']) for (let i = 0; i < DADOS.guerra.porLado; i++) novoSoldado(fac);

  // Câmera, entrada, jogador
  const camera = criarCamera(cena, canvas, new BABYLON.Vector3(0, 1.4, 0));
  camera.alpha = espelhar ? Math.PI / 2 : -Math.PI / 2;
  camera.minZ = 0.3; camera.maxZ = 600;
  const pipeline = posProcessamento(cena, camera, M.clima);
  const r0 = Math.random(), clima = M.seco ? (r0 < (M.nevoa || 0) ? 'nevoa' : '') : r0 < (M.chuva || 0) ? 'chuva' : r0 < (M.chuva || 0) + (M.nevoa || 0) ? 'nevoa' : '';
  mundo.clima = clima;
  if (clima && !M.guerra) ceuMalha.matCeu.setTexture('foto', new BABYLON.Texture(baseCeu + 'nublado.jpg', cena, true, true)); // chuva e névoa: céu fechado
  criarCiclo(cena, { sol, amb, ceuMat: ceuMalha.matCeu, pipeline, clima, base: { zenite, horizonte, corSol, ceuCor: escuro ? [0.45, 0.55, 0.7] : [0.65, 0.78, 1], luz: M.luz || 1, nuvens: escuro ? 0.6 : 1, exposicao: escuro ? 1.25 : 1.15 } });
  mundo.aplicarOpcoes = (o = lerOpcoes()) => aplicarOpcoes(o, { engine, sol, pipeline, cena });
  mundo.aplicarOpcoes();
  const entrada = criarEntrada(cena, canvas); mundo.entrada = entrada;
  criarRetículo(cena, entrada);
  mundo.tremer = criarTremor(camera);
  mundo.faisca = (pos, forte) => faisca(cena, pos, forte);
  mundo.rastroArco = (pos, dir, alc) => rastroArco(cena, pos, dir, alc);
  mundo.inicio = () => [M.inicio[0], ez(M.inicio[1])];
  const inimigoDoJogador = s => s.def.faccao !== ficha.faccao;
  mundo.inimigosDoJogador = () => [...mobs, ...alvos, ...soldados.filter(inimigoDoJogador)].filter(e => !e.morto && !e.removido);
  mundo.aliadosDe = m => m.def.soldado ? soldados.filter(s => s.def.faccao === m.def.faccao) : [];
  mundo.hostisDe = m => {
    if (!m.def.soldado) return mundo.jogador ? [mundo.jogador] : [];
    const r = soldados.filter(s => s.def.faccao !== m.def.faccao && !s.morto && !s.removido);
    if (mundo.jogador && ficha.faccao !== m.def.faccao) r.push(mundo.jogador);
    return r;
  };

  const j = await criarJogador(cena, sombras, camera, entrada, obstaculos, ficha, mundo);
  mundo.jogador = j;
  definirOuvinte(() => j.pivo.position);
  const [ix, iz] = estado.pos || mundo.inicio();
  j.pivo.position.set(ix, alturaEm(ix, iz), iz);
  obstaculos.push(j);
  ambiente(cena, j.pivo, M.ambiente);
  if (clima === 'chuva') criarChuva(cena, j.pivo);
  const aura = criarAura(cena, j.pivo);
  const atualizarAura = () => aura.ligar((ficha.equip.arma?.refino || 0) >= 7);
  atualizarAura();

  // HUD e painéis
  const hud = criarHud(mundo); mundo.hud = hud; // cria o #paineis usado pelos painéis
  mundo.paineis = criarPaineis(mundo);
  mundo.uiAberta = () => !!mundo.paineis.aberto();
  mundo.aoMudar = () => { mundo.paineis.atualizar(); atualizarAura(); };

  // Estado e salvamento
  mundo.estado = () => {
    ficha.vidaAtual = Math.round(j.vida); ficha.manaAtual = Math.round(j.mana);
    return { ficha, mapa: mapaId, pos: [j.pivo.position.x, j.pivo.position.z] };
  };
  mundo.salvar = () => { if (!j.fimDeJogo) salvarJogo(mundo.estado()); };
  mundo.sairAoMenu = () => nav.irMenu();
  mundo.viajar = destino => {
    if (performance.now() - j.ultimoCombate < 5000) return 'Não dá para viajar em combate';
    if (destino === mapaId) return 'Você já está aqui';
    if (ficha.moedas < 25) return 'A viagem custa 25 moedas';
    ficha.moedas -= 25; som('portal'); nav.trocarMapa(mundo, destino); return '';
  };
  mundo.fimDeJogo = () => { apagarSave(); setTimeout(() => mundo.paineis.abrir('fim'), 1500); };

  // Abates, saque, patentes
  mundo.aoAbate = alvo => {
    if (missaoAbate(ficha, alvo)) mundo.aoMudar();
    if (alvo.def?.soldado && alvo.def.faccao !== ficha.faccao) {
      const antes = patenteDe(ficha).nome;
      ficha.abates = (ficha.abates || 0) + 1;
      const depois = patenteDe(ficha).nome;
      if (antes !== depois) { hud.aviso(`Nova patente: ${depois}!`); som('nivel'); j.recalcular(); const rec = patenteDe(ficha).recompensa; if (rec) { adicionar(ficha, rec); setTimeout(() => hud.aviso(`Recompensa: ${item(rec).nome}`), 2600); } }
    }
    if (alvo.def?.chefe) { hud.aviso(`${alvo.def.nome} foi derrotado!`, 4000); som('nivel'); }
    if (!alvo.def?.id) return;
    const d = rolarDrop(alvo.def.id);
    if (d.moedas || d.itens.length) criarSaque(cena, alvo.no.position.x, alvo.no.position.z, d, sacos);
  };
  mundo.aoMorrerMob = m => {
    if (!m.def.soldado) return;
    placar[m.def.faccao === 'aurora' ? 'pacto' : 'aurora']++;
    setTimeout(() => { if (!m.removido) { m.destruir(); obstaculos.splice(obstaculos.indexOf(m), 1); soldados.splice(soldados.indexOf(m), 1); } }, 6000);
  };
  mundo.placarGuerra = M.guerra ? () => `<b style="color:#e8c45a">Aurora ${placar.aurora}</b> × <b style="color:#b58cff">${placar.pacto} Pacto</b> &nbsp;·&nbsp; seus abates: ${ficha.abates || 0} · ${patenteDe(ficha).nome}` : null;

  let corcel = null, ultimaPos = null;
  mundo.montar = () => {
    if (j.montado) return mundo.desmontar();
    const montarias = ficha.inventario.filter(s => s && DADOS.itens[s.id].tipo === 'montaria').map(s => DADOS.itens[s.id]).sort((a, b) => b.montaria.vel - a.montaria.vel);
    if (j.nadando) { hud.aviso('Não dá para montar nadando', 1500); return; }
    if (!montarias.length) { hud.aviso('Você não tem montaria (Dorin vende na vila)', 1500); return; }
    const mt = montarias[0].montaria;
    if (performance.now() - j.ultimoCombate < 3000) { hud.aviso('Não dá para montar em combate', 1500); return; }
    corcel = criarCorcel(cena, sombras, mt.cor, { lobo: mt.lobo }); corcel.no.parent = j.pivo; j.montado = true; j.velMontaria = mt.vel; j.alturaSela = 1.0; montarPernas(true, corcel); som('portal');
  };
  mundo.desmontar = () => { if (!j.montado) return; corcel?.destruir(); corcel = null; j.montado = false; if (j.modelo) j.modelo.position.y = 0; montarPernas(false); };
  // a pose 'sentado' é de cadeira (coxas para a frente): no cavalo, abre as coxas para os lados e as inclina para baixo
  let obsPernas = null;
  function montarPernas(ligar = true, cc = null) {
    if (obsPernas) { cena.onAfterAnimationsObservable.remove(obsPernas); obsPernas = null; }
    if (!ligar || !j.modelo) return;
    const nos = j.modelo.getDescendants(false), acha = re => nos.find(n => re.test(n.name));
    const pernas = [[acha(/Left_?Up(per)?_?Leg$/i), -1], [acha(/Right_?Up(per)?_?Leg$/i), 1]].filter(([n]) => n);
    const quadril = acha(/hips$/i);
    let quadros = 0, dorsoBase = null;
    obsPernas = cena.onAfterAnimationsObservable.add(() => {
      // assento: põe o quadril na altura da sela da montaria, qualquer que seja o modelo do personagem
      // e acompanha o dorso da montaria (sobe e desce no galope) em relação à altura dele parado
      if (quadril && ++quadros > 2) { const inv = BABYLON.Matrix.Invert(j.pivo.getWorldMatrix());
        const dorso = cc?.alturaDorso?.(); if (dorso !== undefined && dorsoBase === null && cc.pronto) dorsoBase = dorso;
        const alvo = (cc?.assento ?? 1.74) + (dorso !== undefined && dorsoBase !== null ? dorso - dorsoBase : 0);
        const y = BABYLON.Vector3.TransformCoordinates(quadril.getAbsolutePosition(), inv).y; j.alturaSela += (alvo - y) * (quadros < 10 ? 1 : 0.7); }
      const lado = j.pivo.getDirection(BABYLON.Axis.X), frente = j.pivo.getDirection(BABYLON.Axis.Z);
      for (const [n, s] of pernas) { n.rotate(lado, 0.75, BABYLON.Space.WORLD); n.rotate(frente, s * 0.55, BABYLON.Space.WORLD); }
    });
  }
  let pet = null;
  mundo.alternarPet = () => {
    if (pet) { pet.destruir(); pet = null; return; }
    if (!ficha.inventario.some(s => s?.id === 'filhote_raposa')) { hud.aviso('Você não tem um pet (Dorin vende na vila)', 1500); return; }
    pet = criarPet(cena, sombras, j); ficha.petAtivo = true;
  };
  mundo.temPet = () => !!pet;
  mundo.usarPocao = () => {
    let i = indiceDe(ficha, 'pocao_vida_media'); if (i < 0) i = indiceDe(ficha, 'pocao_vida_menor');
    const t = i >= 0 && usar(ficha, i, j);
    if (t) { textoFlutuante(j.pivo, t, '#7fe07f', 18); j.atualizarBarra(); som('cura'); mundo.aoMudar(); }
  };

  // Alvo do HUD: último atingido ou o que está sob o cursor
  let sobCursor = null, pickT = 0;
  mundo.alvoHud = () => (j.alvo && !j.alvo.morto ? j.alvo : null) || sobCursor;
  const npcPerto = () => npcs.find(n => Math.hypot(n.x - j.pivo.position.x, n.z - j.pivo.position.z) < 3.2);
  mundo.dica = () => { if (mundo.uiAberta()) return ''; const n = npcPerto(); if (n) return `E: falar com ${n.nome}`; const c = noPerto(); return c ? `E: coletar ${DADOS.itens[c.id].nome}` : ''; };
  mundo.pontosMapa = () => [
    ...portais.map(p => ({ x: p.x, z: p.z, cor: '#b58cff', r: 4 })),
    ...npcs.map(n => ({ x: n.x, z: n.z, cor: '#7fe07f', r: 3 })),
    ...mobs.filter(m => !m.morto).map(m => ({ x: m.no.position.x, z: m.no.position.z, cor: m.def.chefe ? '#ff3030' : m.def.agressivo ? '#ff7a5a' : '#e8d27a', r: m.def.chefe ? 5 : 2.5 })),
    ...soldados.filter(s => !s.morto).map(s => ({ x: s.no.position.x, z: s.no.position.z, cor: s.def.faccao === ficha.faccao ? '#7fd0ff' : '#ff5050' })),
    ...sacos.map(s => ({ x: s.no.position.x, z: s.no.position.z, cor: '#ffd23f', r: 2 })),
    ...nos.filter(n => !n.volta).map(n => ({ x: n.x, z: n.z, cor: n.id.startsWith('minerio') ? '#c9c9d6' : '#5fe0a0', r: 2 })),
  ];

  entrada.aoTecla = cod => {
    if (cod === 'Escape') { mundo.paineis.aberto() ? mundo.paineis.fechar() : mundo.paineis.abrir('pausa'); return; }
    if (mundo.paineis.aberto() === 'fim') return;
    if (cod === 'KeyC') mundo.paineis.alternar('ficha');
    if (cod === 'KeyI') mundo.paineis.alternar('inventario');
    if (cod === 'KeyK') mundo.paineis.alternar('habilidades');
    if (cod === 'KeyE') { const n = npcPerto(); if (n) mundo.paineis.abrir('dialogo', { npc: n }); else coletarPerto(); }
    if (cod === 'KeyQ') mundo.usarPocao();
    if (cod === 'KeyR') mundo.montar();
    if (cod === 'KeyP') { mundo.alternarPet(); ficha.petAtivo = !!pet; }
    if (cod === 'KeyT') mundo.paineis.alternar('talentos');
    if (cod === 'KeyM') mundo.paineis.alternar('mundi');
    if (cod === 'Space') j.esquivar();
    const n = ['Digit2', 'Digit3', 'Digit4'].indexOf(cod);
    if (n >= 0) { const h = Object.values(DADOS.habilidades).filter(h => h.classe === ficha.classe)[n]; if (h) j.usarHabilidade(h.id); }
  };

  // Oclusão: esconde árvores/construções entre a câmera e o personagem
  let ocultos = [], oclT = 0;
  const OCLUSORES = new Set(['c', 'casa', 'telhado']);
  function ocluir() {
    const alvoP = j.pivo.position.add(new BABYLON.Vector3(0, 1.2, 0)), cp = camera.position;
    const dir = alvoP.subtract(cp), dist = dir.length();
    const hits = cena.multiPickWithRay(new BABYLON.Ray(cp, dir.normalize(), dist - 0.5), m => OCLUSORES.has(m.name)) || [];
    const novos = hits.map(h => h.pickedMesh);
    for (const m of ocultos) if (!novos.includes(m)) m.isVisible = true;
    for (const m of novos) m.isVisible = false;
    ocultos = novos;
  }
  let hudT = 0, salvarT = 0, trocando = false;
  cena.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
    if ((hudT += dt) > 0.1) { hudT = 0; hud.atualizar(); }
    cenario.atualizar(dt, j.pivo.position);
    if ((oclT += dt) > 0.1) { oclT = 0; ocluir(); for (const n of npcs) n.marca.text = marcadorNpc(ficha, n.id); }
    if (corcel) { const p = j.pivo.position, v = ultimaPos ? Math.hypot(p.x - ultimaPos.x, p.z - ultimaPos.z) / Math.max(dt, 1e-3) : 0; corcel.animar(dt, v, j.nadando); ultimaPos = p.clone(); }
    if ((salvarT += dt) > 30) { salvarT = 0; mundo.salvar(); }
    if ((pickT += dt) > 0.15) {
      pickT = 0;
      const h = cena.pick(cena.pointerX, cena.pointerY, m => !!m.metadata?.entidade);
      sobCursor = h?.hit ? h.pickedMesh.metadata.entidade : null;
      if (sobCursor?.tipo === 'saque' || sobCursor?.morto) sobCursor = null;
    }
    for (const n of nos) if (n.volta > 0 && (n.volta -= dt) <= 0) { n.volta = 0; n.no.setEnabled(true); }
    // gamepad: analógico direito gira a câmera; mira automática no inimigo à frente
    const ax0 = entrada.eixo();
    if (ax0.camGiro) camera.alpha -= ax0.camGiro * dt * 2.2;
    if (ax0.camAltura) camera.beta = Math.max(0.3, Math.min(1.45, camera.beta + ax0.camAltura * dt * 1.2));
    const gp = entrada.gp;
    if (gp) { camera.alpha -= (Math.abs(gp.axes[2]) > 0.2 ? gp.axes[2] : 0) * dt * 2.6; camera.beta = Math.max(0.3, Math.min(1.45, camera.beta + (Math.abs(gp.axes[3]) > 0.2 ? gp.axes[3] : 0) * dt * 1.6)); }
    if (entrada.usandoGp && j) {
      const fr = new BABYLON.Vector3(Math.sin(j.pivo.rotation.y), 0, Math.cos(j.pivo.rotation.y));
      let melhor = null, dm = 14;
      for (const e of mundo.inimigosDoJogador()) { const v = e.no.position.subtract(j.pivo.position); v.y = 0; const d = v.length(); if (d < dm && BABYLON.Vector3.Dot(v.scale(1 / Math.max(d, 0.01)), fr) > 0.35) { dm = d; melhor = e; } }
      entrada.mira = melhor ? melhor.no.position.clone() : j.pivo.position.add(fr.scale(6));
    }
    // música de chefe enquanto um chefe está lutando por perto
    const chefePerto = mobs.some(m => m.def.chefe && !m.morto && ['perseguir', 'atacar'].includes(m.ia?.estado) && Math.hypot(m.no.position.x - j.pivo.position.x, m.no.position.z - j.pivo.position.z) < 40);
    if (chefePerto !== mundo.musicaChefe) { mundo.musicaChefe = chefePerto; musica(chefePerto ? 'chefe' : M.musica); }
    if (j.morto) return;
    // saque por proximidade
    for (const s of [...sacos]) {
      if (BABYLON.Vector3.Distance(s.no.position, j.pivo.position) > (pet ? 9 : 1.6)) continue;
      const c = s.conteudo, msgs = [];
      if (c.moedas) { ficha.moedas += c.moedas; msgs.push([`+${c.moedas} moedas`, '#ffd23f']); c.moedas = 0; som('moeda'); }
      c.itens = c.itens.filter(id => {
        if (adicionar(ficha, id) === 0) { msgs.push([item(id).nome, DADOS.itens._raridades[item(id).raridade]]); som('item'); return false; }
        return true;
      });
      if (c.itens.length) msgs.push(['Mochila cheia', '#ff6666']); else s.remover();
      msgs.forEach(([t, cor], i) => setTimeout(() => textoFlutuante(j.pivo, t, cor, 17), i * 350));
      if (msgs.length) mundo.aoMudar();
    }
    // portais
    if (!trocando) for (const p of portais) if (Math.hypot(p.x - j.pivo.position.x, p.z - j.pivo.position.z) < 1.8) {
      trocando = true; som('portal'); nav.trocarMapa(mundo, p.para); break;
    }
    // reforços da guerra
    if (M.guerra && (reforcoT += dt) > DADOS.guerra.reforco) {
      reforcoT = 0;
      for (const fac of ['aurora', 'pacto']) if (soldados.filter(s => s.def.faccao === fac && !s.morto).length < DADOS.guerra.porLado) novoSoldado(fac);
    }
  });

  if (ficha.petAtivo) mundo.alternarPet();
  musica(M.musica);
  hud.aviso(M.nome + (M.seguro ? '<br><small>zona segura</small>' : ''));
  mundo.destruir = () => { entrada.destruir(); hud.destruir(); mundo.modelos.liberar(); mundo.mixamo.liberar(); cena.stopAllAnimations(); cena.particleSystems.slice().forEach(p => p.dispose()); cena.dispose(); };
  window.__jogo = { ...(window.__jogo || {}), cena, jogador: j, mobs, soldados, mundo };
  return mundo;
}
