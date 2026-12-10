// Testes da cinemática do braço (web/js/kinematics.js), com as medidas reais do GLB.
// Rodar: npm test (ou node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armGeometry, forward, ik, fingerForGap, planGrasp } from '../web/js/kinematics.js';
import { JOINTS } from '../web/js/config.js';
import { readGlb, nodesByName } from './glb.js';

const arm = nodesByName(readGlb('web/models/braco_robotico.glb'));
const geo = armGeometry((name) => arm.get(name).position);

const glass = readGlb('web/models/vidrarias.glb');
const glassNodes = nodesByName(glass);
const vidrarias = [...glassNodes.values()].filter((n) => n.extras.graspable);

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test('a geometria lida do GLB tem medidas plausíveis', () => {
  assert.ok(geo.L1 > 0.05 && geo.L1 < 1, `braço com ${geo.L1} m`);
  assert.ok(geo.L2 > 0.05 && geo.L2 < 1, `antebraço com ${geo.L2} m`);
  assert.ok(geo.SHOULDER_Y > 0, 'o ombro fica acima da base');
  assert.ok(geo.GRIP_FROM_J4 > 0);
});

test('IK e cinemática direta são o caminho de ida e volta uma da outra', () => {
  let resolvidos = 0;
  for (let r = 0.1; r <= 0.5; r += 0.025) {
    for (let h = -0.05; h <= 0.4; h += 0.025) {
      const res = ik(geo, r, h);
      if (!res) continue;  // fora do alcance: tudo bem, o teste seguinte cobre isso
      resolvidos++;
      const p = forward(geo, ...res.sol);
      assert.ok(near(p.r, r) && near(p.h, h), `IK(${r}, ${h}) levou a garra para (${p.r}, ${p.h})`);
      assert.ok(near(p.a3, res.a3), `inclinação pedida ${res.a3}°, obtida ${p.a3}°`);
    }
  }
  assert.ok(resolvidos > 50, `só ${resolvidos} pontos alcançáveis: a geometria mudou?`);
});

test('as soluções da IK respeitam os limites das juntas', () => {
  for (let r = 0.1; r <= 0.5; r += 0.05) {
    for (let h = 0; h <= 0.4; h += 0.05) {
      const res = ik(geo, r, h);
      if (!res) continue;
      res.sol.forEach((ang, i) => {
        const j = JOINTS[i + 1];
        assert.ok(ang > j.min && ang < j.max, `${j.label}: ${ang}° fora de [${j.min}, ${j.max}]`);
      });
    }
  }
});

test('ponto longe demais não tem solução', () => {
  assert.equal(ik(geo, 2, 0), null);
  assert.equal(ik(geo, 0, 3), null);
});

test('garra: vão maior abre mais, sempre entre -5° e 40°', () => {
  let anterior = -Infinity;
  for (let gap = 0; gap <= 0.2; gap += 0.005) {
    const a = fingerForGap(geo, gap);
    assert.ok(a >= -5 && a <= 40, `abertura ${a}° para vão de ${gap} m`);
    assert.ok(a >= anterior, `vão ${gap} m abriu menos que o anterior`);
    anterior = a;
  }
});

test('o arquivo de vidrarias tem itens para pegar', () => {
  assert.ok(vidrarias.length >= 1);
});

for (const v of vidrarias) {
  test(`o braço alcança e pega: ${v.extras.nome}`, () => {
    const plano = planGrasp(geo, v.position, v.extras);
    assert.ok(plano, `${v.extras.nome} ficou fora do alcance`);
    assert.ok(plano.close < plano.open, 'ao pegar, a garra tem que fechar mais do que estava aberta');
  });
}
