// Lightweight, physically-inspired procedural footstep & impact synthesizer.
// Pre-bakes tiny round-robin AudioBuffers lazily per (material, pressureTier) so playback
// uses a single AudioBufferSourceNode with zero ongoing DSP CPU or audio file downloads.

const VARIANTS_PER_KEY = 4;

const MATERIAL_PROFILES = {
    // Checkerboard stone/marble tile & asphalt street: crisp ceramic heel click + solid masonry thud.
    ground: {
        duration: 0.16,
        edgeHz: 6200,
        midHz: 1450,
        lowHz: 320,
        bassHz: 90,
        edgeGain: 1.0,
        midGain: 0.92,
        lowGain: 1.25,
        edgeDecay: 480,
        midDecay: 155,
        lowDecay: 72,
        modes: [
            { f: 185, amp: 0.05, decay: 92, bend: 0 },
            { f: 420, amp: 0.03, decay: 130, bend: 0 },
        ],
        thudHz: 86,
        thudAmp: 0.22,
        thudDecay: 56,
        scuffHz: 3200,
        scuffAmp: 0.24,
    },
    // Danfo minibus hollow stamped-steel roof: metallic heel tap + unmistakable hollow panel drum + oil-can bend.
    bus: {
        duration: 0.22,
        edgeHz: 4600,
        midHz: 1650,
        lowHz: 360,
        bassHz: 95,
        edgeGain: 0.78,
        midGain: 0.85,
        lowGain: 0.95,
        edgeDecay: 360,
        midDecay: 115,
        lowDecay: 52,
        modes: [
            { f: 116, amp: 0.44, decay: 26, bend: -16 },
            { f: 264, amp: 0.24, decay: 38, bend: -10 },
            { f: 448, amp: 0.14, decay: 58, bend: 0 },
            { f: 820, amp: 0.06, decay: 85, bend: 0 },
        ],
        thudHz: 78,
        thudAmp: 0.34,
        thudDecay: 32,
        scuffHz: 2400,
        scuffAmp: 0.20,
    },
    // Keke Napep taut vinyl/tarpaulin canopy over tubular steel: damped drum thump + rubbery tap + faint frame ping.
    keke: {
        duration: 0.19,
        edgeHz: 2400,
        midHz: 980,
        lowHz: 280,
        bassHz: 85,
        edgeGain: 0.34,
        midGain: 0.78,
        lowGain: 1.35,
        edgeDecay: 290,
        midDecay: 115,
        lowDecay: 48,
        modes: [
            { f: 154, amp: 0.40, decay: 34, bend: -22 },
            { f: 298, amp: 0.16, decay: 56, bend: -12 },
            { f: 645, amp: 0.06, decay: 78, bend: 0 },
        ],
        thudHz: 108,
        thudAmp: 0.30,
        thudDecay: 38,
        scuffHz: 2100,
        scuffAmp: 0.34,
    },
    // Vehicle side tread / rear steel bumper during ascending & descending: stiff heavy-gauge metal clank.
    step: {
        duration: 0.16,
        edgeHz: 3900,
        midHz: 1380,
        lowHz: 390,
        bassHz: 110,
        edgeGain: 0.88,
        midGain: 1.05,
        lowGain: 0.85,
        edgeDecay: 410,
        midDecay: 145,
        lowDecay: 74,
        modes: [
            { f: 248, amp: 0.28, decay: 46, bend: -6 },
            { f: 545, amp: 0.18, decay: 64, bend: 0 },
            { f: 1120, amp: 0.08, decay: 95, bend: 0 },
        ],
        thudHz: 115,
        thudAmp: 0.18,
        thudDecay: 58,
        scuffHz: 2800,
        scuffAmp: 0.26,
    },
    // Roof cargo (cash bundles / luggage): dense muffled paper/fabric thump + soft rustle, no harsh click.
    cargo: {
        duration: 0.15,
        edgeHz: 2600,
        midHz: 780,
        lowHz: 240,
        bassHz: 75,
        edgeGain: 0.24,
        midGain: 0.65,
        lowGain: 1.45,
        edgeDecay: 240,
        midDecay: 110,
        lowDecay: 58,
        modes: [
            { f: 132, amp: 0.22, decay: 52, bend: -8 },
            { f: 245, amp: 0.08, decay: 76, bend: 0 },
        ],
        thudHz: 94,
        thudAmp: 0.34,
        thudDecay: 50,
        scuffHz: 2300,
        scuffAmp: 0.40,
    },
    // Corrugated zinc/iron house & stall roofs: bright tinny modal clatter + springy rattle.
    tin_roof: {
        duration: 0.22,
        edgeHz: 5600,
        midHz: 1950,
        lowHz: 420,
        bassHz: 105,
        edgeGain: 0.92,
        midGain: 0.95,
        lowGain: 0.85,
        edgeDecay: 340,
        midDecay: 105,
        lowDecay: 50,
        modes: [
            { f: 308, amp: 0.30, decay: 30, bend: -12 },
            { f: 684, amp: 0.22, decay: 44, bend: 0 },
            { f: 1315, amp: 0.12, decay: 68, bend: 0 },
        ],
        thudHz: 96,
        thudAmp: 0.22,
        thudDecay: 42,
        scuffHz: 3400,
        scuffAmp: 0.22,
    },
};

