export class AssetLoader {
  constructor() {
    this.cache = new Map();
  }
  
  async loadImage(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.cache.set(url, img); resolve(img); };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }
  
  getImage(url) {
    return this.cache.get(url) || null;
  }
}
