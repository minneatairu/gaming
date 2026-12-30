export const DESKTOP_GROUND_LEVEL = -6;

export function applySceneToneMapping(THREE, renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
}

export function addCupidLighting(THREE, scene, { scale = 1, groundLevel = DESKTOP_GROUND_LEVEL } = {}) {
    // Neutral fill lights are visible on both scene layers.
    const ambientLight = new THREE.AmbientLight(0x222222, 0.4);
    ambientLight.layers.enable(1);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x111111, 0.35);
    hemiLight.position.set(0, 50, 0);
    hemiLight.layers.enable(1);
    scene.add(hemiLight);

    // Fixed neutral key light; the CUPIDs rotate beneath it with the scene.
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(24, 38, 20);
    keyLight.layers.enable(1);
    scene.add(keyLight, keyLight.target);

    // Colored rim lights only affect CUPID meshes, not the checker floor.
    const kickerLight = new THREE.DirectionalLight(0x0088ff, 2.5);
    kickerLight.position.set(-28, 18, -32);
    kickerLight.layers.set(1);
    scene.add(kickerLight);

    const accentLight = new THREE.PointLight(0xff0066, 1200 * scale ** 2, 75 * scale, 2);
    // Keep the accent the same distance above the floor relative to the CUPID.
    const accentHeight = (10 - DESKTOP_GROUND_LEVEL) * scale;
    accentLight.position.set(0, groundLevel + accentHeight, -8 * scale);
    accentLight.layers.set(1);
    scene.add(accentLight);

    return { ambientLight, hemiLight, keyLight, kickerLight, accentLight };
}

export function createCheckerboardMaterial(THREE, groundSize, scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const checkGridSize = 8;
    const squareSize = canvas.width / checkGridSize;

    for (let i = 0; i < checkGridSize; i++) {
        for (let j = 0; j < checkGridSize; j++) {
            ctx.fillStyle = (i + j) % 2 === 0 ? '#efe7da' : '#050505';
            ctx.fillRect(i * squareSize, j * squareSize, squareSize, squareSize);
        }
    }

    const checkTexture = new THREE.CanvasTexture(canvas);
    checkTexture.colorSpace = THREE.SRGBColorSpace;
    checkTexture.wrapS = THREE.RepeatWrapping;
    checkTexture.wrapT = THREE.RepeatWrapping;
    const repeat = groundSize / (100 * scale);
    checkTexture.repeat.set(repeat, repeat);

    // Keep the checker colors independent of scene lights and renderer exposure.
    return new THREE.MeshBasicMaterial({
        map: checkTexture,
        toneMapped: false
    });
}

export function createMetalEnvironment(THREE, colors = ['#332200', '#ffcc55', '#664400', '#110a00']) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.35, colors[1]);
    gradient.addColorStop(0.5, colors[2]);
    gradient.addColorStop(1, colors[3]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}
