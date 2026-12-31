import { drawIgunPlate, IGUN_PLATE_ASPECT } from './igun-vehicle-style.js?v=bolted-plates-v1';

// Procedural motorcycle authored in 3d_motorcycle_rider_bone_seat_inspector.html.
export const WHEEL_RADIUS = 0.315;
const FRONT_AXLE_Z = 0.72;
const REAR_AXLE_Z = -0.72;

export const DRIVER_SEAT = [0, 0.80, -0.24];
export const DRIVER_PEG = [0.24, 0.39, -0.25];
export const PILLION_SEAT = [0, 0.905, -0.57];
export const PILLION_PEG = [0.28, 0.50, -0.52];
export const PILLION_GRIP = [0.165, 0.89, -0.59];
const REAR_SEAT_EXTENSION = .37;
export const THIRD_SEAT = [0, .93, PILLION_SEAT[2] - REAR_SEAT_EXTENSION];
export const THIRD_PEG = [.31, .52, PILLION_PEG[2] - REAR_SEAT_EXTENSION];

export function buildInspectorMotorcycle(THREE, plateNumber, hasThirdSeat) {
    const tailExtension = hasThirdSeat ? REAR_SEAT_EXTENSION : 0;
    const worldUp = new THREE.Vector3(0, 1, 0);
    const BIKE_ANCHORS = {
        leftFootpeg: new THREE.Vector3(...DRIVER_PEG),
        rightFootpeg: new THREE.Vector3(-DRIVER_PEG[0], DRIVER_PEG[1], DRIVER_PEG[2]),
        pillionLeftFootpeg: new THREE.Vector3(...PILLION_PEG),
        pillionRightFootpeg: new THREE.Vector3(-PILLION_PEG[0], PILLION_PEG[1], PILLION_PEG[2]),
    };

    function centerExtrudeZ(geo) {
        geo.computeBoundingBox();
        if (geo.boundingBox) {
            const cz = 0.5 * (geo.boundingBox.min.z + geo.boundingBox.max.z);
            geo.translate(0, 0, -cz);
        }
        return geo;
    }

    // =========================================================================
    // 3. PROCEDURAL PBR CANVAS TEXTURES (NO EXTERNAL IMAGE URLS)
    // =========================================================================
    function createCarbonFiberTextures() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#111418';
        ctx.fillRect(0, 0, 128, 128);
        const cell = 16;
        for (let y = 0; y < 128; y += cell) {
            for (let x = 0; x < 128; x += cell) {
                const even = ((x / cell) + (y / cell)) % 2 === 0;
                const grad = even
                    ? ctx.createLinearGradient(x, y, x + cell, y + cell)
                    : ctx.createLinearGradient(x, y + cell, x + cell, y);
                grad.addColorStop(0, '#0a0d11');
                grad.addColorStop(0.45, even ? '#2d333d' : '#1f242c');
                grad.addColorStop(0.55, even ? '#3c434f' : '#262b34');
                grad.addColorStop(1, '#090c10');
                ctx.fillStyle = grad;
                ctx.fillRect(x, y, cell, cell);
            }
        }
        const map = new THREE.CanvasTexture(c);
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(6, 6);
        map.colorSpace = THREE.SRGBColorSpace;
        return { map, bumpMap: map };
    }

    function createTireTreadTextures() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#17191e';
        ctx.fillRect(0, 0, 256, 512);

        const b = document.createElement('canvas');
        b.width = 256; b.height = 512;
        const bctx = b.getContext('2d');
        bctx.fillStyle = '#d0d0d0';
        bctx.fillRect(0, 0, 256, 512);

        // Subtle rubber micro-grain
        for (let i = 0; i < 1600; i++) {
            const gx = Math.random() * 256;
            const gy = Math.random() * 512;
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(gx, gy, 2, 2);
        }

        // Sportbike V-groove siping
        const grooves = 12;
        const step = 512 / grooves;
        ctx.strokeStyle = '#08090c';
        ctx.lineCap = 'round';
        bctx.strokeStyle = '#181818';
        bctx.lineCap = 'round';
        for (let i = 0; i < grooves; i++) {
            const y = i * step + 12;
            const side = i % 2 === 0 ? 1 : -1;
            ctx.lineWidth = 7;
            bctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(128 + side * 12, y);
            ctx.quadraticCurveTo(128 + side * 52, y + 12, 128 + side * 102, y + 32);
            ctx.stroke();

            bctx.beginPath();
            bctx.moveTo(128 + side * 12, y);
            bctx.quadraticCurveTo(128 + side * 52, y + 12, 128 + side * 102, y + 32);
            bctx.stroke();
        }

        const map = new THREE.CanvasTexture(c);
        const bumpMap = new THREE.CanvasTexture(b);
        map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        map.repeat.set(1, 3);
        bumpMap.repeat.set(1, 3);
        map.colorSpace = THREE.SRGBColorSpace;
        return { map, bumpMap };
    }

    function createLeatherSeatTextures() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#191b20';
        ctx.fillRect(0, 0, 256, 256);

        const b = document.createElement('canvas');
        b.width = 256; b.height = 256;
        const bctx = b.getContext('2d');
        bctx.fillStyle = '#b0b0b0';
        bctx.fillRect(0, 0, 256, 256);

        // Perforated dots + grain
        for (let y = 8; y < 256; y += 10) {
            for (let x = 8; x < 256; x += 10) {
                const ox = ((y / 10) % 2) * 5;
                ctx.fillStyle = '#0c0d10';
                ctx.beginPath();
                ctx.arc((x + ox) % 256, y, 1.4, 0, Math.PI * 2);
                ctx.fill();
                bctx.fillStyle = '#303030';
                bctx.beginPath();
                bctx.arc((x + ox) % 256, y, 1.6, 0, Math.PI * 2);
                bctx.fill();
            }
        }
        // Contrasting red diamond stitch lines
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        for (let k = -256; k < 512; k += 48) {
            ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 256, 256); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(k, 256); ctx.lineTo(k + 256, 0); ctx.stroke();
        }

        const map = new THREE.CanvasTexture(c);
        const bumpMap = new THREE.CanvasTexture(b);
        map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
        map.repeat.set(2, 2);
        bumpMap.repeat.set(2, 2);
        map.colorSpace = THREE.SRGBColorSpace;
        return { map, bumpMap };
    }

    function createBrakeRotorTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, 256, 256);
        const cx = 128, cy = 128;

        // Brushed steel outer disc ring
        const grad = ctx.createRadialGradient(cx, cy, 62, cx, cy, 124);
        grad.addColorStop(0, '#64748b');
        grad.addColorStop(0.3, '#cbd5e1');
        grad.addColorStop(0.7, '#94a3b8');
        grad.addColorStop(1, '#475569');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, 124, 0, Math.PI * 2);
        ctx.arc(cx, cy, 74, 0, Math.PI * 2, true);
        ctx.fill('evenodd');

        // Fine concentric brake wear grooves
        ctx.strokeStyle = 'rgba(30,41,59,0.22)';
        ctx.lineWidth = 1;
        for (let r = 78; r < 121; r += 4) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Cross-drilled ventilation holes
        ctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            for (let j = 0; j < 3; j++) {
                const rad = 84 + j * 14;
                const ang = a + j * 0.085;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 3.6, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.globalCompositeOperation = 'source-over';

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    function createRadiatorTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 256, 128);
        for (let y = 0; y < 128; y += 6) {
            ctx.fillStyle = '#475569';
            ctx.fillRect(0, y, 256, 2);
            ctx.fillStyle = '#334155';
            for (let x = 0; x < 256; x += 6) {
                ctx.fillRect(x, y + 2, 1.5, 4);
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    function createTFTDashTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#060911';
        ctx.fillRect(0, 0, 256, 128);

        // RPM bar
        for (let i = 0; i < 20; i++) {
            ctx.fillStyle = i < 11 ? '#22d3ee' : i < 15 ? '#f59e0b' : '#ef4444';
            ctx.fillRect(18 + i * 11, 18, 8, 16 + (i > 12 ? 4 : 0));
        }
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 52px monospace';
        ctx.fillText('68', 22, 92);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('KM/H', 96, 86);
        ctx.fillStyle = '#f97316';
        ctx.font = 'bold 46px monospace';
        ctx.fillText('3', 194, 92);
        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('SPORT  TC:2  ABS:ON  84C', 20, 116);

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }


    function createContactShadowTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 512;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(128, 256, 18, 128, 256, 122);
        g.addColorStop(0, 'rgba(0,0,0,0.72)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.save();
        ctx.scale(0.85, 1.9);
        ctx.beginPath();
        ctx.arc(150, 135, 120, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return new THREE.CanvasTexture(c);
    }

    function createSportWheel(isFront, tireMats, rotorTex, alloyDark, rimRed, chromeMat, goldMat) {
        const wheelGroup = new THREE.Group();
        const width = isFront ? 0.125 : 0.195;
        const rOuter = WHEEL_RADIUS;
        const rBead = 0.222;

        // Curved sportbike tire profile via LatheGeometry
        const pts = [];
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const ang = (t - 0.5) * Math.PI;
            const px = Math.sin(ang) * (width * 0.52);
            const py = rBead + Math.cos(ang) * (rOuter - rBead);
            pts.push(new THREE.Vector2(py, px));
        }
        const tireGeo = new THREE.LatheGeometry(pts, 40);
        tireGeo.rotateZ(Math.PI / 2); // Align axle along local X
        const tireMat = new THREE.MeshStandardMaterial({
            map: tireMats.map,
            bumpMap: tireMats.bumpMap,
            bumpScale: 0.009,
            roughness: 0.88,
            metalness: 0.05
        });
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.castShadow = true;
        tire.receiveShadow = true;
        wheelGroup.add(tire);

        // Concave alloy wheel barrel
        const rimBarrel = new THREE.Mesh(
            new THREE.CylinderGeometry(rBead, rBead, width * 0.86, 36, 1, true),
            alloyDark
        );
        rimBarrel.rotation.z = Math.PI / 2;
        wheelGroup.add(rimBarrel);

        // Racing red rim pinstripes on both lips
        for (const s of [-1, 1]) {
            const stripe = new THREE.Mesh(
                new THREE.TorusGeometry(rBead - 0.003, 0.006, 8, 40),
                rimRed
            );
            stripe.rotation.y = Math.PI / 2;
            stripe.position.x = s * (width * 0.42);
            wheelGroup.add(stripe);
        }

        // Center wheel hub
        const hub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.068, 0.068, width * 0.96, 20),
            alloyDark
        );
        hub.rotation.z = Math.PI / 2;
        wheelGroup.add(hub);

        // 5 Y-split forged spokes
        const spokeGeo = new THREE.BoxGeometry(0.022, 0.165, 0.019);
        for (let i = 0; i < 5; i++) {
            const baseAngle = (i / 5) * Math.PI * 2;
            for (const offset of [-0.14, 0.14]) {
                const spoke = new THREE.Mesh(spokeGeo, alloyDark);
                const ang = baseAngle + offset * 0.55;
                spoke.position.set(0, Math.sin(ang) * 0.14, Math.cos(ang) * 0.14);
                spoke.rotation.x = -(ang - Math.PI / 2) + offset * 0.72;
                wheelGroup.add(spoke);
            }
        }

        // Floating cross-drilled brake rotors
        const rotorMat = new THREE.MeshStandardMaterial({
            map: rotorTex,
            transparent: true,
            side: THREE.DoubleSide,
            roughness: 0.28,
            metalness: 0.88
        });
        const sides = isFront ? [-1, 1] : [-1];
        const rotorRadius = isFront ? 0.165 : 0.125;
        for (const s of sides) {
            const disc = new THREE.Mesh(new THREE.CircleGeometry(rotorRadius, 36), rotorMat);
            disc.rotation.y = Math.PI / 2;
            disc.position.x = s * (width * 0.56 + 0.012);
            wheelGroup.add(disc);

            // Gold floating inner carrier + bobbins
            const carrier = new THREE.Mesh(new THREE.RingGeometry(0.056, rotorRadius * 0.62, 16), goldMat);
            carrier.rotation.y = Math.PI / 2;
            carrier.position.x = s * (width * 0.56 + 0.012);
            wheelGroup.add(carrier);

            for (let b = 0; b < 8; b++) {
                const a = (b / 8) * Math.PI * 2;
                const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), chromeMat);
                bob.rotation.z = Math.PI / 2;
                bob.position.set(
                    s * (width * 0.56 + 0.012),
                    Math.sin(a) * rotorRadius * 0.62,
                    Math.cos(a) * rotorRadius * 0.62
                );
                wheelGroup.add(bob);
            }
        }

        // Wheel axle nut
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, width * 1.38, 12), chromeMat);
        axle.rotation.z = Math.PI / 2;
        wheelGroup.add(axle);

        return wheelGroup;
    }

    function buildHelicalSpringGeometry(radius, height, turns, tubeRadius) {
        const pts = [];
        const segs = turns * 18;
        for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const ang = t * turns * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(ang) * radius, (t - 0.5) * height, Math.sin(ang) * radius));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        return new THREE.TubeGeometry(curve, segs, tubeRadius, 8, false);
    }

    function makeTubeBetween(pA, pB, radius, mat, radialSegs = 10) {
        const dir = new THREE.Vector3().subVectors(pB, pA);
        const len = dir.length();
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, radialSegs), mat);
        mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(worldUp, dir.normalize());
        mesh.castShadow = true;
        return mesh;
    }

