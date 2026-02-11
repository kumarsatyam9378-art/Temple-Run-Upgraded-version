'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, OrbitControls, EffectComposer, Bloom, MotionBlur } from '@react-three/drei';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { PhysicsVehicle, createPhysicsWorld } from '@/lib/physics/PhysicsVehicle';
import { ProceduralTerrainGenerator } from '@/lib/terrain/TerrainGenerator';
import { useGameStore, Vehicle } from '@/stores/gameStore';

/**
 * SATYAM GAMING ZONE - Game Scene
 * 
 * Main React Three Fiber component that:
 * - Manages physics simulation loop
 * - Renders procedural terrain
 * - Displays vehicle with cinematic camera
 * - Handles input and game logic
 * - Applies post-processing effects
 */

interface GameSceneProps {
  vehicle: Vehicle;
  onGameUpdate?: (telemetry: any) => void;
}

/**
 * Physics-enabled vehicle mesh component
 */
function VehicleMesh({ physicsVehicle }: { physicsVehicle: PhysicsVehicle }) {
  const groupRef = useRef<THREE.Group>(null);
  
  useFrame(() => {
    if (!groupRef.current || !physicsVehicle) return;
    
    // Update position from physics
    groupRef.current.position.copy(physicsVehicle.chassis.position as any);
    groupRef.current.quaternion.copy(physicsVehicle.chassis.quaternion as any);
  });
  
  return (
    <group ref={groupRef}>
      {/* Chassis */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.8, 1, 4]} />
        <meshStandardMaterial color="#cc0000" metalness={0.6} roughness={0.4} />
      </mesh>
      
      {/* Cabin window */}
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[1.4, 0.6, 1.2]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Headlights */}
      <mesh position={[-0.5, 0, -2.2]} castShadow>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#ffff99" emissive="#ffff00" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0.5, 0, -2.2]} castShadow>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#ffff99" emissive="#ffff00" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

/**
 * Dynamic cinematic camera that follows vehicle
 */
function CinematicCamera({ vehiclePosition }: { vehiclePosition: THREE.Vector3 }) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const targetPos = useRef(new THREE.Vector3());
  
  useFrame(({ camera }) => {
    if (!cameraRef.current || !vehiclePosition) return;
    
    // Camera trails behind and slightly above vehicle
    const cameraDistance = 8;
    const cameraHeight = 3;
    
    targetPos.current.set(
      vehiclePosition.x + 0,
      vehiclePosition.y + cameraHeight,
      vehiclePosition.z - cameraDistance
    );
    
    // Smooth camera movement
    camera.position.lerp(targetPos.current, 0.1);
    camera.lookAt(vehiclePosition.x, vehiclePosition.y + 1, vehiclePosition.z + 2);
  });
  
  return <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 3, -8]} fov={75} />;
}

/**
 * Game environment with dynamic lighting
 */
