var RpgBridge = (typeof global !== 'undefined' && global.rpgBridge)
  ? global.rpgBridge
  : (typeof RpgBridge !== 'undefined' ? RpgBridge : {
      isRegisteredBoss: null,
      getPlayerEnch: null,
      getMaskType: null,
      isMasked: null,
      getPlayerDamageShare: null,
      isFarmThrottled: null,
      inSplashBurst: false
    });

// ============================================================================
// 02_boss_scaling_and_loot.js — Blood Moon 5-Tier Boss Scaling & Anti-Farm [v18.2 Anti-Cheese Boss Integrity + 35 Relics]
// - Rebalanced Boss XP curve for v17.0 long-term progression (low T1/T2, big T3-T5!)
// - Anti-Boss-Farm Diminishing Returns: killing the exact same boss type again
//   within 30 minutes awards 40% Skill XP (encourages climbing the boss ladder!)
// - Nearest-player fallback on hazardous drop spots (Ignis/Dragon/Lava Eater)
// ============================================================================

const BossIncomingDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent');
const LivingDamagePostEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post');
const BossBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const BossResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
const BossFTBTeamsAPI = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI');
const BossLivingEntity = Java.loadClass('net.minecraft.world.entity.LivingEntity');
const BossAABB = Java.loadClass('net.minecraft.world.phys.AABB');
const BossBlockPos = Java.loadClass('net.minecraft.core.BlockPos');
let BossLivingDropsEvent = null;
try { BossLivingDropsEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDropsEvent'); } catch (e) {}

let _bossFarmHistory = {}; // playerUuid:bossType -> lastKillTick (36000 ticks = 30 min)
let _globalBossFarmHistory = {}; // dim:bossType -> lastKillTick
let _lastBossDropRecipient = {}; // bossUuid -> { playerUid, cheesed, bossName, tick }
let _pendingBossLoot = {};       // playerUid -> [ItemStack, ...] (delivered on respawn if player died mid-boss!)
let _pendingLootTick = 0;

const BOSS_TIERS = {
  'minecraft:elder_guardian': { tier: 1, hpMult: 2.3, dmgMult: 1.24, armorBonus: 5, name: 'Elder Guardian' },
  'mowziesmobs:ferrous_wroughtnaut': { tier: 1, hpMult: 2.5, dmgMult: 1.26, armorBonus: 5, name: 'Ferrous Wroughtnaut' },
  'mowziesmobs:umvuthi': { tier: 1, hpMult: 2.5, dmgMult: 1.26, armorBonus: 5, name: 'Umvuthi, the Sunbird' },
  'mowziesmobs:frostmaw': { tier: 1, hpMult: 2.8, dmgMult: 1.28, armorBonus: 6, name: 'Frostmaw' },
  'bosses_of_mass_destruction:void_blossom': { tier: 1, hpMult: 2.5, dmgMult: 1.26, armorBonus: 5, name: 'Void Blossom' },
  'born_in_chaos_v1:sir_pumpkinhead': { tier: 1, hpMult: 2.5, dmgMult: 1.26, armorBonus: 5, name: 'Sir Pumpkinhead' },
  'born_in_chaos_v1:lord_pumpkinhead': { tier: 1, hpMult: 2.9, dmgMult: 1.30, armorBonus: 6, name: 'Lord Pumpkinhead' },

  'bosses_of_mass_destruction:lich': { tier: 2, hpMult: 4.5, dmgMult: 1.40, armorBonus: 9, name: 'Night Lich' },
  'bosses_of_mass_destruction:gauntlet': { tier: 2, hpMult: 4.8, dmgMult: 1.42, armorBonus: 10, name: 'Nether Gauntlet' },
  'bosses_of_mass_destruction:obsidilith': { tier: 2, hpMult: 5.2, dmgMult: 1.46, armorBonus: 11, name: 'Obsidilith' },
  'irons_spellbooks:dead_king': { tier: 2, hpMult: 4.8, dmgMult: 1.44, armorBonus: 10, name: 'Dead King' },
  'legendary_monsters:frostbitten_golem': { tier: 2, hpMult: 4.2, dmgMult: 1.38, armorBonus: 9, name: 'Frostbitten Golem' },
  'legendary_monsters:overgrown_colossus': { tier: 2, hpMult: 4.2, dmgMult: 1.38, armorBonus: 9, name: 'Overgrown Colossus' },
  'legendary_monsters:cloud_golem': { tier: 2, hpMult: 4.6, dmgMult: 1.40, armorBonus: 10, name: 'Cloud Golem' },
  'legendary_monsters:shulker_mimic': { tier: 2, hpMult: 4.8, dmgMult: 1.42, armorBonus: 10, name: 'Shulker Mimic' },

  'minecraft:wither': { tier: 3, hpMult: 6.5, dmgMult: 1.54, armorBonus: 12, name: 'The Wither' },
  'minecraft:ender_dragon': { tier: 3, hpMult: 6.8, dmgMult: 1.56, armorBonus: 12, name: 'Ender Dragon' },
  'minecraft:warden': { tier: 3, hpMult: 4.8, dmgMult: 1.38, armorBonus: 12, name: 'The Warden' },
  'celestisynth:traverser': { tier: 3, hpMult: 7.0, dmgMult: 1.58, armorBonus: 13, name: 'The Traverser' },
  'legendary_monsters:ancient_guardian': { tier: 3, hpMult: 7.2, dmgMult: 1.58, armorBonus: 13, name: 'Ancient Guardian' },
  'legendary_monsters:lava_eater': { tier: 3, hpMult: 7.2, dmgMult: 1.58, armorBonus: 13, name: 'Lava Eater' },
  'legendary_monsters:withered_abomination': { tier: 3, hpMult: 7.4, dmgMult: 1.60, armorBonus: 14, name: 'Withered Abomination' },
  'legendary_monsters:posessed_paladin': { tier: 3, hpMult: 7.4, dmgMult: 1.60, armorBonus: 14, name: 'Possessed Paladin' },
  'legendary_monsters:possessed_paladin': { tier: 3, hpMult: 7.4, dmgMult: 1.60, armorBonus: 14, name: 'Possessed Paladin' },
  'legendary_monsters:dune_sentinel': { tier: 3, hpMult: 7.4, dmgMult: 1.60, armorBonus: 14, name: 'Dune Sentinel' },
  'legendary_monsters:the_obliterator': { tier: 3, hpMult: 7.8, dmgMult: 1.64, armorBonus: 14, name: 'The Obliterator' },
  'cataclysm:netherite_monstrosity': { tier: 3, hpMult: 7.5, dmgMult: 1.62, armorBonus: 14, name: 'Netherite Monstrosity' },
  'cataclysm:ender_guardian': { tier: 3, hpMult: 7.5, dmgMult: 1.62, armorBonus: 14, name: 'Ender Guardian' },

  'cataclysm:the_harbinger': { tier: 4, hpMult: 9.0, dmgMult: 1.72, armorBonus: 15, name: 'The Harbinger' },
  'cataclysm:ancient_remnant': { tier: 4, hpMult: 9.5, dmgMult: 1.76, armorBonus: 15, name: 'Ancient Remnant' },
  'cataclysm:maledictus': { tier: 4, hpMult: 10.0, dmgMult: 1.80, armorBonus: 16, name: 'Maledictus' },
  'cataclysm:scylla': { tier: 4, hpMult: 10.5, dmgMult: 1.84, armorBonus: 16, name: 'Scylla' },

  'cataclysm:the_leviathan': { tier: 5, hpMult: 11.5, dmgMult: 1.92, armorBonus: 18, name: 'The Leviathan' },
  'cataclysm:ignis': { tier: 5, hpMult: 12.5, dmgMult: 2.00, armorBonus: 20, name: 'Ignis' }
};

RpgBridge.rngBossMatsV29 = false; // [v24.31.2] Reset before 10_rng_boss_materials.js loads
RpgBridge.bossLoot02Patched = true;
RpgBridge.bossModDrops02Patched = true;
RpgBridge.isRegisteredBoss = function(typeStr) {
  return Boolean(typeStr && BOSS_TIERS[String(typeStr)]);
};

// [v24.1] All 85 Boss Relics are crafted via JEI recipes using 5-Tier Boss Currencies (zero RNG relic pools)

const OATH_FOCUS_MAP = [
  ['oath_warrior', 'focus_warrior'], ['oath_tank', 'focus_tank'], ['oath_mage', 'focus_mage'],
  ['oath_archer', 'focus_archer'], ['oath_gunslinger', 'focus_gunslinger'],
  ['oath_engineer', 'focus_engineer'], ['oath_cook', 'focus_cook']
];

function bossPlayerName(player) {
  if (player == null) return '';
  try {
    if (typeof player.getGameProfile === 'function') {
      let gp = player.getGameProfile();
      if (gp != null && typeof gp.getName === 'function') return String(gp.getName());
    }
  } catch (e) {}
  try { if (player.username) return String(player.username); } catch (e) {}
  try { if (player.name && player.name.string) return String(player.name.string); } catch (e) {}
  return '';
}

function bossAreTeammates(p1, p2) {
  if (p1 == null || p2 == null) return false;
  if (String(p1.uuid) === String(p2.uuid)) return true;
  try { if (BossFTBTeamsAPI.api().getManager().arePlayersInSameTeam(p1.uuid, p2.uuid)) return true; } catch (e) {}
  try {
    let t1 = typeof p1.getTeam === 'function' ? p1.getTeam() : null;
    if (t1 != null && String(t1.getName()) === 'rpg_masked') return false;
    let t2 = typeof p2.getTeam === 'function' ? p2.getTeam() : null;
    if (t2 != null && String(t2.getName()) === 'rpg_masked') return false;
    return p1.isAlliedTo(p2);
  } catch (e) { return false; }
}

function bossDist(e1, e2) {
  try { if (typeof e1.distanceToEntity === 'function') return e1.distanceToEntity(e2); } catch (e) {}
  try { if (typeof e1.distanceTo === 'function') return e1.distanceTo(e2); } catch (e) {}
  let dx = e1.x - e2.x, dy = e1.y - e2.y, dz = e1.z - e2.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function getBossSourcePlayer(source, targetOpt) {
  if (source != null) {
    try { if (source.player != null) return source.player; } catch (e) {}
    try { if (source.actual != null && source.actual.isPlayer()) return source.actual; } catch (e) {}
    try { if (typeof source.getEntity === 'function') { let ent = source.getEntity(); if (ent != null && ent.isPlayer()) return ent; } } catch (e) {}
  }
  // [v24.22] Fallback for Artificer Create Mech / Saw / Big Cannon pilot attribution from 01!
  if (targetOpt != null && targetOpt.level != null) {
    try {
      let curT = typeof targetOpt.level.getGameTime === 'function' ? (Number(targetOpt.level.getGameTime()) || 0) : (Number(targetOpt.level.time) || 0);
      let pTick = Number(targetOpt.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
      if (pTick > 0 && Math.abs(curT - pTick) <= 2) {
        let pUid = String(targetOpt.persistentData.getString('rpg_mech_pilot_uuid') || '');
        if (pUid) {
          let pls = targetOpt.level.players;
          for (let i = 0; i < pls.size(); i++) {
            let p = pls.get(i);
            if (p != null && String(p.uuid) === pUid) return p;
          }
        }
      }
    } catch (em) {}
  }
  return null;
}

function recordBossParticipant(boss, player) {
  if (boss == null || player == null) return;
  try {
    let uid = String(player.uuid);
    let raw = String(boss.persistentData.getString('rpg_participants') || '');
    if (!raw) boss.persistentData.putString('rpg_participants', uid);
    else if (raw.indexOf(uid) === -1) boss.persistentData.putString('rpg_participants', raw + ',' + uid);
  } catch (e) {}
}

function findNearestLivingPlayer(level, entity, maxDist) {
  let best = null, bestD = maxDist + 1;
  try {
    let pls = level.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p == null || !p.isAlive()) continue;
      try { if (typeof p.isSpectator === 'function' && p.isSpectator()) continue; } catch (e) {}
      let d = bossDist(p, entity);
      if (d < bestD) { bestD = d; best = p; }
    }
  } catch (e) {}
  return best;
}

function scaleAttrBaseSafe(entity, attrId, mult, add) {
  try {
    if (typeof entity.getAttributeBaseValue === 'function' && typeof entity.setAttributeBaseValue === 'function') {
      let cur = Number(entity.getAttributeBaseValue(attrId));
      if (!isNaN(cur) && cur >= 0) {
        let next = (cur * mult) + add;
        entity.setAttributeBaseValue(attrId, next);
        return next;
      }
    }
  } catch (e) {}
  try {
    let rl = BossResourceLocation.tryParse(attrId);
    if (rl != null) {
      let opt = BossBuiltInRegistries.ATTRIBUTE.getHolder(rl);
      if (opt != null && opt.isPresent()) {
        let attr = entity.getAttribute(opt.get());
        if (attr != null) {
          let cur = Number(attr.getBaseValue());
          if (!isNaN(cur) && cur >= 0) {
            let next = (cur * mult) + add;
            attr.setBaseValue(next);
            return next;
          }
        }
      }
    }
  } catch (e) {}
  return -1;
}

function isHazardousDropSpot(entity) {
  try {
    if (entity.y < -58) return true;
    let bid = String(entity.block.id).toLowerCase();
    if (bid.includes('lava') || bid.includes('fire') || bid.includes('magma')) return true;
    let below = String(entity.block.down.id).toLowerCase();
    if (below.includes('lava') || below.includes('fire')) return true;
    if (String(entity.type) === 'minecraft:ender_dragon' ||
      String(entity.type) === 'cataclysm:ignis' ||
      String(entity.type) === 'legendary_monsters:lava_eater') return true;
  } catch (e) {}
  return false;
}

function getDimIdSafe(level) {
  if (level == null) return 'minecraft:overworld';
  try {
    let raw = String(level.dimension);
    if (raw.includes(' / ')) raw = raw.split(' / ')[1].replace(']', '').trim();
    if (raw.includes(':')) return raw;
  } catch (e) {}
  try {
    let key = level.dimension();
    if (key != null && typeof key.location === 'function') return String(key.location());
  } catch (e) {}
  return 'minecraft:overworld';
}

function getBossItemIdSafe(stack) {
  if (stack == null || stack.isEmpty()) return '';
  try {
    let k = BossBuiltInRegistries.ITEM.getKey(stack.getItem());
    if (k != null) return String(k).toLowerCase();
  } catch (e1) {}
  try { if (stack.id) return String(stack.id).toLowerCase(); } catch (e2) {}
  return '';
}

// [v24.24] Zero-Duplication Inventory Delivery (Vanilla Inventory.add + Client Sync + Dead-Raider Respawn Queue!)
function deliverStackDirect(player, stack) {
  if (player == null || stack == null || stack.isEmpty()) return false;
  let uid = String(player.uuid);
  try {
    let copy = typeof stack.copy === 'function' ? stack.copy() : stack;
    if (!player.isAlive()) {
      if (!_pendingBossLoot[uid]) _pendingBossLoot[uid] = [];
      _pendingBossLoot[uid].push(copy);
      return true;
    }
    let invObj = null;
    try { invObj = typeof player.getInventory === 'function' ? player.getInventory() : player.inventory; } catch (ei) {}
    let triedDirect = false;
    if (invObj != null && typeof invObj.add === 'function') {
      try {
        invObj.add(copy);
        triedDirect = true;
      } catch (e1) {}
    }
    if (!triedDirect && !copy.isEmpty()) {
      try {
        player.give(copy);
        copy = Item.empty;
      } catch (e2) {}
    }
    if (!copy.isEmpty()) {
      try {
        player.block.popItem(copy);
        player.tell(Text.yellow('[Boss Loot] ').append(Text.gray('Inventory full — overflow item dropped safely at your feet!')));
      } catch (e3) {}
    }
    try { if (invObj != null && typeof invObj.setChanged === 'function') invObj.setChanged(); } catch (ec) {}
    try { if (player.inventoryMenu != null && typeof player.inventoryMenu.broadcastChanges === 'function') player.inventoryMenu.broadcastChanges(); } catch (es) {}
    return true;
  } catch (e) {
    return false;
  }
}

ServerEvents.tick(event => {
  _pendingLootTick++;
  if (_pendingLootTick < 20) return;
  _pendingLootTick = 0;
  let keys = Object.keys(_pendingBossLoot);
  if (keys.length === 0) return;
  try {
    let pls = event.server.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p == null || !p.isAlive()) continue;
      let uid = String(p.uuid);
      let q = _pendingBossLoot[uid];
      if (!q || q.length === 0) continue;
      delete _pendingBossLoot[uid];
      for (let k = 0; k < q.length; k++) deliverStackDirect(p, q[k]);
      p.tell(Text.gold('[PERSONAL BOSS LOOT] ').append(Text.white('Your queued Boss rewards have been teleported into your inventory!')));
    }
  } catch (e) {}
});

