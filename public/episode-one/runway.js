import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { loadPlayerAsset, createPlayerPreparer, leopardMaterial } from './idia-player.js?v=walker-leopard';
import { createCastLighting } from './cast-lighting.js';
import { readPreferences } from './preferences.js';
import { addCupidLighting, applySceneToneMapping, createMetalEnvironment } from './scene-look.js?v=runway';

export async function loadRunway() {
    const decoder = new DRACOLoader();
    decoder.setDecoderPath('https://unpkg.com/three@0.158.0/examples/jsm/libs/draco/');
    const loader = new GLTFLoader().setDRACOLoader(decoder);
    const [asset, texture] = await Promise.all([
        loadPlayerAsset(loader, 'walker').finally(() => decoder.dispose()),
        new THREE.TextureLoader().loadAsync('/leopard-fur.png'),
    ]);
    const prepare = createPlayerPreparer({
        THREE,
        walkerMaterial: leopardMaterial(THREE, texture, 2),
        createMetalEnvMap: colors => createMetalEnvironment(THREE, colors),
        ...createCastLighting(THREE, { value: readPreferences().visuals ? 1 : 0 }),
    });
    const player = prepare(asset.scene, asset.animations, 'walker');
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    root.add(player.visual);
    scene.add(root);
    addCupidLighting(THREE, scene, { groundLevel: 0 });
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.z = 32;
    let renderer;
    let observer;

    function show(canvas, reduced, step, land) {
        renderer ??= new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        applySceneToneMapping(THREE, renderer);
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        let phase = 0;
        let passLength = 1;
        // Each pass has a straight walk followed by a semicircular turn.
        function positionWalker(halfWidth) {
            const radius = Math.min(player.height * 0.12, halfWidth * 0.24);
            const end = halfWidth * 0.88 - radius;
            passLength = 2 * end + Math.PI * radius;
            const direction = phase < 1 ? 1 : -1;
            const distance = (phase % 1) * passLength;
            const angle = Math.max(0, distance - 2 * end) / radius;
            const x = Math.min(distance - end, end) + radius * Math.sin(angle);
            root.position.x = direction * x;
            root.position.z = -direction * radius * Math.cos(angle);
            root.rotation.y = direction * (Math.PI / 2 - angle);
        }
        const draw = () => renderer.render(scene, camera);
        function resize() {
            const { clientWidth: w, clientHeight: h } = canvas;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            const halfHeight = player.height * Math.max(0.7125, 0.35 * h / w);
            const halfWidth = halfHeight * w / h;
            camera.position.y = player.height / 2 + 0.18 * halfHeight;
            Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
            camera.updateProjectionMatrix();
            if (reduced) root.position.set(-halfWidth * 0.42, 0, 0);
            else positionWalker(halfWidth);
            draw();
        }
        root.rotation.y = reduced ? 0.45 : Math.PI / 2;
        player.walk?.play();
        player.mixer.update(land ? 0 : 0.15);
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        if (reduced) return;
        const clock = new THREE.Clock();
        const duration = player.walk?.getClip().duration;
        let letter = 0;
        const foot = () => player.walk.time < duration / 2;
        renderer.setAnimationLoop(() => {
            const dt = Math.min(clock.getDelta(), 0.08);
            const previousFoot = duration && foot();
            player.mixer.update(dt);
            if (duration) {
                const strike = foot() !== previousFoot;
                if (land && letter < 3) {
                    const halfStride = duration / 2;
                    land(letter, strike ? 1 : (player.walk.time % halfStride) / halfStride);
                    if (strike) letter++;
                }
                if (strike && Math.abs(root.position.x) <= camera.right) step();
            }
            phase = (phase + dt * 6.5 / passLength) % 2;
            positionWalker(camera.right);
            draw();
        });
    }

    function hide() {
        observer?.disconnect();
        renderer?.setAnimationLoop(null);
        player.walk?.stop();
    }

    function dispose() {
        hide();
        player.mixer.stopAllAction();
        const resources = new Set();
        scene.traverse(node => {
            if (!node.isMesh) return;
            resources.add(node.geometry);
            for (const material of [].concat(node.material)) {
                resources.add(material);
                for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
            }
            node.skeleton?.dispose();
        });
        resources.forEach(resource => resource.dispose());
        renderer?.dispose();
    }
    return { show, hide, dispose };
}
