import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface SongbirdFigurineProps {
  reactTrigger?: number;
}

export function SongbirdFigurine({ reactTrigger = 0 }: SongbirdFigurineProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<(() => void) | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    if (reactTrigger > 0) {
      triggerRef.current?.();
    }
  }, [reactTrigger]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return; // Fallback SVG stays visible
    }

    const width = stage.clientWidth || 320;
    const height = stage.clientHeight || 320;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.background = 'transparent';
    renderer.domElement.style.pointerEvents = 'none';

    stage.appendChild(renderer.domElement);
    setWebglReady(true);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 5.4);
    camera.lookAt(0, 0.12, 0);

    // Soft Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xf8faf6, 0xc9d6ce, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.25);
    keyLight.position.set(-2.5, 4.2, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xaae9ce, 0.65);
    rimLight.position.set(3.2, 1.8, -2.5);
    scene.add(rimLight);

    // Matte Clay Materials
    const matSage = new THREE.MeshStandardMaterial({ color: 0x2e6b56, roughness: 0.56, metalness: 0.04 });
    const matDeepSage = new THREE.MeshStandardMaterial({ color: 0x10533f, roughness: 0.58, metalness: 0.04 });
    const matMint = new THREE.MeshStandardMaterial({ color: 0x95d3ba, roughness: 0.5, metalness: 0.03 });
    const matTerracotta = new THREE.MeshStandardMaterial({ color: 0xd97736, roughness: 0.54, metalness: 0.04 });
    const matBeak = new THREE.MeshStandardMaterial({ color: 0xb86b11, roughness: 0.42, metalness: 0.06 });
    const matEye = new THREE.MeshStandardMaterial({ color: 0x191c1a, roughness: 0.15, metalness: 0.1 });
    const matWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matBranch = new THREE.MeshStandardMaterial({ color: 0x707974, roughness: 0.78, metalness: 0.02 });

    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, -0.15, 0);
    scene.add(rootGroup);

    // Subtle Ground Shadow
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x191c1a, transparent: true, opacity: 0.07 });
    const groundShadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), shadowMat);
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.scale.set(1.25, 0.55, 1);
    groundShadow.position.set(0, -0.92, 0);
    rootGroup.add(groundShadow);

    // Perch Branch + Leaf
    const branchGroup = new THREE.Group();
    branchGroup.position.set(0, -0.62, 0.05);
    rootGroup.add(branchGroup);

    const branchMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 2.05, 8, 16), matBranch);
    branchMesh.rotation.z = Math.PI / 2 - 0.04;
    branchGroup.add(branchMesh);

    const leafGroup = new THREE.Group();
    leafGroup.position.set(0.92, 0.05, 0.02);
    branchGroup.add(leafGroup);

    const leafMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), matSage);
    leafMesh.scale.set(1.35, 0.65, 0.35);
    leafMesh.position.set(0.16, 0.08, 0);
    leafMesh.rotation.z = 0.35;
    leafGroup.add(leafMesh);

    // Bird Assembly
    const birdRoot = new THREE.Group();
    birdRoot.position.set(0, -0.58, 0.05);
    birdRoot.rotation.y = -0.22;
    rootGroup.add(birdRoot);

    [-0.18, 0.18].forEach((xOffset) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.22, 10), matBranch);
      leg.position.set(xOffset, 0.09, 0.06);
      birdRoot.add(leg);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), matBranch);
      foot.scale.set(1, 0.55, 1.5);
      foot.position.set(xOffset, 0.0, 0.11);
      birdRoot.add(foot);
    });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.56, 0);
    birdRoot.add(bodyGroup);

    // Torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 24), matSage);
    torso.scale.set(0.96, 1.06, 1.08);
    bodyGroup.add(torso);

    // Terracotta Breast
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), matTerracotta);
    breast.scale.set(0.92, 0.96, 0.72);
    breast.position.set(0, -0.09, 0.31);
    bodyGroup.add(breast);

    // Tail Feathers
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.14, -0.52);
    tailGroup.rotation.x = 0.32;
    bodyGroup.add(tailGroup);

    const tailCenter = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 12), matDeepSage);
    tailCenter.rotation.x = -Math.PI / 2;
    tailCenter.scale.set(1.2, 1, 0.32);
    tailCenter.position.set(0, 0, -0.24);
    tailGroup.add(tailCenter);

    [-0.12, 0.12].forEach((xOff, idx) => {
      const sideTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 10), matDeepSage);
      sideTail.rotation.x = -Math.PI / 2;
      sideTail.rotation.z = idx === 0 ? 0.24 : -0.24;
      sideTail.scale.set(1.1, 1, 0.28);
      sideTail.position.set(xOff, -0.01, -0.2);
      tailGroup.add(sideTail);
    });

    // Wings
    function createWing(side: number) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.46, 0.08, -0.04);

      const wingMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), matDeepSage);
      wingMesh.scale.set(0.36, 0.76, 1.25);
      wingMesh.position.set(side * 0.05, -0.08, -0.08);
      wingMesh.rotation.z = side * -0.18;
      wingPivot.add(wingMesh);

      const wingStripe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), matMint);
      wingStripe.scale.set(0.28, 0.32, 1.05);
      wingStripe.position.set(side * 0.09, -0.03, -0.05);
      wingPivot.add(wingStripe);

      return wingPivot;
    }

    const leftWing = createWing(-1);
    const rightWing = createWing(1);
    bodyGroup.add(leftWing);
    bodyGroup.add(rightWing);

    // Head Group (cursor tracking)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 0.08);
    bodyGroup.add(headGroup);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.41, 30, 24), matSage);
    headMesh.scale.set(1.02, 0.96, 1.0);
    headMesh.position.set(0, 0.14, 0.02);
    headGroup.add(headMesh);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 12), matDeepSage);
    crest.position.set(0, 0.56, -0.05);
    crest.rotation.x = -0.35;
    headGroup.add(crest);

    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 16), matBeak);
    upperBeak.rotation.x = Math.PI / 2 + 0.08;
    upperBeak.scale.set(1.0, 1.0, 0.72);
    upperBeak.position.set(0, 0.11, 0.47);
    headGroup.add(upperBeak);

    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 14), matBeak);
    lowerBeak.rotation.x = Math.PI / 2 - 0.12;
    lowerBeak.scale.set(0.95, 1.0, 0.55);
    lowerBeak.position.set(0, 0.05, 0.42);
    headGroup.add(lowerBeak);

    const eyes: THREE.Group[] = [];
    [-1, 1].forEach((side) => {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(side * 0.21, 0.21, 0.32);

      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), matEye);
      eyeHolder.add(eyeBall);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), matWhite);
      catchlight.position.set(side * 0.018, 0.024, 0.055);
      eyeHolder.add(catchlight);

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), matTerracotta);
      cheek.scale.set(1.1, 0.65, 0.4);
      cheek.position.set(side * 0.26, 0.09, 0.27);
      headGroup.add(cheek);

      headGroup.add(eyeHolder);
      eyes.push(eyeHolder);
    });

    // Click Sparkles Pool
    interface Sparkle {
      mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
      vx: number;
      vy: number;
      vz: number;
      life: number;
    }
    const sparkles: Sparkle[] = [];
    const sparkleColors = [0xaae9ce, 0xd97736, 0x2e6b56];
    for (let i = 0; i < 6; i++) {
      const spMat = new THREE.MeshBasicMaterial({
        color: sparkleColors[i % sparkleColors.length],
        transparent: true,
        opacity: 0,
      });
      const spMesh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), spMat);
      spMesh.visible = false;
      scene.add(spMesh);
      sparkles.push({ mesh: spMesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }

    let targetYaw = 0;
    let targetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;
    let hopY = 0;
    let hopVel = 0;
    let spinAngle = 0;
    let flapTimer = 0;
    let blinkTimer = 3.2;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / Math.max(window.innerWidth * 0.35, 220);
      const dy = (e.clientY - cy) / Math.max(window.innerHeight * 0.35, 220);
      targetYaw = Math.max(-0.72, Math.min(0.72, dx * 0.68));
      targetPitch = Math.max(-0.45, Math.min(0.45, dy * 0.45));
    };

    const handlePointerLeave = () => {
      targetYaw = 0;
      targetPitch = 0;
    };

    const triggerReaction = () => {
      hopVel = 0.135;
      flapTimer = 0.85;
      spinAngle = Math.PI * 2;
      blinkTimer = 0.18;

      sparkles.forEach((sp, i) => {
        const angle = (i / sparkles.length) * Math.PI * 2 + Math.random() * 0.4;
        sp.mesh.position.set(Math.cos(angle) * 0.35, 0.55, Math.sin(angle) * 0.35);
        sp.vx = Math.cos(angle) * (0.025 + Math.random() * 0.02);
        sp.vy = 0.045 + Math.random() * 0.03;
        sp.vz = Math.sin(angle) * (0.025 + Math.random() * 0.02);
        sp.life = 1.0;
        sp.mesh.visible = true;
        sp.mesh.material.opacity = 1;
      });
    };

    triggerRef.current = triggerReaction;

    const handleResize = () => {
      const w = stage.clientWidth || 320;
      const h = stage.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      currentYaw += (targetYaw - currentYaw) * 0.12;
      currentPitch += (targetPitch - currentPitch) * 0.12;
      headGroup.rotation.y = currentYaw;
      headGroup.rotation.x = currentPitch;
      headGroup.rotation.z = -currentYaw * 0.14;

      if (!prefersReducedMotion) {
        const idleBob = Math.sin(elapsed * 2.4) * 0.025;
        bodyGroup.position.y = 0.56 + idleBob + hopY;
        tailGroup.rotation.x = 0.32 + Math.sin(elapsed * 2.1) * 0.05;
        leafGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      } else {
        bodyGroup.position.y = 0.56 + hopY;
      }

      if (hopY > 0 || hopVel !== 0) {
        hopY += hopVel;
        hopVel -= 0.0085;
        if (hopY <= 0) {
          hopY = 0;
          hopVel = 0;
        }
      }

      const shadowScale = Math.max(0.65, 1 - hopY * 0.38);
      groundShadow.scale.set(1.25 * shadowScale, 0.55 * shadowScale, 1);
      shadowMat.opacity = Math.max(0.03, 0.07 - hopY * 0.04);

      if (spinAngle > 0.01) {
        const step = spinAngle * 0.16;
        bodyGroup.rotation.y += step;
        spinAngle -= step;
      } else if (spinAngle !== 0) {
        bodyGroup.rotation.y = 0;
        spinAngle = 0;
      }

      if (flapTimer > 0) {
        flapTimer = Math.max(0, flapTimer - dt);
        const flap = Math.sin(elapsed * 28) * 0.62;
        leftWing.rotation.z = -0.35 - Math.abs(flap);
        rightWing.rotation.z = 0.35 + Math.abs(flap);
      } else if (!prefersReducedMotion) {
        const subtleFlap = Math.sin(elapsed * 2.4) * 0.04;
        leftWing.rotation.z = -subtleFlap;
        rightWing.rotation.z = subtleFlap;
      }

      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkTimer = 3.4 + Math.random() * 2.2;
      }
      const isBlinking = blinkTimer < 0.14;
      const eyeScaleY = isBlinking ? 0.12 : 1;
      eyes.forEach((eye) => {
        eye.scale.y += (eyeScaleY - eye.scale.y) * 0.45;
      });

      sparkles.forEach((sp) => {
        if (sp.life > 0) {
          sp.mesh.position.x += sp.vx;
          sp.mesh.position.y += sp.vy;
          sp.mesh.position.z += sp.vz;
          sp.vy -= 0.0012;
          sp.life -= dt * 1.45;
          sp.mesh.material.opacity = Math.max(0, sp.life);
          sp.mesh.scale.setScalar(Math.max(0.2, sp.life));
          if (sp.life <= 0) {
            sp.mesh.visible = false;
          }
        }
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
      triggerRef.current = null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === stage) {
        stage.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={stageRef}
      onClick={() => triggerRef.current?.()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerRef.current?.();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label="Interactive 3D forest songbird figurine. Move your cursor to make it look, and click to see it react."
      className="w-56 h-56 sm:w-72 sm:h-72 lg:w-80 lg:h-80 relative cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
    >
      {!webglReady && (
        <svg
          viewBox="0 0 180 180"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="Forest songbird figurine perched on a sage branch"
        >
          <ellipse cx="90" cy="148" rx="42" ry="5" fill="#DBE5DE" />
          <path d="M34 134 Q88 128 146 132" fill="none" stroke="#707974" strokeWidth="4" strokeLinecap="round" />
          <g className="anim-leaf-sway" style={{ transformBox: 'fill-box', transformOrigin: 'bottom left' }}>
            <path d="M132 131 C138 118, 152 116, 155 126 C149 133, 138 134, 132 131 Z" fill="#2E6B56" />
            <path d="M134 130 Q144 126 151 125" fill="none" stroke="#AAE9CE" strokeWidth="1.5" strokeLinecap="round" />
          </g>
          <path d="M84 122 L82 132 M96 122 L98 131" fill="none" stroke="#707974" strokeWidth="2.5" strokeLinecap="round" />
          <g className="anim-bird-bob" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <path d="M58 96 L32 82 L38 98 L28 102 L54 106 Z" fill="#10533F" />
            <path
              d="M54 96 C54 66, 78 48, 102 52 C122 55, 132 72, 128 92 C124 114, 104 124, 82 122 C66 120, 54 110, 54 96 Z"
              fill="#2E6B56"
            />
            <path
              d="M92 78 C108 78, 124 88, 124 102 C120 115, 104 122, 86 120 C76 112, 78 86, 92 78 Z"
              fill="#D97736"
            />
            <g className="anim-wing-flutter" style={{ transformBox: 'fill-box', transformOrigin: '85% 30%' }}>
              <path
                d="M64 86 C64 72, 82 68, 96 76 C98 88, 86 102, 70 100 C64 98, 64 92, 64 86 Z"
                fill="#10533F"
              />
              <path d="M70 84 C74 78, 84 76, 90 80" fill="none" stroke="#95D3BA" strokeWidth="2" strokeLinecap="round" />
            </g>
            <path d="M126 70 L142 75 L126 81 Z" fill="#B86B11" />
            <g className="anim-eye-blink" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
              <circle cx="114" cy="68" r="4" fill="#191C1A" />
              <circle cx="115.2" cy="66.8" r="1.2" fill="#FFFFFF" />
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}
