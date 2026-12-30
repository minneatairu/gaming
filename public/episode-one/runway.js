import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { loadPlayerAsset, createPlayerPreparer, leopardMaterial } from './idia-player.js?v=walker-leopard';
import { applyIdiaSilver } from './idia-fits.js?v=q-materials';
import { createIdiaMetalGlints, shoeMeshes } from './idia-metal-glints.js?v=shoe-flares-v1';
import { createCastLighting } from './cast-lighting.js';
import { readPreferences } from './preferences.js';
import { addCupidLighting, applySceneToneMapping, createMetalEnvironment } from './scene-look.js?v=runway';

export async function loadRunway() {
    const decoder = new DRACOLoader();
    decoder.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.158.0/examples/jsm/libs/draco/');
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
    const silverEnvMap = createMetalEnvironment(THREE, ['#020305', '#ffffff', '#11151b', '#eeeeff']);
    const silver = new THREE.MeshStandardMaterial({ fog: false });
    applyIdiaSilver(silver, silverEnvMap);
    const shoes = shoeMeshes(player);
    for (const shoe of shoes) shoe.material = silver;
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    root.add(player.visual);
    const shoeGlints = shoes.length ? createIdiaMetalGlints({
        THREE, root, meshes: shoes, count: 4, renderOrder: 6, depthTest: false,
        minSize: player.height * 0.42, sizeVariation: player.height * 0.2,
    }) : null;
    scene.add(root);
    addCupidLighting(THREE, scene, { groundLevel: 0 });
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.z = 32;
    let renderer;
    let observer;
    let walkOff;

    function show(canvas, reduced, step) {
        renderer ??= new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        applySceneToneMapping(THREE, renderer);
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        let phase = 0;
        let passLength = 1;
        let exit = null;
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
        let lastWidth = 0;
        let lastHeight = 0;
        let lastPixelRatio = 0;
        function resize() {
            const { clientWidth: w, clientHeight: h } = canvas;
            if (!w || !h) return;
            const pixelRatio = Math.min(devicePixelRatio, 2);
            if (w === lastWidth && h === lastHeight && pixelRatio === lastPixelRatio) return;
            lastWidth = w;
            lastHeight = h;
            lastPixelRatio = pixelRatio;
            renderer.setPixelRatio(pixelRatio);
            renderer.setSize(w, h, false);
            const halfHeight = player.height * Math.max(0.7125, 0.35 * h / w);
            const halfWidth = halfHeight * w / h;
            camera.position.y = player.height / 2 + 0.18 * halfHeight;
            Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
            camera.updateProjectionMatrix();
            if (reduced) root.position.set(-halfWidth * 0.42, 0, 0);
            else if (!exit) positionWalker(halfWidth);
            draw();
        }
        root.rotation.y = reduced ? 0.45 : Math.PI / 2;
        player.walk?.play();
        player.mixer.update(0.15);
        resize();
        if (reduced) shoeGlints?.update(0.3, 0.7);
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        walkOff = done => {
            if (reduced) { done(); return; }
            const direction = Math.sin(root.rotation.y) < 0 ? -1 : 1;
            exit = { direction, done };
        };
        if (reduced) { draw(); return; }
        const clock = new THREE.Clock();
        const duration = player.walk?.getClip().duration;
        const foot = () => player.walk.time < duration / 2;
        renderer.setAnimationLoop(() => {
            const dt = Math.min(clock.getDelta(), 1 / 30);
            const previousFoot = duration && foot();
            player.mixer.update(dt);
            if (duration) {
                const strike = foot() !== previousFoot;
                if (strike && Math.abs(root.position.x) <= camera.right) step();
            }
            if (exit) {
                const yaw = exit.direction * Math.PI / 2;
                const turn = yaw - root.rotation.y;
                root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt));
                root.position.x += exit.direction * dt * 6.5;
                // Give the trailing shoe and leg generous room to clear the camera before hiding.
                if (exit.direction * root.position.x > camera.right + player.height * .65) {
                    draw();
                    hide();
                    exit.done();
                    return;
                }
            } else {
                phase = (phase + dt * 6.5 / passLength) % 2;
                positionWalker(camera.right);
            }
            shoeGlints?.update(dt, 0.85);
            draw();
        });
    }

    function hide() {
        observer?.disconnect();
        renderer?.setAnimationLoop(null);
        player.walk?.stop();
        shoeGlints?.update(0, 0);
        walkOff = null;
    }

    function dispose() {
        hide();
        shoeGlints?.dispose();
        player.mixer.stopAllAction();
        const resources = new Set();
        resources.add(silverEnvMap);
        resources.add(silver);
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
    return { show, hide, dispose, exit(done) { if (walkOff) walkOff(done); else done(); } };
}
