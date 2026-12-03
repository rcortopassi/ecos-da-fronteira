// Ciclo de dia e noite (1 dia = 16 min reais, relógio contínuo entre mapas) e clima por mapa (chuva, névoa).
import { som, chuvaSom } from './audio.js?v=20261203100021';
const DIA = 16 * 60;
const relogio = () => { window.__relogioJogo ??= { inicio: performance.now() / 1000 - DIA * 0.375 }; return ((performance.now() / 1000 - window.__relogioJogo.inicio) % DIA) / DIA; };
export const horaJogo = () => relogio() * 24;
export const alturaSol = () => Math.sin((relogio() - 0.25) * Math.PI * 2); // -1..1, negativo à noite
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function criarCiclo(cena, { sol, amb, ceuMat, base, pipeline, clima }) {
  const C3 = a => new BABYLON.Color3(...a);
  const noiteZ = [0.05, 0.08, 0.19], noiteH = [0.17, 0.21, 0.36], porH = [0.95, 0.55, 0.35];
  let fogBase = cena.fogDensity;
  const chuva = clima === 'chuva', nevoa = clima === 'nevoa';
  const escurece = chuva ? 0.62 : nevoa ? 0.85 : 1;
  cena.onBeforeRenderObservable.add(() => {
    const f = relogio(), ang = (f - 0.25) * Math.PI * 2; // 0,25 = 6h nascer
    const alt = Math.sin(ang); // altura do sol (-1..1)
    const dia = Math.max(0, Math.min(1, alt * 3 + 0.25)), crep = Math.max(0, 1 - Math.abs(alt) * 4) * (alt > -0.25 ? 1 : 0);
    const dir = new BABYLON.Vector3(-Math.cos(ang) * 0.6, -Math.max(0.2, Math.abs(alt)), 0.65).normalize();
    sol.direction = alt > 0 ? dir : new BABYLON.Vector3(-dir.x, dir.y, -dir.z); // à noite, a "lua" do outro lado
    sol.intensity = (alt > 0 ? 1.25 * dia : 0.85) * escurece * (base.luz || 1);
    sol.diffuse = C3(alt > 0 ? mix(base.corSol, [1, 0.6, 0.35], crep * 0.7) : [0.68, 0.76, 1]); // luar
    amb.intensity = (0.8 + 0.2 * dia) * escurece * (base.luz || 1);
    amb.groundColor = C3(mix([0.3, 0.33, 0.46], [0.5, 0.5, 0.4], dia));
    amb.diffuse = C3(mix([0.6, 0.67, 0.98], base.ceuCor, dia));
    const z = mix(mix(noiteZ, base.zenite, dia), porH.map(v => v * 0.5), crep * 0.3).map(v => v * escurece);
    const h = mix(mix(noiteH, base.horizonte, dia), porH, crep * 0.45).map(v => v * (chuva ? 0.72 : 1));
    ceuMat.setColor3('zenite', C3(z)); ceuMat.setColor3('horizonte', C3(h));
    ceuMat.setVector3('sol', alt > 0 ? sol.direction.scale(-1) : sol.direction.scale(-1));
    ceuMat.setFloat('noite', 1 - dia); ceuMat.setFloat('giroFoto', f * 0.05); ceuMat.setFloat('nuvens', chuva ? 1.6 : nevoa ? 1.2 : base.nuvens);
    cena.fogColor = C3(h.map(v => v * 0.95)); cena.clearColor = new BABYLON.Color4(...h, 1);
    cena.fogDensity = fogBase * (nevoa ? 2.6 : chuva ? 1.6 : 1) * (1 + (1 - dia) * 0.4);
    if (pipeline) pipeline.imageProcessing.exposure = (base.exposicao || 1.15) * (1.15 - 0.15 * dia);
  });
  return { chuva, nevoa };
}

// Chuva: riscos que caem em volta do jogador + som
export function criarChuva(cena, alvoNo) {
  const ps = new BABYLON.ParticleSystem('chuva', 2500, cena);
  const t = new BABYLON.DynamicTexture('gota', { width: 8, height: 32 }, cena, false); const c = t.getContext();
  const g = c.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(1, 'rgba(200,220,255,0.9)');
  c.fillStyle = g; c.fillRect(3, 0, 2, 32); t.hasAlpha = true; t.update();
  ps.particleTexture = t; ps.emitter = alvoNo;
  ps.minEmitBox = new BABYLON.Vector3(-22, 14, -22); ps.maxEmitBox = new BABYLON.Vector3(22, 16, 22);
  ps.direction1 = new BABYLON.Vector3(-0.5, -20, -0.2); ps.direction2 = new BABYLON.Vector3(-0.3, -24, 0.2);
  ps.minEmitPower = 1; ps.maxEmitPower = 1; ps.minLifeTime = 0.65; ps.maxLifeTime = 0.8; ps.emitRate = 2600;
  ps.minSize = 0.05; ps.maxSize = 0.07; ps.minScaleY = 8; ps.maxScaleY = 12;
  ps.billboardMode = BABYLON.ParticleSystem.BILLBOARDMODE_STRETCHED;
  ps.color1 = new BABYLON.Color4(0.8, 0.85, 1, 0.5); ps.color2 = new BABYLON.Color4(0.7, 0.75, 0.9, 0.35); ps.colorDead = new BABYLON.Color4(0.7, 0.75, 0.9, 0);
  ps.start(); chuvaSom(true);
  cena.onDisposeObservable.add(() => chuvaSom(false));
  return ps;
}
void som;
