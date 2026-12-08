'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useTheme } from '@/context/ThemeContext';

export default function Background3DScene() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      // Gracefully skip if WebGL is unavailable in the environment
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, 0.2, 10.5);

    // =========================================================
    // LIGHTING
    // =========================================================
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(6, 8, 9);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff6b2b, 1.35);
    rimLight.position.set(-7, -3, 5);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0xffe600, 1.4, 24);
    accentPoint.position.set(2, 4, 6);
    scene.add(accentPoint);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // =========================================================
    // 1. 3D TWIN-BELL ALARM CLOCK (Inspired by user's reference)
    // =========================================================
    const clockHeroGroup = new THREE.Group();
    const clockTiltGroup = new THREE.Group();
    clockHeroGroup.add(clockTiltGroup);
    scene.add(clockHeroGroup);

    const creamBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf7f1e3,
        roughness: 0.35,
        metalness: 0.12,
      })
    );
    const darkMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x222222,
        roughness: 0.28,
        metalness: 0.78,
      })
    );
    const brassChromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9d4c7,
        roughness: 0.22,
        metalness: 0.88,
      })
    );
    const dialMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfffcf0,
        roughness: 0.65,
        metalness: 0.04,
      })
    );
    const orangeAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff4d00,
        roughness: 0.35,
        metalness: 0.2,
        emissive: 0xff4d00,
        emissiveIntensity: 0.18,
      })
    );

    // Main cylindrical clock body
    const bodyGeo = trackGeo(new THREE.CylinderGeometry(1.32, 1.32, 0.68, 48));
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, creamBodyMat);
    clockTiltGroup.add(bodyMesh);

    // Back dark cap
    const backGeo = trackGeo(new THREE.CylinderGeometry(1.26, 1.26, 0.08, 40));
    backGeo.rotateX(Math.PI / 2);
    const backMesh = new THREE.Mesh(backGeo, darkMetalMat);
    backMesh.position.z = -0.34;
    clockTiltGroup.add(backMesh);

    // Front bezel torus ring
    const bezelGeo = trackGeo(new THREE.TorusGeometry(1.3, 0.075, 20, 64));
    const bezelMesh = new THREE.Mesh(bezelGeo, brassChromeMat);
    bezelMesh.position.z = 0.33;
    clockTiltGroup.add(bezelMesh);

    // Recessed dial circle
    const dialGeo = trackGeo(new THREE.CircleGeometry(1.23, 48));
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.z = 0.35;
    clockTiltGroup.add(dialMesh);

    // 12 raised 3D hour markers
    const majorTickGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.17, 0.025));
    const minorTickGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.1, 0.02));
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const isCardinal = i % 3 === 0;
      const tick = new THREE.Mesh(
        isCardinal ? majorTickGeo : minorTickGeo,
        darkMetalMat
      );
      const radius = 1.02;
      tick.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, 0.365);
      tick.rotation.z = -angle;
      clockTiltGroup.add(tick);
    }

    // Live 3D clock hands (pivoted around center)
    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.385;
    const hourHandGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.62, 0.025));
    hourHandGeo.translate(0, 0.24, 0);
    hourPivot.add(new THREE.Mesh(hourHandGeo, darkMetalMat));
    clockTiltGroup.add(hourPivot);

    const minutePivot = new THREE.Group();
    minutePivot.position.z = 0.405;
    const minuteHandGeo = trackGeo(new THREE.BoxGeometry(0.058, 0.88, 0.025));
    minuteHandGeo.translate(0, 0.36, 0);
    minutePivot.add(new THREE.Mesh(minuteHandGeo, darkMetalMat));
    clockTiltGroup.add(minutePivot);

    const secondPivot = new THREE.Group();
    secondPivot.position.z = 0.425;
    const secondHandGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.98, 0.018));
    secondHandGeo.translate(0, 0.36, 0);
    secondPivot.add(new THREE.Mesh(secondHandGeo, orangeAccentMat));
    clockTiltGroup.add(secondPivot);

    // Center pin
    const centerCapGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20));
    centerCapGeo.rotateX(Math.PI / 2);
    const centerCap = new THREE.Mesh(centerCapGeo, orangeAccentMat);
    centerCap.position.z = 0.43;
    clockTiltGroup.add(centerCap);

    // Twin bells (left and right domes) + stems
    const bellGeo = trackGeo(
      new THREE.SphereGeometry(0.44, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58)
    );
    const stemGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.32, 16));

    [-1, 1].forEach((side) => {
      const bellHolder = new THREE.Group();
      bellHolder.rotation.z = side * -0.62;
      const stem = new THREE.Mesh(stemGeo, brassChromeMat);
      stem.position.y = 1.42;
      bellHolder.add(stem);

      const bell = new THREE.Mesh(bellGeo, creamBodyMat);
      bell.position.y = 1.48;
      bellHolder.add(bell);

      clockTiltGroup.add(bellHolder);
    });

    // Top arched handle
    const handleGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.04, 16, 40, Math.PI));
    const handleMesh = new THREE.Mesh(handleGeo, brassChromeMat);
    handleMesh.position.set(0, 1.32, -0.04);
    clockTiltGroup.add(handleMesh);

    // Central hammer striker
    const hammerGroup = new THREE.Group();
    hammerGroup.position.set(0, 1.32, 0);
    const hammerStemGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 12));
    const hammerStem = new THREE.Mesh(hammerStemGeo, brassChromeMat);
    hammerStem.position.y = 0.17;
    hammerGroup.add(hammerStem);

    const hammerHeadGeo = trackGeo(new THREE.SphereGeometry(0.085, 16, 16));
    const hammerHead = new THREE.Mesh(hammerHeadGeo, darkMetalMat);
    hammerHead.position.y = 0.35;
    hammerGroup.add(hammerHead);
    clockTiltGroup.add(hammerGroup);

    // Two angled feet
    const footGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 0.32, 16));
    [-1, 1].forEach((side) => {
      const footHolder = new THREE.Group();
      footHolder.rotation.z = side * 0.54;
      const foot = new THREE.Mesh(footGeo, brassChromeMat);
      foot.position.y = -1.42;
      footHolder.add(foot);
      clockTiltGroup.add(footHolder);
    });

    // =========================================================
    // 2. 3D PINNED STICKY NOTE WITH BLUE PUSHPIN
    // =========================================================
    const noteGroup = new THREE.Group();
    const noteBodyGeo = trackGeo(new THREE.BoxGeometry(1.72, 1.62, 0.05));
    const noteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe600,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const noteMesh = new THREE.Mesh(noteBodyGeo, noteMat);
    noteGroup.add(noteMesh);

    // Subtle neo-brutalist outline on sticky note
    const noteEdges = trackGeo(new THREE.EdgesGeometry(noteBodyGeo));
    const noteEdgeMat = trackMat(
      new THREE.LineBasicMaterial({ color: 0x141514, transparent: true, opacity: 0.65 })
    );
    noteGroup.add(new THREE.LineSegments(noteEdges, noteEdgeMat));

    // Embossed task lines on the sticky note
    const noteLineGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.065, 0.02));
    for (let i = 0; i < 3; i++) {
      const lineMesh = new THREE.Mesh(noteLineGeo, darkMetalMat);
      lineMesh.position.set(-0.08 + (i === 2 ? -0.14 : 0), 0.18 - i * 0.28, 0.032);
      if (i === 2) lineMesh.scale.x = 0.75;
      noteGroup.add(lineMesh);
    }

    // Glossy Blue 3D Pushpin (from uploaded image)
    const pinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0066ff,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    const pinCollarGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.07, 20));
    pinCollarGeo.rotateX(Math.PI / 2);
    const pinCollar = new THREE.Mesh(pinCollarGeo, pinMat);
    pinCollar.position.set(0.06, 0.62, 0.06);
    noteGroup.add(pinCollar);

    const pinHeadGeo = trackGeo(new THREE.SphereGeometry(0.115, 20, 20));
    const pinHead = new THREE.Mesh(pinHeadGeo, pinMat);
    pinHead.position.set(0.06, 0.62, 0.15);
    noteGroup.add(pinHead);

    noteGroup.position.set(1.25, 0.78, -0.75);
    noteGroup.rotation.set(0.08, -0.12, -0.07);
    clockHeroGroup.add(noteGroup);

    // =========================================================
    // 3. FLOATING 3D CHRONO-GYRO & PRODUCTIVITY SATELLITES
    // =========================================================
    const gyroGroup = new THREE.Group();
    scene.add(gyroGroup);

    const cyanMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        roughness: 0.3,
        metalness: 0.35,
      })
    );
    const limeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xccff00,
        roughness: 0.35,
        metalness: 0.25,
      })
    );
    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x252525,
        roughness: 0.3,
        metalness: 0.75,
      })
    );

    const outerRingGeo = trackGeo(new THREE.TorusGeometry(1.15, 0.045, 16, 56));
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    gyroGroup.add(outerRing);

    const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.84, 0.038, 16, 48));
    const innerRing = new THREE.Mesh(innerRingGeo, orangeAccentMat);
    innerRing.rotation.x = Math.PI / 3;
    gyroGroup.add(innerRing);

    const coreOctaGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const coreOcta = new THREE.Mesh(coreOctaGeo, cyanMat);
    gyroGroup.add(coreOcta);
    const coreOctaWire = new THREE.LineSegments(
      trackGeo(new THREE.EdgesGeometry(coreOctaGeo)),
      noteEdgeMat
    );
    coreOcta.add(coreOctaWire);

    // Floating geometric schedule cubes / polyhedra across depth
    interface SatelliteItem {
      mesh: THREE.Object3D;
      basePos: THREE.Vector3;
      speed: number;
      amp: number;
      rotSpeed: THREE.Vector3;
      phase: number;
    }

    const satellites: SatelliteItem[] = [];
    const cubeGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.55, 0.55));
    const icosaGeo = trackGeo(new THREE.IcosahedronGeometry(0.38, 0));

    const satSpecs: {
      geo: THREE.BufferGeometry;
      mat: THREE.Material;
      pos: [number, number, number];
      speed: number;
      amp: number;
    }[] = [
      { geo: cubeGeo, mat: limeMat, pos: [-4.8, 2.5, -2.5], speed: 0.8, amp: 0.28 },
      { geo: icosaGeo, mat: orangeAccentMat, pos: [4.7, -2.2, -2.0], speed: 1.0, amp: 0.32 },
      { geo: cubeGeo, mat: noteMat, pos: [1.4, -2.7, -3.2], speed: 0.65, amp: 0.25 },
      { geo: icosaGeo, mat: cyanMat, pos: [-1.8, 2.9, -3.8], speed: 0.75, amp: 0.24 },
    ];

    satSpecs.forEach((spec, idx) => {
      const holder = new THREE.Group();
      const mesh = new THREE.Mesh(spec.geo, spec.mat);
      const wire = new THREE.LineSegments(
        trackGeo(new THREE.EdgesGeometry(spec.geo)),
        noteEdgeMat
      );
      mesh.add(wire);
      holder.add(mesh);
      holder.position.set(...spec.pos);
      scene.add(holder);

      satellites.push({
        mesh: holder,
        basePos: new THREE.Vector3(...spec.pos),
        speed: spec.speed,
        amp: spec.amp,
        rotSpeed: new THREE.Vector3(0.25 + idx * 0.08, 0.35 + idx * 0.06, 0.18),
        phase: idx * 1.4,
      });
    });

    // =========================================================
    // RESPONSIVE PLACEMENT & INTERACTION STATE
    // =========================================================
    const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };
    let scrollProgress = 0;
    let gyroBaseY = 0.95;

    const updateResponsiveLayout = () => {
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      if (w < 640) {
        camera.position.z = 13.5;
        clockHeroGroup.position.set(-0.35, -0.25, -1.6);
        clockHeroGroup.scale.setScalar(0.76);
        gyroBaseY = 2.6;
        gyroGroup.position.set(1.6, gyroBaseY, -2.8);
        gyroGroup.scale.setScalar(0.68);
      } else if (w < 1024) {
        camera.position.z = 11.8;
        clockHeroGroup.position.set(-2.1, -0.3, -1.2);
        clockHeroGroup.scale.setScalar(0.88);
        gyroBaseY = 1.4;
        gyroGroup.position.set(2.9, gyroBaseY, -2.2);
        gyroGroup.scale.setScalar(0.82);
      } else {
        camera.position.z = 10.5;
        clockHeroGroup.position.set(-3.35, -0.35, -0.9);
        clockHeroGroup.scale.setScalar(1.0);
        gyroBaseY = 0.95;
        gyroGroup.position.set(3.85, gyroBaseY, -1.5);
        gyroGroup.scale.setScalar(0.98);
      }
    };

    updateResponsiveLayout();

    const handleMouseMove = (e: MouseEvent) => {
      pointer.targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      pointer.targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };

    const handleScroll = () => {
      const docHeight = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      scrollProgress = Math.min(Math.max(window.scrollY / docHeight, 0), 1);
    };

    window.addEventListener('resize', updateResponsiveLayout);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    // =========================================================
    // ANIMATION LOOP (60FPS, LIVE CLOCK HANDS + THEME REACTIVE)
    // =========================================================
    let rafId = 0;
    const startTime = performance.now();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = (performance.now() - startTime) / 1000;

      // Sync theme-reactive colors & lighting smoothly
      const isDark = themeRef.current === 'dark';
      ambientLight.intensity = isDark ? 0.85 : 1.25;
      keyLight.intensity = isDark ? 2.4 : 2.1;
      rimLight.color.setHex(isDark ? 0xff4d00 : 0x00c2ff);
      rimLight.intensity = isDark ? 1.85 : 1.15;
      ringMat.color.setHex(isDark ? 0xf4f3ef : 0x252525);
      noteEdgeMat.color.setHex(isDark ? 0xffffff : 0x141514);
      noteEdgeMat.opacity = isDark ? 0.55 : 0.65;

      // Real-time local clock angles
      const now = new Date();
      const secs = now.getSeconds() + now.getMilliseconds() / 1000;
      const mins = now.getMinutes() + secs / 60;
      const hrs = (now.getHours() % 12) + mins / 60;

      secondPivot.rotation.z = -(secs / 60) * Math.PI * 2;
      minutePivot.rotation.z = -(mins / 60) * Math.PI * 2;
      hourPivot.rotation.z = -(hrs / 12) * Math.PI * 2;

      if (!prefersReducedMotion) {
        // Damped mouse & scroll interpolation
        pointer.x += (pointer.targetX - pointer.x) * 0.06;
        pointer.y += (pointer.targetY - pointer.y) * 0.06;

        // Clock hero float + gentle 3D tilt following cursor and scroll
        clockTiltGroup.rotation.y = 0.24 + pointer.x * 0.22 + Math.sin(elapsed * 0.6) * 0.08;
        clockTiltGroup.rotation.x = -0.06 - pointer.y * 0.14 + Math.cos(elapsed * 0.5) * 0.05;
        clockTiltGroup.position.y = Math.sin(elapsed * 1.1) * 0.16 + scrollProgress * 0.45;

        // Subtle periodic alarm hammer rattle every 6 seconds
        const chimeCycle = elapsed % 6;
        if (chimeCycle < 0.75) {
          hammerGroup.rotation.z = Math.sin(elapsed * 48) * 0.22;
        } else {
          hammerGroup.rotation.z *= 0.85;
        }

        // Sticky note independent float
        noteGroup.position.y = 0.78 + Math.sin(elapsed * 0.9 + 1.2) * 0.12;
        noteGroup.rotation.y = -0.12 + pointer.x * 0.12 + Math.sin(elapsed * 0.55) * 0.06;

        // Chrono-Gyro precession
        gyroGroup.rotation.y = elapsed * 0.28 + pointer.x * 0.25 + scrollProgress * Math.PI * 0.6;
        gyroGroup.rotation.x = elapsed * 0.16 - pointer.y * 0.18;
        gyroGroup.position.y = gyroBaseY + Math.sin(elapsed * 0.85) * 0.22 - scrollProgress * 0.35;
        outerRing.rotation.z = elapsed * 0.35;
        innerRing.rotation.y = -elapsed * 0.55;
        coreOcta.rotation.y = elapsed * 0.7;
        coreOcta.rotation.x = elapsed * 0.45;

        // Floating satellite cubes/polyhedra
        satellites.forEach((sat) => {
          sat.mesh.position.y = sat.basePos.y + Math.sin(elapsed * sat.speed + sat.phase) * sat.amp;
          sat.mesh.position.x = sat.basePos.x + pointer.x * 0.35;
          sat.mesh.rotation.x = elapsed * sat.rotSpeed.x;
          sat.mesh.rotation.y = elapsed * sat.rotSpeed.y;
          sat.mesh.rotation.z = elapsed * sat.rotSpeed.z;
        });

        // Gentle camera parallax
        camera.position.x += (pointer.x * 0.35 - camera.position.x) * 0.05;
        camera.position.y += (0.2 - pointer.y * 0.25 - camera.position.y) * 0.05;
        camera.lookAt(0, 0, -1.2);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateResponsiveLayout);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('scroll', handleScroll);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden opacity-85 dark:opacity-90 transition-opacity duration-300"
      aria-hidden="true"
    />
  );
}
