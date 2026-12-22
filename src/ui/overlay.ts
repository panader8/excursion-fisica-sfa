import type Phaser from 'phaser';
import {
  ALL_ROOMS,
  TOUR_STOPS,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  getRoomsForUnit,
  type RoomId,
  type RoomMeta
} from '../core/config';
import { sfx } from '../core/audio';
import { progress } from '../core/progress';
import { canInstallPwa, promptInstallPwa, subscribePwaInstall } from '../core/pwa';
import type { InputController } from '../core/input';

export type LabelVariant = 'crate' | 'active' | 'accent' | 'vector' | 'ok' | 'warn' | 'dim';
export type TechBoardTone = 'accent' | 'ok' | 'warn' | 'vector' | 'dim' | 'op';

export interface TechBoardItem {
  text: string;
  tone?: TechBoardTone;
}

export interface WorldLabelHandle {
  el: HTMLDivElement;
  setText: (text: string) => void;
  /** Set position in world coordinates, automatically projected through active scrolling camera */
  setWorldPos: (worldX: number, worldY: number, camera?: Phaser.Cameras.Scene2D.Camera) => void;
  /** Set position directly in screen/virtual coordinates (0..VIRTUAL_WIDTH, 0..VIRTUAL_HEIGHT) */
  setPos: (screenX: number, screenY: number) => void;
  setVariant: (variant: LabelVariant) => void;
  setFocused: (focused: boolean) => void;
  setVisible: (visible: boolean) => void;
  setOnClick: (handler: (() => void) | null) => void;
  destroy: () => void;
}

export interface RoomHudHandle {
  showRadio: (text: string) => void;
  dismissRadio: () => void;
  setTechBoard: (items: TechBoardItem[]) => void;
  showComplete: (onNext?: () => void, onRetry?: () => void) => void;
}

function setFormattedArrowText(target: HTMLElement, text: string): void {
  if (!text.includes('←') && !text.includes('→')) {
    target.textContent = text;
    return;
  }
  target.textContent = '';
  const parts = text.split(/(←|→)/g);
  for (const part of parts) {
    if (part === '←' || part === '→') {
      const span = document.createElement('span');
      span.className = `vec-arrow ${part === '←' ? 'left' : 'right'}`;
      span.setAttribute('aria-label', part === '←' ? 'izquierda' : 'derecha');
      span.innerHTML =
        part === '←'
          ? '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M21 7H4M10 1.5L3 7l7 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
          : '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M1 7h17M12 1.5L19 7l-7 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      target.appendChild(span);
    } else if (part) {
      target.appendChild(document.createTextNode(part));
    }
  }
}

const HUD_ICONS = {
  book: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11a3 3 0 0 1 3 3v14a2.5 2.5 0 0 0-2.5-2.5H4.5A2.5 2.5 0 0 0 2 20V5.5Z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13a3 3 0 0 0-3 3v14a2.5 2.5 0 0 1 2.5-2.5h7A2.5 2.5 0 0 1 22 20V5.5Z"/></svg>',
  reset: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  soundOn: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5.5a9.5 9.5 0 0 1 0 13"/></svg>',
  soundOff: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>',
  fullscreen: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
  home: '<svg class="hud-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/></svg>'
} as const;

class OverlayManager {
  private appEl: HTMLElement;
  private topSlot: HTMLElement;
  private labelsRoot: HTMLElement;
  private deckSlot: HTMLElement;
  private modalSlot: HTMLElement;

  constructor() {
    this.appEl = document.getElementById('app')!;
    this.topSlot = document.getElementById('hud-top-slot')!;
    this.labelsRoot = document.getElementById('world-labels')!;
    this.deckSlot = document.getElementById('deck-slot')!;
    this.modalSlot = document.getElementById('modal-slot')!;
  }

  public clearAll(): void {
    this.topSlot.innerHTML = '';
    this.labelsRoot.innerHTML = '';
    this.deckSlot.innerHTML = '';
    this.modalSlot.innerHTML = '';
  }