EntityEvents.spawned(event => {
  try {
    let entity = event.entity;
    if (entity == null || !entity.isLiving() || entity.level == null || entity.level.clientSide) return;
    let cfg = BOSS_TIERS[String(entity.type)];
    if (!cfg || entity.persistentData.getBoolean('rpg_scaled')) return;

    let newMax = scaleAttrBaseSafe(entity, 'minecraft:generic.max_health', cfg.hpMult, 0);
    if (newMax > 0) entity.health = Number(entity.maxHealth) || newMax;
    scaleAttrBaseSafe(entity, 'minecraft:generic.armor', 1.0, cfg.armorBonus);
    scaleAttrBaseSafe(entity, 'minecraft:generic.attack_damage', cfg.dmgMult, 0);
    entity.persistentData.putBoolean('rpg_scaled', true);
    // If summoned via a Blood Moon Token, auto-wake dormant Cataclysm bosses (Harbinger / Ancient Remnant)
    try {
      if (entity.tags && entity.tags.contains('rpg_token_summoned')) {
        if (typeof entity.setIsAct === 'function') entity.setIsAct(true);
        if (typeof entity.setInit === 'function') entity.setInit(true);
        if (typeof entity.setAwake === 'function') entity.setAwake(true);
      }
    } catch (ew) {}
  } catch (err) {
    console.error('[ModpackGenGen] Boss spawn scaling error: ' + err);
  }
});

