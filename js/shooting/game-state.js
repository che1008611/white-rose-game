export class GameState {
  constructor() {
    this.reset();
  }

  reset() {
    this.data = {
      kills: 0,
      gameTime: 0,
      level: 1,
      exp: 0,
      expToNext: 20,
      upgrades: [],
    };
  }

  get(key) { return this.data[key]; }
  set(key, val) { this.data[key] = val; }
  add(key, val) { this.data[key] = (this.data[key] || 0) + val; }
}
