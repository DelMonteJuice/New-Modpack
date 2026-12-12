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
// 08_masks_and_antifarm.js — Anonymous Assassin Masks + Unified Anti-Cheese
// Combat Progression & Anti-Farm Engine (NeoForge 1.21.1 / KubeJS 2101.7.2) [v18.2]
//
// ZERO-CHEESE GUARANTEES:
// 1. Spawner / Apothic Spawner / Trial Spawner / Egg / Dispenser / Bred mobs -> 0 RPG Skill XP (Vanilla XP orbs allowed!)
// 2. Fall-drop / Crusher / Magma / Campfire softened mobs (< 60% player combat dmg) -> 0 RPG Skill XP (Vanilla XP orbs allowed!)
// 3. Crammed mob grinders (>= 7 same mob type in 4x4x4 chute) -> 0 RPG Skill XP (Vanilla XP orbs allowed!)
// 4. 48x48 Region Cap (3x3 chunks): max 16 rewarded regular kills (<80 HP) per mob type per region per 10 min
// 5. Rolling Global Anti-Grinder Cap: max 40 regular mob kills (<80 HP) per player per 10 min (Elites >=80 HP & Bosses UNCAPPED!)
// 6. Stationary Kill-Box / AFK Macro Lock: 5+ kills within 2.0m pauses Skill XP until player moves & explores!
// 7. ZERO PvP Skill XP (eliminates alt-account boosting!)
// 8. Bosses immune to suffocation, cramming, drowning & boat/minecart trapping + >=50% real player combat dmg required!
// ============================================================================

const MaskIncomingEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent');
const MaskPostDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post');
const MaskLivingEntity = Java.loadClass('net.minecraft.world.entity.LivingEntity');
const MaskEquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot');
const MaskAABB = Java.loadClass('net.minecraft.world.phys.AABB');

