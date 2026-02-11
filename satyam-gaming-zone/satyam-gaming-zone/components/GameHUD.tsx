'use client';

import React, { useState, useEffect } from 'react';
import { useGameStore, Vehicle } from '@/stores/gameStore';
import styles from './GameHUD.module.css';

/**
 * SATYAM GAMING ZONE - HUD & UI Dashboard
 * 
 * Displays:
 * - Real-time telemetry (speed, RPM, tire temp)
 * - Vehicle condition
 * - Fuel gauge
 * - Damage indicators
 * - Coins/currency
 * - Tuning quick-access
 */

interface HUDProps {
  telemetry?: {
    speed: number;
    rpm: number;
    wheelSlip: number;
    tireTemp: number;
    pitch: number;
    roll: number;
    damage?: {
      suspension: number;
      axle: number;
      chassis: number;
    };
  };
  isGameActive: boolean;
}

function SpeedometerGauge({ speed, maxSpeed = 200 }: { speed: number; maxSpeed?: number }) {
  const rotation = (speed / maxSpeed) * 270 - 135;
  
  return (
    <div className={styles.speedometer}>
      <svg viewBox="0 0 200 200" className={styles.speedometerBg}>
        <circle cx="100" cy="100" r="95" className={styles.gauge} />
        
        {/* Tick marks */}
        {[...Array(19)].map((_, i) => {
          const angle = (i / 18) * 270 - 135;
          const rad = (angle * Math.PI) / 180;
          const x1 = 100 + 85 * Math.cos(rad);
          const y1 = 100 + 85 * Math.sin(rad);
          const x2 = 100 + 95 * Math.cos(rad);
          const y2 = 100 + 95 * Math.sin(rad);
          
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="2" />;
        })}
        
        {/* Center circle */}
        <circle cx="100" cy="100" r="8" fill="#ff0000" />
      </svg>
      
      {/* Needle */}
      <div
        className={styles.needle}
        style={{
          transform: `rotate(${rotation}deg)`,
        }}
      />
      
      <div className={styles.speedDisplay}>{Math.round(speed)} km/h</div>
    </div>
  );
}

function RPMGauge({ rpm, maxRPM = 6000 }: { rpm: number; maxRPM?: number }) {
  const percentage = (rpm / maxRPM) * 100;
  const isRedline = percentage > 90;
  
  return (
    <div className={styles.rpmGauge}>
      <div className={styles.rpmLabel}>RPM</div>
      <div className={`${styles.rpmBar} ${isRedline ? styles.redline : ''}`}>
        <div
          className={styles.rpmFill}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className={styles.rpmValue}>{Math.round(rpm)}</div>
    </div>
  );
}

function FuelGauge({ current, max }: { current: number; max: number }) {
  const percentage = (current / max) * 100;
  const isLow = percentage < 25;
  
  return (
    <div className={styles.fuelGauge}>
      <div className={styles.fuelLabel}>FUEL</div>
      <div className={`${styles.fuelBar} ${isLow ? styles.warning : ''}`}>
        <div
          className={styles.fuelFill}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className={styles.fuelValue}>{Math.round(current)}L</div>
    </div>
  );
}

