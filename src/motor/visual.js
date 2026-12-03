// Direção de arte: pós-processamento (bloom, tom de cinema, FXAA), céu com nuvens em shader,
// luz e sombras em cascata, água, tufos de grama, flores e partículas de ambiente.
import { alturaEm } from './terreno.js?v=20261203102947';
import { texLaminas, texFlor, texOndas } from './texturas.js?v=20261203102947';
import { materialVento } from './arvores.js?v=20261203102947';
import { lerOpcoes } from './opcoes.js?v=20261203102947';

export function posProcessamento(cena, camera, clima) {
  const p = new BABYLON.DefaultRenderingPipeline('pos', true, cena, [camera]);
  p.fxaaEnabled = true; p.samples = 4;
  p.bloomEnabled = true; p.bloomThreshold = 0.72; p.bloomWeight = 0.35; p.bloomKernel = 48; p.bloomScale = 0.5;
  const ip = p.imageProcessing;
  ip.toneMappingEnabled = true; ip.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = clima === 'sombrio' ? 1.25 : 1.15; ip.contrast = 1.18;
  ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new BABYLON.Color4(0.05, 0.05, 0.1, 0);
  p.sharpenEnabled = true; p.sharpen.edgeAmount = 0.25;
  p.chromaticAberrationEnabled = false;
  // oclusão de ambiente (sombras de contato entre objetos) na qualidade alta
  try {
    if (lerOpcoes().qualidade === 'alta' && cena.getEngine().webGLVersion >= 2) {
      const ao = new BABYLON.SSAO2RenderingPipeline('ssao', cena, { ssaoRatio: 0.5, blurRatio: 0.5 }, [camera]);
      ao.radius = 1.6; ao.totalStrength = 1.1; ao.samples = 12; ao.maxZ = 120; ao.expensiveBlur = false;
    }
  } catch (e) { console.warn('SSAO indisponível', e); }
  return p;
}

