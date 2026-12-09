// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does brawling, arcade gunplay and civilian rescue through one block feel like a big-budget action movie?
// Date: 2026-12-09
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // Dre: movement (m/s, s)
  walk_speed: { value: 4.0, min: 2, max: 7, step: 0.1 },
  sprint_speed: { value: 6.6, min: 4, max: 10, step: 0.1 },
  father_speed: { value: 0.62, min: 0.3, max: 1, step: 0.02 }, // walk multiplier with Nia close and no fight on
  turn_rate: { value: 12, min: 4, max: 30, step: 1 }, // rad/s
  dodge_speed: { value: 7.8, min: 4, max: 12, step: 0.1 },
  dodge_time: { value: 0.45, min: 0.2, max: 0.8, step: 0.01 },
  dodge_iframes: { value: 0.34, min: 0, max: 0.8, step: 0.01 }, // invulnerable for this long from the start
  dodge_cooldown: { value: 0.55, min: 0, max: 2, step: 0.05 },
  player_hp: { value: 100, min: 20, max: 300, step: 5 },
  regen_delay: { value: 4, min: 0, max: 15, step: 0.5 }, // s without damage before health returns
  regen_rate: { value: 9, min: 0, max: 40, step: 1 }, // hp/s
  regen_cap: { value: 60, min: 0, max: 100, step: 5 }, // regenerates up to this % only

  // Melee: 3-hit combo (damage, seconds)
  jab_dmg: { value: 10, min: 1, max: 50, step: 1 },
  cross_dmg: { value: 13, min: 1, max: 50, step: 1 },
  hook_dmg: { value: 24, min: 1, max: 80, step: 1 },
  jab_time: { value: 0.26, min: 0.1, max: 0.6, step: 0.01 },
  cross_time: { value: 0.3, min: 0.1, max: 0.6, step: 0.01 },
  hook_time: { value: 0.42, min: 0.15, max: 0.8, step: 0.01 },
  punch_range: { value: 1.55, min: 0.8, max: 3, step: 0.05 }, // m from Dre's centre to the target's edge
  punch_arc: { value: 80, min: 20, max: 180, step: 5 }, // degrees, total
  combo_window: { value: 0.45, min: 0.1, max: 1, step: 0.05 }, // s after a punch to chain the next
  hitstun: { value: 0.38, min: 0.05, max: 1, step: 0.01 },
  hitstop: { value: 0.05, min: 0, max: 0.2, step: 0.01 },
  knockback: { value: 3.2, min: 0, max: 10, step: 0.1 }, // m/s on a hook

  // Pistol
  pistol_dmg: { value: 22, min: 5, max: 100, step: 1 },
  head_dmg: { value: 55, min: 5, max: 200, step: 1 },
  fire_interval: { value: 0.2, min: 0.05, max: 1, step: 0.01 },
  mag_size: { value: 12, min: 1, max: 40, step: 1 },
  reserve_start: { value: 24, min: 0, max: 120, step: 1 },
  ammo_pickup: { value: 8, min: 1, max: 40, step: 1 },
  reload_time: { value: 1.1, min: 0.3, max: 3, step: 0.05 },
  aim_assist: { value: 0.11, min: 0, max: 0.4, step: 0.01 }, // rad: shots this close to an enemy snap to it

  // Enemies
  runner_hp: { value: 55, min: 5, max: 200, step: 1 },
  runner_speed: { value: 3.9, min: 1, max: 8, step: 0.1 },
  runner_windup: { value: 0.5, min: 0.15, max: 1.5, step: 0.01 },
  runner_dmg: { value: 12, min: 1, max: 50, step: 1 },
  runner_cooldown: { value: 1.1, min: 0.2, max: 4, step: 0.05 },
  shooter_hp: { value: 60, min: 5, max: 200, step: 1 },
  shooter_speed: { value: 3.0, min: 1, max: 7, step: 0.1 },
  shooter_windup: { value: 0.85, min: 0.2, max: 3, step: 0.05 }, // red laser on before the burst
  shooter_dmg: { value: 9, min: 1, max: 40, step: 1 },
  shooter_hit: { value: 0.6, min: 0, max: 1, step: 0.05 }, // chance a shot lands on a standing, still Dre
  shooter_burst: { value: 3, min: 1, max: 8, step: 1 },
  shooter_rest: { value: 1.2, min: 0.3, max: 5, step: 0.1 },
  shooter_range: { value: 24, min: 5, max: 50, step: 1 },
  brute_hp: { value: 150, min: 20, max: 500, step: 5 },
  brute_speed: { value: 2.9, min: 1, max: 6, step: 0.1 },
  brute_windup: { value: 0.85, min: 0.3, max: 2, step: 0.05 },
  brute_dmg: { value: 26, min: 1, max: 80, step: 1 },
  max_attackers: { value: 2, min: 1, max: 6, step: 1 }, // melee enemies swinging at once

  // Family and civilians
  family_speed: { value: 4.2, min: 1, max: 8, step: 0.1 },
  family_follow: { value: 1.8, min: 0.8, max: 5, step: 0.1 }, // m behind Dre
  shake_time: { value: 12, min: 0, max: 40, step: 1 }, // s Dre's hands shake after a fight

  // Camera
  exposure: { value: 1.35, min: 0.6, max: 2.5, step: 0.05 },    // overall brightness of the night; raise if your screen reads too dark
  cam_dist: { value: 3.8, min: 1.5, max: 8, step: 0.1 },
  cam_dist_inside: { value: 2.6, min: 1, max: 6, step: 0.1 },
  cam_dist_aim: { value: 1.55, min: 0.6, max: 4, step: 0.05 },
  cam_shoulder: { value: 0.55, min: 0, max: 1.5, step: 0.05 },
  mouse_sens: { value: 0.0026, min: 0.0005, max: 0.01, step: 0.0001 },
  key_turn: { value: 2.3, min: 0.5, max: 6, step: 0.1 }, // rad/s for Z/X
};
