import create from 'zustand';
import { devtools, persist } from 'zustand/middleware';

/**
 * SATYAM GAMING ZONE - Game State Store
 * Manages all global game state including vehicle stats, progression, and garage inventory
 * Uses Zustand with persistence for offline-first gameplay
 */

// ============ TYPE DEFINITIONS ============

export interface VehiclePart {
  id: string;
  name: string;
  type: 'engine' | 'suspension' | 'tires' | 'chassis' | 'transmission';
  power: number; // torque output
  durability: number; // health/integrity
  weight: number; // affects center of mass
  friction: number; // tire grip coefficient
  cost: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

export interface Vehicle {
  id: string;
  name: string;
  level: number;
  chassisCondition: number; // 0-100 health
  fuel: number; // current fuel
  maxFuel: number;
  money: number;
  distance: number; // total distance traveled
  parts: {
    engine: VehiclePart;
    suspension: VehiclePart;
    tires: VehiclePart;
    chassis: VehiclePart;
    transmission: VehiclePart;
  };
  tuning: {
    gearRatio: number; // 1-5, affects acceleration vs top speed
    suspensionStiffness: number; // 0.1-1.0
    tirePressure: number; // 0.5-1.5
    brakeBias: number; // 0-1, distribution between front/rear
    downforceLevel: number; // 0-1
  };
  stats: {
    acceleration: number;
    topSpeed: number;
    handling: number;
    durability: number;
    fuelEconomy: number;
  };
}

export interface GameState {
  // Vehicle Management
  currentVehicle: Vehicle;
  vehicleGarage: Vehicle[];
  
  // Progression
  totalDistance: number;
  currentLevel: number;
  coins: number;
  gems: number; // premium currency
  totalCoins: number;
  
  // Gameplay
  isGameActive: boolean;
  isPaused: boolean;
  currentBiome: 'default' | 'snow' | 'volcano' | 'desert' | 'space';
  weatherIntensity: number; // 0-1
  
  // Unlock System
  unlockedBiomes: Set<string>;
  unlockedParts: VehiclePart[];
  achievements: Record<string, boolean>;
  
