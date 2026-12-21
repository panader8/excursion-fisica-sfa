import Phaser from 'phaser';

export interface DynamicLightConfig {
  x: number;
  y: number;
  color: number;
  /** Visual glow radius in virtual pixels */
  radius: number;
  /** Peak additive alpha (bright daylight-friendly accent) */
  alpha?: number;
  /** Pulse amplitude (0..0.25) */
  flicker?: number;
  /** Pulse speed */
  flickerSpeed?: number;
  /** 'radial' glow or 'cone' sunbeam/spotlight */
  shape?: 'radial' | 'cone';
  depth?: number;
}

export interface DynamicLightHandle {
  x: number;
  y: number;
  color: number;
  radius: number;
  alpha: number;
  flicker: number;
  flickerSpeed: number;
  shape: 'radial' | 'cone';
  enabled: boolean;
  phase: number;
  sprite: Phaser.GameObjects.Image;
  setColor: (color: number) => void;
  setPosition: (x: number, y: number) => void;
  setEnabled: (enabled: boolean) => void;
  destroy: () => void;
}

export const HALO_DEPTH = 36;

/**
 * Bright, classroom-friendly Dynamic 2D Lighting System:
 * Preserves full crisp pixel-art clarity in daylight / bright scenes (NO heavy darkness veil),
 * while using dynamic additive sunbeams, water sheen, luminous vector glows,
 * and reactive sensor beacons to highlight physical phenomena.
 */
export class DynamicLightingSystem {
  private scene: Phaser.Scene;
  private lights: DynamicLightHandle[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public addLight(cfg: DynamicLightConfig): DynamicLightHandle {
    const shape = cfg.shape ?? 'radial';
    const alpha = cfg.alpha ?? 0.28;
    const texKey = shape === 'cone' ? 'light_cone' : 'light_radial';
    const baseSize = shape === 'cone' ? 96 : 128;

    const sprite = this.scene.add
      .image(cfg.x, cfg.y, texKey)
      .setOrigin(0.5, shape === 'cone' ? 0 : 0.5)
      .setTint(cfg.color)
      .setAlpha(alpha)
      .setScale((cfg.radius * 2) / baseSize)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(cfg.depth ?? HALO_DEPTH);

    const handle: DynamicLightHandle = {
      x: cfg.x,
      y: cfg.y,
      color: cfg.color,
      radius: cfg.radius,
      alpha,
      flicker: cfg.flicker ?? 0,
      flickerSpeed: cfg.flickerSpeed ?? 0.004,
      shape,
      enabled: true,
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      sprite,
      setColor(color: number) {
        this.color = color;
        this.sprite.setTint(color);
      },
      setPosition(x: number, y: number) {
        this.x = x;
        this.y = y;
        this.sprite.setPosition(x, y);
      },
      setEnabled(enabled: boolean) {
        this.enabled = enabled;
        this.sprite.setVisible(enabled);
      },
      destroy: () => {
        handle.sprite.destroy();
        const idx = this.lights.indexOf(handle);
        if (idx !== -1) this.lights.splice(idx, 1);
      }
    };

    this.lights.push(handle);
    return handle;
  }

  public update(time: number): void {
    for (const l of this.lights) {
      if (!l.enabled) continue;
      const pulse =
        l.flicker > 0
          ? 1 + Math.sin(time * l.flickerSpeed + l.phase) * l.flicker
          : 1;
      const baseSize = l.shape === 'cone' ? 96 : 128;
      l.sprite.setPosition(l.x, l.y);
      l.sprite.setAlpha(Phaser.Math.Clamp(l.alpha * pulse, 0, 0.85));
      l.sprite.setScale(((l.radius * 2) / baseSize) * pulse);
    }
  }

  public destroy(): void {
    for (const l of [...this.lights]) {
      l.sprite.destroy();
    }
    this.lights = [];
  }
}

export function burstParticles(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tint: number,
  count = 10,
  spread = 20,
  depth = 42
): void {
  for (let i = 0; i < count; i++) {
    const p = scene.add
      .image(
        x + Phaser.Math.Between(-3, 3),
        y + Phaser.Math.Between(-2, 2),
        i % 3 === 0 ? 'px_1' : 'px_2'
      )
      .setTint(tint)
      .setDepth(depth);
    scene.tweens.add({
      targets: p,
      x: x + Phaser.Math.Between(-spread, spread),
      y: y + Phaser.Math.Between(-spread, 8),
      alpha: 0,
      duration: Phaser.Math.Between(220, 440),
      ease: 'Quad.easeOut',
      onComplete: () => p.destroy()
    });
  }
}
