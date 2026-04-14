/* global IMG, SND */

// Restores the legacy gameplay/runtime data block that the remaining inline
// runtime and extracted systems still depend on during the staged refactor.

const UI_CLASS_IMG = {
  tank: `${IMG}/rhyno.png`,
  warrior: `${IMG}/andglaad.png`,
  archer: `${IMG}/reya.png`,
  mage: `${IMG}/kerphaelle.png`,
  pixelle: `${IMG}/askalor.png`,
  assassin: `${IMG}/keenan.png`,
  duelist: `${IMG}/zarkael.png`,
  monk: `${IMG}/tatsuya.png`,
  support: `${IMG}/xelha.png`,
  scholar: `${IMG}/nalfein.png`,
  dead: `${IMG}/dead.png`,
  skeleton: `${IMG}/skeleton.png`,
  orc: `${IMG}/orc.png`,
  volter: `${IMG}/volter.png`,
  shaman: `${IMG}/shaman.png`,
  shadow_orc: `${IMG}/shadow_orc.png`
};

const UI_CLASS_IMG_FALLBACK = {
  tank: `${IMG}/tank.png`,
  warrior: `${IMG}/warrior.png`,
  archer: `${IMG}/archer.png`,
  mage: `${IMG}/mage.png`,
  pixelle: `${IMG}/mage.png`,
  assassin: `${IMG}/assassin.png`,
  duelist: `${IMG}/assassin.png`,
  monk: `${IMG}/warrior.png`,
  support: `${IMG}/archer.png`,
  scholar: `${IMG}/mage.png`,
  skeleton: `${IMG}/warrior.png`,
  orc: `${IMG}/tank.png`,
  volter: `${IMG}/archer.png`,
  shaman: `${IMG}/mage.png`,
  shadow_orc: `${IMG}/assassin.png`
};

const UNIT_SPRITESHEET_FACING_ROWS_STANDARD = { right: 0, down: 1, left: 2, up: 3 };
const ISO_TILE_REMAP_FACTOR = 96 / 200;
const TREE_PROP_EXTRA_DROP_PX = 48;
const TREE_WIND_SWAY_PX_AT_BASE = 4;
const TREE_WIND_CYCLE_S = 3.8;
const UNIT_SPRITESHEET_BOARD_SCALE_LARGE = {
  unitW: 2.8 * ISO_TILE_REMAP_FACTOR,
  unitH: 4.4 * ISO_TILE_REMAP_FACTOR,
  actorBottom: -1.3 * ISO_TILE_REMAP_FACTOR,
  actorW: 6.2 * ISO_TILE_REMAP_FACTOR,
  actorH: 6.8 * ISO_TILE_REMAP_FACTOR
};
const UNIT_SPRITESHEET_BOARD_SCALE_RHYNO = {
  ...UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
  actorW: 10 * ISO_TILE_REMAP_FACTOR,
  actorH: 6 * ISO_TILE_REMAP_FACTOR
};
const UNIT_DIE_ANIM_FALLBACK_MS = 950;
const UNIT_DIE_HOLD_MS = 4000;
const UNIT_DIE_FADE_MS = 950;
const FORCED_MOVE_EFFECT_DELAY_MS = 500;
const NALFEIN_MARK_DURATION_TURNS = 5;

