import { SimplexNoise } from 'simplex-noise';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

/**
 * SATYAM GAMING ZONE - Procedural Terrain Generator
 * 
 * Features:
 * - Infinite procedural terrain using Perlin/Simplex noise
 * - Multiple biomes with distinct characteristics
 * - Dynamic physics bodies for terrain collision
 * - Procedural resource placement (coins, hazards)
 * - Weather and time-of-day integration
 */

// ============ BIOME CONFIGURATION ============

export interface BiomeConfig {
  name: string;
  noiseScale: number; // how "bumpy" the terrain is
  noiseAmplitude: number; // height multiplier
  baseColor: THREE.Color;
  friction: number; // surface friction coefficient
  frictionVariation: number;
  hazardDensity: number; // how often hazards appear
  coinDensity: number;
  weatherEffect: 'none' | 'rain' | 'snow' | 'wind' | 'lava';
}

const BIOME_CONFIGS: Record<string, BiomeConfig> = {
  default: {
    name: 'Default',
    noiseScale: 40,
    noiseAmplitude: 5,
    baseColor: new THREE.Color(0x3d8c40),
    friction: 0.85,
    frictionVariation: 0.1,
    hazardDensity: 0.05,
    coinDensity: 0.08,
    weatherEffect: 'none',
  },
  
  snow: {
    name: 'Snowy Mountains',
    noiseScale: 60,
    noiseAmplitude: 8,
    baseColor: new THREE.Color(0xf0f0f0),
    friction: 0.5, // slippery ice
    frictionVariation: 0.15,
    hazardDensity: 0.04,
    coinDensity: 0.06,
    weatherEffect: 'snow',
  },
  
  volcano: {
    name: 'Volcano',
    noiseScale: 30,
    noiseAmplitude: 12,
    baseColor: new THREE.Color(0x8b4513),
    friction: 0.6,
    frictionVariation: 0.25,
    hazardDensity: 0.15,
    coinDensity: 0.12,
    weatherEffect: 'lava',
  },
  
  desert: {
    name: 'Sand Desert',
    noiseScale: 50,
    noiseAmplitude: 4,
    baseColor: new THREE.Color(0xede7b6),
    friction: 0.7,
    frictionVariation: 0.2,
    hazardDensity: 0.06,
    coinDensity: 0.07,
    weatherEffect: 'wind',
  },
  
  space: {
    name: 'Low Gravity Planet',
    noiseScale: 35,
    noiseAmplitude: 6,
    baseColor: new THREE.Color(0x2a2a4a),
    friction: 0.3, // low gravity = less friction
    frictionVariation: 0.05,
    hazardDensity: 0.08,
    coinDensity: 0.1,
    weatherEffect: 'wind',
  },
};

// ============ TERRAIN SEGMENT ============

export interface TerrainSegment {
  position: number; // x position
  vertices: THREE.Vector3[];
  mesh: THREE.Mesh;
  physicsBody: CANNON.Body;
  biome: string;
  resources: Array<{
    type: 'coin' | 'hazard' | 'boost';
    position: THREE.Vector3;
    claimed: boolean;
  }>;
}

// ============ TERRAIN GENERATOR ============

export class ProceduralTerrainGenerator {
  private noise: SimplexNoise;
  private scene: THREE.Scene;
  private world: CANNON.World;
  private biome: string = 'default';
  private segmentWidth: number = 50; // units per segment
  private segments: Map<number, TerrainSegment> = new Map();
  private maxSegments: number = 5; // keep this many segments loaded
  
  // Noise generation
  private octaves: number = 5;
  private persistence: number = 0.5;
  private lacunarity: number = 2.0;
  
  constructor(scene: THREE.Scene, world: CANNON.World) {
    this.scene = scene;
    this.world = world;
    this.noise = new SimplexNoise(() => Math.random());
  }
  
  /**
   * Get Perlin noise value with multiple octaves (Fractional Brownian Motion)
   */
  private getNoiseValue(x: number, y: number): number {
    let value = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;
    
    for (let i = 0; i < this.octaves; i++) {
      value += this.noise.noise2D(
        x * frequency / 100,
        y * frequency / 100
      ) * amplitude;
      
      maxValue += amplitude;
      amplitude *= this.persistence;
      frequency *= this.lacunarity;
    }
    
    return value / maxValue;
  }
  
