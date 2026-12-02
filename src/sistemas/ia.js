// Máquina de estados: ocioso, patrulha, perseguir, atacar (com preparo avisado), fugir, voltar.
// Mobs comuns caçam o jogador; soldados (def.soldado) caçam o hostil mais próximo (outra facção).
// O mob fornece: no, def, area, mundo, mover(v,vel,dt), virar(v), prepararAtaque(alvo), resolverAtaque(), especial(alvo).
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rand = (a, b) => a + Math.random() * (b - a);

export function iniciarIa(m) {
  m.ia = { estado: 'ocioso', timer: rand(1, 4), destino: null, alvo: null, recarga: rand(0.3, 1), preparo: 0, fugiu: false, busca: 0, especialRec: m.def.especial?.recarga || 0 };
}

function hostis(m) { return m.mundo.hostisDe(m).filter(h => !h.morto); }
function maisProximo(m, lista, max) {
  let melhor = null, dm = max;
  for (const h of lista) { const d = dist2d(m.no.position, h.no.position); if (d < dm) { dm = d; melhor = h; } }
  return melhor;
}

// soldados escolhem o alvo pela distância, pela vida que falta e preferem o jogador inimigo
function melhorAlvo(m, lista, max) {
  let melhor = null, nota = Infinity;
  for (const h of lista) {
    const dd = dist2d(m.no.position, h.no.position); if (dd > max) continue;
    const vidaR = h.vida / (h.stats?.vidaMax || h.def?.vidaMax || 1);
    const n = dd * (0.6 + vidaR * 0.6) * (h === m.mundo.jogador ? 0.75 : 1);
    if (n < nota) { nota = n; melhor = h; }
  }
  return melhor;
}