let MaskFinalizeSpawnEvent = null;
let CuriosApiClass = null;
let MaskCombatKillPacket = null;
let MaskJavaList = null;
try { MaskFinalizeSpawnEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.FinalizeSpawnEvent'); } catch (e) {}
try { CuriosApiClass = Java.loadClass('top.theillusivec4.curios.api.CuriosApi'); } catch (e) {}
try { MaskCombatKillPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundPlayerCombatKillPacket'); } catch (e) {}
try { MaskJavaList = Java.loadClass('java.util.List'); } catch (e) {}

const MASK_IDS = {
  'kubejs:phantom_mask': true,
  'kubejs:bloodmoon_mask': true,
  'kubejs:iron_visage': true
};

const ANTIFARM_OATH_FOCUS = [
  ['oath_warrior', 'focus_warrior'], ['oath_tank', 'focus_tank'], ['oath_mage', 'focus_mage'],
  ['oath_archer', 'focus_archer'], ['oath_gunslinger', 'focus_gunslinger'],
  ['oath_engineer', 'focus_engineer'], ['oath_cook', 'focus_cook']
];

const NON_HOSTILE_FILTER = [
  'dummy', 'villager', 'wandering_trader', 'iron_golem', 'snow_golem',
  'cow', 'sheep', 'pig', 'chicken', 'horse', 'donkey', 'mule', 'llama',
  'rabbit', 'cat', 'wolf', 'parrot', 'axolotl', 'squid', 'cod', 'salmon',
  'pufferfish', 'tropical_fish', 'turtle', 'fox', 'bee', 'goat', 'frog',
  'allay', 'camel', 'sniffer', 'armadillo', 'bat', 'armor_stand', 'slime',
  'magma_cube', 'silverfish', 'endermite'
];

let _maskedTeamInit = false;
let _maskCheckTick = 0;
let _antifarmPruneTick = 0;
let _regionMobKills = {};     // dim:rx:rz:mobType -> { count, startTick } (48x48 block region!)
let _globalMobCap = {};       // playerUid -> { count, startTick } (rolling 10-min cap on regular mobs)
let _killBoxTracker = {};     // playerUid -> { x, z, yaw, kills, warned }
let _mobPlayerDmg = {};       // mobUuid -> { total, totalAll, maxHp, byPlayer: { puid: dmg }, lastTick }
let _bossCheeseHudCd = {};    // playerUid -> tick
let _farmWarnCd = {};         // playerUid -> tick
let _cramScanCache = {};      // mobUuid -> { tick, crammed } (avoids duplicate AABB scan per death)
let _lastPvpHitBy = {};       // victimUuid -> { killerUid, masked, maskType, tick } (blocks indirect fall/fire/DoT mask leaks!)

function maskGameTick(level) {
  try { if (level != null && typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { if (level != null) return Number(level.time) || 0; } catch (e) {}
  return 0;
}

function maskPlayerName(player) {
  if (player == null) return 'Unknown';
  try {
    if (typeof player.getGameProfile === 'function') {
      let gp = player.getGameProfile();
      if (gp != null && typeof gp.getName === 'function') return String(gp.getName());
    }
  } catch (e) {}
  try { if (player.username) return String(player.username); } catch (e) {}
  return 'Player';
}

function resolveCombatPlayer(source, target, now) {
  if (source != null) {
    try { if (source.player != null) return source.player; } catch (e) {}
    try { let a = source.actual; if (a != null && a.isPlayer()) return a; } catch (e) {}
    try {
      if (typeof source.getEntity === 'function') {
        let e = source.getEntity();
        if (e != null) {
          if (e.isPlayer()) return e;
          // Credit Iron's Spellbooks / Evoker summons to their player owner
          try { if (typeof e.getOwner === 'function') { let o = e.getOwner(); if (o != null && o.isPlayer()) return o; } } catch (ex) {}
          try { if (e.owner != null && e.owner.isPlayer()) return e.owner; } catch (ex2) {}
        }
      }
    } catch (ex3) {}
  }
  // Artificer Mech / Big Cannon pilot credit from 01_combat_classes_and_mechs.js
  if (target != null && target.level != null) {
    try {
      let pTick = Number(target.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
      if (pTick > 0 && Math.abs(now - pTick) <= 2) {
        let pUid = String(target.persistentData.getString('rpg_mech_pilot_uuid') || '');
        if (pUid) {
          let pls = target.level.players;
          for (let i = 0; i < pls.size(); i++) {
            let p = pls.get(i);
            if (p != null && String(p.uuid) === pUid) return p;
          }
        }
      }
    } catch (e) {}
  }
  return null;
}

function getCuriosHeadStack(player) {
  if (player == null || CuriosApiClass == null) return null;
  try {
    let opt = CuriosApiClass.getCuriosInventory(player);
    if (opt != null && opt.isPresent()) {
      let inv = opt.get();
      let handlerOpt = inv.getStacksHandler('head');
      if (handlerOpt != null && handlerOpt.isPresent()) {
        let stacks = handlerOpt.get().getStacks();
        let slots = stacks.getSlots();
        for (let i = 0; i < slots; i++) {
          let st = stacks.getStackInSlot(i);
          if (st != null && !st.isEmpty() && MASK_IDS[String(st.id)]) return st;
        }
      }
    }
  } catch (e) {}
  return null;
}

function getEquippedMaskStack(player) {
  if (player == null || !player.isPlayer()) return null;
  try {
    let head = null;
    if (typeof player.getItemBySlot === 'function') head = player.getItemBySlot(MaskEquipmentSlot.HEAD);
    if (head == null || head.isEmpty()) head = player.headArmorItem;
    if (head != null && !head.isEmpty() && MASK_IDS[String(head.id)]) return head;
  } catch (e) {}
  return getCuriosHeadStack(player);
}

RpgBridge.getMaskType = function(player) {
  let st = getEquippedMaskStack(player);
  return st != null ? String(st.id) : '';
};

RpgBridge.isMasked = function(player) {
  return getEquippedMaskStack(player) != null;
};

function damageMaskDurability(player, dmgAmount) {
  let st = getEquippedMaskStack(player);
  if (st == null || st.isEmpty()) return;
  try {
    let maxD = Number(st.maxDamage) || 120;
    let cur = typeof st.getDamageValue === 'function' ? (Number(st.getDamageValue()) || 0) : (Number(st.damageValue) || 0);
    let next = cur + dmgAmount;
    if (next >= maxD) {
      st.shrink(1);
      player.tell(Text.darkRed('[Assassin Mask] ').append(Text.gray('Your mask shattered from the strain of anonymity!')));
    } else {
      if (typeof st.setDamageValue === 'function') st.setDamageValue(next);
      else st.damageValue = next;
    }
  } catch (e) {}
}

// [v24.10] Scrub victim's CombatTracker & KillCredit BEFORE ServerPlayer.die() constructs the red Death Screen!
function scrubVictimCombatTracker(victim) {
  if (victim == null) return;
  try { if (typeof victim.setLastHurtByPlayer === 'function') victim.setLastHurtByPlayer(null); } catch (e) {}
  try { if (typeof victim.setLastHurtByMob === 'function') victim.setLastHurtByMob(null); } catch (e) {}
  try {
    let ct = typeof victim.getCombatTracker === 'function' ? victim.getCombatTracker() : null;
    if (ct == null) return;
    let fields = ct.getClass().getDeclaredFields();
    for (let i = 0; i < fields.length; i++) {
      let f = fields[i];
      try {
        f.setAccessible(true);
        let val = f.get(ct);
        if (val != null && ((MaskJavaList != null && val instanceof MaskJavaList) || typeof val.clear === 'function')) {
          val.clear();
        }
      } catch (ef) {}
    }
  } catch (e2) {}
}

function findPlayerByUuidMask(level, uuidStr) {
  if (level == null || !uuidStr) return null;
  try {
    let pls = level.server != null ? level.server.players : level.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p != null && String(p.uuid) === uuidStr) return p;
    }
  } catch (e) {}
  return null;
}

function warnAntiFarmOnce(player, now, msg) {
  try {
    let uid = String(player.uuid);
    if (_farmWarnCd[uid] && (now - _farmWarnCd[uid]) < 400) return;
    _farmWarnCd[uid] = now;
    player.tell(Text.red('[Anti-Cheese] ').append(Text.gray(msg)));
  } catch (e) {}
}

function isBossEntity(entity) {
  if (entity == null || entity.isPlayer()) return false;
  try {
    let tid = String(entity.type).toLowerCase();
    if (tid.includes('dummy')) return false;
  } catch (e0) {}
  if (Number(entity.maxHealth) >= 150.0) return true;
  try {
    if (typeof RpgBridge.isRegisteredBoss === 'function' && RpgBridge.isRegisteredBoss(String(entity.type))) return true;
  } catch (e) {}
  return false;
}

function isNonHostileOrCheeseMob(entity) {
  if (entity == null || !entity.isLiving() || entity.isPlayer()) return true;
  try {
    if (Number(entity.maxHealth) < 12.0) return true;
    let tid = String(entity.type).toLowerCase();
    for (let i = 0; i < NON_HOSTILE_FILTER.length; i++) {
      if (tid.includes(NON_HOSTILE_FILTER[i])) return true;
    }
    if (typeof entity.isTame === 'function' && entity.isTame()) return true;
  } catch (e) {}
  return false;
}

// ============================================================================
// 1. REAL SPAWNER / EGG / BREEDING MOB TAGGING VIA NEOFORGE FinalizeSpawnEvent
// ============================================================================
if (MaskFinalizeSpawnEvent != null) {
  NativeEvents.onEvent(MaskFinalizeSpawnEvent, event => {
    try {
      let ent = event.getEntity();
      if (ent == null || ent.isPlayer()) return;
      let st = '';
      try { st = String(event.getSpawnType()).toUpperCase(); } catch (e) {}
      if (st === 'SPAWNER' || st === 'TRIAL_SPAWNER') { // [v24.31.2]
        if (!isBossEntity(ent)) {
          ent.persistentData.putBoolean('rpg_spawner_mob', true);
          ent.persistentData.putBoolean('rpg_real_spawner', true);
        }
      } else if (st === 'SPAWN_EGG' || st === 'DISPENSER' || st === 'BREEDING' || st === 'REINFORCEMENT') {
        if (!isBossEntity(ent)) {
          ent.persistentData.putBoolean('rpg_spawner_mob', true);
          ent.persistentData.putBoolean('rpg_cheese_spawn', true);
        }
      }
    } catch (e) {}
  });
}

// ============================================================================
// 2. REAL PLAYER COMBAT DAMAGE TRACKER (60% MOB / 50% BOSS ANTI-CHEESE GATE!)
// ============================================================================
NativeEvents.onEvent(MaskPostDamageEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || target.level == null || target.level.clientSide) return;
    let dealt = Number(event.getNewDamage());
    if (isNaN(dealt) || dealt <= 0.1) return;

    let now = maskGameTick(target.level);
    let attacker = resolveCombatPlayer(event.getSource(), target, now);

    // [v24.10] Track recent PvP hits (12s window) so masked fall/fire/burn/DoT kills stay 100% anonymous!
    if (target.isPlayer()) {
      if (attacker != null && String(attacker.uuid) !== String(target.uuid)) {
        let attMasked = typeof RpgBridge.isMasked === 'function' ? RpgBridge.isMasked(attacker) : false;
        let attMaskType = attMasked && typeof RpgBridge.getMaskType === 'function' ? RpgBridge.getMaskType(attacker) : '';
        _lastPvpHitBy[String(target.uuid)] = {
          killerUid: String(attacker.uuid),
          masked: attMasked,
          maskType: attMaskType,
          tick: now
        };
      }
      return;
    }

    // [v24.23] Track BOTH total damage from ANY source AND real player damage!
    // Prevents false Anti-Cheese flags on multi-part/scaled bosses while still catching 1-HP fall/lava/trap farms!
    let tid = String(target.uuid);
    let rec = _mobPlayerDmg[tid];
    if (!rec) {
      rec = { total: 0.0, totalAll: 0.0, maxHp: Math.max(1.0, Number(target.maxHealth) || 20.0), byPlayer: {}, lastTick: now, isBoss: isBossEntity(target) };
      _mobPlayerDmg[tid] = rec;
    }
    rec.maxHp = Math.max(rec.maxHp, Number(target.maxHealth) || 20.0);
    rec.totalAll += dealt;
    rec.lastTick = now;

    if (attacker != null) {
      let puid = String(attacker.uuid);
      rec.total += dealt;
      rec.byPlayer[puid] = (rec.byPlayer[puid] || 0.0) + dealt;
      if (isBossEntity(target) && target.vehicle != null) {
        try { target.stopRiding(); } catch (e) {}
      }
    }
  } catch (e) {}
});

