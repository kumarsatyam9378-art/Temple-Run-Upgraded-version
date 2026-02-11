import * as CANNON from 'cannon-es';
import { Vehicle } from './gameStore';

/**
 * SATYAM GAMING ZONE - Physics Engine
 * 
 * Beast-Mode Physics System featuring:
 * - Modular chassis with independent suspension springs/dampers
 * - Dynamic weight transfer (squat/dive calculations)
 * - Soft-body tire deformation with drag and friction
 * - Destructible components with realistic failure modes
 * - Advanced torque curves and drivetrain simulation
 */

// ============ PHYSICS CONSTANTS ============

const PHYSICS_CONFIG = {
  gravity: -9.82,
  timeStep: 1 / 60, // 60 FPS physics
  iterations: 10,
  
  // Vehicle defaults
  vehicleBodyMass: 1000, // kg
  tireMass: 20, // kg per tire
  suspensionLength: 0.5, // meters
  
  // Physics tuning
  airDensity: 1.225, // kg/m³
  dragCoefficient: 0.25,
  rollingResistanceCoeff: 0.015,
};

// ============ WHEEL/TIRE STATE ============

interface TireState {
  velocity: number; // m/s
  deformation: number; // 0-1 (0 = undeformed, 1 = fully flattened)
  temperature: number; // celsius
  slipRatio: number; // 0-1
  lateralSlip: number; // -1 to 1
  grip: number; // effective friction coefficient
  load: number; // N
}

interface SuspensionState {
  compression: number; // 0-1
  velocity: number; // compression velocity
  force: number; // spring force
  springStiffness: number; // N/m
  damperCoeff: number; // N·s/m
}

// ============ VEHICLE PHYSICS BODY ============

export class PhysicsVehicle {
  // Cannon bodies
  chassis: CANNON.Body;
  wheels: CANNON.Body[] = [];
  suspensionBodies: CANNON.Body[] = [];
  
  // State tracking
  velocity: number = 0;
  angularVelocity: CANNON.Vec3 = new CANNON.Vec3();
  wheelStates: TireState[] = [];
  suspensionStates: SuspensionState[] = [];
  
  // Input
  throttle: number = 0;
  brake: number = 0;
  steering: number = 0;
  
  // Vehicle data
  vehicleData: Vehicle;
  weight: number = 0;
  centerOfMass: CANNON.Vec3 = new CANNON.Vec3();
  
  // World reference
  world: CANNON.World;
  
  // Constraints
  suspensionConstraints: CANNON.HingeConstraint[] = [];
  springConstraints: CANNON.Spring[] = [];
  
  constructor(world: CANNON.World, vehicle: Vehicle, position: CANNON.Vec3 = new CANNON.Vec3()) {
    this.world = world;
    this.vehicleData = vehicle;
    
    // Calculate total weight from parts
    this.weight = Object.values(vehicle.parts).reduce(
      (sum, part) => sum + part.weight,
      0
    ) + PHYSICS_CONFIG.vehicleBodyMass;
    
    // Calculate center of mass (rear-biased for realistic handling)
    const engineWeight = vehicle.parts.engine.weight;
    const wheelBase = 2.5; // meters
    const rearBias = 0.55; // 55% of weight at rear
    this.centerOfMass.set(
      wheelBase * (0.5 - rearBias), // negative = toward rear
      0.4, // height
      0
    );
    
    // ============ CREATE CHASSIS BODY ============
    
    const chassisShape = new CANNON.Box(
      new CANNON.Vec3(0.9, 0.5, 2.0)
    );
    
    this.chassis = new CANNON.Body({
      mass: this.weight,
      shape: chassisShape,
      position,
      linearDamping: 0.3,
      angularDamping: 0.5,
    });
    
    // Set center of mass
    this.chassis.setCenterOfMass(
      this.centerOfMass.x,
      this.centerOfMass.y,
      this.centerOfMass.z
    );
    
    world.addBody(this.chassis);
    
    // ============ CREATE WHEELS/TIRES ============
    
    const wheelPositions = [
      new CANNON.Vec3(-0.8, 0.2, -1.0), // front left
      new CANNON.Vec3(0.8, 0.2, -1.0),  // front right
      new CANNON.Vec3(-0.8, 0.2, 1.0),  // rear left
      new CANNON.Vec3(0.8, 0.2, 1.0),   // rear right
    ];
    
    wheelPositions.forEach((wheelPos) => {
      const wheelShape = new CANNON.Sphere(0.35); // tire radius
      const wheelBody = new CANNON.Body({
        mass: PHYSICS_CONFIG.tireMass,
        shape: wheelShape,
        linearDamping: 0.5,
        angularDamping: 0.8,
      });
      
      wheelBody.position.copy(position);
      wheelBody.position.vadd(wheelPos, wheelBody.position);
      
      this.wheels.push(wheelBody);
      world.addBody(wheelBody);
      
      // Initialize tire state
      this.wheelStates.push({
        velocity: 0,
        deformation: 0,
        temperature: 20,
        slipRatio: 0,
        lateralSlip: 0,
        grip: vehicle.parts.tires.friction,
        load: (this.weight / 4) * PHYSICS_CONFIG.gravity,
      });
    });
    
    // ============ CREATE SUSPENSION SYSTEM ============
    
    this.createSuspensionSystem();
  }
  
