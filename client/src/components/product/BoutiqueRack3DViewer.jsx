import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw, Pause, Sparkles, Maximize2, Minimize2, Box } from 'lucide-react';

const COLOR_HEX_MAP = {
  black: '#151517',
  'olive green': '#4f5e32',
  olive: '#4f5e32',
  grey: '#8d939a',
  gray: '#8d939a',
  beige: '#cab69b',
  khaki: '#b8a282',
  brown: '#5c3f2e',
  charcoal: '#333840',
  'navy blue': '#192a4c',
  navy: '#192a4c',
  'blue denim': '#3b6fa0',
  white: '#efefef',
  cream: '#f3ebd8',
  maroon: '#6e1d24',
  red: '#b8252a',
  'baby pink': '#efb8ca'
};

const normalizeToken = (str = '') =>
  String(str)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const createVolumetricConeMaterial = (colorHex = 0xfff3de, opacity = 0.14) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        // Vertical attenuation from top spotlight (vUv.y = 1) down toward floor (vUv.y = 0)
        float verticalFade = smoothstep(0.0, 0.78, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        // Soft edge falloff so cone edges never look sharp
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(normalize(vNormal), viewDir)), 1.65);
        // Subtle volumetric shimmer wave
        float shimmer = 0.88 + 0.12 * sin(uTime * 1.4 + vUv.y * 8.0 + vUv.x * 6.2831);
        float alpha = verticalFade * fresnel * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

/**
 * Interactive Three.js 3D Boutique Rack & Apparel Viewer
 * - Procedural Studio HDRI Environment (PMREM + RoomEnvironment)
 * - Real-time Volumetric God-Ray Spotlight Cones & Dust Motes
 * - Interactive 360 Orbit + Auto-Rotate + Clickable Hanging Pants
 */
