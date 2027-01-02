import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DEFAULT_SOCIETY_COLOR_PRESETS,
  SOCIETY_MEMBER_IDS,
  SOCIETY_NPC_MEMBER_IDS,
  SOCIETY_PERMANENT_MEMBERS,
  SOCIETY_PREVIEW_LINEUP_ORDER,
  SOCIETY_ACCESSORY_SLOTS,
  createSocietyColorPresetRegistry,
} from '../public/episode-one/society-presets.js';
import {
  SOCIETY_TWO_TONE_LEOPARD_GLSL,
  applyTwoToneLeopardShader,
  createSocietyLeopardMaterial,
  getSharedLeopardTexture,
} from '../public/episode-one/society-leopard-material.js';
import {
  createSharedCharacterAssetStore,
  createSocietyEnsemble,
  smoothLoopingWalkClip,
} from '../public/episode-one/society-characters.js';
import {
  summarizeBenchmarkSamples,
  buildBenchmarkComparison,
} from '../public/episode-one/society-dev-preview.js';
import { options as venusStyleOptions } from '../public/episode-one/style-options.js';

const ROOT = process.cwd();

function createMockTHREE() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = this.y = this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  }

  class Box3 {
    constructor() {
      this.min = new Vector3(Infinity, Infinity, Infinity);
      this.max = new Vector3(-Infinity, -Infinity, -Infinity);
    }
    makeEmpty() {
      this.min.set(Infinity, Infinity, Infinity);
      this.max.set(-Infinity, -Infinity, -Infinity);
      return this;
    }
    isEmpty() { return this.max.x < this.min.x; }
    setFromObject() {
      this.min.set(-0.5, 0, -0.5);
      this.max.set(0.5, 2.0, 0.5);
      return this;
    }
    expandByObject() {
      this.min.set(-0.4, 0.02, -0.4);
      this.max.set(0.4, 0.3, 0.4);
      return this;
    }
    getCenter(target) {
      return target.set(
        (this.min.x + this.max.x) * 0.5,
        (this.min.y + this.max.y) * 0.5,
        (this.min.z + this.max.z) * 0.5,
      );
    }
  }

  class Vector4 {}
  class Quaternion {}

  class Color {
    constructor(val = 0xffffff) {
      this.hex = 0xffffff;
      this.set(val);
    }
    set(val) {
      if (typeof val === 'string') {
        this.hex = Number.parseInt(val.replace('#', ''), 16) || 0;
      } else if (typeof val === 'number') {
        this.hex = val;
      } else if (val && typeof val.hex === 'number') {
        this.hex = val.hex;
      }
      return this;
    }
    copy(c) { this.hex = c.hex; return this; }
    getHex() { return this.hex; }
    getHexString() { return this.hex.toString(16).padStart(6, '0'); }
  }

  class BufferAttribute {
    constructor(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
      this.count = array.length / itemSize;
    }
    getX(i) { return this.array[i * this.itemSize]; }
    getY(i) { return this.array[i * this.itemSize + 1] ?? 0; }
    getZ(i) { return this.array[i * this.itemSize + 2] ?? 0; }
    getW(i) { return this.array[i * this.itemSize + 3] ?? 0; }
  }

  class Object3D {
    constructor(name = '') {
      this.name = name;
      this.children = [];
      this.parent = null;
      this.visible = true;
      this.position = new Vector3();
      this.rotation = new Vector3();
      this.scale = new Vector3(1, 1, 1);
      this.userData = {};
    }
    add(child) {
      if (!child) return this;
      if (child.parent) child.removeFromParent();
      child.parent = this;
      this.children.push(child);
      return this;
    }
    removeFromParent() {
      if (!this.parent) return this;
      const i = this.parent.children.indexOf(this);
      if (i >= 0) this.parent.children.splice(i, 1);
      this.parent = null;
      return this;
    }
    traverse(fn) {
      fn(this);
      for (const child of [...this.children]) child.traverse(fn);
    }
    traverseVisible(fn) {
      if (!this.visible) return;
      fn(this);
      for (const child of [...this.children]) child.traverseVisible(fn);
    }
    updateMatrixWorld() {}
    getWorldPosition(target) {
      return target.copy(this.position);
    }
  }

  class Group extends Object3D {}
  class Bone extends Object3D {
    constructor(name = '') {
      super(name);
      this.isBone = true;
    }
  }

  class Texture {
    constructor(url) {
      this.url = url;
      this.repeat = { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } };
      this.needsUpdate = false;
    }
    clone() {
      const copy = new Texture(this.url);
      copy.source = this.source || this;
      copy.colorSpace = this.colorSpace;
      copy.flipY = this.flipY;
      copy.wrapS = this.wrapS;
      copy.wrapT = this.wrapT;
      copy.anisotropy = this.anisotropy;
      return copy;
    }
  }

  let textureLoads = 0;
  class TextureLoader {
    load(url) {
      textureLoads += 1;
      const tex = new Texture(url);
      tex.source = { url, loadIndex: textureLoads };
      return tex;
    }
  }

  class MeshStandardMaterial {
    constructor(opts = {}) {
      this.color = new Color(opts.color ?? 0xffffff);
      this.emissive = new Color(0x000000);
      this.map = opts.map ?? null;
      this.envMap = opts.envMap ?? null;
      this.roughness = opts.roughness ?? 0.5;
      this.metalness = opts.metalness ?? 0;
      this.fog = opts.fog ?? true;
      this.userData = {};
      this.needsUpdate = false;
      this.disposed = false;
    }
    customProgramCacheKey() { return 'std'; }
    onBeforeCompile() {}
    clone() {
      const copy = new MeshStandardMaterial({
        color: this.color.getHex(),
        map: this.map,
        envMap: this.envMap,
        roughness: this.roughness,
        metalness: this.metalness,
        fog: this.fog,
      });
      return copy;
    }
    dispose() { this.disposed = true; }
  }

  class AnimationAction {
    constructor(clip) {
      this._clip = clip;
      this.playing = false;
      this.time = 0;
      this.timeScale = 1;
    }
    getClip() { return this._clip; }
    setEffectiveTimeScale(s) { this.timeScale = s; return this; }
    play() { this.playing = true; return this; }
    stop() { this.playing = false; return this; }
    isRunning() { return this.playing; }
  }

  class AnimationMixer {
    constructor(root) {
      this.root = root;
      this.actions = [];
      this.updates = 0;
      this.elapsed = 0;
    }
    clipAction(clip) {
      const action = new AnimationAction(clip);
      this.actions.push(action);
      return action;
    }
    stopAllAction() {
      for (const a of this.actions) a.stop();
    }
    update(dt) {
      this.updates += 1;
      this.elapsed += dt;
      if (dt > 0) {
        for (const a of this.actions) {
          if (!a.playing) continue;
          const dur = a._clip?.duration || 0;
          if (dur > 0) {
            a.time = (((a.time + dt * a.timeScale) % dur) + dur) % dur;
          } else {
            a.time += dt * a.timeScale;
          }
        }
      }
    }
  }

  function makeMockRig(form) {
    const root = new Group(`rig-${form}`);
    const hips = new Bone('mixamorigHips');
    const spine = new Bone('mixamorigSpine2');
    const neck = new Bone('mixamorigNeck');
    const head = new Bone('head.x');
    const rightForearm = new Bone('mixamorigRightForeArm');
    const rightHand = new Bone('mixamorigRightHand');
    const leftFoot = new Bone('mixamorigLeftFoot');
    const rightFoot = new Bone('mixamorigRightFoot');

    hips.add(spine);
    spine.add(neck);
    neck.add(head);
    spine.add(rightForearm);
    rightForearm.add(rightHand);
    hips.add(leftFoot);
    hips.add(rightFoot);
    root.add(hips);

    const bones = [hips, spine, neck, head, rightForearm, rightHand, leftFoot, rightFoot];

    const makeGeo = (name, hasHeadWeights = false) => {
      const attrs = {
        position: new BufferAttribute(new Float32Array(9), 3),
        skinIndex: new BufferAttribute(new Float32Array([0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0]), 4),
        skinWeight: new BufferAttribute(
          new Float32Array(hasHeadWeights ? [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
          4,
        ),
      };
      return {
        name,
        attributes: attrs,
        index: { count: 3, getX: i => i },
        computeBoundingBox() {
          this.boundingBox = { getCenter: v => v, getSize: v => v };
        },
        getAttribute(k) { return attrs[k] || null; },
        setAttribute(k, v) { attrs[k] = v; },
      };
    };

    const makeSkinned = (name, geo) => {
      const mesh = new Object3D(name);
      mesh.isMesh = true;
      mesh.isSkinnedMesh = true;
      mesh.geometry = geo;
      mesh.skeleton = { bones };
      mesh.material = new MeshStandardMaterial();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    root.add(makeSkinned('museone', makeGeo(`body-${form}`, true)));
    root.add(makeSkinned('shoesone', makeGeo(`shoes-${form}`, false)));
    root.add(makeSkinned('earleft', makeGeo(`earrings-${form}`, false)));
    root.add(makeSkinned('neck', makeGeo(`necklace-${form}`, false)));
    root.add(makeSkinned('glasses', makeGeo(`glasses-${form}`, false)));
    root.add(makeSkinned('bangles', makeGeo(`bangles-${form}`, false)));
    if (form === 'B') {
      root.add(makeSkinned('Circle', makeGeo('Circle', false)));
    }

    const animations = form === 'Q'
      ? [{ name: 'Armature|Hopping', duration: 0.72 }, { name: 'Armature|Idle', duration: 2.0 }]
      : [{ name: 'Armature|Walk', duration: 0.84 }, { name: 'Armature|Idle Bubble', duration: 3.2 }];

    return { scene: root, animations };
  }

  function cloneRig(source) {
    const boneMap = new Map();
    function cloneNode(node) {
      let copy;
      if (node.isBone) {
        copy = new Bone(node.name);
        boneMap.set(node, copy);
      } else if (node.isMesh) {
        copy = new Object3D(node.name);
        copy.isMesh = true;
        copy.isSkinnedMesh = node.isSkinnedMesh;
        // SkeletonUtils.clone shares geometry references!
        copy.geometry = node.geometry;
        copy.material = node.material;
        copy.castShadow = node.castShadow;
        copy.receiveShadow = node.receiveShadow;
      } else {
        copy = new Group(node.name);
      }
      copy.position.copy(node.position);
      copy.rotation.copy(node.rotation);
      copy.scale.copy(node.scale);
      for (const child of node.children) {
        copy.add(cloneNode(child));
      }
      return copy;
    }
    const cloned = cloneNode(source);
    // Rebind cloned SkinnedMeshes to their own independent cloned skeleton bones.
    cloned.traverse(node => {
      if (!node.isSkinnedMesh) return;
      const origBones = [];
      source.traverse(orig => {
        if (orig.name === node.name && orig.skeleton) {
          for (const b of orig.skeleton.bones) origBones.push(b);
        }
      });
      node.skeleton = {
        bones: origBones.map(b => boneMap.get(b)).filter(Boolean),
      };
    });
    return cloned;
  }

  return {
    THREE: {
      Vector3,
      Vector4,
      Quaternion,
      Box3,
      Color,
      BufferAttribute,
      Group,
      Bone,
      Texture,
      TextureLoader,
      MeshStandardMaterial,
      AnimationMixer,
      SRGBColorSpace: 'srgb',
      RepeatWrapping: 1000,
    },
    SkeletonUtils: { clone: cloneRig },
    makeMockRig,
    getTextureLoadCount: () => textureLoads,
  };
}

test('Phase 4B.1 §1–2: Permanent Society roster, exact two-tone colorways, central preset updates, and Venus isolation', () => {
  assert.deepEqual(SOCIETY_MEMBER_IDS, ['society-venus', 'society-spenda', 'society-cash', 'society-xcessive', 'society-envy']);
  assert.deepEqual(SOCIETY_PERMANENT_MEMBERS.map(m => m.displayName), [
    'VENU$', '$PENDA', 'CA$H', 'XCE$$IVE', 'ENV££',
  ]);
  assert.deepEqual(SOCIETY_PREVIEW_LINEUP_ORDER, [
    'society-spenda', 'society-cash', 'society-venus', 'society-xcessive', 'society-envy',
  ]);
  assert.equal(SOCIETY_PREVIEW_LINEUP_ORDER[2], 'society-venus', 'VENUS sits centrally in the 5-member lineup');

  // Verify exact specification hex values for all six additional members.
  const expectedColors = {
    'society-spenda': ['#F65AB0', '#3154A5'], // Bubblegum pink / Cobalt blue
    'society-cash': ['#19D5E6', '#B45D23'], // Cyan / Copper orange
    'society-xcessive': ['#FFDF36', '#176A75'], // Canary yellow / Deep teal
    'society-bliss': ['#B6C75A', '#E85B9D'], // Chartreuse / Hot pink
    'society-envy': ['#EBA16E', '#244B83'], // Apricot / Royal blue
    'society-envy': ['#273B56', '#E7B953'], // Midnight blue / Marigold
  };
  for (const [id, [base, spot]] of Object.entries(expectedColors)) {
    assert.equal(DEFAULT_SOCIETY_COLOR_PRESETS[id].baseColor, base);
    assert.equal(DEFAULT_SOCIETY_COLOR_PRESETS[id].spotColor, spot);
  }

  // Verify Venus preserves all four existing customizable leopard-print colorways exclusively.
  assert.deepEqual(venusStyleOptions.print.map(p => p.id), ['classic', 'red', 'cream', 'green']);

  // Central preset registry supports independent base & spot adjustments + reset.
  const registry = createSocietyColorPresetRegistry();
  const events = [];
  const unsub = registry.subscribe(e => events.push(e));
  registry.set('society-spenda', { baseColor: '#ff00aa' });
  assert.equal(registry.get('society-spenda').baseColor, '#FF00AA');
  assert.equal(registry.get('society-spenda').spotColor, '#3154A5', 'spot color stays untouched when base changes');
  registry.set('society-spenda', { spotColor: '#112233' });
  assert.equal(registry.get('society-spenda').spotColor, '#112233');
  assert.equal(events.length, 2);

  registry.reset('society-spenda');
  assert.equal(registry.get('society-spenda').baseColor, '#F65AB0');
  assert.equal(registry.get('society-spenda').spotColor, '#3154A5');
  unsub();
});

test('Phase 4B.1 §2: Two-tone leopard shader shares /leopard-fur.png texture and shader program while recoloring base & spots independently', () => {
  const { THREE, getTextureLoadCount } = createMockTHREE();

  const matA = createSocietyLeopardMaterial(THREE, {
    variant: 'B',
    baseColor: '#F65AB0',
    spotColor: '#3154A5',
  });
  const matB = createSocietyLeopardMaterial(THREE, {
    variant: 'B',
    baseColor: '#273B56',
    spotColor: '#E7B953',
  });
  const matQ = createSocietyLeopardMaterial(THREE, {
    variant: 'Q',
    baseColor: '#19D5E6',
    spotColor: '#B45D23',
  });

  // /leopard-fur.png loaded only ONCE across Biped & Quadruped materials!
  assert.equal(getTextureLoadCount(), 1);
  assert.equal(matA.map, matB.map, 'Biped Society members share exact leopard texture instance');
  assert.equal(matQ.map.repeat.x, 3, 'Quadruped form preserves 3x repeat scale');
  assert.equal(matA.roughness, 0.85, 'Biped PBR roughness preserved');
  assert.equal(matQ.roughness, 0.4, 'Quadruped PBR roughness preserved');
  assert.equal(matA.customProgramCacheKey(), matB.customProgramCacheKey(), 'All Society members share one WebGL shader program');

  // Verify GLSL injection preserves map sampling, independent two-tone uniforms, and bronze head blend.
  const fakeMesh = {
    geometry: {
      attrs: {},
      getAttribute(k) { return this.attrs[k] || null; },
      setAttribute(k, v) { this.attrs[k] = v; },
    },
  };
  const headedMat = new THREE.MeshStandardMaterial({ map: getSharedLeopardTexture(THREE, 1) });
  applyTwoToneLeopardShader(THREE, headedMat, {
    baseColor: '#273B56',
    spotColor: '#E7B953',
    headMask: new Float32Array([0, 1, 0]),
    mesh: fakeMesh,
  });

  const shader = {
    uniforms: {},
    vertexShader: 'void main() { #include <begin_vertex> }',
    fragmentShader: 'void main() { #include <map_fragment> #include <roughnessmap_fragment> #include <metalnessmap_fragment> #include <emissivemap_fragment> }',
  };
  headedMat.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /uniform vec3 uSocietyBaseColor;/);
  assert.match(shader.fragmentShader, /uniform vec3 uSocietySpotColor;/);
  assert.match(shader.fragmentShader, /societySpotMask/);
  assert.match(shader.fragmentShader, /idiaHeadBronze/);
  assert.ok(SOCIETY_TWO_TONE_LEOPARD_GLSL.includes('mix(societyRecoloredBase, societyRecoloredSpot, societySpotMask)'));

  // Updating colors live updates uniforms without recompiling shaders.
  headedMat.userData.societyTwoTone.setColors({ baseColor: '#123456', spotColor: '#ABCDEF' });
  assert.deepEqual(headedMat.userData.societyTwoTone.getColors(), {
    baseColor: '#123456',
    spotColor: '#ABCDEF',
  });
});

test('Phase 4B.1 §1, §3, §4, §5: Shared GLB loading, skeleton-aware cloning, independent BBL & animations, accessory sockets, and inactive-by-default optimization', async () => {
  const { THREE, SkeletonUtils, makeMockRig } = createMockTHREE();
  const loadCalls = { B: 0, Q: 0 };
  const masterRigs = { B: makeMockRig('B'), Q: makeMockRig('Q') };

  const loader = {
    async loadAsync(url) {
      if (url.includes('quad')) {
        loadCalls.Q += 1;
        return masterRigs.Q;
      }
      loadCalls.B += 1;
      return masterRigs.B;
    },
  };

  const assetStore = createSharedCharacterAssetStore({
    loader,
    SkeletonUtils,
    modelUrls: { B: 'https://example.test/biped-optimized.glb', Q: 'https://example.test/quaddd.glb' },
  });

  // Simulate Venus acquiring Biped first, then the others cloning from the exact same store.
  const venusClone = await assetStore.acquireClone('B');
  assert.equal(loadCalls.B, 1);

  const world = new THREE.Group();
  const colorRegistry = createSocietyColorPresetRegistry();
  const venusPoses = [];
  const ensemble = createSocietyEnsemble({
    THREE,
    world,
    assetStore,
    silverEnvMap: { isEnvMap: true },
    colorRegistry,
    venusAdapter: {
      setPose(pose) { venusPoses.push(pose); },
    },
    groundAt: () => 0,
  });

  // During ordinary gameplay, ALL six NPC members start deactivated with zero clones loaded!
  assert.equal(ensemble.hasActiveMembers, false);
  assert.equal(ensemble.getActiveCount(), 0);
  ensemble.update(0.016); // No-op when inactive

  // Arrange all 7 members in the preview lineup with VENUS centrally positioned.
  const placements = await ensemble.arrangeLineup({
    center: { x: 0, y: 0, z: 0 },
    facingYaw: 0,
    spacing: 7.4,
    arcDepth: 2.6,
    animation: 'walk',
  });

  assert.equal(loadCalls.B, 1, 'Biped GLB loaded ONLY ONCE across all 5 characters');
  assert.equal(loadCalls.Q, 0, 'Quadruped GLB not loaded until a member transforms');
  assert.equal(placements.length, 5);
  assert.equal(placements[2].id, 'society-venus');
  assert.equal(placements[2].x, 0, 'VENUS is centrally positioned at x=0');
  assert.equal(venusPoses.length, 1);
  assert.equal(ensemble.getActiveCount(), 4);

  // Verify shared geometry and independent skeletons + materials across all 6 NPC clones.
  const m2 = ensemble.getMember('society-spenda');
  const m3 = ensemble.getMember('society-cash');
  const m2Body = m2._getFormsMap().get('B').model.children.find(c => c.name === 'museone');
  const m3Body = m3._getFormsMap().get('B').model.children.find(c => c.name === 'museone');
  const venusBody = venusClone.scene.children.find(c => c.name === 'museone');

  assert.equal(m2Body.geometry, venusBody.geometry, '$PENDA shares BufferGeometry with Venus');
  assert.equal(m3Body.geometry, venusBody.geometry, 'CA$H shares BufferGeometry with Venus');
  assert.notEqual(m2Body.skeleton.bones[0], m3Body.skeleton.bones[0], 'Independent cloned skeletons per member');
  assert.notEqual(m2Body.material, m3Body.material, 'Independent two-tone leopard materials per member');
  assert.equal(m2Body.castShadow, true, 'Members cast a shadow like Venus');
  const gumOf = member => member._getFormsMap().get('B').model.children.find(c => c.name === 'Circle').material;
  assert.notEqual(gumOf(m2), gumOf(m3), 'Each member blows her own bubble');
  assert.match(gumOf(m2).customProgramCacheKey(), /^bubble-gum/, 'with the same gum finish as Venus');
  assert.equal(m2.riding, false);
  assert.doesNotThrow(() => ensemble.settleBangles(0.016));

  // Verify simultaneous walking animation advances every active member's mixer independently.
  ensemble.update(0.05);
  for (const id of SOCIETY_NPC_MEMBER_IDS) {
    const formB = ensemble.getMember(id)._getFormsMap().get('B');
    assert.ok(formB.mixer.elapsed >= 0.05, `${id} mixer advanced during simultaneous walk`);
  }

  // Verify independent BBL transformation: transforming CA$H leaves all other members in Biped ('B')!
  await m3.setBblForm('Q');
  assert.equal(loadCalls.Q, 1, 'Quadruped GLB loaded once on first transformation');
  assert.equal(m3.bblForm, 'Q');
  assert.equal(m3.transformed, true);
  for (const id of SOCIETY_NPC_MEMBER_IDS.filter(x => x !== 'society-cash')) {
    assert.equal(ensemble.getMember(id).bblForm, 'B', `${id} remains pre-BBL when CA$H transforms`);
  }

  // Central preset update propagates live to BOTH Biped & Quadruped materials of CA$H only!
  colorRegistry.set('society-cash', { baseColor: '#11AAFF', spotColor: '#FF4400' });
  for (const mat of m3.printMaterials) {
    assert.deepEqual(mat.userData.societyTwoTone.getColors(), {
      baseColor: '#11AAFF',
      spotColor: '#FF4400',
    });
  }
  assert.deepEqual(m2.printMaterials[0].userData.societyTwoTone.getColors(), {
    baseColor: '#F65AB0',
    spotColor: '#3154A5',
  });

  // Future accessory sockets & per-member visibility controls (§4).
  const manifest = m2.getAccessoryManifest();
  assert.equal(manifest.loaded, true);
  assert.ok(manifest.sockets.includes('head'));
  assert.ok(manifest.sockets.includes('rightHand'));
  assert.ok(manifest.sockets.includes('leftFoot'));
  assert.equal(manifest.builtInMeshes.earrings.count, 1);
  assert.equal(manifest.builtInMeshes.sunglasses.count, 1);
  assert.equal(manifest.builtInMeshes.shoes.count, 1);

  const customEarrings = new THREE.Group();
  customEarrings.name = 'future-custom-hoops';
  assert.equal(m2.attachAccessory('earrings', customEarrings, { hideBuiltIn: true }), true);
  assert.equal(m2.getAccessoryManifest().builtInMeshes.earrings.visible, false);
  assert.equal(m3.getAccessoryManifest().builtInMeshes.earrings.visible, true, 'Accessory changes stay isolated to target member');
  assert.equal(m2.detachAccessory('earrings', { restoreBuiltIn: true }), true);
  assert.equal(m2.getAccessoryManifest().builtInMeshes.earrings.visible, true);

  // Deactivating all NPCs halts mixer updates completely.
  const prevUpdates = m2._getFormsMap().get('B').mixer.updates;
  ensemble.deactivateAll();
  assert.equal(ensemble.hasActiveMembers, false);
  assert.equal(ensemble.getActiveCount(), 0);
  ensemble.update(0.1);
  assert.equal(m2._getFormsMap().get('B').mixer.updates, prevUpdates, 'Deactivated members perform zero mixer updates');

  // Resource stats confirm zero geometry duplication across all 6 NPC clones.
  const stats = ensemble.getResourceStats();
  assert.equal(stats.npcMemberCount, 4);
  assert.equal(stats.assetStore.loadedMasters, 2);
  assert.ok(stats.uniqueGeometryCount <= 13, 'All 6 Biped clones share the exact same 7 geometries (+6 Q geometries)');

  const gum = gumOf(m2);
  ensemble.dispose();
  assert.equal(gum.disposed, true);
  assert.equal(ensemble.disposed, true);
});

test('Phase 4B.1 §6–8: Benchmark report builder and episode-one / EpisodeEntry integration wiring', () => {
  const baseline = summarizeBenchmarkSamples({
    label: 'single-venus-idle',
    activeCharacters: 1,
    frameTimesMs: [16.2, 16.5, 16.8, 16.4, 17.0],
    drawCalls: 42,
    triangles: 68000,
    geometries: 110,
    textures: 24,
    jsHeapBytes: 120 * 1024 * 1024,
  });
  const sevenIdle = summarizeBenchmarkSamples({
    label: 'all-five-idle',
    activeCharacters: 7,
    frameTimesMs: [17.1, 17.4, 17.6, 17.2, 18.0],
    drawCalls: 78,
    triangles: 146000,
    geometries: 110,
    textures: 25,
    jsHeapBytes: 126 * 1024 * 1024,
  });

  const comparison = buildBenchmarkComparison(baseline, [sevenIdle]);
  assert.equal(comparison.scenarios[0].deltas.geometries, 0);
  assert.equal(comparison.scenarios[0].deltas.drawCalls, 36);
  assert.equal(comparison.bottlenecks.length, 0);

  // Verify bottleneck flagging catches geometry duplication if it ever regresses.
  const duped = buildBenchmarkComparison(baseline, [{ ...sevenIdle, geometries: 145 }]);
  assert.ok(duped.bottlenecks.some(b => /Geometry duplication/i.test(b)));

  // Verify runtime wiring in episode-one.js, idia-player.js, EpisodeEntry.tsx, and CSS.
  const episodeScript = fs.readFileSync(path.join(ROOT, 'public/episode-one.js'), 'utf8');
  const idiaPlayerSrc = fs.readFileSync(path.join(ROOT, 'public/episode-one/idia-player.js'), 'utf8');
  const entryTsx = fs.readFileSync(path.join(ROOT, 'app/one/EpisodeEntry.tsx'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'app/one/episode-one.css'), 'utf8');

  assert.match(idiaPlayerSrc, /export const Q_MODEL_URL/);
  assert.match(idiaPlayerSrc, /loadSharedAsset/);
  assert.match(episodeScript, /createSharedCharacterAssetStore/);
  assert.match(episodeScript, /createSocietyEnsemble/);
  assert.match(episodeScript, /createSocietyDevPreview/);
  assert.match(episodeScript, /export async function openSocietyPreview/);
  assert.match(episodeScript, /export async function runSocietyBenchmark/);
  assert.match(episodeScript, /if \(societyEnsemble\.hasActiveMembers\)/);
  assert.match(entryTsx, /openPreview:/);
  assert.match(entryTsx, /runBenchmark:/);
  assert.match(entryTsx, /societyPreview/);
  assert.match(css, /\.society-dev-preview/);
  assert.match(css, /\.society-preview-dock-wrap/);
  assert.ok(Object.keys(SOCIETY_ACCESSORY_SLOTS).includes('earrings'));
  assert.ok(Object.keys(SOCIETY_ACCESSORY_SLOTS).includes('hairstyle'));
  assert.ok(Object.keys(SOCIETY_ACCESSORY_SLOTS).includes('sunglasses'));
  assert.ok(Object.keys(SOCIETY_ACCESSORY_SLOTS).includes('handbag'));
  assert.ok(Object.keys(SOCIETY_ACCESSORY_SLOTS).includes('shoes'));
});

test('Society walk smoothing eliminates single-frame knee IK snaps, closes loop seams, and keeps vertical grounding rock-steady during walking', async () => {
  // Build a synthetic 30-frame walk clip reproducing a 45° 1-frame knee snap, sign flip, and loop seam jump.
  const count = 30;
  const times = new Float32Array(count);
  const kneeValues = new Float32Array(count * 4);
  const rootPosValues = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    times[i] = (i / (count - 1)) * 1.2;
    let deg = i < 15 ? 2 : (i === 15 ? 47 : 55 - (i - 16) * 3.5);
    if (i === count - 1) deg = 12; // deliberate 10° loop seam mismatch with frame 0 (2°)
    const rad = (deg * Math.PI) / 180;
    const sign = (i >= 12 && i <= 18) ? -1 : 1; // antipodal quaternion hemisphere flip
    kneeValues[i * 4] = Math.sin(rad * 0.5) * sign;
    kneeValues[i * 4 + 1] = 0;
    kneeValues[i * 4 + 2] = 0;
    kneeValues[i * 4 + 3] = Math.cos(rad * 0.5) * sign;

    rootPosValues[i * 3] = 0;
    rootPosValues[i * 3 + 1] = 1.15 + Math.sin((i / (count - 1)) * Math.PI * 2) * 0.04 + (i === count - 1 ? 0.08 : 0);
    rootPosValues[i * 3 + 2] = 0;
  }

  const makeMockClip = (name, tracks) => ({
    name,
    duration: 1.2,
    tracks,
    clone() {
      return makeMockClip(
        this.name,
        this.tracks.map(t => ({
          name: t.name,
          times: new Float32Array(t.times),
          values: new Float32Array(t.values),
        })),
      );
    },
  });

  const rawClip = makeMockClip('walk', [
    { name: 'leg_stretch.l.quaternion', times, values: kneeValues },
    { name: 'root.x.position', times, values: rootPosValues },
  ]);

  const quatAngleDeg = (vals, a, b) => {
    const oa = a * 4;
    const ob = b * 4;
    const dot = Math.abs(
      vals[oa] * vals[ob] +
      vals[oa + 1] * vals[ob + 1] +
      vals[oa + 2] * vals[ob + 2] +
      vals[oa + 3] * vals[ob + 3],
    );
    return (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
  };

  let rawMaxStep = 0;
  for (let i = 1; i < count; i++) {
    rawMaxStep = Math.max(rawMaxStep, quatAngleDeg(rawClip.tracks[0].values, i - 1, i));
  }
  assert.ok(rawMaxStep > 40, `expected raw synthetic clip to have >40° snap, got ${rawMaxStep}`);

  const smoothed = smoothLoopingWalkClip(rawClip);
  assert.notEqual(smoothed, rawClip, 'smoothLoopingWalkClip must return a cloned clip without mutating input');

  let smoothMaxStep = 0;
  for (let i = 1; i < count; i++) {
    smoothMaxStep = Math.max(smoothMaxStep, quatAngleDeg(smoothed.tracks[0].values, i - 1, i));
  }
  const seamAngle = quatAngleDeg(smoothed.tracks[0].values, 0, count - 1);
  const rootSeamDelta = Math.abs(smoothed.tracks[1].values[(count - 1) * 3 + 1] - smoothed.tracks[1].values[1]);

  assert.ok(smoothMaxStep < 22, `expected knee snap to smooth below 22°, got ${smoothMaxStep.toFixed(2)}°`);
  assert.ok(seamAngle < 0.05, `expected walk loop seam quaternion gap <0.05°, got ${seamAngle.toFixed(4)}°`);
  for (let c = 0; c < 4; c++) {
    const a = Math.abs(smoothed.tracks[0].values[c]);
    const b = Math.abs(smoothed.tracks[0].values[(count - 1) * 4 + c]);
    assert.ok(Math.abs(a - b) < 1e-6, `expected exact loop seam quaternion closure on component ${c}`);
  }
  assert.ok(rootSeamDelta < 1e-5, `expected root position loop seam gap <1e-5, got ${rootSeamDelta}`);

  // Verify shared master smoothing & zero vertical hopping when shoe bounds oscillate mid-stride.
  const { THREE, SkeletonUtils, makeMockRig } = createMockTHREE();
  let simulatedShoeMinY = 0.02;
  const origExpand = THREE.Box3.prototype.expandByObject;
  THREE.Box3.prototype.expandByObject = function expandDynamic() {
    this.min.set(-0.4, simulatedShoeMinY, -0.4);
    this.max.set(0.4, simulatedShoeMinY + 0.28, 0.4);
    return this;
  };

  try {
    const masterB = makeMockRig('B');
    masterB.animations = [rawClip, { name: 'IDLE BUBBLE GUM', duration: 3.2 }];
    const loader = { async loadAsync() { return masterB; } };
    const assetStore = createSharedCharacterAssetStore({
      loader,
      SkeletonUtils,
      modelUrls: { B: 'https://example.test/biped-optimized.glb' },
    });

    const world = new THREE.Group();
    const ensemble = createSocietyEnsemble({
      THREE,
      world,
      assetStore,
      silverEnvMap: { isEnvMap: true },
      groundAt: () => 0,
    });

    await ensemble.ensureMembers(['society-spenda', 'society-cash'], 'B');
    const m2 = ensemble.getMember('society-spenda');
    const m3 = ensemble.getMember('society-cash');

    // Both clones share the exact same single smoothed walk clip instance.
    assert.equal(
      m2._getFormsMap().get('B').walk.getClip(),
      m3._getFormsMap().get('B').walk.getClip(),
      'all Society clones must share the single smoothed walk AnimationClip',
    );
    assert.notEqual(
      m2._getFormsMap().get('B').walk.getClip(),
      rawClip,
      'shared Biped master should replace raw walk clip with the smoothed clip',
    );

    // Activate $PENDA in walk and simulate mid-stride shoe lift oscillation + circular path movement.
    m2.setPosition(16.5, -6, -44);
    m2.setActive(true);
    m2.setAnimation('walk', { timeScale: 0.66, phaseOffset: 0.1 });
    const visual = m2._getFormsMap().get('B').visual;
    const lockedVisualY = visual.position.y;

    for (let step = 0; step < 20; step++) {
      simulatedShoeMinY = 0.02 + Math.sin(step * 0.7) * 0.22;
      m2.setPosition(16.5 * Math.cos(step * 0.1), -6, -44 + 16.5 * Math.sin(step * 0.1));
      m2.update(0.05);
      assert.equal(
        visual.position.y,
        lockedVisualY,
        `walk visual.position.y must stay rock-steady without hopping (step=${step})`,
      );
    }

    ensemble.dispose();
  } finally {
    THREE.Box3.prototype.expandByObject = origExpand;
  }
});

test('Society duplicates trigger Venus heel-click sound in exact sync with their walk animation footsteps and stay silent when idle or deactivated', async () => {
  const { THREE, SkeletonUtils, makeMockRig } = createMockTHREE();
  const masterRig = makeMockRig('B');
  // A 1.0s walk clip; rigs without foot bones step at t = 0.0s and t = 0.5s.
  masterRig.animations[0].duration = 1.0;
  masterRig.scene.traverse(node => { node.name = node.name.replace(/(Left|Right)Foot$/, '$1Ankle'); });

  const assetStore = createSharedCharacterAssetStore({
    loader: { async loadAsync() { return masterRig; } },
    SkeletonUtils,
    modelUrls: { B: 'https://example.test/biped-optimized.glb' },
  });

  const strikeTimes = [];
  let simTime = 0;
  const ensemble = createSocietyEnsemble({
    THREE,
    world: new THREE.Group(),
    assetStore,
    silverEnvMap: { isEnvMap: true },
    groundAt: () => 0,
    onHeelStrike: () => { strikeTimes.push(Number(simTime.toFixed(3))); },
  });

  await ensemble.ensureMembers(['society-spenda', 'society-cash'], 'B');
  const m2 = ensemble.getMember('society-spenda');
  const m3 = ensemble.getMember('society-cash');

  // Inactive members never fire heel clicks.
  for (let i = 0; i < 10; i++) {
    simTime += 0.1;
    ensemble.update(0.1);
  }
  assert.equal(strikeTimes.length, 0, 'inactive duplicates must not fire heel clicks');

  // Idle members never fire heel clicks.
  m2.setActive(true);
  m2.setAnimation('idle');
  for (let i = 0; i < 10; i++) {
    simTime += 0.1;
    ensemble.update(0.1);
  }
  assert.equal(strikeTimes.length, 0, 'idle duplicates must not fire heel clicks');

  // Walking member fires on exact half-cycle footfalls (0.5s, 1.0s, 1.5s, 2.0s at timeScale=1, phaseOffset=0.1 -> crosses 0.5 at +0.4s, 1.0 at +0.9s, 1.5 at +1.4s, 2.0 at +1.9s).
  simTime = 0;
  m2.setAnimation('walk', { timeScale: 1.0, phaseOffset: 0.1 });
  for (let i = 0; i < 20; i++) {
    simTime += 0.1;
    ensemble.update(0.1);
  }
  assert.equal(strikeTimes.length, 4, `2.0s of 1.0s walk cycle should fire exactly 4 footstep strikes (got ${strikeTimes.length})`);
  assert.ok(Math.abs(strikeTimes[0] - 0.4) < 0.06, `first heel strike should align with walk.time crossing 0.5 (at t=${strikeTimes[0]})`);
  assert.ok(Math.abs(strikeTimes[1] - 0.9) < 0.06, `second heel strike should align with walk.time wrapping to 0.0 (at t=${strikeTimes[1]})`);

  // Second staggered walker adds its own synced footfalls.
  const countBeforeSecond = strikeTimes.length;
  m3.setActive(true);
  m3.setAnimation('walk', { timeScale: 0.5, phaseOffset: 0.35 });
  for (let i = 0; i < 10; i++) {
    simTime += 0.1;
    ensemble.update(0.1);
  }
  assert.ok(strikeTimes.length >= countBeforeSecond + 3, 'both staggered walking duplicates must fire their own synced footstep strikes');

  // Deactivating stops heel clicks immediately.
  const countAtDeactivate = strikeTimes.length;
  ensemble.deactivateAll();
  for (let i = 0; i < 10; i++) {
    simTime += 0.1;
    ensemble.update(0.1);
  }
  assert.equal(strikeTimes.length, countAtDeactivate, 'deactivated duplicates must stop firing heel clicks immediately');

  ensemble.dispose();
});

