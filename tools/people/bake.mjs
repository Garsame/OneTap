// Turns the CC0 MakeHuman/MPFB data in a HumanForge checkout into ready-made people (GLB).
// Only data files are read; no code from that repository is run.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, dedup, prune, sparse } from '@gltf-transform/functions';
import sharp from 'sharp';
const ROOT = process.env.HUMANFORGE ?? '/home/user/abdulrehman043/humanforge/assets/human/';
const man = JSON.parse(readFileSync(ROOT + 'manifest.json'));
const io = new NodeIO().registerExtensions([KHRMeshQuantization, EXTTextureWebP]);
const bin = gunzipSync(readFileSync(ROOT + man.shapes.file));
const N = man.vertexCount, sh = man.shapes;
const planes = (at, n, bytes, signed) => { const out = new Float64Array(n); let acc = 0; const M = bytes === 2 ? 0xffff : 0xff, H = bytes === 2 ? 0x8000 : 0x80;
  for (let i = 0; i < n; i++) { acc = (acc + (bytes === 2 ? bin[at + i] | (bin[at + n + i] << 8) : bin[at + i])) & M; out[i] = signed && acc >= H ? acc - M - 1 : acc; } return out; };
const base = new Float64Array(N * 3);
for (let k = 0; k < 3; k++) planes(sh.baseOffset + k * N * 2, N, 2, false).forEach((v, i) => { base[i * 3 + k] = sh.baseMin[k] + v * sh.baseScale[k]; });
const morphInfo = new Map(sh.morphs.map((m) => [m.name, m]));
const addMorph = (out, name, w) => { const m = morphInfo.get(name); if (!m) throw new Error('no morph ' + name); if (Math.abs(w) < 1e-4) return;
  const idx = planes(m.offset, m.count, 2, false), b = m.bits / 8;
  for (let k = 0; k < 3; k++) { const d = planes(m.offset + m.count * 2 + k * m.count * b, m.count, b, true); for (let i = 0; i < m.count; i++) out[idx[i] * 3 + k] += d[i] * m.scale * w; } };
const readPrim = async (file) => (await io.readBinary(new Uint8Array(gunzipSync(readFileSync(ROOT + file))))).getRoot().listMeshes()[0].listPrimitives()[0];
const arr = (p, sem) => { const a = p.getAttribute(sem); if (!a) return null; const n = a.getElementSize(), out = new Float32Array(a.getCount() * n), e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let k = 0; k < n; k++) out[i * n + k] = e[k]; } out.size = n; return out; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SHAPES = { blink: ['eye-left-closure', 'eye-right-closure'], smile: ['mouth-corner-puller'], browUp: ['eyebrows-left-up', 'eyebrows-right-up'], jawOpen: ['mouth-open'], round: ['mouth-pursing'] };