// Deferred Party Scaling on FIRST player hit + participant tracking (v18.4 Fix)
NativeEvents.onEvent(BossIncomingDamageEvent, event => {
  try {
    let entity = event.getEntity();
    if (entity == null || entity.level == null || entity.level.clientSide || !entity.isAlive()) return;
    let cfg = BOSS_TIERS[String(entity.type)];
    if (!cfg) return;

    let attacker = getBossSourcePlayer(event.getSource(), entity);
    if (attacker == null) return;
    recordBossParticipant(entity, attacker);

    // [v22.0] Blood Moon Slayer Rank PvE-Only Boss Damage Bonus (+5% / +10% / +15% / +20% vs Bosses!)
    try {
      let sRank = Number(attacker.persistentData.getInt('rpg_slayer_rank')) || 0;
      if (sRank >= 2) {
        let pveBonus = sRank >= 5 ? 0.20 : (sRank === 4 ? 0.15 : (sRank === 3 ? 0.10 : 0.05));
        let curAmt = Number(event.getAmount()) || 0;
        if (curAmt > 0) event.setAmount(curAmt * (1.0 + pveBonus));
      }
    } catch (se) {}

    if (entity.persistentData.getBoolean('rpg_party_scaled')) return;
    entity.persistentData.putBoolean('rpg_party_scaled', true);

    let nearbyPlayers = 0;
    let players = entity.level.players;
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p == null || !p.isAlive()) continue;
      try { if (typeof p.isSpectator === 'function' && p.isSpectator()) continue; } catch (e) {}
      if (bossDist(p, entity) <= 72.0) {
        nearbyPlayers++;
        recordBossParticipant(entity, p);
      }
    }
    let partyMult = 1.0 + Math.max(0, nearbyPlayers - 1) * 0.30;
    if (partyMult > 1.001) {
      let hpRatio = Math.min(1.0, Math.max(0.05, Number(entity.health) / Math.max(1.0, Number(entity.maxHealth) || 1.0)));
      let newMax = scaleAttrBaseSafe(entity, 'minecraft:generic.max_health', partyMult, 0);
      if (newMax > 0) {
        let actualMax = Number(entity.maxHealth) || newMax;
        entity.health = Math.min(actualMax, actualMax * hpRatio);
      }
      if (entity.level.server != null) {
        entity.level.server.tell(
          Text.darkRed('[BLOOD MOON RAID] ')
            .append(Text.red(cfg.name))
            .append(Text.gray(` scaled for ${nearbyPlayers} raiders (x${partyMult.toFixed(2)} HP)!`))
        );
      }
    }
  } catch (e) {}
});

NativeEvents.onEvent(LivingDamagePostEvent, event => {
  try {
    let entity = event.getEntity();
    if (entity == null || entity.level == null || entity.level.clientSide || !entity.isAlive()) return;
    let cfg = BOSS_TIERS[String(entity.type)];
    if (!cfg || cfg.tier < 4) return;
    let ratio = Number(entity.health) / Math.max(1.0, Number(entity.maxHealth) || 1.0);

    if (cfg.tier >= 5) {
      if (!entity.persistentData.getBoolean('rpg_bloodmoon_enraged_s1') && ratio <= 0.50) {
        entity.persistentData.putBoolean('rpg_bloodmoon_enraged_s1', true);
        entity.potionEffects.add('minecraft:strength', 600, 0);
        entity.potionEffects.add('minecraft:speed', 600, 0);
        entity.potionEffects.add('minecraft:resistance', 240, 0);
        if (entity.level.server != null) {
          entity.level.server.tell(Text.darkRed('[BLOOD MOON PHASE II] ').append(Text.red(cfg.name)).append(Text.gray(' ignites with crimson fury (50% HP)!')));
        }
      }
      if (!entity.persistentData.getBoolean('rpg_bloodmoon_enraged_s2') && ratio <= 0.25) {
        entity.persistentData.putBoolean('rpg_bloodmoon_enraged_s2', true);
        entity.potionEffects.add('minecraft:strength', 800, 1);
        entity.potionEffects.add('minecraft:speed', 800, 1);
        entity.potionEffects.add('minecraft:resistance', 240, 0);
        if (entity.level.server != null) {
          entity.level.server.tell(Text.darkRed('[BLOOD MOON ECLIPSE ENRAGE] ').append(Text.red(cfg.name)).append(Text.gold(' enters FINAL APOCALYPSE FRENZY (25% HP)!')));
        }
      }
      return;
    }

    if (entity.persistentData.getBoolean('rpg_bloodmoon_enraged')) return;
    if (ratio <= 0.35) {
      entity.persistentData.putBoolean('rpg_bloodmoon_enraged', true);
      entity.potionEffects.add('minecraft:strength', 600, 0);
      entity.potionEffects.add('minecraft:speed', 600, 0);
      entity.potionEffects.add('minecraft:resistance', 240, 0);
      if (entity.level.server != null) {
        entity.level.server.tell(Text.darkRed('[BLOOD MOON ENRAGE] ').append(Text.red(cfg.name)).append(Text.gray(' enters a crimson frenzy beneath the Red Moon!')));
      }
    }
  } catch (e) {}
});

