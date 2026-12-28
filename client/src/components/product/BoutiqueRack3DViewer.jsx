import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RotateCw, Pause, Maximize2, Minimize2, Sparkles } from 'lucide-react';

const COLOR_HEX_MAP = {
  black: '#161618',
  'olive green': '#4e5a27',
  olive: '#4e5a27',
  'olive gray': '#4b5146',
  'olive grey': '#4b5146',
  grey: '#4d4f54',
  gray: '#4d4f54',
  beige: '#c4a882',
  khaki: '#b89f78',
  brown: '#482f23',
  charcoal: '#333840',
  'navy blue': '#1a2644',
  navy: '#1a2644',
  'blue denim': '#3b6fa0',
  white: '#efefef',
  cream: '#f3ebd8'
};

const PANT_SUBTITLE_MAP = {
  gray: 'Slate Gray · Tailored Formal Lycra',
  grey: 'Slate Gray · Tailored Formal Lycra',
  beige: 'Sandstone Beige · Tailored Formal Lycra',
  black: 'Noir Black · Tailored Formal Lycra',
  brown: 'Espresso Brown · Tailored Formal Lycra',
  'olive gray': 'Sage Olive Gray · Tailored Formal Lycra',
  'olive green': 'Deep Moss Olive · Tailored Formal Lycra',
  navy: 'Midnight Navy · Tailored Formal Lycra',
  'navy blue': 'Midnight Navy · Tailored Formal Lycra'
};

const normalizeToken = (str = '') =>
  String(str)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const createVolumetricConeMaterial = (colorHex = 0xffbd7a, opacity = 0.16) =>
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
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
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
        float verticalFade = smoothstep(0.0, 0.92, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(normalize(vNormal), viewDir)), 1.5);
        float shimmer = 0.90 + 0.10 * sin(uTime * 1.2 + vUv.y * 6.0);
        float alpha = verticalFade * fresnel * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

const SERIF_FONT = "'Cormorant Garamond', Georgia, serif";

/**
 * Interactive Velvet Noir 3D Boutique Showroom
 * - Curved champagne-gold rail with realistic human-worn tailored formal trousers
 * - Hover / tap parting animation ("part the rack" + smooth forward hero glide + tracking spotlight)
 * - Glossy obsidian floor mirror reflection + studio HDRI PMREM reflections + volumetric spotlight cones
 * - Frameless editorial showroom integration matching luxury boutique presentation
 */