const UNIT_SPRITESHEET_CONFIG = {
  tank: {
    base: `${IMG}/Players/rhyno`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_RHYNO,
    idle: "Idle3_extracted.png",
    walk: "Run_extracted.png",
    attack: "Attack1_extracted.png",
    cast: "Special1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.15, walk: 0.82, attack: 0.8, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  warrior: {
    base: `${IMG}/Players/Andglaad`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Melee.png",
    cast: "Special1.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.9, run: 0.82, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  archer: {
    base: `${IMG}/Players/Reya`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.92, run: 0.8, attack: 0.76, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  mage: {
    base: `${IMG}/Players/Kerphaelle`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle3_extracted.png",
    walk: "Run_extracted.png",
    attack: "Attack1_extracted.png",
    cast: "Special1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.15, walk: 0.82, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  pixelle: {
    base: `${IMG}/Players/Askalor`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.9, run: 0.82, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  assassin: {
    base: `${IMG}/Players/Keenan`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle2.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.96, run: 0.86, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  duelist: {
    base: `${IMG}/Players/zarkael`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle3_extracted.png",
    walk: "Run_extracted.png",
    attack: "Attack1_extracted.png",
    cast: "Special1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.15, walk: 0.82, attack: 0.76, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  monk: {
    base: `${IMG}/Players/tatsuya`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.9, run: 0.82, attack: 0.78, cast: 0.88, hurt: 0.62, die: 0.95 }
  },
  support: {
    base: `${IMG}/Players/xelha`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle3_extracted.png",
    walk: "Run_extracted.png",
    attack: "Attack1_extracted.png",
    cast: "Special1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.15, walk: 0.82, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  scholar: {
    base: `${IMG}/Players/nalfein`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.9, run: 0.82, attack: 0.78, cast: 0.9, hurt: 0.62, die: 0.95 }
  },
  skeleton: {
    base: `${IMG}/Mobs/skeleton`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.2, walk: 0.96, run: 0.9, attack: 0.78, cast: 0.84, hurt: 0.62, die: 0.95 }
  },
  orc: {
    base: `${IMG}/Mobs/white_orc`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle_extracted.png",
    walk: "Walk_extracted.png",
    attack: "Attack1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.2, walk: 0.95, attack: 0.82, hurt: 0.7, die: 1.15 }
  },
  volter: {
    base: `${IMG}/Mobs/volter`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle.png",
    walk: "Walk.png",
    run: "Run.png",
    attack: "Attack1.png",
    cast: "CastSpell.png",
    hurt: "TakeDamage.png",
    die: "Die.png",
    durations: { idle: 1.15, walk: 0.94, run: 0.88, attack: 0.76, cast: 0.84, hurt: 0.62, die: 0.95 }
  },
  shaman: {
    base: `${IMG}/Mobs/shaman`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle_extracted.png",
    walk: "Walk_extracted.png",
    attack: "Attack1_extracted.png",
    hurt: "TakeDamage_extracted.png",
    die: "Die_extracted.png",
    durations: { idle: 1.15, walk: 0.9, attack: 0.78, hurt: 0.62, die: 0.95 }
  },
  shadow_orc: {
    base: `${IMG}/Mobs/shadow_orc`,
    cols: 15,
    rows: 4,
    facingRows: UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
    boardScale: UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
    idle: "Idle_extracted_noir.png",
    walk: "Walk_extracted_noir.png",
    attack: "Attack1_extracted_noir.png",
    cast: "Attack2_extracted_noir.png",
    hurt: "TakeDamage_extracted_noir.png",
    die: "Die_extracted_noir.png",
    durations: { idle: 1.15, walk: 0.86, attack: 0.78, cast: 0.82, hurt: 0.62, die: 0.95 }
  }
};

const ROLE_SIGNATURE_VFX_COLOR = {
  tank: "vert",
  warrior: "rouge",
  archer: "jaune",
  mage: "bleu",
  pixelle: "mauve",
  assassin: "mauve",
  duelist: "rouge",
  monk: "jaune",
  support: "vert",
  scholar: "bleu",
  skeleton: "rouge",
  orc: "jaune",
  volter: "jaune",
  shaman: "rouge",
  shadow_orc: "mauve",
};

const PICKUP_IMG = {
  bandage: `${IMG}/pickup_bandage.png`,
  orb_green: `${IMG}/pickup_orbe_green.png`,
  boots_speed: `${IMG}/pickup_boots_speed.png`,
  chroma_ring: `${IMG}/pickup_chroma_ring.png`,
  crevasse: `${IMG}/hazard_crevasse.png`,
  hint: `${IMG}/pickup_spawn_hint.png`
};