  public createWorldLabel(
    text: string,
    x: number,
    y: number,
    variant: LabelVariant = 'crate'
  ): WorldLabelHandle {
    const el = document.createElement('div');
    el.className = `world-label ${variant}`;
    const textSpan = document.createElement('span');
    textSpan.className = 'label-text';
    setFormattedArrowText(textSpan, text);
    let currentText = text;
    const promptSpan = document.createElement('span');
    promptSpan.className = 'label-prompt';
    promptSpan.setAttribute('aria-hidden', 'true');
    el.append(textSpan, promptSpan);
    el.style.left = `${(x / VIRTUAL_WIDTH) * 100}%`;
    el.style.top = `${(y / VIRTUAL_HEIGHT) * 100}%`;
    this.labelsRoot.appendChild(el);

    let visibleFlag = true;
    let currentVariant: LabelVariant = variant;
    let focusedFlag = false;
    let clickHandler: (() => void) | null = null;

    const syncClass = () => {
      const cls = focusedFlag
        ? `world-label ${currentVariant} is-focused`
        : `world-label ${currentVariant}`;
      if (el.className !== cls) el.className = cls;
    };

    const applyScreenPos = (sx: number, sy: number) => {
      const inView =
        visibleFlag &&
        sx >= -40 &&
        sx <= VIRTUAL_WIDTH + 40 &&
        sy >= -20 &&
        sy <= VIRTUAL_HEIGHT + 20;
      el.style.display = inView ? 'inline-flex' : 'none';
      if (!inView) return;
      // Follow true world projection smoothly so labels glide cleanly without edge-clipping jumps
      const edgeFade =
        sx < 14
          ? Math.max(0, (sx + 10) / 24)
          : sx > VIRTUAL_WIDTH - 14
            ? Math.max(0, (VIRTUAL_WIDTH + 10 - sx) / 24)
            : 1;
      el.style.opacity = edgeFade.toFixed(2);
      const clampedY = Math.max(12, Math.min(VIRTUAL_HEIGHT - 10, sy));
      el.style.left = `${(sx / VIRTUAL_WIDTH) * 100}%`;
      el.style.top = `${(clampedY / VIRTUAL_HEIGHT) * 100}%`;
    };

    el.addEventListener('pointerdown', (e) => {
      if (!clickHandler) return;
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      clickHandler();
    });

    return {
      el,
      setText(next: string) {
        if (currentText !== next) {
          currentText = next;
          setFormattedArrowText(textSpan, next);
        }
      },
      setWorldPos(worldX: number, worldY: number, camera?: Phaser.Cameras.Scene2D.Camera) {
        const sx = camera ? worldX - camera.scrollX : worldX;
        const sy = camera ? worldY - camera.scrollY : worldY;
        applyScreenPos(sx, sy);
      },
      setPos(screenX: number, screenY: number) {
        applyScreenPos(screenX, screenY);
      },
      setVariant(next: LabelVariant) {
        if (currentVariant !== next) {
          currentVariant = next;
          syncClass();
        }
      },
      setFocused(focused: boolean) {
        if (focusedFlag !== focused) {
          focusedFlag = focused;
          syncClass();
        }
      },
      setVisible(visible: boolean) {
        visibleFlag = visible;
        el.style.display = visible ? 'inline-flex' : 'none';
      },
      setOnClick(handler: (() => void) | null) {
        clickHandler = handler;
        el.style.pointerEvents = handler ? 'auto' : 'none';
        el.style.cursor = handler ? 'pointer' : 'default';
      },
      destroy() {
        el.remove();
      }
    };
  }