  /**
   * Create suspension springs and dampers using constraints
   * Each wheel gets an independent suspension with stiffness and damping
   */
  private createSuspensionSystem() {
    for (let i = 0; i < this.wheels.length; i++) {
      const wheel = this.wheels[i];
      
      // Create suspension attachment point on chassis
      const attachmentPos = wheel.position.clone();
      attachmentPos.y = this.chassis.position.y + 0.1;
      
      // Spring constraint
      const spring = new CANNON.Spring(
        this.chassis,
        wheel,
        {
          restLength: PHYSICS_CONFIG.suspensionLength,
          stiffness: 30000 * this.vehicleData.tuning.suspensionStiffness,
          damping: 2000 + this.vehicleData.tuning.suspensionStiffness * 3000,
          localAnchorA: new CANNON.Vec3(0, -0.5, (i < 2 ? -1.2 : 1.2)),
          localAnchorB: new CANNON.Vec3(0, 0, 0),
        }
      );
      
      this.springConstraints.push(spring);
      
      // Initialize suspension state
      this.suspensionStates.push({
        compression: 0,
        velocity: 0,
        force: 0,
        springStiffness: spring.stiffness as number,
        damperCoeff: spring.damping as number,
      });
    }
  }
  
  /**
   * Calculate tire grip based on load, slip ratio, and temperature
   * Uses Pacejka's tire model (simplified)
   */
  private calculateTireGrip(tireState: TireState, baseFriction: number): number {
    const B = 10; // Stiffness factor
    const C = 1.9; // Shape factor
    const E = 1.0; // Curvature factor
    
    // Slip angle effect
    let slip = Math.min(Math.abs(tireState.slipRatio), 1);
    let slipAngle = Math.atan(slip * 100) / (Math.PI / 2); // 0-1
    
    // Temperature effect (tires are more grippy when warm)
    const optimalTemp = 80; // celsius
    const tempDelta = Math.abs(tireState.temperature - optimalTemp);
    const tempFactor = Math.exp(-tempDelta / 100);
    
    // Deformation reduces grip
    const deformationFactor = 1 - tireState.deformation * 0.3;
    
    // Pacejka simplified
    let grip = baseFriction * Math.sin(C * Math.atan(B * slipAngle * E));
    grip *= tempFactor * deformationFactor;
    
    return Math.max(0.2, Math.min(1.0, grip));
  }
  