EntityEvents.death(event => {
  try {
    let entity = event.entity;
    if (entity == null || entity.level == null || entity.level.clientSide) return;
    let bossType = String(entity.type);
    let cfg = BOSS_TIERS[bossType];
    if (!cfg) return;

    let level = entity.level;
    let curTick = 0;
    try { curTick = typeof level.getGameTime === 'function' ? (Number(level.getGameTime()) || 0) : (Number(level.time) || 0); } catch (e) {}

    let killer = getBossSourcePlayer(event.source, entity);
    if (killer == null) {
      try {
        let lastUid = String(entity.persistentData.getString('rpg_last_attacker_uuid') || '');
        let lastTick = Number(entity.persistentData.getLong('rpg_last_attacker_tick')) || 0;
        if (lastUid && (curTick - lastTick) <= 200) {
          let pls = level.players;
          for (let i = 0; i < pls.size(); i++) {
            let p = pls.get(i);
            if (p != null && String(p.uuid) === lastUid) { killer = p; break; }
          }
        }
      } catch (e) {}
    }
    if (killer == null) killer = findNearestLivingPlayer(level, entity, 96.0);

    const givePersonalLoot = (player, itemId, count) => {
      if (player == null || !itemId || !count || count <= 0) return false;
      try {
        let stack = Item.of(itemId, count);
        if (stack == null || stack.isEmpty()) return false;
        return deliverStackDirect(player, stack);
      } catch (e) { return false; }
    };

    // [v24.23 ANTI-CHEESE BOSS INTEGRITY]: Real player share >= 50% of total damage taken!
    let dmgInfo = { totalPlayerDmg: 0, totalAllDmg: 0, ratio: 1.0, contributors: {} };
    try {
      if (typeof RpgBridge.getPlayerDamageShare === 'function') {
        dmgInfo = RpgBridge.getPlayerDamageShare(entity);
      }
      if (typeof RpgBridge.clearEntityDamageShare === 'function') {
        RpgBridge.clearEntityDamageShare(entity);
      }
    } catch (e) {}

    // If a player directly delivered the killing blow and NO env damage was recorded, never false-flag!
    let isCheesedKill = (dmgInfo.totalAllDmg > 0.5 && dmgInfo.ratio < 0.50);
    if (dmgInfo.totalAllDmg <= 0.5 && killer == null) isCheesedKill = true;

    // Record recipient for LivingDropsEvent (fires immediately after LivingDeathEvent to teleport ground boss drops!)
    // [v18.2 SERVER-WIDE CROSS-DIMENSION BOSS FATIGUE] + [v24.31.2] Prune BEFORE insert & record fatigued!
    let globalKey = bossType;
    let lastGlobalKill = _globalBossFarmHistory[globalKey] || 0;
    let isRepeatFarmed = lastGlobalKill > 0 && curTick > 0 && (curTick - lastGlobalKill) < 36000;
    if (!isRepeatFarmed && killer != null) {
      let fk = String(killer.uuid) + ':' + bossType;
      let lk = _bossFarmHistory[fk] || 0;
      if (lk > 0 && curTick > 0 && (curTick - lk) < 36000) isRepeatFarmed = true;
    }
    if (Object.keys(_lastBossDropRecipient).length > 60) _lastBossDropRecipient = {};
    _lastBossDropRecipient[String(entity.uuid)] = {
      playerUid: killer != null ? String(killer.uuid) : '',
      cheesed: isCheesedKill,
      fatigued: isRepeatFarmed,
      bossName: cfg.name,
      tick: curTick
    };

    if (isCheesedKill) {
      if (level.server != null) {
        level.server.tell(
          Text.red('[Anti-Cheese] ')
            .append(Text.gray(`${cfg.name} died with only ${Math.round(dmgInfo.ratio * 100)}% real player combat damage (min 50% required) — Boss Currencies & Skill XP forfeited!`))
        );
      }
      return;
    }

    _globalBossFarmHistory[globalKey] = curTick;

    // [v22.0] PERSONAL ANTI-HOARDING LOOT DELIVERY + SLAYER LEDGER FIRST-CLEAR DOUBLE BOUNTY!
    const coreTable = [0, 240, 560, 1150, 2100, 3500];
    const classTable = [0, 190, 450, 920, 1700, 2850];
    const focusTable = [0, 220, 520, 1080, 1950, 3300];
    const tierCurrencyNames = ['', 'Crimson Shard', 'Dread Sigil', 'Abyssal Core', 'Eclipse Heart', 'Sovereign Ember'];
    let baseCore = coreTable[cfg.tier] || 240;
    let baseClass = classTable[cfg.tier] || 190;
    let baseFocus = focusTable[cfg.tier] || 220;

    let participantsRaw = '';
    try { participantsRaw = String(entity.persistentData.getString('rpg_participants') || ''); } catch (e) {}
    let bossDim = getDimIdSafe(level);
    let players = (level.server != null) ? level.server.players : level.players;
    let rewardedCount = 0;

    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p == null) continue;
      let puid = String(p.uuid);
      let sameDim = (getDimIdSafe(p.level) === bossDim);
      let d = sameDim ? bossDist(p, entity) : 99999.0;
      let contributed = Boolean(dmgInfo.contributors && dmgInfo.contributors[puid] && dmgInfo.contributors[puid] >= 10.0);
      let wasParticipant = participantsRaw.length > 0 && participantsRaw.indexOf(puid) !== -1;
      let isKiller = (killer != null && puid === String(killer.uuid));
      let isKillerAlly = (killer != null && bossAreTeammates(killer, p) && sameDim && d <= 128.0);
      if (!(contributed || wasParticipant || isKiller || isKillerAlly)) continue;

      let uname = bossPlayerName(p);
      let fKey = puid + ':' + bossType;
      let lastKill = _bossFarmHistory[fKey] || 0;
      let repeatFarm = isRepeatFarmed || (lastKill > 0 && curTick > 0 && (curTick - lastKill) < 36000);
      _bossFarmHistory[fKey] = curTick;

      if (repeatFarm) {
        givePersonalLoot(p, 'minecraft:experience_bottle', 4);
        p.tell(Text.gray(`[Boss Fatigue] Repeat ${cfg.name} kill within 30m — Boss Currencies & Skill XP locked! Hunt a different boss for fresh loot.`));
        continue;
      }

      rewardedCount++;
      let clearedRaw = '';
      try { clearedRaw = String(p.persistentData.getString('rpg_slayer_cleared') || ''); } catch (e) {}
      let clearedList = clearedRaw ? clearedRaw.split(',').filter(Boolean) : [];
      let canonicalBoss = bossType === 'legendary_monsters:posessed_paladin' ? 'legendary_monsters:possessed_paladin' : bossType;
      let isFirstClear = clearedList.indexOf(canonicalBoss) === -1;
      if (isFirstClear) {
        clearedList.push(canonicalBoss);
        try { p.persistentData.putString('rpg_slayer_cleared', clearedList.join(',')); } catch (e) {}
      }
      let uniqCount = clearedList.length;
      let newRank = uniqCount >= 28 ? 5 : (uniqCount >= 22 ? 4 : (uniqCount >= 16 ? 3 : (uniqCount >= 10 ? 2 : (uniqCount >= 5 ? 1 : 0))));
      let oldRank = 0;
      try { oldRank = Number(p.persistentData.getInt('rpg_slayer_rank')) || 0; } catch (e) {}
      if (newRank > oldRank) {
        try { p.persistentData.putInt('rpg_slayer_rank', newRank); } catch (e) {}
        const rankTitles = ['Novice', 'Blood Hunter (+5% Boss XP)', 'Dreadbane (+10% XP, +5% Boss Dmg)', 'Abyssal Breaker (+15% XP, +10% Boss Dmg)', 'Eclipse Conqueror (+20% XP, +15% Boss Dmg)', 'Blood Moon Sovereign (+25% XP, +20% Boss Dmg)'];
        p.tell(Text.gold('=================================================='));
        p.tell(Text.gold('[SLAYER RANK UP!] ').append(Text.yellow(`You reached Rank ${newRank}: ${rankTitles[newRank]} (${uniqCount} Unique Bosses)!`)));
        p.tell(Text.gold('=================================================='));
        if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(p.level, 'TOTEM_OF_UNDYING', p.x, Number(p.y) + 1.0, p.z, 2.2, 24, 0.12);
        if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(p.level, p.x, p.y, p.z, 'minecraft:ui.toast.challenge_complete', 0.85, 1.0);
      }

      // [v24.31.2] Delegate Boss Currencies & Reagents to 10_rng_boss_materials.js RNG roller (falls back cleanly if 10 removed)
      if (RpgBridge.rngBossMatsV29 && typeof RpgBridge.rollRngBossMaterials === 'function') {
        RpgBridge.rollRngBossMaterials(p, cfg.tier, cfg.name, newRank, isFirstClear, uniqCount, givePersonalLoot);
      } else {
        // [v24.23] Pure Progression Currencies + RPG Reagents ONLY (fallback)
      let summary = [];
      let bonusFirst = isFirstClear ? 1 : 0;
      if (cfg.tier === 1) {
        let amt = 2 + bonusFirst;
        if (givePersonalLoot(p, 'kubejs:crimson_shard', amt)) summary.push(`${amt}x Crimson Shard`);
        if (givePersonalLoot(p, 'minecraft:experience_bottle', 6)) summary.push('6x XP Bottle');
        if (givePersonalLoot(p, 'irons_spellbooks:arcane_essence', 4)) summary.push('4x Arcane Essence');
      } else if (cfg.tier === 2) {
        let amt = 2 + bonusFirst;
        if (givePersonalLoot(p, 'kubejs:dread_sigil', amt)) summary.push(`${amt}x Dread Sigil`);
        if (givePersonalLoot(p, 'kubejs:crimson_shard', 2)) summary.push('2x Crimson Shard');
        if (givePersonalLoot(p, 'minecraft:experience_bottle', 12)) summary.push('12x XP Bottle');
        if (givePersonalLoot(p, 'irons_spellbooks:arcane_essence', 8)) summary.push('8x Arcane Essence');
        if (givePersonalLoot(p, 'irons_spellbooks:epic_ink', 1)) summary.push('1x Epic Ink');
      } else if (cfg.tier === 3) {
        let amt = 2 + bonusFirst;
        if (givePersonalLoot(p, 'kubejs:abyssal_core', amt)) summary.push(`${amt}x Abyssal Core`);
        if (givePersonalLoot(p, 'kubejs:dread_sigil', 1)) summary.push('1x Dread Sigil');
        if (givePersonalLoot(p, 'minecraft:experience_bottle', 18)) summary.push('18x XP Bottle');
        if (givePersonalLoot(p, 'irons_spellbooks:epic_ink', 1)) summary.push('1x Epic Ink');
      } else if (cfg.tier === 4) {
        let amt = 2 + bonusFirst;
        if (givePersonalLoot(p, 'kubejs:eclipse_heart', amt)) summary.push(`${amt}x Eclipse Heart`);
        if (givePersonalLoot(p, 'kubejs:abyssal_core', 2)) summary.push('2x Abyssal Core');
        if (givePersonalLoot(p, 'minecraft:nether_star', 1)) summary.push('1x Nether Star');
        if (givePersonalLoot(p, 'minecraft:experience_bottle', 28)) summary.push('28x XP Bottle');
        if (givePersonalLoot(p, 'irons_spellbooks:legendary_ink', 1)) summary.push('1x Legendary Ink');
        if (givePersonalLoot(p, 'create:precision_mechanism', 1)) summary.push('1x Precision Mech');
      } else if (cfg.tier === 5) {
        let amt = 2 + bonusFirst;
        if (givePersonalLoot(p, 'kubejs:sovereign_ember', amt)) summary.push(`${amt}x Sovereign Ember`);
        if (givePersonalLoot(p, 'kubejs:eclipse_heart', 2)) summary.push('2x Eclipse Heart');
        if (givePersonalLoot(p, 'kubejs:abyssal_core', 2)) summary.push('2x Abyssal Core');
        if (givePersonalLoot(p, 'minecraft:nether_star', 2)) summary.push('2x Nether Star');
        if (givePersonalLoot(p, 'minecraft:experience_bottle', 40)) summary.push('40x XP Bottle');
        if (givePersonalLoot(p, 'irons_spellbooks:legendary_ink', 2)) summary.push('2x Legendary Ink');
        if (givePersonalLoot(p, 'create:precision_mechanism', 2)) summary.push('2x Precision Mech');
      }

      if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 0.70, 1.25);
      p.tell(
        Text.gold('[PERSONAL BOSS LOOT] ')
          .append(Text.white('Teleported into your inventory: '))
          .append(Text.yellow(summary.join(', ')))
          .append(Text.gray(' (Craft exact Boss Relics in JEI!)'))
      );
      if (isFirstClear) {
        p.tell(Text.aqua('[FIRST-CLEAR BOUNTY!] ').append(Text.white(`First time defeating ${cfg.name} (${uniqCount} Unique Bosses) -> +1 Bonus ${tierCurrencyNames[cfg.tier]}! Run /slayer to track.`)));
      }
      }

      let xpRankMult = 1.0 + (newRank * 0.05);
      if (uname && level.server != null) {
        level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:core_stats ${Math.round(baseCore * xpRankMult)}`);
        level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:class_mastery ${Math.round(baseClass * xpRankMult)}`);
        let pTags = p.tags;
        for (let f = 0; f < OATH_FOCUS_MAP.length; f++) {
          let [oathTag, fCat] = OATH_FOCUS_MAP[f];
          if (pTags.contains(oathTag)) {
            level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:${fCat} ${Math.round(baseFocus * xpRankMult)}`);
          }
        }
      }
    }

    if (cfg.tier >= 2 && killer != null && level.server != null && !isRepeatFarmed) {
      let masked = false;
      try { if (typeof RpgBridge.isMasked === 'function' && RpgBridge.isMasked(killer)) masked = true; } catch (e) {}
      let kComp = masked
        ? Text.darkGray('||| ').append(Text.darkRed('Unknown Assassin')).append(Text.darkGray(' |||'))
        : Text.white(bossPlayerName(killer) || 'A hero');
      level.server.tell(
        Text.darkRed('[BLOOD MOON BOUNTY] ')
          .append(kComp)
          .append(Text.gray(' conquered '))
          .append(Text.red(cfg.name))
          .append(Text.gold(` (Tier ${cfg.tier}) — Personal loot delivered to ${rewardedCount} raider(s)!`))
      );
    }
  } catch (err) {
    console.error('[ModpackGenGen] Boss death handler error: ' + err);
  }
});

// ============================================================================
// [v24.23] BOSS GROUND DROP TELEPORTER (LivingDropsEvent)
//   - Strips stray vanilla `minecraft:netherite_*` items from registered boss drops
//   - Teleports ALL genuine modded boss drops (Cataclysm weapons, Mowzie's gear,
//     BOMD items, Nether Stars, etc.) DIRECTLY into the killer's inventory so
//     nothing ever burns in lava or falls into the Void!
// ============================================================================
if (BossLivingDropsEvent != null) {
  NativeEvents.onEvent(BossLivingDropsEvent, event => {
    try {
      let entity = event.getEntity();
      if (entity == null || entity.level == null || entity.level.clientSide) return;
      let cfg = BOSS_TIERS[String(entity.type)];
      if (!cfg) return;

      let drops = event.getDrops();
      if (drops == null || drops.isEmpty()) return;

      let eid = String(entity.uuid);
      let rec = _lastBossDropRecipient[eid];
      delete _lastBossDropRecipient[eid];

      let recipient = getBossSourcePlayer(event.getSource(), entity);
      if (recipient == null && rec != null && rec.playerUid && entity.level.server != null) {
        let pls = entity.level.server.players;
        for (let i = 0; i < pls.size(); i++) {
          let p = pls.get(i);
          if (p != null && String(p.uuid) === rec.playerUid) { recipient = p; break; }
        }
      }
      if (recipient == null) recipient = findNearestLivingPlayer(entity.level, entity, 96.0);

      let toRemove = [];
      let teleportedCount = 0;
      let missedRngDrops = 0;
      let blockedModDrops = 0; // [v24.31.2]
      let isInvalidKill = Boolean(rec && (rec.cheesed || rec.fatigued));
      let it = drops.iterator();
      while (it.hasNext()) {
        let itemEnt = it.next();
        if (itemEnt == null) continue;
        let st = typeof itemEnt.getItem === 'function' ? itemEnt.getItem() : itemEnt.item;
        if (st == null || st.isEmpty()) continue;
        let sid = getBossItemIdSafe(st);

        // Block random vanilla minecraft:netherite_* gear/scrap/ingot drops from bosses!
        if (sid.startsWith('minecraft:netherite_')) {
          toRemove.push(itemEnt);
          continue;
        }
        // [v24.31.2] Block modded boss ground drops on Cheesed or 30m Fatigued kills (closes floor-pickup loophole!)
        if (isInvalidKill && RpgBridge.rngBossMatsV29 && typeof RpgBridge.isModdedBossDropId === 'function' && RpgBridge.isModdedBossDropId(sid)) {
          toRemove.push(itemEnt);
          blockedModDrops++;
          if (typeof RpgBridge.recordBlockedModDrop === 'function') RpgBridge.recordBlockedModDrop();
          continue;
        }
        // [v24.31.2] RNG-filtered boss drop teleport (keeps modded drops out of lava/void while making materials harder to earn!)
        if (recipient != null && !isInvalidKill) {
          if (RpgBridge.rngBossMatsV29 && typeof RpgBridge.filterRngModdedBossDrop === 'function') {
            let rngRes = RpgBridge.filterRngModdedBossDrop(recipient, st, sid);
            toRemove.push(itemEnt);
            missedRngDrops += (rngRes.missedCount || 0);
            if (rngRes.keepStack != null && !rngRes.keepStack.isEmpty() && deliverStackDirect(recipient, rngRes.keepStack)) {
              teleportedCount++;
            }
          } else if (deliverStackDirect(recipient, st)) {
            toRemove.push(itemEnt);
            teleportedCount++;
          }
        }
      }
      for (let r = 0; r < toRemove.length; r++) {
        try { drops.remove(toRemove[r]); } catch (er) {}
      }
      if (recipient != null) {
        if (blockedModDrops > 0) {
          recipient.tell(Text.red('[Boss Drop Lock] ').append(Text.gray(`${cfg.name}'s modded drops were locked due to ${rec && rec.cheesed ? 'Anti-Cheese' : '30m Boss Fatigue'}.`)));
        } else if (teleportedCount > 0) {
          recipient.tell(
            Text.aqua('[BOSS DROP TELEPORT] ')
              .append(Text.white(`Teleported ${teleportedCount} ${cfg.name} drop stack(s) into your inventory!` + (missedRngDrops > 0 ? ` (${missedRngDrops} missed RNG roll)` : '')))
          );
        } else if (missedRngDrops > 0) {
          recipient.tell(Text.darkGray(`[Boss Drop RNG] ${cfg.name}'s native modded drop(s) (${missedRngDrops}) missed the RNG roll this time.`));
        }
      }
    } catch (e) {}
  });
}

