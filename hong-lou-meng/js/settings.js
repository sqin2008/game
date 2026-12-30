/* Every number to tune. kv settings holds only what the person changed (the Settings window: orders, sound). */
export const DEFAULTS = {
  orders: 4,            // orders the player can give each season
  sound: true,
  seasons: 16,          // four years; the raid comes at the end of the last season
  income: 700, autumnRent: 500, upkeep: 900,      // silver each season
  dearer: 34,                                      // upkeep grows by this every season (times the player's hard, in data.js)
  cut: 120, maxCuts: 3,                            // saved each season by each economy
  plot: 120, maxPlots: 4,                          // earned each season by each garden plot let to its keepers
  loan: 200, loanScandal: 2, maxLoans: 5,          // earned, and scandal added, each season by each loan
  scandal: 6, harmony: 2,                          // how much worse things get by themselves each season
  spared: 35, ruined: 60,                          // danger below / from which the raid spares or ruins the house
};
export const SET = { ...DEFAULTS, ...(forge.kv.getJSON('settings', {}) || {}) };
export function saveSettings(change) {
  Object.assign(SET, change);
  forge.kv.setJSON('settings', Object.fromEntries(Object.entries(SET).filter(([k, v]) => DEFAULTS[k] !== v)));
}
