// ============================================
// GLOBAL VARIABLES
// ============================================

let scene, camera, renderer, particles;
let particleGeometry, particleMaterial, particleSystem;
let hands, videoElement, canvasElement, canvasCtx;
let handLandmarks = null;
let gestureData = {
    handDetected: false,
    handDistance: 0,
    handOpenness: 0,
    palmCenter: { x: 0, y: 0, z: 0 }
};

const PARTICLE_COUNT = 3000;
let particlePositions = [];
let particleVelocities = [];
let particleColors = [];
let targetExpansion = 1.0;
let currentExpansion = 1.0;
let colorHue = 190;
let targetColorHue = 190;

// FPS Counter
let lastTime = performance.now();
let frameCount = 0;
let fps = 60;

// UI and rendering state
let simulationPaused = false;
let paletteBaseHue = 190;
let paletteHueSpread = 95;
let frameSampleTime = performance.now();
let frameSampleCount = 0;
let cameraAvailable = false;

// ============================================
// INITIALIZATION
// ============================================

async function init() {
    try {
        initThreeJS();
    } catch (error) {
        console.error('WebGL initialization failed:', error);
        window.ParticleUI?.setStatus('error', 'RENDERER UNAVAILABLE');
        window.ParticleUI?.setLoadingMessage('This browser could not initialize WebGL. Try a browser with hardware acceleration enabled.');
        window.ParticleUI?.hideLoading();
        return;
    }

    window.ParticleUI?.setLoadingMessage('Opening your camera and preparing gesture tracking…');
    let cameraReady = false;
    try {
        cameraReady = await initHandTracking();
    } catch (error) {
        console.error('Hand tracking initialization failed:', error);
        window.ParticleUI?.setCameraStatus('unavailable', 'Hand tracking could not be initialized');
    }

    animate();
    window.ParticleUI?.setStatus(cameraReady ? 'active' : 'warning', cameraReady ? 'SYSTEM READY' : 'CAMERA NOT CONNECTED');
    if (!cameraReady) {
        window.ParticleUI?.toast('Camera unavailable. The particle field is still running.');
        const hint = document.getElementById('stageHint');
        if (hint) hint.textContent = 'Enable camera access to control the particle field';
    }
    window.setTimeout(() => window.ParticleUI?.hideLoading(), 500);
}

// ============================================
// THREE.JS SETUP
// ============================================

function initThreeJS() {
    // Scene
    scene = new THREE.Scene();

    // Camera
    const stageSize = getStageDimensions();
    camera = new THREE.PerspectiveCamera(
        75,
        stageSize.width / stageSize.height,
        0.1,
        1000
    );
    camera.position.z = 400;

    // Renderer
    const canvas = document.getElementById('particleCanvas');
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stageSize.width, stageSize.height, false);
    renderer.setClearColor(0x000000, 0);

    // Create particle system
    createParticleSystem();



    // Keep the renderer sized to its stage across viewport and layout changes.
    window.addEventListener('resize', onWindowResize);
    const stage = canvas.closest('.canvas-stage');
    if (stage && 'ResizeObserver' in window) {
        const observer = new ResizeObserver(onWindowResize);
        observer.observe(stage);
    }
}

function createParticleSystem() {
    particleGeometry = new THREE.BufferGeometry();

    // Initialize particle data
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Random positions in a sphere
        const radius = Math.random() * 200 + 50;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;

        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = radius * Math.cos(phi);

        // Store initial positions
        particlePositions.push({
            x: positions[i * 3],
            y: positions[i * 3 + 1],
            z: positions[i * 3 + 2]
        });

        // Initialize velocities
        particleVelocities.push({ x: 0, y: 0, z: 0 });

        // Initial color (blue-purple)
        const color = new THREE.Color();
        color.setHSL(colorHue / 360, 0.8, 0.6);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;

        particleColors.push({ h: colorHue, s: 0.8, l: 0.6 });

        // Random sizes
        sizes[i] = Math.random() * 2 + 1;
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Particle material with vertex colors
    particleMaterial = new THREE.PointsMaterial({
        size: 3,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.8,
        sizeAttenuation: true
    });

    particleSystem = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particleSystem);
}

