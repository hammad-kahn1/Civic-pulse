"use client";

import { useEffect, useRef, useState } from "react";
import type * as ThreeTypes from "three";

type Three = typeof import("three");

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeTexture(
  THREE: Three,
  paint: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  repeats: [number, number] = [1, 1],
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (context) paint(context, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeats);
  texture.anisotropy = 4;
  return texture;
}

export function CityScene() {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;

    void import("three").then((THREE) => {
      const element = host.current;
      if (!element || cancelled) return;

      const mobileQuery = window.matchMedia("(max-width: 700px)");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 100);
      camera.position.set(11.4, 10.1, 12.3);

      let renderer: ThreeTypes.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: !mobileQuery.matches,
          powerPreference: "low-power",
          stencil: false,
          depth: true,
        });
      } catch {
        return;
      }

      const district = new THREE.Group();
      scene.add(district);

      // A quiet sky/ground environment gives the glass a soft architectural reflection.
      const environmentTexture = makeTexture(THREE, (context, width, height) => {
        const sky = context.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, "#b9d1dc");
        sky.addColorStop(0.34, "#e4e9e6");
        sky.addColorStop(0.52, "#f2eee5");
        sky.addColorStop(1, "#71827b");
        context.fillStyle = sky;
        context.fillRect(0, 0, width, height);
        const sun = context.createRadialGradient(width * 0.26, height * 0.31, 5, width * 0.26, height * 0.31, width * 0.22);
        sun.addColorStop(0, "rgba(255,252,239,0.86)");
        sun.addColorStop(1, "rgba(255,252,239,0)");
        context.fillStyle = sun;
        context.fillRect(0, 0, width, height);
      });
      environmentTexture.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = environmentTexture;

      const random = seeded(80217);
      const asphaltMap = makeTexture(THREE, (context, width, height) => {
        context.fillStyle = "#555b59";
        context.fillRect(0, 0, width, height);
        for (let index = 0; index < 6200; index += 1) {
          const shade = 68 + Math.floor(random() * 48);
          context.fillStyle = `rgba(${shade},${shade + 3},${shade + 2},${0.08 + random() * 0.16})`;
          const size = 0.5 + random() * 2;
          context.fillRect(random() * width, random() * height, size, size);
        }
        context.strokeStyle = "rgba(28,39,38,0.11)";
        context.lineWidth = 1;
        for (let index = 0; index < 18; index += 1) {
          const x = random() * width;
          const y = random() * height;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + random() * 35, y + random() * 2);
          context.stroke();
        }
      }, [4, 2]);
      const concreteMap = makeTexture(THREE, (context, width, height) => {
        context.fillStyle = "#d6d5ce";
        context.fillRect(0, 0, width, height);
        for (let index = 0; index < 3600; index += 1) {
          const shade = 130 + Math.floor(random() * 100);
          context.fillStyle = `rgba(${shade},${shade},${shade - 4},${0.04 + random() * 0.12})`;
          context.fillRect(random() * width, random() * height, 1 + random() * 3, 1 + random() * 2);
        }
        context.strokeStyle = "rgba(83,98,94,0.14)";
        context.lineWidth = 2;
        for (let y = 64; y < height; y += 128) {
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(width, y);
          context.stroke();
        }
      }, [2, 2]);
      const grassMap = makeTexture(THREE, (context, width, height) => {
        context.fillStyle = "#788875";
        context.fillRect(0, 0, width, height);
        for (let index = 0; index < 5000; index += 1) {
          const green = 85 + Math.floor(random() * 80);
          context.fillStyle = `rgba(${green - 11},${green},${green - 20},${0.12 + random() * 0.19})`;
          context.fillRect(random() * width, random() * height, 1 + random() * 2, 2 + random() * 4);
        }
        for (let index = 0; index < 9; index += 1) {
          context.fillStyle = "rgba(194,191,159,0.16)";
          context.beginPath();
          context.ellipse(random() * width, random() * height, 22 + random() * 42, 9 + random() * 18, random(), 0, Math.PI * 2);
          context.fill();
        }
      }, [2, 2]);

      scene.add(new THREE.HemisphereLight(0xeaf1f0, 0x53615c, 1.8));
      const sunlight = new THREE.DirectionalLight(0xfff4df, 3.05);
      sunlight.position.set(-8, 14, 9);
      sunlight.castShadow = true;
      sunlight.shadow.mapSize.set(1024, 1024);
      sunlight.shadow.camera.left = -8;
      sunlight.shadow.camera.right = 8;
      sunlight.shadow.camera.top = 8;
      sunlight.shadow.camera.bottom = -8;
      sunlight.shadow.camera.near = 0.5;
      sunlight.shadow.camera.far = 28;
      sunlight.shadow.bias = -0.00018;
      sunlight.shadow.normalBias = 0.025;
      sunlight.shadow.radius = 4;
      sunlight.target.position.set(0, 0, 0);
      scene.add(sunlight, sunlight.target);
      const skyFill = new THREE.DirectionalLight(0xc4dce4, 0.9);
      skyFill.position.set(8, 7, -7);
      scene.add(skyFill);

      const mats = {
        plinth: new THREE.MeshStandardMaterial({ color: 0x3c5150, roughness: 0.92, map: asphaltMap }),
        asphalt: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, map: asphaltMap }),
        concrete: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, map: concreteMap }),
        concreteWarm: new THREE.MeshStandardMaterial({ color: 0xb9aa95, roughness: 0.86, map: concreteMap }),
        concreteLight: new THREE.MeshStandardMaterial({ color: 0xd7d5cc, roughness: 0.84, map: concreteMap }),
        facadeSand: new THREE.MeshStandardMaterial({ color: 0xd0c6b2, roughness: 0.73, map: concreteMap }),
        facadeBrick: new THREE.MeshStandardMaterial({ color: 0xa8755e, roughness: 0.82, map: concreteMap }),
        facadeStone: new THREE.MeshStandardMaterial({ color: 0xadb7b0, roughness: 0.68, map: concreteMap }),
        glass: new THREE.MeshStandardMaterial({ color: 0x88a9b3, roughness: 0.26, metalness: 0.16 }),
        glassDark: new THREE.MeshStandardMaterial({ color: 0x526f7b, roughness: 0.3, metalness: 0.16 }),
        glassWarm: new THREE.MeshStandardMaterial({ color: 0xc3b496, roughness: 0.32, metalness: 0.08 }),
        window: new THREE.MeshStandardMaterial({ color: 0x3e5964, roughness: 0.25, metalness: 0.12 }),
        frame: new THREE.MeshStandardMaterial({ color: 0xd8d6ca, roughness: 0.64, metalness: 0.06 }),
        metal: new THREE.MeshStandardMaterial({ color: 0x697a79, roughness: 0.48, metalness: 0.38 }),
        roadMark: new THREE.MeshStandardMaterial({ color: 0xe8e5d9, roughness: 0.84 }),
        route: new THREE.MeshStandardMaterial({ color: 0x2b9d9a, roughness: 0.62, metalness: 0.05 }),
        grass: new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassMap, roughness: 1 }),
        planting: new THREE.MeshStandardMaterial({ color: 0x607b67, roughness: 1 }),
        water: new THREE.MeshStandardMaterial({ color: 0x6b9793, roughness: 0.3, metalness: 0.12 }),
        trunk: new THREE.MeshStandardMaterial({ color: 0x6f5c49, roughness: 0.94 }),
        carBody: new THREE.MeshStandardMaterial({ color: 0xe7e6dc, roughness: 0.42, metalness: 0.12 }),
        carTeal: new THREE.MeshStandardMaterial({ color: 0x287d82, roughness: 0.38, metalness: 0.12 }),
        tire: new THREE.MeshStandardMaterial({ color: 0x283638, roughness: 0.82 }),
        lamp: new THREE.MeshStandardMaterial({ color: 0xc6d6d1, emissive: 0x8cae9f, emissiveIntensity: 0.28, roughness: 0.4 }),
      };

      const city = new THREE.Group();
      district.add(city);
      const addBox = (
        parent: ThreeTypes.Object3D,
        material: ThreeTypes.Material,
        x: number,
        y: number,
        z: number,
        width: number,
        height: number,
        depth: number,
        castShadow = false,
      ) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      };
      const addPlane = (material: ThreeTypes.Material, x: number, z: number, width: number, depth: number, y: number) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        mesh.receiveShadow = true;
        city.add(mesh);
        return mesh;
      };

      // A beveled plinth and textured ground give the miniature a precise physical edge.
      addBox(city, mats.plinth, 0, -0.32, 0, 11.9, 0.64, 10.3, true);
      addBox(city, mats.concreteWarm, 0, 0.015, 0, 11.62, 0.07, 10.02);
      addPlane(mats.grass, 0, 0, 11.55, 9.96, 0.053);

      // The district street plan includes a central avenue and a calm perimeter loop.
      const roadY = 0.064;
      addPlane(mats.asphalt, 0, 0, 11.5, 1.42, roadY);
      addPlane(mats.asphalt, 0, 0, 1.42, 9.86, roadY + 0.002);
      for (const z of [-4.16, 4.16]) addPlane(mats.asphalt, 0, z, 11.45, 0.76, roadY + 0.002);
      for (const x of [-5.04, 5.04]) addPlane(mats.asphalt, x, 0, 0.76, 8.48, roadY + 0.002);

      // Continuous raised curbs clarify crossings and separate vehicle/pedestrian zones.
      const curbMat = mats.concreteLight;
      for (const z of [-0.78, 0.78]) {
        addBox(city, curbMat, 0, 0.103, z, 11.42, 0.08, 0.12);
        addBox(city, mats.concrete, 0, 0.075, z + (z > 0 ? 0.14 : -0.14), 11.42, 0.025, 0.18);
      }
      for (const x of [-0.78, 0.78]) {
        addBox(city, curbMat, x, 0.103, 0, 0.12, 0.08, 9.72);
        addBox(city, mats.concrete, x + (x > 0 ? 0.14 : -0.14), 0.075, 0, 0.18, 0.025, 9.72);
      }
      for (const z of [-4.58, -3.74, 3.74, 4.58]) addBox(city, curbMat, 0, 0.103, z, 11.4, 0.08, 0.09);
      for (const x of [-5.46, -4.62, 4.62, 5.46]) addBox(city, curbMat, x, 0.103, 0, 0.09, 0.08, 8.45);

      // Subtle lane lines, stop bars and crosswalks make the intersections readable.
      for (let x = -4.45; x <= 4.45; x += 0.62) {
        if (Math.abs(x) < 0.9) continue;
        addBox(city, mats.roadMark, x, 0.069, 0, 0.27, 0.008, 0.025);
      }
      for (let z = -3.45; z <= 3.45; z += 0.62) {
        if (Math.abs(z) < 0.95) continue;
        addBox(city, mats.roadMark, 0, 0.071, z, 0.025, 0.008, 0.27);
      }
      for (const side of [-1, 1]) {
        for (let index = 0; index < 7; index += 1) {
          const cross = side * (1.02 + index * 0.17);
          addBox(city, mats.roadMark, cross, 0.071, side * 0.98, 0.09, 0.008, 0.52);
          addBox(city, mats.roadMark, side * 0.98, 0.071, cross, 0.52, 0.008, 0.09);
        }
        addBox(city, mats.roadMark, side * 1.23, 0.071, side * 0.65, 0.035, 0.008, 0.22);
        addBox(city, mats.roadMark, side * 0.65, 0.071, side * 1.23, 0.22, 0.008, 0.035);
      }

      // A restrained civic wayfinding line sits in the verge beside the main road.
      addBox(city, mats.route, 0, 0.07, -0.72, 11.48, 0.012, 0.028);

      const windowGeometry = new THREE.BoxGeometry(0.135, 0.16, 0.025);
      const windows = new THREE.InstancedMesh(windowGeometry, mats.window, 2304);
      windows.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      const windowObject = new THREE.Object3D();
      const balconyGeometry = new THREE.BoxGeometry(0.68, 0.035, 0.2);
      const balconies = new THREE.InstancedMesh(balconyGeometry, mats.concreteLight, 180);
      balconies.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      const balconyRailGeometry = new THREE.BoxGeometry(0.61, 0.055, 0.024);
      const balconyRails = new THREE.InstancedMesh(balconyRailGeometry, mats.metal, 180);
      balconyRails.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      let windowCount = 0;
      let balconyCount = 0;

      type BuildingStyle = "tower" | "residential" | "civic" | "commercial" | "brick";
      const facadeMaterials: Record<BuildingStyle, ThreeTypes.Material> = {
        tower: mats.glass,
        residential: mats.facadeSand,
        civic: mats.facadeStone,
        commercial: mats.glassDark,
        brick: mats.facadeBrick,
      };
      const buildings: Array<{ x: number; z: number; width: number; depth: number; height: number; style: BuildingStyle; seed: number }> = [
        { x: -3.42, z: -2.63, width: 1.14, depth: 1.13, height: 3.45, style: "tower", seed: 2 },
        { x: -1.82, z: -2.02, width: 1.02, depth: 1.34, height: 1.72, style: "civic", seed: 5 },
        { x: -3.75, z: -1.55, width: 0.86, depth: 0.72, height: 1.45, style: "brick", seed: 8 },
        { x: 1.72, z: -2.46, width: 1.15, depth: 1.3, height: 4.12, style: "commercial", seed: 11 },
        { x: 3.28, z: -2.84, width: 1.15, depth: 0.88, height: 2.2, style: "brick", seed: 13 },
        { x: 3.22, z: -1.57, width: 1.05, depth: 0.94, height: 2.84, style: "residential", seed: 16 },
        { x: -1.77, z: 2.62, width: 1.05, depth: 1.04, height: 2.5, style: "residential", seed: 18 },
        { x: -3.9, z: 2.94, width: 0.72, depth: 0.9, height: 1.58, style: "brick", seed: 21 },
        { x: 1.7, z: 2.3, width: 1.08, depth: 1.22, height: 3.48, style: "residential", seed: 24 },
        { x: 3.28, z: 2.86, width: 1.3, depth: 0.92, height: 3.92, style: "tower", seed: 27 },
        { x: 3.33, z: 1.52, width: 0.96, depth: 0.9, height: 1.92, style: "civic", seed: 30 },
      ];

      for (const building of buildings) {
        const { x, z, width, depth, height, style, seed } = building;
        const shellMaterial = facadeMaterials[style];
        const floors = Math.max(3, Math.floor(height / 0.33));
        const columns = Math.max(2, Math.floor(width / 0.23));
        addBox(city, mats.concrete, x, 0.11, z, width + 0.14, 0.12, depth + 0.14);

        if (style === "tower") {
          const lowerHeight = height * 0.62;
          const upperHeight = height - lowerHeight;
          addBox(city, shellMaterial, x, lowerHeight / 2 + 0.17, z, width, lowerHeight, depth, true);
          addBox(city, shellMaterial, x + 0.06, lowerHeight + upperHeight / 2 + 0.17, z - 0.04, width * 0.84, upperHeight, depth * 0.82, true);
          addBox(city, mats.concreteLight, x + 0.06, lowerHeight + 0.18, z - 0.04, width * 0.9, 0.07, depth * 0.88);
          addBox(city, mats.concreteLight, x + 0.06, height + 0.2, z - 0.04, width * 0.87, 0.1, depth * 0.85);
          addBox(city, mats.concreteWarm, x + 0.06, height + 0.29, z - 0.04, width * 0.47, 0.1, depth * 0.38);
        } else {
          addBox(city, shellMaterial, x, height / 2 + 0.17, z, width, height, depth, true);
          addBox(city, style === "civic" ? mats.concreteLight : mats.concreteWarm, x, height + 0.18, z, width + 0.07, 0.09, depth + 0.07);
          if (style === "civic") {
            for (let index = 0; index < 5; index += 1) {
              const columnX = x - width * 0.42 + index * (width * 0.21);
              addBox(city, mats.concreteLight, columnX, 0.82, z + depth * 0.52, 0.045, 1.28, 0.055);
            }
            addBox(city, mats.concreteLight, x, 1.49, z + depth * 0.52, width * 0.96, 0.07, 0.09);
          }
          if (style === "residential" || style === "brick") {
            for (let floor = 1; floor < floors; floor += 1) {
              const y = 0.17 + floor * (height / floors);
              for (let column = 0; column < Math.max(2, Math.floor(width / 0.5)); column += 1) {
                const balconyX = x - width * 0.3 + column * width * 0.6;
                windowObject.position.set(balconyX, y, z + depth / 2 + 0.11);
                windowObject.rotation.set(0, 0, 0);
                windowObject.scale.set(0.82, 1, 1);
                windowObject.updateMatrix();
                balconies.setMatrixAt(balconyCount++, windowObject.matrix);
                windowObject.position.set(balconyX, y + 0.045, z + depth / 2 + 0.205);
                windowObject.scale.set(1, 1, 1);
                windowObject.updateMatrix();
                balconyRails.setMatrixAt(balconyCount - 1, windowObject.matrix);
              }
            }
          }
        }

        // Windows are instanced across the district and receive small warm/cool variation.
        const stepY = height / floors;
        for (let floor = 0; floor < floors; floor += 1) {
          for (let column = 0; column < columns; column += 1) {
            const windowX = x - width * 0.36 + ((column + 0.5) * width * 0.72) / columns;
            const windowY = 0.3 + floor * stepY;
            const frontZ = z + depth / 2 + 0.018;
            windowObject.position.set(windowX, windowY, frontZ);
            windowObject.rotation.set(0, 0, 0);
            windowObject.scale.set(1, Math.min(1, stepY / 0.23), 1);
            windowObject.updateMatrix();
            windows.setMatrixAt(windowCount, windowObject.matrix);
            windows.setColorAt(windowCount++, new THREE.Color(seed % 5 === 0 && floor === 1 ? 0xb69a72 : 0xffffff));

            const sideZ = z - depth * 0.32 + ((column + 0.5) * depth * 0.64) / columns;
            windowObject.position.set(x + width / 2 + 0.018, windowY, sideZ);
            windowObject.rotation.set(0, Math.PI / 2, 0);
            windowObject.updateMatrix();
            windows.setMatrixAt(windowCount, windowObject.matrix);
            windows.setColorAt(windowCount++, new THREE.Color(seed % 4 === 0 && floor === 2 ? 0xb69a72 : 0xffffff));
          }
        }

        // Roof equipment, parapets and a restrained vertical rhythm make each roofline distinct.
        addBox(city, mats.concreteLight, x - width * 0.34, height + 0.28, z - depth * 0.2, width * 0.22, 0.19, depth * 0.25);
        addBox(city, mats.concreteWarm, x + width * 0.22, height + 0.27, z + depth * 0.17, width * 0.2, 0.17, depth * 0.18);
        if (style === "commercial" || style === "tower") {
          for (let fin = 0; fin < 4; fin += 1) {
            const finX = x - width * 0.43 + fin * width * 0.28;
            addBox(city, mats.concreteLight, finX, height * 0.53, z + depth * 0.515, 0.026, height * 0.92, 0.04);
          }
        }
      }
      windows.count = windowCount;
      windows.instanceMatrix.needsUpdate = true;
      if (windows.instanceColor) windows.instanceColor.needsUpdate = true;
      windows.castShadow = false;
      windows.receiveShadow = true;
      city.add(windows);
      balconies.count = balconyCount;
      balconies.instanceMatrix.needsUpdate = true;
      balconies.castShadow = true;
      city.add(balconies);
      balconyRails.count = balconyCount;
      balconyRails.instanceMatrix.needsUpdate = true;
      city.add(balconyRails);

      // A neighborhood park with varied canopy sizes, planting beds and a small rain garden.
      const park = new THREE.Group();
      park.position.set(-3.28, 0.096, 2.2);
      city.add(park);
      const parkBase = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 1.72), mats.grass);
      parkBase.receiveShadow = true;
      park.add(parkBase);
      const gardenWalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 1.7), mats.concreteLight);
      gardenWalk.position.y = 0.04;
      park.add(gardenWalk);
      const rainGarden = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.8), mats.route);
      rainGarden.position.set(0.52, 0.045, 0.37);
      park.add(rainGarden);
      const reflectingPool = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.68), mats.water);
      reflectingPool.position.set(-0.52, 0.047, -0.38);
      park.add(reflectingPool);
      for (const z of [-0.75, 0.75]) addBox(park, mats.concreteWarm, 0, 0.08, z, 1.84, 0.055, 0.055);
      for (const x of [-0.9, 0.9]) addBox(park, mats.concreteWarm, x, 0.08, 0, 0.055, 0.055, 1.5);
      // Compact timber benches give the lawn a human scale without adding visual clutter.
      for (const x of [-0.58, 0.58]) {
        addBox(park, mats.concreteWarm, x, 0.19, 0.63, 0.48, 0.045, 0.16);
        addBox(park, mats.trunk, x - 0.16, 0.095, 0.63, 0.035, 0.17, 0.035);
        addBox(park, mats.trunk, x + 0.16, 0.095, 0.63, 0.035, 0.17, 0.035);
      }
      const treeGeometry = new THREE.SphereGeometry(0.21, 12, 9);
      const trunkGeometry = new THREE.CylinderGeometry(0.035, 0.05, 0.33, 7);
      const treeCanopies: ThreeTypes.Group[] = [];
      const parkTrees: Array<[number, number, number]> = [
        [-0.62, -0.53, 1], [0.57, -0.51, 0.78], [-0.64, 0.47, 0.83], [0.55, 0.51, 1.06], [-0.61, 0.02, 0.74],
      ];
      for (const [x, z, scale] of parkTrees) {
        const trunk = new THREE.Mesh(trunkGeometry, mats.trunk);
        trunk.position.set(x, 0.21, z);
        trunk.castShadow = true;
        park.add(trunk);
        const canopy = new THREE.Group();
        canopy.position.set(x, 0.44, z);
        const leafForms = [
          { dx: 0, dy: 0.04, dz: 0, size: 1, color: 0x607b67 },
          { dx: -0.12, dy: -0.035, dz: 0.06, size: 0.72, color: 0x6e8a70 },
          { dx: 0.1, dy: 0.055, dz: -0.07, size: 0.68, color: 0x56745f },
        ];
        for (const form of leafForms) {
          const leaves = new THREE.Mesh(treeGeometry, new THREE.MeshStandardMaterial({ color: form.color, roughness: 1 }));
          leaves.position.set(form.dx, form.dy, form.dz);
          leaves.scale.set(1.12, 0.9, 1).multiplyScalar(scale * form.size);
          leaves.castShadow = true;
          canopy.add(leaves);
        }
        park.add(canopy);
        treeCanopies.push(canopy);
      }

      // Street trees and poles are instanced to keep the little district economical to draw.
      const vergeTreeLocations: Array<[number, number, number]> = [
        [-4.4, -0.58, 0.78], [-3.4, -0.58, 0.7], [-2.45, -0.58, 0.84], [-1.15, -3.65, 0.68],
        [1.1, -3.65, 0.76], [2.35, -3.65, 0.72], [4.43, -0.55, 0.74], [4.42, 1.05, 0.68],
        [-4.48, 1.1, 0.8], [-4.44, 3.47, 0.68], [1.08, 3.62, 0.72], [2.42, 3.62, 0.78],
      ];
      const streetCanopies = new THREE.InstancedMesh(treeGeometry, mats.planting, vergeTreeLocations.length * 3);
      const streetTrunks = new THREE.InstancedMesh(trunkGeometry, mats.trunk, vergeTreeLocations.length);
      const instance = new THREE.Object3D();
      vergeTreeLocations.forEach(([x, z, scale], index) => {
        const crownParts = [
          { dx: 0, dy: 0.51, dz: 0, size: 1, color: 0x607b67 },
          { dx: -0.11, dy: 0.48, dz: 0.07, size: 0.72, color: 0x6d866e },
          { dx: 0.1, dy: 0.55, dz: -0.06, size: 0.67, color: 0x54715d },
        ];
        crownParts.forEach((part, crownIndex) => {
          const instanceIndex = index * crownParts.length + crownIndex;
          instance.position.set(x + part.dx * scale, part.dy, z + part.dz * scale);
          instance.scale.set(scale * part.size, scale * part.size * 1.12, scale * part.size * 0.94);
          instance.rotation.y = random() * Math.PI;
          instance.updateMatrix();
          streetCanopies.setMatrixAt(instanceIndex, instance.matrix);
          streetCanopies.setColorAt(instanceIndex, new THREE.Color(part.color));
        });
        instance.position.set(x, 0.22, z);
        instance.scale.set(scale * 0.16, 1, scale * 0.16);
        instance.updateMatrix();
        streetTrunks.setMatrixAt(index, instance.matrix);
      });
      streetCanopies.castShadow = true;
      streetTrunks.castShadow = true;
      streetCanopies.instanceMatrix.needsUpdate = true;
      if (streetCanopies.instanceColor) streetCanopies.instanceColor.needsUpdate = true;
      city.add(streetCanopies, streetTrunks);

      const lampPoleGeometry = new THREE.CylinderGeometry(0.024, 0.033, 1.02, 7);
      const lampHeadGeometry = new THREE.BoxGeometry(0.22, 0.065, 0.09);
      const lampLocations: Array<[number, number]> = [
        [-4.42, -0.88], [-2.05, -0.88], [2.1, -0.88], [4.43, -0.88],
        [-4.42, 0.88], [-2.05, 0.88], [2.1, 0.88], [4.43, 0.88],
      ];
      const lampPoles = new THREE.InstancedMesh(lampPoleGeometry, mats.metal, lampLocations.length);
      const lampHeads = new THREE.InstancedMesh(lampHeadGeometry, mats.lamp, lampLocations.length);
      lampLocations.forEach(([x, z], index) => {
        instance.position.set(x, 0.6, z);
        instance.rotation.set(0, 0, 0);
        instance.scale.set(1, 1, 1);
        instance.updateMatrix();
        lampPoles.setMatrixAt(index, instance.matrix);
        instance.position.set(x - 0.1, 1.11, z);
        instance.updateMatrix();
        lampHeads.setMatrixAt(index, instance.matrix);
      });
      city.add(lampPoles, lampHeads);

      // Four compact signal heads use a coordinated, low-intensity two-phase cycle.
      const signalLenses: Array<{ red: ThreeTypes.Mesh; amber: ThreeTypes.Mesh; green: ThreeTypes.Mesh; offset: number }> = [];
      const poleMaterial = mats.metal;
      const signalLocations: Array<[number, number, number]> = [
        [-0.91, -0.94, 0], [0.94, 0.91, Math.PI], [-0.94, 0.91, 0], [0.91, -0.94, Math.PI],
      ];
      const signalHousing = new THREE.MeshStandardMaterial({ color: 0x3a4948, roughness: 0.62, metalness: 0.24 });
      const signalOff = new THREE.MeshStandardMaterial({ color: 0x303b39, roughness: 0.5, emissive: 0x101514, emissiveIntensity: 0.1 });
      const signalRed = new THREE.MeshStandardMaterial({ color: 0x922f2b, emissive: 0xa6251d, emissiveIntensity: 0.04 });
      const signalAmber = new THREE.MeshStandardMaterial({ color: 0xa26d2b, emissive: 0x9a5e14, emissiveIntensity: 0.04 });
      const signalGreen = new THREE.MeshStandardMaterial({ color: 0x347b58, emissive: 0x236d45, emissiveIntensity: 0.04 });
      for (const [index, [x, z, rotation]] of signalLocations.entries()) {
        addBox(city, poleMaterial, x, 0.48, z, 0.045, 0.82, 0.045);
        const housing = addBox(city, signalHousing, x, 0.94, z, 0.16, 0.36, 0.13);
        housing.rotation.y = rotation;
        const red = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), signalOff);
        const amber = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), signalOff);
        const green = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), signalOff);
        red.position.set(x, 1.05, z + 0.073);
        amber.position.set(x, 0.95, z + 0.073);
        green.position.set(x, 0.85, z + 0.073);
        city.add(red, amber, green);
        signalLenses.push({ red, amber, green, offset: index < 2 ? 0 : 16 });
      }

      // Curved roads keep traffic on a closed loop. Cars have windows, bumpers and wheels.
      const trafficLoop = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.72, 0.18, 0.48), new THREE.Vector3(-4.67, 0.18, 3.72),
        new THREE.Vector3(-4.4, 0.18, 4.12), new THREE.Vector3(4.45, 0.18, 4.12),
        new THREE.Vector3(4.78, 0.18, 3.78), new THREE.Vector3(4.78, 0.18, -3.75),
        new THREE.Vector3(4.45, 0.18, -4.12), new THREE.Vector3(-4.43, 0.18, -4.12),
        new THREE.Vector3(-4.72, 0.18, -3.78), new THREE.Vector3(-4.72, 0.18, 0.48),
      ], false, "centripetal");
      const carBodyGeometry = new THREE.BoxGeometry(0.22, 0.11, 0.42);
      const carGlassGeometry = new THREE.BoxGeometry(0.15, 0.07, 0.2);
      const tireGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10);
      const cars: ThreeTypes.Group[] = [];
      for (let index = 0; index < 3; index += 1) {
        const car = new THREE.Group();
        const body = new THREE.Mesh(carBodyGeometry, index === 1 ? mats.carTeal : mats.carBody);
        const cabin = new THREE.Mesh(carGlassGeometry, mats.glassDark);
        cabin.position.set(0, 0.083, -0.018);
        car.add(body, cabin);
        for (const x of [-0.105, 0.105]) {
          for (const z of [-0.13, 0.13]) {
            const tire = new THREE.Mesh(tireGeometry, mats.tire);
            tire.rotation.z = Math.PI / 2;
            tire.position.set(x, -0.035, z);
            car.add(tire);
          }
        }
        const headlightMaterial = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
        addBox(car, headlightMaterial, -0.07, 0.015, 0.213, 0.035, 0.025, 0.012);
        addBox(car, headlightMaterial, 0.07, 0.015, 0.213, 0.035, 0.025, 0.012);
        city.add(car);
        cars.push(car);
      }

      // A civic marker sits at the crossing without turning the model into a neon effect.
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0x3e8f70, emissive: 0x1d4936, emissiveIntensity: 0.16, roughness: 0.5 }),
      );
      marker.position.set(-0.91, 0.22, 0.91);
      city.add(marker);

      const width = Math.max(element.clientWidth, 1);
      const height = Math.max(element.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0.48, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1 : 1.35));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = !mobileQuery.matches;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.className = "city-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      element.appendChild(renderer.domElement);

      const pointer = { x: 0, y: 0 };
      const onPointerMove = (event: PointerEvent) => {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointer.x = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
        pointer.y = THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
      };
      const onPointerLeave = () => {
        pointer.x = 0;
        pointer.y = 0;
      };
      element.addEventListener("pointermove", onPointerMove, { passive: true });
      element.addEventListener("pointerleave", onPointerLeave, { passive: true });

      const target = new THREE.Vector3(0, 0.48, 0);
      const desiredCamera = new THREE.Vector3();
      let frame = 0;
      let previousTime = 0;
      const resize = new ResizeObserver(() => {
        const nextWidth = element.clientWidth;
        const nextHeight = element.clientHeight;
        if (!nextWidth || !nextHeight) return;
        camera.aspect = nextWidth / nextHeight;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1 : 1.35));
        renderer.setSize(nextWidth, nextHeight);
        renderer.shadowMap.enabled = !mobileQuery.matches;
        if (reducedMotion.matches || mobileQuery.matches) renderer.render(scene, camera);
      });
      resize.observe(element);

      let clock = 0;
      const render = (time: number) => {
        if (cancelled) return;
        const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 1 / 60;
        previousTime = time;
        clock += delta;
        const animate = !reducedMotion.matches && !mobileQuery.matches;
        if (animate) {
          const ease = 1 - Math.exp(-2.6 * delta);
          const drift = Math.sin(clock * 0.16) * 0.13;
          desiredCamera.set(
            11.4 + drift + pointer.x * 0.5,
            10.1 + Math.sin(clock * 0.12) * 0.07 - pointer.y * 0.28,
            12.3 + Math.cos(clock * 0.16) * 0.14 + pointer.y * 0.42,
          );
          camera.position.lerp(desiredCamera, ease);
          target.set(pointer.x * 0.11, 0.48 - pointer.y * 0.08, 0);
          camera.lookAt(target);
          city.rotation.y += (Math.sin(clock * 0.1) * 0.018 + pointer.x * 0.012 - city.rotation.y) * ease;
          district.position.y = Math.sin(clock * 0.32) * 0.018;

          cars.forEach((car, index) => {
            const progress = (clock * 0.009 + index / cars.length) % 1;
            const point = trafficLoop.getPointAt(progress);
            const tangent = trafficLoop.getTangentAt(progress);
            car.position.copy(point);
            car.rotation.y = Math.atan2(tangent.x, tangent.z);
          });
          const phase = (clock % 32);
          signalLenses.forEach(({ red, amber, green, offset }) => {
            const localPhase = (phase + offset) % 32;
            const redOn = localPhase < 12 || localPhase >= 28;
            const amberOn = localPhase >= 12 && localPhase < 15 || localPhase >= 26 && localPhase < 28;
            const greenOn = localPhase >= 15 && localPhase < 26;
            red.material = redOn ? signalRed : signalOff;
            amber.material = amberOn ? signalAmber : signalOff;
            green.material = greenOn ? signalGreen : signalOff;
          });
          treeCanopies.forEach((canopy, index) => {
            canopy.rotation.z = Math.sin(clock * 0.8 + index) * 0.018;
            canopy.rotation.x = Math.cos(clock * 0.65 + index * 0.7) * 0.012;
          });
          marker.scale.setScalar(1 + Math.sin(clock * 1.4) * 0.055);
        }
        renderer.render(scene, camera);
        if (animate) frame = window.requestAnimationFrame(render);
      };

      const syncMotion = () => {
        window.cancelAnimationFrame(frame);
        previousTime = 0;
        if (reducedMotion.matches || mobileQuery.matches) renderer.render(scene, camera);
        else frame = window.requestAnimationFrame(render);
      };
      reducedMotion.addEventListener("change", syncMotion);
      mobileQuery.addEventListener("change", syncMotion);
      if (reducedMotion.matches || mobileQuery.matches) renderer.render(scene, camera);
      else frame = window.requestAnimationFrame(render);
      setReady(true);

      dispose = () => {
        window.cancelAnimationFrame(frame);
        reducedMotion.removeEventListener("change", syncMotion);
        mobileQuery.removeEventListener("change", syncMotion);
        resize.disconnect();
        element.removeEventListener("pointermove", onPointerMove);
        element.removeEventListener("pointerleave", onPointerLeave);
        const geometries = new Set<ThreeTypes.BufferGeometry>();
        const materials = new Set<ThreeTypes.Material>();
        scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          geometries.add(object.geometry);
          if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
          else materials.add(object.material);
        });
        geometries.forEach((geometry) => geometry.dispose());
        materials.forEach((material) => material.dispose());
        [environmentTexture, asphaltMap, concreteMap, grassMap].forEach((texture) => texture.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return (
    <div ref={host} className="city-scene" data-ready={ready} aria-label="Interactive 3D model of an urban neighborhood" role="img">
      {!ready ? (
        <div className="city-static-fallback" aria-hidden="true" />
      ) : null}
      <span className="city-model-label"><i /> URBIX / 3D CITY</span>
    </div>
  );
}
