import { ALL_ROOM_IDS, getRoomsForUnit, type RoomId } from './config';

const STORAGE_KEY = 'excursion_fisica_sfa_mvp_v2';

interface StoredProgress {
  completedRooms: RoomId[];
  muted: boolean;
}

const DEFAULT_PROGRESS: StoredProgress = {
  completedRooms: [],
  muted: false
};

function readProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      completedRooms: Array.isArray(parsed.completedRooms)
        ? parsed.completedRooms.filter((r): r is RoomId =>
            (ALL_ROOM_IDS as readonly string[]).includes(r)
          )
        : [],
      muted: Boolean(parsed.muted)
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function writeProgress(data: StoredProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-browsing exceptions.
  }
}

export const progress = {
  isRoomCompleted(id: RoomId): boolean {
    return readProgress().completedRooms.includes(id);
  },

  markRoomCompleted(id: RoomId): void {
    const state = readProgress();
    if (!state.completedRooms.includes(id)) {
      state.completedRooms.push(id);
      writeProgress(state);
    }
  },

  getCompletedCount(): number {
    return readProgress().completedRooms.length;
  },

  getUnitCompletedCount(unit: number): number {
    const done = new Set(readProgress().completedRooms);
    return getRoomsForUnit(unit).filter((r) => done.has(r.id)).length;
  },

  isMuted(): boolean {
    return readProgress().muted;
  },

  setMuted(muted: boolean): void {
    const state = readProgress();
    state.muted = muted;
    writeProgress(state);
  }
};
