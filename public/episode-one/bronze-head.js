export const BRONZE_HEAD_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/bronzehead_game.glb';
export const BRONZE_HEAD_HEIGHT = 3.8;

// The source is one untextured mesh. Share its geometry and bronze finish among
// the street instances and the opening cinematic instead of loading it per lot.
export async function loadBronzeHead(THREE, loader, height = BRONZE_HEAD_HEIGHT) {
  const gltf = await loader.loadAsync(BRONZE_HEAD_URL);
  const source = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(source);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Bronze head model has no usable height');

  const finish = new THREE.MeshStandardMaterial({
    color: 0x9b714b,
    metalness: 0.65,
    roughness: 0.38,
  });
  source.traverse(node => {
    if (!node.isMesh) return;
    node.material = finish;
    node.castShadow = true;
    node.receiveShadow = true;
  });

  const center = bounds.getCenter(new THREE.Vector3());
  const scale = height / size.y;
  const template = new THREE.Group();
  source.scale.setScalar(scale);
  source.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  template.add(source);

  return {
    height,
    width: Math.max(size.x, size.z) * scale,
    sizeX: size.x * scale,
    sizeY: height,
    sizeZ: size.z * scale,
    clone() { return template.clone(true); },
    dispose() {
      const geometries = new Set();
      source.traverse(node => { if (node.isMesh && node.geometry) geometries.add(node.geometry); });
      for (const geometry of geometries) geometry.dispose();
      finish.dispose();
    },
  };
}