RpgBridge.getPlayerDamageShare = function(entity) {
  if (entity == null) return { totalPlayerDmg: 0, totalAllDmg: 0, ratio: 0, contributors: {} };
  let tid = String(entity.uuid);
  let rec = _mobPlayerDmg[tid];
  let maxHp = Math.max(1.0, Number(entity.maxHealth) || 20.0);
  if (!rec) return { totalPlayerDmg: 0, totalAllDmg: 0, ratio: 0, contributors: {} };
  let denom = rec.totalAll > 0.5 ? rec.totalAll : Math.max(maxHp, rec.maxHp);
  // For regular mobs (<150 HP), still require player damage against maxHp to stop unlogged pre-weakened mobs
  if (!rec.isBoss && !isBossEntity(entity)) {
    denom = Math.max(denom, maxHp * 0.85);
  }
  let ratio = Math.min(1.0, rec.total / Math.max(1.0, denom));
  return { totalPlayerDmg: rec.total, totalAllDmg: rec.totalAll, ratio: ratio, contributors: rec.byPlayer };
};

RpgBridge.clearEntityDamageShare = function(entity) {
  if (entity == null) return;
  try { delete _mobPlayerDmg[String(entity.uuid)]; } catch (e) {}
};

// ============================================================================
// 3. ANONYMOUS MASK NAMETAG HIDING + PERIODIC CLEANUP
// ============================================================================
ServerEvents.loaded(event => {
  try {
    event.server.runCommandSilent('gamerule showDeathMessages false');
    event.server.runCommandSilent('team add rpg_masked');
    event.server.runCommandSilent('team modify rpg_masked nametagVisibility never');
    event.server.runCommandSilent('team modify rpg_masked friendlyFire true');
    event.server.runCommandSilent('team modify rpg_masked collisionRule pushOtherTeams');
    _maskedTeamInit = true;
  } catch (e) {}
});

