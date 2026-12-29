// A short, visual-only reward pose. The street player still owns her position.
export function createVenusPickupCelebration(THREE, root, visual) {
  const bones = new Map();
  visual.traverse(node => {
    if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(mixamorig\d*|def|bip01)/, ''), node);
  });
  const find = (...names) => names.map(name => bones.get(name)).find(Boolean);
  const upper = find('armstretchr', 'rightarmstretch', 'upperarmr', 'armr');
  const lower = find('forearmstretchr', 'rightforearmstretch', 'forearmr');
  const hand = find('handr', 'righthand');
  const head = find('headx', 'head');
  if (!upper || !lower || !hand || !head) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dfd4ae'; ctx.fillRect(0, 0, 384, 192);
  ctx.strokeStyle = '#856c58'; ctx.lineWidth = 8; ctx.strokeRect(9, 9, 366, 174);
  ctx.strokeStyle = '#ac9776'; ctx.lineWidth = 2; ctx.strokeRect(21, 21, 342, 150);
  ctx.fillStyle = '#776347'; ctx.font = 'bold 80px serif'; ctx.fillText('₦500', 82, 122);
  ctx.font = '22px serif'; ctx.fillText('VENUS', 27, 52);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(1, .5);
  const material = new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: .85, metalness: .04 });
  const note = new THREE.Mesh(geometry, material);
  note.frustumCulled = false;
  note.visible = false;
  root.add(note);

  const saved = new Map();
  const point = () => new THREE.Vector3();
  const quat = () => new THREE.Quaternion();
  const face = point();
  const target = point();
  // Use world-space rotations, then convert the turn back into each bone's parent frame.
  function reach(bone, child, destination, weight) {
    root.updateMatrixWorld(true);
    const origin = bone.getWorldPosition(point());
    const current = child.getWorldPosition(point()).sub(origin).normalize();
    const desired = destination.clone().sub(origin).normalize();
    if (!current.lengthSq() || !desired.lengthSq()) return;
    const turn = quat().setFromUnitVectors(current, desired);
    const parent = bone.parent.getWorldQuaternion(quat());
    const localTurn = parent.clone().invert().multiply(turn).multiply(parent);
    bone.quaternion.slerp(localTurn.multiply(bone.quaternion), weight);
  }
  return {
    apply(time, weight) {
      this.restore();
      if (weight <= 0) return;
      for (const bone of [upper, lower, hand]) saved.set(bone, bone.quaternion.clone());
      root.updateMatrixWorld(true);
      head.getWorldPosition(face);
      const scale = Math.max(.1, upper.getWorldPosition(point()).distanceTo(lower.getWorldPosition(point())));
      const sway = Math.sin(time * 2.5) * scale * .18;
      const frame = root.getWorldQuaternion(quat());
      target.copy(face).add(point().set(scale * .35 + sway, scale * .04, scale * .58).applyQuaternion(frame));
      const elbow = face.clone().add(point().set(scale * 1.2, -scale * 1.15, scale * .35).applyQuaternion(frame));
      reach(upper, lower, elbow, weight);
      reach(lower, hand, target, weight);
      note.visible = true;
      note.position.copy(root.worldToLocal(target.clone()));
      note.position.add(point().set(-scale * .25, scale * .05, scale * .06));
      note.scale.setScalar(scale * .68);
      note.rotation.set(0, Math.sin(time * 2.5) * .13, -.08);
    },
    restore() {
      for (const [bone, rotation] of saved) bone.quaternion.copy(rotation);
      saved.clear();
      note.visible = false;
    },
    dispose() { this.restore(); note.removeFromParent(); geometry.dispose(); material.dispose(); texture.dispose(); },
  };
}