  /**
   * Generate heightmap for a terrain segment
   */
  private generateHeightmap(segmentIndex: number, segmentX: number): Float32Array {
    const config = BIOME_CONFIGS[this.biome];
    const resolution = 100; // vertices per segment
    const heights = new Float32Array(resolution);
    
    for (let i = 0; i < resolution; i++) {
      const worldX = segmentX + (i / resolution) * this.segmentWidth;
      
      // Main terrain variation
      const noise = this.getNoiseValue(worldX, segmentIndex * 100);
      
      // Add slope bias (terrain gradually increases)
      const slopeBias = worldX * 0.1;
      
      // Biome-specific features
      let height = noise * config.noiseAmplitude + slopeBias;
      
      // Add hazard variation (pits and peaks)
      const hazardNoise = this.noise.noise2D(worldX / 20, segmentIndex * 50);
      if (hazardNoise > 0.8) {
        height -= 2; // pit
      } else if (hazardNoise < -0.8) {
        height += 3; // peak
      }
      
      heights[i] = height;
    }
    
    return heights;
  }
  
  /**
   * Create a Three.js mesh for terrain segment
   */
  private createTerrainMesh(
    heights: Float32Array,
    segmentIndex: number
  ): THREE.Mesh {
    const config = BIOME_CONFIGS[this.biome];
    const resolution = 100;
    const geometry = new THREE.BufferGeometry();
    
    // Create vertices
    const vertices = new Float32Array(resolution * 3);
    const indices: number[] = [];
    
    for (let i = 0; i < resolution; i++) {
      const x = (i / resolution) * this.segmentWidth - this.segmentWidth / 2;
      const z = segmentIndex * this.segmentWidth;
      const y = heights[i];
      
      vertices[i * 3] = x;
      vertices[i * 3 + 1] = y;
      vertices[i * 3 + 2] = z;
      
      // Create indices for line segments
      if (i > 0) {
        indices.push(i - 1, i);
      }
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    
    // Material
    const material = new THREE.LineBasicMaterial({
      color: config.baseColor,
      linewidth: 2,
    });
    
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    return mesh;
  }
  
  /**
   * Create physics body for terrain (compound shape)
   */
  private createTerrainPhysicsBody(
    heights: Float32Array,
    segmentIndex: number,
    segmentX: number
  ): CANNON.Body {
    const config = BIOME_CONFIGS[this.biome];
    const body = new CANNON.Body({
      mass: 0, // static terrain
      friction: config.friction,
      restitution: 0.2,
    });
    
    // Create convex shapes for each terrain segment
    const resolution = 30; // fewer collision points than visual
    const step = Math.floor(heights.length / resolution);
    
    for (let i = 0; i < resolution - 1; i++) {
      const idx1 = i * step;
      const idx2 = Math.min((i + 1) * step, heights.length - 1);
      
      const x1 = (idx1 / heights.length) * this.segmentWidth - this.segmentWidth / 2;
      const x2 = (idx2 / heights.length) * this.segmentWidth - this.segmentWidth / 2;
      const y1 = heights[idx1];
      const y2 = heights[idx2];
      
      // Create triangle for this terrain segment
      const vertices = [
        new CANNON.Vec3(x1, y1, segmentIndex * this.segmentWidth),
        new CANNON.Vec3(x2, y2, segmentIndex * this.segmentWidth),
        new CANNON.Vec3(x2, y2 - 10, segmentIndex * this.segmentWidth),
        new CANNON.Vec3(x1, y1 - 10, segmentIndex * this.segmentWidth),
      ];
      
      const indices = [
        [0, 1, 2],
        [0, 2, 3],
      ];
      
      // Create convex hull for this section
      const convexShape = new CANNON.ConvexPolyhedron({
        vertices,
        faces: indices,
      });
      
      body.addShape(convexShape as any);
    }
    
    body.position.set(
      segmentX,
      0,
      segmentIndex * this.segmentWidth
    );
    
    return body;
  }
  
  /**
   * Place resources (coins, hazards) on terrain
   */
  private placeResources(
    heights: Float32Array,
    segmentIndex: number,
    segmentX: number
  ): TerrainSegment['resources'] {
    const config = BIOME_CONFIGS[this.biome];
    const resources: TerrainSegment['resources'] = [];
    
    for (let i = 0; i < heights.length; i += 5) {
      const random = Math.random();
      const x = segmentX + (i / heights.length) * this.segmentWidth;
      const y = heights[i] + 1.5; // above terrain
      const z = segmentIndex * this.segmentWidth;
      
      // Coins
      if (random < config.coinDensity) {
        resources.push({
          type: 'coin',
          position: new THREE.Vector3(x, y, z),
          claimed: false,
        });
      }
      
      // Hazards (pits, lava)
      if (random < config.hazardDensity) {
        resources.push({
          type: 'hazard',
          position: new THREE.Vector3(x, heights[i], z),
          claimed: false,
        });
      }
      
      // Boost pads
      if (random > 0.95 && random < 0.98) {
        resources.push({
          type: 'boost',
          position: new THREE.Vector3(x, y, z),
          claimed: false,
        });
      }
    }
    
    return resources;
  }
  
  /**
   * Generate a new terrain segment
   */
  private generateSegment(segmentIndex: number): TerrainSegment {
    const segmentX = (segmentIndex % 1000) * this.segmentWidth;
    
    // Generate heightmap
    const heights = this.generateHeightmap(segmentIndex, segmentX);
    
    // Create mesh
    const mesh = this.createTerrainMesh(heights, segmentIndex);
    this.scene.add(mesh);
    
    // Create physics body
    const physicsBody = this.createTerrainPhysicsBody(heights, segmentIndex, segmentX);
    this.world.addBody(physicsBody);
    
    // Place resources
    const resources = this.placeResources(heights, segmentIndex, segmentX);
    
    // Store vertices for collision checks
    const vertices: THREE.Vector3[] = [];
    for (let i = 0; i < heights.length; i++) {
      const x = segmentX + (i / heights.length) * this.segmentWidth - this.segmentWidth / 2;
      vertices.push(new THREE.Vector3(x, heights[i], segmentIndex * this.segmentWidth));
    }
    
    return {
      position: segmentIndex,
      vertices,
      mesh,
      physicsBody,
      biome: this.biome,
      resources,
    };
  }
  
  /**
   * Update terrain based on vehicle position
   * Loads/unloads segments dynamically
   */
  updateTerrain(vehicleZ: number) {
    const currentSegment = Math.floor(vehicleZ / this.segmentWidth);
    
    // Load segments ahead and behind
    for (let i = -2; i <= 3; i++) {
      const segmentIndex = currentSegment + i;
      
      if (!this.segments.has(segmentIndex)) {
        const segment = this.generateSegment(segmentIndex);
        this.segments.set(segmentIndex, segment);
      }
    }
    
    // Unload far segments
    for (const [index, segment] of this.segments) {
      if (Math.abs(index - currentSegment) > this.maxSegments) {
        this.scene.remove(segment.mesh);
        this.world.removeBody(segment.physicsBody);
        this.segments.delete(index);
      }
    }
  }
  
  /**
   * Change biome and regenerate terrain
   */
  setBiome(biomeName: string) {
    if (!BIOME_CONFIGS[biomeName]) return;
    
    // Clear existing terrain
    for (const segment of this.segments.values()) {
      this.scene.remove(segment.mesh);
      this.world.removeBody(segment.physicsBody);
    }
    this.segments.clear();
    
    this.biome = biomeName;
  }
  
  /**
   * Get resources in a given area
   */
  getResourcesNear(position: THREE.Vector3, radius: number): TerrainSegment['resources'][] {
    const nearby: TerrainSegment['resources'][] = [];
    
    for (const segment of this.segments.values()) {
      for (const resource of segment.resources) {
        if (resource.position.distanceTo(position) < radius) {
          nearby.push(resource);
        }
      }
    }
    
    return nearby;
  }
  
  /**
   * Get current biome configuration
   */
  getBiomeConfig(): BiomeConfig {
    return BIOME_CONFIGS[this.biome];
  }
}
