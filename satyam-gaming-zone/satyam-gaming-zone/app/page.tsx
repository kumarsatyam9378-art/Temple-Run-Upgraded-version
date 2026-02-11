'use client';

import React, { useState, useEffect } from 'react';
import { GameScene } from '@/components/GameScene';
import { GameHUD } from '@/components/GameHUD';
import { useGameStore } from '@/stores/gameStore';
import styles from './page.module.css';

/**
 * SATYAM GAMING ZONE - Main Game Page
 * 
 * Features:
 * - Main menu with vehicle selection
 * - Game loop with pause functionality
 * - HUD overlay with real-time telemetry
 * - Garage system for vehicle customization
 */

interface GameTelemetry {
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
}

export default function GamePage() {
  // Game state
  const {
    currentVehicle,
    isGameActive,
    isPaused,
    setGameActive,
    setPaused,
    coins,
    gems,
  } = useGameStore();
  
  // Local state
  const [gameMenu, setGameMenu] = useState<'main' | 'garage' | 'settings' | null>('main');
  const [telemetry, setTelemetry] = useState<GameTelemetry>({
    speed: 0,
    rpm: 0,
    wheelSlip: 0,
    tireTemp: 0,
    pitch: 0,
    roll: 0,
  });
  
  // ============ GAME LIFECYCLE ============
  
  const handleStartGame = () => {
    setGameActive(true);
    setGameMenu(null);
  };
  
  const handlePause = () => {
    setPaused(!isPaused);
  };
  
  const handleReturnToMenu = () => {
    setGameActive(false);
    setGameMenu('main');
    setPaused(false);
  };
  
  const handleTelemetryUpdate = (data: GameTelemetry) => {
    setTelemetry(data);
  };
  
  // ============ RENDER ============
  
  return (
    <div className={styles.gamePage}>
      {/* Game Canvas */}
      {isGameActive && (
        <div className={styles.gameContainer}>
          <GameScene
            vehicle={currentVehicle}
            onGameUpdate={handleTelemetryUpdate}
          />
          
          {/* HUD Overlay */}
          <GameHUD
            telemetry={telemetry}
            isGameActive={isGameActive && !isPaused}
          />
          
          {/* Pause Menu */}
          {isPaused && (
            <div className={styles.pauseMenu}>
              <div className={styles.menuBox}>
                <h1>⏸ PAUSED</h1>
                <div className={styles.menuContent}>
                  <p>Game is paused. Press ESC to resume or choose an action below.</p>
                </div>
                <div className={styles.buttonGroup}>
                  <button onClick={handlePause} className={styles.primaryBtn}>
                    Resume Game
                  </button>
                  <button onClick={() => setGameMenu('settings')} className={styles.secondaryBtn}>
                    Settings
                  </button>
                  <button onClick={handleReturnToMenu} className={styles.dangerBtn}>
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {/* Game Controls - Top Bar */}
          <div className={styles.gameBar}>
            <div className={styles.gameInfo}>
              <div className={styles.vehicleName}>{currentVehicle.name}</div>
              <div className={styles.stats}>
                <span>💰 {coins.toLocaleString()}</span>
                <span>💎 {gems}</span>
              </div>
            </div>
            
            <div className={styles.gameControls}>
              <button
                onClick={handlePause}
                className={styles.controlBtn}
                title="Pause (ESC)"
              >
                {isPaused ? '▶' : '⏸'}
              </button>
              <button
                onClick={handleReturnToMenu}
                className={styles.controlBtn}
                title="Menu"
              >
                ☰
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Main Menu */}
      {gameMenu === 'main' && !isGameActive && (
        <div className={styles.mainMenu}>
          <div className={styles.menuContainer}>
            {/* Header */}
            <div className={styles.menuHeader}>
              <h1 className={styles.title}>SATYAM GAMING ZONE</h1>
              <p className={styles.subtitle}>Beast-Mode Hill Climb Racing</p>
              <div className={styles.tagline}>
                Next-Gen Physics • Infinite Terrain • Ultimate Tuning
              </div>
            </div>
            
            {/* Vehicle Preview */}
            <div className={styles.vehiclePreview}>
              <div className={styles.vehicleCard}>
                <div className={styles.vehicleName}>{currentVehicle.name}</div>
                <div className={styles.vehicleStats}>
                  <div className={styles.stat}>
                    <span>Acceleration</span>
                    <div className={styles.bar}>
                      <div style={{ width: `${currentVehicle.stats.acceleration}%` }} />
                    </div>
                    <span>{Math.round(currentVehicle.stats.acceleration)}</span>
                  </div>
                  <div className={styles.stat}>
                    <span>Top Speed</span>
                    <div className={styles.bar}>
                      <div style={{ width: `${(currentVehicle.stats.topSpeed / 200) * 100}%` }} />
                    </div>
                    <span>{Math.round(currentVehicle.stats.topSpeed)}</span>
                  </div>
                  <div className={styles.stat}>
                    <span>Handling</span>
                    <div className={styles.bar}>
                      <div style={{ width: `${currentVehicle.stats.handling}%` }} />
                    </div>
                    <span>{Math.round(currentVehicle.stats.handling)}</span>
                  </div>
                  <div className={styles.stat}>
                    <span>Durability</span>
                    <div className={styles.bar}>
                      <div style={{ width: `${currentVehicle.stats.durability}%` }} />
                    </div>
                    <span>{Math.round(currentVehicle.stats.durability)}</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Main Menu Buttons */}
            <div className={styles.menuButtons}>
              <button onClick={handleStartGame} className={styles.playBtn}>
                🚗 START RACE
              </button>
              <button onClick={() => setGameMenu('garage')} className={styles.garageBtn}>
                🔧 GARAGE & TUNING
              </button>
              <button onClick={() => setGameMenu('settings')} className={styles.settingsBtn}>
                ⚙️ SETTINGS
              </button>
            </div>
            
            {/* Footer Stats */}
            <div className={styles.footerStats}>
              <div className={styles.footerStat}>
                <span>Total Coins Earned</span>
                <strong>💰 {useGameStore.getState().totalCoins.toLocaleString()}</strong>
              </div>
              <div className={styles.footerStat}>
                <span>Current Gems</span>
                <strong>💎 {gems}</strong>
              </div>
              <div className={styles.footerStat}>
                <span>Vehicle Level</span>
                <strong>Lv. {currentVehicle.level}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Garage Menu */}
      {gameMenu === 'garage' && !isGameActive && (
        <div className={styles.garageMenu}>
          <div className={styles.menuContainer}>
            <div className={styles.menuHeader}>
              <h1>🔧 GARAGE & TUNING</h1>
              <p>Customize and upgrade your vehicle</p>
            </div>
            
            <div className={styles.garageContent}>
              <div className={styles.partSection}>
                <h3>Vehicle Parts</h3>
                <div className={styles.partsList}>
                  <div className={styles.partCard}>
                    <strong>Engine</strong>
                    <p>{currentVehicle.parts.engine.name}</p>
                    <small>Power: {currentVehicle.parts.engine.power}</small>
                  </div>
                  <div className={styles.partCard}>
                    <strong>Suspension</strong>
                    <p>{currentVehicle.parts.suspension.name}</p>
                    <small>Durability: {currentVehicle.parts.suspension.durability}</small>
                  </div>
                  <div className={styles.partCard}>
                    <strong>Tires</strong>
                    <p>{currentVehicle.parts.tires.name}</p>
                    <small>Grip: {(currentVehicle.parts.tires.friction * 100).toFixed(0)}%</small>
                  </div>
                  <div className={styles.partCard}>
                    <strong>Chassis</strong>
                    <p>{currentVehicle.parts.chassis.name}</p>
                    <small>Durability: {currentVehicle.parts.chassis.durability}</small>
                  </div>
                </div>
              </div>
              
              <div className={styles.tuningSection}>
                <h3>Quick Stats</h3>
                <div className={styles.quickStats}>
                  <div>Acceleration: {Math.round(currentVehicle.stats.acceleration)}</div>
                  <div>Top Speed: {Math.round(currentVehicle.stats.topSpeed)}</div>
                  <div>Handling: {Math.round(currentVehicle.stats.handling)}</div>
                  <div>Durability: {Math.round(currentVehicle.stats.durability)}</div>
                  <div>Fuel Economy: {Math.round(currentVehicle.stats.fuelEconomy)}</div>
                </div>
              </div>
            </div>
            
            <div className={styles.menuButtons}>
              <button onClick={() => setGameMenu('main')} className={styles.secondaryBtn}>
                ← Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Settings Menu */}
      {gameMenu === 'settings' && !isGameActive && (
        <div className={styles.settingsMenu}>
          <div className={styles.menuContainer}>
            <div className={styles.menuHeader}>
              <h1>⚙️ SETTINGS</h1>
              <p>Game settings and preferences</p>
            </div>
            
            <div className={styles.settingsContent}>
              <div className={styles.settingGroup}>
                <label>
                  <span>Graphics Quality</span>
                  <select defaultValue="high">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="ultra">Ultra</option>
                  </select>
                </label>
              </div>
              
              <div className={styles.settingGroup}>
                <label>
                  <span>Sound Volume</span>
                  <input type="range" min="0" max="100" defaultValue="80" />
                </label>
              </div>
              
              <div className={styles.settingGroup}>
                <label>
                  <input type="checkbox" defaultChecked />
                  <span>Motion Blur</span>
                </label>
              </div>
              
              <div className={styles.settingGroup}>
                <label>
                  <input type="checkbox" defaultChecked />
                  <span>Screen Shake</span>
                </label>
              </div>
              
              <div className={styles.settingGroup}>
                <label>
                  <input type="checkbox" defaultChecked />
                  <span>Particles</span>
                </label>
              </div>
            </div>
            
            <div className={styles.menuButtons}>
              <button
                onClick={() => setGameMenu('main')}
                className={styles.secondaryBtn}
              >
                ← Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