// [v22.0] /slayer Command — Personal Boss Slayer Ledger & First-Clear Tracker!
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event;
  event.register(Commands.literal('slayer').executes(ctx => {
    let p = ctx.source.player;
    if (p == null) return 0;
    let clearedRaw = '';
    try { clearedRaw = String(p.persistentData.getString('rpg_slayer_cleared') || ''); } catch (e) {}
    let clearedSet = {};
    let clearedList = clearedRaw ? clearedRaw.split(',').filter(Boolean) : [];
    for (let i = 0; i < clearedList.length; i++) clearedSet[clearedList[i]] = true;

    let rank = 0;
    try { rank = Number(p.persistentData.getInt('rpg_slayer_rank')) || 0; } catch (e) {}
    const rankNames = ['Novice', 'Blood Hunter', 'Dreadbane', 'Abyssal Breaker', 'Eclipse Conqueror', 'Blood Moon Sovereign'];
    const pveDmg = [0, 0, 5, 10, 15, 20];
    const xpPct = rank * 5;

    let byTier = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    let seenCanon = {};
    let totalUnique = 0;
    let keys = Object.keys(BOSS_TIERS);
    for (let i = 0; i < keys.length; i++) {
      let bk = keys[i];
      if (bk === 'legendary_monsters:posessed_paladin') continue;
      if (seenCanon[bk]) continue;
      seenCanon[bk] = true;
      totalUnique++;
      let c = BOSS_TIERS[bk];
      if (!clearedSet[bk]) byTier[c.tier].push(c.name);
    }

    p.tell(Text.darkRed('=========== [Blood Moon Slayer Ledger] ==========='));
    p.tell(Text.gold(`• Slayer Rank ${rank}: `).append(Text.yellow(rankNames[rank] || 'Novice'))
      .append(Text.gray(` | Unique Bosses Cleared: ${clearedList.length}/${totalUnique}`)));
    p.tell(Text.white('• Permanent PvE Perks: ').append(Text.green(`+${xpPct}% Boss Skill XP, +${pveDmg[rank] || 0}% Damage vs Bosses`)));
    p.tell(Text.gray(RpgBridge.rngBossMatsV29 ? '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +8% Boss Material Luck! /bossrates)' : '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +1 Bonus Currency!)')); // [v24.31.2]
    const curNames = ['', 'Crimson Shard', 'Dread Sigil', 'Abyssal Core', 'Eclipse Heart', 'Sovereign Ember'];
    for (let t = 1; t <= 5; t++) {
      let rem = byTier[t];
      if (rem.length === 0) {
        p.tell(Text.green(`• Tier ${t} (${curNames[t]}): ALL CLEARED!`));
      } else {
        p.tell(Text.yellow(`• Tier ${t} Unclaimed (${curNames[t]}): `).append(Text.gray(rem.slice(0, 5).join(', ') + (rem.length > 5 ? ` (+${rem.length - 5} more)` : ''))));
      }
    }
    p.tell(Text.darkRed('=================================================='));
    return 1;
  }));
});

