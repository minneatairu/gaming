import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { loadPlayerAsset, createPlayerPreparer, leopardMaterial } from './idia-player.js?v=walker-print';
import { createCastLighting } from './cast-lighting.js';
import { readPreferences } from './preferences.js';
import { addCupidLighting, applySceneToneMapping, createMetalEnvironment } from './scene-look.js?v=runway';

export async function loadRunway() {
    const decoder = new DRACOLoader();
    decoder.setDecoderPath('https://unpkg.com/three@0.158.0/examples/jsm/libs/draco/');
    const loader = new GLTFLoader().setDRACOLoader(decoder);
    const asset = await loadPlayerAsset(loader, 'walker').finally(() => decoder.dispose());
    let print, textureReady;
    const prepare = createPlayerPreparer({
        THREE,
        blueReplacement() {
            if (!print) {
                const texture = new THREE.Texture();
                textureReady = new THREE.ImageLoader().loadAsync('/leopard-fur.png').then(image => {
                    texture.image = image;
                    texture.needsUpdate = true;
                });
                print = leopardMaterial(THREE, texture);
            }
            return print;
        },
        createMetalEnvMap: colors => createMetalEnvironment(THREE, colors),
        ...createCastLighting(THREE, { value: readPreferences().visuals ? 1 : 0 }),
    });
    const player = prepare(asset.scene, asset.animations, 'walker');
    await textureReady;
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    root.add(player.visual);
    scene.add(root);
    addCupidLighting(THREE, scene, { groundLevel: 0 });
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.set(0, player.height / 2, 32);
    let renderer;
    let observer;

    function show(canvas, reduced, step) {
        renderer ??= new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        applySceneToneMapping(THREE, renderer);
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        let edge;
        const draw = () => renderer.render(scene, camera);
        function resize() {
            const { clientWidth: w, clientHeight: h } = canvas;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            const halfHeight = player.height * Math.max(0.57, 0.28 * h / w);
            const halfWidth = halfHeight * w / h;
            Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
            camera.updateProjectionMatrix();
            edge = halfWidth + player.height * 0.55;
            if (reduced) root.position.x = -halfWidth * 0.42;
            draw();
        }
        root.rotation.y = reduced ? 0.45 : Math.PI / 2;
        player.walk?.play();
        player.mixer.update(0.15);
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);
        if (reduced) return;
        root.position.x = -camera.right;
        const clock = new THREE.Clock();
        const duration = player.walk?.getClip().duration;
        const foot = () => player.walk.time < duration / 2;
        renderer.setAnimationLoop(() => {
            const dt = Math.min(clock.getDelta(), 0.08);
            const previousFoot = duration && foot();
            player.mixer.update(dt);
            if (duration && foot() !== previousFoot && Math.abs(root.position.x) <= camera.right) step();
            root.position.x += dt * 6.5;
            if (root.position.x > edge) root.position.x -= 2 * edge;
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
