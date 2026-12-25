// Seats and stances for the player's figure: the same skeleton as the walking body, set directly.
import * as THREE from 'three';
import { V } from '../geo.js';
import { Buzz, SK } from '../buzz.js';
const { PEL, CH, HP, SH, AN, PIV, bone } = SK, Q = () => new THREE.Quaternion(), HDY = PIV[2][1];
const T = { d: V(), n: V(), x: V(), y: V(), v2: V(), m: new THREE.Matrix4() }, chain = (...a) => Buzz.prototype._chain.call({ t: T }, ...a), h = V(), pC = V(), J = V(), t = V(), pole = V(), qP = Q(), qC = Q(), q1 = Q(), q2 = Q(), q3 = Q(), e = new THREE.Euler();
// s: { pel:[x,y,z], lean, twist, feet:[[x,y,z,yaw],…], hands:[[x,y,z],…], elbow, sink, head, headYaw, arms }
export function figure(B, own, s) {
  const set = (i, p, q) => { B[i].position.copy(p); B[i].quaternion.copy(q); B[i].scale.setScalar(1); }, pP = V(...s.pel); qP.setFromEuler(e.set(-s.lean * .35, s.twist ? s.twist * .4 : 0, 0, 'YXZ')); qC.setFromEuler(e.set(-s.lean, s.twist || 0, 0, 'YXZ')); pC.set(0, CH[1] - PEL[1] - (s.sink || 0), 0).applyQuaternion(qP).add(pP); set(0, pP, qP); set(1, pC, qC);
  t.set(0, HDY - CH[1], 0).applyQuaternion(qC).add(pC); set(2, t, q3.setFromEuler(e.set(s.head || 0, s.headYaw || 0, 0, 'YXZ')));
  for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, L = i === 1, f = s.feet[i];
    h.set(HP[0] * k, HP[1] - PEL[1], 0).applyQuaternion(qP).add(pP); t.set(f[0], f[1] + AN[1], f[2]); pole.set(k * (s.knee || .1), .35, -1); let E = chain(own.kLeg[i], h, t, pole, q1, q2, J); set(bone('th', L), h, q1); set(bone('hipH', L), h, q3.slerpQuaternions(qP, q1, .5)); set(bone('sk', L), J, q2); set(bone('knH', L), J, q3.slerpQuaternions(q1, q2, .5)); set(bone('foot', L), E, q3.setFromEuler(e.set(f[4] || 0, f[3] || 0, 0, 'YXZ')));
    const a = s.hands[i]; h.set(SH[0] * k, SH[1] - CH[1], SH[2]).applyQuaternion(qC).add(pC); t.set(a[0], a[1], a[2]); pole.set(k * .7, -.8, .4); E = chain(own.kArm[i], h, t, pole, q1, q2, J); set(bone('ua', L), h, q1); set(bone('shH', L), h, q3.slerpQuaternions(qC, q1, .5)); set(bone('fa', L), J, q2); set(bone('elH', L), J, q3.slerpQuaternions(q1, q2, .5)); set(bone('hand', L), E, q3.setFromEuler(e.set(.1, k * .5, 0, 'YXZ')).premultiply(q2)); }
}