// ============================================
// HAND TRACKING SETUP
// ============================================

async function initHandTracking() {
    videoElement = document.getElementById('cameraFeed');
    canvasElement = document.getElementById('handCanvas');
    canvasCtx = canvasElement.getContext('2d');

    // Initialize MediaPipe Hands
    hands = new Hands({
        locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }
    });

    hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.7
    });

    hands.onResults(onHandResults);

    // Setup camera
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 }
        });

        videoElement.srcObject = stream;
        videoElement.muted = true;
        await videoElement.play();
        cameraAvailable = true;
        stream.getVideoTracks().forEach((track) => {
            track.addEventListener('ended', () => {
                cameraAvailable = false;
                gestureData.handDetected = false;
                window.ParticleUI?.setCameraStatus('unavailable', 'Camera stream ended');
                window.ParticleUI?.setStatus('warning', 'CAMERA DISCONNECTED');
            }, { once: true });
        });
        window.ParticleUI?.setCameraStatus('connected', 'Camera connected · local processing');

        // Start processing video frames only after a live stream is available.
        processVideoFrame();
        return true;

    } catch (error) {
        cameraAvailable = false;
        const activeStream = videoElement && videoElement.srcObject;
        if (activeStream && typeof activeStream.getTracks === 'function') {
            activeStream.getTracks().forEach((track) => track.stop());
            videoElement.srcObject = null;
        }
        console.error('Camera access denied:', error);
        const message = error && error.name === 'NotAllowedError'
            ? 'Camera permission was denied'
            : 'Camera unavailable · check your device';
        window.ParticleUI?.setCameraStatus('permission', message);
        return false;
    }
}

async function processVideoFrame() {
    if (!cameraAvailable || !videoElement || !hands) return;

    try {
        if (videoElement.readyState === videoElement.HAVE_ENOUGH_DATA &&
            videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
            if (canvasElement.width !== videoElement.videoWidth) {
                canvasElement.width = videoElement.videoWidth;
            }
            if (canvasElement.height !== videoElement.videoHeight) {
                canvasElement.height = videoElement.videoHeight;
            }
            await hands.send({ image: videoElement });
        }
    } catch (error) {
        console.error('Hand tracking frame failed:', error);
        window.ParticleUI?.setStatus('warning', 'TRACKING RETRYING');
    } finally {
        if (cameraAvailable) requestAnimationFrame(processVideoFrame);
    }
}

// ============================================
// HAND TRACKING RESULTS
// ============================================

function onHandResults(results) {
    // Clear canvas
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    const detectedHands = results.multiHandLandmarks ? results.multiHandLandmarks.length : 0;
    window.ParticleUI?.updateMetrics({ hands: detectedHands });
    const hint = document.getElementById('stageHint');
    if (hint) {
        hint.classList.toggle('is-hidden', detectedHands > 0);
        hint.textContent = detectedHands > 0
            ? 'Hands detected · move to shape the field'
            : 'Bring your hands into the camera frame';
    }

    if (detectedHands > 0) {
        gestureData.handDetected = true;

        // Draw hand landmarks
        for (const landmarks of results.multiHandLandmarks) {
            drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
                color: '#6366f1',
                lineWidth: 2
            });
            drawLandmarks(canvasCtx, landmarks, {
                color: '#ec4899',
                fillColor: '#8b5cf6',
                radius: 3
            });
        }

        // Process gestures
        processGestures(results.multiHandLandmarks);

    } else {
        gestureData.handDetected = false;
        targetExpansion = 1;
    }

    canvasCtx.restore();
}

