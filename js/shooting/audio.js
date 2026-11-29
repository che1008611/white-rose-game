export class AudioManager {
  constructor() {
    this.bgmVolume = 0.5;
    this.sfxVolume = 0.7;
    this.bgm = null;
    this.enabled = true;
    this.sounds = {};
  }

  setBgmVolume(v) { this.bgmVolume = v; if (this.bgm) this.bgm.volume = v; }
  setSfxVolume(v) { this.sfxVolume = v; }

  playBgm(url) {
    if (!this.enabled) return;
    if (this.bgm) this.bgm.pause();
    try {
      const a = new Audio(url);
      a.loop = true;
      a.volume = this.bgmVolume;
      a.play().catch(() => {});
      this.bgm = a;
    } catch(e) {}
  }

  stopBgm() {
    if (this.bgm) { this.bgm.pause(); this.bgm = null; }
  }

  playSfx(key, url) {
    if (!this.enabled) return;
    try {
      if (!this.sounds[key]) {
        this.sounds[key] = new Audio(url);
        this.sounds[key].volume = this.sfxVolume;
      }
      const s = this.sounds[key].cloneNode();
      s.volume = this.sfxVolume;
      s.play().catch(() => {});
    } catch(e) {}
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stopBgm();
    return this.enabled;
  }
}

export const audio = new AudioManager();