  public mountHub(onSelectRoom: (id: RoomId) => void): void {
    this.clearAll();
    this.appEl.dataset.mode = 'hub';
    const completed = progress.getCompletedCount();

    const bar = document.createElement('div');
    bar.className = 'hud-bar';
    bar.innerHTML = `
      <div class="hud-badge">
        <span class="dot"></span>
        <span class="badge-title">EXCURSIÓN FÍSICA · 2° SFA · Colectivo Línea K</span>
      </div>
      <div class="hud-actions">
        <button class="hud-btn mint" id="btn-install-pwa" type="button" title="Instalar como App (sin barra del navegador)" hidden>📲 Instalar</button>
        <button class="hud-btn" id="btn-fs-hub" type="button" title="Pantalla completa" aria-label="Pantalla completa">${HUD_ICONS.fullscreen}</button>
        <button class="hud-btn" id="btn-mute-hub" type="button" title="Audio" aria-label="Audio"></button>
      </div>
    `;
    this.topSlot.appendChild(bar);
    const installBtn = bar.querySelector('#btn-install-pwa') as HTMLButtonElement;
    const syncInstallBtn = () => {
      installBtn.hidden = !canInstallPwa();
    };
    syncInstallBtn();
    const unsubInstall = subscribePwaInstall(syncInstallBtn);
    installBtn.addEventListener('click', () => {
      sfx.unlock();
      sfx.switchClick();
      void promptInstallPwa();
    });
    // Clean up listener if Hub is cleared
    const origClear = this.topSlot;
    void origClear;
    void unsubInstall;
    this.wireMuteButton(bar.querySelector('#btn-mute-hub') as HTMLButtonElement);
    this.wireFullscreenButton(bar.querySelector('#btn-fs-hub') as HTMLButtonElement);

    // Compact 16-bit arcade launch button at bottom so Rosario + Línea K shine unobstructed!
    let selectedUnit = 1;
    const totalRooms = ALL_ROOMS.length;
    const launchBtn = document.createElement('button');
    launchBtn.type = 'button';
    launchBtn.className = 'hub-launch-btn';
    launchBtn.innerHTML = `
      <span class="hlb-play">▶ ELEGIR SALA</span>
      <span class="hlb-meta">U1–U2 · ${completed}/${totalRooms}</span>
    `;

    const openStageSelect = () => {
      this.modalSlot.innerHTML = '';
      const bd = document.createElement('div');
      bd.className = 'modal-backdrop';

      const panel = document.createElement('div');
      panel.className = 'hub-panel hub-modal';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', 'Seleccionar sala');

      const sub = document.createElement('div');
      sub.className = 'hub-subhead';

      const roomsGrid = document.createElement('div');
      roomsGrid.className = 'hub-rooms';

      const stops = document.createElement('div');
      stops.className = 'hub-stops';

      const renderUnit = () => {
        const stopMeta = TOUR_STOPS.find((s) => s.unit === selectedUnit) ?? TOUR_STOPS[0];
        const unitRooms = getRoomsForUnit(selectedUnit);
        const unitDone = progress.getUnitCompletedCount(selectedUnit);

        sub.innerHTML = `
          <span><strong>Parada ${stopMeta.unit} · Unidad ${stopMeta.unit}:</strong> ${stopMeta.title}</span>
          <span class="hub-sub-right">
            <span>${unitDone}/${unitRooms.length} completadas</span>
            <button class="hud-btn hub-close-btn" type="button" aria-label="Cerrar menú">✕</button>
          </span>
        `;
        sub.querySelector('.hub-close-btn')!.addEventListener('click', () => {
          sfx.switchClick();
          bd.remove();
        });

        roomsGrid.innerHTML = '';
        roomsGrid.className = `hub-rooms cols-${unitRooms.length >= 4 ? '4' : '3'}`;
        for (const room of unitRooms) {
          const done = progress.isRoomCompleted(room.id);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `room-card${done ? ' done' : ''}`;
          card.innerHTML = `
            <div class="rc-top">
              <span>${room.shortTitle}</span>
              <span>${done ? '✓ COMPLETADA' : 'JUGAR →'}</span>
            </div>
            <div class="rc-name">${room.title}</div>
            <div class="rc-sub">${room.topic}</div>
          `;
          card.addEventListener('click', () => {
            sfx.unlock();
            sfx.switchClick();
            bd.remove();
            onSelectRoom(room.id);
          });
          roomsGrid.appendChild(card);
        }

        stops.innerHTML = '';
        for (const stop of TOUR_STOPS) {
          const pill = document.createElement(stop.unlocked ? 'button' : 'span');
          if (stop.unlocked) {
            (pill as HTMLButtonElement).type = 'button';
          }
          const isSelected = stop.unit === selectedUnit;
          pill.className = `stop-pill${stop.unlocked ? ' unlocked' : ''}${isSelected ? ' active' : ''}`;
          pill.textContent = stop.unlocked
            ? `U${stop.unit} · ${stop.title}`
            : `U${stop.unit} · Próxima`;
          if (stop.unlocked) {
            pill.addEventListener('click', () => {
              if (selectedUnit === stop.unit) return;
              sfx.unlock();
              sfx.switchClick();
              selectedUnit = stop.unit;
              renderUnit();
            });
          }
          stops.appendChild(pill);
        }
      };

      panel.append(sub, stops, roomsGrid);
      renderUnit();

      bd.appendChild(panel);
      bd.addEventListener('click', (e) => {
        if (e.target === bd) {
          sfx.switchClick();
          bd.remove();
        }
      });
      this.modalSlot.appendChild(bd);
    };

    launchBtn.addEventListener('click', () => {
      sfx.unlock();
      sfx.switchClick();
      openStageSelect();
    });
    this.deckSlot.appendChild(launchBtn);
  }