const ORDINALS = ["1er", "2e", "3e", "4e", "5e", "6e", "7e", "8e"];
const ASSET_VERSION = "2026-04-05-heroes-2";
const CHROMA_FACES = [1, 2, 3, 4, 5, 5];
const INIT_FACES = [1, 2, 3, 4, 5, 5];
const COMMON_OBJECT_TYPES = ["bandage", "orb_green"];
const LEGENDARY_OBJECT_TYPES = ["boots_speed", "chroma_ring"];
const OBJECT_SPAWN_WINDOW = { min: 2, max: 10 };
const LEGENDARY_SPAWN_CHANCE = 0.16;
const LEGENDARY_OBJECT_MAX_PER_TYPE = 2;

const BASE_INIT = {
  tank: 6,
  warrior: 7,
  archer: 9,
  mage: 8,
  pixelle: 8,
  assassin: 10,
  duelist: 10,
  monk: 9,
  support: 8,
  scholar: 8,
  skeleton: 8,
  orc: 5,
  volter: 9,
  shaman: 8,
  shadow_orc: 9
};

const FIXED_PM = {
  tank: 3,
  warrior: 5,
  archer: 4,
  mage: 4,
  pixelle: 3,
  assassin: 6,
  duelist: 5,
  monk: 5,
  support: 4,
  scholar: 4,
  skeleton: 5,
  orc: 4,
  volter: 4,
  shaman: 5,
  shadow_orc: 5
};

const CAST_SOUND_VARIANTS = {
  tank: [`${SND}/tank_00.wav`, `${SND}/tank_01.wav`, `${SND}/tank_02.wav`],
  warrior: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  archer: [`${SND}/archer_00.wav`, `${SND}/archer_01.wav`, `${SND}/archer_02.wav`],
  mage: [`${SND}/mage_00.wav`, `${SND}/mage_01.wav`, `${SND}/mage_02.wav`],
  pixelle: [`${SND}/mage_00.wav`, `${SND}/mage_01.wav`, `${SND}/mage_02.wav`],
  assassin: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  duelist: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  monk: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  support: [`${SND}/mage_00.wav`, `${SND}/mage_01.wav`, `${SND}/mage_02.wav`],
  scholar: [`${SND}/mage_00.wav`, `${SND}/mage_01.wav`, `${SND}/mage_02.wav`],
  skeleton: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  orc: [`${SND}/guerrier_00.wav`, `${SND}/guerrier_01.wav`, `${SND}/guerrier_02.wav`],
  volter: [`${SND}/archer_00.wav`, `${SND}/archer_01.wav`, `${SND}/archer_02.wav`],
  shaman: [`${SND}/mage_00.wav`, `${SND}/mage_01.wav`, `${SND}/mage_02.wav`],
  shadow_orc: [`${SND}/shadow_orc/1.wav`, `${SND}/shadow_orc/2.wav`, `${SND}/shadow_orc/3.wav`]
};

const FOOTSTEP_SOUNDS = [
  `${SND}/footstep_dirt_00.wav`,
  `${SND}/footstep_dirt_01.wav`,
  `${SND}/footstep_dirt_02.wav`,
  `${SND}/footstep_dirt_03.wav`,
  `${SND}/footstep_dirt_04.wav`
];