export const BoutiqueRack3DViewer = ({
  modelUrl = '/models/DD_Boutique_Pant_Rack.glb',
  activeColor = '',
  onSelectPantColor,
  onHoverPantColor,
  heightClass = 'h-[78vh] min-h-[540px] max-h-[820px]',
  title = 'DDMARKET',
  subtitle = 'FORMAL PANTS · STUDIO COLLECTION',
  priceLabel = '₹1,099',
  frameless = false,
  showEditorialHeader = false,
  compact = false
}) => {
  const mountRef = useRef(null);
  const stateRef = useRef({
    pantUnits: [],
    onSelectPantColor,
    onHoverPantColor,
    autoRotate: false,
    hoveredIdx: -1,
    activeIdx: -1,
    camPreset: 'front'
  });

  stateRef.current.onSelectPantColor = onSelectPantColor;
  stateRef.current.onHoverPantColor = onHoverPantColor;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [autoRotate, setAutoRotate] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hoveredPant, setHoveredPant] = useState(null);
  const [camPreset, setCamPreset] = useState('front');

  useEffect(() => {
    stateRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    stateRef.current.camPreset = camPreset;
  }, [camPreset]);

  // Sync external activeColor prop with 3D rack unit index
  useEffect(() => {
    const units = stateRef.current.pantUnits;
    if (!units.length) return;
    const targetNorm = normalizeToken(activeColor);
    if (!targetNorm) {
      stateRef.current.activeIdx = -1;
      return;
    }

    const foundIdx = units.findIndex(
      (u) => u.colorKey === targetNorm || u.colorKey.includes(targetNorm) || targetNorm.includes(u.colorKey)
    );
    stateRef.current.activeIdx = foundIdx;

    // Single pant standalone model fallback color tinting
    if (units[0]?.isSingleHero && COLOR_HEX_MAP[targetNorm]) {
      units[0].meshes.forEach((m) => {
        if (m.userData?.isFabric) {
          m.material.color.set(COLOR_HEX_MAP[targetNorm]);
          m.material.needsUpdate = true;
        }
      });
    }
  }, [activeColor]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !modelUrl) return undefined;

    let disposed = false;
    let rafId = 0;
    setLoading(true);
    setLoadError('');

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0706);
    scene.fog = new THREE.FogExp2(0x0c0706, 0.024);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 50);
    camera.position.set(0.0, 1.02, 4.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 7.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 0.88, 0);

    // Subtle warm luxury velvet ambient light
    const ambient = new THREE.HemisphereLight(0xffebd6, 0x160d0a, 0.42);
    scene.add(ambient);

    // 3 Signature Overhead Warm Amber Spotlights (exact VELOURA video cones!)
    const spotPositions = [-0.95, 0.0, 0.95];
    const coneGeom = new THREE.ConeGeometry(0.68, 2.35, 32, 1, true);
    const coneMatList = [];

    spotPositions.forEach((lx) => {
      const spot = new THREE.SpotLight(0xffbe7b, 4.2, 9.0, Math.PI * 0.25, 0.65, 1.15);
      spot.position.set(lx, 2.45, 0.45);
      spot.target.position.set(lx, 0.25, 0);
      spot.castShadow = true;
      spot.shadow.mapSize.set(512, 512);
      spot.shadow.bias = -0.0005;
      scene.add(spot);
      scene.add(spot.target);

      const volMat = createVolumetricConeMaterial(0xffb56b, 0.13);
      coneMatList.push(volMat);
      const cone = new THREE.Mesh(coneGeom, volMat);
      cone.position.set(lx, 1.25, 0.06);
      scene.add(cone);
    });

    // Dynamic Tracking Hero Spotlight that follows whichever pant the user touches/hovers!
    const heroSpot = new THREE.SpotLight(0xffe1be, 0.0, 9.0, Math.PI * 0.16, 0.55, 1.0);
    heroSpot.position.set(0, 2.45, 0.85);
    scene.add(heroSpot);
    scene.add(heroSpot.target);

    const heroConeGeom = new THREE.ConeGeometry(0.45, 2.30, 32, 1, true);
    const heroConeMat = createVolumetricConeMaterial(0xffcf96, 0.0);
    const heroCone = new THREE.Mesh(heroConeGeom, heroConeMat);
    heroCone.position.set(0, 1.25, 0.25);
    scene.add(heroCone);

    const frontFill = new THREE.DirectionalLight(0xfff5ec, 0.62);
    frontFill.position.set(0.0, 1.4, 3.8);
    scene.add(frontFill);

    const rimLight = new THREE.DirectionalLight(0xffdcb8, 0.95);
    rimLight.position.set(0.0, 2.2, -3.2);
    scene.add(rimLight);

    // Glossy Obsidian Reflective Mirror Floor blended seamlessly into velvet darkness (zero grey horizon line!)
    const mirrorGeom = new THREE.CircleGeometry(3.2, 64);
    let reflectorMesh = null;
    try {
      reflectorMesh = new Reflector(mirrorGeom, {
        clipBias: 0.003,
        textureWidth: Math.min(1024, width),
        textureHeight: Math.min(1024, height),
        color: 0x322119
      });
      reflectorMesh.rotation.x = -Math.PI / 2;
      reflectorMesh.position.y = -0.002;
      scene.add(reflectorMesh);
    } catch {
      // ignore if WebGL context lacks reflector support
    }

    // Radial obsidian studio glow disc directly over the mirror so edges feather smoothly into total darkness
    const veilGeom = new THREE.PlaneGeometry(14, 14);
    const veilMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uBgColor: { value: new THREE.Color(0x0c0706) },
        uCenterOpacity: { value: reflectorMesh ? 0.78 : 0.96 }
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uBgColor;
        uniform float uCenterOpacity;
        varying vec2 vWorldXZ;
        void main() {
          float dist = length(vWorldXZ);
          float alpha = mix(uCenterOpacity, 1.0, smoothstep(1.2, 3.3, dist));
          gl_FragColor = vec4(uBgColor, alpha);
        }
      `
    });
    const floorVeil = new THREE.Mesh(veilGeom, veilMat);
    floorVeil.rotation.x = -Math.PI / 2;
    scene.add(floorVeil);

    // Subtle atmospheric warm dust motes
    const moteCount = 48;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i += 1) {
      motePos[i * 3] = (Math.random() - 0.5) * 3.8;
      motePos[i * 3 + 1] = 0.25 + Math.random() * 1.8;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
    }
    const moteGeom = new THREE.BufferGeometry();
    moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xffd2a1,
      size: 0.015,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const motes = new THREE.Points(moteGeom, moteMat);
    scene.add(motes);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    let defaultCamDist = 4.35;
    let modelCenterY = 0.88;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;

        // Ground & normalize rack centered cleanly at (0, 0, 0)
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        // Target sleek ~2.8m wide stage framing for full arch rack, or ~1.9m for single garment
        const isRackScale = size.x > 1.8 || root.children.some((c) => /Arch|Pant_Gray/i.test(c.name));
        const targetSpan = isRackScale ? 3.1 : 1.7;
        const scale = size.x > 0.2 ? targetSpan / Math.max(size.x, size.y) : 1.0;

        root.scale.setScalar(scale);
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        const scaledSize = scaledBox.getSize(new THREE.Vector3());
        root.position.x -= scaledCenter.x;
        root.position.z -= scaledCenter.z;
        root.position.y -= scaledBox.min.y;

        modelRoot.add(root);

        const finalBox = new THREE.Box3().setFromObject(modelRoot);
        const finalCenter = finalBox.getCenter(new THREE.Vector3());
        const aspect = Math.max(0.45, container.clientWidth / Math.max(1, container.clientHeight));
        const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
        const distVertical = (scaledSize.y * 0.78) / Math.tan(halfFovRad);
        const horizPad = aspect < 1.0 ? 0.56 : 0.60;
        const distHorizontal = (scaledSize.x * horizPad) / (Math.tan(halfFovRad) * aspect);

        // Shift camera target slightly higher when editorial header is visible so arch sits cleanly BELOW the subtitle!
        modelCenterY = finalCenter.y + (showEditorialHeader ? 0.09 : 0.0);
        defaultCamDist = Math.max(distVertical, distHorizontal, 3.0);

        controls.maxDistance = Math.max(14.0, defaultCamDist * 1.6);
        controls.target.set(0, modelCenterY, 0);
        camera.position.set(0, modelCenterY + scaledSize.y * 0.04, defaultCamDist);
        controls.update();

        // Collect unique Pant_<Color> units (supporting both Mesh and multi-primitive Group from glTF)
        const unitMap = new Map();
        const meshToUnit = new Map();

        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              obj.material = obj.material.clone();
              obj.material.envMapIntensity = 0.85;
              if (/Mat_Pant_/i.test(obj.material.name || '')) {
                obj.userData.isFabric = true;
                const matToken = normalizeToken(obj.material.name.replace(/^Mat_Pant_/i, ''));
                if (!obj.material.map && COLOR_HEX_MAP[matToken]) {
                  obj.material.color.set(COLOR_HEX_MAP[matToken]);
                }
              } else if (/Mat_Hanger_Walnut/i.test(obj.material.name || '')) {
                if (!obj.material.map) {
                  obj.material.color.set('#5a3720');
                }
              }
              if (obj.material.color) {
                obj.userData.baseColor = obj.material.color.clone();
              }
            }
          }

          // Match exact logical unit: Pant_<Color> node (not _1 / _2 primitive sub-nodes)
          const match = /^Pant_([A-Za-z0-9_]+?)$/i.exec(obj.name || '');
          if (match) {
            const rawColor = match[1].replace(/_\d+$/, '');
            if (!unitMap.has(obj.uuid)) {
              const label = rawColor.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
              const worldPos = new THREE.Vector3();
              obj.getWorldPosition(worldPos);

              const childMeshes = [];
              obj.traverse((sub) => {
                if (sub.isMesh) {
                  childMeshes.push(sub);
                  meshToUnit.set(sub, obj.uuid);
                }
              });

              unitMap.set(obj.uuid, {
                id: obj.uuid,
                group: obj,
                meshes: childMeshes,
                label,
                colorKey: normalizeToken(label),
                isSingleHero: false,
                baseX: obj.position.x,
                baseY: obj.position.y,
                baseZ: obj.position.z,
                worldX: worldPos.x,
                currX: obj.position.x,
                currY: obj.position.y,
                currZ: obj.position.z,
                currScale: 1.0,
                currDim: 1.0
              });
            }
          }
        });

        // Sort units strictly left-to-right so rack parting slides neighbors smoothly outward!
        const units = Array.from(unitMap.values()).sort((a, b) => a.worldX - b.worldX);
        if (units.length === 1) {
          units[0].isSingleHero = true;
        }
        units.forEach((u, i) => {
          u.orderIndex = i;
        });

        stateRef.current.pantUnits = units;
        stateRef.current.meshToUnit = meshToUnit;

        // Re-apply activeColor if provided
        if (activeColor && units.length > 0) {
          const targetNorm = normalizeToken(activeColor);
          const idx = units.findIndex(
            (u) => u.colorKey === targetNorm || u.colorKey.includes(targetNorm) || targetNorm.includes(u.colorKey)
          );
          stateRef.current.activeIdx = idx;
          if (units[0]?.isSingleHero && COLOR_HEX_MAP[targetNorm]) {
            units[0].meshes.forEach((m) => {
              if (m.userData?.isFabric) {
                m.material.color.set(COLOR_HEX_MAP[targetNorm]);
                m.material.needsUpdate = true;
              }
            });
          }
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

    // Real-time Hover + Click Raycasting ("Hover to Part the Rack · Click to View")
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = null;

    const hitPantUnit = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const candidates = [];
      stateRef.current.pantUnits.forEach((u) => {
        candidates.push(...u.meshes);
      });
      if (!candidates.length) return null;

      const hits = raycaster.intersectObjects(candidates, false);
      if (!hits.length) return null;

      const unitId = stateRef.current.meshToUnit?.get(hits[0].object);
      return stateRef.current.pantUnits.find((u) => u.id === unitId) || null;
    };

    const handlePointerMove = (e) => {
      if (stateRef.current.pantUnits.length <= 1) return;
      const unit = hitPantUnit(e.clientX, e.clientY);
      const nextIdx = unit ? unit.orderIndex : -1;
      if (nextIdx !== stateRef.current.hoveredIdx) {
        stateRef.current.hoveredIdx = nextIdx;
        renderer.domElement.style.cursor = unit ? 'pointer' : 'grab';
        setHoveredPant(unit ? unit.label : null);
        if (unit && typeof stateRef.current.onHoverPantColor === 'function') {
          stateRef.current.onHoverPantColor(unit.label);
        }
      }
    };

    const handlePointerLeave = () => {
      stateRef.current.hoveredIdx = -1;
      renderer.domElement.style.cursor = 'grab';
      setHoveredPant(null);
    };

    const handlePointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e) => {
      if (!pointerDownPos) return;
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (distMoved > 7) return; // Orbit drag, not click

      const unit = hitPantUnit(e.clientX, e.clientY);
      if (unit && !unit.isSingleHero) {
        stateRef.current.activeIdx = unit.orderIndex;
        if (typeof stateRef.current.onSelectPantColor === 'function') {
          stateRef.current.onSelectPantColor(unit.label);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let prevPreset = 'front';

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      coneMatList.forEach((m) => {
        m.uniforms.uTime.value = elapsed;
      });
      heroConeMat.uniforms.uTime.value = elapsed;
      motes.rotation.y = elapsed * 0.03;

      // Smooth camera preset transitions when user clicks Front / 3-4 Angle
      if (stateRef.current.camPreset !== prevPreset) {
        prevPreset = stateRef.current.camPreset;
        if (prevPreset === 'front') {
          camera.position.set(0, modelCenterY + 0.10, defaultCamDist);
          controls.target.set(0, modelCenterY, 0);
        } else if (prevPreset === 'angle') {
          camera.position.set(defaultCamDist * 0.56, modelCenterY + 0.35, defaultCamDist * 0.85);
          controls.target.set(0, modelCenterY, 0);
        }
      }

      if (stateRef.current.autoRotate) {
        modelRoot.rotation.y += 0.004;
      } else if (Math.abs(modelRoot.rotation.y) > 0.001 && stateRef.current.camPreset === 'front') {
        modelRoot.rotation.y += (0 - modelRoot.rotation.y) * 0.08;
      }

      // Exact VELOURA Part-the-Rack Animation & Tracking Spotlight
      const units = stateRef.current.pantUnits;
      const focusIdx =
        stateRef.current.hoveredIdx !== -1 ? stateRef.current.hoveredIdx : stateRef.current.activeIdx;

      if (units.length > 1) {
        units.forEach((u, idx) => {
          const hasFocus = focusIdx !== -1;
          const isFocus = idx === focusIdx;

          let targetX = u.baseX;
          let targetZ = u.baseZ;
          let targetY = u.baseY;
          let targetScale = 1.0;
          let targetDim = 1.0;

          if (hasFocus) {
            if (isFocus) {
              targetZ = u.baseZ + 0.24;
              targetY = u.baseY;
              targetScale = 1.0;
              targetDim = 1.10;
            } else {
              const delta = idx - focusIdx;
              const sign = Math.sign(delta);
              const falloff = 1.0 / (1.0 + 0.45 * (Math.abs(delta) - 1));
              targetX = u.baseX + sign * 0.095 * falloff;
              targetZ = u.baseZ - 0.03;
              targetDim = 0.62;
            }
          }

          u.currX += (targetX - u.currX) * 0.11;
          u.currY += (targetY - u.currY) * 0.11;
          u.currZ += (targetZ - u.currZ) * 0.11;
          u.currScale += (targetScale - u.currScale) * 0.11;
          u.currDim += (targetDim - u.currDim) * 0.10;

          u.group.position.set(u.currX, u.currY, u.currZ);
          u.group.scale.setScalar(u.currScale);

          // Dim surrounding non-focused trousers softly into spotlight vignette
          u.meshes.forEach((m) => {
            if (m.userData?.baseColor && m.material?.color) {
              m.material.color.copy(m.userData.baseColor).multiplyScalar(u.currDim);
            }
          });
        });

        // Smoothly glide hero spotlight & beam onto focused trouser!
        if (focusIdx !== -1 && units[focusIdx]) {
          const targetWorld = new THREE.Vector3();
          units[focusIdx].group.getWorldPosition(targetWorld);
          heroSpot.target.position.x += (targetWorld.x - heroSpot.target.position.x) * 0.14;
          heroSpot.position.x += (targetWorld.x - heroSpot.position.x) * 0.12;
          heroCone.position.x = heroSpot.target.position.x;
          heroSpot.intensity += (5.8 - heroSpot.intensity) * 0.12;
          heroConeMat.uniforms.uOpacity.value += (0.20 - heroConeMat.uniforms.uOpacity.value) * 0.12;
        } else {
          heroSpot.intensity += (0.0 - heroSpot.intensity) * 0.10;
          heroConeMat.uniforms.uOpacity.value += (0.0 - heroConeMat.uniforms.uOpacity.value) * 0.10;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      coneGeom.dispose();
      coneMatList.forEach((m) => m.dispose());
      heroConeGeom.dispose();
      heroConeMat.dispose();
      mirrorGeom.dispose();
      veilGeom.dispose();
      veilMat.dispose();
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

  const activeLabel = hoveredPant || activeColor || '';
  const activeSubtitle =
    PANT_SUBTITLE_MAP[normalizeToken(activeLabel)] || (activeLabel ? `${activeLabel} · Tailored Formal Lycra` : '');

  const containerClasses = expanded
    ? 'fixed inset-0 z-50 w-screen h-screen bg-[#0c0706]'
    : frameless
    ? `relative w-full overflow-hidden bg-[#0c0706] ${heightClass}`
    : `relative w-full overflow-hidden rounded-3xl border border-[#2c1d18] bg-[#0c0706] shadow-2xl ${heightClass}`;

  return (
    <div className={containerClasses}>
      {/* Top Editorial Velvet Noir Typography (Exact match to video layout) */}
      {showEditorialHeader ? (
        <div className="pointer-events-none absolute top-4 sm:top-6 left-0 right-0 z-10 text-center px-4 select-none">
          <h2
            className="text-2xl sm:text-4xl tracking-[0.28em] font-normal uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
            style={{ fontFamily: SERIF_FONT, color: '#F5ECE2' }}
          >
            {title}
          </h2>
          <p
            className="mt-1 text-[9px] sm:text-[10px] tracking-[0.36em] uppercase font-medium"
            style={{ color: 'rgba(218, 198, 174, 0.78)' }}
          >
            {subtitle}
          </p>
        </div>
      ) : (
        <div className="pointer-events-none absolute top-3.5 left-4 z-10 flex items-center gap-2">
          <span
            className="text-sm sm:text-base tracking-[0.18em] uppercase"
            style={{ fontFamily: SERIF_FONT, color: '#F5ECE2' }}
          >
            {title}
          </span>
        </div>
      )}

      {/* Three.js Canvas */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Bottom Floating Italic Serif Caption + Prompts (Zero clunky card borders!) */}
      {!loading && !loadError && (
        <div className="pointer-events-none absolute bottom-11 sm:bottom-6 left-4 right-4 z-10 flex flex-col items-center text-center select-none">
          <p
            className="text-xl sm:text-2xl md:text-[26px] italic font-normal tracking-wide transition-all duration-300 drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]"
            style={{ fontFamily: SERIF_FONT, color: '#F7EEE4' }}
          >
            {activeLabel ? activeSubtitle.split(' · ')[0] : 'Tailored to drape, crafted to move.'}
          </p>
          <p
            className="mt-1 text-[9px] sm:text-[10px] tracking-[0.24em] uppercase"
            style={{ color: 'rgba(218, 198, 174, 0.76)' }}
          >
            {activeLabel
              ? `${priceLabel} · 260 GSM 4-WAY LYCRA · CLICK PANT TO SHOP`
              : 'HOVER TO PART THE RACK · CLICK TO VIEW'}
          </p>
        </div>
      )}

      {/* Discreet Corner Camera Controls */}
      <div
        className="absolute bottom-3 left-0 right-0 sm:left-auto sm:right-4 z-10 flex items-center justify-center sm:justify-end gap-4 text-[10px] tracking-[0.18em] uppercase"
        style={{ color: 'rgba(230, 215, 197, 0.72)' }}
      >
        {!compact && (
          <>
            <button
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setCamPreset('front');
              }}
              className={`hover:text-amber-200 transition-colors ${camPreset === 'front' && !autoRotate ? 'text-amber-200 underline underline-offset-4' : ''}`}
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setCamPreset('angle');
              }}
              className={`hover:text-amber-200 transition-colors ${camPreset === 'angle' && !autoRotate ? 'text-amber-200 underline underline-offset-4' : ''}`}
            >
              3/4
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setAutoRotate((p) => !p)}
          className={`inline-flex items-center gap-1 hover:text-amber-200 transition-colors ${autoRotate ? 'text-amber-200' : ''}`}
          title={autoRotate ? 'Pause 360° spin' : 'Spin 360°'}
        >
          {autoRotate ? <Pause className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
          {!compact && (autoRotate ? 'Pause' : '360°')}
        </button>
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="hover:text-amber-200 transition-colors p-1"
          title={expanded ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0c0706]/90 text-[#e8d5c0]">
          <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
          <span
            className="text-lg italic tracking-wider"
            style={{ fontFamily: SERIF_FONT }}
          >
            Preparing the 3D showroom...
          </span>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0c0706]/95 text-rose-300 text-xs font-medium px-4 text-center">
          {loadError}
        </div>
      )}
    </div>
  );
};
