import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

import { addCupidLighting, applySceneToneMapping, createCheckerboardMaterial } from '/episode-one/scene-look.js?v=shared-checkerboard';

const CUPID_SIZE = 3.5;
const SCENE_SCALE = CUPID_SIZE / 9.5;
const GROUND_SIZE = 240 * SCENE_SCALE;
const FRAME_INTERVAL = 1000 / 30;
const WALK_SPEED_SCALE = 0.7;
const MAX_RENDER_PIXELS = 240_000;
const MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/orangewithrest.glb';
const FALLBACK_MODEL_URL = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/waka.glb';

export function mountMobileCupid(canvas, onReady, onError) {
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas });
    } catch {
        onError();
        return () => {};
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#130a12');
    addCupidLighting(THREE, scene, { scale: SCENE_SCALE, groundLevel: 0 });

    const floorGeometry = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE);
    const floorMaterial = createCheckerboardMaterial(THREE, GROUND_SIZE, SCENE_SCALE);
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
    camera.layers.enable(1);
    camera.position.set(0, 4, 14);
    camera.lookAt(0, 1.25, 0);
    renderer.setPixelRatio(1);
    applySceneToneMapping(THREE, renderer);

    const draco = new DRACOLoader()
        .setDecoderPath('https://unpkg.com/three@0.158.0/examples/jsm/libs/draco/')
        .setWorkerLimit(1);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    const orange = new THREE.MeshStandardMaterial({ color: 0xff7700, roughness: 0.7 });
    // Every surface uses the same orange finish, so the loader can skip the source textures.
    loader.register(() => ({
        name: 'MobileCupidMaterial',
        loadMaterial: () => Promise.resolve(orange),
    }));
    let model, mixer, frame, walkAction, sitIdleAction;
    let inactivity = 0;
    let resting = false;
    const inputEvents = ['pointerdown', 'pointermove', 'wheel', 'keydown'];
    const recordInput = () => { inactivity = 0; };
    let stopped = false;
    let rendered = false;
    let elapsed = 0;
    let nextFrameAt = null;
    let lastFrameAt = null;

    function resize() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.zoom = Math.min(1, camera.aspect / 0.65);
        camera.updateProjectionMatrix();
        const scale = Math.min(1, Math.sqrt(MAX_RENDER_PIXELS / (width * height)));
        renderer.setSize(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)), false);
        renderer.render(scene, camera);
    }

    function animate(now) {
        frame = requestAnimationFrame(animate);
        nextFrameAt ??= now;
        const lateness = now - nextFrameAt;
        // Keep the deadline on a steady cadence even when a display tick arrives a little early.
        if (lateness < -1) return;
        nextFrameAt += (1 + Math.floor(Math.max(0, lateness) / FRAME_INTERVAL)) * FRAME_INTERVAL;
        const delta = lastFrameAt === null ? 0 : Math.min((now - lastFrameAt) / 1000, 0.08);
        lastFrameAt = now;
        const walkDelta = delta * WALK_SPEED_SCALE;
        inactivity += delta;
        const shouldRest = Boolean(sitIdleAction && inactivity >= 30);
        if (shouldRest !== resting) {
            resting = shouldRest;
            const previous = resting ? walkAction : sitIdleAction;
            const next = resting ? sitIdleAction : walkAction;
            previous.fadeOut(0.5);
            next.reset().fadeIn(0.5).play();
        }
        if (!resting) elapsed += walkDelta;
        mixer?.update(walkDelta);
        const angle = elapsed * 0.52;
        model.position.x = 2.3 * Math.sin(angle);
        model.position.z = 1.65 * Math.cos(angle);
        model.rotation.y = Math.atan2(2.3 * Math.cos(angle), -1.65 * Math.sin(angle));
        renderer.render(scene, camera);
        if (!rendered) {
            rendered = true;
            onReady();
        }
    }

    function disposeModel(root) {
        root.traverse(node => {
            node.geometry?.dispose();
            node.skeleton?.dispose();
            disposeOriginalMaterials(node.material);
        });
    }

    function disposeOriginalMaterials(materials) {
        for (const material of Array.isArray(materials) ? materials : [materials]) {
            if (material && material !== orange) material.dispose();
        }
    }

    function resetFrameClock() {
        nextFrameAt = lastFrameAt = null;
    }

    inputEvents.forEach(event => window.addEventListener(event, recordInput, { passive: true, capture: true }));
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', resetFrameClock);
    resize();
    function mountCupid(gltf) {
        if (stopped) {
            disposeModel(gltf.scene);
            return;
        }
        const visual = gltf.scene;
        const box = new THREE.Box3().setFromObject(visual);
        const size = box.getSize(new THREE.Vector3());
        visual.scale.multiplyScalar(CUPID_SIZE / Math.max(size.x, size.y, size.z, 0.001));
        box.setFromObject(visual);
        const center = box.getCenter(new THREE.Vector3());
        visual.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
        visual.traverse(node => {
            if (!node.isMesh) return;
            disposeOriginalMaterials(node.material);
            node.material = orange;
            node.layers.enable(1);
        });

        model = new THREE.Group();
        model.add(visual);
        scene.add(model);
        const walk = gltf.animations.find(clip => /walk/i.test(clip.name)) ?? gltf.animations[0];
        if (walk) {
            mixer = new THREE.AnimationMixer(visual);
            walkAction = mixer.clipAction(walk).play();
            const sit = gltf.animations.find(clip => clip !== walk && /sit[\s_-]*idle|idle[\s_-]*sit/i.test(clip.name));
            if (sit) sitIdleAction = mixer.clipAction(sit);
        }
        frame = requestAnimationFrame(animate);
    }
    loader.load(MODEL_URL, mountCupid, undefined, () => {
        if (stopped) return;
        loader.load(FALLBACK_MODEL_URL, mountCupid, undefined, () => { if (!stopped) onError(); });
    });

    return () => {
        stopped = true;
        cancelAnimationFrame(frame);
        inputEvents.forEach(event => window.removeEventListener(event, recordInput, true));
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', resetFrameClock);
        mixer?.stopAllAction();
        if (model) disposeModel(model);
        orange.dispose();
        floorGeometry.dispose();
        floorMaterial.map.dispose();
        floorMaterial.dispose();
        draco.dispose();
        renderer.dispose();
    };
}