function processGestures(handsData) {
    if (handsData.length === 1) {
        // Single hand gestures
        const hand = handsData[0];

        // Calculate palm center (average of key points)
        const palmX = (hand[0].x + hand[5].x + hand[9].x + hand[13].x + hand[17].x) / 5;
        const palmY = (hand[0].y + hand[5].y + hand[9].y + hand[13].y + hand[17].y) / 5;
        const palmZ = (hand[0].z + hand[5].z + hand[9].z + hand[13].z + hand[17].z) / 5;

        // Convert to 3D space coordinates
        gestureData.palmCenter = {
            x: (palmX - 0.5) * 800,
            y: -(palmY - 0.5) * 600,
            z: palmZ * 500
        };

        // Calculate hand openness (distance between thumb and pinky)
        const thumbTip = hand[4];
        const pinkyTip = hand[20];
        const distance = Math.sqrt(
            Math.pow(thumbTip.x - pinkyTip.x, 2) +
            Math.pow(thumbTip.y - pinkyTip.y, 2)
        );

        gestureData.handOpenness = distance;

        // Map hand openness into the selected palette's narrower hue range.
        const openness = Math.max(0, Math.min(1, (distance - 0.05) / 0.45));
        targetColorHue = paletteBaseHue + (openness * paletteHueSpread);
        targetExpansion = 1;



    } else if (handsData.length === 2) {
        // Two hands - measure distance for expansion
        const hand1 = handsData[0];
        const hand2 = handsData[1];

        const palm1X = (hand1[0].x + hand1[9].x) / 2;
        const palm1Y = (hand1[0].y + hand1[9].y) / 2;
        const palm2X = (hand2[0].x + hand2[9].x) / 2;
        const palm2Y = (hand2[0].y + hand2[9].y) / 2;

        const handDistance = Math.sqrt(
            Math.pow(palm1X - palm2X, 2) +
            Math.pow(palm1Y - palm2Y, 2)
        );

        gestureData.handDistance = handDistance;
        gestureData.palmCenter = {
            x: (((palm1X + palm2X) / 2) - 0.5) * 800,
            y: -(((palm1Y + palm2Y) / 2) - 0.5) * 600,
            z: ((hand1[0].z + hand2[0].z) / 2) * 500
        };
        const opennessOne = Math.hypot(hand1[4].x - hand1[20].x, hand1[4].y - hand1[20].y);
        const opennessTwo = Math.hypot(hand2[4].x - hand2[20].x, hand2[4].y - hand2[20].y);
        gestureData.handOpenness = (opennessOne + opennessTwo) / 2;
        const openness = Math.max(0, Math.min(1, (gestureData.handOpenness - 0.05) / 0.45));
        targetColorHue = paletteBaseHue + (openness * paletteHueSpread);

        // Map distance to expansion (0.3 to 3.0).
        targetExpansion = Math.max(0.3, Math.min(3.0, 0.5 + (handDistance * 5)));


    }
}

// ============================================
// PARTICLE ANIMATION
// ============================================

// Enhanced Global State
let previousPalmCenter = null;
let handVelocity = { x: 0, y: 0, z: 0 };
let time = 0;

// ============================================
// PARTICLE ANIMATION
// ============================================

function animate() {
    requestAnimationFrame(animate);

    const now = performance.now();
    frameSampleCount += 1;
    const sampleElapsed = now - frameSampleTime;
    if (sampleElapsed >= 1000) {
        fps = Math.round((frameSampleCount * 1000) / sampleElapsed);
        frameSampleCount = 0;
        frameSampleTime = now;
        window.ParticleUI?.updateMetrics({ fps, scale: currentExpansion });
    }

    if (!simulationPaused) {
        time += 0.01;

        // Smooth interpolation keeps gesture changes fluid.
        currentExpansion += (targetExpansion - currentExpansion) * 0.05;
        colorHue += (targetColorHue - colorHue) * 0.02;

        // Calculate hand velocity for the particle wake effect.
        if (gestureData.handDetected && gestureData.palmCenter) {
            if (previousPalmCenter) {
                handVelocity = {
                    x: gestureData.palmCenter.x - previousPalmCenter.x,
                    y: gestureData.palmCenter.y - previousPalmCenter.y,
                    z: gestureData.palmCenter.z - previousPalmCenter.z
                };
            }
            previousPalmCenter = { ...gestureData.palmCenter };
        } else {
            previousPalmCenter = null;
            handVelocity = { x: 0, y: 0, z: 0 };
        }

        updateParticles();
        particleSystem.rotation.y += 0.002;
    }

    // Keep rendering while paused so the last frame remains visible.
    renderer.render(scene, camera);
}