// ============================================================================
// [v23.2] CRAFTABLE BOSS SUMMONING TOKENS (ANTI-MASS-PRODUCTION + ANTI-SKIP!)
// ============================================================================
const BOSS_TOKEN_TIERS = {
  'kubejs:boss_token_t1': 1,
  'kubejs:boss_token_t2': 2,
  'kubejs:boss_token_t3': 3,
  'kubejs:boss_token_t4': 4,
  'kubejs:boss_token_t5': 5
};

// [v23.3] Underwater Bosses MUST be summoned in open water; Land/Fire Bosses MUST be summoned on dry land!
const AQUATIC_BOSSES = {
  'minecraft:elder_guardian': true,
  'legendary_monsters:ancient_guardian': true,
  'cataclysm:the_leviathan': true
};

let _tokenSelectedBoss = {}; // playerUid + ':' + tier -> bossType
let _tokenSummonCd = {};     // playerUid -> gameTick (60s = 1200 ticks)
let _tokenCycleCd = {};      // playerUid -> gameTick (6 ticks dedup)

function getRegisteredTierBosses(tier) {
  let out = [];
  let keys = Object.keys(BOSS_TIERS);
  for (let i = 0; i < keys.length; i++) {
    let bk = keys[i];
    if (bk === 'legendary_monsters:posessed_paladin') continue;
    // Exclude Ender Dragon from token summon (End-only flight AI breaks in Overworld/Nether)
    if (bk === 'minecraft:ender_dragon') continue;
    let cfg = BOSS_TIERS[bk];
    if (!cfg || cfg.tier !== tier) continue;
    try {
      let rl = BossResourceLocation.tryParse(bk);
      if (rl != null && BossBuiltInRegistries.ENTITY_TYPE.containsKey(rl)) {
        out.push(bk);
      }
    } catch (e) {}
  }
  return out;
}

function getBossFatigueRemMin(bossType, playerUid, curTick) {
  let remTicks = 0;
  let lg = _globalBossFarmHistory[bossType] || 0;
  if (lg > 0 && curTick > 0 && (curTick - lg) < 36000) {
    remTicks = Math.max(remTicks, 36000 - (curTick - lg));
  }
  let lp = _bossFarmHistory[playerUid + ':' + bossType] || 0;
  if (lp > 0 && curTick > 0 && (curTick - lp) < 36000) {
    remTicks = Math.max(remTicks, 36000 - (curTick - lp));
  }
  return remTicks > 0 ? Math.ceil(remTicks / 1200) : 0;
}

function hasClearedTierBoss(player, tier) {
  if (tier <= 1) return true; // Tier 1 is the entry tier
  let clearedRaw = '';
  try { clearedRaw = String(player.persistentData.getString('rpg_slayer_cleared') || ''); } catch (e) {}
  if (!clearedRaw) return false;
  let clearedList = clearedRaw.split(',').filter(Boolean);
  for (let i = 0; i < clearedList.length; i++) {
    let cfg = BOSS_TIERS[clearedList[i]];
    if (cfg && cfg.tier >= tier) return true;
  }
  return false;
}