  // Actions
  setCurrentVehicle: (vehicle: Vehicle) => void;
  updateVehicleStats: (updates: Partial<Vehicle>) => void;
  updateTuning: (tuning: Partial<Vehicle['tuning']>) => void;
  addCoins: (amount: number) => void;
  addGems: (amount: number) => void;
  setGameActive: (active: boolean) => void;
  setPaused: (paused: boolean) => void;
  setBiome: (biome: string) => void;
  addDistance: (distance: number) => void;
  repairVehicle: (amount?: number) => void;
  unlockPart: (part: VehiclePart) => void;
}

// ============ DEFAULT VEHICLE ============

const DEFAULT_TIRE: VehiclePart = {
  id: 'tire_stock',
  name: 'Street Tires',
  type: 'tires',
  power: 0,
  durability: 60,
  weight: 20,
  friction: 0.85,
  cost: 100,
  rarity: 'common',
};

const DEFAULT_ENGINE: VehiclePart = {
  id: 'engine_stock',
  name: 'Stock Engine',
  type: 'engine',
  power: 50,
  durability: 100,
  weight: 150,
  friction: 0,
  cost: 0,
  rarity: 'common',
};

const DEFAULT_SUSPENSION: VehiclePart = {
  id: 'suspension_stock',
  name: 'Basic Suspension',
  type: 'suspension',
  power: 0,
  durability: 70,
  weight: 40,
  friction: 0,
  cost: 150,
  rarity: 'common',
};

const DEFAULT_CHASSIS: VehiclePart = {
  id: 'chassis_stock',
  name: 'Stock Chassis',
  type: 'chassis',
  power: 0,
  durability: 80,
  weight: 300,
  friction: 0,
  cost: 0,
  rarity: 'common',
};

const DEFAULT_TRANSMISSION: VehiclePart = {
  id: 'transmission_stock',
  name: 'Manual 5-Speed',
  type: 'transmission',
  power: 0,
  durability: 90,
  weight: 50,
  friction: 0,
  cost: 100,
  rarity: 'common',
};

const DEFAULT_VEHICLE: Vehicle = {
  id: 'vehicle_starter',
  name: 'Satyam Racer',
  level: 1,
  chassisCondition: 100,
  fuel: 100,
  maxFuel: 100,
  money: 5000,
  distance: 0,
  parts: {
    engine: DEFAULT_ENGINE,
    suspension: DEFAULT_SUSPENSION,
    tires: DEFAULT_TIRE,
    chassis: DEFAULT_CHASSIS,
    transmission: DEFAULT_TRANSMISSION,
  },
  tuning: {
    gearRatio: 2.5,
    suspensionStiffness: 0.5,
    tirePressure: 1.0,
    brakeBias: 0.6,
    downforceLevel: 0.3,
  },
  stats: {
    acceleration: 50,
    topSpeed: 100,
    handling: 60,
    durability: 75,
    fuelEconomy: 70,
  },
};

// ============ ZUSTAND STORE ============

/**
 * Calculate vehicle stats based on parts and tuning
 * This uses a comprehensive formula to ensure stats are always up-to-date
 */
function calculateVehicleStats(vehicle: Vehicle): Vehicle['stats'] {
  const { parts, tuning } = vehicle;
  
  // Base stats from engine
  let acceleration = (parts.engine.power / 150) * 100;
  let topSpeed = 100 + (parts.engine.power / 150) * 50;
  
  // Suspension affects handling and durability
  const suspensionScore = parts.suspension.durability / 100;
  let handling = 50 + suspensionScore * 40;
  
  // Tires affect all aspects
  const tireScore = parts.tires.friction;
  acceleration *= tireScore * 0.8 + 0.2;
  handling *= tireScore * 0.9 + 0.1;
  
  // Suspension tuning
  handling *= 0.7 + tuning.suspensionStiffness * 0.3;
  
  // Gear ratio affects acceleration vs top speed
  const gearMultiplier = Math.max(0.5, 3 - tuning.gearRatio);
  acceleration *= gearMultiplier;
  topSpeed *= (1 / gearMultiplier) * 0.8 + 0.2;
  
  // Weight affects everything
  const totalWeight = Object.values(parts).reduce((sum, part) => sum + part.weight, 0);
  const weightPenalty = Math.max(0.5, 1 - (totalWeight - 500) / 2000);
  acceleration *= weightPenalty;
  handling *= weightPenalty;
  
  // Durability from chassis
  const durability = parts.chassis.durability * 0.6 + parts.suspension.durability * 0.4;
  
  // Fuel economy based on engine and weight
  const fuelEconomy = (50 / (parts.engine.power / 50)) * (1000 / totalWeight) * 100;
  
  return {
    acceleration: Math.min(100, Math.max(20, acceleration)),
    topSpeed: Math.min(200, Math.max(60, topSpeed)),
    handling: Math.min(100, Math.max(30, handling)),
    durability: Math.min(100, Math.max(30, durability)),
    fuelEconomy: Math.min(100, Math.max(20, fuelEconomy)),
  };
}

export const useGameStore = create<GameState>()(
  devtools(
    persist(
      (set) => ({
        // Initial State
        currentVehicle: { ...DEFAULT_VEHICLE, stats: calculateVehicleStats(DEFAULT_VEHICLE) },
        vehicleGarage: [DEFAULT_VEHICLE],
        totalDistance: 0,
        currentLevel: 1,
        coins: 5000,
        gems: 100,
        totalCoins: 5000,
        isGameActive: false,
        isPaused: false,
        currentBiome: 'default',
        weatherIntensity: 0,
        unlockedBiomes: new Set(['default']),
        unlockedParts: [
          DEFAULT_ENGINE,
          DEFAULT_SUSPENSION,
          DEFAULT_TIRE,
          DEFAULT_CHASSIS,
          DEFAULT_TRANSMISSION,
        ],
        achievements: {},

        // ============ ACTIONS ============

        /**
         * Set current active vehicle
         */
        setCurrentVehicle: (vehicle: Vehicle) =>
          set((state) => ({
            currentVehicle: {
              ...vehicle,
              stats: calculateVehicleStats(vehicle),
            },
          })),

        /**
         * Update vehicle stats (fuel, distance, damage, etc)
         */
        updateVehicleStats: (updates: Partial<Vehicle>) =>
          set((state) => {
            const updated = { ...state.currentVehicle, ...updates };
            return {
              currentVehicle: {
                ...updated,
                stats: calculateVehicleStats(updated),
              },
            };
          }),

        /**
         * Update tuning parameters for current vehicle
         * Automatically recalculates stats
         */
        updateTuning: (tuning: Partial<Vehicle['tuning']>) =>
          set((state) => {
            const updated = {
              ...state.currentVehicle,
              tuning: { ...state.currentVehicle.tuning, ...tuning },
            };
            return {
              currentVehicle: {
                ...updated,
                stats: calculateVehicleStats(updated),
              },
            };
          }),

        /**
         * Add coins (currency earned from gameplay)
         */
        addCoins: (amount: number) =>
          set((state) => ({
            coins: state.coins + amount,
            totalCoins: state.totalCoins + amount,
            currentVehicle: {
              ...state.currentVehicle,
              money: state.currentVehicle.money + amount,
            },
          })),

        /**
         * Add gems (premium currency, typically limited)
         */
        addGems: (amount: number) =>
          set((state) => ({
            gems: Math.max(0, state.gems + amount),
          })),

        /**
         * Toggle game active state
         */
        setGameActive: (active: boolean) =>
          set({
            isGameActive: active,
          }),

        /**
         * Pause/resume game
         */
        setPaused: (paused: boolean) =>
          set({
            isPaused: paused,
          }),

        /**
         * Change current biome (affects terrain, weather, physics)
         */
        setBiome: (biome: string) =>
          set({
            currentBiome: biome as any,
          }),

        /**
         * Track total distance traveled
         */
        addDistance: (distance: number) =>
          set((state) => {
            const newDistance = state.totalDistance + distance;
            const newLevel = Math.floor(newDistance / 5000) + 1;
            
            return {
              totalDistance: newDistance,
              currentLevel: newLevel,
              currentVehicle: {
                ...state.currentVehicle,
                distance: state.currentVehicle.distance + distance,
              },
            };
          }),

        /**
         * Repair vehicle chassis damage
         * Uses coins or defaults to full repair
         */
        repairVehicle: (amount?: number) =>
          set((state) => {
            const fullRepairCost = (100 - state.currentVehicle.chassisCondition) * 10;
            const actualAmount = amount ?? fullRepairCost;
            
            if (state.coins < actualAmount) return state;

            return {
              coins: state.coins - actualAmount,
              currentVehicle: {
                ...state.currentVehicle,
                chassisCondition: 100,
              },
            };
          }),

        /**
         * Unlock a new vehicle part in garage
         */
        unlockPart: (part: VehiclePart) =>
          set((state) => {
            const alreadyUnlocked = state.unlockedParts.some((p) => p.id === part.id);
            if (alreadyUnlocked) return state;

            return {
              unlockedParts: [...state.unlockedParts, part],
            };
          }),
      }),
      {
        name: 'satyam-gaming-zone-state',
        partialize: (state) => ({
          currentVehicle: state.currentVehicle,
          vehicleGarage: state.vehicleGarage,
          totalDistance: state.totalDistance,
          currentLevel: state.currentLevel,
          coins: state.coins,
          gems: state.gems,
          totalCoins: state.totalCoins,
          unlockedBiomes: Array.from(state.unlockedBiomes),
          unlockedParts: state.unlockedParts,
          achievements: state.achievements,
        }),
      }
    )
  )
);