// Céu: degradê horizonte/zênite, sol com halo e nuvens fbm que se movem.
BABYLON.Effect.ShadersStore.ceuVertexShader = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vPos;
void main(){ vPos = position; gl_Position = worldViewProjection * vec4(position,1.0); }`;
BABYLON.Effect.ShadersStore.ceuFragmentShader = `precision highp float; varying vec3 vPos; uniform vec3 zenite; uniform vec3 horizonte; uniform vec3 sol; uniform vec3 corSol; uniform float tempo; uniform float nuvens; uniform float noite; uniform sampler2D foto; uniform float usaFoto; uniform float giroFoto;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n(p); p*=2.03; a*=0.5; } return s; }
void main(){ vec3 d = normalize(vPos); float y = max(d.y, 0.0);
  vec3 c = mix(horizonte, zenite, pow(y, 0.55));
  float s = max(dot(d, normalize(sol)), 0.0);
  c += corSol * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.35);
  if (d.y > 0.0) { vec2 uv = d.xz / (d.y + 0.15) * 1.2 + vec2(tempo * 0.008, tempo * 0.003);
    float cl = smoothstep(0.45, 0.85, fbm(uv)) * nuvens; float borda = smoothstep(0.0, 0.25, d.y);
    vec3 corN = mix(vec3(1.0), horizonte * 0.85, 0.25) + corSol * pow(s, 4.0) * 0.4;
    c = mix(c, corN, cl * borda * 0.85); }
  if (noite > 0.0 && d.y > 0.0) { vec2 g = floor(d.xz / (d.y + 0.3) * 260.0); float e = step(0.9975, h(g)) * (0.6 + 0.4 * sin(tempo * 2.0 + h(g + 1.0) * 40.0));
    c += vec3(e) * noite * (1.0 - smoothstep(0.3, 0.9, nuvens * 0.6)); float lua = max(dot(d, normalize(-sol)), 0.0); c += vec3(0.8, 0.85, 1.0) * pow(lua, 900.0) * 2.0 * noite; }
  if (usaFoto > 0.5) { // panorama fotográfico (equirretangular), escurecido à noite e tingido pelo horizonte
    float u = atan(d.z, d.x) / 6.2831853 + 0.5 + giroFoto, v = acos(clamp(d.y, -1.0, 1.0)) / 3.1415926;
    vec3 f = texture2D(foto, vec2(u, 1.0 - v)).rgb;
    if (d.y < 0.02) f = mix(f, horizonte, smoothstep(0.02, -0.12, d.y));
    float dia = 1.0 - noite;
    vec3 tinta = mix(vec3(1.0), horizonte / max(max(horizonte.r, horizonte.g), max(horizonte.b, 0.001)), 0.35 * (1.0 - dia * 0.6));
    vec3 cf = f * tinta * (0.12 + 0.95 * dia) + corSol * pow(s, 600.0) * 2.0 * dia;
    if (noite > 0.0 && d.y > 0.0) { vec2 g = floor(d.xz / (d.y + 0.3) * 260.0); float e = step(0.9975, h(g)) * (0.6 + 0.4 * sin(tempo * 2.0 + h(g + 1.0) * 40.0)); cf += vec3(e) * noite * 0.9; float lua = max(dot(d, normalize(-sol)), 0.0); cf += vec3(0.8, 0.85, 1.0) * pow(lua, 900.0) * 2.0 * noite; }
    c = cf;
  }
  c = mix(c, horizonte * 0.9, smoothstep(0.0, -0.2, d.y));
  gl_FragColor = vec4(c, 1.0); }`;

export function ceu(cena, { zenite, horizonte, sol = [0.45, 0.6, -0.65], corSol = [1, 0.85, 0.6], nuvens = 1, foto = null }) {
  const esfera = BABYLON.MeshBuilder.CreateSphere('ceu', { diameter: 900, segments: 24, sideOrientation: BABYLON.Mesh.BACKSIDE }, cena);
  const m = new BABYLON.ShaderMaterial('matCeu', cena, { vertex: 'ceu', fragment: 'ceu' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'zenite', 'horizonte', 'sol', 'corSol', 'tempo', 'nuvens', 'noite', 'usaFoto', 'giroFoto'], samplers: ['foto'] });
  m.setColor3('zenite', new BABYLON.Color3(...zenite)); m.setColor3('horizonte', new BABYLON.Color3(...horizonte));
  m.setVector3('sol', new BABYLON.Vector3(...sol)); m.setColor3('corSol', new BABYLON.Color3(...corSol)); m.setFloat('nuvens', nuvens); m.setFloat('noite', 0);
  m.setFloat('usaFoto', foto ? 1 : 0); m.setFloat('giroFoto', 0);
  m.setTexture('foto', foto ? new BABYLON.Texture(foto, cena, true, true) : new BABYLON.Texture('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', cena));
  m.backFaceCulling = false; m.disableDepthWrite = true;
  esfera.material = m; esfera.infiniteDistance = true; esfera.isPickable = false; esfera.renderingGroupId = 0;
  let t = 0; cena.onBeforeRenderObservable.add(() => { t += cena.getEngine().getDeltaTime() / 1000; m.setFloat('tempo', t); });
  esfera.matCeu = m;
  return esfera;
}

export function iluminacao(cena, { luz = 1, corSol = [1, 0.92, 0.78], ceuCor = [0.6, 0.75, 1], chaoCor = [0.3, 0.35, 0.2], dirSol = [-0.45, -0.6, 0.65] }) {
  const amb = new BABYLON.HemisphericLight('amb', new BABYLON.Vector3(0, 1, 0), cena);
  amb.intensity = 0.75 * luz; amb.diffuse = new BABYLON.Color3(...ceuCor); amb.groundColor = new BABYLON.Color3(...chaoCor); amb.specular = BABYLON.Color3.Black();
  const sol = new BABYLON.DirectionalLight('sol', new BABYLON.Vector3(...dirSol), cena);
  sol.intensity = 1.25 * luz; sol.diffuse = new BABYLON.Color3(...corSol); sol.specular = new BABYLON.Color3(0.3, 0.3, 0.3);
  sol.position = new BABYLON.Vector3(-dirSol[0] * 100, -dirSol[1] * 100, -dirSol[2] * 100);
  let sombras;
  try {
    sombras = new BABYLON.CascadedShadowGenerator(2048, sol);
    sombras.numCascades = 3; sombras.lambda = 0.85; sombras.shadowMaxZ = 120; sombras.stabilizeCascades = true;
    sombras.usePercentageCloserFiltering = true; sombras.filteringQuality = BABYLON.ShadowGenerator.QUALITY_MEDIUM;
    sombras.cascadeBlendPercentage = 0.1; sombras.darkness = 0.35; sombras.bias = 0.004; sombras.normalBias = 0.02;
  } catch {
    sombras = new BABYLON.ShadowGenerator(2048, sol); sombras.usePercentageCloserFiltering = true; sombras.darkness = 0.35;
  }
  return { amb, sol, sombras };
}

// Água: plano com normal map animado, reflexo especular e transparência.
export function agua(cena, x, z, raio, nivel, refletir = [], alta = false) {
  if (alta && BABYLON.WaterMaterial) { // água com reflexo do céu e do terreno, ondas e refração
    const m = BABYLON.MeshBuilder.CreateDisc('agua', { radius: raio, tessellation: 64 }, cena);
    m.rotation.x = Math.PI / 2; m.position.set(x, nivel, z); m.isPickable = false;
    const w = new BABYLON.WaterMaterial('matAguaR', cena, new BABYLON.Vector2(512, 512));
    w.bumpTexture = texOndas(cena); w.bumpTexture.uScale = w.bumpTexture.vScale = 2;
    w.windForce = -3; w.windDirection = new BABYLON.Vector2(1, 0.4); w.waveHeight = 0.02; w.bumpHeight = 0.25; w.waveLength = 0.08;
    w.waterColor = new BABYLON.Color3(0.08, 0.28, 0.38); w.colorBlendFactor = 0.25; w.waterColor2 = new BABYLON.Color3(0.15, 0.4, 0.45); w.colorBlendFactor2 = 0.15;
    w.backFaceCulling = true; refletir.filter(Boolean).forEach(r => w.addToRenderList(r));
    m.material = w; return m;
  }
  const m = BABYLON.MeshBuilder.CreateDisc('agua', { radius: raio, tessellation: 48 }, cena);
  m.rotation.x = Math.PI / 2; m.position.set(x, nivel, z); m.isPickable = false;
  const mat = new BABYLON.StandardMaterial('matAgua', cena);
  mat.diffuseColor = new BABYLON.Color3(0.12, 0.32, 0.45); mat.specularColor = new BABYLON.Color3(0.9, 0.9, 0.85); mat.specularPower = 96;
  mat.emissiveColor = new BABYLON.Color3(0.03, 0.1, 0.14); mat.alpha = 0.82;
  const nm = texOndas(cena); nm.uScale = nm.vScale = raio / 4; mat.bumpTexture = nm; mat.bumpTexture.level = 0.6;
  m.material = mat;
  cena.onBeforeRenderObservable.add(() => { nm.uOffset += 0.0004; nm.vOffset += 0.0002; });
  return m;
}

// Tufos de grama e flores com thin instances (milhares, baratos). aceitar(x,z) diz onde pode.
export function vegetacao(cena, { qtd = 20000, flores = 1500, aceitar, cor = [1, 1, 1], tamanho = 1 }) {
  const tufo = BABYLON.MeshBuilder.CreatePlane('tufo', { width: 1.2, height: 0.7, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, cena);
  tufo.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.33, 0));
  const t2 = tufo.clone('t2'); t2.rotation.y = Math.PI / 2; t2.bakeCurrentTransformIntoVertices();
  const t3 = tufo.clone('t3'); t3.rotation.y = Math.PI / 4; t3.bakeCurrentTransformIntoVertices();
  const grama = BABYLON.Mesh.MergeMeshes([tufo, t2, t3], true);
  grama.name = 'grama';
  const nv = grama.getTotalVertices(), normais = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) normais[i * 3 + 1] = 1;
  grama.setVerticesData(BABYLON.VertexBuffer.NormalKind, normais); // luz igual à do chão
  const mg = materialVento(cena, 'matTufo', 0.16); // a grama balança com o vento
  mg.diffuseTexture = texLaminas(cena); mg.diffuseTexture.hasAlpha = true; mg.useAlphaFromDiffuseTexture = true;
  mg.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; mg.alphaCutOff = 0.4;
  mg.specularColor = BABYLON.Color3.Black(); mg.diffuseColor = new BABYLON.Color3(...cor); mg.backFaceCulling = false;
  mg.emissiveColor = new BABYLON.Color3(0.08, 0.1, 0.04);
  grama.material = mg; grama.isPickable = false; grama.receiveShadows = true;
  const pos = [];
  for (let i = 0; i < qtd * 3 && pos.length < qtd; i++) {
    const x = (Math.random() - 0.5) * 190, z = (Math.random() - 0.5) * 190;
    if (!aceitar(x, z)) continue;
    pos.push([x, z]);
  }
  const mats = new Float32Array(pos.length * 16);
  pos.forEach(([x, z], i) => {
    const s = (0.6 + Math.random() * 0.8) * tamanho;
    BABYLON.Matrix.Compose(new BABYLON.Vector3(s, s * (0.8 + Math.random() * 0.5), s), BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, Math.random() * 6.28), new BABYLON.Vector3(x, alturaEm(x, z) - 0.05, z)).copyToArray(mats, i * 16);
  });
  grama.thinInstanceSetBuffer('matrix', mats, 16);
  // cor por tufo: manchas mais secas e mais verdes, como num campo de verdade
  const cores = new Float32Array(pos.length * 4);
  pos.forEach(([x, z], i) => { const m = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.09), v = 0.82 + Math.random() * 0.3;
    cores.set([v * (0.9 + m * 0.25), v * (1.02 - m * 0.08), v * (0.85 - m * 0.1), 1], i * 4); });
  grama.thinInstanceSetBuffer('color', cores, 4);
  grama.alwaysSelectAsActiveMesh = true;
  // flores
  for (const cor of ['#f2e85c', '#e86a8a', '#b48af0', '#ffffff']) {
    const f = BABYLON.MeshBuilder.CreatePlane('flor', { size: 0.45, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, cena);
    f.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.22, 0));
    const f2 = f.clone(); f2.rotation.y = Math.PI / 2; f2.bakeCurrentTransformIntoVertices();
    const fl = BABYLON.Mesh.MergeMeshes([f, f2], true);
    const mf = new BABYLON.StandardMaterial('matFlor', cena); mf.diffuseTexture = texFlor(cena, cor); mf.diffuseTexture.hasAlpha = true; mf.useAlphaFromDiffuseTexture = true;
    mf.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST; mf.alphaCutOff = 0.5; mf.specularColor = BABYLON.Color3.Black(); mf.backFaceCulling = false;
    mf.emissiveColor = new BABYLON.Color3(0.15, 0.15, 0.15);
    fl.material = mf; fl.isPickable = false;
    const n = Math.floor(flores / 4), m2 = new Float32Array(n * 16); let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) {
      const x = (Math.random() - 0.5) * 190, z = (Math.random() - 0.5) * 190;
      if (!aceitar(x, z)) continue;
      const s = 0.7 + Math.random() * 0.6;
      BABYLON.Matrix.Compose(new BABYLON.Vector3(s, s, s), BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, Math.random() * 6.28), new BABYLON.Vector3(x, alturaEm(x, z), z)).copyToArray(m2, k++ * 16);
    }
    fl.thinInstanceSetBuffer('matrix', m2.subarray(0, k * 16), 16); fl.alwaysSelectAsActiveMesh = true;
  }
  return grama;
}

// Partículas de ambiente que seguem o jogador: pólen (campo), vagalumes (bosque), cinzas (guerra/ruínas)
export function ambiente(cena, alvoNo, tipo) {
  const cfg = {
    polen: { n: 120, c1: [1, 1, 0.8, 0.6], c2: [1, 0.95, 0.6, 0.4], tam: [0.04, 0.09], vida: [3, 6], dir: [0.2, 0.1] },
    vagalumes: { n: 160, c1: [0.7, 1, 0.4, 1], c2: [1, 0.9, 0.3, 1], tam: [0.06, 0.13], vida: [2, 5], dir: [0.3, 0.2] },
    cinzas: { n: 200, c1: [1, 0.55, 0.25, 0.9], c2: [0.6, 0.6, 0.6, 0.5], tam: [0.04, 0.1], vida: [3, 6], dir: [0.4, 0.5] },
  }[tipo];
  if (!cfg) return;
  const ps = new BABYLON.ParticleSystem('ambiente', cfg.n, cena);
  const t = new BABYLON.DynamicTexture('pt', 32, cena, false); const c = t.getContext(), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); t.hasAlpha = true; t.update();
  ps.particleTexture = t; ps.emitter = alvoNo;
  ps.minEmitBox = new BABYLON.Vector3(-25, 0.3, -25); ps.maxEmitBox = new BABYLON.Vector3(25, 5, 25);
  ps.color1 = new BABYLON.Color4(...cfg.c1); ps.color2 = new BABYLON.Color4(...cfg.c2); ps.colorDead = new BABYLON.Color4(0, 0, 0, 0);
  ps.minSize = cfg.tam[0]; ps.maxSize = cfg.tam[1]; ps.minLifeTime = cfg.vida[0]; ps.maxLifeTime = cfg.vida[1];
  ps.emitRate = cfg.n / 4; ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
  ps.direction1 = new BABYLON.Vector3(-cfg.dir[0], tipo === 'cinzas' ? cfg.dir[1] : -0.05, -cfg.dir[0]); ps.direction2 = new BABYLON.Vector3(cfg.dir[0], cfg.dir[1], cfg.dir[0]);
  ps.minEmitPower = 0.2; ps.maxEmitPower = 0.6; ps.updateSpeed = 0.01;
  ps.start();
  return ps;
}