function updateParticles() {
    const positions = particleGeometry.attributes.position.array;
    const colors = particleGeometry.attributes.color.array;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;

        // Get original position
        const originalPos = particlePositions[i];

        // 1. ORGANIC IDLE MOVEMENT (The "Alive" Feel)
        // Use sine waves based on position and time to create a "breathing"/floating effect
        const noiseX = Math.sin(time + originalPos.y * 0.01) * 20;
        const noiseY = Math.cos(time * 0.8 + originalPos.x * 0.01) * 20;
        const noiseZ = Math.sin(time * 0.5 + originalPos.z * 0.01) * 20;

        // Apply expansion
        let targetX = originalPos.x * currentExpansion + noiseX;
        let targetY = originalPos.y * currentExpansion + noiseY;
        let targetZ = originalPos.z * currentExpansion + noiseZ;

        // 2. INTERACTION PHYSICS
        if (gestureData.handDetected) {
            const dx = gestureData.palmCenter.x - positions[idx];
            const dy = gestureData.palmCenter.y - positions[idx + 1];
            const dz = gestureData.palmCenter.z - positions[idx + 2];
            const distSq = dx * dx + dy * dy + dz * dz;
            const distance = Math.sqrt(distSq);

            // Increased interaction radius for "single moment" impact (500 units)
            const interactionRadius = 500;

            if (distance < interactionRadius) {
                const forceStart = (interactionRadius - distance) / interactionRadius;
                // Cubic falloff for smoother, punchier center
                const force = forceStart * forceStart * forceStart;

                // A. Repulsion/Attraction
                const attractionStrength = gestureData.handOpenness > 0.15 ? -1 : 1;
                // Much stronger base force (was 2, now 15)
                const power = 15;

                const safeDistance = Math.max(distance, 0.001);
                particleVelocities[i].x += (dx / safeDistance) * force * attractionStrength * power;
                particleVelocities[i].y += (dy / safeDistance) * force * attractionStrength * power;
                particleVelocities[i].z += (dz / safeDistance) * force * attractionStrength * power;

                // B. Drag/Wake Effect (Follow hand movement)
                // Add a portion of hand velocity to particles near the hand
                if (Math.abs(handVelocity.x) > 0.1 || Math.abs(handVelocity.y) > 0.1) {
                    const dragInfluence = 0.3 * force; // Influence decreases with distance
                    particleVelocities[i].x += handVelocity.x * dragInfluence;
                    particleVelocities[i].y += handVelocity.y * dragInfluence;
                    particleVelocities[i].z += handVelocity.z * dragInfluence;
                }
            }
        }

        // Apply velocity
        positions[idx] += particleVelocities[i].x;
        positions[idx + 1] += particleVelocities[i].y;
        positions[idx + 2] += particleVelocities[i].z;

        // 3. RETURN HOME (Spring force)
        // Gently pull particles back to their target position so they don't fly away forever
        // Calculate where the particle "wants" to be (expanded pos + noise)
        const homeX = targetX;
        const homeY = targetY;
        const homeZ = targetZ;

        // Spring stiffness (lower = looser/floatier)
        const spring = 0.03;

        particleVelocities[i].x += (homeX - positions[idx]) * spring;
        particleVelocities[i].y += (homeY - positions[idx + 1]) * spring;
        particleVelocities[i].z += (homeZ - positions[idx + 2]) * spring;

        // 4. DAMPING (Friction)
        // Higher damping (0.9 ish) makes them slippery/glidey. Lower (0.8) makes them stop fast.
        // We want them to carry momentum but settle.
        particleVelocities[i].x *= 0.92;
        particleVelocities[i].y *= 0.92;
        particleVelocities[i].z *= 0.92;

        // Update colors dynamically
        particleColors[i].h += (colorHue - particleColors[i].h) * 0.02;
        const color = new THREE.Color();
        // Add brightness based on velocity (fast particles glow brighter)
        const speed = Math.sqrt(
            particleVelocities[i].x ** 2 +
            particleVelocities[i].y ** 2 +
            particleVelocities[i].z ** 2
        );
        const lightness = 0.5 + Math.min(0.5, speed * 0.02); // Base 0.5, up to 1.0

        color.setHSL(particleColors[i].h / 360, 0.8, lightness);
        colors[idx] = color.r;
        colors[idx + 1] = color.g;
        colors[idx + 2] = color.b;

        // Update size dynamically? (Optional: larger when fast)
        // const newSize = 2 + Math.min(5, speed * 0.5);
        // particleGeometry.attributes.size.array[i] = newSize; // Requires size updates enabled
    }

    particleGeometry.attributes.position.needsUpdate = true;
    particleGeometry.attributes.color.needsUpdate = true;
    // particleGeometry.attributes.size.needsUpdate = true;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function getStageDimensions() {
    const canvas = document.getElementById('particleCanvas');
    const stage = canvas ? canvas.closest('.canvas-stage') : null;
    return {
        width: Math.max(1, stage ? stage.clientWidth : window.innerWidth),
        height: Math.max(1, stage ? stage.clientHeight : window.innerHeight)
    };
}