ServerEvents.tick(event => {
  try {
    _antifarmPruneTick++;
    if (_antifarmPruneTick >= 1200) {
      _antifarmPruneTick = 0;
      if (Object.keys(_regionMobKills).length > 300) _regionMobKills = {};
      if (Object.keys(_globalMobCap).length > 100) _globalMobCap = {};
      if (Object.keys(_killBoxTracker).length > 100) _killBoxTracker = {};
      if (Object.keys(_mobPlayerDmg).length > 400) {
        let nowP08 = 0;
        try { nowP08 = maskGameTick(event.server.overworld()); } catch (ep8) {}
        let mk08 = Object.keys(_mobPlayerDmg);
        for (let mi = 0; mi < mk08.length; mi++) {
          let r08 = _mobPlayerDmg[mk08[mi]];
          if (!r08 || (!r08.isBoss && (nowP08 - r08.lastTick) > 6000) || (nowP08 - r08.lastTick) > 24000) {
            delete _mobPlayerDmg[mk08[mi]];
          }
        }
      }
      if (Object.keys(_bossCheeseHudCd).length > 100) _bossCheeseHudCd = {};
      if (Object.keys(_farmWarnCd).length > 100) _farmWarnCd = {};
      if (Object.keys(_cramScanCache).length > 400) _cramScanCache = {};
      if (Object.keys(_lastPvpHitBy).length > 100) _lastPvpHitBy = {};
    }

    _maskCheckTick++;
    if (_maskCheckTick < 20) return;
    _maskCheckTick = 0;

    if (!_maskedTeamInit) {
      try {
        event.server.runCommandSilent('gamerule showDeathMessages false');
        event.server.runCommandSilent('team add rpg_masked');
        event.server.runCommandSilent('team modify rpg_masked nametagVisibility never');
        event.server.runCommandSilent('team modify rpg_masked friendlyFire true');
        _maskedTeamInit = true;
      } catch (e) {}
    }

    let players = event.server.players;
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p == null || !p.isAlive()) continue;
      let uname = maskPlayerName(p);
      if (!uname) continue;
      let isMasked = typeof RpgBridge.isMasked === 'function' ? RpgBridge.isMasked(p) : false;
      let wasMasked = false;
      try { wasMasked = p.tags.contains('rpg_masked_active'); } catch (e) {}

      if (isMasked && !wasMasked) {
        try { p.tags.add('rpg_masked_active'); } catch (e) {}
        event.server.runCommandSilent(`team join rpg_masked ${uname}`);
        p.tell(Text.darkGray('[Assassin Veil] ').append(Text.lightPurple('Your nametag and PvP kill identity are now concealed.')));
      } else if (!isMasked && wasMasked) {
        try { p.tags.remove('rpg_masked_active'); } catch (e) {}
        event.server.runCommandSilent(`team leave ${uname}`);
        p.tell(Text.darkGray('[Assassin Veil] ').append(Text.gray('Mask removed — your identity is visible again.')));
      }
    }
  } catch (e) {}
});

