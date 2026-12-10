// Testes das constantes do simulador (web/js/config.js) e de que elas batem com os modelos 3D.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOINTS, POSE_REF, SAFE, DEFAULT_KEYS, DEFAULT_GESTURES, CART } from '../web/js/config.js';
import { readGlb, nodesByName } from './glb.js';

const arm = nodesByName(readGlb('web/models/braco_robotico.glb'));
// A garra é uma junta só no simulador, mas no modelo são dois dedos; o direito dá os limites.
const nodeOf = (j) => (j.node === 'Garra' ? 'J6_Dedo_D' : j.node);

test('cada junta tem mínimo menor que o máximo', () => {
  for (const j of JOINTS) assert.ok(j.min < j.max, `${j.label}: ${j.min} ≥ ${j.max}`);
});

test('cada junta existe no modelo do braço', () => {
  for (const j of JOINTS) assert.ok(arm.has(nodeOf(j)), `nó ${nodeOf(j)} não está no GLB`);
  assert.ok(arm.has('J6_Dedo_E'), 'falta o dedo esquerdo');
});

test('os limites do simulador são os mesmos gravados pelo Blender', () => {
  for (const j of JOINTS) {
    const { min_deg, max_deg } = arm.get(nodeOf(j)).extras;
    assert.deepEqual([j.min, j.max], [min_deg, max_deg], `${j.label} diverge do gerar_braco.py`);
  }
});

test('as poses prontas ficam dentro dos limites', () => {
  assert.equal(POSE_REF.length, JOINTS.length);
  POSE_REF.forEach((v, i) => assert.ok(v >= JOINTS[i].min && v <= JOINTS[i].max, `POSE_REF[${i}] = ${v}`));
  SAFE.forEach((v, i) => {
    const j = JOINTS[i + 1];  // SAFE é ombro, cotovelo e punho
    assert.ok(v >= j.min && v <= j.max, `SAFE[${i}] = ${v} fora de ${j.label}`);
  });
});

test('teclado: um par de teclas por junta, sem tecla repetida', () => {
  assert.equal(DEFAULT_KEYS.length, JOINTS.length);
  const teclas = DEFAULT_KEYS.flatMap((k) => [k.dec, k.inc]);
  const repetidas = teclas.filter((t, i) => teclas.indexOf(t) !== i);
  assert.deepEqual(repetidas, [], `teclas usadas duas vezes: ${repetidas}`);
  for (const k of DEFAULT_KEYS) assert.ok(k.step > 0);
});

test('gestos: toda ação padrão existe', () => {
  const validas = new Set(['', ...JOINTS.flatMap((_, i) => [`j${i}-`, `j${i}+`]), ...Object.keys(CART)]);
  for (const [gesto, acao] of Object.entries(DEFAULT_GESTURES)) {
    assert.ok(validas.has(acao), `gesto ${gesto} aponta para a ação inexistente "${acao}"`);
  }
});
