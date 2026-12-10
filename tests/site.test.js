// Testes do site publicado (pasta web/): nada referenciado pode faltar, senão o deploy sobe quebrado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MODELS } from '../web/js/config.js';
import { readGlb } from './glb.js';

const WEB = 'web';
const html = readFileSync(join(WEB, 'index.html'), 'utf8');
const local = (url) => !/^(https?:|data:|#|\/\/)/.test(url);

test('todo arquivo citado no index.html existe', () => {
  const urls = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter(local);
  assert.ok(urls.length > 0);
  for (const u of urls) assert.ok(existsSync(join(WEB, u.split(/[?#]/)[0])), `${u} não existe em web/`);
});

test('todo caminho do importmap existe', () => {
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  for (const [nome, caminho] of Object.entries(map)) {
    assert.ok(existsSync(join(WEB, caminho)), `importmap "${nome}" → ${caminho} não existe`);
  }
});

test('todo import relativo dos módulos do site existe', () => {
  for (const f of readdirSync(join(WEB, 'js'))) {
    const src = readFileSync(join(WEB, 'js', f), 'utf8');
    for (const [, rel] of src.matchAll(/from\s+'(\.[^']+)'/g)) {
      assert.ok(existsSync(join(WEB, 'js', rel)), `${f} importa ${rel}, que não existe`);
    }
  }
});

test('os modelos 3D carregados pelo app existem e são GLB válidos', () => {
  for (const m of MODELS) {
    const gltf = readGlb(join(WEB, m));
    assert.ok(gltf.nodes.length > 0, `${m} sem nós`);
  }
});

test('o modelo de gestos do Teachable Machine está completo', () => {
  const dir = join(WEB, 'modelo-gestos');
  const model = JSON.parse(readFileSync(join(dir, 'model.json'), 'utf8'));
  const meta = JSON.parse(readFileSync(join(dir, 'metadata.json'), 'utf8'));
  for (const grupo of model.weightsManifest) {
    for (const p of grupo.paths) assert.ok(existsSync(join(dir, p)), `pesos ${p} faltando`);
  }
  assert.ok(meta.labels?.length > 0, 'metadata.json sem classes de gesto');
});