export async function person(cfg, out) {
  const P = base.slice(); for (const [k, w] of Object.entries(cfg.shape)) addMorph(P, k, w);
  let gy = 0; for (const i of man.groundVerts) gy += P[i * 3 + 1]; gy /= man.groundVerts.length; for (let i = 1; i < P.length; i += 3) P[i] -= gy;
  const v = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const deltas = Object.values(SHAPES).map((us) => { const d = new Float64Array(N * 3); us.forEach((u) => addMorph(d, 'expr/' + u, 1)); return d; });
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(cfg.name); doc.createExtension(EXTTextureWebP);
  const acc = (a, type) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
  // skeleton
  const mean = (ix) => { const s = [0, 0, 0]; ix.forEach((i) => v(i).forEach((x, k) => { s[k] += x / ix.length; })); return s; };
  const W = man.bones.map((b) => { const h = mean(b.head), d = norm(sub(mean(b.tail), h)); // rotation taking +Y to d
    let q = [d[2], 0, -d[0], 1 + d[1]]; const l = Math.hypot(...q); q = l < 1e-6 ? [1, 0, 0, 0] : q.map((x) => x / l); return { h, q }; });
  const qi = (q) => [-q[0], -q[1], -q[2], q[3]], qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qr = (q, p) => { const t = cross(q.slice(0, 3), p).map((x) => 2 * x), c = cross(q.slice(0, 3), t); return p.map((x, k) => x + q[3] * t[k] + c[k]); };
  const joints = man.bones.map((b) => doc.createNode(b.name.replace('mixamorig:', '')));
  const root = doc.createNode(cfg.name); scene.addChild(root);
  man.bones.forEach((b, i) => { if (b.parent < 0) { root.addChild(joints[i]); joints[i].setTranslation(W[i].h).setRotation(W[i].q); } else { const p = W[b.parent]; joints[b.parent].addChild(joints[i]); joints[i].setTranslation(qr(qi(p.q), sub(W[i].h, p.h))).setRotation(qm(qi(p.q), W[i].q)); } });
  const ibm = new Float32Array(joints.length * 16);
  W.forEach(({ h, q }, i) => { const r = qi(q), t = qr(r, h.map((x) => -x)), c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => qr(r, e)); ibm.set([...c[0], 0, ...c[1], 0, ...c[2], 0, ...t, 1], i * 16); });
  const skin = doc.createSkin(cfg.name).setInverseBindMatrices(acc(ibm, 'MAT4')).setSkeleton(joints[0]); joints.forEach((j) => skin.addJoint(j));
  const tex = async (file, size, opt = {}) => { let im = sharp(file.startsWith('/') ? file : ROOT + file).resize(size, size, { fit: 'inside', withoutEnlargement: true }); return doc.createTexture(file).setImage(new Uint8Array(await im.webp({ quality: opt.q ?? 82, alphaQuality: 90 }).toBuffer())).setMimeType('image/webp'); };
  const emit = (name, data, index, mat, faceMorph) => { // drop unused vertices
    const map = new Map(), order = []; const ix = index.map((i) => { let j = map.get(i); if (j === undefined) { j = order.length; map.set(i, j); order.push(i); } return j; });
    const pick = (a, n, T = Float32Array) => { const o = new T(order.length * n); order.forEach((s, d) => { for (let k = 0; k < n; k++) o[d * n + k] = a[s * n + k]; }); return o; };
    const p = doc.createPrimitive().setMaterial(mat).setIndices(acc(order.length > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 'SCALAR')).setAttribute('POSITION', acc(pick(data.pos, 3), 'VEC3')).setAttribute('NORMAL', acc(pick(data.nor, 3), 'VEC3')).setAttribute('TEXCOORD_0', acc(pick(data.uv, 2), 'VEC2')).setAttribute('JOINTS_0', acc(pick(data.j, 4, Uint16Array), 'VEC4'));
    const wts = pick(data.w, 4); for (let i = 0; i < wts.length; i += 4) { const s = wts[i] + wts[i + 1] + wts[i + 2] + wts[i + 3] || 1; for (let k = 0; k < 4; k++) wts[i + k] /= s; } p.setAttribute('WEIGHTS_0', acc(wts, 'VEC4'));
    if (data.col && cfg.vertexColour !== false) p.setAttribute('COLOR_0', acc(pick(data.col, data.col.size), data.col.size === 4 ? 'VEC4' : 'VEC3'));
    const mesh = doc.createMesh(name).addPrimitive(p);
    if (faceMorph) { data.morphs.forEach((m) => p.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', acc(pick(m, 3), 'VEC3')))); mesh.setWeights(data.morphs.map(() => 0)); }
    root.addChild(doc.createNode(name).setMesh(mesh).setSkin(skin)); return ix.length / 3; };
  const smooth = (pos, index, key) => { const acc = new Map(), nor = new Float32Array(pos.length); const K = key ?? ((i) => i);
    for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t], index[t + 1], index[t + 2]], g = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; const n = cross(sub(g(b), g(a)), sub(g(c), g(a))); for (const i of [a, b, c]) { const s = acc.get(K(i)) ?? [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; acc.set(K(i), s); } }
    for (let i = 0; i < pos.length / 3; i++) nor.set(norm(acc.get(K(i)) ?? [0, 1, 0]), i * 3); return nor; };
  // The eyes turn as two shapes: 0.3 radians to the side and 0.2 radians down. Other angles are in between, or the opposite way.
  const gaze = (pos) => {
    const n = pos.length / 3, side = [0, 1].map((s) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n; i++) if ((pos[i * 3] > 0) === !!s) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]); } const r = (hi[1] - lo[1]) / 2; return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + r]; });
    return [0, 1].map((down) => { const o = new Float32Array(n * 3), a = down ? 0.2 : 0.3, c = Math.cos(a), q = Math.sin(a);
      for (let i = 0; i < n; i++) { const e = side[pos[i * 3] > 0 ? 1 : 0], x = pos[i * 3] - e[0], y = pos[i * 3 + 1] - e[1], z = pos[i * 3 + 2] - e[2]; if (down) { o[i * 3 + 1] = y * c - z * q - y; o[i * 3 + 2] = y * q + z * c - z; } else { o[i * 3] = x * c + z * q - x; o[i * 3 + 2] = -x * q + z * c - z; } }
      return o; }); };
  let tris = 0;
  // body
  const metas = cfg.items.map((id) => { const m = man.proxies.find((p) => `${p.kind}-${p.id}` === id); if (!m) throw new Error(id); return m; });
  const hidden = new Uint8Array(N); metas.forEach((m) => m.deleteVerts?.forEach(([a, b]) => hidden.fill(1, a, b + 1)));
  { const pr = await readPrim(man.body.file), mh = arr(pr, '_MH'), full = [...pr.getIndices().getArray()], pos = new Float32Array(mh.length * 3); mh.forEach((m, i) => pos.set(v(m), i * 3));
    const nor = smooth(pos, full, (i) => mh[i]); const ix = []; for (let t = 0; t < full.length; t += 3) if (![0, 1, 2].some((k) => hidden[mh[full[t + k]]])) ix.push(full[t], full[t + 1], full[t + 2]);
    const mat = doc.createMaterial('skin').setBaseColorTexture(await tex(`skins/${cfg.skin}_2k.webp`, cfg.skinSize ?? 2048)).setBaseColorFactor([...linear(cfg.skinTint ?? '#ffffff'), 1]).setRoughnessFactor(0.58).setMetallicFactor(0);
    tris += emit('body', { pos, nor, uv: arr(pr, 'TEXCOORD_0'), j: arr(pr, 'JOINTS_0'), w: arr(pr, 'WEIGHTS_0'), morphs: deltas.map((d) => { const o = new Float32Array(mh.length * 3); mh.forEach((m, i) => { for (let k = 0; k < 3; k++) o[i * 3 + k] = d[m * 3 + k]; }); return o; }) }, ix, mat, true); }
  for (const m of metas) {
    const pr = await readPrim(m.file), R = arr(pr, '_REFS'), Wt = arr(pr, '_REFW'), O = arr(pr, '_OFFS'), n = R.length / 3, pos = new Float32Array(n * 3);
    const s = m.scale.map(([a, b, d], k) => Math.abs(P[a * 3 + k] - P[b * 3 + k]) / d);
    const mix = (src, i, k) => Wt[i * 3] * src[R[i * 3] * 3 + k] + Wt[i * 3 + 1] * src[R[i * 3 + 1] * 3 + k] + Wt[i * 3 + 2] * src[R[i * 3 + 2] * 3 + k];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = mix(P, i, k) + O[i * 3 + k] * s[k];
    let index = [...pr.getIndices().getArray()];
    const J = arr(pr, '_JOINTS'), Wg = arr(pr, '_WEIGHTS');
    if (/^shoes/.test(m.id)) index = index.filter((_, i, a) => { const t = i - (i % 3); return Math.max(...[0, 1, 2].map((k) => pos[a[t + k] * 3 + 1])) < 0.135; }); // no boot shafts inside trousers
    if (/^(hijab|amira)/.test(m.id)) { // the scarf hangs from the head and chest: it must not follow the arms
      const id = (n) => man.bones.findIndex((b) => b.name === 'mixamorig:' + n), chest = id('Spine2'), arms = man.bones.map((b, i) => (/(Arm|Hand|Shoulder)/.test(b.name) ? i : -1));
      for (let i = 0; i < J.length; i++) if (arms.includes(J[i])) J[i] = chest;
      const neck = W[id('Neck')].h[1], head = W[id('Head')].h[1], ss = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
      for (let i = 0; i < n; i++) {
        const y = pos[i * 3 + 1], onChest = ss((head - 0.035 - y) / (head - neck + 0.01)), k = ss((neck + 0.05 - y) / 0.13);
        let least = 0; for (let c = 0; c < 4; c++) { Wg[i * 4 + c] *= 1 - onChest; if (Wg[i * 4 + c] < Wg[i * 4 + least]) least = c; }
        J[i * 4 + least] = chest; Wg[i * 4 + least] += onChest;
const rx = pos[i * 3], rz = pos[i * 3 + 2] - W[id('Neck')].h[2], rl = Math.hypot(rx, rz) || 1; pos[i * 3] += (rx / rl) * 0.03 * k; pos[i * 3 + 2] += (rz / rl) * 0.03 * k;
      }
    }
    const nor = smooth(pos, index, (i) => `${pos[i * 3].toFixed(5)},${pos[i * 3 + 1].toFixed(5)},${pos[i * 3 + 2].toFixed(5)}`);
    const face = ['eyebrows', 'eyelashes', 'teeth', 'tongue'].includes(m.kind), tint = cfg.tint?.[m.id] ?? (m.kind === 'hair' || m.kind === 'eyebrows' ? '#17120f' : m.tintable && m.color ? m.color : '#ffffff');
    const mat = doc.createMaterial(`${m.kind}-${m.id}`).setBaseColorFactor([...linear(tint), 1]).setRoughnessFactor(m.kind === 'eyes' ? 0.12 : m.roughness ?? (m.kind === 'hair' ? 0.6 : 0.85)).setMetallicFactor(0).setDoubleSided(!!m.doubleSided || m.kind === 'hair');
    const file = m.kind === 'eyes' ? new URL('./eyes-dark-brown.webp', import.meta.url).pathname : m.texture; if (file) mat.setBaseColorTexture(await tex(file, m.kind === 'clothes' ? 1024 : 512)); if (m.normalTexture) mat.setNormalTexture(await tex(m.normalTexture, 1024, { q: 85 }));
    if (m.kind === 'hair') mat.setAlphaMode('MASK').setAlphaCutoff(0.4); else if (m.transparent) mat.setAlphaMode('BLEND');
    tris += emit(`${m.kind}-${m.id}`, { pos, nor, uv: arr(pr, 'TEXCOORD_0'), j: J, w: Wg, col: arr(pr, 'COLOR_0'), morphs: face ? deltas.map((d) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = mix(d, i, k); return o; }) : m.kind === 'eyes' ? gaze(pos) : [] }, index, mat, face || m.kind === 'eyes');
  }
  await doc.transform(dedup(), prune({ keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }));
  const glb = await io.writeBinary(doc); mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(out, glb); console.log(cfg.name, Math.round(tris), 'triangles', (glb.length / 1e6).toFixed(2), 'MB');
}