  /**
   * Apply engine torque to drive wheels
   * Realistic torque curve based on RPM and engine power
   */
  private applyEngineTorque() {
    const basePower = this.vehicleData.parts.engine.power;
    const maxRPM = 6000;
    
    // Estimate current RPM from wheel velocity
    const avgWheelVel = (
      this.wheelStates[2].velocity + this.wheelStates[3].velocity
    ) / 2; // rear wheels
    
    const wheelRadius = 0.35;
    const gearRatio = this.vehicleData.tuning.gearRatio;
    const rpm = Math.min(
      maxRPM,
      (avgWheelVel * gearRatio * 60) / (2 * Math.PI * wheelRadius)
    );
    
    // Torque curve (peaks at mid-range RPM)
    const rpmNorm = rpm / maxRPM;
    const torqueCurve = Math.sin(rpmNorm * Math.PI) * 0.8 + 0.2;
    
    const torque = basePower * torqueCurve * this.throttle * 5;
    
    // Apply to rear wheels
    for (let i = 2; i < 4; i++) {
      const wheelAxis = new CANNON.Vec3(0, 0, 1);
      this.wheels[i].angularVelocity.vadd(
        wheelAxis.scale(torque / PHYSICS_CONFIG.tireMass),
        this.wheels[i].angularVelocity
      );
    }
  }
  
  /**
   * Apply braking force with brake bias
   * Front/rear distribution controlled by tuning parameter
   */
  private applyBraking() {
    if (this.brake === 0) return;
    
    const brakeForceFront = this.brake * 50000 * (1 - this.vehicleData.tuning.brakeBias);
    const brakForceRear = this.brake * 50000 * this.vehicleData.tuning.brakeBias;
    
    // Apply braking as damping on all wheels
    this.wheels.forEach((wheel, i) => {
      const brakeFactor = i < 2 ? brakeForceFront : brakForceRear;
      wheel.velocity.scale(1 - (brakeFactor / 50000) * 0.1, wheel.velocity);
    });
  }
  
  /**
   * Calculate weight transfer during acceleration/braking
   * Affects suspension compression and tire loads
   */
  private updateWeightTransfer() {
    // Longitudinal weight transfer (acceleration/braking)
    const accel = this.chassis.velocity.x - this.velocity;
    const cgHeight = 0.4; // center of gravity height
    const wheelBase = 2.5;
    
    const longitudinalTransfer = (accel * cgHeight / wheelBase) * (this.weight / 4);
    
    // Lateral weight transfer (cornering)
    const lateralAccel = this.steering * 0.5;
    const lateralTransfer = lateralAccel * cgHeight * (this.weight / 4);
    
    // Update tire loads
    this.wheelStates.forEach((tire, i) => {
      const baseLoad = (this.weight / 4) * -PHYSICS_CONFIG.gravity;
      
      if (i < 2) {
        // Front axle
        tire.load = baseLoad + longitudinalTransfer + (i === 0 ? lateralTransfer : -lateralTransfer);
      } else {
        // Rear axle
        tire.load = baseLoad - longitudinalTransfer + (i === 2 ? lateralTransfer : -lateralTransfer);
      }
      
      tire.load = Math.max(100, tire.load); // Minimum load to keep grip
    });
  }
  
  /**
   * Simulate soft-body tire deformation
   * Tires flatten under load and regain shape
   */
  private updateTireDeformation() {
    this.wheelStates.forEach((tire) => {
      const maxLoad = (this.weight / 2) * -PHYSICS_CONFIG.gravity; // max load for full deformation
      const loadFraction = Math.min(1, tire.load / maxLoad);
      
      // Tire deforms under load with hysteresis
      const targetDeformation = loadFraction * 0.8;
      tire.deformation += (targetDeformation - tire.deformation) * 0.1;
      
      // Temperature increase from friction
      const slipHeat = Math.abs(tire.slipRatio) * 10;
      const deformationHeat = tire.deformation * 5;
      tire.temperature += (slipHeat + deformationHeat) * 0.01;
      tire.temperature *= 0.95; // Cool down
      
      // Update grip based on deformation and temperature
      tire.grip = this.calculateTireGrip(tire, this.vehicleData.parts.tires.friction);
    });
  }
  