const bikeRoot = new THREE.Group();

    // Soft ground contact shadow directly beneath the tires
    const contactShadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 2.55),
        new THREE.MeshBasicMaterial({
            map: createContactShadowTexture(),
            transparent: true,
            opacity: 0.72,
            depthWrite: false
        })
    );
    contactShadowMesh.rotation.x = -Math.PI / 2;
    contactShadowMesh.position.set(0, 0.006, 0.02);
    bikeRoot.add(contactShadowMesh);

    const bikeLeanGroup = new THREE.Group();
    bikeRoot.add(bikeLeanGroup);

    // Procedural PBR texture sets
    const carbonTex = createCarbonFiberTextures();
    const tireTex = createTireTreadTextures();
    const leatherTex = createLeatherSeatTextures();
    const rotorTex = createBrakeRotorTexture();
    const radTex = createRadiatorTexture();
    const tftTex = createTFTDashTexture();

    // Sun-faded paint, road dust and shallow scratches make each working okada feel used.
    const wearCanvas = document.createElement('canvas');
    wearCanvas.width = wearCanvas.height = 256;
    const wear = wearCanvas.getContext('2d');
    wear.fillStyle = '#9f3331';
    wear.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i++) {
        const x = (i * 73 + i * i * 17) % 256;
        const y = (i * 137 + i * i * 11) % 256;
        wear.fillStyle = i % 5 ? 'rgba(62,43,32,.10)' : 'rgba(202,174,135,.20)';
        wear.fillRect(x, y, 1 + i % 9, 1 + i % 3);
    }
    for (let i = 0; i < 30; i++) {
        const x = (i * 83) % 256, y = (i * 41) % 256;
        wear.strokeStyle = 'rgba(216,199,164,.36)';
        wear.lineWidth = .8;
        wear.beginPath(); wear.moveTo(x, y); wear.lineTo(x + 9 + i % 19, y - 1 - i % 4); wear.stroke();
    }
    const wornPaint = new THREE.CanvasTexture(wearCanvas);
    wornPaint.colorSpace = THREE.SRGBColorSpace;
    // Shared PBR Materials
    const paintRed = new THREE.MeshPhysicalMaterial({
        color: 0xffffff, map: wornPaint,
        roughness: 0.78,
        metalness: 0.12,
        clearcoat: 0.08,
        clearcoatRoughness: 0.75
    });
    const trellisRed = new THREE.MeshStandardMaterial({
        color: 0x8c3934,
        roughness: 0.68,
        metalness: 0.42
    });
    const rimRed = new THREE.MeshStandardMaterial({ color: 0x923f38, roughness: 0.7, metalness: 0.35 });
    const caliperRed = new THREE.MeshStandardMaterial({ color: 0x9c3848, roughness: 0.66, metalness: 0.45 });
    const carbonMat = new THREE.MeshStandardMaterial({
        map: carbonTex.map,
        bumpMap: carbonTex.bumpMap,
        bumpScale: 0.004,
        roughness: 0.34,
        metalness: 0.38
    });
    const seatLeather = new THREE.MeshStandardMaterial({
        map: leatherTex.map,
        bumpMap: leatherTex.bumpMap,
        bumpScale: 0.008,
        roughness: 0.78,
        metalness: 0.08
    });
    const alloyDark = new THREE.MeshStandardMaterial({ color: 0x30302e, roughness: 0.7, metalness: 0.54 });
    const alloySilver = new THREE.MeshStandardMaterial({ color: 0x8d8980, roughness: 0.62, metalness: 0.65 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb1aaa0, roughness: 0.56, metalness: 0.75 });
    const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xc2b29a, roughness: 0.26, metalness: 0.90 });
    const heatBlueMat = new THREE.MeshStandardMaterial({ color: 0x6b7aa8, roughness: 0.22, metalness: 0.92 });
    const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd9a036,
        roughness: 0.24,
        metalness: 0.90,
        side: THREE.DoubleSide
    });
    const ohlinsYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.35 });
    const engineDark = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.58, metalness: 0.62 });
    const bronzeCover = new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.36, metalness: 0.78 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x13161b, roughness: 0.92, metalness: 0.05 });
    const radMat = new THREE.MeshStandardMaterial({ map: radTex, roughness: 0.52, metalness: 0.75 });
    const brakeLightMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.1
    });

    // -----------------------------------------------------------------
    // ENGINE BLOCK, CYLINDERS, SUMP, COVERS & HONEYCOMB RADIATOR
    // -----------------------------------------------------------------
    const engineGroup = new THREE.Group();
    bikeLeanGroup.add(engineGroup);

    const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.38), engineDark);
    crankcase.position.set(0, 0.44, 0.08);
    crankcase.castShadow = true;
    engineGroup.add(crankcase);

    const oilSump = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.30), alloyDark);
    oilSump.position.set(0, 0.29, 0.09);
    oilSump.castShadow = true;
    engineGroup.add(oilSump);

    // V-twin cylinder banks + cam covers
    const frontCyl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.16), engineDark);
    frontCyl.position.set(0, 0.60, 0.21);
    frontCyl.rotation.x = 0.55;
    frontCyl.castShadow = true;
    engineGroup.add(frontCyl);

    const frontValve = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.17), bronzeCover);
    frontValve.position.set(0, 0.69, 0.27);
    frontValve.rotation.x = 0.55;
    engineGroup.add(frontValve);

    const rearCyl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.16), engineDark);
    rearCyl.position.set(0, 0.62, -0.02);
    rearCyl.rotation.x = -0.35;
    rearCyl.castShadow = true;
    engineGroup.add(rearCyl);

    const rearValve = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.17), bronzeCover);
    rearValve.position.set(0, 0.72, -0.055);
    rearValve.rotation.x = -0.35;
    engineGroup.add(rearValve);

    // Clutch cover (right side -X) and stator cover (left side +X)
    for (const [s, r, xOff] of [[-1, 0.095, -0.155], [1, 0.082, 0.15]]) {
        const cov = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.055, 22), bronzeCover);
        cov.rotation.z = Math.PI / 2;
        cov.position.set(xOff, 0.43, s < 0 ? 0.03 : 0.13);
        engineGroup.add(cov);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, 0.006, 8, 22), alloyDark);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(xOff + s * 0.028, 0.43, s < 0 ? 0.03 : 0.13);
        engineGroup.add(ring);
    }

    // Curved aluminum honeycomb radiator behind front wheel
    const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.04), radMat);
    radCore.position.set(0, 0.56, 0.37);
    radCore.rotation.x = 0.24;
    radCore.castShadow = true;
    engineGroup.add(radCore);
    for (const s of [-1, 1]) {
        const tankCap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.052), alloySilver);
        tankCap.position.set(s * 0.17, 0.56, 0.37);
        tankCap.rotation.x = 0.24;
        engineGroup.add(tankCap);
    }

    // -----------------------------------------------------------------
    // TRIANGULATED RED STEEL TRELLIS FRAME & REAR SUBFRAME
    // -----------------------------------------------------------------
    const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.19, 14), trellisRed);
    headTube.position.set(0, 0.85, 0.49);
    headTube.rotation.x = -0.41;
    headTube.castShadow = true;
    bikeLeanGroup.add(headTube);

    for (const s of [-1, 1]) {
        const hTop = new THREE.Vector3(s * 0.04, 0.90, 0.46);
        const hBot = new THREE.Vector3(s * 0.04, 0.79, 0.51);
        const mMidTop = new THREE.Vector3(s * 0.17, 0.80, 0.17);
        const mMidBot = new THREE.Vector3(s * 0.18, 0.67, 0.15);
        const pTop = new THREE.Vector3(s * 0.155, 0.69, -0.14);
        const pBot = new THREE.Vector3(s * 0.155, 0.47, -0.15);
        const subRear = new THREE.Vector3(s * 0.115, 0.87, -0.78);
        const subMid = new THREE.Vector3(s * 0.14, 0.78, -0.42);

        bikeLeanGroup.add(makeTubeBetween(hTop, mMidTop, 0.017, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(hBot, mMidBot, 0.017, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(mMidTop, pTop, 0.017, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(mMidBot, pBot, 0.016, trellisRed));
        // Cross-braces forming trellis triangles
        bikeLeanGroup.add(makeTubeBetween(hTop, mMidBot, 0.013, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(mMidTop, mMidBot, 0.013, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(mMidTop, pBot, 0.013, trellisRed));
        bikeLeanGroup.add(makeTubeBetween(pTop, pBot, 0.019, alloyDark));

        // Cast aluminum pivot plate
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.25, 0.10), alloyDark);
        plate.position.set(s * 0.16, 0.53, -0.16);
        bikeLeanGroup.add(plate);

        // Rear subframe rails
        bikeLeanGroup.add(makeTubeBetween(pTop, subRear, 0.014, alloyDark));
        bikeLeanGroup.add(makeTubeBetween(pBot, subMid, 0.013, alloyDark));
        bikeLeanGroup.add(makeTubeBetween(subMid, subRear, 0.013, alloyDark));
    }

    // -----------------------------------------------------------------
    // SCULPTED BODYWORK (ExtrudeGeometry centered on Z, rotated -PI/2 Y so +X -> +Z!)
    // -----------------------------------------------------------------
    // Sculpted fuel tank
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.18, 0.74);
    tankShape.quadraticCurveTo(-0.04, 0.90, 0.10, 1.00);
    tankShape.quadraticCurveTo(0.26, 1.06, 0.39, 0.98);
    tankShape.quadraticCurveTo(0.45, 0.92, 0.42, 0.79);
    tankShape.lineTo(0.18, 0.73);
    tankShape.closePath();
    const tankGeo = centerExtrudeZ(new THREE.ExtrudeGeometry(tankShape, {
        depth: 0.27,
        bevelEnabled: true,
        bevelThickness: 0.055,
        bevelSize: 0.038,
        bevelSegments: 5,
        curveSegments: 18
    }));
    const tankMesh = new THREE.Mesh(tankGeo, paintRed);
    tankMesh.rotation.y = -Math.PI / 2;
    tankMesh.castShadow = true;
    tankMesh.receiveShadow = true;
    bikeLeanGroup.add(tankMesh);

    // CNC aluminum bolted fuel cap
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.018, 18), alloySilver);
    fuelCap.position.set(0, 1.055, 0.24);
    fuelCap.rotation.x = -0.14;
    bikeLeanGroup.add(fuelCap);

    // Rubber tank knee-grip pads on both flanks
    for (const s of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.105, 0.24), rubberMat);
        pad.position.set(s * 0.195, 0.87, 0.10);
        pad.rotation.set(-0.22, s * 0.08, 0);
        bikeLeanGroup.add(pad);
    }

    // Aggressive side radiator shrouds + MotoGP-style carbon biplane winglets
    const shroudShape = new THREE.Shape();
    shroudShape.moveTo(0.12, 0.66);
    shroudShape.lineTo(0.39, 0.78);
    shroudShape.lineTo(0.45, 0.91);
    shroudShape.lineTo(0.28, 0.84);
    shroudShape.lineTo(0.16, 0.72);
    shroudShape.closePath();
    const shroudGeo = centerExtrudeZ(new THREE.ExtrudeGeometry(shroudShape, {
        depth: 0.025,
        bevelEnabled: true,
        bevelThickness: 0.010,
        bevelSize: 0.008,
        bevelSegments: 2
    }));
    for (const s of [-1, 1]) {
        const shroud = new THREE.Mesh(shroudGeo, paintRed);
        shroud.rotation.y = -Math.PI / 2;
        shroud.position.x = s * 0.195;
        shroud.castShadow = true;
        bikeLeanGroup.add(shroud);

        // Carbon biplane winglet
        const wingMain = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.11), carbonMat);
        wingMain.position.set(s * 0.255, 0.78, 0.35);
        wingMain.rotation.set(0.22, -s * 0.28, -s * 0.18);
        wingMain.castShadow = true;
        bikeLeanGroup.add(wingMain);

        const wingEnd = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.09), carbonMat);
        wingEnd.position.set(s * 0.305, 0.79, 0.35);
        wingEnd.rotation.y = -s * 0.28;
        bikeLeanGroup.add(wingEnd);
    }

    // Sculpted carbon belly pan
    const bellyShape = new THREE.Shape();
    bellyShape.moveTo(-0.18, 0.22);
    bellyShape.lineTo(0.28, 0.23);
    bellyShape.lineTo(0.39, 0.34);
    bellyShape.lineTo(0.25, 0.32);
    bellyShape.lineTo(-0.14, 0.31);
    bellyShape.closePath();
    const bellyGeo = centerExtrudeZ(new THREE.ExtrudeGeometry(bellyShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.012,
        bevelSegments: 2
    }));
    const belly = new THREE.Mesh(bellyGeo, carbonMat);
    belly.rotation.y = -Math.PI / 2;
    belly.castShadow = true;
    bikeLeanGroup.add(belly);

    // Contoured rider leather saddle
    const seatShape = new THREE.Shape();
    seatShape.moveTo(-0.44, 0.77);
    seatShape.quadraticCurveTo(-0.28, 0.795, -0.14, 0.805);
    seatShape.lineTo(-0.12, 0.72);
    seatShape.lineTo(-0.44, 0.72);
    seatShape.closePath();
    const seatGeo = centerExtrudeZ(new THREE.ExtrudeGeometry(seatShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.018,
        bevelSegments: 3
    }));
    const riderSeat = new THREE.Mesh(seatGeo, seatLeather);
    riderSeat.rotation.y = -Math.PI / 2;
    riderSeat.receiveShadow = true;
    bikeLeanGroup.add(riderSeat);

    // Swept tail cowl supporting elevated pillion pad
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.92 - tailExtension, 0.90 + tailExtension * .07);
    tailShape.lineTo(-0.44, 0.84);
    tailShape.lineTo(-0.36, 0.73);
    tailShape.lineTo(-0.62, 0.76);
    tailShape.lineTo(-0.90 - tailExtension, 0.85 + tailExtension * .07);
    tailShape.closePath();
    const tailGeo = centerExtrudeZ(new THREE.ExtrudeGeometry(tailShape, {
        depth: 0.19,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.016,
        bevelSegments: 3
    }));
    const tailCowl = new THREE.Mesh(tailGeo, paintRed);
    tailCowl.rotation.y = -Math.PI / 2;
    tailCowl.castShadow = true;
    bikeLeanGroup.add(tailCowl);

    // Elevated contoured pillion leather pad (2nd rider sits here!)
    const pillionPad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.27), seatLeather);
    pillionPad.position.set(0, 0.89, -0.58);
    pillionPad.rotation.x = 0.06;
    pillionPad.receiveShadow = true;
    pillionPad.castShadow = true;
    bikeLeanGroup.add(pillionPad);
    if (hasThirdSeat) {
        const rearPad = pillionPad.clone();
        rearPad.position.set(THIRD_SEAT[0], THIRD_SEAT[1] - .015, THIRD_SEAT[2]);
        bikeLeanGroup.add(rearPad);
        for (const side of [-1, 1]) {
            const [x, y, z] = THIRD_PEG;
            const mount = new THREE.Vector3(side * .14, .82, THIRD_SEAT[2]);
            const footrest = new THREE.Vector3(side * x, y, z);
            bikeLeanGroup.add(makeTubeBetween(
                new THREE.Vector3(side * .16, .58, -.20), mount, .018, alloyDark
            ));
            bikeLeanGroup.add(makeTubeBetween(mount, footrest, .012, alloySilver));
            bikeLeanGroup.add(makeTubeBetween(
                new THREE.Vector3(side * (x - .05), y, z),
                new THREE.Vector3(side * (x + .04), y, z), .013, alloySilver
            ));
        }
    }

    // Billet rear passenger grab rails flanking pillion pad
    for (const s of [-1, 1]) {
        const grabCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.13, 0.84, -0.45),
            new THREE.Vector3(s * 0.165, 0.89, -0.59),
            new THREE.Vector3(s * 0.145, 0.905, -0.76),
            new THREE.Vector3(s * 0.095, 0.89, -0.82)
        ]);
        const grabRail = new THREE.Mesh(new THREE.TubeGeometry(grabCurve, 16, 0.012, 8, false), alloySilver);
        grabRail.castShadow = true;
        bikeLeanGroup.add(grabRail);
    }

    // Twin boomerang LED tail / brake lights
    for (const s of [-1, 1]) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.018), brakeLightMat);
        led.position.set(s * 0.058, 0.885 + tailExtension * .07, -0.925 - tailExtension);
        led.rotation.z = s * 0.28;
        bikeLeanGroup.add(led);
    }

    // Tail tidy license plate hanger + plate
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.016), alloyDark);
    hanger.position.set(0, 0.77 + tailExtension * .07, -0.92 - tailExtension);
    hanger.rotation.x = 0.56;
    bikeLeanGroup.add(hanger);

    const plateWidth = .22;
    const plateHeight = plateWidth / IGUN_PLATE_ASPECT;
    const plateMesh = new THREE.Mesh(
        new THREE.BoxGeometry(plateWidth, plateHeight, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    plateMesh.position.set(0, 0.69 + tailExtension * .07, -0.985 - tailExtension);
    plateMesh.rotation.x = 0.56;
    bikeLeanGroup.add(plateMesh);

    const plateArt = new THREE.CanvasTexture(drawIgunPlate(plateNumber));
    plateArt.colorSpace = THREE.SRGBColorSpace;
    const plateFace = new THREE.Mesh(
        new THREE.PlaneGeometry(plateWidth, plateHeight),
        new THREE.MeshStandardMaterial({ map: plateArt, alphaTest: .5, roughness: .65 })
    );
    plateFace.rotation.y = Math.PI;
    plateFace.position.z = -.006;
    plateMesh.add(plateFace);

    // -----------------------------------------------------------------
    // HEAT-BLUED TITANIUM EXHAUST HEADERS & HEXAGONAL CARBON MUFFLER
    // -----------------------------------------------------------------
    const frontHeaderCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.07, 0.58, 0.30),
        new THREE.Vector3(-0.11, 0.40, 0.33),
        new THREE.Vector3(-0.11, 0.25, 0.20),
        new THREE.Vector3(-0.13, 0.26, -0.22),
        new THREE.Vector3(-0.20, 0.35, -0.52)
    ]);
    const fHeader = new THREE.Mesh(new THREE.TubeGeometry(frontHeaderCurve, 26, 0.023, 10, false), titaniumMat);
    fHeader.castShadow = true;
    bikeLeanGroup.add(fHeader);

    const heatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 12), heatBlueMat);
    heatBand.position.set(-0.11, 0.33, 0.32);
    heatBand.rotation.x = 0.22;
    bikeLeanGroup.add(heatBand);

    const rearHeaderCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.06, 0.62, -0.11),
        new THREE.Vector3(-0.15, 0.49, -0.18),
        new THREE.Vector3(-0.16, 0.32, -0.28),
        new THREE.Vector3(-0.20, 0.35, -0.52)
    ]);
    const rHeader = new THREE.Mesh(new THREE.TubeGeometry(rearHeaderCurve, 20, 0.021, 10, false), titaniumMat);
    bikeLeanGroup.add(rHeader);

    // Right-side hexagonal carbon fiber slip-on muffler
    const mufflerGroup = new THREE.Group();
    mufflerGroup.position.set(-0.215, 0.415, -0.76);
    mufflerGroup.rotation.x = 0.28;
    bikeLeanGroup.add(mufflerGroup);

    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.48, 6), carbonMat);
    can.rotation.x = Math.PI / 2;
    can.castShadow = true;
    mufflerGroup.add(can);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.050, 0.075, 6), alloyDark);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = -0.27;
    mufflerGroup.add(cap);

    // -----------------------------------------------------------------
    // RIDER REARSETS & PASSENGER CNC FOOTPEG HANGERS
    // -----------------------------------------------------------------
    for (const s of [-1, 1]) {
        // Driver rearset bracket & knurled footpeg
        const pegPos = s > 0 ? BIKE_ANCHORS.leftFootpeg : BIKE_ANCHORS.rightFootpeg;
        bikeLeanGroup.add(makeTubeBetween(
            new THREE.Vector3(s * 0.16, 0.46, -0.17),
            new THREE.Vector3(s * 0.20, pegPos.y, pegPos.z),
            0.011, alloySilver
        ));
        const dPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.095, 10), alloySilver);
        dPeg.rotation.z = Math.PI / 2;
        dPeg.position.set(s * 0.24, pegPos.y, pegPos.z);
        bikeLeanGroup.add(dPeg);

        // Passenger CNC hanger triangle & fold-out peg
        const pPegPos = s > 0 ? BIKE_ANCHORS.pillionLeftFootpeg : BIKE_ANCHORS.pillionRightFootpeg;
        bikeLeanGroup.add(makeTubeBetween(
            new THREE.Vector3(s * 0.145, 0.77, -0.45),
            new THREE.Vector3(s * 0.23, pPegPos.y, pPegPos.z),
            0.010, alloySilver
        ));
        bikeLeanGroup.add(makeTubeBetween(
            new THREE.Vector3(s * 0.145, 0.73, -0.60),
            new THREE.Vector3(s * 0.23, pPegPos.y, pPegPos.z),
            0.009, alloySilver
        ));
        const pPeg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.095, 10), alloySilver);
        pPeg.rotation.z = Math.PI / 2;
        pPeg.position.set(s * 0.28, pPegPos.y, pPegPos.z);
        bikeLeanGroup.add(pPeg);
    }

    // -----------------------------------------------------------------
    // REAR GULL-ARM SWINGARM, SPROCKET/CHAIN, OHLINS SHOCK & REAR WHEEL
    // -----------------------------------------------------------------
    const swingPivotPos = new THREE.Vector3(0, 0.41, -0.18);
    const rearSuspensionPivot = new THREE.Group();
    rearSuspensionPivot.position.copy(swingPivotPos);
    bikeLeanGroup.add(rearSuspensionPivot);

    const rearLocalY = WHEEL_RADIUS - swingPivotPos.y; // -0.095
    const rearLocalZ = REAR_AXLE_Z - swingPivotPos.z;  // -0.54

    for (const s of [-1, 1]) {
        const arm = makeTubeBetween(
            new THREE.Vector3(s * 0.135, 0.0, 0.0),
            new THREE.Vector3(s * 0.145, rearLocalY, rearLocalZ),
            0.028, alloyDark, 6
        );
        arm.scale.set(0.65, 1.0, 1.25);
        rearSuspensionPivot.add(arm);
    }
    const crossBrace = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.12), alloyDark);
    crossBrace.position.set(0, -0.02, -0.16);
    rearSuspensionPivot.add(crossBrace);

    // Rear wheel assembly
    const rearWheelGroup = createSportWheel(false, tireTex, rotorTex, alloyDark, rimRed, chromeMat, goldMat);
    rearWheelGroup.position.set(0, rearLocalY, rearLocalZ);
    rearSuspensionPivot.add(rearWheelGroup);

    // Rear left-side (+X) toothed sprocket & drive chain
    const rearSprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.012, 24), alloySilver);
    rearSprocket.rotation.z = Math.PI / 2;
    rearSprocket.position.set(0.118, rearLocalY, rearLocalZ);
    rearSuspensionPivot.add(rearSprocket);

    rearSuspensionPivot.add(makeTubeBetween(
        new THREE.Vector3(0.118, 0.06, 0.0),
        new THREE.Vector3(0.118, rearLocalY + 0.108, rearLocalZ),
        0.0085, goldMat, 6
    ));
    rearSuspensionPivot.add(makeTubeBetween(
        new THREE.Vector3(0.118, -0.03, 0.0),
        new THREE.Vector3(0.118, rearLocalY - 0.108, rearLocalZ),
        0.0085, goldMat, 6
    ));

    // Rear brake caliper (-X side)
    const rCal = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.085), caliperRed);
    rCal.position.set(-0.118, rearLocalY + 0.10, rearLocalZ + 0.08);
    rearSuspensionPivot.add(rCal);

    // Carbon fiber rear tire hugger
    const hugGeo = new THREE.CylinderGeometry(WHEEL_RADIUS + 0.028, WHEEL_RADIUS + 0.028, 0.21, 20, 1, true, Math.PI * 0.25, Math.PI * 0.48);
    hugGeo.rotateZ(Math.PI / 2);
    const rearHuggerMesh = new THREE.Mesh(hugGeo, carbonMat);
    rearHuggerMesh.material.side = THREE.DoubleSide;
    rearHuggerMesh.position.set(0, rearLocalY, rearLocalZ);
    rearSuspensionPivot.add(rearHuggerMesh);

    // Ohlins-style mono-shock with true helical coil spring & piggyback reservoir
    const shockGroup = new THREE.Group();
    shockGroup.position.set(0, 0.56, -0.32);
    shockGroup.rotation.x = 0.62;
    bikeLeanGroup.add(shockGroup);

    const shockShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.28, 12), chromeMat);
    shockGroup.add(shockShaft);

    const springGeo = buildHelicalSpringGeometry(0.036, 0.20, 7, 0.0085);
    const shockSpringMesh = new THREE.Mesh(springGeo, ohlinsYellow);
    shockSpringMesh.castShadow = true;
    shockGroup.add(shockSpringMesh);

    const reservoir = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.095, 14), goldMat);
    reservoir.position.set(0.055, 0.08, -0.025);
    shockGroup.add(reservoir);

    // -----------------------------------------------------------------
    // RAKED STEERING HEAD, GOLD USD FORKS & TELESCOPING FRONT WHEEL
    // -----------------------------------------------------------------
    const steerPos = new THREE.Vector3(0, 0.85, 0.49);
    const rakeAngle = 0.41;
    const forkLen = Math.hypot(steerPos.y - WHEEL_RADIUS, FRONT_AXLE_Z - steerPos.z);

    const steeringPivot = new THREE.Group();
    steeringPivot.position.copy(steerPos);
    steeringPivot.rotation.x = -rakeAngle;
    bikeLeanGroup.add(steeringPivot);

    const steeringGroup = new THREE.Group();
    steeringPivot.add(steeringGroup);

    // Upper & lower CNC triple clamps
    for (const cy of [0.075, -0.075]) {
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.09), alloyDark);
        clamp.position.set(0, cy, 0);
        clamp.castShadow = true;
        steeringGroup.add(clamp);
    }

    // Outer gold USD fork tubes (fixed to triple clamps)
    for (const s of [-1, 1]) {
        const outerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.36, 16), goldMat);
        outerTube.position.set(s * 0.105, -0.08, 0);
        outerTube.castShadow = true;
        steeringGroup.add(outerTube);
    }

    // Telescoping unsprung front end (slides straight up into gold tubes over road bumps!)
    const frontUnsprungGroup = new THREE.Group();
    steeringGroup.add(frontUnsprungGroup);

    for (const s of [-1, 1]) {
        // Inner chrome fork stanchions
        const innerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.38, 16), chromeMat);
        innerTube.position.set(s * 0.105, -forkLen + 0.19, 0);
        innerTube.castShadow = true;
        frontUnsprungGroup.add(innerTube);

        // Fork bottom axle foot
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.072, 0.068), alloyDark);
        foot.position.set(s * 0.105, -forkLen, 0);
        frontUnsprungGroup.add(foot);

        // Radial Brembo-style red brake calipers
        const cal = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.062), caliperRed);
        cal.position.set(s * 0.082, -forkLen + 0.065, -0.115);
        cal.rotation.x = 0.52;
        frontUnsprungGroup.add(cal);
    }

    // Front wheel assembly
    const frontWheelGroup = createSportWheel(true, tireTex, rotorTex, alloyDark, rimRed, chromeMat, goldMat);
    frontWheelGroup.position.set(0, -forkLen, 0);
    frontUnsprungGroup.add(frontWheelGroup);

    // Sculpted red front fender hugging front tire
    const fenderGeo = new THREE.CylinderGeometry(WHEEL_RADIUS + 0.024, WHEEL_RADIUS + 0.024, 0.155, 22, 1, true, Math.PI * 0.22, Math.PI * 0.58);
    fenderGeo.rotateZ(Math.PI / 2);
    const fFender = new THREE.Mesh(fenderGeo, paintRed);
    fFender.material.side = THREE.DoubleSide;
    fFender.position.set(0, -forkLen, 0);
    fFender.rotation.x = rakeAngle; // Counter rake so fender sits horizontal over ground
    fFender.castShadow = true;
    frontUnsprungGroup.add(fFender);

    // Clean streetfighter front cowl (no circular projector eyes or DRL brow strips)
    const maskGroup = new THREE.Group();
    maskGroup.position.set(0, -0.02, 0.145);
    maskGroup.rotation.x = rakeAngle; // Counter rake so mask faces horizontally forward
    steeringGroup.add(maskGroup);

    const maskBody = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.18), paintRed);
    maskBody.castShadow = true;
    maskGroup.add(maskBody);

    const maskFace = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.03), alloyDark);
    maskFace.position.set(0, -0.01, 0.092);
    maskGroup.add(maskFace);

    // Tinted flyscreen + high-detail TFT cockpit screen
    const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.14, 0.015),
        new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, transparent: true, opacity: 0.72 })
    );
    screen.position.set(0, 0.135, 0.055);
    screen.rotation.x = -0.46;
    maskGroup.add(screen);

    const tftFrame = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.082, 0.018), alloyDark);
    tftFrame.position.set(0, 0.095, -0.03);
    tftFrame.rotation.x = -0.78;
    maskGroup.add(tftFrame);

    const tftDisplay = new THREE.Mesh(
        new THREE.PlaneGeometry(0.13, 0.068),
        new THREE.MeshBasicMaterial({ map: tftTex })
    );
    tftDisplay.position.set(0, 0.098, -0.041);
    tftDisplay.rotation.set(-0.78, Math.PI, 0);
    maskGroup.add(tftDisplay);

    // Swept streetfighter handlebars, switchgear, levers, mirrors & live IK grip anchors
    for (const s of [-1, 1]) {
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.09, 10), alloyDark);
        riser.position.set(s * 0.06, 0.105, -0.02);
        steeringGroup.add(riser);
    }

    const barCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.39, 0.185, -0.175),
        new THREE.Vector3(-0.22, 0.17, -0.09),
        new THREE.Vector3(-0.08, 0.15, -0.02),
        new THREE.Vector3(0.08, 0.15, -0.02),
        new THREE.Vector3(0.22, 0.17, -0.09),
        new THREE.Vector3(0.39, 0.185, -0.175)
    ]);
    const barMesh = new THREE.Mesh(new THREE.TubeGeometry(barCurve, 24, 0.015, 10, false), alloyDark);
    barMesh.castShadow = true;
    steeringGroup.add(barMesh);

    for (const s of [-1, 1]) {
        // Rubber grip sleeve
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.125, 14), rubberMat);
        grip.position.set(s * 0.34, 0.18, -0.152);
        grip.rotation.set(0, -s * 0.42, Math.PI / 2 - s * 0.10);
        steeringGroup.add(grip);

        // Switchgear pod
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.048), alloyDark);
        pod.position.set(s * 0.255, 0.172, -0.108);
        steeringGroup.add(pod);

        // Brake / clutch lever
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.016), alloySilver);
        lever.position.set(s * 0.32, 0.175, -0.095);
        lever.rotation.y = s * 0.34;
        steeringGroup.add(lever);

        // Oversized angled mirror stalk + reflective rearview mirror
        const stalkBase = new THREE.Vector3(s * 0.385, 0.185, -0.165);
        const stalkElbow = new THREE.Vector3(s * 0.455, 0.275, -0.155);
        const mirrorCenter = new THREE.Vector3(s * 0.495, 0.355, -0.135);

        const stalkClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.024, 12), alloyDark);
        stalkClamp.rotation.z = Math.PI / 2;
        stalkClamp.position.copy(stalkBase);
        steeringGroup.add(stalkClamp);

        steeringGroup.add(makeTubeBetween(stalkBase, stalkElbow, 0.010, alloyDark, 10));
        steeringGroup.add(makeTubeBetween(stalkElbow, mirrorCenter, 0.009, alloyDark, 10));

        const mirrorPivotBall = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), chromeMat);
        mirrorPivotBall.position.copy(mirrorCenter).add(new THREE.Vector3(0, -0.004, 0.02));
        steeringGroup.add(mirrorPivotBall);

        // Mirror housing group (cancels fork rake X first, then angles inward toward the rider)
        const mirrorHead = new THREE.Group();
        mirrorHead.position.copy(mirrorCenter);
        mirrorHead.rotation.x = rakeAngle - 0.04;
        mirrorHead.rotation.y = s * 0.24;
        steeringGroup.add(mirrorHead);

        // Sculpted aerodynamic red outer backshell
        const shellGeo = new THREE.SphereGeometry(0.088, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
        shellGeo.rotateX(Math.PI / 2);
        shellGeo.scale(1.38, 0.88, 0.42);
        const mShell = new THREE.Mesh(shellGeo, paintRed);
        mShell.castShadow = true;
        mirrorHead.add(mShell);

        // Dark inner backing plate behind glass
        const backGeo = new THREE.CircleGeometry(0.086, 32);
        backGeo.scale(1.38, 0.88, 1.0);
        const mBack = new THREE.Mesh(backGeo, alloyDark);
        mBack.rotation.y = Math.PI;
        mBack.position.z = -0.001;
        mirrorHead.add(mBack);

        // Polished chrome bezel rim framing the enlarged mirror
        const bezelGeo = new THREE.TorusGeometry(0.086, 0.0075, 12, 36);
        bezelGeo.scale(1.38, 0.88, 1.0);
        const mBezel = new THREE.Mesh(bezelGeo, chromeMat);
        mBezel.position.z = -0.003;
        mirrorHead.add(mBezel);

        // Reflective mirror glass facing the rider (-Z)
        const glassGeo = new THREE.CircleGeometry(0.083, 36);
        glassGeo.scale(1.38, 0.88, 1.0);
        const mirrorGlass = new THREE.Mesh(glassGeo, chromeMat);
        mirrorGlass.rotation.y = Math.PI;
        mirrorGlass.position.z = -0.005;
        mirrorHead.add(mirrorGlass);
    }

    // Brake fluid reservoir cup on right handlebar (-X)
    const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.016, 0.038, 12),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3, transparent: true, opacity: 0.85 })
    );
    cup.position.set(-0.22, 0.22, -0.06);
    steeringGroup.add(cup);

    // Live IK grip anchors mounted directly onto the rubber grips
    const leftGripAnchor = new THREE.Object3D();
    leftGripAnchor.position.set(0.34, 0.195, -0.152);
    steeringGroup.add(leftGripAnchor);

    const rightGripAnchor = new THREE.Object3D();
    rightGripAnchor.position.set(-0.34, 0.195, -0.152);
    steeringGroup.add(rightGripAnchor);

    bikeRoot.updateMatrixWorld(true);
    return { root: bikeRoot, wheels: [frontWheelGroup, rearWheelGroup],
        grip: leftGripAnchor.getWorldPosition(new THREE.Vector3()).toArray() };
}