// ============================================================================
// 4. ANTI-FARM CHECKER (SPAWNER / CRAMMED / FALL-DROPPED / 48x48 REGION / AFK)
// ============================================================================
function isSpawnerOrCrammedMob(entity) {
  if (entity == null || entity.isPlayer() || entity.level == null) return false;
  if (isBossEntity(entity)) return false;
  try {
    if (entity.persistentData && (entity.persistentData.getBoolean('rpg_spawner_mob') || entity.persistentData.getBoolean('rpg_farm_flagged'))) {
      return true;
    }
  } catch (e) {}
  let eid = String(entity.uuid);
  let now = maskGameTick(entity.level);
  let cached = _cramScanCache[eid];
  if (cached && (now - cached.tick) <= 10) return cached.crammed;
  try {
    let box = new MaskAABB(
      Number(entity.x) - 2.0, Number(entity.y) - 2.0, Number(entity.z) - 2.0,
      Number(entity.x) + 2.0, Number(entity.y) + 2.0, Number(entity.z) + 2.0
    );
    let list = entity.level.getEntitiesOfClass(MaskLivingEntity, box);
    let sameType = 0;
    let tid = String(entity.type);
    for (let i = 0; i < list.size(); i++) {
      let other = list.get(i);
      if (other != null && String(other.type) === tid) {
        sameType++;
        if (sameType >= 7) break;
      }
    }
    let crammed = sameType >= 7;
    _cramScanCache[eid] = { tick: now, crammed: crammed };
    if (crammed) {
      entity.persistentData.putBoolean('rpg_farm_flagged', true);
      return true;
    }
  } catch (e) {}
  return false;
}

