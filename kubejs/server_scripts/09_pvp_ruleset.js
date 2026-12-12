// ============================================================================
// 09_pvp_ruleset.js — Dedicated PvP-Only Balance Layer [v24.31.2 — Note 1 Final]
// NeoForge 1.21.1 / KubeJS 2101.7.2 (Rhino-Safe & Full-Stack Audited)
//
// DESIGN PRINCIPLE: 100% PvE / PvP Separation
// - Bosses, mobs, farms, and PvE power fantasies remain COMPLETELY untouched.
// - Every PvP rule is gated behind (attacker.isPlayer() && target.isPlayer())
//   or the active 15-second `pvp_combat_tag`.
// - HIGHEST pre-tagger arms PvP tag + Apothic clamps + Anti-Heal BEFORE 01/07
//   so Hit #1 CC, lifesteal, shred, crit, and dodge are never bypassed.
// - LOWEST damage pipeline runs AFTER 01 (NORMAL) and 07 (LOW) with zero
//   double-scaling, including an internal-proc ceiling for stacked relic bursts.
// - Never assigns new keys directly onto `global` (KubeJS 2101.7.2 safe).
// ============================================================================

const PvpBridge = (function() {
  try { if (typeof global !== 'undefined' && global.rpgBridge) return global.rpgBridge; } catch (e) {}
  try { if (typeof RpgBridge !== 'undefined' && RpgBridge != null) return RpgBridge; } catch (e) {}
  return {};
})();

// Signal to 07_enchants_and_durability.js that 09 owns the PvP damage pipeline
PvpBridge.pvpRulesetV29 = true;
if (PvpBridge.inSelfDebuff === undefined) PvpBridge.inSelfDebuff = false;

// --- Safe NeoForge 1.21.1 Java Class Loads (all wrapped in try/catch) ---
const PvpIncomingEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent');
const PvpPostDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post');
const PvpBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const PvpResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');

let PvpEventPriority = null;
let PvpFTBTeamsAPI = null;
let PvpHealEvent = null;
let PvpUseTotemEvent = null;
let PvpUseItemStartEvent = null;
let PvpUseItemFinishEvent = null;
let PvpRightClickItemEvent = null;
let PvpInteractionResult = null;
let PvpDimensionTravelEvent = null;
let PvpTeleportEvent = null;
let PvpCommandEvent = null;
let PvpMobEffectApplicableEvent = null;
let PvpMobEffectApplicableResult = null;
let PvpMobEffectAddedEvent = null;
let PvpMobEffectInstance = null;
let PvpKnockBackEvent = null;
let PvpArmorHurtEvent = null;
let PvpCriticalHitEvent = null;
let PvpLivingDeathEvent = null;
let PvpAttrModifier = null;
let PvpAttrOp = null;

try { PvpEventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority'); } catch (e) {}
try { PvpFTBTeamsAPI = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI'); } catch (e) {}
try { PvpHealEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent'); } catch (e) {}
try { PvpUseTotemEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingUseTotemEvent'); } catch (e) {}
try { PvpUseItemStartEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent$Start'); } catch (e) {}
try { PvpUseItemFinishEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent$Finish'); } catch (e) {}
try { PvpRightClickItemEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickItem'); } catch (e) {}
try { PvpInteractionResult = Java.loadClass('net.minecraft.world.InteractionResult'); } catch (e) {}
try { PvpDimensionTravelEvent = Java.loadClass('net.neoforged.neoforge.event.entity.EntityTravelToDimensionEvent'); } catch (e) {}
try { PvpTeleportEvent = Java.loadClass('net.neoforged.neoforge.event.entity.EntityTeleportEvent'); } catch (e) {}
try { PvpCommandEvent = Java.loadClass('net.neoforged.neoforge.event.CommandEvent'); } catch (e) {}
try { PvpMobEffectApplicableEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable'); } catch (e) {}
try { PvpMobEffectApplicableResult = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Applicable$Result'); } catch (e) {}
try { PvpMobEffectAddedEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.MobEffectEvent$Added'); } catch (e) {}
try { PvpMobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance'); } catch (e) {}
try { PvpKnockBackEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingKnockBackEvent'); } catch (e) {}
try { PvpArmorHurtEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.ArmorHurtEvent'); } catch (e) {}
try { PvpCriticalHitEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.CriticalHitEvent'); } catch (e) {}
try { PvpLivingDeathEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'); } catch (e) {}
try { PvpAttrModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier'); } catch (e) {}
try { PvpAttrOp = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation'); } catch (e) {}

// Real runtime registration & trigger tracker (used by /pvpcheck)
let _pvpRegStatus = {};
let _pvpCounters = {
  pvpHits: 0,
  spamFatigued: 0,
  hardCapped: 0,
  procCapped: 0,
  focusFireDr: 0,
  sharedCapped: 0,
  clutchResets: 0,
  healDampens: 0,
  antiHeals: 0,
  ccClamps: 0,
  ccResolves: 0,
  escapeBlocks: 0,
  totemBlocks: 0,
  egappleBlocks: 0,
  elytraBlocks: 0,
  pearlBlocks: 0,
  glancingHits: 0,
  duraSaves: 0,
  critClamps: 0
};

function pvpRegisterNative(key, eventClass, handler, priorityName) {
  if (eventClass == null) {
    _pvpRegStatus[key] = 'MISSING_CLASS';
    return false;
  }
  if (priorityName && PvpEventPriority != null) {
    try {
      let prio = PvpEventPriority[priorityName];
      if (prio != null) {
        NativeEvents.onEvent(prio, eventClass, handler);
        _pvpRegStatus[key] = priorityName;
        return true;
      }
    } catch (e1) {
      console.warn('[09_pvp_ruleset] Priority fallback for ' + key + ' (' + priorityName + '): ' + e1);
    }
  }
  try {
    NativeEvents.onEvent(eventClass, handler);
    _pvpRegStatus[key] = 'NORMAL';
    return true;
  } catch (e2) {
    _pvpRegStatus[key] = 'FAILED: ' + e2;
    console.error('[09_pvp_ruleset] Failed to register ' + key + ': ' + e2);
    return false;
  }
}

// ============================================================================
// CONFIG CONSTANTS (Tune everything in one clean place)
// ============================================================================
const PVP_CFG = {
  COMBAT_TAG_TICKS: 300,        // 15s PvP combat tag
  BASE_PVP_SCALE: 0.60,         // Global PvP damage scale
  CREATE_PVP_MULT: 0.72,        // Create/Mech damage modifier vs players only

  // Single-hit soft/hard ceilings (per 1.5s = 30 ticks, pre-vanilla-armor)
  WINDOW_TICKS: 30,             // 1.5s rolling window
  PHYS_SOFT_CAP_MULT: 0.75,     // 75% Max HP soft cap (physical)
  PHYS_HARD_CAP_MULT: 1.95,     // 195% Max HP hard ceiling (~58-62% eff HP chunk post-Prot IV)
  MAGIC_SOFT_CAP_MULT: 0.55,    // Flat 55% Max HP soft cap (armor-bypassing magic)
  MAGIC_HARD_CAP_MULT: 1.15,    // Flat 115% Max HP hard ceiling (magic)
  SOFT_OVERFLOW_MULT: 0.25,     // Overflow above soft cap on deliberate hits

  // Internal relic proc ceiling (catches stacked Orbital + Railcannon + Tesla + Drone!)
  PROC_WINDOW_CAP_MULT: 0.28,   // Max 28% victim Max HP from all internal relic procs per 1.5s
  PROC_OVERFLOW_MULT: 0.15,

  // Rapid-hit spam fatigue (hits <= 10 ticks = 0.5s apart)
  SPAM_GAP_TICKS: 10,           // Hits <= 0.5s apart trigger fatigue
  SHOTGUN_GRACE_TICKS: 1,       // Same-tick/1-tick pellets stay grouped; 2t+ SMGs hit fatigue immediately
  SPAM_LADDER: [1.00, 0.55, 0.32, 0.20, 0.12],
  SPAM_PHYS_CAP_BASE: 0.40,     // 40% + armor*1% Max HP per 1.5s while spamming
  SPAM_MAGIC_CAP_MULT: 0.38,    // Flat 38% Max HP per 1.5s while magic-spamming
  SPAM_OVERFLOW_MULT: 0.10,     // Overflow crushed to 10% during spam

  // Outnumbered 1vX Protections (ZERO effect in 1v1!)
  FOCUS_WINDOW_TICKS: 80,       // 4s unique attacker tracking
  VICTIM_SHARED_CAP_MULT: 1.65, // 165% Max HP across ALL attackers combined per 1.5s
  VICTIM_SHARED_OVERFLOW: 0.20,
  CLUTCH_WINDOW_TICKS: 120,     // 6s outnumbered window for kill credit
  CLUTCH_HEAL_PCT: 0.14,        // +14% Max HP heal on outnumbered kill

  // Sustain, Save & Mobility Cooldowns (PvP Only)
  HEAL_DAMPEN_MULT: 0.62,       // -38% healing/lifesteal while combat-tagged
  ANTIHEAL_MULT: 0.60,          // Extra -40% from Culinarian Searing Cleaver / Pepper Spray
  ANTIHEAL_TICKS: 80,           // 4s anti-heal duration
  TOTEM_CD_TICKS: 1200,         // 60s Totem of Undying PvP cooldown
  EGAPPLE_CD_TICKS: 1000,       // 50s Enchanted Golden Apple PvP cooldown
  ELYTRA_LOCK_TICKS: 80,        // 4s Firework Rocket boost disable on PvP hit
  PEARL_CD_TICKS: 160,          // 8s Ender Pearl PvP cooldown
  MAX_COMBAT_TP_DIST: 28.0,     // Allow short-range spells/blinks; block long escapes

  // Crowd Control & Durability
  CC_DUR_MULT: 0.50,            // -50% negative effect duration from players
  DARKNESS_NAUSEA_MAX: 50,      // 2.5s max Darkness / Nausea / Blindness
  SLOWNESS_MAX_AMP: 1,          // Slowness II max (amp 1)
  CC_RESOLVE_TICKS: 100,        // 5s immunity after major CC ends
  MAX_VERT_KB: 0.42,            // Clamp vertical knockback spikes in PvP
  DURA_KEEP_CHANCE: 0.85,       // 85% durability protection in PvP

  // Apothic Stat Clamps (PvP Only)
  PVP_CRIT_CAP: 1.50            // Max 1.5x crit multiplier in PvP
};

const BLOCKED_COMBAT_COMMANDS = [
  'home', 'back', 'warp', 'tpa', 'tpaccept', 'tpahere', 'rtp', 'spawn', 'waystone', 'waystones'
];

// ============================================================================
// RUNTIME STATE MAPS (All pruned periodically to prevent leaks)
// ============================================================================
let _pvpCombatUntil = {};       // playerUid -> expireTick
let _pvpLastDamagedTick = {};   // playerUid -> last tick hit by enemy player (for Elytra lock)
let _pvpPairWindow = {};        // "att:vic" -> { startTick, lastHitTick, firstHitTick, hits, dmg }
let _pvpProcWindow = {};        // "att:vic" -> { startTick, dmg } (internal splash/relic proc ceiling)
let _pvpVictimShared = {};      // victimUid -> { startTick, dmg }
let _pvpAttackers = {};         // victimUid -> { attackerUid: lastHitTick }
let _pvpTotemCd = {};           // playerUid -> lastPopTick
let _pvpEGappleCd = {};         // playerUid -> lastFinishEatTick
let _pvpPearlCd = {};           // playerUid -> lastThrowTick
let _pvpAntiHealUntil = {};     // playerUid -> expireTick
let _pvpCcResolveUntil = {};    // playerUid -> expireTick
let _pvpCcEndTrack = {};        // playerUid -> expectedMajorCcEndTick
let _pvpPendingCcFixes = [];    // 1-tick deferred CC clamp queue (runs AFTER vanilla inserts effect!)
let _pvpPendingWeaponDura = []; // 1-tick deferred melee durability check (runs AFTER vanilla Player.attack hurtAndBreak!)
let _pvpHudCd = {};             // playerUid:key -> lastTick
let _pvpDebugUsers = {};        // playerUid -> boolean
let _pvpAttrClamped = {};       // playerUid -> boolean (tracks active PvP Apothic clamps)
let _pvpBaseDodgeCache = {};    // playerUid -> cached un-clamped Apothic dodge chance
let _pvpPreTaggedTick = {};     // "att:vic" -> tick pre-tagged at HIGHEST
let _pvpHadPriorClamp = {};     // "att:vic" -> tick if target's native Dodge was ALREADY clamped BEFORE event started
let _inClutchHeal = false;
let _inCcRewrite = false;
let _pvpTickCounter = 0;
let _pvpPruneCounter = 0;

// ============================================================================
// UTILITY HELPERS
// ============================================================================
function pvpIsCanceled(event) {
  try { return typeof event.isCanceled === 'function' && Boolean(event.isCanceled()); } catch (e) { return false; }
}

function pvpGameTick(level) {
  try { if (level != null && typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { if (level != null) return Number(level.time) || 0; } catch (e) {}
  return 0;
}

function pvpGetItemId(stack) {
  if (stack == null || stack.isEmpty()) return '';
  try { if (stack.id) return String(stack.id).toLowerCase(); } catch (e) {}
  try {
    if (typeof stack.getItem === 'function') {
      let k = PvpBuiltInRegistries.ITEM.getKey(stack.getItem());
      if (k != null) return String(k).toLowerCase();
    }
  } catch (e2) {}
  return '';
}

function pvpAreTeammates(p1, p2) {
  if (p1 == null || p2 == null) return false;
  if (String(p1.uuid) === String(p2.uuid)) return true;
  try {
    if (PvpFTBTeamsAPI != null && PvpFTBTeamsAPI.api().getManager().arePlayersInSameTeam(p1.uuid, p2.uuid)) return true;
  } catch (e) {}
  try {
    let t1 = typeof p1.getTeam === 'function' ? p1.getTeam() : null;
    if (t1 != null && String(t1.getName()) === 'rpg_masked') return false;
    let t2 = typeof p2.getTeam === 'function' ? p2.getTeam() : null;
    if (t2 != null && String(t2.getName()) === 'rpg_masked') return false;
    return p1.isAlliedTo(p2);
  } catch (e) { return false; }
}

function pvpGetSourcePlayer(source) {
  if (source == null) return null;
  try { if (source.player != null) return source.player; } catch (e) {}
  try { let a = pvpResolveEntityPlayer(source.actual); if (a != null) return a; } catch (e) {}
  try { if (typeof source.getEntity === 'function') { let e = pvpResolveEntityPlayer(source.getEntity()); if (e != null) return e; } } catch (e) {}
  try { if (typeof source.getDirectEntity === 'function') { let d = pvpResolveEntityPlayer(source.getDirectEntity()); if (d != null) return d; } } catch (e) {}
  return null;
}

function pvpResolveEntityPlayer(ent) {
  if (ent == null) return null;
  try { if (ent.isPlayer()) return ent; } catch (e) {}
  try {
    if (typeof ent.getOwner === 'function') {
      let o = ent.getOwner();
      if (o != null && o.isPlayer()) return o;
    }
  } catch (e2) {}
  return null;
}

function pvpGetImmediate(source) {
  if (source == null) return null;
  try { if (source.immediate != null) return source.immediate; } catch (e) {}
  try { if (typeof source.getDirectEntity === 'function') return source.getDirectEntity(); } catch (e) {}
  return null;
}

function pvpGetDmgLow(source) {
  if (source == null) return '';
  let parts = [];
  try {
    if (typeof source.typeHolder === 'function') {
      let h = source.typeHolder();
      if (h != null && typeof h.unwrapKey === 'function') {
        let opt = h.unwrapKey();
        if (opt != null && opt.isPresent()) parts.push(String(opt.get().location()));
      }
    }
  } catch (e) {}
  try { if (typeof source.getMsgId === 'function') { let m = source.getMsgId(); if (m != null) parts.push(String(m)); } } catch (e) {}
  return parts.join(' ').toLowerCase();
}

function pvpMsg(player, key, text, minGap) {
  try {
    if (player == null || player.level == null) return;
    let uid = String(player.uuid);
    let now = pvpGameTick(player.level);
    let k = uid + ':' + key;
    if (_pvpHudCd[k] && (now - _pvpHudCd[k]) < (minGap || 20)) return;
    _pvpHudCd[k] = now;
    if (typeof player.displayClientMessage === 'function') player.displayClientMessage(Text.of(text), true);
  } catch (e) {}
}

function pvpDebugLog(player, msg) {
  try {
    if (player == null || !_pvpDebugUsers[String(player.uuid)]) return;
    player.tell(Text.darkPurple('[PvPDebug] ').append(Text.gray(msg)));
  } catch (e) {}
}

function pvpAttrExists(attrId) {
  try {
    let rl = PvpResourceLocation.tryParse(attrId);
    if (rl == null) return false;
    let opt = PvpBuiltInRegistries.ATTRIBUTE.getHolder(rl);
    return Boolean(opt != null && opt.isPresent());
  } catch (e) { return false; }
}

function pvpGetAttrVal(entity, attrId, fallback) {
  if (entity == null) return fallback;
  try {
    let rl = PvpResourceLocation.tryParse(attrId);
    if (rl == null) return fallback;
    let opt = PvpBuiltInRegistries.ATTRIBUTE.getHolder(rl);
    if (opt != null && opt.isPresent()) {
      let inst = entity.getAttribute(opt.get());
      if (inst != null) {
        let v = Number(inst.getValue());
        if (!isNaN(v)) return v;
      }
    }
  } catch (e) {}
  return fallback;
}

function pvpHasAttrMod(player, attrId, modIdStr) {
  if (player == null) return false;
  try {
    let aRl = PvpResourceLocation.tryParse(attrId);
    let mRl = PvpResourceLocation.tryParse(modIdStr);
    if (aRl == null || mRl == null) return false;
    let opt = PvpBuiltInRegistries.ATTRIBUTE.getHolder(aRl);
    if (opt == null || !opt.isPresent()) return false;
    let inst = player.getAttribute(opt.get());
    if (inst == null || typeof inst.getModifier !== 'function') return false;
    return inst.getModifier(mRl) != null;
  } catch (e) { return false; }
}

function pvpSyncTransientAttr(player, attrId, modIdStr, amount, opName) {
  if (player == null || PvpAttrModifier == null || PvpAttrOp == null) return;
  try {
    let aRl = PvpResourceLocation.tryParse(attrId);
    let mRl = PvpResourceLocation.tryParse(modIdStr);
    if (aRl == null || mRl == null) return;
    let opt = PvpBuiltInRegistries.ATTRIBUTE.getHolder(aRl);
    if (opt == null || !opt.isPresent()) return;
    let inst = player.getAttribute(opt.get());
    if (inst == null) return;
    let existing = null;
    try { if (typeof inst.getModifier === 'function') existing = inst.getModifier(mRl); } catch (e1) {}
    if (Math.abs(amount) < 0.0001) {
      if (existing == null) return;
      try { inst.removeModifier(mRl); } catch (e2) {}
      if (attrId === 'minecraft:generic.max_health') {
        let mHp = Number(player.maxHealth) || 20.0;
        if (Number(player.health) > mHp) player.health = mHp;
      }
      return;
    }
    if (existing != null) {
      let cur = 0.0;
      try { cur = typeof existing.amount === 'function' ? Number(existing.amount()) : Number(existing.amount); } catch (e3) {}
      if (Math.abs(cur - amount) < 0.0001) return;
      try { inst.removeModifier(mRl); } catch (e4) {}
    }
    let op = PvpAttrOp.ADD_VALUE;
    if (opName === 'ADD_MULTIPLIED_TOTAL') op = PvpAttrOp.ADD_MULTIPLIED_TOTAL;
    else if (opName === 'ADD_MULTIPLIED_BASE') op = PvpAttrOp.ADD_MULTIPLIED_BASE;
    inst.addTransientModifier(new PvpAttrModifier(mRl, amount, op));
    if (attrId === 'minecraft:generic.max_health') {
      let mHp2 = Number(player.maxHealth) || 20.0;
      if (Number(player.health) > mHp2) player.health = mHp2;
    }
  } catch (e) {}
}

// Exact multiplicative Apothic Crit Damage clamp to 1.50x (never over-clamps below 1.50x!)
function pvpSyncCritDmgClamp(player, active) {
  const attrId = 'apothic_attributes:crit_damage';
  const modId = 'rpg_pack:pvp_clamp_critdmg';
  if (!active) {
    pvpSyncTransientAttr(player, attrId, modId, 0.0, 'ADD_MULTIPLIED_TOTAL');
    return;
  }
  let curVal = pvpGetAttrVal(player, attrId, 1.5);
  let hasMod = pvpHasAttrMod(player, attrId, modId);
  if (hasMod && Math.abs(curVal - PVP_CFG.PVP_CRIT_CAP) < 0.01) return;
  if (!hasMod && curVal <= PVP_CFG.PVP_CRIT_CAP + 0.005) return;

  pvpSyncTransientAttr(player, attrId, modId, 0.0, 'ADD_MULTIPLIED_TOTAL');
  let naturalCrit = pvpGetAttrVal(player, attrId, 1.5);
  if (naturalCrit > PVP_CFG.PVP_CRIT_CAP + 0.005) {
    let ratioMod = (PVP_CFG.PVP_CRIT_CAP / naturalCrit) - 1.0;
    pvpSyncTransientAttr(player, attrId, modId, ratioMod, 'ADD_MULTIPLIED_TOTAL');
  }
}

function pvpApplyCombatClamps(player) {
  if (player == null || !player.isPlayer()) return;
  let uid = String(player.uuid);
  if (!_pvpAttrClamped[uid]) {
    _pvpBaseDodgeCache[uid] = Math.max(0.0, pvpGetAttrVal(player, 'apothic_attributes:dodge_chance', 0.0));
    _pvpAttrClamped[uid] = true;
    pvpSyncTransientAttr(player, 'apothic_attributes:armor_shred', 'rpg_pack:pvp_clamp_ashred', -0.50, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:armor_pierce', 'rpg_pack:pvp_clamp_apierce', -0.50, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:prot_shred', 'rpg_pack:pvp_clamp_pshred', -0.50, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:prot_pierce', 'rpg_pack:pvp_clamp_ppierce', -0.50, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:current_hp_damage', 'rpg_pack:pvp_clamp_chp', -1.00, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:dodge_chance', 'rpg_pack:pvp_clamp_dodge', -1.00, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncCritDmgClamp(player, true);
  }
}

function pvpClearCombatClamps(player) {
  if (player == null || !player.isPlayer()) return;
  let uid = String(player.uuid);
  if (_pvpAttrClamped[uid]) {
    _pvpAttrClamped[uid] = false;
    delete _pvpBaseDodgeCache[uid];
    pvpSyncTransientAttr(player, 'apothic_attributes:armor_shred', 'rpg_pack:pvp_clamp_ashred', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:armor_pierce', 'rpg_pack:pvp_clamp_apierce', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:prot_shred', 'rpg_pack:pvp_clamp_pshred', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:prot_pierce', 'rpg_pack:pvp_clamp_ppierce', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:current_hp_damage', 'rpg_pack:pvp_clamp_chp', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncTransientAttr(player, 'apothic_attributes:dodge_chance', 'rpg_pack:pvp_clamp_dodge', 0.0, 'ADD_MULTIPLIED_TOTAL');
    pvpSyncCritDmgClamp(player, false);
  }
}

function isInPvpCombat(player, nowOpt) {
  if (player == null || player.level == null) return false;
  let uid = String(player.uuid);
  let now = nowOpt !== undefined ? nowOpt : pvpGameTick(player.level);
  return Boolean(_pvpCombatUntil[uid] && now <= _pvpCombatUntil[uid]);
}

function tagPvpCombat(p1, p2, now) {
  if (p1 != null && p1.isPlayer()) {
    _pvpCombatUntil[String(p1.uuid)] = now + PVP_CFG.COMBAT_TAG_TICKS;
    pvpApplyCombatClamps(p1);
  }
  if (p2 != null && p2.isPlayer()) {
    _pvpCombatUntil[String(p2.uuid)] = now + PVP_CFG.COMBAT_TAG_TICKS;
    pvpApplyCombatClamps(p2);
  }
}

// Expose helpers on PvpBridge (same mutable object as global.rpgBridge)
PvpBridge.isInPvpCombat = isInPvpCombat;
PvpBridge.tagPvpCombat = tagPvpCombat;
PvpBridge.isPvpAntiHealed = function(player, nowOpt) {
  if (player == null) return false;
  let now = nowOpt !== undefined ? nowOpt : pvpGameTick(player.level);
  let uid = String(player.uuid);
  return Boolean(_pvpAntiHealUntil[uid] && now <= _pvpAntiHealUntil[uid]);
};
PvpBridge.isCcResolved = function(player, nowOpt) {
  if (player == null) return false;
  let now = nowOpt !== undefined ? nowOpt : pvpGameTick(player.level);
  let uid = String(player.uuid);
  return Boolean(_pvpCcResolveUntil[uid] && now <= _pvpCcResolveUntil[uid]);
};
PvpBridge.trackMajorCcEnd = function(player, endTick) {
  if (player == null || !player.isPlayer()) return;
  let uid = String(player.uuid);
  if (!_pvpCcEndTrack[uid] || endTick > _pvpCcEndTrack[uid]) _pvpCcEndTrack[uid] = endTick;
};
PvpBridge.applyPvpAntiHeal = function(target, nowOpt) {
  if (target == null || !target.isPlayer()) return;
  let now = nowOpt !== undefined ? nowOpt : pvpGameTick(target.level);
  _pvpAntiHealUntil[String(target.uuid)] = now + PVP_CFG.ANTIHEAL_TICKS;
  _pvpCounters.antiHeals++;
  pvpMsg(target, 'antiheal', '§c[Anti-Heal] Healing reduced by 40% (4s)!', 25);
};

function pvpCountTagRanks(player, prefix, maxR) {
  let c = 0;
  try {
    let tags = player.tags;
    for (let i = 1; i <= maxR; i++) {
      if (tags.contains(prefix + i)) c++;
    }
  } catch (e) {}
  return c;
}

function pvpRemoveEffect(entity, effectId) {
  try {
    let rl = PvpResourceLocation.tryParse(effectId);
    if (rl == null) return;
    let opt = PvpBuiltInRegistries.MOB_EFFECT.getHolder(rl);
    if (opt != null && opt.isPresent()) entity.removeEffect(opt.get());
  } catch (e) {}
}

function pvpGetEffectId(holder) {
  if (holder == null) return '';
  try {
    if (typeof holder.getRegisteredName === 'function') return String(holder.getRegisteredName());
    if (typeof holder.unwrapKey === 'function') {
      let opt = holder.unwrapKey();
      if (opt != null && opt.isPresent()) return String(opt.get().location());
    }
  } catch (e) {}
  return '';
}

function pvpIsMagicDamage(dmgLow, immLow) {
  return dmgLow.includes('magic') || dmgLow.includes('spell') || dmgLow.includes('sonic') ||
    dmgLow.includes('irons_spellbooks') || dmgLow.includes('cataclysm_spellbooks') ||
    dmgLow.includes('gtbcs_') || dmgLow.includes('iss_magicfromtheeast') ||
    dmgLow.includes('somakespells') || dmgLow.includes('aero_additions') ||
    immLow.startsWith('irons_spellbooks:') || immLow.startsWith('cataclysm_spellbooks:') ||
    immLow.startsWith('gtbcs_geomancy_plus:') || immLow.startsWith('aero_additions:');
}

function pvpIsCreateDamage(dmgLow, immLow, target, now) {
  try {
    let pt = Number(target.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
    if (pt > 0 && pt === now) return true;
  } catch (e) {}
  return dmgLow.includes('create:') || dmgLow.includes('create.') ||
    dmgLow.includes('createbigcannons') || dmgLow.includes('mechanical_saw') ||
    dmgLow.includes('mechanical_drill') || dmgLow.includes('potato_cannon') ||
    dmgLow.includes('shrapnel') || dmgLow.includes('grapeshot') ||
    dmgLow.includes('cannon_projectile') || immLow.startsWith('createbigcannons:');
}

function pvpCountUniqueAttackers(victimUid, now, windowTicks) {
  let map = _pvpAttackers[victimUid];
  if (!map) return 0;
  let count = 0;
  let keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    let k = keys[i];
    if ((now - map[k]) <= windowTicks) count++;
    else delete map[k];
  }
  return count;
}

// ============================================================================
// 0. HIGHEST-PRIORITY PvP PRE-TAGGER (Runs BEFORE 01, 07, and Apothic!)
// ============================================================================
const handlePvpHighestPreTag = event => {
  try {
    if (pvpIsCanceled(event)) return;
    let target = event.getEntity();
    if (target == null || !target.isPlayer() || target.level == null || target.level.clientSide) return;
    let amount = Number(event.getAmount());
    if (isNaN(amount) || amount <= 0) return;

    let source = event.getSource();
    let attacker = pvpGetSourcePlayer(source);
    if (attacker == null || !attacker.isPlayer()) return;

    let auid = String(attacker.uuid);
    let tuid = String(target.uuid);
    if (auid === tuid || pvpAreTeammates(attacker, target)) return;

    let now = pvpGameTick(target.level);
    let pairKey = auid + ':' + tuid;
    // Record BEFORE tagging so we know with 100% certainty whether Apothic Dodge was already clamped
    // prior to this event starting (prevents Hit #1 double-roll even if Apothic runs at HIGHEST first!)
    _pvpHadPriorClamp[pairKey] = _pvpAttrClamped[tuid] ? now : 0;

    tagPvpCombat(attacker, target, now);
    pvpSyncCritDmgClamp(attacker, true);
    _pvpLastDamagedTick[tuid] = now;
    _pvpPreTaggedTick[pairKey] = now;

    if (typeof PvpBridge.getPlayerEnch === 'function') {
      let dmgLowPre = pvpGetDmgLow(source);
      if (!dmgLowPre.includes('thorns') &&
          (PvpBridge.getPlayerEnch(attacker, 'rpg_pack:searing_cleaver') > 0 ||
           PvpBridge.getPlayerEnch(attacker, 'rpg_pack:pepper_spray') > 0)) {
        PvpBridge.applyPvpAntiHeal(target, now);
      }
    }
  } catch (e) {}
};

pvpRegisterNative('preTag', PvpIncomingEvent, handlePvpHighestPreTag, 'HIGHEST');

// ============================================================================
// 1. MASTER PvP DAMAGE PIPELINE (EventPriority.LOWEST — runs AFTER 01 & 07)
// ============================================================================
const handlePvpLowestIncoming = event => {
  try {
    if (pvpIsCanceled(event)) return;
    let target = event.getEntity();
    if (target == null || !target.isPlayer() || target.level == null || target.level.clientSide) return;

    let amount = Number(event.getAmount());
    if (isNaN(amount) || amount <= 0) return;

    let source = event.getSource();
    let now = pvpGameTick(target.level);
    let dmgLow = pvpGetDmgLow(source);
    let immediate = pvpGetImmediate(source);
    let immLow = immediate != null ? String(immediate.type).toLowerCase() : '';

    let attacker = pvpGetSourcePlayer(source);
    if (attacker == null) {
      try {
        let pilotTick = Number(target.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
        if (pilotTick > 0 && pilotTick === now) {
          let pilotUid = String(target.persistentData.getString('rpg_mech_pilot_uuid') || '');
          if (pilotUid) {
            let pls = target.level.players;
            for (let i = 0; i < pls.size(); i++) {
              let p = pls.get(i);
              if (p != null && String(p.uuid) === pilotUid) { attacker = p; break; }
            }
          }
        }
      } catch (e) {}
    }

    // Strict PvP-Only Gate: PvE / environmental damage exits immediately untouched
    if (attacker == null || !attacker.isPlayer()) return;
    let auid = String(attacker.uuid);
    let tuid = String(target.uuid);
    if (auid === tuid || pvpAreTeammates(attacker, target)) return;

    _pvpCounters.pvpHits++;

    let pairKey = auid + ':' + tuid;
    let preTaggedAtHighest = (_pvpRegStatus['preTag'] === 'HIGHEST') && (_pvpPreTaggedTick[pairKey] === now);
    // Only roll Glancing Blow if target's native Apothic Dodge was ALREADY clamped before this event began!
    let nativeDodgeWasClamped = preTaggedAtHighest
      ? (_pvpHadPriorClamp[pairKey] === now)
      : Boolean(_pvpAttrClamped[tuid]);

    // A) Ensure both players are combat-tagged (covers Mech pilot fallback hits not seen at HIGHEST!)
    tagPvpCombat(attacker, target, now);
    pvpSyncCritDmgClamp(attacker, true);
    _pvpLastDamagedTick[tuid] = now;
    if (!_pvpAttackers[tuid]) _pvpAttackers[tuid] = {};
    _pvpAttackers[tuid][auid] = now;

    // A2) Stealth breaks on BOTH dealing AND taking PvP damage (covers melee Keres & hit snipers!)
    if (!dmgLow.includes('thorns')) {
      if (typeof PvpBridge.breakGhillieStealth === 'function') {
        PvpBridge.breakGhillieStealth(attacker, now);
      } else {
        pvpRemoveEffect(attacker, 'minecraft:invisibility');
      }
    }
    if (typeof PvpBridge.breakGhillieStealth === 'function') {
      PvpBridge.breakGhillieStealth(target, now);
    } else {
      pvpRemoveEffect(target, 'minecraft:invisibility');
    }

    // B) Culinarian Anti-Heal fallback
    if (!preTaggedAtHighest && typeof PvpBridge.getPlayerEnch === 'function') {
      let hasAntiHealRelic = (PvpBridge.getPlayerEnch(attacker, 'rpg_pack:searing_cleaver') > 0 ||
        PvpBridge.getPlayerEnch(attacker, 'rpg_pack:pepper_spray') > 0);
      if (hasAntiHealRelic && !dmgLow.includes('thorns')) {
        PvpBridge.applyPvpAntiHeal(target, now);
      }
    }

    let isInternalProc = Boolean(PvpBridge.inSplashBurst);
    let rawIn = amount;

    // C) Create / Mech PvP Modifier (0.72x vs players; PvE 100% untouched)
    if (!isInternalProc && pvpIsCreateDamage(dmgLow, immLow, target, now)) {
      amount *= PVP_CFG.CREATE_PVP_MULT;
    }

    // D) Apothic Dodge -> 50% Glancing Hit conversion in PvP (zero Hit #1 double-roll!)
    let baseDodge = _pvpBaseDodgeCache[tuid] || 0.0;
    let glanced = false;
    if (!isInternalProc && nativeDodgeWasClamped && baseDodge > 0.01 && !dmgLow.includes('thorns')) {
      let effDodge = Math.min(0.45, baseDodge);
      if (Math.random() < effDodge) {
        amount *= 0.50;
        glanced = true;
        _pvpCounters.glancingHits++;
        pvpMsg(target, 'glance', '§b[Glancing Blow] -50% PvP Hit!', 20);
      }
    }

    let victimMax = Math.max(20.0, Number(target.maxHealth) || 20.0);
    let victimArmor = 0.0;
    try { victimArmor = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
    let isMagic = pvpIsMagicDamage(dmgLow, immLow);

    // E) Core PvP Scale + Spam Fatigue + Ceilings (OR Internal-Proc Ceiling for stacked relic bursts!)
    let fatigueMult = 1.0;
    let isSpamming = false;
    let hitHardCap = false;
    if (isInternalProc) {
      // Safety ceiling across ALL stacked internal procs (Orbital + Railcannon + Tesla + Drone + Nova!)
      let pRec = _pvpProcWindow[pairKey];
      if (!pRec || (now - pRec.startTick) > PVP_CFG.WINDOW_TICKS) {
        pRec = { startTick: now, dmg: 0.0 };
      }
      let procCap = victimMax * PVP_CFG.PROC_WINDOW_CAP_MULT;
      let remProc = Math.max(0.0, procCap - pRec.dmg);
      if (amount > remProc) {
        amount = remProc + (amount - remProc) * PVP_CFG.PROC_OVERFLOW_MULT;
        _pvpCounters.procCapped++;
      }
      pRec.dmg += amount;
      _pvpProcWindow[pairKey] = pRec;
    } else {
      let rec = _pvpPairWindow[pairKey];
      if (!rec) {
        rec = { startTick: now, lastHitTick: -999, firstHitTick: now, hits: 0, dmg: 0.0 };
      } else if ((now - rec.startTick) > PVP_CFG.WINDOW_TICKS) {
        rec.startTick = now;
        rec.dmg = 0.0;
      }

      let gap = now - rec.lastHitTick;
      let inShotgunGrace = (rec.hits >= 1 && (now - rec.firstHitTick) <= PVP_CFG.SHOTGUN_GRACE_TICKS);

      if (rec.hits === 0 || gap > PVP_CFG.SPAM_GAP_TICKS) {
        rec.hits = 1;
        rec.firstHitTick = now;
        fatigueMult = 1.0;
        isSpamming = false;
      } else if (inShotgunGrace) {
        fatigueMult = 1.0;
        isSpamming = false;
      } else {
        rec.hits = Math.min(PVP_CFG.SPAM_LADDER.length, rec.hits + 1);
        let idx = Math.min(PVP_CFG.SPAM_LADDER.length - 1, rec.hits - 1);
        fatigueMult = PVP_CFG.SPAM_LADDER[idx];
        isSpamming = true;
        _pvpCounters.spamFatigued++;
      }
      rec.lastHitTick = now;

      amount *= (PVP_CFG.BASE_PVP_SCALE * fatigueMult);

      let hardCap = victimMax * (isMagic ? PVP_CFG.MAGIC_HARD_CAP_MULT : PVP_CFG.PHYS_HARD_CAP_MULT);
      if (isSpamming) {
        let spamCap = isMagic
          ? (victimMax * PVP_CFG.SPAM_MAGIC_CAP_MULT)
          : (victimMax * (PVP_CFG.SPAM_PHYS_CAP_BASE + Math.min(32.0, Math.max(0.0, victimArmor)) * 0.010));
        let remSpam = Math.max(0.0, spamCap - rec.dmg);
        if (amount > remSpam) {
          amount = remSpam + (amount - remSpam) * PVP_CFG.SPAM_OVERFLOW_MULT;
        }
      } else {
        let softCap = victimMax * (isMagic ? PVP_CFG.MAGIC_SOFT_CAP_MULT : PVP_CFG.PHYS_SOFT_CAP_MULT);
        let remFull = Math.max(0.0, softCap - rec.dmg);
        if (amount > remFull) {
          amount = remFull + (amount - remFull) * PVP_CFG.SOFT_OVERFLOW_MULT;
        }
      }
      // Always enforce single-attacker 1.5s hard ceiling on BOTH deliberate AND spam hits (zero bypasses!)
      let remHard = Math.max(0.0, hardCap - rec.dmg);
      if (amount > remHard) {
        amount = remHard;
        hitHardCap = true;
        _pvpCounters.hardCapped++;
      }

      rec.dmg += amount;
      _pvpPairWindow[pairKey] = rec;
    }

    // F) 1vX Focus-Fire DR (1v1 = 1.00x ZERO change; 1v2 = -15%; 1v3 = -25%; 1v4+ = -30%)
    let uniqueAtt = pvpCountUniqueAttackers(tuid, now, PVP_CFG.FOCUS_WINDOW_TICKS);
    let ffMult = uniqueAtt <= 1 ? 1.00 : (uniqueAtt === 2 ? 0.85 : (uniqueAtt === 3 ? 0.75 : 0.70));
    if (ffMult < 1.0) {
      amount *= ffMult;
      _pvpCounters.focusFireDr++;
      pvpMsg(target, 'ffdr', '§b[Outnumbered 1v' + uniqueAtt + '] Focus-Fire DR -' + Math.round((1.0 - ffMult) * 100) + '%', 35);
    }

    // G) Victim-Side Shared Incoming Cap (1.65x Max HP across ALL attackers per 1.5s — 1vX ONLY, zero 1v1 interference!)
    let shRec = _pvpVictimShared[tuid];
    if (!shRec || (now - shRec.startTick) > PVP_CFG.WINDOW_TICKS) {
      shRec = { startTick: now, dmg: 0.0 };
    }
    if (uniqueAtt >= 2) {
      let sharedCap = victimMax * PVP_CFG.VICTIM_SHARED_CAP_MULT;
      let remShared = Math.max(0.0, sharedCap - shRec.dmg);
      if (amount > remShared) {
        amount = remShared + (amount - remShared) * PVP_CFG.VICTIM_SHARED_OVERFLOW;
        _pvpCounters.sharedCapped++;
      }
    }
    shRec.dmg += amount;
    _pvpVictimShared[tuid] = shRec;

    // H) Run Blood Pact 1-HP rage guard ONCE here (after all PvP scaling & caps!)
    if (typeof PvpBridge.applyBloodPactGuard === 'function') {
      amount = PvpBridge.applyBloodPactGuard(target, amount, now);
      if (amount < 0.0) { event.setCanceled(true); return; }
    }

    event.setAmount(amount);

    if (_pvpDebugUsers[auid] || _pvpDebugUsers[tuid]) {
      let info = (isMagic ? 'MAGIC' : 'PHYS') +
        (isInternalProc ? '[PROC]' : '') +
        ' raw=' + rawIn.toFixed(1) +
        ' -> final=' + amount.toFixed(1) +
        ' | fat=' + fatigueMult.toFixed(2) +
        (hitHardCap ? ' [HARDCAP]' : '') +
        (glanced ? ' [GLANCE]' : '') +
        ' | 1v' + Math.max(1, uniqueAtt) + ' (ff=' + ffMult.toFixed(2) + ')';
      pvpDebugLog(attacker, info);
      pvpDebugLog(target, info);
    }
  } catch (err) {
    console.error('[09_pvp_ruleset] Incoming error: ' + err);
  }
};

pvpRegisterNative('incoming', PvpIncomingEvent, handlePvpLowestIncoming, 'LOWEST');

// ============================================================================
// 2. PvP CRITICAL HIT CLAMP (1.5x max in PvP; PvE untouched)
// ============================================================================
pvpRegisterNative('crit', PvpCriticalHitEvent, event => {
  try {
    let target = typeof event.getTarget === 'function' ? event.getTarget() : null;
    let attacker = typeof event.getEntity === 'function' ? event.getEntity() : null;
    if (target == null || !target.isPlayer() || attacker == null || !attacker.isPlayer()) return;
    if (pvpAreTeammates(attacker, target)) return;
    let mult = typeof event.getDamageMultiplier === 'function' ? Number(event.getDamageMultiplier()) : 1.5;
    if (!isNaN(mult) && mult > PVP_CFG.PVP_CRIT_CAP && typeof event.setDamageMultiplier === 'function') {
      event.setDamageMultiplier(PVP_CFG.PVP_CRIT_CAP);
      _pvpCounters.critClamps++;
    }
  } catch (e) {}
});

// ============================================================================
// 3. PvP HEALING DAMPENING (-38%) + CULINARIAN ANTI-HEAL (-40% EXTRA)
// ============================================================================
pvpRegisterNative('heal', PvpHealEvent, event => {
  try {
    if (_inClutchHeal || pvpIsCanceled(event)) return;
    let entity = event.getEntity();
    if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
    let now = pvpGameTick(entity.level);
    let amt = Number(event.getAmount());
    if (isNaN(amt) || amt <= 0) return;

    let mult = 1.0;
    if (isInPvpCombat(entity, now)) mult *= PVP_CFG.HEAL_DAMPEN_MULT;
    if (PvpBridge.isPvpAntiHealed(entity, now)) mult *= PVP_CFG.ANTIHEAL_MULT;

    if (mult < 0.999) {
      event.setAmount(amt * mult);
      _pvpCounters.healDampens++;
    }
  } catch (e) {}
});

// ============================================================================
// 4. PvP TOTEM OF UNDYING COOLDOWN (60s) & ENCHANTED GAPPLE COOLDOWN (50s)
// ============================================================================
pvpRegisterNative('totem', PvpUseTotemEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let entity = event.getEntity();
    if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
    let now = pvpGameTick(entity.level);
    if (!isInPvpCombat(entity, now)) return;

    let uid = String(entity.uuid);
    if (_pvpTotemCd[uid] && (now - _pvpTotemCd[uid]) < PVP_CFG.TOTEM_CD_TICKS) {
      let rem = Math.ceil((PVP_CFG.TOTEM_CD_TICKS - (now - _pvpTotemCd[uid])) / 20.0);
      event.setCanceled(true);
      _pvpCounters.totemBlocks++;
      pvpMsg(entity, 'totemcd', '§c[PvP Rule] Totem of Undying on cooldown (' + rem + 's)!', 15);
      return;
    }
    _pvpTotemCd[uid] = now;
    pvpMsg(entity, 'totempop', '§e[PvP Rule] Totem triggered — 60s PvP cooldown active.', 15);
  } catch (e) {}
}, 'LOWEST');

pvpRegisterNative('useStart', PvpUseItemStartEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let entity = event.getEntity();
    if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
    let now = pvpGameTick(entity.level);
    if (!isInPvpCombat(entity, now)) return;

    let id = pvpGetItemId(event.getItem());
    if (id === 'minecraft:enchanted_golden_apple') {
      let uid = String(entity.uuid);
      if (_pvpEGappleCd[uid] && (now - _pvpEGappleCd[uid]) < PVP_CFG.EGAPPLE_CD_TICKS) {
        let rem = Math.ceil((PVP_CFG.EGAPPLE_CD_TICKS - (now - _pvpEGappleCd[uid])) / 20.0);
        event.setCanceled(true);
        _pvpCounters.egappleBlocks++;
        pvpMsg(entity, 'egapple', '§c[PvP Rule] Enchanted Golden Apple on cooldown (' + rem + 's)!', 15);
      }
    }
  } catch (e) {}
});

pvpRegisterNative('useFinish', PvpUseItemFinishEvent, event => {
  try {
    let entity = event.getEntity();
    if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
    let now = pvpGameTick(entity.level);
    if (!isInPvpCombat(entity, now)) return;

    let id = pvpGetItemId(event.getItem());
    if (id === 'minecraft:enchanted_golden_apple') {
      _pvpEGappleCd[String(entity.uuid)] = now;
      pvpMsg(entity, 'egappleused', '§e[PvP Rule] Enchanted Golden Apple eaten — 50s PvP cooldown active.', 15);
    }
  } catch (e) {}
});

// ============================================================================
// 5. 15s COMBAT TAG ESCAPE LOCK + 4s ELYTRA FIREWORK LOCK + 8s PEARL CD
// ============================================================================
function pvpCancelRightClick(event) {
  event.setCanceled(true);
  try {
    if (PvpInteractionResult != null && typeof event.setCancellationResult === 'function') {
      event.setCancellationResult(PvpInteractionResult.FAIL);
    }
  } catch (e) {}
}

pvpRegisterNative('rightClickItem', PvpRightClickItemEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let player = event.getEntity();
    if (player == null || !player.isPlayer() || player.level == null || player.level.clientSide) return;
    let now = pvpGameTick(player.level);
    let uid = String(player.uuid);
    let id = pvpGetItemId(event.getItemStack());
    if (!id) return;

    if (id === 'minecraft:firework_rocket') {
      let isFlying = false;
      try { if (typeof player.isFallFlying === 'function') isFlying = Boolean(player.isFallFlying()); } catch (ef) {}
      if (isFlying && _pvpLastDamagedTick[uid] && (now - _pvpLastDamagedTick[uid]) < PVP_CFG.ELYTRA_LOCK_TICKS) {
        let rem = ((PVP_CFG.ELYTRA_LOCK_TICKS - (now - _pvpLastDamagedTick[uid])) / 20.0).toFixed(1);
        pvpCancelRightClick(event);
        _pvpCounters.elytraBlocks++;
        pvpMsg(player, 'elytra', '§c[PvP Rule] Elytra firework boost disabled for ' + rem + 's!', 10);
        return;
      }
    }

    if (!isInPvpCombat(player, now)) return;

    if (id === 'minecraft:ender_pearl') {
      if (_pvpPearlCd[uid] && (now - _pvpPearlCd[uid]) < PVP_CFG.PEARL_CD_TICKS) {
        let rem = ((PVP_CFG.PEARL_CD_TICKS - (now - _pvpPearlCd[uid])) / 20.0).toFixed(1);
        pvpCancelRightClick(event);
        _pvpCounters.pearlBlocks++;
        pvpMsg(player, 'pearl', '§c[PvP Rule] Ender Pearl on cooldown (' + rem + 's)!', 10);
      }
      return;
    }

    if (id.startsWith('waystones:') || id.includes('warp_scroll') || id.includes('warp_stone') ||
        id.includes('return_scroll') || id.includes('bound_scroll') || id.includes('recall')) {
      let rem = Math.ceil((_pvpCombatUntil[uid] - now) / 20.0);
      pvpCancelRightClick(event);
      _pvpCounters.escapeBlocks++;
      pvpMsg(player, 'escapeitem', '§c[Combat Tagged] Teleport items blocked for ' + rem + 's!', 15);
    }
  } catch (e) {}
}, 'HIGH');

// Stamp Ender Pearl PvP CD at LOWEST only when the throw was NOT canceled by another mod/region!
pvpRegisterNative('rightClickItemStamp', PvpRightClickItemEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let player = event.getEntity();
    if (player == null || !player.isPlayer() || player.level == null || player.level.clientSide) return;
    let now = pvpGameTick(player.level);
    if (!isInPvpCombat(player, now)) return;
    let stP = event.getItemStack();
    if (pvpGetItemId(stP) !== 'minecraft:ender_pearl') return;
    let vanillaOnCd = false;
    try {
      let cds = typeof player.getCooldowns === 'function' ? player.getCooldowns() : null;
      if (cds != null && stP != null && typeof stP.getItem === 'function') {
        vanillaOnCd = Boolean(cds.isOnCooldown(stP.getItem()));
      }
    } catch (epc) {}
    if (!vanillaOnCd) _pvpPearlCd[String(player.uuid)] = now;
  } catch (e) {}
}, 'LOWEST');

BlockEvents.rightClicked(event => {
  try {
    if (pvpIsCanceled(event)) return;
    let player = event.player;
    if (player == null || player.level == null || player.level.clientSide) return;
    let now = pvpGameTick(player.level);
    if (!isInPvpCombat(player, now)) return;
    let bid = event.block != null ? String(event.block.id || '').toLowerCase() : '';
    if (bid.startsWith('waystones:') || bid.includes('waystone') || bid.includes('sharestone') || bid.includes('portstone')) {
      let uid = String(player.uuid);
      let rem = Math.ceil((_pvpCombatUntil[uid] - now) / 20.0);
      if (typeof event.cancel === 'function') event.cancel();
      else if (typeof event.setCanceled === 'function') event.setCanceled(true);
      _pvpCounters.escapeBlocks++;
      pvpMsg(player, 'waystoneblk', '§c[Combat Tagged] Waystones blocked for ' + rem + 's!', 15);
    }
  } catch (e) {}
});

pvpRegisterNative('command', PvpCommandEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let pr = typeof event.getParseResults === 'function' ? event.getParseResults() : null;
    if (pr == null) return;
    let ctx = pr.getContext();
    if (ctx == null) return;
    let src = ctx.getSource();
    if (src == null) return;
    let player = null;
    try { player = typeof src.getPlayer === 'function' ? src.getPlayer() : src.player; } catch (ep) {}
    if (player == null || !player.isPlayer() || player.level == null) return;
    let now = pvpGameTick(player.level);
    if (!isInPvpCombat(player, now)) return;

    let rawCmd = '';
    try { rawCmd = String(pr.getReader().getString() || '').trim().toLowerCase(); } catch (ec) {}
    if (rawCmd.startsWith('/')) rawCmd = rawCmd.slice(1);
    let root = rawCmd.split(/\s+/)[0];
    if (root.includes(':')) root = root.split(':')[1];
    for (let i = 0; i < BLOCKED_COMBAT_COMMANDS.length; i++) {
      if (root === BLOCKED_COMBAT_COMMANDS[i]) {
        let uid = String(player.uuid);
        let rem = Math.ceil((_pvpCombatUntil[uid] - now) / 20.0);
        event.setCanceled(true);
        _pvpCounters.escapeBlocks++;
        pvpMsg(player, 'cmdlock', '§c[Combat Tagged] /' + root + ' blocked for ' + rem + 's!', 15);
        return;
      }
    }
  } catch (e) {}
});

pvpRegisterNative('dimension', PvpDimensionTravelEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let ent = event.getEntity();
    if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
    let now = pvpGameTick(ent.level);
    if (!isInPvpCombat(ent, now)) return;
    let uid = String(ent.uuid);
    let rem = Math.ceil((_pvpCombatUntil[uid] - now) / 20.0);
    event.setCanceled(true);
    _pvpCounters.escapeBlocks++;
    pvpMsg(ent, 'dimlock', '§c[Combat Tagged] Dimension escapes blocked for ' + rem + 's!', 15);
  } catch (e) {}
});

pvpRegisterNative('teleport', PvpTeleportEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let ent = event.getEntity();
    if (ent == null || !ent.isPlayer() || !ent.isAlive() || ent.level == null || ent.level.clientSide) return;
    let now = pvpGameTick(ent.level);
    if (!isInPvpCombat(ent, now)) return;

    let tx = Number(event.getTargetX()), ty = Number(event.getTargetY()), tz = Number(event.getTargetZ());
    let dx = tx - Number(ent.x), dy = ty - Number(ent.y), dz = tz - Number(ent.z);
    let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    let clsName = String(event.getClass().getSimpleName() || '').toLowerCase();
    let isPearl = clsName.includes('enderpearl');
    if (isPearl && dist <= 55.0) return;
    if (dist > PVP_CFG.MAX_COMBAT_TP_DIST) {
      let uid = String(ent.uuid);
      let rem = Math.ceil((_pvpCombatUntil[uid] - now) / 20.0);
      event.setCanceled(true);
      _pvpCounters.escapeBlocks++;
      pvpMsg(ent, 'tplock', '§c[Combat Tagged] Long-range teleports/recalls blocked for ' + rem + 's!', 15);
    }
  } catch (e) {}
});

// ============================================================================
// 6. PvP CC DURATION CAPS & 5s CC RESOLVE IMMUNITY + KNOCKBACK CLAMP
//    Ignores self-inflicted debuffs (e.g., Sniper Exhaustion) so self-debuffs
//    are never shortened and never hand out free CC Resolve!
// ============================================================================
const PVP_NEGATIVE_CC = {
  'minecraft:slowness': 'major_if_2',
  'minecraft:darkness': 'major',
  'minecraft:nausea': 'major',
  'minecraft:blindness': 'major',
  'minecraft:weakness': 'minor',
  'minecraft:mining_fatigue': 'minor',
  'minecraft:poison': 'minor',
  'minecraft:wither': 'minor',
  'minecraft:levitation': 'major'
};

function pvpCheckEffectIsPvp(event, target, now) {
  if (Boolean(PvpBridge.inSelfDebuff)) return false;
  try {
    if (typeof event.getEffectSource === 'function') {
      let srcEnt = event.getEffectSource();
      if (srcEnt != null) {
        let srcPlayer = pvpResolveEntityPlayer(srcEnt);
        if (srcPlayer == null) return false; // PvE mob/boss debuff -> never clamp even while PvP-tagged!
        if (String(srcPlayer.uuid) === String(target.uuid)) return false; // Never clamp self-inflicted debuffs!
        if (!pvpAreTeammates(srcPlayer, target)) {
          tagPvpCombat(srcPlayer, target, now);
          return true;
        }
        return false;
      }
    }
  } catch (e) {}
  return isInPvpCombat(target, now);
}

if (PvpMobEffectApplicableEvent != null && PvpMobEffectApplicableResult != null) {
  pvpRegisterNative('ccApplicable', PvpMobEffectApplicableEvent, event => {
    try {
      if (_inCcRewrite) return;
      let ent = event.getEntity();
      if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
      let now = pvpGameTick(ent.level);

      let inst = typeof event.getEffectInstance === 'function' ? event.getEffectInstance() : null;
      if (inst == null) return;
      let holder = typeof inst.getEffect === 'function' ? inst.getEffect() : null;
      let effId = pvpGetEffectId(holder);
      if (!effId || !PVP_NEGATIVE_CC[effId]) return;
      if (!pvpCheckEffectIsPvp(event, ent, now)) return;

      let uid = String(ent.uuid);
      let amp = Number(inst.getAmplifier()) || 0;
      let tier = PVP_NEGATIVE_CC[effId];
      let isMajor = (tier === 'major') || (tier === 'major_if_2' && amp >= 1);

      if (isMajor && _pvpCcResolveUntil[uid] && now <= _pvpCcResolveUntil[uid]) {
        event.setResult(PvpMobEffectApplicableResult.DO_NOT_APPLY);
        _pvpCounters.ccResolves++;
        pvpMsg(ent, 'ccres', '§b[CC Resolve] Resisted repeated disruption!', 20);
      }
    } catch (e) {}
  });
}

if (PvpMobEffectAddedEvent != null && PvpMobEffectInstance != null) {
  pvpRegisterNative('ccAdded', PvpMobEffectAddedEvent, event => {
    try {
      if (_inCcRewrite) return;
      let ent = event.getEntity();
      if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
      let now = pvpGameTick(ent.level);

      let inst = typeof event.getEffectInstance === 'function' ? event.getEffectInstance() : null;
      if (inst == null) return;
      let holder = typeof inst.getEffect === 'function' ? inst.getEffect() : null;
      let effId = pvpGetEffectId(holder);
      if (!effId || !PVP_NEGATIVE_CC[effId]) return;
      if (!pvpCheckEffectIsPvp(event, ent, now)) return;

      let uid = String(ent.uuid);
      let dur = Number(inst.getDuration()) || 0;
      let amp = Number(inst.getAmplifier()) || 0;
      let tier = PVP_NEGATIVE_CC[effId];
      let isMajor = (tier === 'major') || (tier === 'major_if_2' && amp >= 1);

      if (isMajor && _pvpCcResolveUntil[uid] && now <= _pvpCcResolveUntil[uid]) {
        _pvpPendingCcFixes.push({ uid: uid, holder: holder, removeOnly: true, dur: 0, amp: 0 });
        _pvpCounters.ccResolves++;
        pvpMsg(ent, 'ccres', '§b[CC Resolve] Resisted repeated disruption!', 20);
        return;
      }

      let newDur = Math.max(10, Math.floor(dur * PVP_CFG.CC_DUR_MULT));
      let newAmp = amp;
      if (effId === 'minecraft:slowness' && newAmp > PVP_CFG.SLOWNESS_MAX_AMP) newAmp = PVP_CFG.SLOWNESS_MAX_AMP;
      if ((effId === 'minecraft:darkness' || effId === 'minecraft:nausea' || effId === 'minecraft:blindness') && newDur > PVP_CFG.DARKNESS_NAUSEA_MAX) {
        newDur = PVP_CFG.DARKNESS_NAUSEA_MAX;
      }
      if (effId === 'minecraft:levitation' && newDur > 20) newDur = 20;

      if (isMajor) {
        PvpBridge.trackMajorCcEnd(ent, now + newDur);
      }

      if (newDur < dur - 2 || newAmp < amp) {
        _pvpPendingCcFixes.push({ uid: uid, holder: holder, removeOnly: false, dur: newDur, amp: newAmp });
        _pvpCounters.ccClamps++;
      }
    } catch (e) {}
  });
}

pvpRegisterNative('knockback', PvpKnockBackEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let ent = event.getEntity();
    if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
    let now = pvpGameTick(ent.level);
    if (!isInPvpCombat(ent, now)) return;

    let str = Number(event.getStrength()) || 0;
    if (ent.vehicle != null) {
      let t = ent.tags;
      if (t.contains('fe_tp_apex') || t.contains('fe_nv_apex')) {
        event.setStrength(str * 0.20);
        return;
      } else if (t.contains('fe_tp_asc')) {
        event.setStrength(str * 0.40);
        return;
      }
    }
    if (str > 0.85) event.setStrength(0.85);
  } catch (e) {}
});

// ============================================================================
// 7. 85% PvP DURABILITY PROTECTION (Armor + Direct Melee Weapons Only)
// ============================================================================
pvpRegisterNative('armorHurt', PvpArmorHurtEvent, event => {
  try {
    if (pvpIsCanceled(event)) return;
    let ent = event.getEntity();
    if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
    if (!isInPvpCombat(ent)) return;
    let map = event.getArmorMap();
    if (map == null) return;
    let it = map.keySet().iterator();
    while (it.hasNext()) {
      let slot = it.next();
      let cur = 0.0;
      try { cur = Number(event.getNewDamage(slot)); } catch (e1) {}
      if (isNaN(cur) || cur <= 0) continue;
      let reduced = cur * (1.0 - PVP_CFG.DURA_KEEP_CHANCE);
      if (reduced < 1.0) reduced = (Math.random() < reduced) ? 1.0 : 0.0;
      if (reduced < cur) _pvpCounters.duraSaves++;
      event.setNewDamage(slot, reduced);
    }
  } catch (e) {}
}, 'LOWEST');

pvpRegisterNative('postDamage', PvpPostDamageEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || !target.isPlayer() || target.level == null || target.level.clientSide) return;
    let source = event.getSource();
    let attacker = pvpGetSourcePlayer(source);
    if (attacker == null || !attacker.isPlayer() || String(attacker.uuid) === String(target.uuid)) return;
    if (pvpAreTeammates(attacker, target)) return;

    try {
      let dm = typeof target.getDeltaMovement === 'function' ? target.getDeltaMovement() : target.deltaMovement;
      if (dm != null) {
        let vy = Number(typeof dm.y === 'function' ? dm.y() : dm.y) || 0;
        if (vy > PVP_CFG.MAX_VERT_KB) {
          let vx = Number(typeof dm.x === 'function' ? dm.x() : dm.x) || 0;
          let vz = Number(typeof dm.z === 'function' ? dm.z() : dm.z) || 0;
          if (typeof target.setDeltaMovement === 'function') target.setDeltaMovement(vx, PVP_CFG.MAX_VERT_KB, vz);
          target.hurtMarked = true;
        }
      }
    } catch (ek) {}

    let dealt = 0.0;
    try { dealt = typeof event.getNewDamage === 'function' ? Number(event.getNewDamage()) : 1.0; } catch (e1) { dealt = 1.0; }
    if (dealt <= 0.0 || Boolean(PvpBridge.inSplashBurst)) return;

    let nowP = pvpGameTick(target.level);
    let isHitscanRanged = false;
    try {
      let hg = Number(target.persistentData.getLong('rpg_hitscan_gun_tick')) || 0;
      let ha = Number(target.persistentData.getLong('rpg_hitscan_arrow_tick')) || 0;
      if ((hg > 0 && hg === nowP) || (ha > 0 && ha === nowP)) isHitscanRanged = true;
    } catch (eh) {}
    if (isHitscanRanged) return;

    let immediate = pvpGetImmediate(source);
    let isDirectMelee = (immediate != null && String(immediate.uuid) === String(attacker.uuid));
    let dmgLow = pvpGetDmgLow(source);
    if (isDirectMelee && dmgLow.includes('player') && !dmgLow.includes('magic') && !dmgLow.includes('spell') && !dmgLow.includes('thorns')) {
      let mh = attacker.mainHandItem;
      let mhId = pvpGetItemId(mh);
      let isRangedOrCaster = mhId.startsWith('scguns:') || mhId.includes('bow') || mhId.includes('arbalest') ||
        mhId.includes('rainfall') || mhId.includes('spell_book') || mhId.includes('handgun') || mhId === 'cataclysm:laser_gatling';
      if (mh != null && !mh.isEmpty() && !isRangedOrCaster && mh.isDamageableItem()) {
        // Snapshot pre-hurtEnemy durability BEFORE Player.attack() runs hurtAndBreak (prevents Unbreaking free-repair exploit & protects fresh weapons!)
        let preD = typeof mh.getDamageValue === 'function' ? (Number(mh.getDamageValue()) || 0) : (Number(mh.damageValue) || 0);
        if (_pvpPendingWeaponDura.length < 64) {
          _pvpPendingWeaponDura.push({ uid: String(attacker.uuid), itemId: mhId, preD: preD });
        }
      }
    }
  } catch (e) {}
});

// ============================================================================
// 8. 1vX CLUTCH MOMENTUM (EventPriority.LOWEST — respects canceled deaths!)
// ============================================================================
const handlePvpDeath = event => {
  try {
    if (pvpIsCanceled(event)) return;
    let victim = typeof event.getEntity === 'function' ? event.getEntity() : event.entity;
    if (victim == null || !victim.isPlayer() || victim.level == null || victim.level.clientSide) return;
    let vuid = String(victim.uuid);
    let now = pvpGameTick(victim.level);

    delete _pvpCombatUntil[vuid];
    delete _pvpLastDamagedTick[vuid];
    delete _pvpAntiHealUntil[vuid];
    delete _pvpCcResolveUntil[vuid];
    delete _pvpAttackers[vuid];
    delete _pvpCcEndTrack[vuid];
    pvpClearCombatClamps(victim);

    let src = typeof event.getSource === 'function' ? event.getSource() : event.source;
    let killer = pvpGetSourcePlayer(src);
    if (killer != null && killer.isPlayer() && String(killer.uuid) !== vuid && !pvpAreTeammates(killer, victim)) {
      let kuid = String(killer.uuid);

      let attCount = pvpCountUniqueAttackers(kuid, now, PVP_CFG.CLUTCH_WINDOW_TICKS);
      if (attCount >= 2) {
        _pvpCounters.clutchResets++;
        let maxHp = Math.max(20.0, Number(killer.maxHealth) || 20.0);
        let healAmt = maxHp * PVP_CFG.CLUTCH_HEAL_PCT;
        _inClutchHeal = true;
        try { killer.heal(healAmt); } catch (eh) {} finally { _inClutchHeal = false; }

        pvpRemoveEffect(killer, 'minecraft:slowness');
        pvpRemoveEffect(killer, 'minecraft:weakness');
        pvpRemoveEffect(killer, 'minecraft:darkness');
        pvpRemoveEffect(killer, 'minecraft:nausea');
        pvpRemoveEffect(killer, 'minecraft:poison');
        pvpRemoveEffect(killer, 'minecraft:wither');
        pvpRemoveEffect(killer, 'minecraft:mining_fatigue');
        delete _pvpAntiHealUntil[kuid];

        if (typeof PvpBridge.resetMobilityRelicCds === 'function') {
          try { PvpBridge.resetMobilityRelicCds(killer); } catch (er) {}
        }
        if (typeof PvpBridge.spawnRingFx === 'function') {
          PvpBridge.spawnRingFx(killer.level, 'TOTEM_OF_UNDYING', killer.x, Number(killer.y) + 1.0, killer.z, 2.2, 20, 0.08);
        }
        if (typeof PvpBridge.playFxSound === 'function') {
          PvpBridge.playFxSound(killer.level, killer.x, killer.y, killer.z, 'minecraft:entity.player.levelup', 0.85, 1.35);
        }
        pvpMsg(killer, 'clutch', '§6[CLUTCH MOMENTUM 1v' + attCount + '] +' + Math.round(healAmt) + ' HP + Debuffs Cleansed + Mobility Reset!', 10);
      }
    }

    let allVictims = Object.keys(_pvpAttackers);
    for (let i = 0; i < allVictims.length; i++) {
      let m = _pvpAttackers[allVictims[i]];
      if (m && m[vuid] !== undefined) delete m[vuid];
    }
  } catch (e) {}
};

if (PvpLivingDeathEvent != null) {
  pvpRegisterNative('death', PvpLivingDeathEvent, handlePvpDeath, 'LOWEST');
} else {
  EntityEvents.death(handlePvpDeath);
  _pvpRegStatus['death'] = 'KUBEJS_FALLBACK';
}

// ============================================================================
// 9. TICK LOOP: 1-Tick CC Clamps + Zero-Gap CC Resolve + 20-Tick Parity/Sync
// ============================================================================
ServerEvents.tick(event => {
  try {
    if (_pvpPendingWeaponDura.length > 0) {
      let dBatch = _pvpPendingWeaponDura;
      _pvpPendingWeaponDura = [];
      let plsD = event.server.players;
      let byUidD = {};
      for (let di = 0; di < plsD.size(); di++) {
        let dp = plsD.get(di);
        if (dp != null && dp.isAlive()) byUidD[String(dp.uuid)] = dp;
      }
      for (let dj = 0; dj < dBatch.length; dj++) {
        let recD = dBatch[dj];
        let dp = byUidD[recD.uid];
        if (dp == null) continue;
        let mh = dp.mainHandItem;
        if (mh == null || mh.isEmpty() || pvpGetItemId(mh) !== recD.itemId || !mh.isDamageableItem()) continue;
        let nowD = typeof mh.getDamageValue === 'function' ? (Number(mh.getDamageValue()) || 0) : (Number(mh.damageValue) || 0);
        if (nowD > recD.preD && (nowD - recD.preD) <= 3 && Math.random() < PVP_CFG.DURA_KEEP_CHANCE) {
          try {
            if (typeof mh.setDamageValue === 'function') mh.setDamageValue(recD.preD);
            else mh.damageValue = recD.preD;
            _pvpCounters.duraSaves++;
          } catch (ed2) {}
        }
      }
    }

    if (_pvpPendingCcFixes.length > 0 && PvpMobEffectInstance != null) {
      let batch = _pvpPendingCcFixes;
      _pvpPendingCcFixes = [];
      let byUid = {};
      let plsFast = event.server.players;
      for (let pi = 0; pi < plsFast.size(); pi++) {
        let pl = plsFast.get(pi);
        if (pl != null && pl.isAlive()) byUid[String(pl.uuid)] = pl;
      }
      _inCcRewrite = true;
      try {
        for (let bi = 0; bi < batch.length; bi++) {
          let item = batch[bi];
          let pl = byUid[item.uid];
          if (pl == null || item.holder == null) continue;
          try {
            let curEff = typeof pl.getEffect === 'function' ? pl.getEffect(item.holder) : null;
            if (curEff == null) continue; // Respect Milk / cleanse that already removed the effect!
            if (item.removeOnly) {
              pl.removeEffect(item.holder);
            } else if (item.dur > 0) {
              let curDur = Number(curEff.getDuration()) || 0;
              let curAmp = Number(curEff.getAmplifier()) || 0;
              if (curDur > item.dur || curAmp > item.amp) {
                pl.removeEffect(item.holder);
                pl.addEffect(new PvpMobEffectInstance(item.holder, Math.min(curDur, item.dur), Math.min(curAmp, item.amp)));
              }
            }
          } catch (ef) {}
        }
      } finally {
        _inCcRewrite = false;
      }
    }

    let ccKeys = Object.keys(_pvpCcEndTrack);
    if (ccKeys.length > 0) {
      let plsCc = event.server.players;
      for (let ci = 0; ci < plsCc.size(); ci++) {
        let cp = plsCc.get(ci);
        if (cp == null || !cp.isAlive() || cp.level == null) continue;
        let cuid = String(cp.uuid);
        let endT = _pvpCcEndTrack[cuid];
        if (endT) {
          let nowC = pvpGameTick(cp.level);
          if (nowC >= endT) {
            delete _pvpCcEndTrack[cuid];
            _pvpCcResolveUntil[cuid] = nowC + PVP_CFG.CC_RESOLVE_TICKS;
          }
        }
      }
    }

    _pvpTickCounter++;
    if (_pvpTickCounter < 20) return;
    _pvpTickCounter = 0;

    let pls = event.server.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p == null || !p.isAlive() || p.level == null) continue;
      let uid = String(p.uuid);
      let now = pvpGameTick(p.level);

      let tags = p.tags;
      let hpAdjust = 0.0;
      if (tags.contains('oath_archer')) {
        let arcRanks = pvpCountTagRanks(p, 'fa_lb_r', 24) + pvpCountTagRanks(p, 'fa_cb_r', 24) +
          pvpCountTagRanks(p, 'fa_eb_r', 24) + pvpCountTagRanks(p, 'fa_sk_r', 24);
        let frac = Math.min(1.0, arcRanks / 24.0);
        hpAdjust = 10.0 + Math.round(frac * 30.0);
      } else if (tags.contains('oath_cook')) {
        let ckRanks = pvpCountTagRanks(p, 'fc_gb_r', 24) + pvpCountTagRanks(p, 'fc_bc_r', 24) +
          pvpCountTagRanks(p, 'fc_gg_r', 24) + pvpCountTagRanks(p, 'fc_al_r', 24);
        let frac = Math.min(1.0, ckRanks / 24.0);
        hpAdjust = -Math.round(frac * 20.0);
      } else if (tags.contains('oath_tank')) {
        let tkRanks = pvpCountTagRanks(p, 'ft_sh_r', 24) + pvpCountTagRanks(p, 'ft_hm_r', 24) +
          pvpCountTagRanks(p, 'ft_gn_r', 24) + pvpCountTagRanks(p, 'ft_cl_r', 24);
        let frac = Math.min(1.0, tkRanks / 24.0);
        hpAdjust = -Math.round(frac * 15.0);
      }
      pvpSyncTransientAttr(p, 'minecraft:generic.max_health', 'rpg_pack:pvp_hp_parity', hpAdjust, 'ADD_VALUE');

      if (isInPvpCombat(p, now)) {
        if (_pvpAttrClamped[uid]) pvpSyncCritDmgClamp(p, true);
      } else if (_pvpAttrClamped[uid]) {
        pvpClearCombatClamps(p);
      }
    }

    _pvpPruneCounter++;
    if (_pvpPruneCounter >= 60) {
      _pvpPruneCounter = 0;
      let onlineSet = {};
      let refTick = 0;
      for (let oi = 0; oi < pls.size(); oi++) {
        let op = pls.get(oi);
        if (op != null) {
          onlineSet[String(op.uuid)] = true;
          if (refTick === 0 && op.level != null) refTick = pvpGameTick(op.level);
        }
      }
      if (refTick > 0) {
        let k1 = Object.keys(_pvpCombatUntil);
        for (let a = 0; a < k1.length; a++) { if (!onlineSet[k1[a]] && refTick > _pvpCombatUntil[k1[a]] + 1200) delete _pvpCombatUntil[k1[a]]; }
        let k2 = Object.keys(_pvpAttackers);
        for (let b = 0; b < k2.length; b++) { if (!onlineSet[k2[b]]) delete _pvpAttackers[k2[b]]; }
        let k3 = Object.keys(_pvpAntiHealUntil);
        for (let c = 0; c < k3.length; c++) { if (!onlineSet[k3[c]] && refTick > _pvpAntiHealUntil[k3[c]] + 600) delete _pvpAntiHealUntil[k3[c]]; }
        let k4 = Object.keys(_pvpCcResolveUntil);
        for (let d = 0; d < k4.length; d++) { if (!onlineSet[k4[d]] && refTick > _pvpCcResolveUntil[k4[d]] + 600) delete _pvpCcResolveUntil[k4[d]]; }
        let k5 = Object.keys(_pvpTotemCd);
        for (let e = 0; e < k5.length; e++) { if (!onlineSet[k5[e]] && (refTick - _pvpTotemCd[k5[e]]) > PVP_CFG.TOTEM_CD_TICKS + 600) delete _pvpTotemCd[k5[e]]; }
        let k6 = Object.keys(_pvpEGappleCd);
        for (let f = 0; f < k6.length; f++) { if (!onlineSet[k6[f]] && (refTick - _pvpEGappleCd[k6[f]]) > PVP_CFG.EGAPPLE_CD_TICKS + 600) delete _pvpEGappleCd[k6[f]]; }
        let k7 = Object.keys(_pvpPearlCd);
        for (let g = 0; g < k7.length; g++) { if (!onlineSet[k7[g]] && (refTick - _pvpPearlCd[k7[g]]) > PVP_CFG.PEARL_CD_TICKS + 600) delete _pvpPearlCd[k7[g]]; }
      }
      if (Object.keys(_pvpPairWindow).length > 120) _pvpPairWindow = {};
      if (Object.keys(_pvpProcWindow).length > 120) _pvpProcWindow = {};
      if (Object.keys(_pvpVictimShared).length > 100) _pvpVictimShared = {};
      if (Object.keys(_pvpPreTaggedTick).length > 120) _pvpPreTaggedTick = {};
      if (Object.keys(_pvpHadPriorClamp).length > 120) _pvpHadPriorClamp = {};
      if (Object.keys(_pvpHudCd).length > 150) _pvpHudCd = {};
    }
  } catch (e) {}
});

PlayerEvents.loggedOut(event => {
  try {
    let p = event.player;
    if (p == null) return;
    let uid = String(p.uuid);
    pvpClearCombatClamps(p);
    delete _pvpCcEndTrack[uid];
    delete _pvpDebugUsers[uid];
  } catch (e) {}
});

// ============================================================================
// 10. LIVE DIAGNOSTIC COMMANDS: /pvpcheck, /pvpstatus & /pvpdebug
// ============================================================================
ServerEvents.commandRegistry(event => {
  const Commands = event.commands;

  event.register(Commands.literal('pvpdebug').executes(ctx => {
    let p = ctx.source.player;
    if (p == null) return 0;
    let uid = String(p.uuid);
    _pvpDebugUsers[uid] = !_pvpDebugUsers[uid];
    p.tell(Text.darkPurple('[PvPDebug] ').append(Text.of('Live PvP damage breakdown ' + (_pvpDebugUsers[uid] ? '§aENABLED' : '§cDISABLED'))));
    return 1;
  }));

  event.register(Commands.literal('pvpcheck').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    p.tell(Text.darkPurple('========= [PvP Ruleset v24.31.2 REAL Self-Check] ========='));

    let bFlag = Boolean(PvpBridge.pvpRulesetV29);
    let bBp = typeof PvpBridge.applyBloodPactGuard === 'function';
    let bMob = typeof PvpBridge.resetMobilityRelicCds === 'function';
    let bStealth = typeof PvpBridge.breakGhillieStealth === 'function';
    let bOk = bFlag && bBp && bMob && bStealth;
    p.tell(Text.white('• 07<->09 Bridge Handoff: ').append(bOk
      ? Text.green('OK (V29=' + bFlag + ', BloodPact=' + bBp + ', MobReset=' + bMob + ', Stealth=' + bStealth + ')')
      : Text.red('BROKEN! Run INSTALL_NOTE1_WINDOWS.bat or apply_note1_patches.py!')));

    let evKeys = Object.keys(_pvpRegStatus);
    let badEv = [];
    for (let i = 0; i < evKeys.length; i++) {
      let k = evKeys[i], v = _pvpRegStatus[k];
      if (v.startsWith('FAILED') || v === 'MISSING_CLASS') badEv.push(k + '=' + v);
    }
    p.tell(Text.white('• Event Bus Hooks (' + evKeys.length + '): ').append(badEv.length === 0
      ? Text.green('ALL LOADED (preTag=' + _pvpRegStatus['preTag'] + ', incoming=' + _pvpRegStatus['incoming'] + ', death=' + _pvpRegStatus['death'] + ')')
      : Text.red('ERRORS: ' + badEv.join(', '))));

    let apIds = [
      'apothic_attributes:armor_shred',
      'apothic_attributes:armor_pierce',
      'apothic_attributes:prot_shred',
      'apothic_attributes:prot_pierce',
      'apothic_attributes:current_hp_damage',
      'apothic_attributes:crit_damage',
      'apothic_attributes:dodge_chance'
    ];
    let foundAp = [], missAp = [];
    for (let a = 0; a < apIds.length; a++) {
      let shortN = apIds[a].split(':')[1];
      if (pvpAttrExists(apIds[a])) foundAp.push(shortN);
      else missAp.push(shortN);
    }
    p.tell(Text.white('• Apothic Attributes Active: ').append(Text.green(foundAp.join(', ') || 'NONE'))
      .append(missAp.length ? Text.gray(' | Absent: ' + missAp.join(', ')) : Text.gray('')));

    p.tell(Text.white('• Live Duel Triggers: ').append(Text.aqua(
      'Hits=' + _pvpCounters.pvpHits +
      ' Spam=' + _pvpCounters.spamFatigued +
      ' HardCap=' + _pvpCounters.hardCapped +
      ' ProcCap=' + _pvpCounters.procCapped +
      ' 1vX=' + _pvpCounters.focusFireDr +
      ' Clutch=' + _pvpCounters.clutchResets
    )));
    p.tell(Text.white('• PvP Rule Triggers: ').append(Text.yellow(
      'HealDamp=' + _pvpCounters.healDampens +
      ' AntiHeal=' + _pvpCounters.antiHeals +
      ' CCClamp=' + _pvpCounters.ccClamps +
      ' CCRes=' + _pvpCounters.ccResolves +
      ' EscBlk=' + _pvpCounters.escapeBlocks +
      ' DuraSave=' + _pvpCounters.duraSaves
    )));
    p.tell(Text.darkPurple('=========================================================='));
    return 1;
  }));

  event.register(Commands.literal('pvpstatus').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    let uid = String(p.uuid);
    let now = pvpGameTick(p.level);
    let tagged = isInPvpCombat(p, now);
    let tagRem = tagged ? ((_pvpCombatUntil[uid] - now) / 20.0).toFixed(1) + 's' : 'OFF (PvE Mode)';
    let attCnt = pvpCountUniqueAttackers(uid, now, PVP_CFG.FOCUS_WINDOW_TICKS);
    let totRem = (_pvpTotemCd[uid] && (now - _pvpTotemCd[uid]) < PVP_CFG.TOTEM_CD_TICKS) ? Math.ceil((PVP_CFG.TOTEM_CD_TICKS - (now - _pvpTotemCd[uid])) / 20.0) + 's' : 'Ready';
    let gapRem = (_pvpEGappleCd[uid] && (now - _pvpEGappleCd[uid]) < PVP_CFG.EGAPPLE_CD_TICKS) ? Math.ceil((PVP_CFG.EGAPPLE_CD_TICKS - (now - _pvpEGappleCd[uid])) / 20.0) + 's' : 'Ready';
    let prlRem = (_pvpPearlCd[uid] && (now - _pvpPearlCd[uid]) < PVP_CFG.PEARL_CD_TICKS) ? ((PVP_CFG.PEARL_CD_TICKS - (now - _pvpPearlCd[uid])) / 20.0).toFixed(1) + 's' : 'Ready';
    let ahRem = PvpBridge.isPvpAntiHealed(p, now) ? ((_pvpAntiHealUntil[uid] - now) / 20.0).toFixed(1) + 's' : 'None';

    p.tell(Text.darkPurple('=========== [PvP Ruleset v24.31.2 (Note 1) Status] ==========='));
    p.tell(Text.white('• PvP Combat Tag: ').append(tagged ? Text.red(tagRem) : Text.green(tagRem)));
    p.tell(Text.white('• Active Enemy Attackers (4s): ').append(Text.aqua(String(attCnt)))
      .append(Text.gray(' | Anti-Heal: ' + ahRem)));
    p.tell(Text.white('• PvP Cooldowns: ').append(Text.yellow('Totem=' + totRem + ' | EGapple=' + gapRem + ' | Pearl=' + prlRem)));
    p.tell(Text.white('• Max HP (w/ Class Parity): ').append(Text.green((Number(p.maxHealth) || 20).toFixed(1) + ' HP')));
    p.tell(Text.darkPurple('=============================================================='));
    return 1;
  }));
});