function classifyArenaBlock(st) {
  if (st == null || st.isAir()) return 'air';
  let key = '';
  try {
    let k = BossBuiltInRegistries.BLOCK.getKey(st.getBlock());
    if (k != null) key = String(k).toLowerCase();
  } catch (e) {}
  if (key.includes('lava')) return 'lava';
  let hasWaterFluid = false;
  try {
    let fs = typeof st.getFluidState === 'function' ? st.getFluidState() : null;
    if (fs != null && !fs.isEmpty()) {
      let fStr = String(fs).toLowerCase();
      if (fStr.includes('lava')) return 'lava';
      if (fStr.includes('water')) hasWaterFluid = true;
    }
  } catch (e2) {}
  if (hasWaterFluid || key.includes('water') || key.includes('kelp') || key.includes('seagrass') || key.includes('bubble_column')) {
    let solidW = false;
    try { if (typeof st.blocksMotion === 'function') solidW = Boolean(st.blocksMotion()); } catch (e3) {}
    return solidW ? 'solid' : 'water';
  }
  let solid = false;
  try { if (typeof st.blocksMotion === 'function') solid = Boolean(st.blocksMotion()); } catch (e4) {}
  return solid ? 'solid' : 'air';
}

// Validates 7x6x7 arena: no solid blocks + enforces open ocean water for Aquatic Bosses & dry land for Land Bosses!
function checkTokenArena(level, cx, cy, cz, isAquatic) {
  try {
    let total = 0, waterCnt = 0, lavaCnt = 0;
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        for (let dy = 0; dy <= 5; dy++) {
          total++;
          let st = level.getBlockState(new BossBlockPos(cx + dx, cy + dy, cz + dz));
          let kind = classifyArenaBlock(st);
          if (kind === 'solid') return { ok: false, reason: 'solid' };
          if (kind === 'water') waterCnt++;
          else if (kind === 'lava') lavaCnt++;
        }
      }
    }
    let waterRatio = waterCnt / Math.max(1, total);
    if (isAquatic) {
      if (lavaCnt > 0) return { ok: false, reason: 'lava' };
      if (waterRatio < 0.60) return { ok: false, reason: 'needs_water' };
      return { ok: true, reason: 'ok' };
    } else {
      if (lavaCnt > 0) return { ok: false, reason: 'lava' };
      if (waterRatio > 0.15) return { ok: false, reason: 'too_wet' };
      return { ok: true, reason: 'ok' };
    }
  } catch (e) { return { ok: false, reason: 'error' }; }
}

