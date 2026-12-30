/* Every number an owner might tune. What the person changes in Settings is kept in kv "settings" over these. */
export const DEFAULTS = {
  startYear: 200,
  aggression: 2,       // how readily rival lords attack: 1 calm, 2 normal, 3 fierce
  peaceSeasons: 3,     // rivals leave the player alone for this many seasons
  raidEvery: 5,        // seasons between two attacks on the player (one more when calm, two fewer when fierce)
  quietSeasons: 3,     // nobody attacks a city this soon after it changed hands
  surrender: 0.35,     // part of a taken city's garrison that joins the winner
  maxOrders: 3,        // orders a city can give in one season
  developCost: 100,    // gold for farms, trade or walls
  recruitCost: 150,    // gold for one recruiting
  rewardCost: 100,     // gold for one reward
  officerPay: 12,      // gold per officer each season
  goldPerTrade: 5,     // gold per point of trade each season
  foodPerFarm: 110,    // food per point of farms, every autumn
  foodPerSoldier: 0.15, // food a soldier eats each season
  marchFood: 0.2,      // extra food per soldier sent to attack
  officerLeads: 5000,  // soldiers one officer can lead into battle
  battleDays: 20,      // the attacker must win by then
  scoutSight: 6,       // in fog, how far cavalry (the scouts) can see the enemy
  forecastLow: 0.6,    // how often the forecast comes true when the cleverest officer on the field is dull (intelligence 30 or less)
  forecastHigh: 0.98,  // and when he is the cleverest there is (intelligence 100)
  rainFire: 0.5,       // in rain, a fire attack's chance is multiplied by this
  borrowGain: 1.3,     // after Zhuge Liang borrows arrows, how hard his side's archers hit
  borrowDrain: 0.6,    // and how hard the other side's archers hit
  fogSight: 3,         // in fog, how far (in squares) soldiers can see the enemy
  battleSpeed: 2,      // 1 slow, 2 normal, 3 fast
  sound: true,
  music: true,         // the theme song (♪ in the top bar)
};
export const SET = { ...DEFAULTS, ...(forge.kv.getJSON('settings', {}) || {}) };
export function saveSettings(change) {
  Object.assign(SET, change);
  const own = {};
  for (const k of Object.keys(DEFAULTS)) if (SET[k] !== DEFAULTS[k]) own[k] = SET[k];
  forge.kv.setJSON('settings', own);
}
