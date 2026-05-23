import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { cn } from '@/shared/lib/cn';

interface Javits3DAvatarProps {
  isThinking?: boolean;
  className?: string;
}

interface NeuralNode {
  baseX: number;
  baseY: number;
  baseZ: number;
  currentX: number;
  currentY: number;
  currentZ: number;
  freqX: number;
  freqY: number;
  freqZ: number;
  phaseX: number;
  phaseY: number;
  phaseZ: number;
  wobbleSpeed: number;
}

export function Javits3DAvatar({ isThinking = false, className }: Javits3DAvatarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webGlSupported, setWebGlSupported] = useState(true);

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    // Detect WebGL support
    try {
      const canvas = document.createElement('canvas');
      const gl = !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
      if (!gl) {
        setWebGlSupported(false);
        return;
      }
    } catch (e) {
      setWebGlSupported(false);
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;

    // Dimensions
    let width = container.clientWidth;
    let height = container.clientHeight || 350;

    // === Scene Setup ===
    const scene = new THREE.Scene();

    // === Camera Setup ===
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 5.2;

    // === Renderer Setup ===
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // === Enhanced Lights ===
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(5, 8, 5);
    scene.add(keyLight);

    // Cyan Fill Glow Light
    const cyanLight = new THREE.PointLight(0x22d3ee, 2.5, 10);
    cyanLight.position.set(-3, 2, 2);
    scene.add(cyanLight);

    // Violet/Indigo Fill Glow Light
    const violetLight = new THREE.PointLight(0x818cf8, 2.5, 10);
    violetLight.position.set(3, -2, 2);
    scene.add(violetLight);

    // === Javits AI Cat Group (Head Assembly) ===
    const catGroup = new THREE.Group();
    scene.add(catGroup);

    // 1. Central Core Head (Frosted silver-white shell)
    const headGeo = new THREE.SphereGeometry(0.55, 64, 64);
    const headMat = new THREE.MeshPhysicalMaterial({
      color: 0xeff6ff,
      roughness: 0.22,
      metalness: 0.75,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    catGroup.add(headMesh);

    // 2. Glowing Inner Core
    const innerBrainGeo = new THREE.SphereGeometry(0.36, 32, 32);
    const innerBrainMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.28,
    });
    const innerBrainMesh = new THREE.Mesh(innerBrainGeo, innerBrainMat);
    catGroup.add(innerBrainMesh);

    // 3. Robotic Cat Ears
    const earsGroup = new THREE.Group();
    catGroup.add(earsGroup);

    // Left Ear Assembly
    const earLeftOuterGeo = new THREE.ConeGeometry(0.18, 0.35, 4);
    earLeftOuterGeo.translate(0, 0.175, 0); // Translate base origin to bottom for pivot rotation
    const earLeftOuter = new THREE.Mesh(earLeftOuterGeo, headMat);
    earLeftOuter.position.set(-0.32, 0.4, 0.05);
    earLeftOuter.rotation.set(-Math.PI / 8, 0, Math.PI / 6);
    earLeftOuter.scale.set(1.0, 1.0, 0.45); // Flatten ear along depth
    earsGroup.add(earLeftOuter);

    const earLeftInnerGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
    earLeftInnerGeo.translate(0, 0.14, 0);
    const earLeftInnerMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
    });
    const earLeftInner = new THREE.Mesh(earLeftInnerGeo, earLeftInnerMat);
    earLeftInner.position.set(-0.31, 0.41, 0.07);
    earLeftInner.rotation.copy(earLeftOuter.rotation);
    earLeftInner.scale.set(0.9, 0.9, 0.15); // Thin light sheet
    earsGroup.add(earLeftInner);

    // Right Ear Assembly
    const earRightOuterGeo = new THREE.ConeGeometry(0.18, 0.35, 4);
    earRightOuterGeo.translate(0, 0.175, 0);
    const earRightOuter = new THREE.Mesh(earRightOuterGeo, headMat);
    earRightOuter.position.set(0.32, 0.4, 0.05);
    earRightOuter.rotation.set(-Math.PI / 8, 0, -Math.PI / 6);
    earRightOuter.scale.set(1.0, 1.0, 0.45);
    earsGroup.add(earRightOuter);

    const earRightInnerGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
    earRightInnerGeo.translate(0, 0.14, 0);
    const earRightInnerMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
    });
    const earRightInner = new THREE.Mesh(earRightInnerGeo, earRightInnerMat);
    earRightInner.position.set(0.31, 0.41, 0.07);
    earRightInner.rotation.copy(earRightOuter.rotation);
    earRightInner.scale.set(0.9, 0.9, 0.15);
    earsGroup.add(earRightInner);

    // 4. Sleek Cyber eyes (almond and smile configurations)
    const eyesGroup = new THREE.Group();
    catGroup.add(eyesGroup);

    // A. Regular Almond Eyes
    const eyeLeftGeo = new THREE.SphereGeometry(0.085, 32, 32);
    const eyeLeftMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
      roughness: 0.0,
    });
    const eyeLeft = new THREE.Mesh(eyeLeftGeo, eyeLeftMat);
    eyeLeft.position.set(-0.2, 0.08, 0.45);
    eyeLeft.scale.set(1.3, 0.88, 0.4);
    eyeLeft.rotation.set(0.1, 0.3, -0.1);
    eyesGroup.add(eyeLeft);

    const pupilLeftGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8);
    const pupilMat = new THREE.MeshBasicMaterial({
      color: 0x050a18,
    });
    const pupilLeft = new THREE.Mesh(pupilLeftGeo, pupilMat);
    pupilLeft.position.set(-0.2, 0.08, 0.495);
    pupilLeft.rotation.copy(eyeLeft.rotation);
    eyesGroup.add(pupilLeft);

    const eyeRightGeo = new THREE.SphereGeometry(0.085, 32, 32);
    const eyeRight = new THREE.Mesh(eyeRightGeo, eyeLeftMat);
    eyeRight.position.set(0.2, 0.08, 0.45);
    eyeRight.scale.set(1.3, 0.88, 0.4);
    eyeRight.rotation.set(0.1, -0.3, 0.1);
    eyesGroup.add(eyeRight);

    const pupilRight = new THREE.Mesh(pupilLeftGeo, pupilMat);
    pupilRight.position.set(0.2, 0.08, 0.495);
    pupilRight.rotation.copy(eyeRight.rotation);
    eyesGroup.add(pupilRight);

    // B. Smiling Torus Eyes (^.^)
    // Torus arc is PI (half circle). Rotate it so the arch points upward.
    const smileEyeGeo = new THREE.TorusGeometry(0.065, 0.015, 8, 24, Math.PI);
    
    const smileEyeLeft = new THREE.Mesh(smileEyeGeo, eyeLeftMat);
    smileEyeLeft.position.set(-0.2, 0.06, 0.47);
    smileEyeLeft.rotation.set(0.1, 0.3, Math.PI); // Inverted to form an arch pointing up
    smileEyeLeft.visible = false;
    eyesGroup.add(smileEyeLeft);

    const smileEyeRight = new THREE.Mesh(smileEyeGeo, eyeLeftMat);
    smileEyeRight.position.set(0.2, 0.06, 0.47);
    smileEyeRight.rotation.set(0.1, -0.3, Math.PI);
    smileEyeRight.visible = false;
    eyesGroup.add(smileEyeRight);

    // 5. Inverted glowing tiny triangle nose
    const noseGeo = new THREE.ConeGeometry(0.04, 0.04, 3);
    noseGeo.rotateX(Math.PI);
    const noseMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
    });
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, -0.04, 0.52);
    nose.rotation.set(0.1, 0, 0);
    catGroup.add(nose);

    // 6. Holographic fiber-optic whiskers
    const whiskersLGroup = new THREE.Group();
    whiskersLGroup.position.set(-0.1, -0.06, 0.48);
    catGroup.add(whiskersLGroup);

    const whiskersRGroup = new THREE.Group();
    whiskersRGroup.position.set(0.1, -0.06, 0.48);
    catGroup.add(whiskersRGroup);

    const whiskerMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < 3; i++) {
      const angle = (i - 1) * 0.15;
      const whiskerPoints = [];
      whiskerPoints.push(new THREE.Vector3(0, 0, 0));
      whiskerPoints.push(new THREE.Vector3(-0.45, angle - 0.05, -0.08));

      const whiskerGeo = new THREE.BufferGeometry().setFromPoints(whiskerPoints);
      const whiskerLine = new THREE.Line(whiskerGeo, whiskerMat);
      whiskersLGroup.add(whiskerLine);
    }

    for (let i = 0; i < 3; i++) {
      const angle = (i - 1) * 0.15;
      const whiskerPoints = [];
      whiskerPoints.push(new THREE.Vector3(0, 0, 0));
      whiskerPoints.push(new THREE.Vector3(0.45, angle - 0.05, -0.08));

      const whiskerGeo = new THREE.BufferGeometry().setFromPoints(whiskerPoints);
      const whiskerLine = new THREE.Line(whiskerGeo, whiskerMat);
      whiskersRGroup.add(whiskerLine);
    }

    // 7. Floating Octahedron Bell (attached to catGroup to follow head movement)
    const bellGroup = new THREE.Group();
    bellGroup.position.set(0, -0.48, -0.05);
    catGroup.add(bellGroup);

    const bellGeo = new THREE.OctahedronGeometry(0.075);
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0x818cf8,
      emissive: 0x818cf8,
      emissiveIntensity: 1.5,
      roughness: 0.0,
    });
    const bell = new THREE.Mesh(bellGeo, bellMat);
    bell.position.set(0, -0.15, 0.45);
    bellGroup.add(bell);

    // 8. Interconnected Synaptic Neural Halo
    const nodeCount = 120;
    const nodes: NeuralNode[] = [];
    const nodePositions = new Float32Array(nodeCount * 3);

    for (let i = 0; i < nodeCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 1.35 + Math.random() * 0.7;

      const baseX = r * Math.sin(phi) * Math.cos(theta);
      const baseY = r * Math.sin(phi) * Math.sin(theta);
      const baseZ = r * Math.cos(phi);

      nodes.push({
        baseX,
        baseY,
        baseZ,
        currentX: baseX,
        currentY: baseY,
        currentZ: baseZ,
        freqX: 1.0 + Math.random() * 2.2,
        freqY: 1.0 + Math.random() * 2.2,
        freqZ: 1.0 + Math.random() * 2.2,
        phaseX: Math.random() * Math.PI * 2,
        phaseY: Math.random() * Math.PI * 2,
        phaseZ: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.38 + Math.random() * 0.42,
      });

      nodePositions[i * 3] = baseX;
      nodePositions[i * 3 + 1] = baseY;
      nodePositions[i * 3 + 2] = baseZ;
    }

    const connections: [number, number][] = [];
    for (let i = 0; i < nodeCount; i++) {
      const distances: { index: number; dist: number }[] = [];
      const nodeA = nodes[i]!;

      for (let j = 0; j < nodeCount; j++) {
        if (i === j) continue;
        const nodeB = nodes[j]!;
        
        const dx = nodeA.baseX - nodeB.baseX;
        const dy = nodeA.baseY - nodeB.baseY;
        const dz = nodeA.baseZ - nodeB.baseZ;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        distances.push({ index: j, dist });
      }

      distances.sort((a, b) => a.dist - b.dist);
      const firstNeighbor = distances[0]!.index;
      const secondNeighbor = distances[1]!.index;

      if (firstNeighbor > i) connections.push([i, firstNeighbor]);
      if (secondNeighbor > i) connections.push([i, secondNeighbor]);
    }

    const pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));

    const pointsMat = new THREE.PointsMaterial({
      color: 0x22d3ee,
      size: 0.05,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(pointsGeo, pointsMat);
    scene.add(points);

    const lineGeo = new THREE.BufferGeometry();
    const linePositions = new Float32Array(connections.length * 2 * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineSegments = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(lineSegments);

    // === Interaction states ===
    let mouse = { x: 0, y: 0 };
    let targetMouse = { x: 0, y: 0 };
    let isHovered = false;

    // A. Track mouse globally
    const handleGlobalMouseMove = (event: MouseEvent) => {
      targetMouse.x = (event.clientX / window.innerWidth) - 0.5;
      targetMouse.y = (event.clientY / window.innerHeight) - 0.5;
    };

    // B. Track local hover for ripple/glow
    const handleLocalMouseEnter = () => {
      isHovered = true;
    };

    const handleLocalMouseLeave = () => {
      isHovered = false;
    };

    // C. Click Backflip State variables
    let isBackflipping = false;
    let backflipTime = 0;
    const backflipDuration = 0.65; // Backflip finishes in 0.65s

    const triggerBackflip = () => {
      if (isBackflipping) return;
      isBackflipping = true;
      backflipTime = 0;
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    container.addEventListener('mouseenter', handleLocalMouseEnter);
    container.addEventListener('mouseleave', handleLocalMouseLeave);
    container.addEventListener('click', triggerBackflip);

    // === Blinking & Smile Blinking State ===
    let nextBlinkTime = 3.0; // Trigger first blink after 3 seconds
    let isBlinking = false;
    let blinkTime = 0;
    const blinkDuration = 0.35; // 0.35s total blink duration
    let blinkType: 'normal' | 'smile' = 'normal';

    // === Ear twitching variables ===
    let leftEarTwitchTime = 0;
    let rightEarTwitchTime = 0;

    // === Animation loop state ===
    const clock = new THREE.Clock();
    let animationFrameId: number;

    const activeColor = new THREE.Color(0xa855f7); // Purple
    const idleColor = new THREE.Color(0x22d3ee); // Cyan
    const hoverColor = new THREE.Color(0x2ef2ff); // Hover Cyan
    const currentThemeColor = idleColor.clone();

    // Render loop
    const tick = () => {
      const time = clock.getElapsedTime();
      const deltaTime = clock.getDelta();

      // Lerp mouse coordinates
      const mouseLerp = isHovered ? 0.08 : 0.03;
      mouse.x += (targetMouse.x - mouse.x) * mouseLerp;
      mouse.y += (targetMouse.y - mouse.y) * mouseLerp;

      // 1. Look-At orientation + Backflip parabolic jump with smooth easing
      let coreRotX = mouse.y * 0.9;
      let coreRotY = mouse.x * 1.3;
      let coreRotZ = Math.sin(time * 1.8) * 0.035; // Livelier idle roll
      let jumpOffsetY = 0;

      if (isBackflipping) {
        backflipTime += deltaTime;
        const progress = backflipTime / backflipDuration;

        if (progress >= 1.0) {
          isBackflipping = false;
          catGroup.rotation.set(coreRotX, coreRotY, coreRotZ);
        } else {
          // Smooth cosine-eased 360 flip calculation
          const easeProgress = (1.0 - Math.cos(progress * Math.PI)) / 2.0;
          const flipAngle = easeProgress * Math.PI * 2;
          jumpOffsetY = Math.sin(progress * Math.PI) * 0.6; // Parabolic rise height

          catGroup.rotation.x = coreRotX - flipAngle; // Vertical flip
          catGroup.rotation.y = coreRotY + Math.sin(progress * Math.PI) * 0.25; // Yaw twist
          catGroup.rotation.z = coreRotZ + Math.sin(progress * Math.PI * 2) * 0.1;
        }
      } else {
        catGroup.rotation.x += (coreRotX - catGroup.rotation.x) * 0.08;
        catGroup.rotation.y += (coreRotY - catGroup.rotation.y) * 0.08;
        catGroup.rotation.z += (coreRotZ - catGroup.rotation.z) * 0.08;
      }

      // Smooth floating + jump height (Livelier float)
      catGroup.position.y = (Math.sin(time * 2.0) * 0.07) + jumpOffsetY;

      // 2. Randomized & Expressive Blinking (Normal vs Squinting Smile ^.^)
      if (!isBlinking && !isBackflipping) {
        if (time > nextBlinkTime) {
          isBlinking = true;
          blinkTime = 0;
          blinkType = Math.random() < 0.8 ? 'smile' : 'normal'; // 80% smile, 20% normal
          nextBlinkTime = time + 1.5 + Math.random() * 3.0; // Next blink in 1.5-4.5s
        }
      }

      let showSmile = isBackflipping || isHovered; // Always smile during backflip or hover!
      let eyeScaleY = 0.88;

      if (isBlinking) {
        blinkTime += deltaTime;
        const p = blinkTime / blinkDuration;

        if (p >= 1.0) {
          isBlinking = false;
          showSmile = isBackflipping || isHovered;
          eyeScaleY = 0.88;
        } else {
          if (blinkType === 'smile') {
            // Smile Blink: closes regular eyes, holds ^.^, opens back up
            if (p < 0.2) {
              const t = p / 0.2;
              eyeScaleY = 0.88 * (1.0 - t);
              showSmile = isBackflipping || isHovered;
            } else if (p < 0.8) {
              eyeScaleY = 0.0;
              showSmile = true;
            } else {
              const t = (p - 0.8) / 0.2;
              eyeScaleY = 0.88 * t;
              showSmile = isBackflipping || isHovered;
            }
          } else {
            // Normal Blink: quick sine curve close/open
            const closedAmount = Math.sin(p * Math.PI);
            showSmile = false; // Hide smile to blink with normal eyes
            eyeScaleY = 0.88 * (1.0 - closedAmount * 0.95);
          }
        }
      }

      // Lerp eye vertical scaling
      eyeLeft.scale.y = THREE.MathUtils.lerp(eyeLeft.scale.y, eyeScaleY, 0.35);
      eyeRight.scale.y = eyeLeft.scale.y;

      // Toggle visibility between Normal and Smile eyes
      eyeLeft.visible = !showSmile;
      pupilLeft.visible = !showSmile;
      eyeRight.visible = !showSmile;
      pupilRight.visible = !showSmile;
      smileEyeLeft.visible = showSmile;
      smileEyeRight.visible = showSmile;

      // Animate smile eyes scale for high-premium responsiveness
      if (showSmile) {
        const smileScale = 1.0 + Math.sin(time * 12.0) * 0.08;
        smileEyeLeft.scale.set(smileScale, smileScale, smileScale);
        smileEyeRight.scale.set(smileScale, smileScale, smileScale);
      } else {
        smileEyeLeft.scale.set(1, 1, 1);
        smileEyeRight.scale.set(1, 1, 1);
      }

      // 3. Asymmetric random ear twitches (spring-damped organic wiggles)
      const earTwitchDuration = 0.45;
      if (leftEarTwitchTime <= 0 && Math.random() < 0.008) { // Livelier ear twitches
        leftEarTwitchTime = earTwitchDuration;
      }
      if (rightEarTwitchTime <= 0 && Math.random() < 0.008) {
        rightEarTwitchTime = earTwitchDuration;
      }

      if (leftEarTwitchTime > 0) leftEarTwitchTime -= deltaTime;
      if (rightEarTwitchTime > 0) rightEarTwitchTime -= deltaTime;

      // Perk ears up slightly on hover (rotates them upwards and forward)
      const earBaseRotL = Math.PI / 6 - (isHovered ? 0.06 : 0);
      const earBaseRotR = -Math.PI / 6 + (isHovered ? 0.06 : 0);
      let earRotL = earBaseRotL;
      let earRotR = earBaseRotR;
      let earRotXL = -Math.PI / 8 + (isHovered ? 0.06 : 0);
      let earRotXR = -Math.PI / 8 + (isHovered ? 0.06 : 0);

      if (leftEarTwitchTime > 0) {
        const p = (earTwitchDuration - leftEarTwitchTime) / earTwitchDuration;
        // Damped sine wave for realistic flick and settle (Z-axis rotation)
        const twitchOffsetZ = Math.sin(p * Math.PI * 4) * 0.22 * Math.exp(-p * 2.5);
        earRotL += twitchOffsetZ;
        // Tilt ear forward slightly on X-axis during twitch
        earRotXL += Math.sin(p * Math.PI * 2) * 0.12 * Math.exp(-p * 2.0);
      } else {
        const earTwitchFreq = 2.5;
        const earTwitchAmp = 0.025;
        earRotL += Math.sin(time * earTwitchFreq) * earTwitchAmp;
      }

      if (rightEarTwitchTime > 0) {
        const p = (earTwitchDuration - rightEarTwitchTime) / earTwitchDuration;
        const twitchOffsetZ = Math.sin(p * Math.PI * 4) * 0.22 * Math.exp(-p * 2.5);
        earRotR -= twitchOffsetZ;
        earRotXR += Math.sin(p * Math.PI * 2) * 0.12 * Math.exp(-p * 2.0);
      } else {
        const earTwitchFreq = 2.5;
        const earTwitchAmp = 0.025;
        earRotR -= Math.cos(time * (earTwitchFreq * 1.1)) * earTwitchAmp;
      }

      // Apply Z-axis and X-axis rotation to ears for 3D realism
      earLeftOuter.rotation.z = earRotL;
      earLeftInner.rotation.z = earRotL;
      earRightOuter.rotation.z = earRotR;
      earRightInner.rotation.z = earRotR;

      earLeftOuter.rotation.x = earRotXL;
      earLeftInner.rotation.x = earRotXL;
      earRightOuter.rotation.x = earRotXR;
      earRightInner.rotation.x = earRotXR;

      // 4. Fiber-optic whiskers wiggling (Normal speed during thinking)
      const whiskerWiggle = Math.sin(time * 4.0) * 0.015;
      whiskersLGroup.rotation.z = whiskerWiggle;
      whiskersRGroup.rotation.z = -whiskerWiggle;

      // 5. Color interpolation
      let targetColorVal = idleColor;
      if (isThinking) {
        // High-frequency chaotic electric shock color flicker
        // Alternates between Purple (activeColor), Cyan (idleColor), and bright White (sparks)
        const electricVal = Math.sin(time * 85.0) * Math.sin(time * 35.0 + 1.5);
        if (electricVal > 0.6) {
          targetColorVal = new THREE.Color(0xffffff); // Bright electrical white spark
        } else if (electricVal > -0.15) {
          targetColorVal = activeColor; // Purple
        } else {
          targetColorVal = idleColor; // Cyan
        }
      } else if (isHovered || isBackflipping) {
        targetColorVal = hoverColor;
      }

      currentThemeColor.lerp(targetColorVal, isThinking ? 0.28 : 0.07); // Immediate transition for electric shock!

      // Apply colors
      innerBrainMat.color.copy(currentThemeColor);
      earLeftInnerMat.color.copy(currentThemeColor);
      earRightInnerMat.color.copy(currentThemeColor);
      eyeLeftMat.color.copy(currentThemeColor);
      eyeLeftMat.emissive.copy(currentThemeColor);
      noseMat.color.copy(currentThemeColor);
      whiskerMat.color.copy(currentThemeColor);
      pointsMat.color.copy(currentThemeColor);
      lineMat.color.copy(currentThemeColor);
      bellMat.color.copy(currentThemeColor); // Use uniform electric shock theme color on bell
      bellMat.emissive.copy(currentThemeColor);

      // Opacities
      let lineOpacity = 0.28;
      if (isThinking) {
        // Flickering opacity to match electric static shock
        lineOpacity = 0.5 + Math.sin(time * 95.0) * 0.15 + (Math.random() * 0.1);
      } else if (isHovered) {
        lineOpacity = 0.45;
      }
      lineMat.opacity = THREE.MathUtils.lerp(lineMat.opacity, lineOpacity, 0.06);
      pointsMat.opacity = THREE.MathUtils.lerp(pointsMat.opacity, lineOpacity * 1.5, 0.06);

      // 6. Update Neural Nodes Wobble & Repulsion (Normal movement during thinking)
      let wobbleMultiplier = isBackflipping ? 3.5 : (isHovered ? 2.0 : 1.0);
      let amplitudeMultiplier = isBackflipping ? 1.4 : (isHovered ? 1.25 : 1.0);

      const posAttribute = pointsGeo.getAttribute('position') as THREE.BufferAttribute;
      const positionsArr = posAttribute.array as Float32Array;

      const mouse3DX = mouse.x * 2.8;
      const mouse3DY = -mouse.y * 2.8;
      const mouse3DZ = 0.6;

      for (let i = 0; i < nodeCount; i++) {
        const node = nodes[i]!;
        
        const baseWobbleX = Math.sin(time * node.freqX * node.wobbleSpeed * wobbleMultiplier + node.phaseX) * 0.06 * amplitudeMultiplier;
        const baseWobbleY = Math.cos(time * node.freqY * node.wobbleSpeed * wobbleMultiplier + node.phaseY) * 0.06 * amplitudeMultiplier;
        const baseWobbleZ = Math.sin(time * node.freqZ * node.wobbleSpeed * wobbleMultiplier + node.phaseZ) * 0.06 * amplitudeMultiplier;

        let targetX = node.baseX + baseWobbleX;
        let targetY = node.baseY + baseWobbleY;
        let targetZ = node.baseZ + baseWobbleZ;

        if (isHovered) {
          const dx = targetX - mouse3DX;
          const dy = targetY - mouse3DY;
          const dz = targetZ - mouse3DZ;
          const distToMouse = Math.sqrt(dx * dx + dy * dy + dz * dz);
          
          const maxRepelDist = 1.5;
          if (distToMouse < maxRepelDist) {
            const force = (1.0 - (distToMouse / maxRepelDist)) * 0.35;
            targetX += (dx / distToMouse) * force;
            targetY += (dy / distToMouse) * force;
            targetZ += (dz / distToMouse) * force;
          }
        }

        node.currentX += (targetX - node.currentX) * 0.1;
        node.currentY += (targetY - node.currentY) * 0.1;
        node.currentZ += (targetZ - node.currentZ) * 0.1;

        positionsArr[i * 3] = node.currentX;
        positionsArr[i * 3 + 1] = node.currentY;
        positionsArr[i * 3 + 2] = node.currentZ;
      }
      posAttribute.needsUpdate = true;

      const linePosAttribute = lineGeo.getAttribute('position') as THREE.BufferAttribute;
      const linePositionsArr = linePosAttribute.array as Float32Array;
      for (let i = 0; i < connections.length; i++) {
        const connection = connections[i]!;
        const [idxA, idxB] = connection;
        const nodeA = nodes[idxA]!;
        const nodeB = nodes[idxB]!;

        linePositionsArr[i * 6] = nodeA.currentX;
        linePositionsArr[i * 6 + 1] = nodeA.currentY;
        linePositionsArr[i * 6 + 2] = nodeA.currentZ;

        linePositionsArr[i * 6 + 3] = nodeB.currentX;
        linePositionsArr[i * 6 + 4] = nodeB.currentY;
        linePositionsArr[i * 6 + 5] = nodeB.currentZ;
      }
      linePosAttribute.needsUpdate = true;

      // 7. Rotate Floating Octahedron Bell (Normal speed during thinking)
      const bellSpeed = isHovered ? 3.0 : 1.0;
      bell.rotation.y += bellSpeed * deltaTime;
      bell.rotation.x += bellSpeed * 0.4 * deltaTime;
      bell.rotation.z += bellSpeed * 0.2 * deltaTime;

      // Float the bell locally within the group with subtle lag
      bell.position.y = -0.15 + Math.sin(time * 3.0) * 0.02;
      bell.position.x = Math.cos(time * 2.0) * 0.015;

      // Spin Neural Halo (Normal speed during thinking)
      const brainSpinSpeed = (isBackflipping ? 2.5 : (isHovered ? 0.35 : 0.06)) * deltaTime;
      points.rotation.y += brainSpinSpeed;
      lineSegments.rotation.y += brainSpinSpeed;

      // 8. Pulse head size (Normal breathing speed during thinking)
      const pulseFreq = isHovered ? 3.5 : 1.5;
      const pulseAmp = isHovered ? 0.025 : 0.012;
      const scaleVal = 1.0 + Math.sin(time * pulseFreq) * pulseAmp;
      
      headMesh.scale.setScalar(THREE.MathUtils.lerp(headMesh.scale.x, scaleVal, 0.15));
      innerBrainMesh.scale.setScalar(THREE.MathUtils.lerp(innerBrainMesh.scale.x, scaleVal * 0.9, 0.15));

      // Emissive intensity flickers like high-frequency electric sparks when thinking
      eyeLeftMat.emissiveIntensity = isThinking 
        ? (Math.random() < 0.15 ? 4.5 : (2.0 + Math.sin(time * 80.0) * 1.5)) 
        : (isHovered ? 2.2 + Math.sin(time * 6) * 0.3 : 1.8 + Math.sin(time * 2.5) * 0.2);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(tick);
    };

    tick();

    // === Window Resize Observer ===
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        width = entry.contentRect.width;
        height = entry.contentRect.height || 350;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      }
    });
    resizeObserver.observe(container);

    // === Cleanup Code ===
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      container.removeEventListener('mouseenter', handleLocalMouseEnter);
      container.removeEventListener('mouseleave', handleLocalMouseLeave);
      container.removeEventListener('click', triggerBackflip);

      // Dispose Geometries & Materials
      headGeo.dispose();
      headMat.dispose();
      innerBrainGeo.dispose();
      innerBrainMat.dispose();
      earLeftOuterGeo.dispose();
      earLeftInnerGeo.dispose();
      earLeftInnerMat.dispose();
      earRightOuterGeo.dispose();
      earRightInnerGeo.dispose();
      earRightInnerMat.dispose();
      eyeLeftGeo.dispose();
      eyeLeftMat.dispose();
      pupilLeftGeo.dispose();
      pupilMat.dispose();
      eyeRightGeo.dispose();
      smileEyeGeo.dispose(); // Dispose smile arc geometry
      noseGeo.dispose();
      noseMat.dispose();
      whiskerMat.dispose();
      bellGeo.dispose();
      bellMat.dispose();
      pointsGeo.dispose();
      pointsMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();

      whiskersLGroup.traverse((child) => {
        if (child instanceof THREE.Line) {
          child.geometry.dispose();
        }
      });
      whiskersRGroup.traverse((child) => {
        if (child instanceof THREE.Line) {
          child.geometry.dispose();
        }
      });

      renderer.dispose();
    };
  }, [isThinking]);

  return (
    <div className={cn("w-full h-[450px] relative cursor-pointer select-none overflow-hidden", className)}>
      <div 
        ref={containerRef} 
        className="w-full h-full relative flex items-center justify-center bg-radial from-[oklch(0.2_0.02_265/0.12)] to-transparent"
      >
        {webGlSupported ? (
          <canvas ref={canvasRef} className="w-full h-full block focus:outline-none" />
        ) : (
          <div className="text-center p-6 space-y-3 z-10 pointer-events-none">
            <p className="text-[1.2rem] text-vermilion font-display font-semibold">WebGL Unsupported</p>
            <p className="text-[0.85rem] text-ink-soft max-w-[25ch] mx-auto leading-relaxed">
              Your browser or graphics driver does not support hardware accelerated WebGL rendering.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
