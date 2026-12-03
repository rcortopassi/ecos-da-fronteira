// Ícones de itens desenhados em canvas (sem arquivos): forma por tipo/slot, cor por raridade. Cache em dataURL.
import { item } from '../sistemas/itens.js?v=20261203104413';
import { DADOS } from '../sistemas/dados.js?v=20261203104413';
const cache = new Map();

function desenhar(c, def) {
  const S = 64, cor = DADOS.itens._raridades[def.raridade] || '#ddd';
  const g = c.createRadialGradient(32, 26, 4, 32, 32, 40); g.addColorStop(0, '#3a3550'); g.addColorStop(1, '#141420');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  c.strokeStyle = cor; c.lineWidth = 3; c.strokeRect(1.5, 1.5, S - 3, S - 3);
  const metal = c.createLinearGradient(0, 0, S, S); metal.addColorStop(0, '#f4f4f8'); metal.addColorStop(1, '#8d93a3');
  const madeira = '#8a5a32', couro = '#9c6b3f', ouro = '#e8c45a';
  c.lineCap = 'round'; c.lineJoin = 'round';
  const L = (pts, cl, w = 4) => { c.strokeStyle = cl; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const P = (pts, cl) => { c.fillStyle = cl; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
  const C = (x, y, r, cl) => { c.fillStyle = cl; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const t = def.tipoArma || def.slot || def.tipo;
  switch (t) {
    case 'espada': case 'duas_maos': P([[46, 8], [54, 10], [24, 42], [20, 38]], metal); L([[14, 36], [30, 52]], ouro, 5); L([[22, 44], [12, 54]], madeira, 5); break;
    case 'machado': L([[18, 54], [44, 12]], madeira, 5); P([[36, 10], [54, 18], [50, 32], [38, 24]], metal); break;
    case 'maca': L([[18, 54], [40, 22]], madeira, 5); C(44, 18, 10, '#9aa0ad'); for (const [x, y] of [[44, 6], [56, 18], [44, 30], [32, 18]]) C(x, y, 3, '#cfd3dc'); break;
    case 'adaga': P([[42, 12], [48, 16], [28, 38], [24, 34]], metal); L([[20, 32], [32, 44]], ouro, 4); L([[26, 38], [16, 50]], couro, 5); break;
    case 'arco': case 'besta': c.strokeStyle = madeira; c.lineWidth = 5; c.beginPath(); c.arc(16, 32, 26, -1.2, 1.2); c.stroke(); L([[25, 9], [25, 55]], '#e8e2d0', 1.5); L([[14, 32], [56, 32]], '#d8c090', 2.5); P([[56, 32], [48, 28], [48, 36]], metal); break;
    case 'cajado': case 'cetro': L([[16, 56], [42, 16]], madeira, 5); C(45, 13, 8, t === 'cetro' ? ouro : '#7fb8ff'); C(43, 11, 3, '#fff'); break;
    case 'orbe': C(32, 32, 17, '#6a8cff'); C(26, 26, 6, '#cfe0ff'); c.strokeStyle = ouro; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 18, 0.3, 2.8); c.stroke(); break;
    case 'escudo': P([[14, 12], [50, 12], [50, 32], [32, 56], [14, 32]], '#8d6236'); P([[20, 18], [44, 18], [44, 31], [32, 48], [20, 31]], cor); break;
    case 'elmo': P([[14, 40], [14, 28], [22, 14], [42, 14], [50, 28], [50, 40]], metal); L([[18, 34], [46, 34]], '#555', 4); break;
    case 'peitoral': P([[14, 14], [24, 10], [32, 16], [40, 10], [50, 14], [48, 52], [16, 52]], def.raridade === 'comum' ? couro : metal); L([[32, 18], [32, 50]], 'rgba(0,0,0,.3)', 2); break;
    case 'calcas': P([[18, 10], [46, 10], [48, 56], [36, 56], [32, 28], [28, 56], [16, 56]], couro); break;
    case 'luvas': P([[18, 54], [18, 26], [22, 12], [28, 12], [30, 24], [34, 10], [40, 12], [40, 24], [46, 20], [48, 28], [42, 54]], couro); break;
    case 'botas': P([[20, 8], [36, 8], [36, 40], [52, 46], [52, 56], [20, 56]], couro); break;
    case 'anel': c.strokeStyle = ouro; c.lineWidth = 6; c.beginPath(); c.arc(32, 38, 14, 0, 7); c.stroke(); C(32, 22, 7, '#6fe0a0'); break;
    case 'colar': c.strokeStyle = ouro; c.lineWidth = 3; c.beginPath(); c.arc(32, 22, 18, 0.2, Math.PI - 0.2); c.stroke(); C(32, 44, 8, '#7fb8ff'); break;
    case 'consumivel': { const v = def.efeito?.mana ? '#4f8ef0' : '#e04848'; P([[26, 8], [38, 8], [38, 20], [48, 34], [46, 54], [18, 54], [16, 34], [26, 20]], '#cfd8e8'); P([[19, 34], [45, 34], [44, 51], [20, 51]], v); C(26, 40, 3, 'rgba(255,255,255,.6)'); break; }
    case 'gema': { const cores = { FOR: '#e0405a', DES: '#3fc46a', VIT: '#e09a3f', INT: '#4a7cff', SAB: '#f0d24a', SOR: '#8a8a9a' }; const k = Object.keys(def.bonus || {})[0];
      P([[32, 8], [52, 26], [32, 56], [12, 26]], cores[k] || cor); P([[32, 8], [40, 26], [32, 56], [24, 26]], 'rgba(255,255,255,.25)'); break; }
    case 'montaria': L([[14, 50], [44, 20]], ouro, 6); C(48, 16, 7, ouro); C(48, 16, 3, '#333'); break;
    default:
      if (def.id?.startsWith('pedra')) { P([[20, 46], [14, 30], [28, 14], [46, 18], [52, 36], [40, 50]], '#7fe8ff'); P([[28, 14], [34, 30], [20, 46], [14, 30]], 'rgba(255,255,255,.3)'); }
      else if (def.id?.startsWith('pergaminho')) { P([[16, 14], [48, 14], [48, 50], [16, 50]], '#e8dcb0'); L([[22, 24], [42, 24]], '#8a6a3a', 2); L([[22, 32], [42, 32]], '#8a6a3a', 2); L([[22, 40], [36, 40]], '#8a6a3a', 2); }
      else if (def.id?.startsWith('coroa')) { P([[12, 46], [14, 18], [24, 32], [32, 14], [40, 32], [50, 18], [52, 46]], ouro); C(32, 38, 4, '#e0405a'); }
      else if (def.id?.startsWith('coracao')) { C(25, 28, 10, '#4fa83a'); C(39, 28, 10, '#4fa83a'); P([[16, 32], [48, 32], [32, 52]], '#4fa83a'); }
      else { C(32, 34, 16, def.id?.includes('pele') ? '#8a7a6a' : '#7ab84a'); C(28, 30, 5, 'rgba(255,255,255,.25)'); }
  }
}
export function icone(id) {
  if (cache.has(id)) return cache.get(id);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  desenhar(cv.getContext('2d'), item(id)); const url = cv.toDataURL();
  cache.set(id, url); return url;
}