RpgBridge.dungeonXpV29 = false; // [v24.31.2] Reset before 11_dungeon_structure_xp.js loads
RpgBridge.antifarm08Patched = true;
RpgBridge.isMobCrammed = function(entity) {
  if (entity == null || entity.isPlayer() || entity.level == null || isBossEntity(entity)) return false;
  try { if (entity.persistentData && entity.persistentData.getBoolean('rpg_farm_flagged')) return true; } catch (e) {}
  let eid = String(entity.uuid);
  let now = maskGameTick(entity.level);
  let cached = _cramScanCache[eid];
  if (cached && (now - cached.tick) <= 10) return cached.crammed;
  try {
    let box = new MaskAABB(Number(entity.x) - 2.0, Number(entity.y) - 2.0, Number(entity.z) - 2.0, Number(entity.x) + 2.0, Number(entity.y) + 2.0, Number(entity.z) + 2.0);
    let list = entity.level.getEntitiesOfClass(MaskLivingEntity, box);
    let sameType = 0, tid = String(entity.type);
    for (let i = 0; i < list.size(); i++) { let o = list.get(i); if (o != null && String(o.type) === tid) { sameType++; if (sameType >= 7) break; } }
    let crammed = sameType >= 7;
    _cramScanCache[eid] = { tick: now, crammed: crammed };
    if (crammed) { entity.persistentData.putBoolean('rpg_farm_flagged', true); return true; }
  } catch (e2) {}
  return false;
};
RpgBridge.isStationaryKillBox = function(player, skipCounters) {
  if (player == null || player.level == null) return false;
  let now = maskGameTick(player.level), puid = String(player.uuid);
  try {
    let cx = Number(player.x) || 0, cz = Number(player.z) || 0, cyaw = (typeof player.getYRot === 'function' ? (Number(player.getYRot()) || 0) : 0);
    let kb = _killBoxTracker[puid];
    if (kb) {
      let moved = Math.sqrt((cx - kb.x) * (cx - kb.x) + (cz - kb.z) * (cz - kb.z));
      if (moved < 2.0) {
        if (!skipCounters) kb.kills++;
        if (kb.kills >= 5) { warnAntiFarmOnce(player, now, 'Stationary kill-box detected — explore & move to keep earning Skill XP!'); return true; }
      } else if (!skipCounters) { kb.x = cx; kb.z = cz; kb.yaw = cyaw; kb.kills = 1; }
    } else if (!skipCounters) { _killBoxTracker[puid] = { x: cx, z: cz, yaw: cyaw, kills: 1 }; }
  } catch (e) {}
  return false;
};
RpgBridge.awardSkillTreeXp = function(player, coreXp, classXp, focusXp) {
  if (player == null || player.level == null || player.level.server == null) return;
  let uname = maskPlayerName(player);
  if (!uname) return;
  let srv = player.level.server;
  if (coreXp > 0) srv.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:core_stats ${coreXp}`);
  if (classXp > 0) srv.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:class_mastery ${classXp}`);
  if (focusXp > 0) {
    let pTags = player.tags;
    for (let f = 0; f < ANTIFARM_OATH_FOCUS.length; f++) {
      let pair = ANTIFARM_OATH_FOCUS[f]; let oathTag = pair[0], fCat = pair[1];
      if (pTags.contains(oathTag)) { srv.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:${fCat} ${focusXp}`); break; }
    }
  }
};
RpgBridge.isFarmThrottled = function(player, targetEntity, skipCounters) {
  if (player == null || targetEntity == null || player.level == null) return false;
  if (targetEntity.isPlayer()) return true; // ZERO PvP Skill XP!
  if (isBossEntity(targetEntity)) return false; // Bosses governed by 02_boss_scaling_and_loot.js + 50% dmg gate
  if (isNonHostileOrCheeseMob(targetEntity)) return true;

  let now = maskGameTick(player.level);
  let puid = String(player.uuid);

  // 1. Spawner / Egg / Dispenser / Bred / Crammed mob -> ALWAYS throttled!
  if (isSpawnerOrCrammedMob(targetEntity)) return true;

  // 2. Stationary Kill-Box / AFK Macro Check (5+ kills within 2.0m radius)
  try {
    let cx = Number(player.x) || 0, cz = Number(player.z) || 0, cyaw = (typeof player.getYRot === 'function' ? (Number(player.getYRot()) || 0) : 0);
    let kb = _killBoxTracker[puid];
    if (kb) {
      let moved = Math.sqrt((cx - kb.x) * (cx - kb.x) + (cz - kb.z) * (cz - kb.z));
      if (moved < 2.0) {
        if (!skipCounters) kb.kills++;
        if (kb.kills >= 5) {
          warnAntiFarmOnce(player, now, 'Stationary kill-box detected — explore & move to keep earning Skill XP!');
          return true;
        }
      } else if (!skipCounters) {
        kb.x = cx; kb.z = cz; kb.yaw = cyaw; kb.kills = 1;
      }
    } else if (!skipCounters) {
      _killBoxTracker[puid] = { x: cx, z: cz, yaw: cyaw, kills: 1 };
    }
  } catch (e) {}

  // 3 & 4. Regular Mob Caps (< 80 HP ONLY — Dungeon Elites >= 80 HP & Bosses are 100% UNCAPPED!)
  if (Number(targetEntity.maxHealth) < 80.0) {
    // 48x48 Block Region Cap: max 16 rewarded kills of same regular mob type per 10 minutes (12000 ticks)
    let rx = Math.floor(Number(targetEntity.x) / 48.0);
    let rz = Math.floor(Number(targetEntity.z) / 48.0);
    let rKey = String(player.level.dimension) + ':' + rx + ':' + rz + ':' + String(targetEntity.type);
    let rRec = _regionMobKills[rKey];
    if (rRec && (now - rRec.startTick) < 12000 && rRec.count >= 16) {
      warnAntiFarmOnce(player, now, 'Region mob-farm limit reached (16 kills / 10m in this 48x48 area) — push deeper into dungeons or hunt Elites/Bosses!');
      return true;
    }

    // Rolling Global Regular-Mob Cap: max 40 regular mobs (< 80 HP) per 10 minutes (12000 ticks)
    let gRec = _globalMobCap[puid];
    if (gRec && (now - gRec.startTick) < 12000 && gRec.count >= 40) {
      warnAntiFarmOnce(player, now, 'Regular mob Skill XP cap reached (40 / 10m) — fight Dungeon Elites (80+ HP) or Bosses for uncapped Skill XP!');
      return true;
    }
  }
  return false;
};

// ============================================================================
// 5. UNIFIED DEATH HANDLER: ANONYMOUS PVP MASKS + ANTI-CHEESE COMBAT SKILL XP
// ============================================================================
EntityEvents.death(event => {
  try {
    let entity = event.entity;
    if (entity == null || entity.level == null || entity.level.clientSide) return;
    let level = entity.level;
    let now = maskGameTick(level);
    let killer = resolveCombatPlayer(event.source, entity, now);

    // --- A. PLAYER DEATH (100% ANONYMOUS ASSASSIN MASKS — CHAT + VICTIM DEATH SCREEN + INDIRECT KILLS) ---
    if (entity.isPlayer()) {
      if (level.server == null) return;
      let victimUid = String(entity.uuid);
      let victimName = maskPlayerName(entity);
      let recentPvp = _lastPvpHitBy[victimUid];
      delete _lastPvpHitBy[victimUid];

      // Resolve indirect killers (fall/fire/burn/poison/wither) via vanilla getKillCredit() or 12s PvP tracker!
      if (killer == null) {
        try {
          let kc = typeof entity.getKillCredit === 'function' ? entity.getKillCredit() : null;
          if (kc != null && kc.isPlayer() && String(kc.uuid) !== victimUid) killer = kc;
        } catch (ek) {}
      }
      if (killer == null && recentPvp && (now - recentPvp.tick) <= 240) {
        let foundK = findPlayerByUuidMask(level, recentPvp.killerUid);
        if (foundK != null && String(foundK.uuid) !== victimUid) killer = foundK;
      }

      let killerCurrentlyMasked = killer != null && String(killer.uuid) !== victimUid &&
        typeof RpgBridge.isMasked === 'function' && RpgBridge.isMasked(killer);
      let recentMaskedKill = recentPvp != null && (now - recentPvp.tick) <= 240 && recentPvp.masked &&
        (killer == null || String(killer.uuid) === recentPvp.killerUid);

      if (killerCurrentlyMasked || recentMaskedKill) {
        let mType = killerCurrentlyMasked && typeof RpgBridge.getMaskType === 'function'
          ? RpgBridge.getMaskType(killer)
          : (recentPvp ? (recentPvp.maskType || '') : '');
        if (killer != null && killerCurrentlyMasked) {
          damageMaskDurability(killer, 10);
          if (mType === 'kubejs:bloodmoon_mask') {
            killer.potionEffects.add('minecraft:speed', 60, 1);
            killer.potionEffects.add('minecraft:invisibility', 60, 0);
            killer.tell(Text.darkRed('[Blood Moon Veil] ').append(Text.gray('Shadow Cloak + Speed II triggered!')));
          }
        }

        // 1. Scrub CombatTracker + KillCredit BEFORE ServerPlayer.die() sends the victim's Death Screen packet!
        scrubVictimCombatTracker(entity);

        let anonDeathMsg = Text.darkRed('☠ ')
          .append(Text.red(victimName))
          .append(Text.gray(' was eliminated by an '))
          .append(Text.darkGray('||| '))
          .append(Text.darkRed('Unknown Assassin'))
          .append(Text.darkGray(' |||'));

        // 2. Broadcast anonymous message in global chat (no killer name, no weapon, no relic!)
        level.server.tell(anonDeathMsg);

        // 3. Replace victim's red "You Died!" screen text with the exact anonymous message 1 tick later!
        if (MaskCombatKillPacket != null) {
          let victimRef = entity;
          let srvRef = level.server;
          srvRef.scheduleInTicks(1, () => {
            try {
              if (victimRef != null && !victimRef.isAlive() && victimRef.connection != null) {
                let vid = typeof victimRef.getId === 'function' ? victimRef.getId() : victimRef.id;
                victimRef.connection.send(new MaskCombatKillPacket(vid, anonDeathMsg));
              }
            } catch (ep) {}
          });
        }
        return;
      }

      try {
        let msg = entity.getCombatTracker().getDeathMessage();
        if (msg != null) level.server.tell(msg);
      } catch (e) {
        level.server.tell(Text.gray(`${victimName} died.`));
      }
      return;
    }

    // --- B. BOSSES HANDLED BY 02_boss_scaling_and_loot.js (DO NOT DOUBLE-GRANT!) ---
    if (isBossEntity(entity)) return;

    // --- C. UNIFIED ANTI-CHEESE HOSTILE MOB SKILL XP ---
    let eid = String(entity.uuid);
    let dmgInfo = typeof RpgBridge.getPlayerDamageShare === 'function' ? RpgBridge.getPlayerDamageShare(entity) : null;
    delete _mobPlayerDmg[eid];

    if (killer == null || level.server == null || isNonHostileOrCheeseMob(entity)) return;

    // Require >= 60% real player combat damage (kills 1-HP fall-drop & crusher farms!)
    if (dmgInfo == null || dmgInfo.ratio < 0.60) {
      entity.persistentData.putBoolean('rpg_farm_flagged', true);
      warnAntiFarmOnce(killer, now, 'Mob was weakened by fall/trap damage (<60% player dmg) — 0 Skill XP (Vanilla XP orbs still drop!)');
      return;
    }

    let dngEval = null; // [v24.31.2] Dungeon Structure Skill XP + Anti-Abuse Spawner Budget
    if (RpgBridge.dungeonXpV29 && typeof RpgBridge.evaluateDungeonMobXp === 'function') {
      dngEval = RpgBridge.evaluateDungeonMobXp(killer, entity, now);
      if (!dngEval || !dngEval.allowed) return;
    } else {
      if (typeof RpgBridge.isFarmThrottled === 'function' && RpgBridge.isFarmThrottled(killer, entity, false)) return;
    }
    let xpMult = (dngEval && dngEval.mult) ? Number(dngEval.mult) : 1.0;
    let isDngSpawnerKill = Boolean(dngEval && dngEval.isDungeonSpawner);
    let puid = String(killer.uuid);
    let maxHp = Math.min(149.0, Math.max(12.0, Number(entity.maxHealth) || 20.0));
    if (maxHp < 80.0 && !isDngSpawnerKill) {
      let rx = Math.floor(Number(entity.x) / 48.0);
      let rz = Math.floor(Number(entity.z) / 48.0);
      let rKey = String(level.dimension) + ':' + rx + ':' + rz + ':' + String(entity.type);
      let rRec = _regionMobKills[rKey];
      if (!rRec || (now - rRec.startTick) >= 12000) rRec = { count: 0, startTick: now };
      rRec.count++;
      _regionMobKills[rKey] = rRec;

      let gRec = _globalMobCap[puid];
      if (!gRec || (now - gRec.startTick) >= 12000) gRec = { count: 0, startTick: now };
      gRec.count++;
      _globalMobCap[puid] = gRec;
    }
    let coreXp = Math.max(6, Math.round((4 + maxHp * 0.30) * xpMult));
    let classXp = Math.max(5, Math.round(coreXp * 0.82));
    let focusXp = Math.max(6, Math.round(coreXp * 0.95));

    let uname = maskPlayerName(killer);
    if (!uname) return;
    level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:core_stats ${coreXp}`);
    level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:class_mastery ${classXp}`);
    let pTags = killer.tags;
    for (let f = 0; f < ANTIFARM_OATH_FOCUS.length; f++) {
      let [oathTag, fCat] = ANTIFARM_OATH_FOCUS[f];
      if (pTags.contains(oathTag)) {
        level.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:${fCat} ${focusXp}`);
        break;
      }
    }
  } catch (e) {}
});