ItemEvents.rightClicked(event => {
  try {
    // [v24.2] Require MAIN_HAND so offhand Boss Tokens never fire accidentally while blocking/eating!
    try { if (event.hand != null && String(event.hand).toUpperCase() !== 'MAIN_HAND') return; } catch (eh) {}
    let player = event.player;
    let stack = event.item;
    if (player == null || stack == null || stack.isEmpty() || player.level == null || player.level.clientSide) return;
    let itemId = String(stack.id);
    let tier = BOSS_TOKEN_TIERS[itemId];
    if (!tier) return;

    let level = player.level;
    let uid = String(player.uuid);
    let curTick = 0;
    try { curTick = typeof level.getGameTime === 'function' ? (Number(level.getGameTime()) || 0) : (Number(level.time) || 0); } catch (e) {}

    let candidates = getRegisteredTierBosses(tier);
    if (candidates.length === 0) {
      player.tell(Text.red('[Summon Token] ').append(Text.gray(`No Tier ${tier} bosses are installed in this modpack.`)));
      return;
    }

    let clearedRaw = '';
    try { clearedRaw = String(player.persistentData.getString('rpg_slayer_cleared') || ''); } catch (e) {}
    let clearedSet = {};
    let clArr = clearedRaw ? clearedRaw.split(',').filter(Boolean) : [];
    for (let i = 0; i < clArr.length; i++) clearedSet[clArr[i]] = true;

    let selKey = uid + ':' + tier;

    // 1. CROUCH + RIGHT-CLICK: Attune / Cycle Target Boss (Zero Consumption!)
    if (player.isCrouching()) {
      if (_tokenCycleCd[uid] && (curTick - _tokenCycleCd[uid]) < 6) return;
      _tokenCycleCd[uid] = curTick;
      let prev = _tokenSelectedBoss[selKey] || '';
      let idx = candidates.indexOf(prev);
      let nextIdx = (idx + 1) % candidates.length;
      let picked = candidates[nextIdx];
      _tokenSelectedBoss[selKey] = picked;
      let cfg = BOSS_TIERS[picked];
      let fatMin = getBossFatigueRemMin(picked, uid, curTick);
      let envComp = AQUATIC_BOSSES[picked] ? Text.blue(' [WATER ARENA]') : Text.gray(' [LAND ARENA]');
      let statusComp = fatMin > 0
        ? Text.red(` [FATIGUED: ${fatMin}m left]`)
        : (!clearedSet[picked] ? Text.aqua(' [READY + FIRST-CLEAR BONUS!]') : Text.green(' [READY]'));
      player.tell(
        Text.gold(`[Tier ${tier} Token Attuned] `)
          .append(Text.yellow(`${cfg.name} (${nextIdx + 1}/${candidates.length})`))
          .append(envComp)
          .append(statusComp)
      );
      if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(level, player.x, player.y, player.z, 'minecraft:block.amethyst_block.chime', 0.65, 1.35);
      try { if (typeof event.cancel === 'function') event.cancel(); } catch (ec) {}
      return;
    }

    // 2. NORMAL RIGHT-CLICK: Validate Discovery Gate, Cooldown, Nearby Boss, Fatigue & Environment-Matched Arena!
    if (!hasClearedTierBoss(player, tier)) {
      player.tell(
        Text.red('[Discovery Gate] ')
          .append(Text.gray(`You must discover and defeat at least 1 Tier ${tier} Boss naturally before summoning Tier ${tier} rematches! (Check /slayer)`))
      );
      return;
    }

    if (_tokenSummonCd[uid] && curTick > 0 && (curTick - _tokenSummonCd[uid]) < 1200) {
      let remSec = Math.ceil((1200 - (curTick - _tokenSummonCd[uid])) / 20);
      player.tell(Text.red('[Summon Cooldown] ').append(Text.gray(`Wait ${remSec}s before starting another Boss Summoning Ritual.`)));
      return;
    }

    // Prevent stacking multiple active bosses within 64 blocks!
    try {
      let nearBox = new BossAABB(Number(player.x) - 64.0, Number(player.y) - 32.0, Number(player.z) - 64.0, Number(player.x) + 64.0, Number(player.y) + 32.0, Number(player.z) + 64.0);
      let nearList = level.getEntitiesOfClass(BossLivingEntity, nearBox);
      for (let i = 0; i < nearList.size(); i++) {
        let e = nearList.get(i);
        if (e != null && e.isAlive() && BOSS_TIERS[String(e.type)]) {
          player.tell(Text.red('[Arena Occupied] ').append(Text.gray(`${BOSS_TIERS[String(e.type)].name} is already active nearby! Defeat it first.`)));
          return;
        }
      }
    } catch (e) {}

    let inWater = false;
    try { inWater = Boolean(player.isInWater()); } catch (e) {}

    // Pick target boss: use attuned boss if ready, else smart-pick unfatigued matching current environment (Water vs Dry Land)!
    let chosen = _tokenSelectedBoss[selKey] || '';
    if (chosen && candidates.indexOf(chosen) === -1) chosen = '';
    if (chosen) {
      let fMin = getBossFatigueRemMin(chosen, uid, curTick);
      if (fMin > 0) {
        player.tell(Text.red('[Boss Fatigue] ').append(Text.gray(`${BOSS_TIERS[chosen].name} is on 30m fatigue (${fMin}m left). Crouch + Right-Click to pick another Tier ${tier} boss!`)));
        return;
      }
    } else {
      let readyUnclaimed = [], readyAll = [];
      let envMatchesAny = false;
      let minWait = 999;
      for (let i = 0; i < candidates.length; i++) {
        let bk = candidates[i];
        let isAq = Boolean(AQUATIC_BOSSES[bk]);
        if (inWater !== isAq) continue;
        envMatchesAny = true;
        let fMin = getBossFatigueRemMin(bk, uid, curTick);
        if (fMin > 0) { if (fMin < minWait) minWait = fMin; continue; }
        readyAll.push(bk);
        if (!clearedSet[bk]) readyUnclaimed.push(bk);
      }
      if (!envMatchesAny) {
        if (inWater) {
          player.tell(Text.red('[Land Boss Tier] ').append(Text.gray(`Tier ${tier} has no underwater bosses — move onto dry land to summon! (Token NOT consumed)`)));
        } else {
          player.tell(Text.red('[Water Arena Needed] ').append(Text.gray(`No dry-land Tier ${tier} bosses available — dive into an ocean arena!`)));
        }
        return;
      }
      if (readyUnclaimed.length > 0) chosen = readyUnclaimed[Math.floor(Math.random() * readyUnclaimed.length)];
      else if (readyAll.length > 0) chosen = readyAll[Math.floor(Math.random() * readyAll.length)];
      else {
        player.tell(Text.red('[Tier Fatigued] ').append(Text.gray(`All ${inWater ? 'underwater' : 'dry-land'} Tier ${tier} bosses are on 30m fatigue! Next unlocks in ~${minWait < 999 ? minWait : 1}m.`)));
        return;
      }
    }

    let isAquaticBoss = Boolean(AQUATIC_BOSSES[chosen]);
    let cfg = BOSS_TIERS[chosen];

    // Enforce strict Underwater vs. Dry-Land environment match before arena check!
    if (isAquaticBoss && !inWater) {
      player.tell(Text.blue('[Aquatic Boss] ').append(Text.gray(`${cfg.name} can ONLY be summoned inside an open 7x6x7 underwater ocean arena! Dive underwater first (Token NOT consumed).`)));
      return;
    }
    if (!isAquaticBoss && inWater) {
      player.tell(Text.red('[Land Boss] ').append(Text.gray(`${cfg.name} cannot be summoned underwater — move onto a clear dry-land arena! (Token NOT consumed).`)));
      return;
    }

    // Calculate summon point 7 blocks ahead along horizontal look vector
    let yawRad = 0;
    try { yawRad = (Number(typeof player.getYRot === 'function' ? player.getYRot() : 0) || 0) * (Math.PI / 180.0); } catch (e) {}
    let lx = -Math.sin(yawRad), lz = Math.cos(yawRad);
    let sx = Math.floor(Number(player.x) + lx * 7.0);
    let sz = Math.floor(Number(player.z) + lz * 7.0);
    let sy = Math.floor(Number(player.y));

    if (!isAquaticBoss) {
      // Snap sy to solid ground surface within +/- 4 blocks for Land bosses
      for (let dy = -3; dy <= 4; dy++) {
        let below = level.getBlockState(new BossBlockPos(sx, sy + dy - 1, sz));
        let at = level.getBlockState(new BossBlockPos(sx, sy + dy, sz));
        if (classifyArenaBlock(below) === 'solid' && classifyArenaBlock(at) === 'air') { sy = sy + dy; break; }
      }
    } else {
      // For Aquatic bosses, gently lift off seafloor if standing right on bottom so the 7x6x7 water cube is clear
      for (let dy = 0; dy <= 3; dy++) {
        if (checkTokenArena(level, sx, sy + dy, sz, true).ok) { sy = sy + dy; break; }
      }
    }

    let arenaCheck = checkTokenArena(level, sx, sy, sz, isAquaticBoss);
    if (!arenaCheck.ok) {
      if (arenaCheck.reason === 'needs_water') {
        player.tell(Text.blue('[Aquatic Arena Too Shallow] ').append(Text.gray(`${cfg.name} needs a clear 7x6x7 submerged ocean water arena 7 blocks ahead! (Token NOT consumed).`)));
      } else if (arenaCheck.reason === 'too_wet') {
        player.tell(Text.red('[Land Arena Flooded] ').append(Text.gray(`${cfg.name} cannot be summoned in water — move away from lakes/oceans! (Token NOT consumed).`)));
      } else if (arenaCheck.reason === 'lava') {
        player.tell(Text.red('[Arena Hazardous] ').append(Text.gray('Clear away from lava before summoning a Boss! (Token NOT consumed).')));
      } else {
        player.tell(Text.red('[Arena Blocked] ').append(Text.gray(`You need a clear 7x6x7 open ${isAquaticBoss ? 'underwater ' : ''}arena 7 blocks in front of you! (Token NOT consumed).`)));
      }
      return;
    }

    // Consume 1 Token & start 3-second Cinematic Blood Moon Summoning Ritual!
    try { if (typeof event.cancel === 'function') event.cancel(); } catch (ec) {}
    _tokenSummonCd[uid] = curTick;
    try { stack.shrink(1); } catch (e) {}

    let dim = getDimIdSafe(level);
    let fxX = sx + 0.5, fxY = sy + 0.3, fxZ = sz + 0.5;
    let summonerName = bossPlayerName(player) || 'A challenger';
    if (level.server != null) {
      level.server.tell(
        Text.darkRed('[BLOOD MOON RITUAL] ')
          .append(Text.white(summonerName))
          .append(Text.gray(' is summoning '))
          .append(Text.red(`${cfg.name} (Tier ${tier})`))
          .append(Text.gold(isAquaticBoss ? ' beneath the waves — manifesting in 3s!' : ' — manifesting in 3s!'))
      );
    }

    const pulseRitual = (rad, pitch) => {
      try {
        let pRing = isAquaticBoss ? 'SOUL_FIRE_FLAME' : 'FLAME';
        if (typeof RpgBridge.spawnBeaconFx === 'function') RpgBridge.spawnBeaconFx(level, pRing, 'TRIAL_SPAWNER_DETECTION_OMINOUS', fxX, fxY, fxZ, rad, 14.0);
        else if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(level, pRing, fxX, fxY + 0.2, fxZ, rad, 24, 0.05);
        if (typeof RpgBridge.spawnFx === 'function') RpgBridge.spawnFx(level, 'REVERSE_PORTAL', fxX, fxY + 1.5, fxZ, 18, 0.8, 1.4, 0.8, 0.08);
        if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(level, fxX, fxY, fxZ, 'minecraft:block.beacon.activate', 0.90, pitch);
      } catch (e) {}
    };

    pulseRitual(3.6, 0.85);
    if (level.server != null) {
      level.server.scheduleInTicks(20, () => pulseRitual(2.8, 1.15));
      level.server.scheduleInTicks(40, () => pulseRitual(1.8, 1.45));
      level.server.scheduleInTicks(60, () => {
        try {
          let extraNbt = '{Tags:["rpg_token_summoned"],Is_Act:1b,IsAct:1b,Init:1b,Awake:1b}';
          level.server.runCommandSilent(`execute in ${dim} run summon ${chosen} ${fxX.toFixed(2)} ${(sy + 0.2).toFixed(2)} ${fxZ.toFixed(2)} ${extraNbt}`);
          if (typeof RpgBridge.spawnExpandingShockwaveFx === 'function') RpgBridge.spawnExpandingShockwaveFx(level, isAquaticBoss ? 'SOUL_FIRE_FLAME' : 'FLAME', 'END_ROD', fxX, fxY + 0.4, fxZ, 6.0, true);
          if (typeof RpgBridge.spawnStarburstFx === 'function') RpgBridge.spawnStarburstFx(level, 'TRIAL_SPAWNER_DETECTION_OMINOUS', 'END_ROD', fxX, fxY + 1.8, fxZ, 4.2);
          if (typeof RpgBridge.spawnFx === 'function') RpgBridge.spawnFx(level, 'SONIC_BOOM', fxX, fxY + 1.5, fxZ, 1, 0, 0, 0, 0);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(level, fxX, fxY, fxZ, 'minecraft:entity.wither.spawn', 0.85, 0.90);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(level, fxX, fxY, fxZ, 'minecraft:entity.lightning_bolt.thunder', 0.70, 1.0);
        } catch (ex) {
          console.error('[ModpackGenGen] Boss token summon error: ' + ex);
        }
      });
    }
  } catch (err) {
    console.error('[ModpackGenGen] Boss token click error: ' + err);
  }
});
