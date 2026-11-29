class AssetLoader {
  constructor() {
    this.cache = new Map();
    this.loaded = 0;
    this.total = 0;
    this.onProgress = null;
  }

  async preload(urls) {
    const uniqueUrls = [...new Set(urls)];
    this.total = uniqueUrls.length;
    this.loaded = 0;

    await Promise.all(uniqueUrls.map(url => this._loadOne(url)));
  }

  async _loadOne(url) {
    if (this.cache.has(url)) {
      this.loaded++;
      this._reportProgress();
      return;
    }
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        this.cache.set(url, img);
        this.loaded++;
        this._reportProgress();
        resolve();
      };
      img.onerror = () => {
        console.warn('Failed to load:', url);
        this.loaded++;
        this._reportProgress();
        resolve(); // Non-blocking
      };
      img.src = url;
    });
  }

  getUrl(url) {
    return url; // Browser cache handles it
  }

  collectAllUrls() {
    const urls = new Set();
    // Backgrounds
    const bgs = [
      'menu_bg.png', 'bg_dormitory.png', 'bg_classroom.png', 'bg_arena.png',
      'bg_rain.png', 'bg_castle_sunset.png', 'bg_campus_gate.png', 'bg_amphitheater.png',
    ];
    for (const bg of bgs) urls.add(`assets/images/backgrounds/${bg}`);

    // Characters
    const chars = [
      'heroine.jpeg', 'luna.jpeg', 'kaito.jpeg', 'sakura.jpeg', 'tetsu.jpeg',
    ];
    for (const c of chars) urls.add(`assets/images/characters/${c}`);

    // Courses
    const courses = [
      'sword.jpeg', 'magic.jpeg', 'strategy.jpeg',
      'sword_advanced.jpeg', 'sword_duel.jpeg', 'sword_tactics.jpeg',
      'magic_element.jpeg', 'magic_heal.jpeg', 'magic_barrier.jpeg',
      'strategy_offense.jpeg', 'strategy_defense.jpeg', 'strategy_logistics.jpeg',
      'taihe_secret.jpeg',
    ];
    for (const c of courses) urls.add(`assets/images/courses/${c}`);

    // UI icons
    const uiIcons = [
      'icon_training.jpeg', 'icon_library.jpeg', 'icon_tavern.jpeg',
      'icon_garden.jpeg', 'icon_blacksmith.jpeg', 'icon_infirmary.jpeg',
      'autumn.jpeg', 'summer.jpeg', 'winter.jpeg', 'spring.jpeg',
    ];
    for (const u of uiIcons) urls.add(`assets/images/ui/${u}`);

    return urls;
  }

  getProgress() {
    return this.total > 0 ? this.loaded / this.total : 0;
  }

  _reportProgress() {
    if (this.onProgress) {
      this.onProgress(this.loaded, this.total);
    }
  }
}

export const assetLoader = new AssetLoader();