function onWindowResize() {
    const stageSize = getStageDimensions();
    camera.aspect = stageSize.width / stageSize.height;
    camera.updateProjectionMatrix();
    renderer.setSize(stageSize.width, stageSize.height, false);
}

// MediaPipe drawing utilities
const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [0, 9], [9, 10], [10, 11], [11, 12],
    [0, 13], [13, 14], [14, 15], [15, 16],
    [0, 17], [17, 18], [18, 19], [19, 20],
    [5, 9], [9, 13], [13, 17]
];

function drawConnectors(ctx, landmarks, connections, style) {
    ctx.strokeStyle = style.color;
    ctx.lineWidth = style.lineWidth;

    for (const connection of connections) {
        const start = landmarks[connection[0]];
        const end = landmarks[connection[1]];

        ctx.beginPath();
        ctx.moveTo(start.x * ctx.canvas.width, start.y * ctx.canvas.height);
        ctx.lineTo(end.x * ctx.canvas.width, end.y * ctx.canvas.height);
        ctx.stroke();
    }
}

function drawLandmarks(ctx, landmarks, style) {
    for (const landmark of landmarks) {
        ctx.beginPath();
        ctx.arc(
            landmark.x * ctx.canvas.width,
            landmark.y * ctx.canvas.height,
            style.radius,
            0,
            2 * Math.PI
        );
        ctx.fillStyle = style.fillColor;
        ctx.fill();
        ctx.strokeStyle = style.color;
        ctx.lineWidth = 1;
        ctx.stroke();
    }
}

// ============================================
// START APPLICATION
// ============================================

// Initialize when page loads
window.addEventListener('load', init);

// ============================================
// PUBLIC UI CONTROLS
// ============================================

function toggleSimulationPause() {
    simulationPaused = !simulationPaused;
    return simulationPaused;
}

function resetParticleField() {
    if (!particleGeometry || !particlePositions.length) return false;

    const positions = particleGeometry.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const index = i * 3;
        const origin = particlePositions[i];
        positions[index] = origin.x;
        positions[index + 1] = origin.y;
        positions[index + 2] = origin.z;
        particleVelocities[i] = { x: 0, y: 0, z: 0 };
    }
    particleGeometry.attributes.position.needsUpdate = true;
    targetExpansion = 1;
    currentExpansion = 1;
    targetColorHue = paletteBaseHue;
    colorHue = paletteBaseHue;
    gestureData.handDetected = false;
    previousPalmCenter = null;
    handVelocity = { x: 0, y: 0, z: 0 };
    window.ParticleUI?.updateMetrics({ scale: 1 });
    return true;
}

function setParticlePalette(name) {
    const palettes = {
        aurora: { base: 155, spread: 95 },
        ember: { base: 5, spread: 42 },
        glacier: { base: 195, spread: 36 }
    };
    if (!Object.prototype.hasOwnProperty.call(palettes, name)) return false;
    paletteBaseHue = palettes[name].base;
    paletteHueSpread = palettes[name].spread;
    targetColorHue = paletteBaseHue;
    return true;
}

function setParticleSize(value) {
    if (!particleMaterial) return false;
    const size = Math.min(7, Math.max(1, Number(value) || 3));
    particleMaterial.size = size;
    return size;
}

window.ParticleApp = {
    togglePause: toggleSimulationPause,
    reset: resetParticleField,
    setPalette: setParticlePalette,
    setParticleSize
};
