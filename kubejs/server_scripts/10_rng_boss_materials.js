// ============================================================================
// 10_rng_boss_materials.js — Fair RNG Boss Materials + Bad-Luck Pity [v24.31.2]
// NeoForge 1.21.1 / KubeJS 2101.7.2 (Rhino-Safe & Full-Audit Verified)
//
// WHAT THIS DOES:
// - Keeps ALL 85 Boss Relics & ALL endgame gear 100% CRAFTABLE in JEI!
// - Makes ALL 5 Boss Currencies (Crimson Shard -> Sovereign Ember) RNG-based
//   with PERSISTENT PER-TIER BAD-LUCK PITY stored in `server.persistentData`
//   (survives death screens, respawns, logouts, /reload, and server restarts!).
// - Modded native boss drops (Cataclysm / Mowzie's / BOMD / Legendary Monsters /
//   Celestisynth / Born in Chaos / Iron's Spellbooks) roll at 65% (+Slayer Luck)
//   per item with +20% dry-kill pity so nobody gets repeatedly robbed.
// - Hardens 18 endgame boss-material craftables safely (verifies all ingredients
//   before replacing any recipe).
// - Anti-Softlock Boss Summoning Tokens (T2-T5 use previous-tier currency +
//   fair vanilla catalysts; NO Beacon required on T5!).
// - Includes `/bossrates` (shows YOUR live pity & exact next-kill %) and `/bosscheck`.
// ============================================================================

const BossMatBridge = (function() {
  try { if (typeof global !== 'undefined' && global.rpgBridge) return global.rpgBridge; } catch (e) {}
  try { if (typeof RpgBridge !== 'undefined' && RpgBridge != null) return RpgBridge; } catch (e) {}
  return {};
})();

BossMatBridge.rngBossMatsV29 = true;