// ============================================================================
// 6. [v24.11] VANILLA XP FARMS ENABLED!
//    Vanilla XP orbs drop normally from mob farms & spawners for Enchanting,
//    Anvils & Mending, while RPG Skill Tree XP ([K]) stays 100% Anti-Farm locked!
// ============================================================================

// ============================================================================
// 7. BOSS ANTI-CHEESE: IMMUNE TO SUFFOCATION / CRAMMING / DROWNING + WALL TRAP
// ============================================================================
NativeEvents.onEvent(MaskIncomingEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || target.isPlayer() || target.level == null || target.level.clientSide) return;
    if (!isBossEntity(target)) return;

    // Eject Boss from boats/minecarts immediately
    if (target.vehicle != null) {
      try { target.stopRiding(); } catch (e) {}
    }

    let dmgLow = '';
    try { dmgLow = String(event.getSource().getMsgId()).toLowerCase(); } catch (e) {}
    if (!dmgLow) { try { dmgLow = String(event.getSource().type).toLowerCase(); } catch (e) {} }

    // Cancel bedrock suffocation, entity cramming, and drowning cheese on Bosses!
    if (dmgLow.includes('inwall') || dmgLow.includes('cramming') || dmgLow.includes('drown')) {
      event.setCanceled(true);
      return;
    }

    let now = maskGameTick(target.level);
    let killer = resolveCombatPlayer(event.getSource(), target, now);
    if (killer == null) return;

    let inWall = false;
    try { if (typeof target.isInWall === 'function' && target.isInWall()) inWall = true; } catch (e) {}
    let dx = Number(killer.x) - Number(target.x);
    let dy = Number(killer.y) - Number(target.y);
    let dz = Number(killer.z) - Number(target.z);
    let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (inWall && dist > 16.0) {
      event.setAmount(event.getAmount() * 0.25);
      let uid = String(killer.uuid);
      if (!_bossCheeseHudCd[uid] || (now - _bossCheeseHudCd[uid]) >= 80) {
        _bossCheeseHudCd[uid] = now;
        killer.tell(Text.red('[Anti-Cheese] ').append(Text.gray('Boss is trapped in terrain — fight in an open arena for full damage!')));
      }
    }
  } catch (e) {}
});
