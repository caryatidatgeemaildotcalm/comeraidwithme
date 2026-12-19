const CLIENT_FRAME_MS = 20;
const SINE = Int32Array.from({length: 256}, (_, i) => Math.trunc(65536 * Math.sin(i * Math.PI / 128)));
const COSINE = Int32Array.from({length: 256}, (_, i) => Math.trunc(65536 * Math.cos(i * Math.PI / 128)));

export function createMolePose(models, groups, preserveLabels=false) {
 const vertices = [], baseAlpha = [], vertexGroups = [], faceGroups = [];
 const merged = new Map();
 function addGroup(target, group, index) {
  if (group >= 0) (target[group] ??= []).push(index);
 }
 const parts = models.map(model => {
  const labels = groups[model.id];
  if (labels?.vertices.length !== model.vertices.length || labels?.faces.length !== model.faces.length) {
    throw new Error(`Animation groups do not match model ${model.id}`);
  }
  const indices = model.vertices.map((vertex, index) => {
   const key = preserveLabels?`${vertex.join(',')}/${labels.vertices[index]}`:vertex.join(',');
   if (!merged.has(key)) {
    merged.set(key, vertices.length / 3);
    addGroup(vertexGroups, labels.vertices[index], vertices.length / 3);
    vertices.push(...vertex);
   }
   return merged.get(key);
  });
  const faceOffset = baseAlpha.length;
  model.faces.forEach((face, index) => {
   addGroup(faceGroups, labels.faces[index], baseAlpha.length);
   baseAlpha.push(face[4]);
  });
  return {indices, faceOffset};
 });

 const positions = Int32Array.from(vertices);
 const alpha = Uint8Array.from(baseAlpha);
 function apply(transforms) {
  positions.set(vertices);
  alpha.set(baseAlpha);
  let px = 0, py = 0, pz = 0;
  for (const [type, labels, x, y, z] of transforms) {
   if (type === 5) {
    for (const label of labels) for (const face of faceGroups[label] ?? []) {
     alpha[face] = Math.max(0, Math.min(255, alpha[face] + x * 8));
    }
    continue;
   }
   let sumX = 0, sumY = 0, sumZ = 0, count = 0;
   for (const label of labels) for (const vertex of vertexGroups[label] ?? []) {
    const offset = vertex * 3;
    let a = positions[offset], b = positions[offset + 1], c = positions[offset + 2];
    if (type === 0) {
     sumX += a;
     sumY += b;
     sumZ += c;
     count++;
     continue;
    }
    if (type === 1) {
     a += x;
     b += y;
     c += z;
    } else if (type === 2) {
     a -= px;
     b -= py;
     c -= pz;
     if (z & 255) {
      const sin = SINE[z & 255], cos = COSINE[z & 255];
      [a, b] = [(sin * b + cos * a) >> 16, (cos * b - sin * a) >> 16];
     }
     if (x & 255) {
      const sin = SINE[x & 255], cos = COSINE[x & 255];
      [b, c] = [(cos * b - sin * c) >> 16, (sin * b + cos * c) >> 16];
     }
     if (y & 255) {
      const sin = SINE[y & 255], cos = COSINE[y & 255];
      [a, c] = [(sin * c + cos * a) >> 16, (cos * c - sin * a) >> 16];
     }
     a += px;
     b += py;
     c += pz;
    } else if (type === 3) {
     a = px + Math.trunc((a - px) * x / 128);
     b = py + Math.trunc((b - py) * y / 128);
     c = pz + Math.trunc((c - pz) * z / 128);
    } else {
     throw new Error(`Unsupported Mole transform ${type}`);
    }
    positions[offset] = a;
    positions[offset + 1] = b;
    positions[offset + 2] = c;
   }
   if (type === 0) {
    px = x + (count ? Math.trunc(sumX / count) : 0);
    py = y + (count ? Math.trunc(sumY / count) : 0);
    pz = z + (count ? Math.trunc(sumZ / count) : 0);
   }
  }
 }
 return {parts, positions, alpha, apply};
}

export function createMolePlayback(clips, trimDeathHold=false) {
 const timing = Object.fromEntries(Object.entries(clips).map(([name, clip]) => {
  let total = 0;
  const ends = clip.durations.map(delay => total += Math.max(1, delay) * CLIENT_FRAME_MS);
  // The final death frame is a cache hold for the despawn interval.
  if (name === 'death' && (clip.durations.at(-1) === 2000 || trimDeathHold && clip.durations.at(-1) >= 2000)) total = ends.at(-2);
  return [name, {ends, total}];
 }));
 let name,elapsed,departure,idle;
 function reset() {
  name=idle='idle';
  elapsed = 0;
  departure = null;
 }
 reset();
 function play(next, origin) {
  if (!timing[next]||name === 'death' || (departure && next !== 'death' && next !== 'burrow')) return;
  if (next === 'defend' && name === 'attack') return;
  name = next;
  elapsed = 0;
  departure = next === 'burrow' ? origin : null;
 }
 function setIdle(next){
  if(!timing[next]||next===idle)return;
  const wasIdle=name===idle;
  idle=next;
  if(wasIdle)play(idle);
 }
 function setWalking(walking) {
  if (walking && name === idle) play('walk');
  else if (!walking && name === 'walk') play(idle);
 }
 function advance(ms) {
  elapsed += ms;
  while (elapsed >= timing[name].total && name !== idle && name !== 'walk' && name !== 'death') {
   elapsed -= timing[name].total;
   name = name === 'burrow' ? 'emerge' : idle;
   if (name === idle) departure = null;
  }
  if (name === idle || name === 'walk') elapsed %= timing[name].total;
  const visible = name !== 'death' || elapsed < timing.death.total;
  const index = visible ? timing[name].ends.findIndex(end => elapsed < end) : clips[name].frames.length - 1;
  return {name, index, visible, skin:clips[name].skin, origin: name === 'burrow' ? departure : null,
          transforms: clips[name].frames[index]};
 }
 return {reset, play, setIdle, setWalking, advance};
}
