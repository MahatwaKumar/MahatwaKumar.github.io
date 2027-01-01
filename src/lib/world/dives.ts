// Where the camera goes inside each project's part when that project is opened.
// The home page ends its zoom at this view and the project page starts from it, so the two join up.
import * as THREE from 'three';

export interface Dive { fov: number; via: THREE.Vector3; at: THREE.Vector3; to: THREE.Vector3; place(o: THREE.Object3D, back: number, drift: number, pos: THREE.Vector3, turn: THREE.Quaternion): void }
type P = [number, number, number];
const spots: Record<string, { via: P; at: P; to: P; fov: number; share?: boolean; near?: [number, number] }> = {
  // Down one channel between two copper fins
  lid: { via: [-5.4, 3.6, 0], at: [-2.1, 1.84, 0], to: [4, 1.7, 0], fov: 58 },
  // Between two memory dies, among the vias of the hotter stack
  hbm: { via: [5.2, 1.9, 1.6], at: [2.78, 0.8425, 0.6], to: [-1, 0.84, 0.58], fov: 56 },
  // Low over the pins, with the coolant underneath
  battery: { via: [-6.5, 2.2, 1.6], at: [-3.0, 0.4, 0.06], to: [2, 0.02, 0], fov: 56 },
  // Real CAD: fractions of its size
  // Arm: into the claw, measured from the middle of the slice at that height, in arm heights
  arm: { via: [0.34, 0.16, 0.5], at: [0.035, 0.085, 0.135], to: [0, -0.02, 0], fov: 52, share: true, near: [0.86, 1] },
  exosuit: { via: [0.9, 0.5, 1.9], at: [0.62, 0.36, 1.02], to: [0.45, 0.3, 0.5], fov: 50, share: true },
};
export function aim(o: THREE.Object3D, kind: string): Dive | undefined {
  const s = spots[kind]; if (!s) return;
  const v = (p: P) => new THREE.Vector3(...p), via = v(s.via), at = v(s.at), to = v(s.to);
  if (s.share) {
    o.updateWorldMatrix(true, true);
    const inv = o.matrixWorld.clone().invert(), b = new THREE.Box3(), q = new THREE.Vector3(), m4 = new THREE.Matrix4();
    o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; m4.multiplyMatrices(inv, m.matrixWorld); const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k += 3) b.expandByPoint(q.fromBufferAttribute(p, k).applyMatrix4(m4)); });
    const size = b.getSize(new THREE.Vector3());
    if (s.near) {
      const mid = new THREE.Vector3(); let n = 0; const [lo, hi] = s.near.map((k) => b.min.y + k * size.y);
      o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; m4.multiplyMatrices(inv, m.matrixWorld); const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k += 3) { q.fromBufferAttribute(p, k).applyMatrix4(m4); if (q.y >= lo && q.y <= hi) { mid.add(q); n++; } } });
      mid.divideScalar(Math.max(1, n)); for (const p of [via, at, to]) p.multiplyScalar(size.y).add(mid);
    } else for (const p of [via, at, to]) p.multiply(size).add(b.min);
  }
  const up = new THREE.Vector3(), a = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = to.clone().sub(at);
  return {
    fov: s.fov, via, at, to,
    // back: 0 = at the end of the zoom, 1 = back at the approach point. drift: slow creep forwards while waiting
    place(obj, back, drift, pos, turn) {
      const k = 1 - back; a.copy(at).addScaledVector(dir, drift * 0.16);
      pos.lerpVectors(via, a, k);
      m.lookAt(pos, to, up.set(0, 1, 0)); turn.setFromRotationMatrix(m); obj.getWorldQuaternion(q); turn.premultiply(q); obj.localToWorld(pos);
    },
  };
}
