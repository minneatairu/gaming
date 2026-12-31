import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { loadPlayerAsset, createPlayerPreparer, leopardMaterial } from './idia-player.js?v=mirror-reflection-v1';
import { applyIdiaSilver } from './idia-fits.js?v=soft-shadows-v1';
import { createIdiaMetalGlints, getSb2MemberGlintProfile, getSharedStarGlintLengthTextures, shoeMeshes } from './idia-metal-glints.js?v=runway-shoe-flares-v2';
import { createCastLighting } from './cast-lighting.js';
import { readPreferences } from './preferences.js';
import { addCupidLighting, applySceneToneMapping, createMetalEnvironment } from './scene-look.js?v=soft-shadows-v1';

const WALK_SPEED_SCALE = 1;
const WALK_TRAVEL_SPEED = 6.5 * WALK_SPEED_SCALE;
const EXIT_SPEED_SCALE = 1;
const EXIT_TRAVEL_SPEED = 6.5 * EXIT_SPEED_SCALE;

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
    if (!shoes.length) {
        player.visual.traverseVisible(node => {
            if (!node.isMesh) return;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            if (mats.some(mat => mat?.userData?.isGolden)) shoes.push(node);
        });
    }
    for (const shoe of shoes) shoe.material = silver;
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    root.add(player.visual);
    const venusProfile = getSb2MemberGlintProfile('sb2-venus');
    const shoeA = shoes.length >= 2 ? shoes.filter((_, i) => i % 2 === 0) : shoes;
    const shoeB = shoes.length >= 2 ? shoes.filter((_, i) => i % 2 === 1) : shoes;
    const starLengthTextures = getSharedStarGlintLengthTextures(THREE);
    const shoeSlots = shoes.length ? [
        { kind: 'shoes', meshes: shoeA, zone: 'lower', durationScale: 1.15, rotationOffset: -0.14, depthTest: false, burstPriority: true },
        { kind: 'shoes', meshes: shoeB, zone: 'lower', durationScale: 1.12, rotationOffset: 0.16, depthTest: false, burstPriority: true },
        { kind: 'shoes', meshes: shoeA, zone: 'upper', durationScale: 1.0, rotationOffset: 0.24, depthTest: false, burstPriority: true },
        { kind: 'shoes', meshes: shoeB, zone: 'upper', durationScale: 1.04, rotationOffset: -0.22, depthTest: false, burstPriority: true },
        { kind: 'shoes', meshes: shoeA, zone: 'left', durationScale: 0.94, rotationOffset: 0.08, depthTest: false },
        { kind: 'shoes', meshes: shoeB, zone: 'right', durationScale: 0.96, rotationOffset: -0.1, depthTest: false },
        { kind: 'shoes', meshes: shoeA, zone: 'right', durationScale: 0.88, rotationOffset: -0.26, depthTest: false },
        { kind: 'shoes', meshes: shoeB, zone: 'left', durationScale: 0.9, rotationOffset: 0.28, depthTest: false },
        { kind: 'shoes', meshes: shoeA, zone: 'any', durationScale: 0.84, rotationOffset: 0.18, depthTest: false },
        { kind: 'shoes', meshes: shoeB, zone: 'any', durationScale: 0.86, rotationOffset: -0.18, depthTest: false },
        { kind: 'shoes', meshes: shoeA, zone: 'lower', durationScale: 0.78, rotationOffset: -0.06, depthTest: false },
        { kind: 'shoes', meshes: shoeB, zone: 'upper', durationScale: 0.8, rotationOffset: 0.12, depthTest: false },
    ] : null;
    const shoeGlints = shoes.length ? createIdiaMetalGlints({
        THREE,
        root,
        meshes: shoes,
        slots: shoeSlots,
        count: shoeSlots.length,
        renderOrder: 6,
        depthTest: false,
        transparentCanvas: true,
        preserveRayWidth: true,
        textures: starLengthTextures,
        minSize: player.height * venusProfile.minSizeRatio * 0.96,
        sizeVariation: 0,
        burstIntervalMin: 0.75,
        burstIntervalMax: 1.65,
        burstMin: 4,
        burstMax: 7,
        wakeCount: 6,
        wakeStagger: 0.08,
        cooldownMin: 0.14,
        cooldownMax: 0.62,
        durationMin: 0.72,
        durationMax: 1.48,
        rotationBase: venusProfile.rotationBase,
        rotationSpread: venusProfile.rotationSpread,
        spinRate: venusProfile.spinRate * 1.25,
        sizePulse: 0,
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
        if (reduced) shoeGlints?.update(0.35, 1.0, null, camera);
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
            player.mixer.update(dt * (exit ? EXIT_SPEED_SCALE : WALK_SPEED_SCALE));
            if (duration) {
                const strike = foot() !== previousFoot;
                if (strike && Math.abs(root.position.x) <= camera.right) step();
            }
            if (exit) {
                const yaw = exit.direction * Math.PI / 2;
                const turn = yaw - root.rotation.y;
                root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt));
                root.position.x += exit.direction * dt * EXIT_TRAVEL_SPEED;
                // Give the trailing shoe and leg generous room to clear the camera before hiding.
                if (exit.direction * root.position.x > camera.right + player.height * .65) {
                    draw();
                    hide();
                    exit.done();
                    return;
                }
            } else {
                phase = (phase + dt * WALK_TRAVEL_SPEED / passLength) % 2;
                positionWalker(camera.right);
            }
            shoeGlints?.update(dt, 1.12, null, camera);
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