function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
}

export function resolveFootstepProfile(options = {}) {
    const rawMaterial = typeof options?.material === 'string' ? options.material : 'ground';
    const material = MATERIAL_PROFILES[rawMaterial] ? rawMaterial : 'ground';
    const action = typeof options?.action === 'string' ? options.action : 'walk';
    const defaultPressure = action === 'run' ? 0.82
        : action === 'land' ? 0.92
        : action === 'jump' ? 0.56
        : action === 'descend' ? 0.62
        : action === 'ascend' ? 0.52
        : 0.50;
    const pressure = clamp(Number.isFinite(options?.pressure) ? options.pressure : defaultPressure, 0.22, 1.4);
    let tier;
    if (action === 'jump') {
        tier = 'push';
    } else if (pressure >= 0.86 || (action === 'land' && pressure >= 0.78)) {
        tier = 'heavy';
    } else if (pressure >= 0.60 || action === 'run') {
        tier = 'medium';
    } else {
        tier = 'light';
    }
    return {
        material,
        action,
        pressure,
        tier,
        twoFoot: Boolean(options?.twoFoot),
        quadruped: options?.variant === 'Q',
    };
}

export function createHeelClick() {
    const bufferBanks = new Map();
    let stepIndex = 0;

    function synthesizeBuffer(audioCtx, rate, material, tier, variantSeed) {
        const spec = MATERIAL_PROFILES[material] || MATERIAL_PROFILES.ground;
        const isPush = tier === 'push';
        const isHeavy = tier === 'heavy';
        const isMedium = tier === 'medium';

        // Keep ground walk compact & crisp (160ms, fast decay); allow resonant roofs slightly more tail.
        const duration = isPush
            ? Math.min(0.12, spec.duration * 0.68)
            : (isHeavy ? Math.min(0.25, spec.duration * 1.12) : spec.duration);
        const frameCount = Math.max(64, Math.ceil(rate * duration));
        const buffer = audioCtx.createBuffer(1, frameCount, rate);
        const samples = buffer.getChannelData(0);

        const smoothing = hz => 1 - Math.exp(-2 * Math.PI * Math.min(hz, rate * 0.45) / rate);
        // Subtle per-variant micro-detuning so round-robin hits feel organic and never mechanical.
        const detune = 0.965 + ((variantSeed * 0.023) % 0.07);
        const hardness = isPush ? 0.72 : isHeavy ? 1.16 : isMedium ? 1.04 : 0.96;

        const high = smoothing(spec.edgeHz * hardness * detune);
        const mid = smoothing(spec.midHz * hardness * detune);
        const low = smoothing(spec.lowHz * detune);
        const bass = smoothing(spec.bassHz);
        const scuff = smoothing(spec.scuffHz * detune);

        // Deterministic-feeling per-mode phase/detune jitter per variant.
        const modes = spec.modes.map((m, idx) => ({
            f: m.f * (0.97 + ((variantSeed * 17 + idx * 11) % 7) * 0.01),
            amp: m.amp * (isPush ? 0.45 : isHeavy ? 1.42 : isMedium ? 1.12 : 0.85),
            decay: m.decay * (isPush ? 1.45 : isHeavy ? 0.84 : 1.0),
            bend: m.bend * (isHeavy ? 1.35 : isPush ? 0.55 : 0.9),
            phase: 0,
        }));

        const thudScale = isPush ? 0.25 : isHeavy ? 1.55 : isMedium ? 0.92 : 0.42;
        const clickScale = isPush ? 0.36 : isHeavy ? 1.12 : isMedium ? 1.02 : 0.95;
        const baseVol = isPush ? 0.34 : isHeavy ? 0.46 : isMedium ? 0.44 : 0.43;
        const thudFreq = spec.thudHz * (isHeavy ? 0.90 : 1.0) * detune;
        const thudDecay = spec.thudDecay * (isHeavy ? 0.82 : 1.08);
        const scuffGain = spec.scuffAmp * (isPush ? 1.35 : isHeavy ? 0.65 : isMedium ? 0.45 : 0.16);

        let edge = 0, wood = 0, floor = 0, rumble = 0, friction = 0;
        let thudPhase = 0;
        const twoPi = 2 * Math.PI;
        const invRate = 1 / rate;

        for (let i = 0; i < frameCount; i++) {
            const t = i * invRate;
            const noise = Math.random() * 2 - 1;
            edge += high * (noise - edge);
            wood += mid * (noise - wood);
            floor += low * (noise - floor);
            rumble += bass * (noise - rumble);
            friction += scuff * (noise - friction);

            // Push-off uses a short rising-then-falling sole-scrape envelope; impacts start instantaneously.
            let impact;
            if (isPush) {
                const pushEnv = Math.sin(Math.min(1, t / 0.022) * Math.PI * 0.5) * Math.exp(-52 * t);
                const toeTap = Math.exp(-260 * Math.max(0, t - 0.008));
                impact =
                    (friction - floor) * scuffGain * pushEnv +
                    (edge - wood) * spec.edgeGain * 0.38 * toeTap +
                    (wood - floor) * spec.midGain * 0.55 * Math.exp(-135 * t);
            } else {
                impact = clickScale * (
                    (edge - wood) * spec.edgeGain * hardness * Math.exp(-spec.edgeDecay * t) +
                    (wood - floor) * spec.midGain * Math.exp(-spec.midDecay * t) +
                    (floor - rumble) * spec.lowGain * Math.exp(-spec.lowDecay * t)
                ) + (friction - wood) * scuffGain * Math.exp(-190 * t);
            }

            // Surface modal resonance (hollow steel drum, taut vinyl canopy, steel bar, tin roof).
            let modal = 0;
            for (let m = 0; m < modes.length; m++) {
                const mode = modes[m];
                const instFreq = Math.max(40, mode.f + mode.bend * Math.exp(-32 * t));
                mode.phase += twoPi * instFreq * invRate;
                modal += mode.amp * Math.sin(mode.phase) * Math.exp(-mode.decay * t);
            }

            // Pressure-weighted low-frequency body thud (drops off fast on light walks, punches on heavy landings).
            const instThud = Math.max(38, thudFreq * (1 + (isHeavy ? 0.32 : 0.16) * Math.exp(-70 * t)));
            thudPhase += twoPi * instThud * invRate;
            const thud = spec.thudAmp * thudScale * Math.sin(thudPhase) * Math.exp(-thudDecay * t);

            // Soft saturation keeps loud landings punchy and realistic without digital clipping.
            const raw = baseVol * (impact + modal + thud);
            samples[i] = raw / (1 + Math.abs(raw) * 0.35);
        }
        return buffer;
    }

    function getBuffer(audioCtx, material, tier, slot) {
        const key = `${material}:${tier}`;
        let bank = bufferBanks.get(key);
        if (!bank) {
            bank = new Array(VARIANTS_PER_KEY);
            bufferBanks.set(key, bank);
        }
        return (bank[slot] ??= synthesizeBuffer(audioCtx, audioCtx.sampleRate, material, tier, slot));
    }

    function triggerOnce(audioCtx, masterGainNode, trackSceneAudioNode, buffer, gainValue, playbackRate, startOffset = 0) {
        const strike = trackSceneAudioNode(audioCtx.createBufferSource());
        strike.buffer = buffer;
        strike.playbackRate.value = playbackRate;
        if (gainValue !== 1 && Number.isFinite(gainValue) && gainValue > 0 && typeof audioCtx.createGain === 'function') {
            const boost = audioCtx.createGain();
            boost.gain.value = gainValue;
            strike.connect(boost);
            boost.connect(masterGainNode);
            strike.onended = () => {
                try { strike.disconnect(); boost.disconnect(); } catch {}
            };
        } else {
            strike.connect(masterGainNode);
        }
        if (startOffset > 0 && Number.isFinite(audioCtx.currentTime)) {
            strike.start(audioCtx.currentTime + startOffset);
        } else {
            strike.start();
        }
    }

    return function play(audioCtx, masterGainNode, trackSceneAudioNode = node => node, gainMultiplier = 1, options = null) {
        if (audioCtx?.state !== 'running' || !masterGainNode || !(gainMultiplier > 0)) return;
        const resolved = resolveFootstepProfile(options || {});
        const footParity = stepIndex % 2;
        const slot = stepIndex % VARIANTS_PER_KEY;
        stepIndex = (stepIndex + 1) % (VARIANTS_PER_KEY * 2);

        const buffer = getBuffer(audioCtx, resolved.material, resolved.tier, slot);
        // Pressure scales loudness smoothly while keeping default ground walk at 1.0x reference gain.
        const pressureGain = resolved.action === 'jump'
            ? clamp(0.46 + resolved.pressure * 0.48, 0.45, 0.92)
            : clamp(0.56 + resolved.pressure * 0.88, 0.48, 1.55);
        const totalGain = options ? gainMultiplier * pressureGain : gainMultiplier;

        // Subtle left/right foot alternation + heavier pressure lowers pitch slightly for realistic weight.
        const parityShift = footParity ? 0.975 : 1.02;
        const pressurePitch = 1.03 - clamp(resolved.pressure, 0.25, 1.35) * 0.065;
        const variantPitch = resolved.quadruped ? 0.88 : 1.0;
        const playbackRate = clamp(parityShift * pressurePitch * variantPitch + (Math.random() - 0.5) * 0.028, 0.72, 1.24);

        triggerOnce(audioCtx, masterGainNode, trackSceneAudioNode, buffer, totalGain, playbackRate, 0);

        // Two-foot landings schedule a tight second-foot settle on the Web Audio clock for authentic weight.
        if (resolved.twoFoot && resolved.action === 'land') {
            const secondSlot = (slot + 1) % VARIANTS_PER_KEY;
            const secondTier = resolved.tier === 'heavy' ? 'medium' : 'light';
            const secondBuffer = getBuffer(audioCtx, resolved.material, secondTier, secondSlot);
            const secondDelay = 0.020 + Math.random() * 0.012;
            const secondRate = clamp((footParity ? 1.025 : 0.97) * pressurePitch * variantPitch, 0.72, 1.24);
            triggerOnce(audioCtx, masterGainNode, trackSceneAudioNode, secondBuffer, totalGain * 0.68, secondRate, secondDelay);
        }
    };
}