export function atualizarIa(m, dt, _jogador) {
  const ia = m.ia, d = m.def, p = m.no.position;
  ia.recarga = Math.max(0, ia.recarga - dt);
  ia.especialRec = Math.max(0, ia.especialRec - dt);
  const centro = { x: m.area.x, z: m.area.z };

  if (ia.preparo > 0) { // golpe avisado: parado até o impacto
    ia.preparo -= dt;
    if (ia.preparo <= 0) m.resolverAtaque();
    return;
  }
  // Procura alvo
  if ((ia.estado === 'ocioso' || ia.estado === 'patrulha' || (d.soldado && ia.estado !== 'fugir')) && (ia.busca -= dt) <= 0) {
    ia.busca = 0.4;
    const visao = d.agressivo || d.soldado ? d.visao : 0;
    const lista = hostis(m);
    const h = d.elite ? melhorAlvo(m, lista, visao) : maisProximo(m, lista, visao);
    if (h && (ia.alvo !== h || ia.estado === 'ocioso' || ia.estado === 'patrulha')) entrar(m, 'perseguir', h);
  }
  if (['perseguir', 'atacar', 'fugir'].includes(ia.estado) && (!ia.alvo || ia.alvo.morto)) entrar(m, d.soldado ? 'ocioso' : 'voltar');
  if (['perseguir', 'atacar'].includes(ia.estado) && dist2d(p, centro) > d.coleira) entrar(m, 'voltar');
  if (d.fugirAbaixo && !ia.fugiu && ['perseguir', 'atacar'].includes(ia.estado) && m.vida < d.vidaMax * d.fugirAbaixo) {
    ia.fugiu = true; entrar(m, 'fugir', ia.alvo); ia.timer = 3;
  }

  switch (ia.estado) {
    case 'ocioso':
      if ((ia.timer -= dt) <= 0) {
        const ang = rand(0, Math.PI * 2), r = rand(0, m.area.raio);
        ia.destino = { x: centro.x + Math.cos(ang) * r, z: centro.z + Math.sin(ang) * r };
        ia.estado = 'patrulha';
      }
      break;
    case 'patrulha': {
      const v = { x: ia.destino.x - p.x, z: ia.destino.z - p.z };
      if (Math.hypot(v.x, v.z) < 0.4) { ia.estado = 'ocioso'; ia.timer = rand(2, 6); }
      else m.mover(v, d.velocidade * (d.soldado ? 0.6 : 0.35), dt);
      break;
    }
    case 'perseguir': {
      const a = ia.alvo.no.position, v = { x: a.x - p.x, z: a.z - p.z };
      if (Math.hypot(v.x, v.z) <= d.alcance * 0.9) ia.estado = 'atacar';
      else m.mover(v, d.velocidade, dt);
      break;
    }
    case 'atacar': {
      const a = ia.alvo.no.position, v = { x: a.x - p.x, z: a.z - p.z }, dist = Math.hypot(v.x, v.z);
      if (dist > d.alcance * 1.2) { ia.estado = 'perseguir'; break; }
      if (d.elite && ia.recarga > 0.3) { // soldado esperto: atirador recua se encostarem; combatente circula o alvo entre golpes
        if (d.distancia && dist < 5) m.mover({ x: -v.x, z: -v.z }, d.velocidade * 0.8, dt);
        else { ia.lado ??= Math.random() < 0.5 ? 1 : -1; if (Math.random() < dt * 0.4) ia.lado *= -1; m.mover({ x: -v.z * ia.lado + v.x * (dist > d.alcance * 0.8 ? 0.6 : -0.2), z: v.x * ia.lado + v.z * (dist > d.alcance * 0.8 ? 0.6 : -0.2) }, d.velocidade * 0.45, dt); }
      }
      m.virar(v);
      if (d.especial && ia.especialRec === 0) { ia.especialRec = d.especial.recarga; ia.preparo = d.especial.preparo; m.prepararAtaque(ia.alvo, true); break; }
      if (ia.recarga === 0) { ia.preparo = d.preparo ?? 0.6; ia.recarga = d.intervalo + ia.preparo; m.prepararAtaque(ia.alvo, false); }
      break;
    }
    case 'fugir': {
      const a = ia.alvo.no.position, v = { x: p.x - a.x, z: p.z - a.z };
      m.mover(v, d.velocidade * 0.9, dt);
      if (d.elite) { m.vida = Math.min(d.vidaMax, m.vida + d.vidaMax * 0.09 * dt); m.atualizarBarra?.(); if (ia.timer < 0.1 && m.vida > d.vidaMax * 0.5) ia.fugiu = false; } // recupera e pode recuar de novo
      if ((ia.timer -= dt) <= 0) entrar(m, 'perseguir', ia.alvo);
      break;
    }
    case 'voltar': {
      const v = { x: centro.x - p.x, z: centro.z - p.z };
      m.vida = Math.min(d.vidaMax, m.vida + d.vidaMax * 0.5 * dt);
      m.atualizarBarra?.();
      if (Math.hypot(v.x, v.z) < m.area.raio * 0.5) { ia.estado = 'ocioso'; ia.timer = rand(1, 3); ia.fugiu = false; }
      else m.mover(v, d.velocidade * 1.2, dt);
      break;
    }
  }
}

export function entrar(m, estado, alvo = m.ia.alvo) { m.ia.estado = estado; m.ia.alvo = alvo; }

// Levar dano: passivos revidam; soldados trocam para quem bateu.
export function provocar(m, atacante) {
  if (m.morto || m.ia.estado === 'voltar' || m.ia.estado === 'fugir' || !atacante) return;
  if (m.ia.estado !== 'atacar' || m.def.soldado && m.ia.alvo?.morto) entrar(m, 'perseguir', atacante);
  if (m.def.elite) for (const s of m.mundo.aliadosDe?.(m) || []) // chama os companheiros por perto
    if (!s.morto && s !== m && ['ocioso', 'patrulha'].includes(s.ia.estado) && dist2d(s.no.position, m.no.position) < 14) entrar(s, 'perseguir', atacante);
}