  public mountRoomHud(
    room: RoomMeta,
    input: InputController,
    opts: { onHub: () => void; onReset: () => void; onRadioDismiss?: () => void }
  ): RoomHudHandle {
    this.topSlot.innerHTML = '';
    this.deckSlot.innerHTML = '';
    this.modalSlot.innerHTML = '';
    this.appEl.dataset.mode = 'room';

    const bar = document.createElement('div');
    bar.className = 'hud-bar';
    bar.innerHTML = `
      <div class="hud-badge">
        <span class="dot"></span>
        <span class="badge-title">${room.shortTitle} · ${room.title}</span>
      </div>
      <div class="hud-actions">
        <button class="hud-btn accent" id="btn-booklet" type="button" title="Volver a leer la consigna del Handy" aria-label="Consigna del Handy">${HUD_ICONS.book}</button>
        <button class="hud-btn" id="btn-reset" type="button" title="Reiniciar sala (R)" aria-label="Reiniciar sala">${HUD_ICONS.reset}</button>
        <button class="hud-btn" id="btn-mute" type="button" title="Audio" aria-label="Audio"></button>
        <button class="hud-btn" id="btn-fs" type="button" title="Pantalla completa" aria-label="Pantalla completa">${HUD_ICONS.fullscreen}</button>
        <button class="hud-btn primary" id="btn-hub" type="button" title="Volver al Colectivo" aria-label="Volver al Colectivo">${HUD_ICONS.home}</button>
      </div>
    `;
    this.topSlot.appendChild(bar);

    // Unified Technical Instrument Board (Option C — big, crisp readouts cleanly out of playfield)
    const techBoard = document.createElement('div');
    techBoard.className = 'tech-board';
    techBoard.hidden = true;
    this.topSlot.appendChild(techBoard);

    let lastTechSig = '';
    const setTechBoard = (items: TechBoardItem[]) => {
      const sig = items.map((i) => `${i.tone ?? 'accent'}:${i.text}`).join('|');
      if (sig === lastTechSig) return;
      lastTechSig = sig;
      if (items.length === 0) {
        techBoard.hidden = true;
        techBoard.innerHTML = '';
        return;
      }
      techBoard.hidden = false;
      techBoard.innerHTML = '';
      for (const item of items) {
        const chip = document.createElement('span');
        chip.className = `tech-chip ${item.tone ?? 'accent'}`;
        setFormattedArrowText(chip, item.text);
        techBoard.appendChild(chip);
      }
    };

    this.wireMuteButton(bar.querySelector('#btn-mute') as HTMLButtonElement);
    this.wireFullscreenButton(bar.querySelector('#btn-fs') as HTMLButtonElement);
    (bar.querySelector('#btn-reset') as HTMLButtonElement).addEventListener('click', () => {
      sfx.unlock();
      sfx.switchClick();
      opts.onReset();
    });
    (bar.querySelector('#btn-hub') as HTMLButtonElement).addEventListener('click', () => {
      sfx.unlock();
      sfx.switchClick();
      opts.onHub();
    });
    // Handy Full-Screen Briefing Modal (blocks play until user reads and clicks OK)
    let radioEl: HTMLDivElement | null = null;
    const dismissRadio = () => {
      if (radioEl) {
        radioEl.remove();
        radioEl = null;
      }
    };
    const showRadio = (text: string, triggerIntroPan = true) => {
      dismissRadio();
      input.clearTouch();
      const backdrop = document.createElement('div');
      backdrop.className = 'radio-backdrop';
      backdrop.innerHTML = `
        <div class="radio-modal" role="dialog" aria-modal="true" aria-label="Mensaje del Handy">
          <div class="radio-header">
            <span class="radio-tag"><span class="radio-dot"></span> ((•)) HANDY · CONSIGNA</span>
            <span class="radio-room-pill">${room.shortTitle} · ${room.title}</span>
          </div>
          <p class="radio-text"></p>
          <div class="radio-footer">
            <span class="radio-topic">Tema: ${room.topic}</span>
            <button class="radio-close" type="button">OK</button>
          </div>
        </div>
      `;
      setFormattedArrowText(backdrop.querySelector('.radio-text') as HTMLElement, text);
      backdrop.querySelector('.radio-close')!.addEventListener('click', () => {
        sfx.unlock();
        sfx.switchClick();
        dismissRadio();
        if (triggerIntroPan) {
          opts.onRadioDismiss?.();
        }
      });
      this.modalSlot.appendChild(backdrop);
      radioEl = backdrop;
      sfx.radioBeep();
    };

    (bar.querySelector('#btn-booklet') as HTMLButtonElement).addEventListener('click', () => {
      sfx.unlock();
      showRadio(room.radioIntro, false);
    });

    // Tactile Horizontal Multi-Touch Controls
    const touch = document.createElement('div');
    touch.className = 'touch-controls';
    touch.innerHTML = `
      <div class="dpad-group">
        <button class="dpad-btn" id="t-left" type="button" aria-label="Izquierda">◀</button>
        <button class="dpad-btn" id="t-right" type="button" aria-label="Derecha">▶</button>
      </div>
      <div class="ab-group">
        <button class="ab-btn use" id="t-use" type="button" aria-label="Usar">✋<span>USAR</span></button>
        <button class="ab-btn jump" id="t-jump" type="button" aria-label="Saltar">▲<span>SALTO</span></button>
      </div>
    `;
    this.deckSlot.appendChild(touch);

    const hint = document.createElement('div');
    hint.className = 'pc-hint';
    hint.textContent =
      'A/D o ←/→ mover · Espacio/W saltar · E o clic interactuar · R reiniciar';
    this.deckSlot.appendChild(hint);

    const leftBtn = touch.querySelector('#t-left') as HTMLButtonElement;
    const rightBtn = touch.querySelector('#t-right') as HTMLButtonElement;
    const useBtn = touch.querySelector('#t-use') as HTMLButtonElement;
    const jumpBtn = touch.querySelector('#t-jump') as HTMLButtonElement;

    this.bindMultiTouchControls(touch, { leftBtn, rightBtn, useBtn, jumpBtn }, input);

    showRadio(room.radioIntro);

    const showComplete = (onNext?: () => void, onRetry?: () => void) => {
      dismissRadio();
      this.modalSlot.innerHTML = '';
      const bd = document.createElement('div');
      bd.className = 'modal-backdrop';
      const isLast = !room.nextRoom;
      bd.innerHTML = `
        <div class="modal-card complete">
          <div class="modal-kicker">✓ ${room.shortTitle} completada · ${room.title}</div>
          <h2>${room.lawTitle}</h2>
          <p class="modal-body">${room.lawText}</p>
          <div class="modal-takeaway">
            <span class="takeaway-tag">IDEA CLAVE</span>
            <p>${room.lawTakeaway}</p>
          </div>
          <div class="modal-actions">
            <button class="hud-btn" id="cc-retry" type="button">↻ Repetir</button>
            ${
              isLast
                ? `<button class="hud-btn mint" id="cc-finish" type="button">✓ Volver al Colectivo</button>`
                : `<button class="hud-btn" id="cc-hub" type="button">⌂ Colectivo</button>
                   <button class="hud-btn mint" id="cc-next" type="button">Siguiente (${room.nextRoom}) →</button>`
            }
          </div>
        </div>
      `;
      setFormattedArrowText(bd.querySelector('.modal-body') as HTMLElement, room.lawText);
      setFormattedArrowText(bd.querySelector('.modal-takeaway p') as HTMLElement, room.lawTakeaway);
      bd.querySelector('#cc-retry')!.addEventListener('click', () => {
        bd.remove();
        onRetry?.();
      });
      bd.querySelector('#cc-hub')?.addEventListener('click', () => {
        bd.remove();
        opts.onHub();
      });
      bd.querySelector('#cc-next')?.addEventListener('click', () => {
        bd.remove();
        onNext?.();
      });
      bd.querySelector('#cc-finish')?.addEventListener('click', () => {
        bd.remove();
        opts.onHub();
      });
      this.modalSlot.appendChild(bd);
    };

    return { showRadio, dismissRadio, setTechBoard, showComplete };
  }

