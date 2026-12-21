import Phaser from 'phaser';

export interface TouchInputPatch {
  left?: boolean;
  right?: boolean;
  jumpHeld?: boolean;
  useJustPressed?: boolean;
}

export class InputController {
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
  private keys: {
    a?: Phaser.Input.Keyboard.Key;
    d?: Phaser.Input.Keyboard.Key;
    w?: Phaser.Input.Keyboard.Key;
    space?: Phaser.Input.Keyboard.Key;
    e?: Phaser.Input.Keyboard.Key;
    enter?: Phaser.Input.Keyboard.Key;
    r?: Phaser.Input.Keyboard.Key;
  } = {};

  private touch = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    useJustPressed: false
  };

  constructor(scene: Phaser.Scene) {
    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.keys = {
        a: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        d: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        w: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        space: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        e: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        enter: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        r: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R)
      };
    }
  }

  public setTouch(patch: TouchInputPatch): void {
    if (patch.left !== undefined) this.touch.left = patch.left;
    if (patch.right !== undefined) this.touch.right = patch.right;
    if (patch.jumpHeld !== undefined) {
      if (patch.jumpHeld && !this.touch.jumpHeld) {
        this.touch.jumpJustPressed = true;
      }
      this.touch.jumpHeld = patch.jumpHeld;
    }
    if (patch.useJustPressed) {
      this.touch.useJustPressed = true;
    }
  }

  public clearTouch(): void {
    this.touch.left = false;
    this.touch.right = false;
    this.touch.jumpHeld = false;
    this.touch.jumpJustPressed = false;
    this.touch.useJustPressed = false;
  }

  public get axisX(): number {
    const left = Boolean(this.cursors?.left.isDown || this.keys.a?.isDown || this.touch.left);
    const right = Boolean(this.cursors?.right.isDown || this.keys.d?.isDown || this.touch.right);
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  public consumeJumpPressed(): boolean {
    const kb =
      Boolean(this.cursors?.up && Phaser.Input.Keyboard.JustDown(this.cursors.up)) ||
      Boolean(this.keys.w && Phaser.Input.Keyboard.JustDown(this.keys.w)) ||
      Boolean(this.keys.space && Phaser.Input.Keyboard.JustDown(this.keys.space));
    const tc = this.touch.jumpJustPressed;
    this.touch.jumpJustPressed = false;
    return kb || tc;
  }

  public get jumpHeld(): boolean {
    return Boolean(
      this.cursors?.up.isDown ||
        this.keys.w?.isDown ||
        this.keys.space?.isDown ||
        this.touch.jumpHeld
    );
  }

  public consumeUsePressed(): boolean {
    const kb =
      Boolean(this.keys.e && Phaser.Input.Keyboard.JustDown(this.keys.e)) ||
      Boolean(this.keys.enter && Phaser.Input.Keyboard.JustDown(this.keys.enter));
    const tc = this.touch.useJustPressed;
    this.touch.useJustPressed = false;
    return kb || tc;
  }

  public consumeResetPressed(): boolean {
    return Boolean(this.keys.r && Phaser.Input.Keyboard.JustDown(this.keys.r));
  }
}
