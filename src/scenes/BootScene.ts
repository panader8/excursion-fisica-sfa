import Phaser from 'phaser';
import { SCENE_KEYS, getSceneForRoom, parseQrTarget } from '../core/config';
import { generateProceduralTextures } from '../core/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  public create(): void {
    generateProceduralTextures(this);

    const qrRoom = parseQrTarget(window.location.search);
    if (qrRoom) {
      this.scene.start(getSceneForRoom(qrRoom));
      return;
    }

    this.scene.start(SCENE_KEYS.HUB);
  }
}
