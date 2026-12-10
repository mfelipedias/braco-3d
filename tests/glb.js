// Lê a parte JSON de um .glb (glTF binário) sem biblioteca nenhuma: nomes dos nós, posições e os
// "extras" que os scripts do Blender gravam (limites das juntas, altura da pega etc.).
//
// Formato: cabeçalho de 12 bytes ("glTF", versão, tamanho total) e depois blocos. O primeiro bloco
// é o JSON: 4 bytes com o tamanho, 4 bytes com o tipo ("JSON") e o texto.
import { readFileSync } from 'node:fs';

export function readGlb(path) {
  const buf = readFileSync(path);
  if (buf.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${path} não é um arquivo GLB`);
  if (buf.readUInt32LE(8) !== buf.length) throw new Error(`${path} está truncado`);
  const jsonLength = buf.readUInt32LE(12);
  if (buf.toString('ascii', 16, 20) !== 'JSON') throw new Error(`${path}: primeiro bloco não é JSON`);
  return JSON.parse(buf.toString('utf8', 20, 20 + jsonLength));
}

// Map nome → { position: {x, y, z}, extras, children }, no mesmo formato que o three.js expõe
export function nodesByName(gltf) {
  const map = new Map();
  for (const n of gltf.nodes) {
    const [x, y, z] = n.translation ?? [0, 0, 0];
    map.set(n.name, { position: { x, y, z }, extras: n.extras ?? {}, children: n.children ?? [] });
  }
  return map;
}