function DamageIndicators({ damage, chassisCondition }: { damage?: any; chassisCondition: number }) {
  return (
    <div className={styles.damageIndicators}>
      <h3>CONDITION</h3>
      
      <div className={styles.indicator}>
        <span>Chassis</span>
        <div className={styles.damageBar}>
          <div
            className={styles.damageFill}
            style={{
              width: `${chassisCondition}%`,
              backgroundColor: chassisCondition > 50 ? '#00ff00' : '#ff6600',
            }}
          />
        </div>
      </div>
      
      {damage && (
        <>
          <div className={styles.indicator}>
            <span>Suspension</span>
            <div className={styles.damageBar}>
              <div
                className={`${styles.damageFill} ${damage.suspension > 10 ? styles.warning : ''}`}
                style={{
                  width: `${Math.min(100, damage.suspension * 10)}%`,
                }}
              />
            </div>
          </div>
          
          <div className={styles.indicator}>
            <span>Axles</span>
            <div className={styles.damageBar}>
              <div
                className={`${styles.damageFill} ${damage.axle > 10 ? styles.warning : ''}`}
                style={{
                  width: `${Math.min(100, damage.axle * 10)}%`,
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function TuningPanel({ vehicle }: { vehicle: Vehicle }) {
  const { updateTuning } = useGameStore();
  const [showTuning, setShowTuning] = useState(false);
  
  const handleTuningChange = (key: keyof Vehicle['tuning'], value: number) => {
    updateTuning({
      [key]: value,
    });
  };
  
  if (!showTuning) {
    return (
      <button className={styles.tuningToggle} onClick={() => setShowTuning(true)}>
        ⚙️ TUNING
      </button>
    );
  }
  
  return (
    <div className={styles.tuningPanel}>
      <div className={styles.tuningHeader}>
        <h3>VEHICLE TUNING</h3>
        <button onClick={() => setShowTuning(false)}>✕</button>
      </div>
      
      <div className={styles.tuningSection}>
        <label>
          Gear Ratio: {vehicle.tuning.gearRatio.toFixed(1)}
          <input
            type="range"
            min="1"
            max="5"
            step="0.1"
            value={vehicle.tuning.gearRatio}
            onChange={(e) => handleTuningChange('gearRatio', parseFloat(e.target.value))}
          />
        </label>
        <p className={styles.tuningHint}>Lower = more acceleration, Higher = more top speed</p>
      </div>
      
      <div className={styles.tuningSection}>
        <label>
          Suspension Stiffness: {vehicle.tuning.suspensionStiffness.toFixed(2)}
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={vehicle.tuning.suspensionStiffness}
            onChange={(e) => handleTuningChange('suspensionStiffness', parseFloat(e.target.value))}
          />
        </label>
        <p className={styles.tuningHint}>Higher = stiffer, better cornering</p>
      </div>
      
      <div className={styles.tuningSection}>
        <label>
          Tire Pressure: {vehicle.tuning.tirePressure.toFixed(2)}x
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value={vehicle.tuning.tirePressure}
            onChange={(e) => handleTuningChange('tirePressure', parseFloat(e.target.value))}
          />
        </label>
        <p className={styles.tuningHint}>Higher = more grip, but harder ride</p>
      </div>
      
      <div className={styles.tuningSection}>
        <label>
          Brake Bias: {Math.round(vehicle.tuning.brakeBias * 100)}% Rear
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={vehicle.tuning.brakeBias}
            onChange={(e) => handleTuningChange('brakeBias', parseFloat(e.target.value))}
          />
        </label>
        <p className={styles.tuningHint}>Balance between front and rear braking</p>
      </div>
      
      <div className={styles.vehicleStats}>
        <h4>Vehicle Stats</h4>
        <div className={styles.statRow}>
          <span>Acceleration</span>
          <div className={styles.statBar}>
            <div style={{ width: `${vehicle.stats.acceleration}%` }} />
          </div>
        </div>
        <div className={styles.statRow}>
          <span>Top Speed</span>
          <div className={styles.statBar}>
            <div style={{ width: `${(vehicle.stats.topSpeed / 200) * 100}%` }} />
          </div>
        </div>
        <div className={styles.statRow}>
          <span>Handling</span>
          <div className={styles.statBar}>
            <div style={{ width: `${vehicle.stats.handling}%` }} />
          </div>
        </div>
        <div className={styles.statRow}>
          <span>Durability</span>
          <div className={styles.statBar}>
            <div style={{ width: `${vehicle.stats.durability}%` }} />
          </div>
        </div>
        <div className={styles.statRow}>
          <span>Fuel Economy</span>
          <div className={styles.statBar}>
            <div style={{ width: `${vehicle.stats.fuelEconomy}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameHUD({ telemetry, isGameActive }: HUDProps) {
  const { currentVehicle, coins, totalDistance } = useGameStore();
  
  return (
    <div className={`${styles.hud} ${isGameActive ? styles.active : ''}`}>
      {/* Top-left: Speedometer and RPM */}
      <div className={styles.leftPanel}>
        <SpeedometerGauge speed={telemetry?.speed ?? 0} />
        <RPMGauge rpm={telemetry?.rpm ?? 0} />
        <FuelGauge current={currentVehicle.fuel} max={currentVehicle.maxFuel} />
      </div>
      
      {/* Top-right: Info and stats */}
      <div className={styles.rightPanel}>
        <div className={styles.vehicleInfo}>
          <div className={styles.infoRow}>
            <span>Vehicle:</span>
            <strong>{currentVehicle.name}</strong>
          </div>
          <div className={styles.infoRow}>
            <span>Coins:</span>
            <strong className={styles.coins}>💰 {coins.toLocaleString()}</strong>
          </div>
          <div className={styles.infoRow}>
            <span>Distance:</span>
            <strong>{Math.round(totalDistance)}m</strong>
          </div>
        </div>
        
        <DamageIndicators
          damage={telemetry?.damage}
          chassisCondition={currentVehicle.chassisCondition}
        />
      </div>
      
      {/* Bottom: Controls and tuning */}
      <div className={styles.bottomPanel}>
        <div className={styles.controls}>
          <div className={styles.controlHint}>
            <kbd>W</kbd> / <kbd>↑</kbd> - Throttle
          </div>
          <div className={styles.controlHint}>
            <kbd>S</kbd> / <kbd>↓</kbd> - Brake
          </div>
          <div className={styles.controlHint}>
            <kbd>A</kbd> / <kbd>←</kbd> - Steer Left
          </div>
          <div className={styles.controlHint}>
            <kbd>D</kbd> / <kbd>→</kbd> - Steer Right
          </div>
          <div className={styles.controlHint}>
            <kbd>SPACE</kbd> - Boost
          </div>
        </div>
        
        <TuningPanel vehicle={currentVehicle} />
      </div>
      
      {/* Tire temperature indicator */}
      {telemetry?.tireTemp && (
        <div className={styles.tireTemp}>
          🌡️ {Math.round(telemetry.tireTemp)}°C
          {telemetry.tireTemp > 100 && <span className={styles.warning}> ⚠️ HOT!</span>}
        </div>
      )}
      
      {/* Slip indicator */}
      {telemetry?.wheelSlip && (
        <div className={styles.slipIndicator}>
          <span>Slip: {(telemetry.wheelSlip * 100).toFixed(1)}%</span>
          {telemetry.wheelSlip > 0.3 && <span className={styles.drifting}>🔥 DRIFTING!</span>}
        </div>
      )}
    </div>
  );
}
