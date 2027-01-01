import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { VisualizerConfig } from '../types/audio';
import type { EngineMeterSnapshot } from '../audio/vocalEngine';

interface Stage3DProps {
  config: VisualizerConfig;
  darkMode: boolean;
  metersRef: React.MutableRefObject<EngineMeterSnapshot | null>;
  className?: string;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const shade = 112 + Math.floor(Math.sin(y * 0.43) * 14 + Math.random() * 20);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createStageFloorTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = dark ? '#111318' : '#dcd9d0';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.045)' : 'rgba(24,23,21,0.065)';
    ctx.lineWidth = 1;
    // Concentric acoustic stage rings
    for (let r = 48; r <= 248; r += 40) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Subtle radial ticks
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 48, 256 + Math.sin(a) * 48);
      ctx.lineTo(256 + Math.cos(a) * 248, 256 + Math.sin(a) * 248);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0,0,0,0.62)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

function createVolumetricBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

export function Stage3D({ config, darkMode, metersRef, className = '' }: Stage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef(config);
  const darkRef = useRef(darkMode);
  const [webglLost, setWebglLost] = useState(false);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    darkRef.current = darkMode;
  }, [darkMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'voxterra-stage-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgDark = new THREE.Color('#0c0e13');
    const bgLight = new THREE.Color('#ebe8e0');
    scene.background = darkRef.current ? bgDark.clone() : bgLight.clone();
    scene.fog = new THREE.FogExp2(darkRef.current ? 0x0c0e13 : 0xebe8e0, 0.068);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    let camYaw = 0.35;
    let camPitch = 0.30;
    let camDist = 11.8;

    // Warm/cool balanced studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd9e4f5, 0x3b2c1e, darkRef.current ? 0.85 : 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffead2, 1.9);
    keyLight.position.set(6, 11, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    // 4 customizable orbiting stage spotlights + emitter cones
    const spotLights: THREE.PointLight[] = [];
    const spotMarkers: THREE.Mesh[] = [];
    const coneGeo = new THREE.ConeGeometry(1.1, 3.8, 18, 1, true);
    const spotBeams: THREE.Mesh[] = [];
    const orbGeo = new THREE.SphereGeometry(0.16, 12, 12);

    const beamAlphaTex = createVolumetricBeamTexture();

    for (let i = 0; i < 4; i++) {
      const cfg = configRef.current.spotlights[i];
      const light = new THREE.PointLight(cfg?.color || '#d98c3f', cfg?.intensity || 1.5, 24, 1.5);
      scene.add(light);
      spotLights.push(light);

      const markerMat = new THREE.MeshStandardMaterial({
        color: cfg?.color || '#d98c3f',
        emissive: cfg?.color || '#d98c3f',
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.8,
      });
      const marker = new THREE.Mesh(orbGeo, markerMat);
      scene.add(marker);
      spotMarkers.push(marker);

      const beamMat = new THREE.MeshBasicMaterial({
        color: cfg?.color || '#d98c3f',
        alphaMap: beamAlphaTex,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(coneGeo, beamMat);
      scene.add(beam);
      spotBeams.push(beam);
    }

    // Shared procedural PBR textures
    const bumpTex = createBrushedMetalTexture();
    const floorTexDark = createStageFloorTexture(true);
    const floorTexLight = createStageFloorTexture(false);
    const floorTexAniso = renderer.capabilities.getMaxAnisotropy();
    floorTexDark.anisotropy = floorTexAniso;
    floorTexLight.anisotropy = floorTexAniso;

    const floorGeo = new THREE.CircleGeometry(42, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkRef.current ? floorTexDark : floorTexLight,
      roughness: 0.24,
      metalness: 0.28,
      bumpMap: bumpTex,
      bumpScale: 0.006,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    // Subtle acoustic pedestal ring directly under sculpture
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x22252c,
      roughness: 0.35,
      metalness: 0.68,
      bumpMap: bumpTex,
      bumpScale: 0.01,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.65, 0.16, 48), plinthMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = !isSoftwareGl;
    scene.add(plinth);

    const trimRingMat = new THREE.MeshStandardMaterial({
      color: 0xd98c3f,
      roughness: 0.22,
      metalness: 0.92,
    });
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.035, 12, 64), trimRingMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.165;
    scene.add(trimRing);

    // Soft radial contact shadow disc
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 32),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.175;
    scene.add(contactShadow);

    // Hero composite materials (varied roughness/metalness per Three.js directives)
    const coreBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd98c3f,
      metalness: 0.88,
      roughness: 0.22,
      bumpMap: bumpTex,
      bumpScale: 0.015,
    });
    const slateShellMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f3a,
      metalness: 0.55,
      roughness: 0.52,
    });
    const tealAccentMat = new THREE.MeshStandardMaterial({
      color: 0x3ea69a,
      metalness: 0.72,
      roughness: 0.26,
      emissive: 0x16423d,
      emissiveIntensity: 0.35,
    });
    const glassShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4e8d6,
      metalness: 0.1,
      roughness: 0.12,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.42,
      clearcoat: 1.0,
      depthWrite: false,
    });

    // Build 5 switchable composite vocal sculptures (all 3-10 part groups)
    const sculptureRoot = new THREE.Group();
    sculptureRoot.position.y = 2.35;
    scene.add(sculptureRoot);

    const buildSculptureSphere = () => {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 2), coreBrassMat);
      core.castShadow = !isSoftwareGl;
      g.add(core);
      const innerCage = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.045, 16, 48), slateShellMat);
      innerCage.castShadow = !isSoftwareGl;
      g.add(innerCage);
      const outerCage = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.032, 16, 56), tealAccentMat);
      outerCage.rotation.x = Math.PI / 2.2;
      g.add(outerCage);
      const meridian = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.028, 12, 48), coreBrassMat);
      meridian.rotation.y = Math.PI / 2;
      g.add(meridian);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(1.22, 24, 24), glassShellMat);
      halo.renderOrder = 2;
      g.add(halo);
      return g;
    };

    const buildSculptureTorus = () => {
      const g = new THREE.Group();
      const main = new THREE.Mesh(new THREE.TorusKnotGeometry(0.92, 0.24, 72, 14, 2, 3), coreBrassMat);
      main.castShadow = !isSoftwareGl;
      g.add(main);
      const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), tealAccentMat);
      g.add(heart);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.04, 12, 64), slateShellMat);
      collar.rotation.x = Math.PI / 2;
      g.add(collar);
      return g;
    };

    const buildSculptureRings = () => {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const radius = 0.55 + i * 0.28;
        const mat = i % 2 === 0 ? coreBrassMat : i === 3 ? tealAccentMat : slateShellMat;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 14, 56), mat);
        ring.rotation.x = i * 0.45;
        ring.rotation.y = i * 0.65;
        ring.castShadow = !isSoftwareGl;
        g.add(ring);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), tealAccentMat);
      g.add(core);
      return g;
    };

    const buildSculptureLattice = () => {
      const g = new THREE.Group();
      const cage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.32, 0), slateShellMat);
      cage.castShadow = !isSoftwareGl;
      g.add(cage);
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.62, 1)),
        new THREE.LineBasicMaterial({ color: 0xd98c3f }),
      );
      g.add(wire);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), coreBrassMat);
      g.add(core);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.035, 12, 40), tealAccentMat);
      crown.rotation.x = Math.PI / 2;
      g.add(crown);
      return g;
    };

    const buildSculptureTotem = () => {
      const g = new THREE.Group();
      const heights = [-1.1, -0.55, 0, 0.55, 1.1];
      const radii = [0.68, 0.52, 0.78, 0.48, 0.34];
      heights.forEach((y, i) => {
        const mat = i % 2 === 0 ? coreBrassMat : i === 3 ? tealAccentMat : slateShellMat;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(radii[i] * 0.78, radii[i], 0.42, 8), mat);
        seg.position.y = y;
        seg.rotation.y = i * 0.38;
        seg.castShadow = !isSoftwareGl;
        g.add(seg);
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.04, 12, 48), tealAccentMat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      return g;
    };

    const shapesMap: Record<VisualizerConfig['shape'], THREE.Group> = {
      sphere: buildSculptureSphere(),
      torus: buildSculptureTorus(),
      rings: buildSculptureRings(),
      lattice: buildSculptureLattice(),
      totem: buildSculptureTotem(),
    };
    Object.entries(shapesMap).forEach(([k, grp]) => {
      grp.visible = k === configRef.current.shape;
      sculptureRoot.add(grp);
    });

    // Instanced 64-bar radial FFT spectrum monoliths
    const BAR_COUNT = 64;
    const barGeo = new THREE.BoxGeometry(0.11, 1, 0.19);
    barGeo.translate(0, 0.5, 0); // bottom-center pivot so bars rise cleanly from plinth
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.72,
    });
    const spectrumBars = new THREE.InstancedMesh(barGeo, barMat, BAR_COUNT);
    spectrumBars.frustumCulled = false;
    spectrumBars.receiveShadow = !isSoftwareGl;
    spectrumBars.castShadow = !isSoftwareGl;
    scene.add(spectrumBars);

    // Subtle reflective mirror halo rings on stage floor
    const rippleRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.Mesh(
        new THREE.TorusGeometry(2.9 + i * 1.15, 0.018, 8, 72),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xd98c3f : 0x3ea69a,
          transparent: true,
          opacity: 0.28 - i * 0.07,
        }),
      );
      rm.rotation.x = Math.PI / 2;
      rm.position.y = 0.04;
      scene.add(rm);
      rippleRings.push(rm);
    }

    // Pointer drag orbit controls (works smoothly on both desktop & mobile touch)
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      camYaw -= dx * 0.007;
      camPitch = Math.max(0.08, Math.min(1.05, camPitch + dy * 0.005));
    };
    const onPointerUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastDark = darkRef.current;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - prevTime) / 1000);
      prevTime = now;
      elapsed += dt;

      const cfg = configRef.current;
      const m = metersRef.current;
      const sub = m?.subEnergy ?? 0;
      const low = m?.lowEnergy ?? 0;
      const mid = m?.midEnergy ?? 0;
      const high = m?.highEnergy ?? 0;
      const react = cfg.reactivity;

      // Sync theme smoothly without re-mounting WebGL context
      if (darkRef.current !== lastDark) {
        lastDark = darkRef.current;
        const targetBg = lastDark ? bgDark : bgLight;
        scene.background = targetBg.clone();
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(targetBg);
        }
        floorMat.map = lastDark ? floorTexDark : floorTexLight;
        floorMat.needsUpdate = true;
        plinthMat.color.setHex(lastDark ? 0x22252c : 0xcdc9be);
        hemiLight.intensity = lastDark ? 0.85 : 1.25;
      }

      floorMat.roughness = Math.max(0.08, 0.55 - cfg.reflectionStrength * 0.44);

      // Update active sculpture shape visibility
      Object.entries(shapesMap).forEach(([k, grp]) => {
        grp.visible = k === cfg.shape;
      });

      // Organic idle + real-time audio reactivity on hero sculpture
      const breath = Math.sin(elapsed * 1.1) * 0.04;
      const energyScale = 1 + breath + (sub * 0.24 + mid * 0.18) * react;
      sculptureRoot.scale.set(energyScale, energyScale + low * 0.12 * react, energyScale);
      sculptureRoot.position.y = 2.35 + Math.sin(elapsed * 0.9) * 0.14 + sub * 0.25 * react;
      sculptureRoot.rotation.y += dt * (cfg.rotationSpeed + mid * 0.9 * react);
      sculptureRoot.rotation.x = Math.sin(elapsed * 0.45) * 0.18 + high * 0.16 * react;

      // Inner sub-parts counter-rotate dynamically with vocal formant energy
      const activeGroup = shapesMap[cfg.shape];
      activeGroup.children.forEach((child, ci) => {
        if (ci > 0) {
          child.rotation.z += dt * (0.28 + ci * 0.15 + mid * 0.7 * react) * (ci % 2 === 0 ? 1 : -1);
        }
      });

      // Update 4 customizable orbiting stage spotlights
      const bands = [sub, low, mid, high];
      const radius = 5.4;
      for (let i = 0; i < 4; i++) {
        const s = cfg.spotlights[i];
        if (!s) continue;
        const rad = (s.angle * Math.PI) / 180 + elapsed * s.orbitSpeed;
        const x = Math.cos(rad) * radius;
        const z = Math.sin(rad) * radius;
        const y = s.height + Math.sin(elapsed * 0.8 + i) * 0.45;
        spotLights[i].position.set(x, y, z);
        spotLights[i].color.set(s.color);
        spotLights[i].intensity = (s.intensity * (1 + bands[i] * 2.2 * react)) * (lastDark ? 1.0 : 0.72);

        spotMarkers[i].position.set(x, y, z);
        const mMat = spotMarkers[i].material as THREE.MeshStandardMaterial;
        mMat.color.set(s.color);
        mMat.emissive.set(s.color);

        spotBeams[i].position.set(x * 0.62, y * 0.56, z * 0.62);
        spotBeams[i].lookAt(0, 2.2, 0);
        spotBeams[i].rotateX(Math.PI / 2);
        const bMat = spotBeams[i].material as THREE.MeshBasicMaterial;
        bMat.color.set(s.color);
        bMat.opacity = (0.045 + bands[i] * 0.12 * react) * (lastDark ? 1 : 0.55);
      }

      // Update instanced 64-bar radial FFT spectrum
      const fft = m?.fftBins;
      const density = Math.max(24, Math.min(BAR_COUNT, cfg.spectrumDensity));
      const cA = cfg.spotlights[0]?.color || '#d98c3f';
      const cB = cfg.spotlights[1]?.color || '#3ea69a';
      for (let i = 0; i < BAR_COUNT; i++) {
        const visible = i < density;
        if (!visible) {
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          spectrumBars.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const angle = (i / density) * Math.PI * 2;
        const binIdx = Math.floor((i / density) * 60);
        const raw = fft ? fft[binIdx] / 255 : 0;
        const idleWave = 0.09 + 0.07 * Math.sin(elapsed * 2.1 + angle * 4);
        const h = Math.max(0.06, idleWave + raw * 2.35 * react);

        const r = 3.15;
        _dummy.position.set(Math.cos(angle) * r, 0.04, Math.sin(angle) * r);
        _dummy.rotation.set(0, -angle + Math.PI / 2, 0);
        _dummy.scale.set(1, h, 1);
        _dummy.updateMatrix();
        spectrumBars.setMatrixAt(i, _dummy.matrix);

        _color.set(cA).lerp(new THREE.Color(cB), (Math.sin(angle * 2) + 1) * 0.5);
        spectrumBars.setColorAt(i, _color);
      }
      spectrumBars.instanceMatrix.needsUpdate = true;
      if (spectrumBars.instanceColor) spectrumBars.instanceColor.needsUpdate = true;

      // Floor acoustic ripples
      rippleRings.forEach((rm, ri) => {
        const s = 1 + Math.sin(elapsed * 1.4 - ri * 0.9) * 0.03 + bands[ri] * 0.14 * react;
        rm.scale.set(s, s, 1);
        const mat = rm.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.16 + bands[ri] * 0.34 * react;
      });

      // Gentle camera orbit when not dragging
      if (!dragging) {
        camYaw += dt * 0.08;
      }
      camera.position.set(
        Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        Math.sin(camPitch) * camDist + 1.6,
        Math.cos(camYaw) * Math.cos(camPitch) * camDist,
      );
      camera.lookAt(0, 1.85, 0);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      floorTexDark.dispose();
      floorTexLight.dispose();
      bumpTex.dispose();
      beamAlphaTex.dispose();
      barGeo.dispose();
      barMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      coneGeo.dispose();
      orbGeo.dispose();
      renderer.dispose();
    };
  }, [metersRef]);

  if (webglLost) {
    return (
      <div className={`flex items-center justify-center bg-[#12141a] text-[#eceae4] p-6 text-center ${className}`}>
        <div>
          <p className="font-display text-lg font-medium">3D Acoustic Stage Unavailable</p>
          <p className="mt-1 text-sm text-[#9c9990]">WebGL context could not be initialized on this display. Audio synthesis and mixing remain fully active.</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className={`w-full h-full relative overflow-hidden ${className}`} aria-label="Interactive 3D sound-reactive acoustic stage" />;
}