function GameEnvironment() {
  return (
    <>
      {/* Ambient light for overall scene */}
      <ambientLight intensity={0.6} />
      
      {/* Directional sun light with shadows */}
      <directionalLight
        position={[20, 20, 20]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-camera-near={1}
        shadow-camera-far={100}
      />
      
      {/* Hemisphere light for global illumination */}
      <hemisphereLight skyColor={0x87ceeb} groundColor={0x8b7355} intensity={0.4} />
      
      {/* Sky gradient background */}
      <color attach="background" args={['#87ceeb']} />
    </>
  );
}

/**
 * Main game scene component
 */
function GameSceneImpl({ vehicle, onGameUpdate }: GameSceneProps) {
  const { scene, camera } = useThree();
  
  // Physics and game state
  const physicsWorldRef = useRef<CANNON.World | null>(null);
  const physicsVehicleRef = useRef<PhysicsVehicle | null>(null);
  const terrainRef = useRef<ProceduralTerrainGenerator | null>(null);
  const vehiclePositionRef = useRef(new THREE.Vector3(0, 5, 0));
  
  // Input state
  const inputRef = useRef({
    throttle: 0,
    brake: 0,
    steering: 0,
    boost: false,
  });
  
  // Game telemetry
  const [telemetry, setTelemetry] = useState({
    speed: 0,
    rpm: 0,
    wheelSlip: 0,
    tireTemp: 0,
    pitch: 0,
    roll: 0,
  });
  
  // ============ INITIALIZATION ============
  
  useEffect(() => {
    // Create physics world
    const world = createPhysicsWorld();
    physicsWorldRef.current = world;
    
    // Create terrain
    const terrain = new ProceduralTerrainGenerator(scene, world);
    terrainRef.current = terrain;
    
    // Create vehicle
    const vehiclePos = new CANNON.Vec3(0, 5, 0);
    const physicsVehicle = new PhysicsVehicle(world, vehicle, vehiclePos);
    physicsVehicleRef.current = physicsVehicle;
    
    // Add vehicle to scene
    const vehicleGroup = new THREE.Group();
    scene.add(vehicleGroup);
    
    // Initial terrain generation
    terrain.updateTerrain(0);
    
    return () => {
      // Cleanup
      physicsVehicle.destroy();
    };
  }, [scene, vehicle]);
  
  // ============ INPUT HANDLING ============
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const input = inputRef.current;
      
      switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          input.throttle = Math.min(1, input.throttle + 0.2);
          break;
        case 's':
        case 'arrowdown':
          input.brake = Math.min(1, input.brake + 0.2);
          break;
        case 'a':
        case 'arrowleft':
          input.steering = Math.max(-1, input.steering - 0.1);
          break;
        case 'd':
        case 'arrowright':
          input.steering = Math.min(1, input.steering + 0.1);
          break;
        case ' ':
          input.boost = true;
          break;
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      const input = inputRef.current;
      
      switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          input.throttle = 0;
          break;
        case 's':
        case 'arrowdown':
          input.brake = 0;
          break;
        case 'a':
        case 'arrowleft':
          input.steering = 0;
          break;
        case 'd':
        case 'arrowright':
          input.steering = 0;
          break;
        case ' ':
          input.boost = false;
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);
  
  // ============ PHYSICS AND RENDER LOOP ============
  
  useFrame(({ clock }, delta) => {
    const input = inputRef.current;
    const physicsVehicle = physicsVehicleRef.current;
    const terrain = terrainRef.current;
    const world = physicsWorldRef.current;
    
    if (!physicsVehicle || !terrain || !world) return;
    
    // Apply input to vehicle
    physicsVehicle.throttle = input.throttle;
    physicsVehicle.brake = input.brake;
    physicsVehicle.steering = input.steering;
    
    // Apply boost effect (temporary acceleration)
    if (input.boost) {
      physicsVehicle.throttle = Math.min(1.5, physicsVehicle.throttle + 0.3);
    }
    
    // Step physics simulation
    physicsVehicle.step();
    
    // Update vehicle position reference
    vehiclePositionRef.current.copy(physicsVehicle.chassis.position as any);
    
    // Update terrain based on vehicle position
    terrain.updateTerrain(vehiclePositionRef.current.z);
    
    // Check for damage
    const damage = physicsVehicle.checkDamage();
    
    // Get telemetry
    const vehicleTelemetry = physicsVehicle.getTelemetry();
    setTelemetry({
      speed: vehicleTelemetry.speed,
      rpm: vehicleTelemetry.rpm,
      wheelSlip: vehicleTelemetry.wheelSlip,
      tireTemp: vehicleTelemetry.tireTemperature,
      pitch: vehicleTelemetry.chassisPitch,
      roll: vehicleTelemetry.chassisRoll,
    });
    
    // Callback for HUD updates
    if (onGameUpdate) {
      onGameUpdate({
        ...vehicleTelemetry,
        damage,
      });
    }
    
    // Reset steering and inputs smoothly
    input.steering *= 0.9;
  });
  
  return (
    <>
      <GameEnvironment />
      <CinematicCamera vehiclePosition={vehiclePositionRef.current} />
      
      {/* Post-processing effects */}
      <EffectComposer>
        <Bloom luminanceThreshold={0.8} luminanceSmoothing={0.9} height={512} intensity={0.5} />
        <MotionBlur samples={6} scale={0.5} />
      </EffectComposer>
      
      {/* Vehicle */}
      {physicsVehicleRef.current && <VehicleMesh physicsVehicle={physicsVehicleRef.current} />}
    </>
  );
}

/**
 * Wrapper component with Canvas
 */
export function GameScene({ vehicle, onGameUpdate }: GameSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      performance={{ min: 0.5, max: 1, debounce: 200 }}
    >
      <GameSceneImpl vehicle={vehicle} onGameUpdate={onGameUpdate} />
    </Canvas>
  );
}
