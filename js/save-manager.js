class SaveManager {
  constructor() {
    this.SAVE_PREFIX = 'wr_save_';
    this.AUTO_SAVE_KEY = 'wr_autosave';
  }

  save(slot, gameState) {
    try {
      const data = {
        state: gameState.serialize(),
        timestamp: Date.now(),
        dateStr: gameState.getDateStr(),
      };
      localStorage.setItem(this.SAVE_PREFIX + slot, JSON.stringify(data));
    } catch (e) {
      console.error('Save failed:', e);
    }
  }

  load(slot, gameState) {
    try {
      const raw = localStorage.getItem(this.SAVE_PREFIX + slot);
      if (!raw) return false;
      const data = JSON.parse(raw);
      gameState.deserialize(data.state);
      return true;
    } catch (e) {
      console.error('Load failed:', e);
      return false;
    }
  }

  autoSave(gameState) {
    try {
      const data = {
        state: gameState.serialize(),
        timestamp: Date.now(),
        dateStr: gameState.getDateStr(),
      };
      if ('requestIdleCallback' in window) {
        requestIdleCallback(() => {
          localStorage.setItem(this.AUTO_SAVE_KEY, JSON.stringify(data));
        });
      } else {
        localStorage.setItem(this.AUTO_SAVE_KEY, JSON.stringify(data));
      }
    } catch (e) {
      console.error('Auto-save failed:', e);
    }
  }

  loadAutoSave(gameState) {
    try {
      const raw = localStorage.getItem(this.AUTO_SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      gameState.deserialize(data.state);
      return true;
    } catch (e) {
      console.error('Auto-load failed:', e);
      return false;
    }
  }

  getSlotInfo() {
    const info = [];
    for (let i = 0; i < 3; i++) {
      try {
        const raw = localStorage.getItem(this.SAVE_PREFIX + i);
        if (!raw) {
          info.push({ index: i, empty: true });
        } else {
          const data = JSON.parse(raw);
          const date = new Date(data.timestamp);
          info.push({
            index: i,
            empty: false,
            dateStr: data.dateStr || '',
            timestamp: data.timestamp,
            timeStr: `${date.getHours().toString().padStart(2,'0')}:${date.getMinutes().toString().padStart(2,'0')}`,
          });
        }
      } catch (e) {
        info.push({ index: i, empty: true });
      }
    }
    return info;
  }

  deleteSlot(slot) {
    localStorage.removeItem(this.SAVE_PREFIX + slot);
  }
}

export const saveManager = new SaveManager();
