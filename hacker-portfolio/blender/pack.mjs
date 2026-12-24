// Compresses the models in public/world: node blender/pack.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const name of process.argv.slice(2)) {
  const file = new URL(`../public/world/${name}.glb`, import.meta.url).pathname;
  const before = statSync(file).size;
  const doc = await io.read(file);
  // Compression moves a node to the middle of its mesh. A mascot turns its limbs about their joints, so the mesh goes on a node below.
  if (doc.getRoot().listNodes().some((n) => n.getName() === 'Mascot')) {
    for (const n of doc.getRoot().listNodes()) {
      const mesh = n.getMesh();
      if (mesh) n.setMesh(null).addChild(doc.createNode().setMesh(mesh));
    }
  }
  await doc.transform(weld(), dedup(), quantize({ quantizePosition: 14, quantizeTexcoord: 14, quantizeColor: 8 }), reorder({ encoder: MeshoptEncoder }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(file, doc);
  console.log(name, before, '->', statSync(file).size);
}
