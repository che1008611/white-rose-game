export const Phase = {
  MENU: 'menu',
  COURSE_SELECT: 'course_select',
  COURSE_PROGRESS: 'course_progress',
  COURSE_NOTES: 'course_notes',
  DIALOGUE: 'dialogue',
  BATTLE: 'battle',
  WEEKEND: 'weekend',
  SHOOTING: 'shooting',
  ENDING: 'ending',
};

class GameState {
  constructor() {
    this.state = this._defaultState();
    this.listeners = [];
  }

  _defaultState() {
    return {
      phase: Phase.MENU,
      totalWeek: 1,
      year: 1,
      month: 4,
      week: 1,
      weekendDay: 0, // 0=Saturday, 1=Sunday
      sword: 0,
      magic: 0,
      strategy: 0,
      stress: 0,
      money: 100,
      weeklyCourses: [],
      courseProgress: {},
      mainStoryProgress: 0,
      relationships: { heroine: 0, luna: 0, kaito: 0, sakura: 0, reo: 0 },
      unlockedSkills: [],
      triggeredEvents: [],
      currentLesson: 0,
      shootingResults: [], // Track shooting game results
    };
  }

  get(key) {
    const keys = key.split('.');
    let val = this.state;
    for (const k of keys) {
      if (val == null) return undefined;
      val = val[k];
    }
    return val;
  }

  set(key, value) {
    const keys = key.split('.');
    let obj = this.state;
    for (let i = 0; i < keys.length - 1; i++) {
      if (obj[keys[i]] == null) obj[keys[i]] = {};
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    this._notify(key, value);
  }

  update(changes) {
    for (const [key, value] of Object.entries(changes)) {
      this.set(key, value);
    }
  }

  modify(key, delta) {
    const val = this.get(key) || 0;
    let newVal = val + delta;
    // Clamp stress 0-100
    if (key === 'stress') newVal = Math.max(0, Math.min(100, newVal));
    // Clamp money >= 0
    if (key === 'money') newVal = Math.max(0, newVal);
    this.set(key, newVal);
    return newVal;
  }

  modifyRelation(characterId, delta) {
    const rels = this.get('relationships') || {};
    rels[characterId] = Math.max(0, (rels[characterId] || 0) + delta);
    this.set('relationships', rels);
    return rels[characterId];
  }

  advanceWeek() {
    this.modify('week', 1);
    if (this.get('week') > 4) {
      this.set('week', 1);
      this.modify('month', 1);
    }
    if (this.get('month') > 12) {
      this.set('month', 4);
      this.modify('year', 1);
    }
    this.modify('totalWeek', 1);
    this.set('weekendDay', 0);
    this.set('weeklyCourses', []);
  }

  getDateStr() {
    return `${this.get('month')}月第${this.get('week')}周`;
  }

  getSeason() {
    const m = this.get('month');
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  getSeasonName() {
    const names = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
    return names[this.getSeason()] || '春';
  }

  getWeeksUntilExam() {
    const week = this.get('week');
    if (week <= 4) return 4 - week;
    if (week <= 8) return 8 - week;
    if (week <= 12) return 12 - week;
    return 16 - week;
  }

  isExamWeek() {
    return [4, 8, 12, 16].includes(this.get('week'));
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  _notify(key, value) {
    for (const fn of this.listeners) {
      try { fn(key, value, this.state); } catch (e) { console.error(e); }
    }
  }

  newGame() {
    this.state = this._defaultState();
    this.state.phase = Phase.COURSE_SELECT;
    this._notify('phase', Phase.COURSE_SELECT);
  }

  serialize() {
    return JSON.parse(JSON.stringify(this.state));
  }

  deserialize(data) {
    this.state = JSON.parse(JSON.stringify(data));
    this._notify('*', null);
  }
}

export const gameState = new GameState();
