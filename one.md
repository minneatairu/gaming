<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Autonomous Four Legged Guards - Luxury Capitalist Critique</title>
    
    <!-- Google Fonts: MuseoModerno & Inter -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=MuseoModerno:wght@200;800;900&family=Inter:wght@200;700;900&family=Imperial+Script&display=swap" rel="stylesheet">
    
    <style>
        body {
            margin: 0;
            overflow: hidden;
            background-color: #000000;
            font-family: 'Inter', sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100vh;
        }
        #canvas-container {
            width: 100%;
            height: 100%;
            display: block;
            position: relative;
            z-index: 1;
            background: transparent;
        }
        #vignette {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            background: radial-gradient(circle at center, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.9) 100%);
            z-index: 10;
        }
        #loading {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            color: white;
            font-size: 1.2rem;
            pointer-events: none;
            transition: opacity 0.5s ease;
            z-index: 5;
        }

        #ticker-hud {
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 300;
            width: 90%;
            max-width: 800px;
            opacity: 0;
            pointer-events: none;
            transition: opacity 1s ease-in-out;
            background: rgba(0, 0, 0, 0.65);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.15);
            border-radius: 99px;
            overflow: hidden;
            padding: 6px 12px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
        }

        #ticker-hud.visible {
            opacity: 1;
            pointer-events: auto;
        }

        .ticker-viewport {
            overflow: hidden;
            width: 100%;
            mask-image: linear-gradient(to right, transparent, black 10%, black 90%, transparent);
            -webkit-mask-image: linear-gradient(to right, transparent, black 10%, black 90%, transparent);
        }

        .ticker-track {
            display: flex;
            gap: 16px;
            width: max-content;
            animation: ticker-scroll 28s linear infinite;
        }

        @keyframes ticker-scroll {
            0% { transform: translateX(0); }
            100% { transform: translateX(-50%); }
        }

        .ticker-card {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 2px 8px;
            background: transparent;
            border: none;
            border-radius: 8px;
            white-space: nowrap;
        }

        .ticker-brand {
            font-size: 0.75rem;
            font-weight: 200;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #80d8ff;
            font-family: 'MuseoModerno', sans-serif;
        }

        .ticker-change {
            font-size: 0.7rem;
            font-weight: 200;
            font-family: 'MuseoModerno', sans-serif;
            padding: 2px 6px;
            border-radius: 4px;
        }

        .ticker-change.up {
            background: transparent;
            color: #11b981;
        }

        .ticker-change.down {
            background: transparent;
            color: #ff2a8d;
        }

        #comic-text {
            position: fixed;
            bottom: 15%;
            left: 50%;
            transform: translateX(-50%) scale(0.1) rotate(0deg);
            font-family: 'MuseoModerno', sans-serif;
            font-size: 7.5rem;
            font-weight: 800;
            font-style: italic;
            color: #f8d556;
            -webkit-text-stroke: 4px #000;
            text-stroke: 4px #000;
            text-shadow: 8px 8px 0px #000;
            opacity: 0;
            pointer-events: none;
            z-index: 500;
            transition: opacity 0.15s ease-out, transform 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            white-space: nowrap;
            text-align: center;
        }
        #comic-text.show {
            opacity: 1;
            transform: translateX(-50%) scale(1) rotate(-8deg);
        }

        #controls-container {
            position: fixed;
            bottom: 24px;
            right: 24px;
            z-index: 300;
            display: none;
            align-items: center;
            gap: 12px;
            background: rgba(0, 0, 0, 0.6);
            padding: 8px 16px;
            border-radius: 99px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(4px);
            -webkit-backdrop-filter: blur(4px);
        }

        #pause-play-btn {
            background: transparent;
            border: none;
            color: #ff2a8d;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: opacity 0.2s ease, transform 0.2s ease;
            outline: none;
            padding: 4px;
        }

        #pause-play-btn:hover {
            opacity: 0.8;
            transform: scale(1.15);
        }

        #pause-play-btn:active {
            transform: scale(0.95);
        }

        #volume-slider {
            width: 80px;
            accent-color: #ff2a8d;
            cursor: pointer;
            margin: 0;
        }

        .speech-bubble {
            position: absolute;
            background: #e8ddb4;
            color: black;
            font-family: 'MuseoModerno', sans-serif;
            font-weight: 800;
            font-size: 1.8rem;
            padding: 16px 32px;
            border-radius: 9999px;
            border: 4px solid #000;
            pointer-events: none;
            opacity: 0;
            transform: translate(-50%, -100%) scale(0.5) rotate(-8deg);
            transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            z-index: 400;
            white-space: nowrap;
            text-align: center;
        }
        .speech-bubble.visible {
            opacity: 1;
            transform: translate(-50%, -100%) scale(1) rotate(-8deg);
        }

        #info-btn {
            background: transparent;
            border: none;
            color: #80d8ff;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: opacity 0.2s ease, transform 0.2s ease;
            outline: none;
            padding: 4px;
        }
        #info-btn:hover {
            opacity: 0.8;
            transform: scale(1.15);
        }

        #info-modal {
            position: fixed;
            top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0, 0, 0, 0.85);
            z-index: 1500;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            pointer-events: none;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            transition: opacity 0.3s ease;
            font-family: 'Inter', sans-serif;
            color: #fff;
        }
        #info-modal.visible {
            opacity: 1;
            pointer-events: auto;
        }
        .modal-content {
            background: rgba(10, 10, 10, 0.95);
            border: 1px solid #333;
            border-radius: 12px;
            padding: 32px 40px;
            max-width: 600px;
            width: 90%;
            transform: translateY(20px);
            transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            box-shadow: 0 10px 40px rgba(0,0,0,0.8);
            position: relative;
        }
        #info-modal.visible .modal-content {
            transform: translateY(0);
        }
        .close-btn {
            position: absolute;
            top: 16px; right: 20px;
            background: none;
            border: none;
            color: #888;
            font-size: 28px;
            cursor: pointer;
            line-height: 1;
            transition: color 0.2s;
        }
        .close-btn:hover { color: #ff2a8d; }
        .modal-content h2 {
            font-family: 'MuseoModerno', sans-serif;
            color: #ffeb3b;
            margin-top: 0;
            font-size: 1.8rem;
            margin-bottom: 4px;
        }
        .modal-content h3 {
            font-family: 'MuseoModerno', sans-serif;
            color: #80d8ff;
            font-size: 1.0rem;
            margin-top: 0;
            margin-bottom: 24px;
            font-weight: 200;
            letter-spacing: 1px;
            text-transform: uppercase;
        }
        .modal-content p, .modal-content ul {
            font-size: 0.95rem;
            line-height: 1.6;
            color: #ccc;
        }
        .modal-content ul {
            padding-left: 20px;
        }
        .modal-content li {
            margin-bottom: 12px;
        }
    </style>
</head>
<body>
    <div id="ticker-hud">
        <div class="ticker-viewport">
            <div class="ticker-track">
                <div class="ticker-card" title="Original: LVMH"><span class="ticker-brand">VN01</span><span class="ticker-change up change-LVMUY">+2.84%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Gucci"><span class="ticker-brand">VN02</span><span class="ticker-change down change-PPRUY">-1.15%&nbsp;&nbsp;▼</span></div>
                <div class="ticker-card" title="Original: Hermès"><span class="ticker-brand">VN03</span><span class="ticker-change up change-HESAY">+1.42%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Prada"><span class="ticker-brand">VN04</span><span class="ticker-change up change-PRDSY">+0.88%&nbsp;&nbsp;▲</span></div>

                <div class="ticker-card" title="Original: LVMH"><span class="ticker-brand">VN01</span><span class="ticker-change up change-LVMUY">+2.84%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Gucci"><span class="ticker-brand">VN02</span><span class="ticker-change down change-PPRUY">-1.15%&nbsp;&nbsp;▼</span></div>
                <div class="ticker-card" title="Original: Hermès"><span class="ticker-brand">VN03</span><span class="ticker-change up change-HESAY">+1.42%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Prada"><span class="ticker-brand">VN04</span><span class="ticker-change up change-PRDSY">+0.88%&nbsp;&nbsp;▲</span></div>

                <div class="ticker-card" title="Original: LVMH"><span class="ticker-brand">VN01</span><span class="ticker-change up change-LVMUY">+2.84%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Gucci"><span class="ticker-brand">VN02</span><span class="ticker-change down change-PPRUY">-1.15%&nbsp;&nbsp;▼</span></div>
                <div class="ticker-card" title="Original: Hermès"><span class="ticker-brand">VN03</span><span class="ticker-change up change-HESAY">+1.42%&nbsp;&nbsp;▲</span></div>
                <div class="ticker-card" title="Original: Prada"><span class="ticker-brand">VN04</span><span class="ticker-change up change-PRDSY">+0.88%&nbsp;&nbsp;▲</span></div>
            </div>
        </div>
    </div>

    <div id="vignette"></div>
    <div id="loading">Loading Episode I...</div>
    <div id="comic-text">Grrrrrrrrr!</div>

    <div id="info-modal">
        <div class="modal-content">
            <button class="close-btn" id="close-modal-btn">&times;</button>
            <h2>CUPID-CLASS AUTONOMOUS GUARDS</h2>
            <h3>Technical Specifications & Behavioral Directives</h3>
            <p><strong>Overview:</strong> The Canine Unit for Proprietary Interest Defense (CUPID) is engineered to protect and reflect luxury capital assets.</p>
            <ul>
                <li><strong>Market Synapse Link:</strong> Movement cadence and gait speed are directly coupled to real-time fluctuations of major luxury conglomerates.</li>
                <li><strong>Volatility Response (Negative):</strong> Sharp declines trigger automated stress-relief venting protocols.</li>
                <li><strong>Volatility Response (Positive):</strong> Significant market spikes trigger an immediate aesthetic override in the Mother Unit, rendering a proprietary monogram texture mesh overlay.</li>
                <li><strong>Swarm Intelligence:</strong> Units utilize raycast collision avoidance while patrolling the deployment zone.</li>
            </ul>
        </div>
    </div>

    <!-- Controls -->
    <div id="controls-container">
        <button id="info-btn" aria-label="Information" title="Technical Specs">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
            </svg>
        </button>
        <button id="pause-play-btn" aria-label="Pause or play scene" title="Pause / Play Scene">
            <svg id="pause-icon" viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
                <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
            </svg>
            <svg id="play-icon" viewBox="0 0 24 24" width="30" height="30" fill="currentColor" style="display:none;">
                <path d="M8 5v14l11-7z"/>
            </svg>
        </button>
        <input type="range" id="volume-slider" min="0" max="1" step="0.01" value="1" aria-label="Master Volume" title="Adjust Volume">
    </div>

    <div id="canvas-container"></div>

    <script type="importmap">
        {
            "imports": {
                "three": "https://unpkg.com/three@0.158.0/build/three.module.js",
                "three/addons/": "https://unpkg.com/three@0.158.0/examples/jsm/"
            }
        }
    </script>

    <script type="module">
        import * as THREE from 'three';
        import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
        import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
        import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
        import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

        const LUXURY_BRANDS = [
            { id: 0, code: 'VN01', originalName: 'LVMH', symbol: 'LVMUY', name: 'VN01', basePrice: 152.40, pct: 2.84, isMother: true },
            { id: 1, code: 'VN02', originalName: 'Gucci', symbol: 'PPRUY', name: 'VN02', basePrice: 24.80, pct: -1.15, isMother: false },
            { id: 2, code: 'VN03', originalName: 'Hermès', symbol: 'HESAY', name: 'VN03', basePrice: 238.10, pct: 1.42, isMother: false },
            { id: 3, code: 'VN04', originalName: 'Prada', symbol: 'PRDSY', name: 'VN04', basePrice: 13.65, pct: 0.88, isMother: false }
        ];

        const container = document.getElementById('canvas-container');
        const loadingElement = document.getElementById('loading');
        
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x000000);
        scene.fog = new THREE.Fog(0x000000, 10, 75);

        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.position.set(28, 20, 40);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(window.devicePixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.35;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(renderer.domElement);

        // Neutral ambient light so ground texture retains its true colors
        const ambientLight = new THREE.AmbientLight(0x222222, 0.4);
        ambientLight.layers.enable(1);
        scene.add(ambientLight);

        // Hemisphere light with neutral top/bottom tones
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x111111, 0.35);
        hemiLight.position.set(0, 50, 0);
        hemiLight.layers.enable(1);
        scene.add(hemiLight);

        // Key Light: High-intensity neutral directional light for clean color rendering
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
        keyLight.position.set(24, 38, 20);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 110;
        keyLight.shadow.camera.left = -35;
        keyLight.shadow.camera.right = 35;
        keyLight.shadow.camera.top = 35;
        keyLight.shadow.camera.bottom = -35;
        keyLight.shadow.bias = -0.0002;
        keyLight.shadow.radius = 2.0;
        keyLight.layers.enable(1);
        scene.add(keyLight);

        // Kicker Light: Cyan-blue backlight restricted strictly to Layer 1 (Guards) so it does NOT discolor the floor
        const kickerLight = new THREE.DirectionalLight(0x0088ff, 2.5);
        kickerLight.position.set(-28, 18, -32);
        kickerLight.layers.set(1);
        scene.add(kickerLight);

        // Magenta Accent Light restricted strictly to Layer 1 (Guards)
        const accentLight = new THREE.PointLight(0xff0066, 1200, 75, 2);
        accentLight.position.set(0, 10, -8);
        accentLight.layers.set(1);
        scene.add(accentLight);

        const GROUND_LEVEL = -3.0;
        const groundSize = 100;
        const planeGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
        
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const checkGridSize = 8;
        const squareSize = canvas.width / checkGridSize;

        const themeRandom = Math.random();
        let primaryColor;
        const secondaryColor = '#050505';

        if (themeRandom < 0.25) {
            primaryColor = '#ff002b';
        } else if (themeRandom < 0.50) {
            primaryColor = '#11b981';
        } else if (themeRandom < 0.75) {
            primaryColor = '#0096ff';
        } else {
            primaryColor = '#efe7da';
        }

        for (let i = 0; i < checkGridSize; i++) {
            for (let j = 0; j < checkGridSize; j++) {
                ctx.fillStyle = (i + j) % 2 === 0 ? primaryColor : secondaryColor;
                ctx.fillRect(i * squareSize, j * squareSize, squareSize, squareSize);
            }
        }

        const checkTexture = new THREE.CanvasTexture(canvas);
        checkTexture.colorSpace = THREE.SRGBColorSpace;
        checkTexture.wrapS = THREE.RepeatWrapping;
        checkTexture.wrapT = THREE.RepeatWrapping;
        checkTexture.repeat.set(1, 1);

        const planeMaterial = new THREE.MeshStandardMaterial({ 
            map: checkTexture,
            roughness: 0.6,
            metalness: 0.1
        });
        const plane = new THREE.Mesh(planeGeometry, planeMaterial);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = GROUND_LEVEL;
        plane.receiveShadow = true;
        scene.add(plane);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.maxPolarAngle = Math.PI / 2.3; 
        controls.minPolarAngle = Math.PI / 3.4;
        controls.minDistance = 8;  
        controls.maxDistance = 75; 
        controls.target.set(0, 5, 0);
        controls.autoRotate = false;

        const PORTAL_HEIGHT = 23;

        function createSkyHoleTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 1024;
            canvas.height = 1024;
            const ctx = canvas.getContext('2d');

            const cx = 512, cy = 512, rx = 490, ry = 300;
            ctx.clearRect(0, 0, 1024, 1024);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(1, ry / rx);

            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            grad.addColorStop(0.00, '#ffffff');                   
            grad.addColorStop(0.10, '#88e1ff');                   
            grad.addColorStop(0.32, '#1a75ff');                   
            grad.addColorStop(0.60, '#0c2299');                   
            grad.addColorStop(0.85, '#050a48');                   
            grad.addColorStop(0.95, 'rgba(2, 5, 45, 0.85)');      
            grad.addColorStop(1.00, 'rgba(0, 0, 0, 0)');          

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }

        const portalTexture = createSkyHoleTexture();
        const portalGeo = new THREE.PlaneGeometry(85, 38);
        const portalMat = new THREE.MeshBasicMaterial({
            map: portalTexture,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const skyPortal = new THREE.Mesh(portalGeo, portalMat);
        skyPortal.position.set(0, PORTAL_HEIGHT, -2);
        skyPortal.rotation.x = Math.PI / 2.6; 
        skyPortal.scale.set(0, 0, 0);
        scene.add(skyPortal);

        let portalState = 'idle';
        let portalScale = 0;

        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();
        const groundRayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_LEVEL);
        const mouseWorldPos = new THREE.Vector3();
        let isMouseActive = false;

        window.addEventListener('pointermove', (event) => {
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
            
            raycaster.setFromCamera(mouse, camera);
            if (raycaster.ray.intersectPlane(groundRayPlane, mouseWorldPos)) {
                isMouseActive = true;
            }
        });

        const NUM_GUARDS = 4;
        const WANDER_RADIUS = 30;
        const WALK_SPEED = 2.0;
        const TURN_SPEED = 1.8;
        const ARRIVAL_DISTANCE = 1.2;
        const BOUND_LIMIT = 42; 
        let tickerShown = false;

        const comicTextElement = document.getElementById('comic-text');
        let comicCooldown = 0;

        const ripples = [];
        const thinRingGeo = new THREE.RingGeometry(0.96, 1.0, 64);
        thinRingGeo.rotateX(-Math.PI / 2);

        function createRipple(x, z, colorHex = 0xffffff) {
            for (let i = 0; i < 3; i++) {
                const ringMat = new THREE.MeshBasicMaterial({
                    color: colorHex,
                    transparent: true,
                    opacity: 0.85,
                    side: THREE.DoubleSide,
                    depthWrite: false
                });
                
                const ringMesh = new THREE.Mesh(thinRingGeo, ringMat);
                ringMesh.position.set(x, GROUND_LEVEL + 0.04, z);
                ringMesh.scale.set(0.1, 1, 0.1);
                
                scene.add(ringMesh);
                
                ripples.push({
                    mesh: ringMesh,
                    mat: ringMat,
                    scale: 0.1,
                    maxScale: 14 + (i * 6),
                    speed: 12 + (i * 3),
                    delay: i * 0.14,
                    age: -i * 0.14
                });
            }
        }

        function updateRipples(delta) {
            for (let i = ripples.length - 1; i >= 0; i--) {
                const r = ripples[i];
                r.age += delta;
                if (r.age < 0) continue; 
                
                r.scale += r.speed * delta;
                r.mesh.scale.set(r.scale, 1, r.scale);
                
                const progress = r.scale / r.maxScale;
                r.mat.opacity = Math.max(0, 0.85 * Math.pow(1 - progress, 1.5));
                
                if (progress >= 1 || r.mat.opacity <= 0) {
                    scene.remove(r.mesh);
                    r.mat.dispose();
                    ripples.splice(i, 1);
                }
            }
        }

        const fartClouds = [];
        
        function createSurrealHaloTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const cx = 256, cy = 256, maxRadius = 256;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxRadius);
            grad.addColorStop(0.0, 'rgba(255, 150, 0, 0.0)');
            grad.addColorStop(0.4, 'rgba(255, 150, 0, 0.1)');
            grad.addColorStop(0.65, 'rgba(255, 230, 80, 1.0)');
            grad.addColorStop(0.8, 'rgba(255, 100, 0, 0.8)');
            grad.addColorStop(1.0, 'rgba(255, 50, 0, 0.0)');

            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 512, 512);

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }
        
        const surrealHaloTexture = createSurrealHaloTexture();
        
        function createDollarSignTexture(colorHex) {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            
            const drawTexture = () => {
                ctx.clearRect(0, 0, 128, 128);
                ctx.fillStyle = colorHex; 
                ctx.font = '800 90px "MuseoModerno", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('$', 64, 64);
                
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 2;
                ctx.strokeText('$', 64, 64);
                texture.needsUpdate = true;
            };

            drawTexture();
            if (document.fonts) {
                document.fonts.ready.then(drawTexture);
            }
            return texture;
        }
        
        const dollarTextureGreen = createDollarSignTexture('#11b981');
        const dollarTexturePink = createDollarSignTexture('#ff2a8d');

        function createLVTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            
            ctx.fillStyle = '#4A3018';
            ctx.fillRect(0, 0, 512, 512);
            
            ctx.fillStyle = '#654321';
            const size = 64;
            for(let i=0; i<512/size; i++) {
                for(let j=0; j<512/size; j++) {
                    if((i+j)%2 === 0) ctx.fillRect(i*size, j*size, size, size);
                }
            }

            const texture = new THREE.CanvasTexture(canvas);
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(6, 6);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }

        const lvTex = createLVTexture();
        const lvMaterial = new THREE.MeshStandardMaterial({
            map: lvTex,
            roughness: 0.9,
            metalness: 0.1,
            emissive: 0xffffff,
            emissiveMap: lvTex,
            emissiveIntensity: 0.45
        });
        lvMaterial.userData.isLV = true;

        function createFartCloud(position, isIncrease) {
            const numParticles = 5 + Math.floor(Math.random() * 5); 
            const selectedTexture = isIncrease ? dollarTextureGreen : dollarTexturePink;

            for (let i = 0; i < numParticles; i++) {
                const spriteMat = new THREE.SpriteMaterial({
                    map: selectedTexture,
                    transparent: true,
                    opacity: 1.0,
                    depthWrite: false,
                    depthTest: false,
                    fog: false,
                    toneMapped: false
                });
                const sprite = new THREE.Sprite(spriteMat);
                
                sprite.position.copy(position);
                sprite.position.x += (Math.random() - 0.5) * 3.5;
                sprite.position.y += (Math.random() - 0.5) * 2.0;
                sprite.position.z += (Math.random() - 0.5) * 3.5;

                const initialScale = 0.2;
                const targetScale = 2.0 + Math.random() * 4.0;
                sprite.scale.set(initialScale, initialScale, initialScale);

                scene.add(sprite);
                
                const angleH = Math.random() * Math.PI * 2;
                const angleV = (Math.random() * 0.5 + 0.2) * Math.PI;
                const speed = 5.0 + Math.random() * 6.0; 
                
                const vx = Math.cos(angleH) * Math.sin(angleV) * speed;
                const vy = Math.cos(angleV) * speed + (2.0 + Math.random() * 2.0);
                const vz = Math.sin(angleH) * Math.sin(angleV) * speed;

                fartClouds.push({
                    mesh: sprite,
                    mat: spriteMat,
                    age: 0,
                    maxAge: 1.5 + Math.random() * 1.5,
                    scale: initialScale,
                    targetScale: targetScale,
                    velocity: new THREE.Vector3(vx, vy, vz),
                    rotationSpeed: (Math.random() - 0.5) * 4.0
                });
            }
        }

        function updateFartClouds(delta) {
            for (let i = fartClouds.length - 1; i >= 0; i--) {
                const cloud = fartClouds[i];
                cloud.age += delta;
                
                if (cloud.age >= cloud.maxAge) {
                    scene.remove(cloud.mesh);
                    cloud.mat.dispose();
                    fartClouds.splice(i, 1);
                } else {
                    const progress = cloud.age / cloud.maxAge;
                    cloud.mesh.position.addScaledVector(cloud.velocity, delta);
                    cloud.velocity.y += delta * 1.5;
                    cloud.mat.rotation += cloud.rotationSpeed * delta;
                    
                    cloud.scale += (cloud.targetScale - cloud.scale) * delta * 8.0; 
                    cloud.targetScale += delta * 1.5; 
                    cloud.mesh.scale.set(cloud.scale, cloud.scale, cloud.scale);
                    
                    cloud.mat.opacity = progress > 0.85 ? (1.0 - progress) * (1 / 0.15) : 1.0;
                }
            }
        }

        let audioCtx = null;
        let masterGainNode = null;
        let globalVolume = 1.0;

        function getAudioContext() {
            if (!audioCtx) {
                const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
                if (AudioCtxClass) {
                    try {
                        audioCtx = new AudioCtxClass();
                        masterGainNode = audioCtx.createGain();
                        masterGainNode.connect(audioCtx.destination);
                        masterGainNode.gain.value = globalVolume;
                    } catch (e) {
                        console.error("AudioContext creation failed", e);
                    }
                }
            }
            return audioCtx;
        }
        
        function resumeAudioContext() {
            const ctx = getAudioContext();
            if (ctx && ctx.state === 'suspended' && !isPaused) {
                ctx.resume().catch(e => console.warn("Audio resume blocked", e));
            }
        }

        function playBoingSound() {
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return; 
                
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(550, now + 0.12);
                osc.frequency.exponentialRampToValueAtTime(220, now + 0.35);
                
                gain.gain.setValueAtTime(0.35, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                
                osc.connect(gain);
                gain.connect(masterGainNode);
                osc.start(now);
                osc.stop(now + 0.35);
            } catch (e) {
                console.error("Boing sound error:", e);
            }
        }

        function playFartSound() {
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return;
                
                const now = ctx.currentTime;
                const dur = 0.3 + Math.random() * 0.15; 

                const osc = ctx.createOscillator();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(400 + Math.random() * 100, now);
                osc.frequency.exponentialRampToValueAtTime(80, now + dur * 0.6);
                osc.frequency.linearRampToValueAtTime(30, now + dur);

                const lfo = ctx.createOscillator();
                lfo.type = 'square';
                lfo.frequency.setValueAtTime(150, now);
                lfo.frequency.exponentialRampToValueAtTime(30, now + dur);

                const lfoGain = ctx.createGain();
                lfoGain.gain.setValueAtTime(200, now);
                lfoGain.gain.exponentialRampToValueAtTime(20, now + dur);

                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.Q.value = 10 + Math.random() * 5;
                filter.frequency.setValueAtTime(1200, now);
                filter.frequency.exponentialRampToValueAtTime(200, now + dur);

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.9, now + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.01, now + dur * 0.9);
                gain.gain.linearRampToValueAtTime(0, now + dur);

                lfo.connect(lfoGain);
                lfoGain.connect(osc.frequency);
                
                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGainNode);

                lfo.start(now);
                osc.start(now);
                
                lfo.stop(now + dur);
                osc.stop(now + dur);
            } catch (e) {
                console.error("Fart sound error:", e);
            }
        }

        function playClickSound() {
            try {
                const ctx = getAudioContext();
                if (!ctx || ctx.state === 'suspended') return;
                
                const now = ctx.currentTime;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                
                osc.type = 'square';
                osc.frequency.setValueAtTime(1800, now);
                osc.frequency.exponentialRampToValueAtTime(400, now + 0.05);
                
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(2000, now);
                filter.frequency.linearRampToValueAtTime(500, now + 0.05);
                filter.Q.value = 5;

                gain.gain.setValueAtTime(0.0, now);
                gain.gain.linearRampToValueAtTime(0.2, now + 0.01); 
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
                
                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGainNode);
                
                osc.start(now);
                osc.stop(now + 0.06);
            } catch (e) {
                console.error("Click sound error:", e);
            }
        }

        window.addEventListener('pointerdown', resumeAudioContext);
        window.addEventListener('keydown', resumeAudioContext);
        window.addEventListener('click', resumeAudioContext);

        function showComicText(text = "Grrrrrrrrr!", overrideCooldown = false) {
            if (!overrideCooldown && comicCooldown > 0) return;
            
            comicTextElement.innerText = text;

            if (text === "Boingggg!") {
                playBoingSound();
            } else if (text.includes("Pffffft")) {
                playFartSound();
            }

            const rotation = -10 + (Math.random() * 20); 
            comicTextElement.style.transform = `translateX(-50%) scale(1) rotate(${rotation}deg)`;
            comicTextElement.classList.add('show');
            
            if (!overrideCooldown) {
                comicCooldown = 1.4; 
            }
            
            setTimeout(() => {
                comicTextElement.classList.remove('show');
                comicTextElement.style.transform = `translateX(-50%) scale(0.1) rotate(${rotation}deg)`;
            }, 700);
        }

        const clock = new THREE.Clock();
        const guards = []; 

        let isPaused = false;
        const pausePlayBtn = document.getElementById('pause-play-btn');
        const pauseIcon = document.getElementById('pause-icon');
        const playIcon = document.getElementById('play-icon');

        pausePlayBtn.addEventListener('click', () => {
            isPaused = !isPaused;
            if (isPaused) {
                clock.stop();
                pauseIcon.style.display = 'none';
                playIcon.style.display = 'block';
                if (audioCtx && audioCtx.state === 'running') audioCtx.suspend();
            } else {
                clock.start();
                pauseIcon.style.display = 'block';
                playIcon.style.display = 'none';
                if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
            }
        });

        const volumeSlider = document.getElementById('volume-slider');
        volumeSlider.addEventListener('input', (e) => {
            globalVolume = parseFloat(e.target.value);
            if (masterGainNode) {
                masterGainNode.gain.value = globalVolume;
            }
        });

        class AutonomousGuard {
            constructor(model, mixer, walkAction, startPosition, brandInfo, walkSpeed = WALK_SPEED, id = 0) {
                this.model = model;
                this.mixer = mixer;
                this.walkAction = walkAction;
                this.brandInfo = brandInfo;
                
                this.isMother = brandInfo.isMother;
                this.id = id;
                this.guardName = `CUPID-0${this.id + 1}`;

                const uniqueSpeedMultiplier = this.isMother ? 1.0 : (0.8 + Math.random() * 0.3);
                this.baseWalkSpeed = walkSpeed * uniqueSpeedMultiplier;
                this.walkSpeed = this.baseWalkSpeed;
                this.currentWalkSpeed = this.baseWalkSpeed;
                this.gaitCadence = 0.8 + Math.random() * 0.3; 
                this.isMouseFollower = false;

                this.groundY = startPosition.y;
                this.landingTarget = startPosition.clone();
                
                const entryAngle = (this.id / NUM_GUARDS) * Math.PI * 2 + (Math.random() * 0.5 - 0.25);
                const portalRadiusX = 14 + Math.random() * 12;
                const portalRadiusZ = 5 + Math.random() * 4;

                const spawnX = Math.sin(entryAngle) * portalRadiusX;
                const spawnZ = -2 + Math.cos(entryAngle) * portalRadiusZ;

                const portalTiltAngle = Math.PI / 2.6;
                const planeY = PORTAL_HEIGHT + spawnZ * Math.sin(portalTiltAngle - Math.PI / 2);
                
                this.model.position.set(spawnX, planeY - 1.8, spawnZ);

                const dropDir = new THREE.Vector3().subVectors(this.landingTarget, this.model.position);
                if (dropDir.lengthSq() > 0.001) {
                    this.model.rotation.y = Math.atan2(dropDir.x, dropDir.z);
                } else {
                    this.model.rotation.y = entryAngle;
                }

                this.state = 'waiting'; 
                this.hasLanded = false; 
                
                this.dropDelay = this.isMother ? 0.3 : 1.6 + (this.id * 1.8) + (Math.random() * 0.3);
                this.waitTimer = 0;
                
                this.model.visible = false; 

                this.vy = 0; 
                this.gravity = -180; 
                this.restitution = 0.35; 

                this.radius = this.isMother ? 6.2 : 3.4;

                this.targetPosition = new THREE.Vector3();
                this.pickNewTarget();

                if (this.walkAction) {
                    const clipDuration = this.walkAction.getClip().duration;
                    this.walkAction.time = Math.random() * clipDuration;
                    this.walkAction.timeScale = this.gaitCadence * (this.isMother ? 0.8 : 1.0);
                }

                this.updateBrandMarketStatus(brandInfo.pct);
                this.currentHaloScale = 0;

                if (!this.isMother) {
                    this.haloGroup = new THREE.Group();
                    const haloGeo = new THREE.PlaneGeometry(9.0, 9.0);
                    haloGeo.rotateX(-Math.PI / 2);
                    
                    const haloMat = new THREE.MeshBasicMaterial({ 
                        map: surrealHaloTexture,
                        transparent: true,
                        opacity: 1.0,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false,
                        side: THREE.DoubleSide,
                        toneMapped: false
                    });
                    
                    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
                    this.haloGroup.add(haloMesh);
                    
                    this.haloGroup.visible = false;
                    scene.add(this.haloGroup);
                }

                this.isLVActive = false;
                this.lvTimer = 0;
                this.originalMaterials = new Map();
                
                if (this.isMother) {
                    this.model.traverse((node) => {
                        if (node.isMesh && !node.userData.isGoldTarget) {
                            this.originalMaterials.set(node.uuid, node.material);
                        }
                    });
                }

                this.speechBubble = document.createElement('div');
                this.speechBubble.className = 'speech-bubble';
                document.body.appendChild(this.speechBubble);
                this.bubbleTimeout = null;
            }

            triggerFart(isIncrease) {
                if (this.state !== 'walking' || !this.model) return;
                
                const rearOffset = new THREE.Vector3(0, 0, -2.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                const fartPos = this.model.position.clone().add(rearOffset);
                fartPos.y += 2.0;

                createFartCloud(fartPos, isIncrease);
                showComicText("Pffffft!!!", true);
            }

            triggerLVPattern(duration) {
                if (!this.isMother || this.isLVActive) return;
                
                this.lvTimer = duration; 
                this.isLVActive = true;
                
                this.model.traverse((node) => {
                    if (node.isMesh && !node.userData.isGoldTarget) {
                        if (node.userData.isEarring && node.userData.goldMat) {
                            node.material = node.userData.goldMat;
                        } else {
                            node.material = lvMaterial;
                        }
                    }
                });
                
                showComicText("VN01 UP!", true);
            }

            speak(text) {
                if (!this.model || !this.hasLanded) return;
                this.speechBubble.innerText = text;
                this.speechBubble.classList.add('visible');
                
                if (this.bubbleTimeout) clearTimeout(this.bubbleTimeout);
                this.bubbleTimeout = setTimeout(() => {
                    this.speechBubble.classList.remove('visible');
                }, 2000);
            }

            updateBrandMarketStatus(pctChange) {
                this.brandInfo.pct = pctChange;
                this.walkSpeed = Math.max(this.baseWalkSpeed * 0.9, this.baseWalkSpeed * (1 + (pctChange * 0.05)));

                this.model.traverse((node) => {
                    if (node.isMesh && node.material) {
                        const applyMatProps = (mat) => {
                            if (mat.userData && (mat.userData.isGolden || mat.userData.isLV)) return; 
                            mat.metalness = 0.0;
                            mat.roughness = 0.7;
                        };

                        if (Array.isArray(node.material)) {
                            node.material.forEach(applyMatProps);
                        } else {
                            applyMatProps(node.material);
                        }
                    }
                });
            }

            pickNewTarget() {
                const angle = Math.random() * Math.PI * 2;
                const radius = (0.2 + Math.random() * 0.7) * BOUND_LIMIT;
                this.targetPosition.set(
                    Math.cos(angle) * radius,
                    0,
                    Math.sin(angle) * radius
                );
            }

            pickTargetAwayFromDropSite() {
                let angle = Math.atan2(this.model.position.x, this.model.position.z);
                if (Math.abs(this.model.position.x) < 0.1 && Math.abs(this.model.position.z) < 0.1) {
                    angle = Math.random() * Math.PI * 2;
                } else {
                    angle += (Math.random() - 0.5) * (Math.PI / 2.5);
                }
                const dist = BOUND_LIMIT * (0.65 + Math.random() * 0.25);
                this.targetPosition.set(
                    Math.sin(angle) * dist,
                    0,
                    Math.cos(angle) * dist
                );
            }

            update(delta, allGuards = []) {
                if (!this.model) return;
                
                if (this.state === 'waiting') {
                    this.waitTimer += delta;
                    if (this.waitTimer >= this.dropDelay) {
                        this.state = 'dropping';
                        this.model.visible = true; 
                    }
                    return; 
                }

                if (this.state === 'dropping') {
                    this.vy += this.gravity * delta;
                    this.model.position.y += this.vy * delta;

                    this.model.position.x += (this.landingTarget.x - this.model.position.x) * 2.5 * delta;
                    this.model.position.z += (this.landingTarget.z - this.model.position.z) * 2.5 * delta;

                    if (this.model.position.y <= this.groundY) {
                        if (!this.hasLanded) {
                            showComicText("Boingggg!", true);
                            this.hasLanded = true;
                            createRipple(this.landingTarget.x, this.landingTarget.z, this.isMother ? 0xff2a8d : 0xff7700);
                        }

                        this.model.position.y = this.groundY;
                        this.model.position.x = this.landingTarget.x;
                        this.model.position.z = this.landingTarget.z;
                        this.vy *= -this.restitution;

                        if (Math.abs(this.vy) < 6.0) {
                            this.state = 'walking';
                            this.model.position.y = this.groundY;
                            this.pickTargetAwayFromDropSite();
                            if (this.walkAction) {
                                const clipDuration = this.walkAction.getClip().duration;
                                this.walkAction.time = Math.random() * clipDuration;
                                this.walkAction.play();
                            }
                        }
                    }
                    return;
                }

                if (this.isMother && this.isLVActive) {
                    this.lvTimer -= delta;
                    if (this.lvTimer <= 0) {
                        this.isLVActive = false;
                        this.model.traverse((node) => {
                            if (node.isMesh && !node.userData.isGoldTarget) {
                                node.material = this.originalMaterials.get(node.uuid);
                            }
                        });
                    }
                }

                if (this.mixer) {
                    this.mixer.update(delta);
                }

                if (this.isMouseFollower && isMouseActive) {
                    this.targetPosition.copy(mouseWorldPos);
                    this.targetPosition.x = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.targetPosition.x));
                    this.targetPosition.z = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.targetPosition.z));
                }

                const direction = new THREE.Vector3().subVectors(this.targetPosition, this.model.position);
                direction.y = 0;
                const distance = direction.length();

                this.currentWalkSpeed = this.walkSpeed;

                if (this.walkAction) {
                    const calculatedTimeScale = (this.currentWalkSpeed / WALK_SPEED) * this.gaitCadence * (this.isMother ? 0.65 : 1.0);
                    this.walkAction.timeScale = Math.max(0.65, calculatedTimeScale);
                }

                if (distance > ARRIVAL_DISTANCE) {
                    direction.normalize();

                    const separation = new THREE.Vector3(0, 0, 0);
                    for (const other of allGuards) {
                        if (other === this || !other.model) continue;

                        const diff = new THREE.Vector3().subVectors(this.model.position, other.model.position);
                        diff.y = 0;
                        const dist = diff.length();
                        const minDist = this.radius + other.radius;

                        if (dist < minDist && dist > 0.001) {
                            diff.normalize();
                            const pushFactor = (minDist - dist) / minDist;
                            separation.addScaledVector(diff, pushFactor * 3.5);
                            
                            if (this.state === 'walking' && other.state === 'walking' && pushFactor > 0.15) {
                                showComicText("Grrrrrrrrr!");
                            }
                        }
                    }

                    const boundaryForce = new THREE.Vector3(0, 0, 0);
                    const pushMargin = BOUND_LIMIT - 6;
                    if (Math.abs(this.model.position.x) > pushMargin) {
                        boundaryForce.x = -Math.sign(this.model.position.x) * (Math.abs(this.model.position.x) - pushMargin) * 2;
                    }
                    if (Math.abs(this.model.position.z) > pushMargin) {
                        boundaryForce.z = -Math.sign(this.model.position.z) * (Math.abs(this.model.position.z) - pushMargin) * 2;
                    }

                    const moveDirection = new THREE.Vector3().addVectors(direction, separation).add(boundaryForce);
                    moveDirection.y = 0;

                    if (moveDirection.lengthSq() > 0.001) {
                        moveDirection.normalize();

                        const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
                        let rotationDiff = targetRotation - this.model.rotation.y;

                        while (rotationDiff < -Math.PI) rotationDiff += Math.PI * 2;
                        while (rotationDiff > Math.PI) rotationDiff -= Math.PI * 2;

                        this.model.rotation.y += rotationDiff * TURN_SPEED * delta;

                        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                        this.model.position.addScaledVector(forward, this.currentWalkSpeed * delta);

                        this.model.position.x = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.x));
                        this.model.position.z = Math.max(-BOUND_LIMIT, Math.min(BOUND_LIMIT, this.model.position.z));
                    }
                } else {
                    this.pickNewTarget();
                }

                if (this.haloGroup) {
                    const isActive = (this.state === 'dropping' || this.state === 'walking');
                    const targetHaloScale = isActive ? 1.0 : 0.0;
                    
                    this.currentHaloScale += (targetHaloScale - this.currentHaloScale) * delta * 5.0;
                    
                    if (this.currentHaloScale > 0.01) {
                        this.haloGroup.visible = true;
                        this.haloGroup.scale.set(this.currentHaloScale, this.currentHaloScale, this.currentHaloScale);
                    } else {
                        this.haloGroup.visible = false;
                    }
                    
                    this.haloGroup.position.copy(this.model.position);
                    const forwardOffset = new THREE.Vector3(0, 0, 4.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.model.rotation.y);
                    this.haloGroup.position.add(forwardOffset);

                    this.haloGroup.position.y += 17.0;
                    this.haloGroup.position.y += Math.sin(clock.getElapsedTime() * 3 + this.id) * 0.3;
                    this.haloGroup.rotation.y += delta * 2.0;
                }

                if (this.speechBubble && this.speechBubble.classList.contains('visible')) {
                    const vector = new THREE.Vector3();
                    vector.setFromMatrixPosition(this.model.matrixWorld);
                    vector.y += (this.isMother ? 22.0 : 12.0);
                    
                    vector.project(camera);
                    
                    const x = (vector.x * .5 + .5) * window.innerWidth;
                    const y = (-(vector.y * .5) + .5) * window.innerHeight;
                    
                    this.speechBubble.style.left = `${x}px`;
                    this.speechBubble.style.top = `${y}px`;
                }
            }
        }

        function startLiveStockPolling() {
            setInterval(() => {
                if (isPaused) return;

                LUXURY_BRANDS.forEach((brand, idx) => {
                    const deltaPct = (Math.random() - 0.48) * 0.35;
                    brand.pct = parseFloat((brand.pct + deltaPct).toFixed(2));
                    brand.basePrice = parseFloat((brand.basePrice * (1 + deltaPct * 0.005)).toFixed(2));

                    const changeElems = document.querySelectorAll(`.change-${brand.symbol}`);

                    changeElems.forEach((elem) => {
                        const isUp = brand.pct >= 0;
                        const arrow = isUp ? '▲' : '▼';
                        elem.innerText = `${isUp ? '+' : ''}${brand.pct.toFixed(2)}%\u00A0\u00A0${arrow}`;
                        elem.className = `ticker-change ${isUp ? 'up' : 'down'} change-${brand.symbol}`;
                    });

                    if (guards[idx]) {
                        guards[idx].updateBrandMarketStatus(brand.pct);
                        
                        if (tickerShown) {
                            let didReact = false;
                            
                            if (!guards[idx].isMother && Math.abs(deltaPct) > 0.08) {
                                setTimeout(() => {
                                    guards[idx].triggerFart(deltaPct > 0);
                                }, Math.random() * 800);
                                didReact = true;
                            }

                            if (guards[idx].isMother && deltaPct > 0.12) {
                                guards[idx].triggerLVPattern(20);
                                didReact = true;
                            }
                        }
                    }
                });
            }, 3000);
        }

        const loader = new GLTFLoader();
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('https://unpkg.com/three@0.158.0/examples/jsm/libs/draco/');
        loader.setDRACOLoader(dracoLoader);

        const motherUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mothership.glb';
        const wakaUrl = 'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/waka.glb';

        function createGoldEnvMap() {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const gradient = ctx.createLinearGradient(0, 0, 0, 512);
            gradient.addColorStop(0, '#332200');    
            gradient.addColorStop(0.35, '#ffcc55'); 
            gradient.addColorStop(0.5, '#664400');  
            gradient.addColorStop(1, '#110a00');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 512, 512);

            const texture = new THREE.CanvasTexture(canvas);
            texture.mapping = THREE.EquirectangularReflectionMapping;
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }
        const goldEnvMap = createGoldEnvMap();

        const loadModel = (url) => new Promise((resolve, reject) => {
            loader.load(url, resolve, undefined, reject);
        });

        function applyRimGlow(material, colorHex) {
            material.onBeforeCompile = (shader) => {
                shader.uniforms.rimColor = { value: new THREE.Color(colorHex) };
                
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <common>',
                    `#include <common>
                     varying vec3 vRimNormal;
                     varying vec3 vRimViewPosition;`
                );
                
                shader.vertexShader = shader.vertexShader.replace(
                    '#include <fog_vertex>',
                    `#include <fog_vertex>
                     vRimNormal = normalize(normalMatrix * normal);
                     vec4 rimWorldPosition = modelMatrix * vec4(position, 1.0);
                     vRimViewPosition = normalize(cameraPosition - rimWorldPosition.xyz);`
                );
                
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <common>',
                    `#include <common>
                     uniform vec3 rimColor;
                     varying vec3 vRimNormal;
                     varying vec3 vRimViewPosition;`
                );
                
                shader.fragmentShader = shader.fragmentShader.replace(
                    '#include <dithering_fragment>',
                    `#include <dithering_fragment>
                     float rimDot = 1.0 - max(dot(vRimViewPosition, vRimNormal), 0.0);
                     float rimAmount = smoothstep(0.2, 1.0, rimDot);
                     rimAmount = pow(rimAmount, 2.0) * 1.2; 
                     gl_FragColor.rgb += rimColor * rimAmount;`
                );
            };
        }

        Promise.all([loadModel(motherUrl), loadModel(wakaUrl)]).then(([motherGltf, wakaGltf]) => {
            for (let i = 0; i < NUM_GUARDS; i++) {
                const brand = LUXURY_BRANDS[i];
                const isMother = brand.isMother;

                const sourceGltf = isMother ? motherGltf : wakaGltf;
                const clone = SkeletonUtils.clone(sourceGltf.scene);

                clone.traverse((node) => {
                    node.layers.enable(1); // Enable Layer 1 so guard receives kicker & accent rim light
                    if (node.isMesh) {
                        node.castShadow = true;
                        node.receiveShadow = true;
                    }
                });

                const box = new THREE.Box3().setFromObject(clone);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z) || 1.0;
                const baseScale = 10.0 / maxDim;
                
                const scaleFactor = isMother ? 1.85 : 0.95;
                const finalScale = baseScale * scaleFactor;
                clone.scale.set(finalScale, finalScale, finalScale);

                box.setFromObject(clone);
                clone.position.y = -box.min.y;

                const guardColor = isMother ? 0xff2a8d : 0xff7700;

                if (isMother) {
                    clone.traverse((node) => {
                        const name = node.name.toLowerCase();
                        if (name.includes('vain') || name.includes('cowrie') || name.includes('neck') || name.includes('model.001')) {
                            node.traverse((child) => {
                                child.userData.isGoldTarget = true;
                            });
                        } else if (name.includes('earring')) {
                            node.traverse((child) => {
                                child.userData.isEarring = true;
                            });
                        }
                    });
                }

                const goldMat = new THREE.MeshStandardMaterial({
                    color: 0xffaa00,
                    metalness: 1.0,
                    roughness: 0.25,
                    envMap: goldEnvMap,
                    envMapIntensity: 1.2
                });
                goldMat.userData.isGolden = true;
                applyRimGlow(goldMat, 0xcc7700);

                clone.traverse((node) => {
                    if (node.isMesh && node.material) {
                        if (node.userData.isGoldTarget) {
                            node.material = goldMat;
                        } else {
                            if (node.userData.isEarring) {
                                node.userData.goldMat = goldMat;
                            }
                            
                            const tintMaterial = (mat) => {
                                const newMat = mat.clone();
                                newMat.color.setHex(guardColor);
                                newMat.metalness = 0.0;
                                newMat.roughness = 0.7;
                                applyRimGlow(newMat, guardColor);
                                return newMat;
                            };

                            if (Array.isArray(node.material)) {
                                node.material = node.material.map(tintMaterial);
                            } else {
                                node.material = tintMaterial(node.material);
                            }
                        }
                    }
                });

                scene.add(clone);

                let mixer = null;
                let action = null;
                const walkClip = sourceGltf.animations && sourceGltf.animations.length > 0 ? sourceGltf.animations[0] : null;

                if (walkClip) {
                    mixer = new THREE.AnimationMixer(clone);
                    action = mixer.clipAction(walkClip);
                }

                const startPos = new THREE.Vector3(
                    (Math.random() - 0.5) * (WANDER_RADIUS * 0.8),
                    GROUND_LEVEL,
                    (Math.random() - 0.5) * (WANDER_RADIUS * 0.8)
                );

                const speedVariation = 0.9 + Math.random() * 0.2;
                const speed = (isMother ? WALK_SPEED * 1.85 : WALK_SPEED * 0.9) * speedVariation;

                const guard = new AutonomousGuard(clone, mixer, action, startPos, brand, speed, i);
                
                if (i === 1) {
                    guard.isMouseFollower = true;
                }

                guards.push(guard);
            }

            startLiveStockPolling();

            loadingElement.style.opacity = '0';
            setTimeout(() => loadingElement.remove(), 500);
        }).catch((error) => {
            console.error('Error loading GLTF models:', error);
            loadingElement.innerText = 'Error loading models.';
        });

        let sceneStarted = true;
        portalState = 'opening';
        const controlsContainer = document.getElementById('controls-container');
        if (controlsContainer) controlsContainer.style.display = 'flex';

        function animate() {
            requestAnimationFrame(animate);
            
            if (isPaused) {
                controls.update();
                renderer.render(scene, camera);
                return;
            }

            const delta = clock.getDelta();
            const elapsed = clock.getElapsedTime();

            if (sceneStarted) {
                if (comicCooldown > 0) comicCooldown -= delta;

                if (portalState === 'opening') {
                    portalScale = Math.min(1, portalScale + delta * 2.5);
                    skyPortal.scale.set(portalScale, portalScale, portalScale);
                    if (portalScale >= 1) {
                        portalState = 'active';
                    }
                } else if (portalState === 'closing') {
                    portalScale = Math.max(0, portalScale - delta * 1.5);
                    skyPortal.scale.set(portalScale, portalScale, portalScale);
                    if (portalScale <= 0) {
                        portalState = 'closed';
                    }
                }

                updateRipples(delta);
                updateFartClouds(delta);

                for (const guard of guards) {
                    guard.update(delta, guards);
                }

                if (portalState === 'active' && guards.length === NUM_GUARDS) {
                    const allGuardsExitedPortal = guards.every(g => g.state !== 'waiting' && g.model.position.y < PORTAL_HEIGHT - 4.0);
                    if (allGuardsExitedPortal) {
                        portalState = 'closing';
                    }
                }

                if (!tickerShown && guards.length === NUM_GUARDS && guards.every(g => g.state === 'walking')) {
                    const tickerHud = document.getElementById('ticker-hud');
                    if (tickerHud) {
                        tickerHud.classList.add('visible');
                    }
                    tickerShown = true;
                }
            }
            
            controls.update();
            renderer.render(scene, camera);
        }

        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });

        const infoBtn = document.getElementById('info-btn');
        const infoModal = document.getElementById('info-modal');
        const closeModalBtn = document.getElementById('close-modal-btn');

        if (infoBtn && infoModal && closeModalBtn) {
            infoBtn.addEventListener('click', () => {
                infoModal.classList.add('visible');
            });

            closeModalBtn.addEventListener('click', () => {
                infoModal.classList.remove('visible');
            });

            infoModal.addEventListener('click', (e) => {
                if (e.target === infoModal) {
                    infoModal.classList.remove('visible');
                }
            });
        }



        animate();
    </script>
</body>
</html>