// Cena de fundo do menu: o personagem escolhido girando num pedestal, com cenário próprio de cada raça
// (vila humana, floresta élfica, forja vulcânica dos Nodor, ruínas violetas dos Veil) e música de cada uma.
import { casaModelo } from '../motor/casas.js?v=20261203104413';
import { DADOS } from '../sistemas/dados.js?v=20261203104413';
import { configurarTerreno, criarTerreno, espalharCenario, alturaEm } from '../motor/terreno.js?v=20261203104413';
import { posProcessamento, ceu, iluminacao, vegetacao } from '../motor/visual.js?v=20261203104413';
import { criarBiblioteca, animador, USADAS } from '../motor/modelos.js?v=20261203104413';
import { instanciarVrm } from '../motor/vrm.js?v=20261203104413';
import { criarBibliotecaMx } from '../motor/mixamo.js?v=20261203104413';
import { construirCenario } from '../motor/cenario.js?v=20261203104413';
import { texPedra } from '../motor/texturas.js?v=20261203104413';
import { visualMx } from '../sistemas/racas.js?v=20261203104413';

// O fundo fica atrás do personagem (z negativo); o painel de criação cobre a esquerda da tela.
const TEMAS = {
  humano: {
    musica: 'cidade', ceu: 'dia', zenite: [0.3, 0.5, 0.85], horizonte: [0.85, 0.88, 0.95], neblina: [0.78, 0.85, 0.95], dens: 0.008, luz: 1,
    terreno: { amp: 0.25, plano: 10, terra: 0.12, corGrama: [78, 140, 52], texTerra: 'cobblestone_floor_01' },
    casas: [[-6, -16, 6, 5, 4.2, [0.86, 0.8, 0.68]], [5, -22, 7, 5, 4.8, [0.9, 0.86, 0.74]], [16, -15, 5, 5, 4, [0.82, 0.75, 0.62]], [-17, -26, 6, 6, 5, [0.88, 0.82, 0.7]], [26, -30, 6, 5, 4.4, [0.86, 0.8, 0.7]]],
    muralha: true, arvores: 30, pedras: 6, grama: 3500, flores: 700, corGrama: [1, 1, 1],
    deco: { pocos: [[-1, -9]], jardins: [{ x: 9, z: -8, raio: 3 }], tochas: [[-3.5, -11], [3.5, -11]], bandeiras: [[-10, -9, 'aurora'], [12, -9, 'aurora']], fogueiras: [[14, -5]], barris: [[7, -12], [8, -12.6]], caixotes: [[-8, -11]] },
  },
  elfo: {
    musica: 'campo', ceu: 'por', zenite: [0.35, 0.4, 0.7], horizonte: [0.98, 0.75, 0.55], neblina: [0.75, 0.72, 0.78], dens: 0.008, luz: 1.05,
    terreno: { amp: 0.9, plano: 12, terra: 0.2, corGrama: [52, 110, 50], texGrama: 'forest_ground_04' },
    arvores: 170, pedras: 14, grama: 5000, flores: 1800, corGrama: [0.85, 1.05, 0.9],
    deco: { cristais: [{ x: -6, z: -12, cor: [0.4, 1, 0.75] }, { x: 9, z: -16, cor: [0.45, 0.8, 1] }, { x: 18, z: -9, cor: [0.7, 1, 0.5] }], circulos: [{ x: 2, z: -14, raio: 3, cor: '#9fffcf' }], cogumelos: 70, jardins: [{ x: -12, z: -9, raio: 3 }], fogueiras: [[13, -6, 'azul']], cachoeiras: [] },
  },
  nodor: {
    musica: 'guerra', ceu: 'nublado', zenite: [0.35, 0.2, 0.18], horizonte: [0.75, 0.42, 0.28], neblina: [0.45, 0.25, 0.18], dens: 0.011, luz: 0.9,
    terreno: { amp: 1.4, plano: 12, terra: 0.55, rochoso: 0.6, corGrama: [95, 80, 55], corTerra: [85, 60, 45], corPedra: [80, 70, 65], tinta: [0.85, 0.7, 0.62], verdejar: false },
    seco: true, arvores: 8, pedras: 70, grama: 900, flores: 0, corGrama: [1.1, 0.8, 0.55], lava: true,
    deco: { tendas: [[-8, -14, [0.35, 0.18, 0.14]], [8, -18, [0.3, 0.16, 0.12]], [20, -12, [0.38, 0.2, 0.15]]], fogueiras: [[-2, -10], [12, -9], [-14, -20]], tochas: [[-4, -8, 'vermelho'], [4, -8, 'vermelho']], bandeiras: [[-11, -8, 'pacto'], [15, -8, 'pacto']], barricadas: [[[-16, -6], [-12, -4]], [[18, -4], [22, -6]]], caixotes: [[6, -10]] },
  },
  veil: {
    musica: 'sombrio', ceu: 'por', zenite: [0.12, 0.08, 0.25], horizonte: [0.5, 0.32, 0.55], neblina: [0.32, 0.24, 0.42], dens: 0.01, luz: 0.8,
    terreno: { amp: 0.8, plano: 12, terra: 0.3, rochoso: 0.4, corGrama: [70, 80, 75], corTerra: [80, 72, 85], corPedra: [105, 100, 115], texGrama: 'forest_ground_04', tinta: [0.8, 0.78, 0.9], verdejar: false },
    arvores: 25, pedras: 30, grama: 1800, flores: 300, corGrama: [0.7, 0.75, 0.95], ruinas: [[-4, -18], [14, -24]],
    deco: { cristais: [{ x: -9, z: -11, cor: [0.7, 0.3, 1] }, { x: 10, z: -10, cor: [0.85, 0.25, 0.6] }], circulos: [{ x: 3, z: -11, raio: 3.5, cor: '#c070ff' }], torres: [{ x: 24, z: -28, raio: 4, altura: 14 }], tochas: [[-3, -8, 'verde'], [3, -8, 'verde'], [-12, -16, 'azul']], bandeiras: [[-13, -7, 'pacto']], cogumelos: 25 },
  },
};