export const BoutiqueRack3DViewer = ({
  modelUrl = '/models/DD_Pant_Rack_Boutique.glb',
  activeColor = '',
  onSelectPantColor,
  heightClass = 'h-[380px] sm:h-[460px]',
  title = '3D Boutique Showroom · Studio HDRI',
  compact = false
}) => {
  const mountRef = useRef(null);
  const stateRef = useRef({
    pantMeshes: [],
    onSelectPantColor,
    autoRotate: true
  });
  stateRef.current.onSelectPantColor = onSelectPantColor;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [autoRotate, setAutoRotate] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    stateRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  // Highlight selected pant colour on the 3D rack (or gently tint single-pant hero mesh)
  useEffect(() => {
    const targetNorm = normalizeToken(activeColor);
    const meshes = stateRef.current.pantMeshes;
    if (!meshes.length) return;

    meshes.forEach((entry) => {
      const { mesh, colorKey, baseZ, baseEmissive } = entry;
      if (entry.isSingleHero && targetNorm) {
        const hex = COLOR_HEX_MAP[targetNorm];
        if (hex && mesh.material?.color) {
          mesh.material.color.set(hex);
          mesh.material.needsUpdate = true;
        }
        return;
      }

      const matched = Boolean(targetNorm) && (colorKey === targetNorm || colorKey.includes(targetNorm) || targetNorm.includes(colorKey));
      entry.targetPull = matched ? 0.14 : 0;
      if (mesh.material?.emissive) {
        mesh.material.emissive.set(matched ? '#ffc8dd' : baseEmissive);
        mesh.material.emissiveIntensity = matched ? 0.14 : 0.0;
      }
      entry.baseZ = baseZ;
    });
  }, [activeColor]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !modelUrl) return undefined;

    let disposed = false;
    let rafId = 0;
    setLoading(true);
    setLoadError('');

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio HDRI Reflections via PMREM + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.95;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 50);
    camera.position.set(1.25, 1.48, 3.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.3;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.target.set(0, 0.92, 0);

    // Key Studio Light + Warm Boutique Spotlights + Cool Rim
    const ambient = new THREE.HemisphereLight(0xfff5f8, 0x3b2c35, 0.7);
    scene.add(ambient);

    const spotPositions = [-0.68, 0.0, 0.68];
    const volumetricCones = [];
    const coneGeom = new THREE.ConeGeometry(0.56, 1.82, 32, 1, true);
    const coneMatList = [];

    spotPositions.forEach((lx) => {
      const spot = new THREE.SpotLight(0xfff0dd, 3.6, 8, Math.PI * 0.24, 0.62, 1.2);
      spot.position.set(lx, 2.25, 0.35);
      spot.target.position.set(lx, 0.35, 0);
      spot.castShadow = true;
      spot.shadow.mapSize.set(512, 512);
      spot.shadow.bias = -0.0005;
      scene.add(spot);
      scene.add(spot.target);

      const volMat = createVolumetricConeMaterial(0xffecd6, 0.14);
      coneMatList.push(volMat);
      const cone = new THREE.Mesh(coneGeom, volMat);
      cone.position.set(lx, 1.18, 0.06);
      scene.add(cone);
      volumetricCones.push(cone);
    });

    const rimLight = new THREE.DirectionalLight(0xd9e8ff, 1.45);
    rimLight.position.set(-2.2, 2.6, -2.5);
    scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight(0xffffff, 0.95);
    frontFill.position.set(1.8, 1.6, 2.6);
    scene.add(frontFill);

    // Showroom Marble/Studio Floor Shadow Disc
    const floorGeom = new THREE.CircleGeometry(2.3, 64);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.22 });
    const shadowFloor = new THREE.Mesh(floorGeom, floorMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    // Subtle floating volumetric dust motes
    const moteCount = 65;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i += 1) {
      motePositions[i * 3] = (Math.random() - 0.5) * 2.8;
      motePositions[i * 3 + 1] = 0.25 + Math.random() * 1.85;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
    }
    const moteGeom = new THREE.BufferGeometry();
    moteGeom.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffe4c4,
      size: 0.018,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const motes = new THREE.Points(moteGeom, moteMat);
    scene.add(motes);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;

        // Center & ground model cleanly inside the volumetric spotlight stage
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = maxDim > 2.6 || maxDim < 0.8 ? 2.1 / maxDim : 1.0;

        root.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        root.position.x -= scaledCenter.x;
        root.position.z -= scaledCenter.z;
        root.position.y -= scaledBox.min.y;

        modelRoot.add(root);

        // Adjust camera target to mid-height of loaded model
        const finalBox = new THREE.Box3().setFromObject(modelRoot);
        const finalCenter = finalBox.getCenter(new THREE.Vector3());
        const finalSize = finalBox.getSize(new THREE.Vector3());
        controls.target.set(0, finalCenter.y, 0);
        const dist = Math.max(finalSize.x, finalSize.y) * 1.45;
        camera.position.set(dist * 0.42, finalCenter.y + finalSize.y * 0.18, dist);
        controls.update();

        // Collect interactive hanging pant meshes
        const foundPants = [];
        root.traverse((child) => {
          if (!child.isMesh) return;
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material = child.material.clone();
            child.material.envMapIntensity = 1.25;
          }

          const rawName = child.name || child.parent?.name || '';
          const match = /Pant_([A-Za-z0-9_]+?)(?:_Mesh)?$/i.exec(rawName);
          if (match) {
            const label = match[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            const colorKey = normalizeToken(label);
            foundPants.push({
              mesh: child,
              group: child.parent && child.parent !== root ? child.parent : child,
              label,
              colorKey,
              isSingleHero: false,
              baseZ: child.parent?.position?.z || 0,
              currentPull: 0,
              targetPull: 0,
              baseEmissive: child.material?.emissive ? `#${child.material.emissive.getHexString()}` : '#000000'
            });
          } else if (/DD_Lycra_Pant_Hero/i.test(rawName)) {
            foundPants.push({
              mesh: child,
              group: child,
              label: activeColor || 'Black',
              colorKey: normalizeToken(activeColor || 'Black'),
              isSingleHero: true,
              baseZ: child.position.z,
              currentPull: 0,
              targetPull: 0,
              baseEmissive: '#000000'
            });
          }
        });

        stateRef.current.pantMeshes = foundPants;
        // Trigger initial activeColor highlight if already set
        if (activeColor && foundPants.length > 0) {
          const targetNorm = normalizeToken(activeColor);
          foundPants.forEach((entry) => {
            if (entry.isSingleHero && COLOR_HEX_MAP[targetNorm]) {
              entry.mesh.material?.color?.set(COLOR_HEX_MAP[targetNorm]);
            } else {
              const matched = entry.colorKey === targetNorm || entry.colorKey.includes(targetNorm) || targetNorm.includes(entry.colorKey);
              entry.targetPull = matched ? 0.14 : 0;
              if (matched && entry.mesh.material?.emissive) {
                entry.mesh.material.emissive.set('#ffc8dd');
                entry.mesh.material.emissiveIntensity = 0.14;
              }
            }
          });
        }

        setLoading(false);
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error('3D GLB load error:', err);
        setLoadError('3D showroom model could not be loaded.');
        setLoading(false);
      }
    );

    // Click Raycasting so customer clicking a pant on the 3D rack picks that colour
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = null;

    const handlePointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e) => {
      if (!pointerDownPos) return;
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (distMoved > 6) return; // drag orbit, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const candidates = stateRef.current.pantMeshes.map((p) => p.mesh);
      const hits = raycaster.intersectObjects(candidates, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object;
        const entry = stateRef.current.pantMeshes.find((p) => p.mesh === hitMesh);
        if (entry && !entry.isSingleHero && typeof stateRef.current.onSelectPantColor === 'function') {
          stateRef.current.onSelectPantColor(entry.label);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      coneMatList.forEach((m) => {
        m.uniforms.uTime.value = elapsed;
      });
      motes.rotation.y = elapsed * 0.04;

      if (stateRef.current.autoRotate) {
        modelRoot.rotation.y += 0.0035;
      }

      // Smoothly pull highlighted pant forward on its rack slot
      stateRef.current.pantMeshes.forEach((entry) => {
        if (entry.isSingleHero) return;
        entry.currentPull += (entry.targetPull - entry.currentPull) * 0.12;
        if (entry.group?.position) {
          entry.group.position.z = entry.baseZ + entry.currentPull;
        }
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      coneGeom.dispose();
      coneMatList.forEach((m) => m.dispose());
      floorGeom.dispose();
      floorMat.dispose();
      moteGeom.dispose();
      moteMat.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      modelRoot.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [modelUrl, expanded]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-[#E69CB6] bg-gradient-to-b from-[#231420] via-[#1a1019] to-[#2e1826] shadow-lg ${
        expanded ? 'fixed inset-4 z-50 h-auto' : heightClass
      }`}
    >
      {/* Subtle overhead volumetric studio vignette glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(255, 224, 198, 0.22) 0%, rgba(255, 190, 215, 0.08) 45%, rgba(16, 10, 18, 0.65) 100%)'
        }}
      />

      {/* Top Overlay Badges */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-pink-100">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          {title}
        </span>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white transition-colors"
            title={autoRotate ? 'Pause auto-rotate' : 'Auto-rotate 360°'}
          >
            {autoRotate ? <Pause className="w-3 h-3 text-pink-300" /> : <RotateCw className="w-3 h-3 text-pink-300" />}
            {!compact && (autoRotate ? 'Pause Spin' : '360° Spin')}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="p-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-white transition-colors"
            title={expanded ? 'Exit fullscreen' : 'Fullscreen 3D view'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Three.js Canvas Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Bottom Interactive Hint */}
      {!loading && !loadError && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-[10px] font-medium text-pink-100/90">
            <Box className="w-3 h-3 text-amber-300" />
            Drag to rotate 360° · Scroll to zoom · Tap any pant colour on rack
          </span>
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#1a1019]/80 backdrop-blur-sm text-pink-100 text-xs font-semibold">
          <div className="w-8 h-8 rounded-full border-2 border-pink-400 border-t-transparent animate-spin" />
          Loading 3D Boutique Showroom...
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#1a1019]/90 text-rose-300 text-xs font-semibold px-4 text-center">
          {loadError}
        </div>
      )}
    </div>
  );
};
