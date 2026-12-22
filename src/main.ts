import Phaser from 'phaser';
import './styles.css';
import { PHYSICS, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './core/config';
import { initMobileLandscapeBehavior } from './core/fullscreen';
import { initPwa } from './core/pwa';
import { BootScene } from './scenes/BootScene';
import { HubScene } from './scenes/HubScene';
import { Room11DensityScene } from './scenes/Room11DensityScene';
import { Room12VectorsScene } from './scenes/Room12VectorsScene';
import { Room13MoonScene } from './scenes/Room13MoonScene';

const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-root',
  width: VIRTUAL_WIDTH,
  height: VIRTUAL_HEIGHT,
  backgroundColor: '#7eb8da',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: VIRTUAL_WIDTH,
    height: VIRTUAL_HEIGHT
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: PHYSICS.EARTH_GRAVITY },
      debug: false
    }
  },
  scene: [
    BootScene,
    HubScene,
    Room11DensityScene,
    Room12VectorsScene,
    Room13MoonScene
  ]
};

new Phaser.Game(gameConfig);
initPwa();
initMobileLandscapeBehavior();