  private openBookletModal(room: RoomMeta): void {
    this.modalSlot.innerHTML = '';
    const bd = document.createElement('div');
    bd.className = 'modal-backdrop';
    bd.innerHTML = `
      <div class="modal-card">
        <div class="modal-kicker">📖 Referencia del Cuadernillo · 2do SFA</div>
        <h2>${room.bookletSection}</h2>
        <p class="modal-body">${room.bookletHint}</p>
        <p class="modal-note">Sin atajos ni respuestas regaladas: probá tu hipótesis en la sala.</p>
        <div class="modal-actions">
          <button class="hud-btn primary" id="bk-close" type="button">Volver a la sala</button>
        </div>
      </div>
    `;
    const close = () => bd.remove();
    bd.addEventListener('click', (e) => {
      if (e.target === bd) close();
    });
    bd.querySelector('#bk-close')!.addEventListener('click', close);
    this.modalSlot.appendChild(bd);
  }

  /**
   * Bulletproof multi-touch controller for mobile glass screens:
   * - Evaluates ALL active TouchEvent fingers simultaneously (Android Chrome never cancels thumb 1 when thumb 2 taps!)
   * - Adds +14px forgiving hit padding around each button and allows smooth thumb sliding between ◀ and ▶
   * - Keeps mouse click/hold support for desktop testing
   */
  private bindMultiTouchControls(
    container: HTMLElement,
    btns: {
      leftBtn: HTMLButtonElement;
      rightBtn: HTMLButtonElement;
      useBtn: HTMLButtonElement;
      jumpBtn: HTMLButtonElement;
    },
    input: InputController
  ): void {
    let prevUse = false;
    let usingTouch = false;

    const hitPadded = (el: HTMLElement, x: number, y: number, pad = 14): boolean => {
      const r = el.getBoundingClientRect();
      return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
    };

    const syncFromTouches = (e: TouchEvent) => {
      usingTouch = true;
      if (e.cancelable) e.preventDefault();
      sfx.unlock();

      let left = false;
      let right = false;
      let jump = false;
      let use = false;

      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        const x = t.clientX;
        const y = t.clientY;
        const inL = hitPadded(btns.leftBtn, x, y, 12);
        const inR = hitPadded(btns.rightBtn, x, y, 12);
        if (inL && inR) {
          // If thumb rests right on the seam between ◀ and ▶, pick whichever center is closer
          const lr = btns.leftBtn.getBoundingClientRect();
          const rr = btns.rightBtn.getBoundingClientRect();
          const dl = Math.abs(x - (lr.left + lr.width / 2));
          const dr = Math.abs(x - (rr.left + rr.width / 2));
          if (dl <= dr) left = true;
          else right = true;
        } else if (inL) {
          left = true;
        } else if (inR) {
          right = true;
        }

        if (hitPadded(btns.jumpBtn, x, y, 16)) jump = true;
        if (hitPadded(btns.useBtn, x, y, 14)) use = true;
      }

      btns.leftBtn.classList.toggle('pressed', left);
      btns.rightBtn.classList.toggle('pressed', right);
      btns.jumpBtn.classList.toggle('pressed', jump);
      btns.useBtn.classList.toggle('pressed', use);

      input.setTouch({
        left,
        right,
        jumpHeld: jump,
        useJustPressed: use && !prevUse
      });
      prevUse = use;
    };