  /**
   * Apply air resistance and rolling resistance
   * Quadratic for air, linear for rolling
   */
  private applyResistanceForces() {
    const speed = this.chassis.velocity.length();
    
    // Air resistance (quadratic)
    const airForce = 0.5 * PHYSICS_CONFIG.airDensity * 
                    PHYSICS_CONFIG.dragCoefficient * 
                    2.0 * // frontal area
                    speed * speed;
    
    // Rolling resistance (linear)
    const rollingForce = PHYSICS_CONFIG.rollingResistanceCoeff * this.weight * Math.abs(PHYSICS_CONFIG.gravity);
    
    const totalResistance = airForce + rollingForce;
    const resistanceDir = this.chassis.velocity.clone();
    resistanceDir.normalize();
    resistanceDir.scale(-totalResistance);
    
    this.chassis.applyForce(resistanceDir, this.chassis.position);
  }
  
  /**
   * Main physics update loop
   * Called every frame to update vehicle state
   */
  step(deltaTime: number = PHYSICS_CONFIG.timeStep) {
    // Apply engine and braking
    this.applyEngineTorque();
    this.applyBraking();
    
    // Update suspension and weight transfer
    this.updateWeightTransfer();
    
    // Apply spring forces
    this.springConstraints.forEach((spring) => {
      spring.applyForce();
    });
    
    // Update tire physics
    this.updateTireDeformation();
    
    // Apply air and rolling resistance
    this.applyResistanceForces();
    
    // Store current velocity
    this.velocity = this.chassis.velocity.x;
    this.angularVelocity.copy(this.chassis.angularVelocity);
    
    // Step world physics
    this.world.step(PHYSICS_CONFIG.timeStep);
  }
  
  /**
   * Get vehicle telemetry for HUD display
   */
  getTelemetry() {
    const speed = Math.abs(this.velocity) * 3.6; // convert m/s to km/h
    const avgSlip = this.wheelStates.reduce((sum, t) => sum + t.slipRatio, 0) / 4;
    
    return {
      speed: speed,
      rpm: Math.min(6000, (speed * 0.15) * this.vehicleData.tuning.gearRatio),
      wheelSlip: avgSlip,
      tireTemperature: Math.round(this.wheelStates[0].temperature),
      chassisPitch: this.chassis.quaternion.x,
      chassisRoll: this.chassis.quaternion.z,
      suspensionCompression: this.suspensionStates.map((s) => s.compression),
    };
  }
  
  /**
   * Check for component damage based on impact forces
   */
  checkDamage(): { suspension: number; axle: number; chassis: number } {
    // Calculate impact force from sudden velocity changes
    const impactForce = Math.abs(this.chassis.velocity.y) * this.weight;
    
    // Suspension damage threshold: 5000 N
    const suspensionDamage = Math.max(0, (impactForce - 5000) / 10000);
    
    // Axle/wheel damage: 8000 N
    const axleDamage = Math.max(0, (impactForce - 8000) / 15000);
    
    // Chassis damage: 12000 N
    const chassisDamage = Math.max(0, (impactForce - 12000) / 20000);
    
    return {
      suspension: Math.min(20, suspensionDamage),
      axle: Math.min(15, axleDamage),
      chassis: Math.min(30, chassisDamage),
    };
  }
  
  /**
   * Destroy the physics bodies when vehicle is removed
   */
  destroy() {
    this.world.removeBody(this.chassis);
    this.wheels.forEach((wheel) => this.world.removeBody(wheel));
  }
}

/**
 * Create physics world for the game
 */
export function createPhysicsWorld(): CANNON.World {
  const world = new CANNON.World();
  
  world.gravity.set(0, PHYSICS_CONFIG.gravity, 0);
  world.defaultContactMaterial.friction = 0.4;
  world.defaultContactMaterial.restitution = 0.3;
  
  // Solver optimization
  world.solver.iterations = PHYSICS_CONFIG.iterations;
  world.solver.tolerance = 0.001;
  
  return world;
}
