export const DESKTOP_GROUND_LEVEL = -6;

// Shadows stay proportional to the light instead of being pushed to black, and bright
// areas roll off gently, so gold and bronze still glow. Polished silver keeps the filmic curve,
// because its deep reflections are what make the highlights look bright.
const SCENE_TONE_MAPPING = `
#define SCENE_EXPOSURE 1.5
vec3 CustomToneMapping( vec3 color ) {
#ifdef SILVER_FINISH
    return ACESFilmicToneMapping( color );
#else
    color = max( color * toneMappingExposure * SCENE_EXPOSURE, vec3( 0.0 ) );
    // A little shared light lets the hottest highlights turn white.
    color = mix( color, vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.07 );
    return 1.0 - exp( - color );
#endif
}`;

export function applySceneToneMapping(THREE, renderer) {
    const chunk = THREE.ShaderChunk;
    if (!chunk.tonemapping_pars_fragment.includes('SCENE_EXPOSURE')) {
        chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(
            'vec3 CustomToneMapping( vec3 color ) { return color; }', SCENE_TONE_MAPPING);
    }
    renderer.toneMapping = THREE.CustomToneMapping;
    renderer.toneMappingExposure = 1.35;
}

export function addCupidLighting(THREE, scene, { scale = 1, groundLevel = DESKTOP_GROUND_LEVEL } = {}) {
    const ambientLight = new THREE.AmbientLight(0x222222, 0.4);
    ambientLight.layers.enable(1);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x111111, 0.35);
    hemiLight.position.set(0, 50, 0);
    hemiLight.layers.enable(1);
    scene.add(hemiLight);

    // Fixed key light; cast lighting stays clean with a neutral specular highlight.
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