    container.addEventListener('touchstart', syncFromTouches, { passive: false });
    container.addEventListener('touchmove', syncFromTouches, { passive: false });
    container.addEventListener('touchend', syncFromTouches, { passive: false });
    container.addEventListener('touchcancel', syncFromTouches, { passive: false });

    // Clean mouse fallback for non-touch desktop clicks on buttons
    const wireMouseHold = (btn: HTMLButtonElement, onChange: (down: boolean) => void) => {
      btn.addEventListener('mousedown', (e) => {
        if (usingTouch) return;
        e.preventDefault();
        sfx.unlock();
        btn.classList.add('pressed');
        onChange(true);
      });
      const up = () => {
        if (usingTouch) return;
        btn.classList.remove('pressed');
        onChange(false);
      };
      btn.addEventListener('mouseup', up);
      btn.addEventListener('mouseleave', up);
    };

    wireMouseHold(btns.leftBtn, (d) => input.setTouch({ left: d }));
    wireMouseHold(btns.rightBtn, (d) => input.setTouch({ right: d }));
    wireMouseHold(btns.jumpBtn, (d) => input.setTouch({ jumpHeld: d }));
    btns.useBtn.addEventListener('mousedown', (e) => {
      if (usingTouch) return;
      e.preventDefault();
      sfx.unlock();
      btns.useBtn.classList.add('pressed');
      input.setTouch({ useJustPressed: true });
    });
    const clearUseMouse = () => {
      if (usingTouch) return;
      btns.useBtn.classList.remove('pressed');
    };
    btns.useBtn.addEventListener('mouseup', clearUseMouse);
    btns.useBtn.addEventListener('mouseleave', clearUseMouse);
  }

  private wireMuteButton(btn: HTMLButtonElement): void {
    const sync = () => {
      btn.innerHTML = sfx.isMuted() ? HUD_ICONS.soundOff : HUD_ICONS.soundOn;
      btn.classList.toggle('muted', sfx.isMuted());
      btn.title = sfx.isMuted() ? 'Activar audio' : 'Silenciar audio';
    };
    sync();
    btn.addEventListener('click', () => {
      sfx.toggleMute();
      sync();
    });
  }

  private wireFullscreenButton(btn: HTMLButtonElement): void {
    if (!document.fullscreenEnabled) {
      btn.style.display = 'none';
      return;
    }
    btn.addEventListener('click', () => {
      sfx.unlock();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }
}

export const overlay = new OverlayManager();