let BossMatCompoundTag = null;
try { BossMatCompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag'); } catch (e) {}

// ============================================================================
// CONFIG — RNG DROP RATES + BAD-LUCK PITY (Tune cleanly in one place)
// ============================================================================
const BOSS_MAT_CFG = {
  // Modest luck scaling: /slayer Rank (+1.0%/rank, max +5% at Rank 5) & First Clear (+8%)
  // Both are HALVED on Tier 5 Sovereign Ember so OP relics & Keres stay earned!
  SLAYER_LUCK_PER_RANK: 0.010,
  FIRST_CLEAR_LUCK: 0.08,

  // Bad-Luck Pity step added to Primary Currency chance per consecutive dry kill of that tier
  // Resets to 0 as soon as that tier's currency drops!
  //   T1: 40% -> 58% -> 76% -> 94% -> 100% (Hard cap Kill #5)
  //   T2: 34% -> 51% -> 68% -> 85% -> 100% (Hard cap Kill #5)
  //   T3: 28% -> 44% -> 60% -> 76% -> 92% -> 100% (Hard cap Kill #6)
  //   T4: 22% -> 38% -> 54% -> 70% -> 86% -> 100% (Hard cap Kill #6)
  //   T5: 18% -> 33% -> 48% -> 63% -> 78% -> 93% -> 100% (Hard cap Kill #7)
  PITY_STEP_BY_TIER: { 1: 0.18, 2: 0.17, 3: 0.16, 4: 0.16, 5: 0.15 },

  // Modded native boss drop RNG (Cataclysm Ignitium/Cursium/Witherite/Void Core, Mowzie's, BOMD, etc.)
  // Vanilla Dragon Egg & Nether Star are NEVER stripped on legit kills.
  MODDED_GROUND_DROP_CHANCE: 0.65,
  MODDED_GROUND_PITY_STEP: 0.20, // +20% per dry modded-drop kill (hard guarantees drop by Kill #3!)

  // Guaranteed consolation XP bottles per boss tier (Skill XP is also awarded on legit kills)
  XP_BOTTLES: { 1: 4, 2: 8, 3: 14, 4: 22, 5: 32 },

  TIER_PRIMARY_ID: {
    1: 'kubejs:crimson_shard',
    2: 'kubejs:dread_sigil',
    3: 'kubejs:abyssal_core',
    4: 'kubejs:eclipse_heart',
    5: 'kubejs:sovereign_ember'
  },

  TIER_PRIMARY_NAME: {
    1: 'Crimson Shard',
    2: 'Dread Sigil',
    3: 'Abyssal Core',
    4: 'Eclipse Heart',
    5: 'Sovereign Ember'
  },

  // RNG Material Rolls per Boss Tier (per participating raider)
  TIER_ROLLS: {
    1: [
      { id: 'kubejs:crimson_shard', label: 'Crimson Shard', chance: 0.40, min: 1, max: 1, isPrimary: true, isMythic: false, currencyTier: 1 },
      { id: 'kubejs:crimson_shard', label: 'Bonus Crimson Shard', chance: 0.08, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 1 },
      { id: 'irons_spellbooks:arcane_essence', label: 'Arcane Essence', chance: 0.55, min: 2, max: 3, isPrimary: false, isMythic: false, currencyTier: 0 }
    ],
    2: [
      { id: 'kubejs:dread_sigil', label: 'Dread Sigil', chance: 0.34, min: 1, max: 1, isPrimary: true, isMythic: false, currencyTier: 2 },
      { id: 'kubejs:dread_sigil', label: 'Bonus Dread Sigil', chance: 0.06, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 2 },
      { id: 'kubejs:crimson_shard', label: 'Crimson Shard', chance: 0.38, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 1 },
      { id: 'irons_spellbooks:epic_ink', label: 'Epic Ink', chance: 0.30, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 }
    ],
    3: [
      { id: 'kubejs:abyssal_core', label: 'Abyssal Core', chance: 0.28, min: 1, max: 1, isPrimary: true, isMythic: false, currencyTier: 3 },
      { id: 'kubejs:abyssal_core', label: 'Bonus Abyssal Core', chance: 0.05, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 3 },
      { id: 'kubejs:dread_sigil', label: 'Dread Sigil', chance: 0.32, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 2 },
      { id: 'irons_spellbooks:epic_ink', label: 'Epic Ink', chance: 0.38, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 }
    ],
    4: [
      { id: 'kubejs:eclipse_heart', label: 'Eclipse Heart', chance: 0.22, min: 1, max: 1, isPrimary: true, isMythic: false, currencyTier: 4 },
      { id: 'kubejs:eclipse_heart', label: 'Bonus Eclipse Heart', chance: 0.04, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 4 },
      { id: 'kubejs:abyssal_core', label: 'Abyssal Core', chance: 0.38, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 3 },
      { id: 'minecraft:nether_star', label: 'Nether Star', chance: 0.28, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 },
      { id: 'irons_spellbooks:legendary_ink', label: 'Legendary Ink', chance: 0.24, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 },
      { id: 'create:precision_mechanism', label: 'Precision Mech', chance: 0.35, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 }
    ],
    5: [
      { id: 'kubejs:sovereign_ember', label: 'Sovereign Ember', chance: 0.18, min: 1, max: 1, isPrimary: true, isMythic: true, currencyTier: 5 },
      { id: 'kubejs:sovereign_ember', label: 'Bonus Sovereign Ember', chance: 0.03, min: 1, max: 1, isPrimary: false, isMythic: true, currencyTier: 5 },
      { id: 'kubejs:eclipse_heart', label: 'Eclipse Heart', chance: 0.34, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 4 },
      { id: 'kubejs:abyssal_core', label: 'Abyssal Core', chance: 0.42, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 3 },
      { id: 'minecraft:nether_star', label: 'Nether Star', chance: 0.40, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 },
      { id: 'irons_spellbooks:legendary_ink', label: 'Legendary Ink', chance: 0.35, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 },
      { id: 'create:precision_mechanism', label: 'Precision Mech', chance: 0.40, min: 1, max: 1, isPrimary: false, isMythic: false, currencyTier: 0 }
    ]
  }
};

// Mod namespaces whose native boss ground drops use RNG (vanilla Dragon Egg & Nether Star stay 100% on legit kills)
const RNG_MODDED_DROP_NAMESPACES = [
  'cataclysm:',
  'mowziesmobs:',
  'bosses_of_mass_destruction:',
  'legendary_monsters:',
  'celestisynth:',
  'born_in_chaos_v1:',
  'irons_spellbooks:'
];

let _relicRecipesFound = 0;
let _tokensRebalanced = 0;
let _recipesHardened = 0;
let _pityFallbackRam = {}; // Fallback only if server.persistentData unavailable
let _modDropKillSession = {}; // playerUid -> { tick, startPity, anyKept, missedApplied } (prevents per-stack pity inflation!)
let _bossMatStats = {
  killsRolled: 0,
  primaryHits: 0,
  primaryMisses: 0,
  pityTriggers: 0,
  mythicEmbers: 0,
  modDropsKept: 0,
  modDropsMissed: 0,
  modDropsBlocked: 0
};

// ============================================================================
// PERSISTENT BAD-LUCK PITY STORAGE (server.persistentData — survives death & restart!)
// ============================================================================
function getPityRoot(server) {
  if (server == null) return null;
  try {
    let sp = server.persistentData;
    if (sp != null) {
      if (!sp.contains('rpg_boss_pity_v1')) {
        if (BossMatCompoundTag != null) sp.put('rpg_boss_pity_v1', new BossMatCompoundTag());
        else sp.put('rpg_boss_pity_v1', {});
      }
      return sp.getCompound('rpg_boss_pity_v1');
    }
  } catch (e) {}
  return null;
}

function getPityCount(server, playerUid, slotKey) {
  let k = String(playerUid) + ':' + String(slotKey);
  try {
    let root = getPityRoot(server);
    if (root != null) return Math.max(0, Number(root.getInt(k)) || 0);
  } catch (e) {}
  return Math.max(0, Number(_pityFallbackRam[k]) || 0);
}

function setPityCount(server, playerUid, slotKey, val) {
  let k = String(playerUid) + ':' + String(slotKey);
  let safeVal = Math.max(0, Math.min(20, Math.floor(Number(val) || 0)));
  _pityFallbackRam[k] = safeVal;
  try {
    let root = getPityRoot(server);
    if (root != null) {
      root.putInt(k, safeVal);
      if (server != null && server.persistentData != null) server.persistentData.put('rpg_boss_pity_v1', root);
    }
  } catch (e) {}
}

function randIntInclusive(lo, hi) {
  if (hi <= lo) return lo;
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function getBossMatPlayerName(player) {
  if (player == null) return '';
  try {
    if (typeof player.getGameProfile === 'function') {
      let gp = player.getGameProfile();
      if (gp != null && typeof gp.getName === 'function') return String(gp.getName());
    }
  } catch (e) {}
  try { if (player.username) return String(player.username); } catch (e2) {}
  return '';
}

function isModdedBossDropId(itemIdLow) {
  let sid = String(itemIdLow || '').toLowerCase();
  if (!sid || sid === 'minecraft:dragon_egg' || sid === 'minecraft:nether_star') return false;
  for (let i = 0; i < RNG_MODDED_DROP_NAMESPACES.length; i++) {
    if (sid.startsWith(RNG_MODDED_DROP_NAMESPACES[i])) return true;
  }
  return false;
}

BossMatBridge.isModdedBossDropId = isModdedBossDropId;
BossMatBridge.recordBlockedModDrop = function() { _bossMatStats.modDropsBlocked++; };

// ============================================================================
// 1. SAFE RECIPE HARDENING & FAIR ANTI-SOFTLOCK BOSS TOKENS (ALL RELICS CRAFTABLE!)
// ============================================================================
ServerEvents.recipes(event => {
  _relicRecipesFound = 0;
  _tokensRebalanced = 0;
  _recipesHardened = 0;

  const has = id => {
    try { return typeof Item !== 'undefined' && typeof Item.exists === 'function' && Item.exists(id); } catch (e) { return false; }
  };

  // Safe replace: verifies output + ALL key ingredients exist BEFORE removing old recipe!
  const safeReplaceShaped = (out, pattern, key) => {
    try {
      if (!has(out)) return false;
      let ks = Object.keys(key);
      for (let i = 0; i < ks.length; i++) {
        let v = key[ks[i]];
        if (typeof v === 'string' && !v.startsWith('#') && !has(v)) return false;
      }
      event.remove({ output: out });
      event.shaped(out, pattern, key);
      return true;
    } catch (e) {
      console.error('[10_rng_boss_materials] safeReplaceShaped error for ' + out + ': ' + e);
      return false;
    }
  };

  // A) Count Boss Relic recipes safely in KubeJS 2101.7.2 (NEVER removes any!)
  try {
    event.forEachRecipe({ mod: 'rpg_pack' }, r => {
      try {
        let rid = typeof r.getId === 'function' ? String(r.getId()) : String(r.id || '');
        if (rid.startsWith('rpg_pack:relic_')) _relicRecipesFound++;
      } catch (er) {}
    });
  } catch (eScan) {}
  // Fallback if `{ mod: 'rpg_pack' }` filters by output item mod (`minecraft:enchanted_book`) instead of recipe namespace!
  if (_relicRecipesFound === 0) {
    try {
      event.forEachRecipe({}, r => {
        try {
          let rid = typeof r.getId === 'function' ? String(r.getId()) : String(r.id || '');
          if (rid.startsWith('rpg_pack:relic_')) _relicRecipesFound++;
        } catch (er2) {}
      });
    } catch (eScan2) {}
  }

  let mechOrNeth = has('create:precision_mechanism') ? 'create:precision_mechanism' : 'minecraft:netherite_ingot';

  // B) Harden Celestisynth Apex Weapons (Keres & Rainfall Serenity -> 2x Sovereign Ember + 2x Eclipse Heart + 2x Abyssal Core)
  const celestiApex = ['celestisynth:keres', 'celestisynth:rainfall_serenity'];
  for (let i = 0; i < celestiApex.length; i++) {
    if (safeReplaceShaped(celestiApex[i], [
      'ESE',
      'PNP',
      'ASA'
    ], {
      E: 'kubejs:eclipse_heart',
      S: 'kubejs:sovereign_ember',
      P: mechOrNeth,
      N: 'minecraft:netherite_ingot',
      A: 'kubejs:abyssal_core'
    })) _recipesHardened++;
  }

  // C) Harden Celestisynth High Weapons (1x Eclipse Heart + 2x Abyssal Core + 2x Dread Sigil)
  const celestiHigh = [
    ['celestisynth:solaris', 'minecraft:blaze_rod'],
    ['celestisynth:breezebreaker', 'minecraft:phantom_membrane'],
    ['celestisynth:poltergeist', 'minecraft:wither_skeleton_skull'],
    ['celestisynth:frostbound', 'minecraft:blue_ice'],
    ['celestisynth:aquaflora', 'minecraft:heart_of_the_sea'],
    ['celestisynth:crescentia', 'minecraft:shield']
  ];
  for (let i = 0; i < celestiHigh.length; i++) {
    let wid = celestiHigh[i][0], cat = celestiHigh[i][1];
    if (safeReplaceShaped(wid, [
      'AEA',
      'PNP',
      'SCS'
    ], {
      A: 'kubejs:abyssal_core',
      E: 'kubejs:eclipse_heart',
      P: mechOrNeth,
      N: 'minecraft:netherite_ingot',
      S: 'kubejs:dread_sigil',
      C: has(cat) ? cat : 'minecraft:amethyst_cluster'
    })) _recipesHardened++;
  }

  // D) Harden Scorched Guns Apex Firearms (1x Eclipse Heart + 2x Abyssal Core + 2x Dread Sigil)
  const apexGuns = [
    ['scguns:gauss_rifle', 'minecraft:lightning_rod'],
    ['scguns:jackhammer', 'minecraft:blaze_powder'],
    ['scguns:dozier_rl', 'minecraft:tnt'],
    ['scguns:plasgun', 'minecraft:beacon'],
    ['scguns:astella', 'minecraft:ender_eye'],
    ['scguns:lockewood', 'minecraft:spyglass'],
    ['scguns:rocket_rifle', 'minecraft:fire_charge'],
    ['scguns:laser_musket', 'minecraft:amethyst_block']
  ];
  for (let i = 0; i < apexGuns.length; i++) {
    let gid = apexGuns[i][0], cat = apexGuns[i][1];
    if (safeReplaceShaped(gid, [
      'AEA',
      'PNP',
      'SCS'
    ], {
      A: 'kubejs:abyssal_core',
      E: 'kubejs:eclipse_heart',
      P: mechOrNeth,
      N: 'minecraft:netherite_ingot',
      S: 'kubejs:dread_sigil',
      C: has(cat) ? cat : 'minecraft:redstone_block'
    })) _recipesHardened++;
  }

  // E) Harden Legendary Ink & Bloodmoon Mask
  if (safeReplaceShaped('irons_spellbooks:legendary_ink', [
    'EAE',
    'CIC',
    'HNH'
  ], {
    E: 'minecraft:echo_shard',
    A: 'kubejs:abyssal_core',
    C: 'minecraft:amethyst_cluster',
    I: 'irons_spellbooks:epic_ink',
    H: 'kubejs:eclipse_heart',
    N: 'minecraft:nether_star'
  })) _recipesHardened++;

  if (safeReplaceShaped('kubejs:bloodmoon_mask', [
    'ENE',
    'CMC',
    'NHN'
  ], {
    E: 'minecraft:echo_shard',
    N: 'minecraft:netherite_ingot',
    C: 'kubejs:abyssal_core',
    M: 'kubejs:phantom_mask',
    H: 'kubejs:eclipse_heart'
  })) _recipesHardened++;

  // F) Fair Anti-Softlock Boss Summoning Tokens (T2-T5 use previous-tier currency + balanced catalysts; NO Beacon on T5!)
  if (safeReplaceShaped('kubejs:boss_token_t2', [
    'DTD',
    'LML',
    'DTD'
  ], {
    D: 'minecraft:diamond',
    T: 'kubejs:crimson_shard',
    L: 'minecraft:echo_shard',
    M: 'minecraft:netherite_scrap'
  })) _tokensRebalanced++;

  if (safeReplaceShaped('kubejs:boss_token_t3', [
    'ETE',
    'SWS',
    'ETE'
  ], {
    E: 'minecraft:echo_shard',
    T: 'kubejs:dread_sigil',
    S: 'minecraft:netherite_scrap',
    W: 'minecraft:wither_skeleton_skull'
  })) _tokensRebalanced++;

  if (safeReplaceShaped('kubejs:boss_token_t4', [
    'ETE',
    'NMN',
    'ESE'
  ], {
    E: 'minecraft:echo_shard',
    T: 'kubejs:abyssal_core',
    N: 'minecraft:netherite_ingot',
    M: 'minecraft:totem_of_undying',
    S: 'minecraft:nether_star'
  })) _tokensRebalanced++;

  if (safeReplaceShaped('kubejs:boss_token_t5', [
    'NTN',
    'SMS',
    'ETE'
  ], {
    N: 'minecraft:netherite_ingot',
    T: 'kubejs:eclipse_heart',
    S: 'minecraft:nether_star',
    M: 'minecraft:totem_of_undying',
    E: 'minecraft:echo_shard'
  })) _tokensRebalanced++;

  console.info(
    '[10_rng_boss_materials] Ready: ' + _relicRecipesFound +
    ' craftable Relic recipes intact | ' + _recipesHardened +
    ' endgame craftables hardened | ' + _tokensRebalanced + '/4 Fair Anti-Softlock Boss Tokens updated.'
  );
});

// ============================================================================
// 2. PERSONAL RNG BOSS MATERIAL ROLLER + PERSISTENT BAD-LUCK PITY
// ============================================================================
BossMatBridge.rollRngBossMaterials = function(player, bossTier, bossName, slayerRank, isFirstClear, uniqCount, givePersonalLootFn) {
  try {
    if (player == null || player.level == null || typeof givePersonalLootFn !== 'function') return false;
    _bossMatStats.killsRolled++;

    let srv = player.level.server;
    let puid = String(player.uuid);
    let rank = Math.min(5, Math.max(0, Number(slayerRank) || 0));
    let baseLuck = (rank * BOSS_MAT_CFG.SLAYER_LUCK_PER_RANK) + (isFirstClear ? BOSS_MAT_CFG.FIRST_CLEAR_LUCK : 0.0);

    let xpBottles = BOSS_MAT_CFG.XP_BOTTLES[bossTier] || 4;
    let totalsById = {};
    let labelsById = {};
    let orderIds = [];

    if (givePersonalLootFn(player, 'minecraft:experience_bottle', xpBottles)) {
      totalsById['minecraft:experience_bottle'] = xpBottles;
      labelsById['minecraft:experience_bottle'] = 'XP Bottle';
      orderIds.push('minecraft:experience_bottle');
    }

    let pityKey = 't' + bossTier;
    let curPity = getPityCount(srv, puid, pityKey);
    let pityStep = BOSS_MAT_CFG.PITY_STEP_BY_TIER[bossTier] || 0.15;
    let pityBonus = curPity * pityStep;

    let rolls = BOSS_MAT_CFG.TIER_ROLLS[bossTier] || BOSS_MAT_CFG.TIER_ROLLS[1];
    let primaryGot = false;
    let primaryWasHardPity = false;
    let primaryBaseChance = 0.25;
    let primaryName = BOSS_MAT_CFG.TIER_PRIMARY_NAME[bossTier] || 'Boss Material';
    let gotMythicEmber = false;

    for (let i = 0; i < rolls.length; i++) {
      let r = rolls[i];
      let luckAdd = r.isMythic ? (baseLuck * 0.5) : baseLuck;
      let effChance = 0.0;

      if (r.isPrimary) {
        primaryBaseChance = r.chance;
        primaryName = r.label;
        // Primary currency roll uses full Bad-Luck Pity and caps at 1.00 (100% hard guarantee!)
        effChance = Math.min(1.00, r.chance + luckAdd + pityBonus);
      } else {
        effChance = Math.min(0.85, r.chance + luckAdd);
      }

      if (Math.random() < effChance) {
        let qty = randIntInclusive(r.min, r.max);
        if (givePersonalLootFn(player, r.id, qty)) {
          if (r.isPrimary || (r.currencyTier && r.currencyTier === bossTier)) {
            primaryGot = true;
            if (r.isPrimary && effChance >= 0.999 && curPity > 0) primaryWasHardPity = true;
          }
          if (r.isMythic) {
            gotMythicEmber = true;
            _bossMatStats.mythicEmbers += qty;
          }
          // Reset a LOWER tier's pity if it dropped as a secondary currency (same tier handled cleanly below!)
          if (r.currencyTier && r.currencyTier >= 1 && r.currencyTier < bossTier) {
            setPityCount(srv, puid, 't' + r.currencyTier, 0);
          }
          if (!totalsById[r.id]) {
            totalsById[r.id] = 0;
            labelsById[r.id] = r.label.replace(/^Bonus\s+/, '');
            orderIds.push(r.id);
          }
          totalsById[r.id] += qty;
        }
      }
    }

    // Update persistent Bad-Luck Pity for this boss tier
    if (primaryGot) {
      _bossMatStats.primaryHits++;
      if (curPity > 0) _bossMatStats.pityTriggers++;
      setPityCount(srv, puid, pityKey, 0);
    } else {
      _bossMatStats.primaryMisses++;
      setPityCount(srv, puid, pityKey, curPity + 1);
    }

    let summary = [];
    for (let j = 0; j < orderIds.length; j++) {
      let id = orderIds[j];
      summary.push(totalsById[id] + 'x ' + labelsById[id]);
    }

    if (typeof BossMatBridge.playFxSound === 'function') {
      BossMatBridge.playFxSound(
        player.level, player.x, player.y, player.z,
        gotMythicEmber ? 'minecraft:ui.toast.challenge_complete' : 'minecraft:entity.player.levelup',
        0.75, gotMythicEmber ? 1.15 : 1.25
      );
    }

    player.tell(
      Text.gold('[BOSS MATERIAL RNG] ')
        .append(Text.white('Teleported into your inventory: '))
        .append(Text.yellow(summary.join(', ')))
        .append(Text.gray(' (Craft Boss Relics & Endgame Gear in JEI!)'))
    );

    if (primaryGot && primaryWasHardPity) {
      player.tell(Text.gold('[BAD-LUCK PITY TRIGGERED!] ').append(Text.white('Guaranteed ' + primaryName + ' earned — Tier ' + bossTier + ' pity reset!')));
    } else if (!primaryGot) {
      let nextDry = curPity + 1;
      let rankLuckOnly = rank * BOSS_MAT_CFG.SLAYER_LUCK_PER_RANK * (bossTier >= 5 ? 0.5 : 1.0);
      let nextPct = Math.min(100, Math.round((primaryBaseChance + rankLuckOnly + nextDry * pityStep) * 100));
      player.tell(
        Text.darkGray('[Boss RNG] ' + bossName + ' did not drop ' + primaryName + ' — ')
          .append(Text.aqua('Pity ' + nextDry + ' armed (Next T' + bossTier + ' roll: ' + nextPct + '%!)'))
      );
    }

    if (isFirstClear) {
      player.tell(
        Text.aqua('[FIRST-CLEAR LUCK!] ')
          .append(Text.white('First time defeating ' + bossName + ' (' + uniqCount + ' Unique Bosses) -> +8% Material Luck (+4% Ember) applied! Run /slayer to track.'))
      );
    }

    if (gotMythicEmber && srv != null) {
      let masked = false;
      try { if (typeof BossMatBridge.isMasked === 'function' && BossMatBridge.isMasked(player)) masked = true; } catch (em) {}
      let pComp = masked
        ? Text.darkGray('||| ').append(Text.darkRed('Unknown Assassin')).append(Text.darkGray(' |||'))
        : Text.yellow(getBossMatPlayerName(player) || 'A raider');
      srv.tell(
        Text.gold('★ [RARE BOSS DROP] ')
          .append(pComp)
          .append(Text.gray(' pulled '))
          .append(Text.gold(totalsById['kubejs:sovereign_ember'] + 'x Sovereign Ember'))
          .append(Text.gray(' from ' + bossName + '!'))
      );
    }
    return true;
  } catch (err) {
    console.error('[10_rng_boss_materials] rollRngBossMaterials error: ' + err);
    return false;
  }
};

// ============================================================================
// 3. MODDED NATIVE BOSS DROP RNG FILTER (65% + Slayer Luck + 20% Dry-Kill Pity!)
// ============================================================================
BossMatBridge.filterRngModdedBossDrop = function(player, stack, itemIdLow) {
  try {
    if (stack == null || stack.isEmpty()) return { keepStack: null, keptCount: 0, missedCount: 0 };
    let sid = String(itemIdLow || '').toLowerCase();

    if (!isModdedBossDropId(sid)) {
      let c1 = typeof stack.getCount === 'function' ? (Number(stack.getCount()) || 1) : (Number(stack.count) || 1);
      return { keepStack: stack, keptCount: c1, missedCount: 0 };
    }

    let srv = (player != null && player.level != null) ? player.level.server : null;
    let puid = player != null ? String(player.uuid) : '';
    let rank = 0;
    try { if (player != null) rank = Number(player.persistentData.getInt('rpg_slayer_rank')) || 0; } catch (e) {}
    let curTick = 0;
    try {
      if (player != null && player.level != null) {
        curTick = typeof player.level.getGameTime === 'function' ? (Number(player.level.getGameTime()) || 0) : (Number(player.level.time) || 0);
      }
    } catch (et) {}

    // Group all modded drop stacks from the SAME boss kill so every stack shares the same pity & pity changes AT MOST ONCE per kill!
    let sess = puid ? _modDropKillSession[puid] : null;
    if (!sess || sess.tick !== curTick) {
      let basePity = (srv != null && puid) ? getPityCount(srv, puid, 'mod') : 0;
      sess = { tick: curTick, startPity: basePity, anyKept: false, missedApplied: false };
      if (puid) {
        if (Object.keys(_modDropKillSession).length > 80) _modDropKillSession = {};
        _modDropKillSession[puid] = sess;
      }
    }
    let modPity = sess.startPity;
    let chance = Math.min(1.00,
      BOSS_MAT_CFG.MODDED_GROUND_DROP_CHANCE +
      Math.min(5, Math.max(0, rank)) * BOSS_MAT_CFG.SLAYER_LUCK_PER_RANK +
      modPity * BOSS_MAT_CFG.MODDED_GROUND_PITY_STEP
    );

    let origCount = typeof stack.getCount === 'function' ? (Number(stack.getCount()) || 1) : (Number(stack.count) || 1);
    let kept = 0;
    for (let k = 0; k < origCount; k++) {
      if (Math.random() < chance) kept++;
    }
    let missed = origCount - kept;
    _bossMatStats.modDropsKept += kept;
    _bossMatStats.modDropsMissed += missed;

    if (srv != null && puid) {
      if (kept > 0) {
        sess.anyKept = true;
        setPityCount(srv, puid, 'mod', 0);
      } else if (!sess.anyKept && !sess.missedApplied) {
        sess.missedApplied = true;
        setPityCount(srv, puid, 'mod', sess.startPity + 1);
      }
    }

    if (kept <= 0) {
      return { keepStack: null, keptCount: 0, missedCount: missed };
    }
    let copy = typeof stack.copy === 'function' ? stack.copy() : stack;
    try {
      if (typeof copy.setCount === 'function') copy.setCount(kept);
      else copy.count = kept;
    } catch (ec) {}
    return { keepStack: copy, keptCount: kept, missedCount: missed };
  } catch (err) {
    console.error('[10_rng_boss_materials] filterRngModdedBossDrop error: ' + err);
    return { keepStack: stack, keptCount: 1, missedCount: 0 };
  }
};

// ============================================================================
// 4. PLAYER & ADMIN COMMANDS: /bossrates & /bosscheck
// ============================================================================
ServerEvents.commandRegistry(event => {
  const Commands = event.commands;

  event.register(Commands.literal('bossrates').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    let srv = p.level.server;
    let puid = String(p.uuid);
    let rank = 0;
    try { rank = Number(p.persistentData.getInt('rpg_slayer_rank')) || 0; } catch (e) {}
    let rankBonus = Math.min(5, Math.max(0, rank)) * BOSS_MAT_CFG.SLAYER_LUCK_PER_RANK;
    let luckPct = (rankBonus * 100).toFixed(1);

    function liveTierStr(t, base, step, name, isT5) {
      let dry = getPityCount(srv, puid, 't' + t);
      let rAdd = isT5 ? (rankBonus * 0.5) : rankBonus;
      let eff = Math.min(100, Math.round((base + rAdd + dry * step) * 100));
      let pTag = dry > 0 ? (' §a[Pity ' + dry + ': ' + eff + '% next!]') : (' §7(+' + Math.round(step * 100) + '%/dry)');
      return Math.round(base * 100) + '% ' + name + pTag;
    }

    let modDry = getPityCount(srv, puid, 'mod');
    let modLive = Math.min(100, Math.round((BOSS_MAT_CFG.MODDED_GROUND_DROP_CHANCE + rankBonus + modDry * BOSS_MAT_CFG.MODDED_GROUND_PITY_STEP) * 100));

    p.tell(Text.gold('========= [RNG Boss Materials + Bad-Luck Pity] ========='));
    p.tell(Text.gray('All 85 Boss Relics & Endgame Gear craft in JEI — dry kills build permanent Pity!'));
    p.tell(Text.white('• Your Slayer Luck: ').append(Text.green('+' + luckPct + '% (Rank ' + rank + ', half on Ember)'))
      .append(Text.gray(' | First-Clear: +8%')));
    p.tell(Text.white('• T1 Boss: ').append(Text.of('§a' + liveTierStr(1, 0.40, 0.18, 'Crimson Shard', false))));
    p.tell(Text.white('• T2 Boss: ').append(Text.of('§b' + liveTierStr(2, 0.34, 0.17, 'Dread Sigil', false))));
    p.tell(Text.white('• T3 Boss: ').append(Text.of('§9' + liveTierStr(3, 0.28, 0.16, 'Abyssal Core', false))));
    p.tell(Text.white('• T4 Boss: ').append(Text.of('§5' + liveTierStr(4, 0.22, 0.16, 'Eclipse Heart', false))));
    p.tell(Text.white('• T5 Boss: ').append(Text.of('§6' + liveTierStr(5, 0.18, 0.15, 'Sovereign Ember', true))));
    p.tell(Text.white('• Modded Boss Drops (Cataclysm/Mowzie/BOMD): ').append(Text.yellow(modLive + '% per item'))
      .append(Text.gray(modDry > 0 ? ' [Pity ' + modDry + ' active]' : ' (+20% if dry)')));
    p.tell(Text.gray('• Anti-Softlock Boss Tokens (T2-T5) only cost previous-tier materials!'));
    p.tell(Text.gold('========================================================'));
    return 1;
  }));

  event.register(Commands.literal('bosscheck').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    let hooked02 = Boolean(BossMatBridge.bossLoot02Patched);
    let modHook02 = Boolean(BossMatBridge.bossModDrops02Patched);
    let persistOk = getPityRoot(p.level.server) != null;

    p.tell(Text.gold('========= [RNG Boss Materials v24.31.2 Self-Check] ========='));
    p.tell(Text.white('• 02<->10 Boss Loot Hooks: ').append((hooked02 && modHook02)
      ? Text.green('OK (CurrencyRNG=' + hooked02 + ', ModDropRNG=' + modHook02 + ')')
      : Text.red('NOT PATCHED! Run INSTALL_NOTE1_WINDOWS.bat or apply_note1_patches.py!')));
    p.tell(Text.white('• Persistent Bad-Luck Pity: ').append(persistOk
      ? Text.green('OK (server.persistentData — survives death & restarts)')
      : Text.yellow('RAM Fallback')));
    p.tell(Text.white('• Craftable Boss Relics in JEI: ').append(_relicRecipesFound > 0
      ? Text.green(_relicRecipesFound + ' INTACT (all craftable!)')
      : Text.red('0 FOUND — make sure old 10_rng_relic_drops.js is removed!')));
    p.tell(Text.white('• Recipes Updated: ').append(Text.yellow('Hardened Endgame=' + _recipesHardened + ' | Fair Tokens=' + _tokensRebalanced + '/4')));
    p.tell(Text.white('• Live RNG Counters: ').append(Text.aqua(
      'Kills=' + _bossMatStats.killsRolled +
      ' Hit=' + _bossMatStats.primaryHits +
      ' Miss=' + _bossMatStats.primaryMisses +
      ' PitySaves=' + _bossMatStats.pityTriggers +
      ' Embers=' + _bossMatStats.mythicEmbers
    )));
    p.tell(Text.white('• Modded Boss Drops: ').append(Text.yellow(
      'Kept=' + _bossMatStats.modDropsKept +
      ' | Missed=' + _bossMatStats.modDropsMissed +
      ' | Locked=' + _bossMatStats.modDropsBlocked
    )));
    p.tell(Text.gold('============================================================'));
    return 1;
  }));
});
