// Cinemática do braço: só contas, sem three.js e sem página. Por isso dá para testar no Node
// (tests/kinematics.test.js, `npm test`). O app.js chama estas funções com a geometria lida do GLB.
import { JOINTS } from './config.js';

const degToRad = (d) => (d * Math.PI) / 180;
const radToDeg = (r) => (r * 180) / Math.PI;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Medidas do braço (m) a partir das posições dos nós do GLB, para acompanhar a ESCALA usada em
// gerar_braco.py. `pos(nome)` devolve a posição {x, y, z} do nó em relação ao nó pai.
export function armGeometry(pos) {
  const y = (n) => pos(n).y;
  const L1 = y('J3_Cotovelo');
  const k = L1 / 0.36;                                       // escala em relação às medidas 1:1 do script
  const dedo = pos('J6_Dedo_D');
  const PAD = { x: -0.0061 * k, z: 0.108 * k };              // ponto de contato da almofada no dedo
  return {
    SHOULDER_Y: y('J1_Base') + y('J2_Ombro'),
    L1,
    L2: y('J4_Punho'),
    PIVOT_X: dedo.x,
    FINGER_Y: dedo.y,
    PAD,
    TIP_REACH: 0.065 * k,                                    // quanto a ponta do dedo passa do ponto de pega
    GRIP_FROM_J4: y('J5_Rotacao') + dedo.y + PAD.z,          // punho → centro da pega
    PAD_R: Math.hypot(PAD.x, PAD.z),
    PAD_A: Math.atan2(-PAD.x, PAD.z),
  };
}

// Abertura da garra (graus) para que as almofadas fiquem a `gap` metros uma da outra
export function fingerForGap(g, gap) {
  const s = clamp((gap / 2 - g.PIVOT_X) / g.PAD_R, -1, 1);
  return clamp(radToDeg(Math.asin(s) + g.PAD_A), -5, 40);
}

// Cinemática direta: dados os ângulos de ombro, cotovelo e punho (graus), onde fica o ponto de pega
// no plano do braço: distância ao eixo da base (r), altura (h) e direção da garra (a3, graus).
export function forward(g, ombro, cotovelo, punho) {
  const a1 = degToRad(ombro), a2 = a1 + degToRad(cotovelo), a3 = a2 + degToRad(punho);
  return {
    r: g.L1 * Math.sin(a1) + g.L2 * Math.sin(a2) + g.GRIP_FROM_J4 * Math.sin(a3),
    h: g.SHOULDER_Y + g.L1 * Math.cos(a1) + g.L2 * Math.cos(a2) + g.GRIP_FROM_J4 * Math.cos(a3),
    a3: radToDeg(a3),
  };
}

// Cinemática inversa (IK) planar: o caminho contrário. Ponto de pega a `r` m do eixo e `h` m de
// altura, garra apontando a3 graus a partir da vertical. Sem `onlyA3`, tenta várias inclinações
// (90° a 150°) e devolve a primeira que respeita os limites das juntas; null se nenhuma alcança.
export function ik(g, r, h, onlyA3) {
  const list = onlyA3 !== undefined ? [onlyA3] : Array.from({ length: 25 }, (_, i) => 90 + i * 2.5);
  const { L1, L2, GRIP_FROM_J4, SHOULDER_Y } = g;
  for (const a3 of list) {
    const a = degToRad(a3);
    const wr = r - GRIP_FROM_J4 * Math.sin(a), wz = h - GRIP_FROM_J4 * Math.cos(a) - SHOULDER_Y;
    const c = (wr * wr + wz * wz - L1 * L1 - L2 * L2) / (2 * L1 * L2);
    if (Math.abs(c) > 1) continue;
    const t3 = Math.acos(c);  // cotovelo para cima
    const a1 = Math.atan2(wr, wz) - Math.atan2(L2 * Math.sin(t3), L1 + L2 * Math.cos(t3));
    const sol = [a1, t3, a - a1 - t3].map(radToDeg);
    if (sol.every((v, i) => v > JOINTS[i + 1].min + 1 && v < JOINTS[i + 1].max - 1)) return { sol, a3 };
  }
  return null;
}

// Plano para pegar uma vidraria na posição `pos` {x, y, z} (referencial da base do braço).
// `item` traz grip_height e grip_diameter (os extras do GLB). null se algum ponto não alcança.
export function planGrasp(g, pos, item) {
  const r = Math.hypot(pos.x, pos.z), psi = radToDeg(Math.atan2(-pos.z, pos.x));
  const h = pos.y + item.grip_height, d = item.grip_diameter;
  const grip = ik(g, r, h);
  if (!grip) return null;
  const back = d / 2 + g.TIP_REACH + 0.015;  // recuo para as pontas dos dedos não tocarem o vidro na aproximação
  const app = ik(g, r - back, h), above = ik(g, r - back - 0.02, h + 0.06);
  const lift = ik(g, r - 0.02, h + 0.10, grip.a3) ?? ik(g, r - 0.02, h + 0.10);
  if (!app || !above || !lift) return null;
  return { psi, grip: grip.sol, app: app.sol, above: above.sol, lift: lift.sol,
           open: fingerForGap(g, d + 0.03), close: fingerForGap(g, d - 0.001) };
}
