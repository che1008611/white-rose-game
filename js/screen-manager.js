class ScreenManager {
  constructor() {
    this.currentScreen = null;
    this.transitioning = false;
    this.TRANSITION_DURATION = 350;
  }

  async show(screenId) {
    if (this.transitioning) return;
    if (this.currentScreen === screenId) return;

    this.transitioning = true;
    const currentEl = document.querySelector('.screen.active');
    const targetEl = document.getElementById(screenId);

    if (!targetEl) {
      console.error('Screen not found:', screenId);
      this.transitioning = false;
      return;
    }

    // Fade out current
    if (currentEl) {
      currentEl.classList.remove('active');
      await this._wait(this.TRANSITION_DURATION);
    }

    // Show target
    targetEl.style.display = 'block';
    // Force reflow
    void targetEl.offsetHeight;
    targetEl.classList.add('active');
    this.currentScreen = screenId;
    this.transitioning = false;
  }

  showImmediate(screenId) {
    // Remove active from all screens
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active');
    });
    const targetEl = document.getElementById(screenId);
    if (targetEl) {
      targetEl.style.display = 'block';
      targetEl.classList.add('active');
      this.currentScreen = screenId;
    }
    this.transitioning = false;
  }

  showModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) {
      el.style.display = 'block';
      el.style.zIndex = '999';
    }
  }

  hideModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.style.display = 'none';
  }

  isTransitioning() {
    return this.transitioning;
  }

  _wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const screenManager = new ScreenManager();