const SPELL_SOUND_BY_KEY = {
  shield_bash: `${SND}/tank_00.wav`,
  shieldwind: `${SND}/tank_01.wav`,
  shieldopath: `${SND}/tank_02.wav`,
  raillerie: `${SND}/tank_01.wav`,
  stiletto: `${SND}/guerrier_00.wav`,
  perilous_jump: `${SND}/guerrier_01.wav`,
  cleave: `${SND}/guerrier_02.wav`,
  jump: `${SND}/guerrier_01.wav`,
  quake: `${SND}/guerrier_02.wav`,
  achille: `${SND}/archer_00.wav`,
  precise_shot: `${SND}/archer_01.wav`,
  eagle_eye: `${SND}/archer_02.wav`,
  shot: `${SND}/archer_01.wav`,
  ice_bolt: `${SND}/mage_00.wav`,
  ice_glyph: `${SND}/mage_01.wav`,
  ice_glitch: `${SND}/mage_02.wav`,
  mob_fire_bolt: `${SND}/mage_00.wav`,
  mob_bushfire: `${SND}/mage_01.wav`,
  mob_bushstep: `${SND}/mage_02.wav`,
  violet_fire: `${SND}/mage_00.wav`,
  propagation: `${SND}/mage_01.wav`,
  fire_burst: `${SND}/mage_02.wav`,
  ice: `${SND}/mage_01.wav`,
  wave: `${SND}/mage_00.wav`,
  reconfig: `${SND}/mage_02.wav`,
  dashing_dance: `${SND}/guerrier_00.wav`,
  parry: `${SND}/guerrier_01.wav`,
  whirlwind: `${SND}/guerrier_02.wav`,
  dashing_strike: `${SND}/guerrier_00.wav`,
  insta_kick: `${SND}/guerrier_01.wav`,
  circle_kick: `${SND}/guerrier_02.wav`,
  bouncing_mana: `${SND}/mage_00.wav`,
  mana_spark: `${SND}/mage_01.wav`,
  manalgorithm: `${SND}/mage_02.wav`,
  curation_touch: `${SND}/mage_00.wav`,
  god_fear: `${SND}/mage_01.wav`,
  god_whisper: `${SND}/mage_02.wav`,
  crossdash: `${SND}/guerrier_00.wav`,
  sneak_attack: `${SND}/guerrier_01.wav`,
  stealth: `${SND}/mage_02.wav`,
  execute: `${SND}/guerrier_02.wav`
};

const ROLE_DEATH_SOUND = {
  default: `${SND}/death_00.wav`,
  shadow_orc: `${SND}/shadow_orc/die.wav`
};

const ROLE_HIT_SOUND = {
  shadow_orc: `${SND}/shadow_orc/hit.wav`
};

const MUSIC_TRACKS = [
  { id: "menu_intro", label: "Intro Penta", path: `${SND}/intropenta.mp3`, baseVolume: 0.14, loop: true, category: "menu" },
  { id: "combat_1", label: "Combat 1", path: `${SND}/combat1.mp3`, baseVolume: 0.12, loop: false, category: "combat" },
  { id: "combat_2", label: "Combat 2", path: `${SND}/combat2.mp3`, baseVolume: 0.12, loop: false, category: "combat" }
];

const MENU_MUSIC_ID = "menu_intro";
const COMBAT_MUSIC_IDS = MUSIC_TRACKS.filter((track) => track.category === "combat").map((track) => track.id);

const POKER_DMG = {
  Rien: 0,
  Paire: 5,
  "Double paire": 10,
  Brelan: 30,
  "Full House": 30,
  Suite: 30,
  "Carré": 40,
  PENTA: 50
};

const POKER_BONUS = {
  Rien: "Somme des 5 dés = dégâts de base",
  Paire: "Somme des 5 dés +5 dégâts",
  "Double paire": "Somme des 5 dés +10 dégâts",
  Brelan: "Somme des 5 dés +30 dégâts",
  "Full House": "Somme des 5 dés +30 dégâts, +1 PO",
  Suite: "Somme des 5 dés +30 dégâts",
  "Carré": "Somme des 5 dés +40 dégâts",
  PENTA: "Somme des 5 dés +50 dégâts, +1 PO"
};

const CHROMA_ROLE_INDEX = {
  tank: 0,
  warrior: 1,
  archer: 2,
  mage: 3,
  pixelle: 4,
  assassin: 4,
  duelist: 1,
  monk: 2,
  support: 0,
  scholar: 3,
  skeleton: 1,
  orc: 2,
  volter: 0,
  shaman: 1,
  shadow_orc: 4
};

const OMNI_MELEE_AUTO_ROLES = new Set(["tank", "warrior", "assassin", "duelist", "monk", "shadow_orc"]);
const DUELIST_FAMILY_ROLES = new Set(["duelist", "shadow_orc"]);