export const musicaDaRaca = r => (TEMAS[r] || TEMAS.humano).musica;

export function criarVitrine(engine) {
  const cena = new BABYLON.Scene(engine);
  cena.clearColor = new BABYLON.Color4(0.75, 0.82, 0.95, 1);
  cena.fogMode = BABYLON.Scene.FOGMODE_EXP2;
  const { sombras, sol, amb } = iluminacao(cena, { dirSol: [0.45, -0.6, -0.65] });
  const cam = new BABYLON.ArcRotateCamera('cam', Math.PI * 0.62, 1.38, 6.2, new BABYLON.Vector3(1.6, 1.25, 0.6), cena);
  cam.minZ = 0.2; cam.maxZ = 400;
  posProcessamento(cena, cam, 'campo');
  const bib = criarBiblioteca(cena), bibMx = criarBibliotecaMx(cena);
  const giro = new BABYLON.TransformNode('giro', cena); giro.position.y = 0.5;
  let cenario = null;
  cena.onBeforeRenderObservable.add(() => { const dt = engine.getDeltaTime() / 1000; giro.rotation.y += dt * 0.5; cenario?.atualizar(dt, giro.position); });

  // ---------- cenário por raça (tudo o que é criado aqui é descartado ao trocar) ----------
  let temaAtual = '', criados = null;
  function montarTema(raca) {
    const T = TEMAS[raca] || TEMAS.humano;
    if (temaAtual === raca) return; temaAtual = raca;
    if (criados) { for (const x of criados) try { x.dispose(); } catch {} }
    const antes = new Set([...cena.meshes, ...cena.transformNodes, ...cena.particleSystems, ...cena.lights]);
    const neb = T.neblina; cena.fogColor = new BABYLON.Color3(...neb); cena.fogDensity = T.dens; cena.clearColor = new BABYLON.Color4(...neb, 1);
    sol.intensity = 1.25 * T.luz; amb.intensity = T.luz;
    ceu(cena, { zenite: T.zenite, horizonte: T.horizonte, sol: [0.6, 0.35, -0.5], nuvens: raca === 'veil' ? 0.5 : 1, foto: (DADOS.modelos._texturas || 'assets/texturas/').replace('texturas/', 'ceu/') + T.ceu + '.jpg' });
    configurarTerreno({ ...T.terreno, lagos: [], caminhos: [], semente: raca.length });
    const chao = criarTerreno(cena, 120, 120); chao.receiveShadows = true;
    // pedestal
    const ped = BABYLON.MeshBuilder.CreateCylinder('ped', { height: 0.5, diameterTop: 2.6, diameterBottom: 3, tessellation: 16 }, cena);
    const mp = new BABYLON.StandardMaterial('mp', cena); mp.diffuseTexture = texPedra(cena);
    if (raca === 'nodor') mp.diffuseColor = new BABYLON.Color3(0.55, 0.4, 0.35); else if (raca === 'veil') mp.diffuseColor = new BABYLON.Color3(0.6, 0.55, 0.72); else if (raca === 'elfo') mp.diffuseColor = new BABYLON.Color3(0.7, 0.85, 0.7);
    const y0 = alturaEm(0, 0); giro.position.y = y0 + 0.5;
    ped.material = mp; ped.position.y = y0 + 0.25; ped.receiveShadows = true; sombras.addShadowCaster(ped);
    const livres = [{ x: 0, z: 0, r: 4 }, { x: -1, z: 4, r: 4 }];
    // casas da vila humana
    const mt = (c, e) => { const m = new BABYLON.StandardMaterial('m', cena); m.diffuseColor = new BABYLON.Color3(...c); m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05); if (e) m.emissiveColor = new BABYLON.Color3(...e); return m; };
    const pedraC = mt([0.62, 0.6, 0.56]); pedraC.diffuseTexture = texPedra(cena);
    const viga = mt([0.32, 0.2, 0.12]), janela = mt([0.3, 0.2, 0.1], [1, 0.72, 0.35]), telhas = [mt([0.62, 0.22, 0.16]), mt([0.22, 0.32, 0.55]), mt([0.35, 0.42, 0.25])];
    const peca = (m, mat) => { m.material = mat; sombras.addShadowCaster(m); m.receiveShadows = true; return m; };
    const MODELOS_CASA = ['tavern_red', 'church_blue', 'blacksmith_blue', 'home_A_yellow', 'market_red'];
    (T.casas || []).forEach(([x, z, w, d, h, cor], i) => {
      const y = alturaEm(x, z);
      if (T.casasModelo !== false) { casaModelo(cena, sombras, { x, z, w, d, modelo: MODELOS_CASA[i % MODELOS_CASA.length] }, y); livres.push({ x, z, r: Math.max(w, d) * 0.8 }); return; }
      peca(BABYLON.MeshBuilder.CreateBox('casa', { width: w + 0.3, depth: d + 0.3, height: 0.9 }, cena), pedraC).position.set(x, y + 0.45, z);
      peca(BABYLON.MeshBuilder.CreateBox('casa', { width: w, depth: d, height: h - 0.9 }, cena), mt(cor)).position.set(x, y + 0.9 + (h - 0.9) / 2, z);
      const tel = peca(BABYLON.MeshBuilder.CreateCylinder('telhado', { height: h * 0.65, diameterTop: 0, diameterBottom: 1, tessellation: 4 }, cena), telhas[i % 3]);
      tel.rotation.y = Math.PI / 4; tel.scaling.set((w + 1.4) * 1.414, 1, (d + 1.4) * 1.414); tel.position.set(x, y + h + h * 0.325, z);
      peca(BABYLON.MeshBuilder.CreateBox('casa', { width: 0.7, depth: 0.7, height: 2 }, cena), pedraC).position.set(x + w * 0.25, y + h + 1.1, z + d * 0.15);
      peca(BABYLON.MeshBuilder.CreateBox('casa', { width: 1.3, height: 2.1, depth: 0.12 }, cena), viga).position.set(x, y + 1.25, z + d / 2 + 0.06);
      for (const dx of [-w * 0.3, w * 0.3]) { const jn = BABYLON.MeshBuilder.CreatePlane('casa', { width: 0.9, height: 0.9, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, cena); jn.material = janela; jn.position.set(x + dx, y + 2.3, z + d / 2 + 0.02); }
      livres.push({ x, z, r: Math.max(w, d) * 0.8 });
    });
    if (T.muralha) for (let x = -40; x <= 40; x += 8) { const z = -38 + Math.sin(x * 0.1) * 2, y = alturaEm(x, z); peca(BABYLON.MeshBuilder.CreateBox('muro', { width: 8.2, height: 5, depth: 1.6 }, cena), pedraC).position.set(x, y + 2.3, z); if (x % 16 === 0) peca(BABYLON.MeshBuilder.CreateCylinder('torre', { height: 9, diameter: 3.4, tessellation: 12 }, cena), pedraC).position.set(x, y + 4.4, z); }
    // ruínas dos Veil
    for (const [x, z] of T.ruinas || []) for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, cx = x + Math.cos(a) * 4.5, cz = z + Math.sin(a) * 4.5, h = i % 3 === 0 ? 1.4 : 4 + (i % 2) * 1.5;
      peca(BABYLON.MeshBuilder.CreateCylinder('col', { height: h, diameter: 0.9, tessellation: 10 }, cena), pedraC).position.set(cx, alturaEm(cx, cz) + h / 2 - 0.2, cz);
      livres.push({ x: cx, z: cz, r: 1 });
    }
    // lava dos Nodor: rachaduras incandescentes
    if (T.lava) {
      const ml = mt([0.3, 0.05, 0], [1, 0.35, 0.05]);
      for (let i = 0; i < 9; i++) { const x = -22 + i * 5.5, z = -14 - (i % 3) * 7; const f = BABYLON.MeshBuilder.CreateGround('lava', { width: 2 + (i % 3), height: 0.6 }, cena); f.material = ml; f.rotation.y = i * 0.7; f.position.set(x, alturaEm(x, z) + 0.05, z); }
      const luz = new BABYLON.PointLight('brasa', new BABYLON.Vector3(0, 2, -10), cena); luz.diffuse = new BABYLON.Color3(1, 0.45, 0.15); luz.intensity = 0.9; luz.range = 30;
    }
    cenario = construirCenario(cena, sombras, { ...T.deco, terreno: T.terreno });
    livres.push(...cenario.livres);
    espalharCenario(cena, sombras, { arvores: T.arvores, pedras: T.pedras, livres, escuro: raca === 'veil' || raca === 'elfo', seco: !!T.seco });
    vegetacao(cena, { qtd: T.grama, flores: T.flores, cor: T.corGrama, aceitar: (x, z) => Math.hypot(x, z) > 2 && Math.hypot(x, z) < 30 && livres.every(l => Math.hypot(x - l.x, z - l.z) > l.r * 0.7) });
    criados = [...cena.meshes, ...cena.transformNodes, ...cena.particleSystems, ...cena.lights].filter(x => !antes.has(x) && !giro.getDescendants(false).includes(x));
  }

  let atual = null, chave = '';
  async function mostrar(f) {
    montarTema(f.raca);
    const k = [f.classe, f.raca, f.faccao, f.aparencia].join();
    if (k === chave) return; chave = k;
    const M = DADOS.modelos, cc = M.classes[f.classe], rc = M.racas[f.raca] || {};
    const vrm = f.aparencia && DADOS.personagens.find(p => p.id === f.aparencia);
    const mx = !vrm && visualMx(f.raca, f.classe);
    let md = null;
    if (mx) md = await bibMx.instanciar(mx, sombras).catch(() => null);
    if (!md) md = vrm ? await instanciarVrm(cena, vrm.url, sombras, USADAS, { escala: 1.08 * (rc.escala || 1) }) : await bib.instanciar({ ...cc, escala: rc.escala, largura: rc.largura, tinta: rc.tinta || cc.tinta, capa: M.faccoes[f.faccao] }, sombras);
    if (chave !== k) { md.pivo.dispose(); return; }
    atual?.dispose(); atual = md.pivo; md.pivo.parent = giro;
    const an = animador(md.anims, md.mixamo ? mx.anim : cc.anim); an.unico('vitoria'); setTimeout(() => an.laco('parado'), 1800);
  }
  // tela inicial: tema da raça do save (ou humano) com a música própria do menu
  return { cena, mostrar, inicio: () => { chave = ''; }, destruir: () => cena.dispose() };
}