const ROLE_DATA = {
  tank: { name: "Rhyno", hp: 220, race: "Nain", colorHex: "#39d353", damageTakenMultiplier: 0.8 },
  warrior: { name: "Andglaad", hp: 180, race: "Humain", colorHex: "#ff5c5c" },
  archer: { name: "Reya", hp: 150, race: "Elfe", colorHex: "#ffd84d" },
  mage: { name: "Kerphaelle", hp: 155, race: "Humain", colorHex: "#59a6ff" },
  pixelle: { name: "Askalor", hp: 155, race: "Drow", colorHex: "#c56dff" },
  assassin: { name: "Keenan", hp: 160, race: "Felindrae", colorHex: "#b44fff" },
  duelist: { name: "Kerryan", hp: 165, race: "Felindrae", colorHex: "#ff8b6b" },
  monk: { name: "Tatsuya", hp: 170, race: "Humain", colorHex: "#ff8c48" },
  support: { name: "Xelha", hp: 145, race: "Elfe", colorHex: "#62d6aa" },
  scholar: { name: "Nalfein", hp: 150, race: "Humain", colorHex: "#71c6ff" },
  skeleton: { name: "Squelette", hp: 80, race: "Mort-vivant", colorHex: "#b54848", flavor: "Le Squelette harcèle la ligne et cherche les ouvertures avec des frappes sèches." },
  orc: { name: "Orc", hp: 120, race: "Orc", colorHex: "#4ca35f", flavor: "L'Orc blanc est le pilier défensif de son ordre." },
  volter: { name: "Volter", hp: 70, race: "Voltigeur", colorHex: "#d2ab38", flavor: "Volter frappe de loin et use sa proie avant que la meute n'avance." },
  shaman: { name: "Shaman", hp: 95, race: "Chamane", colorHex: "#b54848", spellCastCapPerTurn: 1, flavor: "Le Shaman embrase le terrain et force les héros à respecter ses zones de feu." },
  shadow_orc: { name: "Orc ombre", hp: 135, race: "Orc", colorHex: "#9d7cff", renderOpacity: 0.5, meleeEvadeChance: 0.5, flavor: "L'Orc ombre traverse les lignes dans une brume violette, frappe en dash et esquive au contact." }
};

const HERO_SPELLS = {
  tank: [
    { key: "shield_bash", name: "ShieldSwap", range: 2, damage: 18, target: "unit", usesPerTurn: 1, desc: "Projette la cible derriere Rhyno. Ennemi: dégâts +2 Taunt. Allié: bouclier égal au bonus poker." },
    { key: "shieldwind", name: "Shieldwind", range: 5, damage: 14, target: "enemy", usesPerTurn: 1, desc: "Attire de 2 cases, dégâts, +1 Taunt" },
    { key: "shieldopath", name: "Shieldopath", range: 1, damage: 0, target: "self-or-ally", usesPerTurn: 1, desc: "Bouclier sur soi et alliés adjacents, +2 PM tant que le bouclier tient" }
  ],
  warrior: [
    { key: "stiletto", name: "Stiletto", range: 2, damage: 18, target: "enemy", usesPerTurn: 1, desc: "Repousse 2 cases, collision = bouclier" },
    { key: "perilous_jump", name: "Saut Périlleux", range: 5, damage: 24, target: "jump", usesPerTurn: 1, desc: "Bond, frappe de zone et réoriente les cibles" },
    { key: "cleave", name: "Cleave", range: 1, damage: 18, target: "enemy", usesPerTurn: 1, desc: "Frappe principale + dégâts adjacents" }
  ],
  archer: [
    { key: "achille", name: "Tir d'Achille", range: 9, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Retire 1 PM, ou 2 en diagonale" },
    { key: "precise_shot", name: "Tir Précis", range: 12, minRange: 5, damage: 18, target: "enemy", usesPerTurn: 1, desc: "Applique Saignement selon le dé jaune" },
    { key: "eagle_eye", name: "Oeil d'Aigle", range: 0, damage: 0, target: "self", usesPerTurn: 1, desc: "Aura 3 tours : alliés +2 PO, repousse les ennemis proches" }
  ],
  mage: [
    { key: "ice_bolt", name: "Ice Bolt", range: 8, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Ligne droite uniquement. Frappe la cible et ses 2 latéraux, puis repousse la cible centrale" },
    { key: "ice_glyph", name: "Ice Glyph", range: 7, damage: 15, target: "cell", usesPerTurn: 1, desc: "Croix de glace, attire au centre et punit l'alignement" },
    { key: "ice_glitch", name: "Ice Glitch", range: 4, target: "explored-cell", damage: 0, usesPerTurn: 1, desc: "Téléporte sur une case déjà explorée pendant la run" }
  ],
  pixelle: [
    { key: "violet_fire", name: "Feu violet", range: 8, damage: 16, target: "cell", usesPerTurn: 1, desc: "Frappe en X de 1 case et applique un Poison selon le dé mauve" },
    { key: "propagation", name: "Propagation", range: 7, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Inflige les dégâts du lancer puis applique aussi Poison dans une zone à 3 cases autour de la cible" },
    { key: "fire_burst", name: "Explosion des feux", range: 0, target: "self", damage: 0, usesPerTurn: 1, cooldownTurns: 3, desc: "Sans ligne de vue : tous les ennemis empoisonnés subissent Poison x dé mauve, puis les Poisons sont consumés" }
  ],
  assassin: [
    { key: "crossdash", name: "Crossdash", range: 1, damage: 16, target: "diagonal-dash", usesPerTurn: 1, desc: "Dash diagonal, frappe la cible la moins protégée et empile le Poison" },
    { key: "sneak_attack", name: "Sneak Attack", range: 2, damage: 20, target: "enemy", usesPerTurn: 1, desc: "Dash vers la cible, burst de dos avec Poison" },
    { key: "stealth", name: "Furtivité", range: 0, damage: 0, target: "self", usesPerTurn: 1, desc: "Invisible 2 tours, +2 PM, sorts subis à 50%" }
  ],
  duelist: [
    { key: "dashing_dance", name: "Dashing Dance", range: 3, minRange: 1, damage: 16, target: "cell", usesPerTurn: 1, desc: "Dash de 1 à 3 cases en diagonale sans ligne de vue et frappe chaque ennemi sauté dans cette diagonale" },
    { key: "parry", name: "Parry", range: 0, damage: 0, target: "self", usesPerTurn: 1, desc: "Gagne 2 stacks de Parry : le premier coup est esquivé, le second est réduit de moitié et déclenche une riposte si la cible est à portée" },
    { key: "whirlwind", name: "Whirlwind", range: 0, damage: 14, target: "self", usesPerTurn: 1, desc: "Tournoie et frappe tous les ennemis à portée d'auto-attaque" }
  ],
  monk: [
    { key: "dashing_strike", name: "Dashing Strike", range: 4, damage: 18, target: "enemy", usesPerTurn: 1, desc: "Monocible. Tatsuya traverse la cible dans l'axe de l'attaque, sinon se place devant elle, puis inflige les dégâts" },
    { key: "insta_kick", name: "Insta Kick", range: 1, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Kick au corps à corps, repousse la cible de 3 cases" },
    { key: "circle_kick", name: "Circle Kick", range: 0, damage: 14, target: "self", usesPerTurn: 1, desc: "Survolez puis cliquez une direction adjacente pour frapper la ligne de 3 cases correspondante" }
  ],
  support: [
    { key: "curation_touch", name: "Curation Touch", range: 6, damage: 14, target: "unit", usesPerTurn: 1, desc: "0-6 PO. Soigne un allié du montant standard, ou frappe un ennemi" },
    { key: "god_fear", name: "God Fear", range: 6, minRange: 1, damage: 16, target: "unit", usesPerTurn: 1, desc: "1-6 PO. Repousse de 5. Ennemi : dégâts standards. Allié : pas de dégâts, il se soigne de la collision, et le collider ennemi subit les dégâts ou l'allié se soigne aussi" },
    { key: "god_whisper", name: "God Whisper", range: 6, minRange: 1, damage: 0, target: "unit", usesPerTurn: 1, desc: "1-6 PO. Ennemi : -1 PA au prochain tour. Allié : +1 PA au prochain tour" }
  ],
  scholar: [
    { key: "bouncing_mana", name: "Bouncing Mana", range: 8, damage: 16, target: "enemy", usesPerTurn: 1, desc: "0-8 PO. Frappe la cible puis propage les marques aux ennemis jusqu'à 2 relais, en utilisant aussi les alliés proches comme relais" },
    { key: "mana_spark", name: "Mana Spark", range: 8, minRange: 1, damage: 16, target: "cell", usesPerTurn: 1, desc: "Sort en ligne droite 1-8 PO. Frappe 3 cases dans l'axe et remet les marques touchées à 5 tours" },
    { key: "manalgorithm", name: "Manalgorithm", range: 8, minRange: 1, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Monocible. Si ce sort tue une unité marquée, tous les autres ennemis marqués subissent le bonus poker de Nalfein" }
  ]
};

const MOB_SPELLS = {
  skeleton: [{ key: "stiletto", name: "☠️ Balayage osseux", range: 1, damage: 12, target: "enemy", usesPerTurn: 2, desc: "Repousse 2 cases. Le squelette peut l'utiliser 2 fois par tour" }],
  orc: [{ key: "raillerie", name: "🛡️ Mur de guerre", range: 4, damage: 10, target: "enemy", usesPerTurn: 1, desc: "Attire sa cible et impose sa présence au front" }],
  volter: [{ key: "achille", name: "🏹 Trait de harcèlement", range: 7, damage: 10, target: "enemy", usesPerTurn: 2, desc: "Tir de pression à longue portée, 2 fois par tour" }],
  shaman: [
    { key: "mob_fire_bolt", name: "🔥 Braise hurlante", range: 8, damage: 16, target: "enemy", usesPerTurn: 1, desc: "Projette une braise en ligne, repousse sa cible ou lui brûle 1 PM" },
    { key: "mob_bushfire", name: "🔥 Feu de brousse", range: 7, damage: 15, target: "cell", usesPerTurn: 1, desc: "Croix de braises, attire au centre et punit l'alignement pendant 2 charges" },
    { key: "mob_bushstep", name: "♨️ Marche des braises", range: 4, target: "explored-cell", damage: 0, usesPerTurn: 1, desc: "Le shaman se consume et réapparaît sur une case déjà explorée" }
  ],
  shadow_orc: [
    { key: "crossdash", name: "🌑 Crossdash", range: 1, damage: 16, target: "diagonal-dash", usesPerTurn: 1, desc: "Dash diagonal, frappe la cible la moins protégée à portée et applique Poison" },
    { key: "sneak_attack", name: "🌑 Sneak Attack", range: 2, damage: 20, target: "enemy", usesPerTurn: 1, desc: "Dash vers la cible, burst renforcé dans le dos sur les cibles empoisonnées" }
  ]
};

const AUTO_ATTACKS = {
  tank: { key: "auto_tank", name: "Auto-attaque", range: 1, damage: 10, target: "enemy", desc: "Attaque de base de Rhyno au corps à corps et en diagonale", actionType: "auto" },
  warrior: { key: "auto_warrior", name: "Auto-attaque", range: 1, damage: 12, target: "enemy", desc: "Attaque de base d'Andglaad au corps à corps et en diagonale", actionType: "auto" },
  archer: { key: "auto_archer", name: "Auto-attaque", range: 8, damage: 12, target: "enemy", desc: "Attaque de base de Reya. Applique Saignement selon le dé jaune", actionType: "auto" },
  mage: { key: "auto_mage", name: "Auto-attaque", range: 5, damage: 11, target: "enemy", desc: "Attaque de base de Kerphaelle", actionType: "auto" },
  pixelle: { key: "auto_pixelle", name: "Auto-attaque", range: 7, damage: 11, target: "enemy", desc: "Attaque de base d'Askalor, applique Poison selon le dé mauve", actionType: "auto" },
  assassin: { key: "auto_assassin", name: "Auto-attaque", range: 1, damage: 11, target: "enemy", desc: "Attaque de base de Keenan au corps à corps et en diagonale", actionType: "auto" },
  duelist: { key: "auto_duelist", name: "Double estoc", range: 1, damage: 11, target: "enemy", desc: "Attaque de base de Kerryan au corps à corps et en diagonale. Dé rouge à 5: frappe 2 coups", actionType: "auto" },
  monk: { key: "auto_monk", name: "Auto-attaque", range: 1, damage: 11, target: "enemy", desc: "Attaque de base de Tatsuya au corps à corps et en diagonale", actionType: "auto" },
  support: { key: "auto_support", name: "Auto-attaque", range: 6, damage: 10, target: "enemy", desc: "Auto-attaque de Xelha", actionType: "auto" },
  scholar: { key: "auto_scholar", name: "Marque runique", range: 10, damage: 0, target: "enemy", desc: "AA de Nalfein. Applique des marques égales au dé bleu pour 5 tours; si le dé bleu vaut 5, inflige aussi les dégâts AA", actionType: "auto" },
  skeleton: { key: "auto_skeleton", name: "☠️ Fendoir d'os", range: 2, damage: 8, target: "enemy", desc: "Attaque de base du Squelette", actionType: "auto" },
  orc: { key: "auto_orc", name: "🪓 Brisecôte", range: 2, damage: 10, target: "enemy", desc: "Attaque de base de l'Orc", actionType: "auto" },
  volter: { key: "auto_volter", name: "🏹 Tir vif", range: 6, damage: 9, target: "enemy", desc: "Attaque de base de Volter", actionType: "auto" },
  shaman: { key: "auto_shaman", name: "🔥 Tison noir", range: 5, damage: 10, target: "enemy", desc: "Attaque de base du Shaman", actionType: "auto" },
  shadow_orc: { key: "auto_shadow_orc", name: "🌑 Lame d'ombre", range: 1, damage: 11, target: "enemy", desc: "Attaque de base de l'Orc ombre. Dé dominant à 5 : frappe 2 fois", actionType: "auto" }
};

Object.assign(window, {
  UI_CLASS_IMG,
  UI_CLASS_IMG_FALLBACK,
  UNIT_SPRITESHEET_FACING_ROWS_STANDARD,
  ISO_TILE_REMAP_FACTOR,
  TREE_PROP_EXTRA_DROP_PX,
  TREE_WIND_SWAY_PX_AT_BASE,
  TREE_WIND_CYCLE_S,
  UNIT_SPRITESHEET_BOARD_SCALE_LARGE,
  UNIT_DIE_ANIM_FALLBACK_MS,
  UNIT_DIE_HOLD_MS,
  UNIT_DIE_FADE_MS,
  FORCED_MOVE_EFFECT_DELAY_MS,
  NALFEIN_MARK_DURATION_TURNS,
  UNIT_SPRITESHEET_CONFIG,
  ROLE_SIGNATURE_VFX_COLOR,
  PICKUP_IMG,
  ORDINALS,
  ASSET_VERSION,
  CHROMA_FACES,
  INIT_FACES,
  COMMON_OBJECT_TYPES,
  LEGENDARY_OBJECT_TYPES,
  OBJECT_SPAWN_WINDOW,
  LEGENDARY_SPAWN_CHANCE,
  LEGENDARY_OBJECT_MAX_PER_TYPE,
  BASE_INIT,
  FIXED_PM,
  CAST_SOUND_VARIANTS,
  FOOTSTEP_SOUNDS,
  SPELL_SOUND_BY_KEY,
  ROLE_DEATH_SOUND,
  ROLE_HIT_SOUND,
  MUSIC_TRACKS,
  MENU_MUSIC_ID,
  COMBAT_MUSIC_IDS,
  POKER_DMG,
  POKER_BONUS,
  CHROMA_ROLE_INDEX,
  OMNI_MELEE_AUTO_ROLES,
  DUELIST_FAMILY_ROLES,
  ROLE_DATA,
  HERO_SPELLS,
  MOB_SPELLS,
  AUTO_ATTACKS
});
