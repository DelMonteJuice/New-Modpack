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
// 01_combat_classes_and_mechs.js — NeoForge 1.21.1 / KubeJS 2101.7.2 [v18.2 Anti-Cheese True Grind + 35 Relics]
// Long-Term Anti-Cheese & Expanded 39-Node Focus Paths Overhaul:
// - Supports 36 Exclusive 39-Node Focus Paths (18 Ranks + Mid/Veteran/Asc/Apex)
// - Anti-Cheese Focus XP: requires >=4 dmg, excludes passive/villager/golem/tamed/dummy,
//   max 3 XP grants per regular mob UUID (unlimited on Bosses), 4-6s cooldown!
// - Anti-Cheese Tank XP: requires real enemy living attacker (no cactus/magma/fall cheese)!
// - Anti-Cheese Cook XP: 120s cooldown on meal/drink XP (no milk/potion chug spam)!
// - Balanced Class Crowns: Mage +15% Boss Spell, Artificer +15% On-Foot Wpn, Tank -15% DR
// - All v16.3 fixes included (Aeromancy Wind -> Stormcaller, SomakeSpells fix, etc.)
// ============================================================================

const CombatFTBTeamsAPI = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI');
const CombatIncomingDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent');
const CombatBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const CombatResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
const CombatAABB = Java.loadClass('net.minecraft.world.phys.AABB');
let CombatExplosionStartEvent = null;
let CombatUseItemFinishEvent = null;
let CombatDataComponents = null;
try { CombatExplosionStartEvent = Java.loadClass('net.neoforged.neoforge.event.level.ExplosionEvent$Start'); } catch (e) {}
try { CombatUseItemFinishEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent$Finish'); } catch (e) {}
try { CombatDataComponents = Java.loadClass('net.minecraft.core.component.DataComponents'); } catch (e) {}

let _combatScriptWarned = false;
let _combatDebugPlayers = {};
let _recentCannonBlasts = [];
let _gunShotCounter = {};
let _gunShotTick = {};
let _hitCounter = {};
let _pvpMultiSpellWindow = {};
let _cookRepeatCount = {};
let _cookLastPos = {};
let _huntersMark = {};
let _swordStreak = {};
let _aegisCooldown = {};
let _sanctuaryCooldown = {};
let _siphonCooldown = {};
let _butcherHealCooldown = {};
let _brewCooldown = {};
let _feastHealCooldown = {};
let _xpCooldown = {};
let _mobXpGrants = {}; // playerUid:mobUid -> count (max 3 for non-bosses)
let _cookXpCooldown = {}; // playerUid -> last tick (2400 ticks = 120s)
let _hudCooldown = {};
let _lastConsumeDedup = {};
let _inSplashCleave = false;
let _inThornsReflect = false;
let _combatPruneCounter = 0;

const FOCUS_CAT_TO_OATH = {
  focus_warrior: 'oath_warrior',
  focus_tank: 'oath_tank',
  focus_mage: 'oath_mage',
  focus_archer: 'oath_archer',
  focus_gunslinger: 'oath_gunslinger',
  focus_engineer: 'oath_engineer',
  focus_cook: 'oath_cook'
};

const CELESTI_TUNING = {
  'celestisynth:keres': 1.24,
  'celestisynth:rainfall_serenity': 1.22,
  'celestisynth:poltergeist': 1.22,
  'celestisynth:solaris': 1.20,
  'celestisynth:breezebreaker': 1.20,
  'celestisynth:frostbound': 1.18,
  'celestisynth:aquaflora': 1.18,
  'celestisynth:crescentia': 1.18
};

const CATACLYSM_APEX_WEAPONS = {
  'cataclysm:the_incinerator': 1.14,
  'cataclysm:soul_render': 1.14,
  'cataclysm:ceraunus': 1.14,
  'cataclysm:astrape': 1.14,
  'cataclysm:meat_shredder': 1.14,
  'cataclysm:the_annihilator': 1.12,
  'cataclysm:gauntlet_of_maelstrom': 1.14,
  'cataclysm:wrath_of_the_desert': 1.14,
  'cataclysm:cursed_bow': 1.12,
  'cataclysm:laser_gatling': 1.12,
  'cataclysm:wither_assault_shoulder_weapon': 1.12,
  'cataclysm:void_assault_shoulder_weapon': 1.12
};

const SCGUN_PISTOLS = [
  'flintlock_pistol', 'defender_pistol', 'pax', 'uppercut', 'osgood_50',
  'gyrojet_pistol', 'umax_pistol', 'auvtomag', 'm22_waltz', 'waltz_conversion',
  'krauser', 'brawler', 'scrapper', 'rusty_gnat', 'rat_king_and_queen',
  'stiletto', 'trotters', 'basker', 'locust', 'scratches', 'howler', 'pistol', 'revolver', 'handgun'
];
const SCGUN_SHOTGUNS = [
  'boomstick', 'combat_shotgun', 'callwell', 'big_bore', 'floundergat',
  'bruiser', 'jackhammer', 'plasmabuss', 'venturi', 'shellurker',
  'mangalitsa', 'turnpike', 'trenchur', 'shotgun', 'blunderbuss', 'scatter'
];
const SCGUN_EXPLOSIVE = [
  'dozier_rl', 'bomb_lance', 'grenade_launcher', 'rocket_launcher', 'mortar',
  'bazooka', 'flak', 'thumper', 'explosive', 'rpg', 'cluster'
];
const SCGUN_RIFLES = [
  'repeating_musket', 'makeshift_rifle', 'marlin', 'winnie', 'saketini',
  'm3_carabine', 'fencer_carabine', 'mk43_rifle', 'mas_55', 'kalaskah',
  'grandle', 'iron_spear', 'iron_javelin', 'gauss_rifle',
  'rocket_rifle', 'astella', 'lockewood', 'sequoia', 'stigg', 'niami',
  'micina', 'llr_director', 'laser_musket', 'rifle', 'carbine', 'carabine', 'sniper', 'musket'
];
const SCGUN_HEAVY = [
  'greaser_smg', 'cogloader', 'gale', 'homemaker', 'soul_drummer',
  'freyr', 'plasgun', 'sculk_resonator', 'echoes_2',
  'prima_materia', 'pyroclastic_flow', 'nervepinch', 'vulcanic_repeater',
  'laser_gatling', 'assault_shoulder_weapon', 'smg', 'gatling', 'minigun', 'launcher', 'plasma'
];

const PASSIVE_OR_FARM_TYPES = [
  'dummy', 'villager', 'wandering_trader', 'iron_golem', 'snow_golem',
  'cow', 'sheep', 'pig', 'chicken', 'horse', 'donkey', 'mule', 'llama',
  'rabbit', 'cat', 'wolf', 'parrot', 'axolotl', 'squid', 'cod', 'salmon',
  'pufferfish', 'tropical_fish', 'turtle', 'fox', 'bee', 'goat', 'frog',
  'allay', 'camel', 'sniffer', 'armadillo', 'bat', 'armor_stand'
];

function getPlayerNameSafe(player) {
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

function classifyGun(itemId) {
  if (!itemId) return 'rifle';
  let path = itemId.includes(':') ? itemId.split(':')[1].toLowerCase() : itemId.toLowerCase();
  for (let i = 0; i < SCGUN_EXPLOSIVE.length; i++) if (path.includes(SCGUN_EXPLOSIVE[i])) return 'explosive';
  for (let i = 0; i < SCGUN_SHOTGUNS.length; i++) if (path.includes(SCGUN_SHOTGUNS[i])) return 'shotgun';
  for (let i = 0; i < SCGUN_PISTOLS.length; i++) if (path.includes(SCGUN_PISTOLS[i])) return 'pistol';
  for (let i = 0; i < SCGUN_HEAVY.length; i++) if (path.includes(SCGUN_HEAVY[i])) return 'heavy';
  for (let i = 0; i < SCGUN_RIFLES.length; i++) if (path.includes(SCGUN_RIFLES[i])) return 'rifle';
  return 'rifle';
}

function isCataclysmBowItem(itemId) {
  return itemId === 'cataclysm:cursed_bow' || itemId === 'cataclysm:wrath_of_the_desert';
}

function isCataclysmMeleeItem(itemId) {
  if (!itemId || !itemId.startsWith('cataclysm:')) return false;
  if (isCataclysmBowItem(itemId) || itemId === 'cataclysm:laser_gatling' || itemId.includes('assault_shoulder_weapon')) return false;
  if (itemId.includes('helmet') || itemId.includes('chestplate') || itemId.includes('leggings') || itemId.includes('boots') || itemId.includes('shield') || itemId.includes('bulwark') || itemId.includes('targe')) return false;
  return itemId === 'cataclysm:the_incinerator' || itemId === 'cataclysm:soul_render' ||
    itemId === 'cataclysm:ceraunus' || itemId === 'cataclysm:astrape' ||
    itemId === 'cataclysm:meat_shredder' || itemId === 'cataclysm:the_annihilator' ||
    itemId === 'cataclysm:infernal_forge' || itemId === 'cataclysm:void_forge' ||
    itemId === 'cataclysm:the_immolator' || itemId === 'cataclysm:ancient_spear' ||
    itemId === 'cataclysm:tidal_claws' || itemId.startsWith('cataclysm:gauntlet_') ||
    itemId.includes('sword') || itemId.includes('axe') || itemId.includes('spear') || itemId.includes('hammer');
}

function isGunItem(itemId) {
  if (!itemId) return false;
  return itemId.startsWith('scguns:') ||
    itemId === 'cataclysm:laser_gatling' ||
    itemId.includes('assault_shoulder_weapon') || itemId === 'reliquary:handgun';
}

function getMeleeCategories(itemId, allowUnarmed) {
  let cats = { sword: false, katana: false, dagger: false, greatsword: false, axe: false, polearm: false, hammer: false, gauntlet: false, cleric: false };
  if (!itemId || itemId === 'minecraft:air') {
    if (allowUnarmed) cats.gauntlet = true;
    return cats;
  }
  let id = itemId.toLowerCase();
  let path = id.includes(':') ? id.split(':')[1] : id;

  // [v24.26] Full Celestisynth Melee Weapon-Path Compatibility (Focus Paths are exclusive, zero double-dipping!)
  if (id === 'celestisynth:keres') { cats.greatsword = true; return cats; } // [v24.29 Note 1] Greatsword only
  if (id === 'celestisynth:solaris') { cats.sword = true; cats.katana = true; return cats; }
  if (id === 'celestisynth:aquaflora') { cats.sword = true; cats.katana = true; cats.dagger = true; return cats; }
  if (id === 'celestisynth:breezebreaker') { cats.greatsword = true; cats.sword = true; return cats; }
  if (id === 'celestisynth:poltergeist') { cats.axe = true; cats.hammer = true; return cats; }
  if (id === 'celestisynth:frostbound') { cats.polearm = true; cats.greatsword = true; return cats; }
  if (id === 'celestisynth:crescentia') { cats.polearm = true; cats.sword = true; return cats; }

  if (id === 'cataclysm:the_incinerator') { cats.greatsword = true; cats.sword = true; return cats; }
  if (id === 'cataclysm:meat_shredder') { cats.axe = true; cats.greatsword = true; return cats; }
  if (id === 'cataclysm:soul_render' || id === 'cataclysm:ceraunus' || id === 'cataclysm:astrape' || id === 'cataclysm:ancient_spear') { cats.polearm = true; return cats; }
  if (id === 'cataclysm:infernal_forge' || id === 'cataclysm:void_forge' || id === 'cataclysm:the_immolator' || id === 'cataclysm:the_annihilator') { cats.axe = true; cats.hammer = true; return cats; }
  if (id.startsWith('cataclysm:gauntlet_') || id === 'cataclysm:tidal_claws') { cats.gauntlet = true; return cats; }

  if (id === 'reliquary:magicbane') { cats.sword = true; cats.dagger = true; return cats; }
  if (id === 'reliquary:mercy_cross') { cats.sword = true; cats.hammer = true; cats.cleric = true; return cats; }

  if (id.startsWith('creatorsword:')) { cats.sword = true; cats.greatsword = true; return cats; }
  if (id.startsWith('punchy:')) { cats.gauntlet = true; return cats; }

  if (path.includes('gauntlet') || path.includes('claw') || path.includes('knuckle') || path.includes('fist') || path.includes('glove') || path.includes('fiery_jaw')) cats.gauntlet = true;
  if (path.includes('greatsword') || path.includes('claymore') || path.includes('great_sword') || path.includes('broad_sword') || path.includes('broadsword') || path.includes('bastard') || path.includes('zweihander') || path.includes('greatdarksword') || path.includes('darkwarblade')) cats.greatsword = true;
  if (path.includes('hammer') || path.includes('mace') || path.includes('maul') || path.includes('flail') || path.includes('morningstar') || path.includes('skullbreaker') || path.includes('nuthammer') || path.includes('atom_splitter') || path.includes('spiked_bat') || path.includes('club') || path.includes('anchor')) {
    cats.hammer = true;
    cats.axe = true;
  }
  if (path.includes('axe') || path.includes('cleaver') || path.includes('hatchet') || path.includes('wrought_axe') || path.includes('reaper')) cats.axe = true;
  if (path.includes('spear') || path.includes('halberd') || path.includes('glaive') || path.includes('lance') || path.includes('scythe') || path.includes('sickle') || path.includes('trident') || path.includes('pike') || path.includes('bardiche') || path.includes('pitchfork') || path.includes('hayfork') || path.includes('battle_staff') || path.includes('battlestaff') || path.includes('anchor')) cats.polearm = true;
  if (path.includes('katana') || path.includes('scimitar') || path.includes('sabre') || path.includes('saber') || path.includes('cutlass')) { cats.katana = true; cats.sword = true; }
  if (path.includes('rapier') || path.includes('dagger') || path.includes('stiletto') || path.includes('sai') || path.includes('knife') || path.includes('kunai') || path.includes('chakram') || path.includes('twinblade') || path.includes('dirk')) { cats.dagger = true; }
  if ((path.includes('sword') && !cats.greatsword) || (path.includes('blade') && !cats.dagger && !cats.greatsword)) cats.sword = true;
  if (id.startsWith('paladins:')) {
    if (path.includes('staff') || path.includes('wand') || path.includes('scepter') || path.includes('priest')) cats.cleric = true;
    else if (!path.includes('claymore') && !path.includes('shield') && !path.includes('armor') && !path.includes('robe')) cats.hammer = true;
  }
  return cats;
}

function getDamageTypeId(source) {
  if (source == null) return '';
  try {
    if (typeof source.typeHolder === 'function') {
      let holder = source.typeHolder();
      if (holder != null && typeof holder.unwrapKey === 'function') {
        let opt = holder.unwrapKey();
        if (opt != null && opt.isPresent()) return String(opt.get().location());
      }
    }
  } catch (e) {}
  try { if (typeof source.getMsgId === 'function') return String(source.getMsgId()); } catch (e) {}
  try {
    if (source.type && typeof source.type === 'function') {
      let t = source.type();
      if (t != null && typeof t.msgId === 'function') return String(t.msgId());
    }
  } catch (e) {}
  try { return String(source.type || ''); } catch (e) { return ''; }
}

function getSourceAttacker(source) {
  if (source == null) return null;
  try { if (source.player != null) return source.player; } catch (e) {}
  try { if (source.actual != null) return source.actual; } catch (e) {}
  try { if (typeof source.getEntity === 'function' && source.getEntity() != null) return source.getEntity(); } catch (e) {}
  try { if (source.immediate != null) return source.immediate; } catch (e) {}
  return null;
}

function getSourceImmediate(source) {
  if (source == null) return null;
  try { if (source.immediate != null) return source.immediate; } catch (e) {}
  try { if (typeof source.getDirectEntity === 'function') return source.getDirectEntity(); } catch (e) {}
  return null;
}

function getGameTick(level) {
  try { if (typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { return Number(level.time) || 0; } catch (e) {}
  return 0;
}

function getDist(e1, e2) {
  let dx = Number(e1.x) - Number(e2.x);
  let dy = Number(e1.y) - Number(e2.y);
  let dz = Number(e1.z) - Number(e2.z);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function isBehindTarget(attacker, target) {
  try {
    let tx = 0, tz = 1;
    if (typeof target.getLookAngle === 'function') {
      let la = target.getLookAngle();
      tx = Number(typeof la.x === 'function' ? la.x() : la.x) || 0;
      tz = Number(typeof la.z === 'function' ? la.z() : la.z) || 0;
      let h = Math.sqrt(tx * tx + tz * tz);
      if (h > 0.01) { tx /= h; tz /= h; }
    } else {
      let yawDeg = typeof target.getYRot === 'function' ? (Number(target.getYRot()) || 0) : 0;
      let yawRad = yawDeg * (Math.PI / 180.0);
      tx = -Math.sin(yawRad);
      tz = Math.cos(yawRad);
    }
    let dx = Number(attacker.x) - Number(target.x);
    let dz = Number(attacker.z) - Number(target.z);
    let len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.01) return false;
    return ((dx / len) * tx + (dz / len) * tz) < -0.35;
  } catch (e) { return false; }
}

function getAttrInstance(entity, attrId) {
  if (entity == null) return null;
  try {
    let rl = CombatResourceLocation.tryParse(attrId);
    if (rl == null) return null;
    let holderOpt = CombatBuiltInRegistries.ATTRIBUTE.getHolder(rl);
    if (holderOpt != null && holderOpt.isPresent()) return entity.getAttribute(holderOpt.get());
  } catch (e) {}
  return null;
}

function getAttrTotal(entity, attrId) {
  if (entity == null) return 0;
  try {
    let inst = getAttrInstance(entity, attrId);
    if (inst != null) {
      let val = Number(inst.getValue());
      if (!isNaN(val)) return val;
    }
  } catch (e) {}
  try {
    if (typeof entity.getAttributeTotalValue === 'function') {
      let v = Number(entity.getAttributeTotalValue(attrId));
      if (!isNaN(v)) return v;
    }
  } catch (e) {}
  return 0;
}

function igniteEntitySafe(entity, ticks) {
  if (entity == null) return;
  try { if (typeof entity.igniteForTicks === 'function') { entity.igniteForTicks(ticks); return; } } catch (e) {}
  try { if (typeof entity.setRemainingFireTicks === 'function') { entity.setRemainingFireTicks(ticks); return; } } catch (e) {}
  try { entity.setSecondsOnFire(Math.max(1, Math.floor(ticks / 20))); } catch (e) {}
}

function getArmorVal(entity) {
  if (entity == null) return 0;
  try { if (typeof entity.getArmorValue === 'function') return Number(entity.getArmorValue()) || 0; } catch (e) {}
  return getAttrTotal(entity, 'minecraft:generic.armor');
}

function getTagRanks(player, prefix, maxRank) {
  if (player == null) return 0;
  let count = 0;
  try {
    let tags = player.tags;
    for (let i = 1; i <= maxRank; i++) {
      if (tags.contains(prefix + i)) count++;
    }
    // v18.7 Expanded 55-node Focus Trees: Ranks 19-24 grant 0.5x diminishing-return scaling + Transcendent Crown (+2.0 eff ranks)
    if (maxRank === 18 && String(prefix).endsWith('_r')) {
      for (let i = 19; i <= 24; i++) {
        if (tags.contains(prefix + i)) count += 0.5;
      }
      let basePfx = String(prefix).slice(0, -2);
      if (tags.contains(basePfx + '_trans')) count += 2.0;
    }
  } catch (e) {}
  return count;
}

function getRawTagRanks(player, prefix, maxRank) {
  if (player == null) return 0;
  let count = 0;
  try {
    let tags = player.tags;
    for (let i = 1; i <= maxRank; i++) {
      if (tags.contains(prefix + i)) count++;
    }
  } catch (e) {}
  return count;
}

// Helper: returns keystone tier 0..4 (0=none, 1=mid, 2=vet, 3=asc, 4=apex)
function getPathTier(tags, pfx) {
  if (tags.contains(pfx + '_apex')) return 4;
  if (tags.contains(pfx + '_asc')) return 3;
  if (tags.contains(pfx + '_vet')) return 2;
  if (tags.contains(pfx + '_mid')) return 1;
  return 0;
}

function hasEffectSafe(entity, effectId) {
  if (entity == null) return false;
  try {
    let rl = CombatResourceLocation.tryParse(effectId);
    if (rl != null) {
      let opt = CombatBuiltInRegistries.MOB_EFFECT.getHolder(rl);
      if (opt != null && opt.isPresent() && entity.hasEffect(opt.get())) return true;
    }
  } catch (e) {}
  try { if (entity.potionEffects && entity.potionEffects.isActive(effectId)) return true; } catch (e) {}
  return false;
}

function removeEffectSafe(entity, effectId) {
  if (entity == null) return;
  try {
    let rl = CombatResourceLocation.tryParse(effectId);
    if (rl != null) {
      let opt = CombatBuiltInRegistries.MOB_EFFECT.getHolder(rl);
      if (opt != null && opt.isPresent()) entity.removeEffect(opt.get());
    }
  } catch (e) {}
}

function isSlowedOrChilled(target) {
  if (target == null) return false;
  try { if (typeof target.isFullyFrozen === 'function' && target.isFullyFrozen()) return true; } catch (e) {}
  try { if (typeof target.getTicksFrozen === 'function' && Number(target.getTicksFrozen()) > 10) return true; } catch (e) {}
  return hasEffectSafe(target, 'minecraft:slowness');
}

function isGlowing(target) {
  if (target == null) return false;
  try { if (typeof target.isCurrentlyGlowing === 'function' && target.isCurrentlyGlowing()) return true; } catch (e) {}
  return hasEffectSafe(target, 'minecraft:glowing');
}

function isTippedOrSpecialArrow(immediate, offHand) {
  if (offHand && (offHand.includes('tipped_arrow') || offHand.includes('spectral_arrow'))) return true;
  if (immediate != null) {
    let it = String(immediate.type).toLowerCase();
    if (it.includes('spectral') || !it.startsWith('minecraft:arrow')) return true;
    try {
      let nbt = String(immediate.nbt || '');
      if (nbt.includes('potion') || nbt.includes('custom_potion')) return true;
    } catch (e) {}
  }
  return false;
}

function showProcBar(player, msg, minGapTicks) {
  try {
    if (player == null || player.level == null) return;
    let uid = String(player.uuid);
    let now = getGameTick(player.level);
    if (_hudCooldown[uid] && (now - _hudCooldown[uid]) < (minGapTicks || 25)) return;
    _hudCooldown[uid] = now;
    if (typeof player.displayClientMessage === 'function') player.displayClientMessage(Text.of(msg), true);
    else if (typeof player.setStatusMessage === 'function') player.setStatusMessage(Text.of(msg));
  } catch (e) {}
}

function areTeammates(p1, p2) {
  if (p1 == null || p2 == null) return false;
  if (String(p1.uuid) === String(p2.uuid)) return true;
  try { if (CombatFTBTeamsAPI.api().getManager().arePlayersInSameTeam(p1.uuid, p2.uuid)) return true; } catch (e) {}
  // [v24.25] Never let shared `rpg_masked` nametag-hiding team make two masked enemies immune to each other!
  try {
    let t1 = typeof p1.getTeam === 'function' ? p1.getTeam() : null;
    if (t1 != null && String(t1.getName()) === 'rpg_masked') return false;
    let t2 = typeof p2.getTeam === 'function' ? p2.getTeam() : null;
    if (t2 != null && String(t2.getName()) === 'rpg_masked') return false;
    return p1.isAlliedTo(p2);
  } catch (e) { return false; }
}

function isInvalidXpEntity(entity) {
  if (entity == null || !entity.isLiving()) return true;
  try {
    let tid = String(entity.type).toLowerCase();
    for (let i = 0; i < PASSIVE_OR_FARM_TYPES.length; i++) {
      if (tid.includes(PASSIVE_OR_FARM_TYPES[i])) return true;
    }
    if (typeof entity.isTame === 'function' && entity.isTame()) return true;
  } catch (e) {}
  return false;
}

// Strict Anti-Cheese Focus XP:
// 1. Only active Oath tree receives XP
// 2. Requires real combat damage >= 4.0 against a valid hostile/PvP target
// 3. Max 3 XP grants per regular mob UUID (kills trapped-zombie punch farming!)
// 4. 4-6s cooldown + lower per-hit XP so progression requires real adventuring!
let _lastPveCombatTick = {}; // playerUid -> last tick hitting/fighting real hostile non-spawner mob

// Strict v18.2 Anti-Cheese Focus Hit XP:
// - Regular mob Focus XP is awarded ONLY ON REAL KILL in 08_masks_and_antifarm.js!
// - ZERO Skill XP from PvP damage/hits (eliminates alt-account boosting!)
// - Boss hit-XP capped at max 5 small ticks per unique Boss UUID (big payout on Boss KILL!)
// - Tank defensive mitigation capped at max 2 small ticks per unique non-spawner hostile mob (15s CD)
function grantFocusXp(player, cat, xp, minGapTicks, targetEntity, dmgAmount, isTankMitigation) {
  if (player == null || player.server == null || player.level == null) return;
  if (dmgAmount !== undefined && dmgAmount < 4.0) return;
  if (targetEntity == null || targetEntity.isPlayer() || isInvalidXpEntity(targetEntity)) return;
  let now = getGameTick(player.level);
  let puid = String(player.uuid);

  try {
    if (typeof RpgBridge.isFarmThrottled === 'function' && RpgBridge.isFarmThrottled(player, targetEntity, true)) return;
  } catch (e) {}

  let targetMaxHp = Number(targetEntity.maxHealth) || 0;
  let isBossTarget = targetMaxHp >= 150.0;

  // Record legitimate PvE combat timestamp (used by Cook Anti-Kitchen-AFK guard)
  if (targetMaxHp >= 16.0) {
    _lastPveCombatTick[puid] = now;
  }

  let reqOath = FOCUS_CAT_TO_OATH[cat];
  if (reqOath) {
    try { if (!player.tags.contains(reqOath)) return; } catch (e) { return; }
  }

  // Regular non-boss mobs ONLY grant hit-XP for Tank defensive mitigation (max 2/mob, 15s CD)
  // All offensive regular-mob XP is awarded strictly ON KILL in 08_masks_and_antifarm.js!
  if (!isBossTarget && !isTankMitigation) return;
  if (isTankMitigation && targetMaxHp < 20.0) return;

  try {
    let mKey = puid + ':' + String(targetEntity.uuid) + (isTankMitigation ? ':tk' : ':bs');
    let prev = _mobXpGrants[mKey] || 0;
    let cap = isBossTarget ? 5 : 2;
    if (prev >= cap) return;

    let key = puid + ':' + cat + (isTankMitigation ? ':mit' : ':boss');
    let gap = isTankMitigation ? 300 : Math.max(120, minGapTicks || 120);
    if (_xpCooldown[key] && (now - _xpCooldown[key]) < gap) return;

    _mobXpGrants[mKey] = prev + 1;
    _xpCooldown[key] = now;
    let uname = getPlayerNameSafe(player);
    if (uname) player.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:${cat} ${Math.min(6, xp)}`);
  } catch (e) {}
}

function healAllyWithCredit(healer, ally, amt, now) {
  if (ally == null || amt <= 0) return;
  try {
    if (healer != null) {
      ally.persistentData.putString('rpg_last_healer_uuid', String(healer.uuid));
      ally.persistentData.putLong('rpg_last_healer_tick', now);
    }
    ally.heal(amt);
  } catch (e) {}
}

function nextHitCount(player, key, cadence) {
  let k = String(player.uuid) + ':' + key;
  let c = (_hitCounter[k] || 0) + 1;
  if (c >= cadence) { _hitCounter[k] = 0; return true; }
  _hitCounter[k] = c;
  return false;
}

function splashCleave(attacker, target, radius, splashDmg, effectId, effectTicks, effectAmp) {
  if (_inSplashCleave) return 0;
  _inSplashCleave = true;
  let cleaved = 0;
  try {
    let now = getGameTick(target.level);
    let box = new CombatAABB(target.x - radius, target.y - 1.5, target.z - radius, target.x + radius, target.y + 1.5, target.z + radius);
    let nearby = target.level.getEntities(attacker, box);
    for (let i = 0; i < nearby.size(); i++) {
      let e = nearby.get(i);
      if (e == null || !e.isLiving() || !e.isAlive()) continue;
      if (String(e.uuid) === String(target.uuid) || String(e.uuid) === String(attacker.uuid)) continue;
      if (e.isPlayer() && areTeammates(attacker, e)) continue;
      if (!e.isPlayer()) {
        let etidC = String(e.type).toLowerCase();
        if (etidC.includes('villager') || etidC.includes('iron_golem') || etidC.includes('armor_stand')) continue;
        try { if (typeof e.isTame === 'function' && e.isTame()) continue; } catch (et) {}
      }
      if (getDist(target, e) > radius) continue;
      if (effectId) {
        try { e.potionEffects.add(effectId, effectTicks || 60, effectAmp || 0); } catch (ex) {}
      }
      if (splashDmg >= 1.0) {
        try {
          let capped = Math.min(splashDmg, 45.0);
          if (e.isPlayer()) {
            let vMax = Math.max(20.0, Number(e.maxHealth) || 20.0);
            capped = Math.min(capped * 0.62, Math.min(vMax * 0.28, 26.0));
          } else if (Number(e.maxHealth) >= 150.0 && attacker != null) {
            try {
              e.persistentData.putString('rpg_last_attacker_uuid', String(attacker.uuid));
              e.persistentData.putLong('rpg_last_attacker_tick', now);
            } catch (ex) {}
          }
          if (capped >= 1.0) {
            try { e.persistentData.putLong('rpg_cleave_hit_tick', now); } catch (ex) {}
            let ds = null;
            try { if (attacker != null) ds = target.level.damageSources().playerAttack(attacker); } catch (ex) {}
            if (ds == null) ds = target.level.damageSources().generic();
            if (typeof e.hurt === 'function') e.hurt(ds, capped);
            else e.attack(ds, capped);
          }
        } catch (ex) {}
      }
      cleaved++;
      if (cleaved >= 6) break;
    }
  } catch (e) {} finally {
    _inSplashCleave = false;
  }
  return cleaved;
}

function isCannonEntityType(typeStr) {
  if (!typeStr) return false;
  let t = String(typeStr).toLowerCase();
  if (t.startsWith('createcybernetics:') || t.startsWith('chromeware:')) return false;
  return t.startsWith('createbigcannons:') || t.startsWith('cbc_at:') ||
        t.startsWith('ritchiesprojectilelib:') || t.startsWith('create_radar:') ||
    t.startsWith('create_submarine:') || t.startsWith('loconautics:') ||
    t.includes('cannon') || t.includes('autocannon') || t.includes('shrapnel') ||
    t.includes('flak') || t.includes('mortar_stone') || t.includes('grapeshot') ||
    t.includes('he_shell') || t.includes('ap_shell') || t.includes('bag_of_grapeshot') ||
    t.includes('torpedo');
}

function recordCannonBlast(level, x, y, z) {
  try {
    let dim = String(level.dimension);
    let now = getGameTick(level);
    _recentCannonBlasts.push({ dim: dim, x: Number(x), y: Number(y), z: Number(z), tick: now });
    if (_recentCannonBlasts.length > 40) {
      _recentCannonBlasts = _recentCannonBlasts.filter(b => (now - b.tick) <= 6);
    }
  } catch (e) {}
}

function isNearRecentCannonBlast(target, now) {
  if (_recentCannonBlasts.length === 0 || target == null || target.level == null) return false;
  let dim = String(target.level.dimension);
  for (let i = _recentCannonBlasts.length - 1; i >= 0; i--) {
    let b = _recentCannonBlasts[i];
    if ((now - b.tick) > 6) continue;
    if (b.dim !== dim) continue;
    let dx = Number(target.x) - b.x;
    let dy = Number(target.y) - b.y;
    let dz = Number(target.z) - b.z;
    if ((dx * dx + dy * dy + dz * dz) <= 144.0) return true;
  }
  return false;
}

if (CombatExplosionStartEvent != null) {
  NativeEvents.onEvent(CombatExplosionStartEvent, event => {
    try {
      let level = event.getLevel();
      if (level == null || level.clientSide) return;
      let expl = event.getExplosion();
      if (expl == null) return;
      let direct = null;
      try { direct = expl.getDirectSourceEntity(); } catch (e) {}
      let dType = direct != null ? String(direct.type) : '';
      if (isCannonEntityType(dType)) {
        let pos = expl.center();
        if (pos != null) recordCannonBlast(level, pos.x(), pos.y(), pos.z());
      }
    } catch (e) {}
  });
}

function logCombatDebug(player, msg) {
  try {
    if (player == null || !_combatDebugPlayers[String(player.uuid)]) return;
    player.tell(Text.darkAqua('[CombatDebug] ').append(Text.gray(msg)));
  } catch (e) {}
}

function findNearbyPilot(target, seatedRadius, unseatedRadius) {
  let bestSeated = null, bestSeatedDist = seatedRadius + 1;
  let bestFoot = null, bestFootDist = unseatedRadius + 1;
  let targetIsPlayer = (target != null && target.isPlayer());
  let targetUid = targetIsPlayer ? String(target.uuid) : '';
  try {
    let players = target.level.players;
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p == null || !p.isAlive()) continue;
      try { if (typeof p.isSpectator === 'function' && p.isSpectator()) continue; } catch (ex) {}
      if (targetIsPlayer && String(p.uuid) === targetUid) continue;
      let d = getDist(p, target);
      if (p.vehicle != null && d <= seatedRadius) {
        if (d < bestSeatedDist) { bestSeatedDist = d; bestSeated = p; }
      } else if (unseatedRadius > 0 && d <= unseatedRadius) {
        if (d < bestFootDist) { bestFootDist = d; bestFoot = p; }
      }
    }
  } catch (e) {}
  return bestSeated != null ? bestSeated : bestFoot;
}

// ============================================================================
// DEFENSIVE PLAYER HOOKS (RUNS AFTER OFFENSIVE SCALING)
// ============================================================================
function applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now) {
  if (target == null || !target.isPlayer()) return amount;
  const _origIncomingAmt = amount;
  const _isPvpDefense = attacker != null && attacker.isPlayer() && String(attacker.uuid) !== String(target.uuid);
  let tTags = target.tags;

  // [v17.0 ANTI-CHEESE]: Tank XP ONLY from real living enemy attackers (>= 4 dmg), NEVER cactus/magma/fire/fall/self!
  if (amount >= 4.0 && attacker != null && attacker.isLiving() &&
      String(attacker.uuid) !== String(target.uuid) && !areTeammates(target, attacker)) {
    grantFocusXp(target, 'focus_tank', 4, 300, attacker, amount, true);
  }

  if (tTags.contains('cm_tnk_juggernaut')) amount *= 0.85;

  // Gunslinger Ordnance & Demolitions: Self-blast shielding (4-tier)
  let exTier = getPathTier(tTags, 'fg_ex');
  if (dmgLow.includes('explosion') && exTier > 0) {
    if (attacker == null || String(attacker.uuid) === String(target.uuid)) {
      let blastRed = exTier === 4 ? 0.20 : (exTier === 3 ? 0.35 : (exTier === 2 ? 0.45 : 0.60));
      amount *= blastRed;
      showProcBar(target, '§6[Blast Shielding] Self-Explosion Reduced!', 45);
    }
  }

  // Artificer Seated Cockpit Armor (v23.1: Baseline -15% Seated DR for all Artificers, up to -45% with Titan Pilot!)
  if (target.vehicle != null) {
    let cockpitMult = tTags.contains('oath_engineer') ? 0.85 : 1.0;
    let tpTier = getPathTier(tTags, 'fe_tp');
    if (tpTier === 4) cockpitMult = Math.min(cockpitMult, 0.55);
    else if (tpTier === 3) cockpitMult = Math.min(cockpitMult, 0.62);
    else if (tpTier === 2) cockpitMult = Math.min(cockpitMult, 0.68);
    else if (tpTier === 1) cockpitMult = Math.min(cockpitMult, 0.75);

    let nvTier = getPathTier(tTags, 'fe_nv');
    if (nvTier === 4) cockpitMult = Math.min(cockpitMult, 0.60);
    else if (nvTier === 3) cockpitMult = Math.min(cockpitMult, 0.70);

    if (cockpitMult < 1.0) {
      amount *= cockpitMult;
      showProcBar(target, `§6[Armored Hull] -${Math.round((1.0 - cockpitMult) * 100)}% Vehicle Dmg`, 60);
    }
    if (nvTier > 0) target.potionEffects.add('minecraft:water_breathing', 160, 0);
  }

  // Vanguard Shield & Bulwark: Boss DR + Iron Thorns (4-tier)
  let shTier = getPathTier(tTags, 'ft_sh');
  if (shTier > 0) {
    if (attacker != null && !attacker.isPlayer() && Number(attacker.maxHealth) >= 150) {
      let drMult = shTier === 4 ? 0.74 : (shTier === 3 ? 0.78 : (shTier === 2 ? 0.83 : 0.88));
      amount *= drMult;
    }
    let isDirectMelee = !_inThornsReflect &&
      (immediate == null || (attacker != null && String(immediate.uuid) === String(attacker.uuid))) &&
      !dmgLow.includes('thorns') && !dmgLow.includes('magic') && !dmgLow.includes('spell') &&
      !dmgLow.includes('arrow') && !dmgLow.includes('projectile') && !dmgLow.includes('explosion') &&
      !dmgLow.includes('indirect') && !dmgLow.includes('bullet');
    if (attacker != null && attacker.isLiving() && String(attacker.uuid) !== String(target.uuid) &&
      !areTeammates(target, attacker) && isDirectMelee) {
      let refRate = shTier === 4 ? 0.38 : (shTier === 3 ? 0.30 : (shTier === 2 ? 0.24 : 0.18));
      let reflect = amount * refRate;
      reflect = attacker.isPlayer() ? Math.min(reflect * 0.35, 10.0) : Math.min(reflect, 45.0);
      if (reflect >= 1.0) {
        _inThornsReflect = true;
        try {
          let ds = target.damageSources().thorns(target);
          if (typeof attacker.hurt === 'function') attacker.hurt(ds, reflect);
          else attacker.attack(ds, reflect);
        } catch (e) {}
        _inThornsReflect = false;
      }
    }
  }

  // Vanguard Paladin Hammers: Aegis Ward (4-tier)
  let hmTier = getPathTier(tTags, 'ft_hm');
  if (hmTier > 0 && amount >= 6.0) {
    let uid = String(target.uuid);
    let cd = _aegisCooldown[uid] || 0;
    if (now - cd >= 360) {
      _aegisCooldown[uid] = now;
      target.potionEffects.add('minecraft:absorption', 140, hmTier >= 4 ? 2 : 1);
      target.potionEffects.add('minecraft:resistance', 120, hmTier >= 4 ? 1 : 0);
      if (hmTier >= 4) target.potionEffects.add('minecraft:regeneration', 120, 1);
      let healAmt = hmTier === 4 ? 10.0 : (hmTier === 3 ? 7.0 : (hmTier === 2 ? 6.0 : 4.0));
      showProcBar(target, hmTier >= 4 ? '§e[Immortal Crusader] Ward + 10 HP Party Heal!' : '§e[Aegis Ward] Shield + Ally Heal!', 20);
      try {
        let players = target.level.players;
        for (let i = 0; i < players.size(); i++) {
          let ally = players.get(i);
          if (ally != null && ally.isAlive() && areTeammates(target, ally) && getDist(target, ally) <= 16.0) {
            healAllyWithCredit(target, ally, healAmt, now);
            if (hmTier >= 4 && String(ally.uuid) !== String(target.uuid)) ally.potionEffects.add('minecraft:regeneration', 100, 0);
          }
        }
      } catch (e) {}
    }
  }

  // Vanguard Sacred Cleric: Sanctuary Aura & Blessed Bastion (4-tier)
  let clTier = getPathTier(tTags, 'ft_cl');
  if (clTier > 0) {
    let isMagicOrBoss = dmgLow.includes('magic') || dmgLow.includes('spell') ||
      (attacker != null && !attacker.isPlayer() && Number(attacker.maxHealth) >= 150);
    if (isMagicOrBoss && clTier >= 2) {
      amount *= (clTier === 4 ? 0.80 : (clTier === 3 ? 0.84 : 0.88));
    }
    if (amount >= 5.0) {
      let uid = String(target.uuid);
      let cd = _sanctuaryCooldown[uid] || 0;
      if (now - cd >= 320) {
        _sanctuaryCooldown[uid] = now;
        removeEffectSafe(target, 'minecraft:poison');
        removeEffectSafe(target, 'minecraft:wither');
        removeEffectSafe(target, 'minecraft:weakness');
        if (clTier >= 4) target.potionEffects.add('minecraft:absorption', 160, 2);
        showProcBar(target, clTier >= 4 ? '§e[Archpriest Sanctuary] Cleansed + Party Barrier!' : '§e[Sanctuary Aura] Cleansed + Party Heal!', 20);
        try {
          let players = target.level.players;
          let healAmt = clTier === 4 ? 8.0 : (clTier === 3 ? 6.0 : (clTier === 2 ? 5.0 : 4.0));
          for (let i = 0; i < players.size(); i++) {
            let ally = players.get(i);
            if (ally != null && ally.isAlive() && areTeammates(target, ally) && getDist(target, ally) <= 18.0) {
              healAllyWithCredit(target, ally, healAmt, now);
              if (clTier >= 3) ally.potionEffects.add('minecraft:resistance', 80, 0);
            }
          }
        } catch (e) {}
      }
    }
  }

  // [v18.0 PvP BALANCE]: Cap stacked non-armor DR in PvP at 35% max so Tanks are durable, not immortal
  if (_isPvpDefense && _origIncomingAmt > 0 && amount < _origIncomingAmt * 0.65) {
    amount = _origIncomingAmt * 0.65;
  }
  return amount;
}

NativeEvents.onEvent(CombatIncomingDamageEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || target.level == null || target.level.clientSide) return;

    let source = event.getSource();
    let dmgType = getDamageTypeId(source);
    let dmgLow = dmgType.toLowerCase();
    let amount = Number(event.getAmount());
    if (isNaN(amount) || amount <= 0) return;
    if (RpgBridge.inSplashBurst) return;

    let attacker = getSourceAttacker(source);
    let immediate = getSourceImmediate(source);
    let isPlayerAttacker = (attacker != null && attacker.isPlayer());
    let immType = immediate != null ? String(immediate.type) : '';
    let immLow = immType.toLowerCase();
    let now = getGameTick(target.level);

    let origAmount = amount;
    let isCyberMod = dmgLow.includes('createcybernetics') || immLow.startsWith('createcybernetics:') ||
      dmgLow.includes('chromeware') || immLow.startsWith('chromeware:');
    let isAeromancyMod = dmgLow.includes('aero_additions') || immLow.startsWith('aero_additions:');
    let isCannonExplosion = !isCyberMod && !isAeromancyMod && dmgLow.includes('explosion') && (isCannonEntityType(immLow) || isNearRecentCannonBlast(target, now));
    let isMechDmg = !isCyberMod && !isAeromancyMod && (dmgLow.includes('create:') || dmgLow.includes('create.') ||
      dmgLow.includes('createbigcannons') || dmgLow.includes('cbc_at') ||
            dmgLow.includes('ritchiesprojectilelib') || dmgLow.includes('create_submarine') ||
      dmgLow.includes('create_radar') || dmgLow.includes('loconautics') ||
      dmgLow.includes('drivebysable') || dmgLow.includes('aeronautics') ||
      dmgLow.includes('createsky') ||
      dmgLow.includes('let_it_walk') || dmgLow.includes('walker_pistons') ||
      dmgLow.includes('sable:') || dmgLow.includes('shrapnel') ||
      dmgLow.includes('grapeshot') || dmgLow.includes('flak') ||
      dmgLow.includes('cannon_projectile') || dmgLow.includes('molten_metal') ||
      dmgLow.includes('machine_gun') || dmgLow.includes('run_over') ||
      dmgLow.includes('cuckoo_surprise') || dmgLow.includes('torpedo') ||
      immLow.startsWith('let_it_walk:') ||
      immLow.startsWith('create_submarine:') || immLow.startsWith('create_radar:') ||
      immLow.startsWith('loconautics:') ||
      isCannonEntityType(immLow) || isCannonExplosion);

    let isMeleeMech = dmgLow.includes('mechanical_saw') || dmgLow.includes('mechanical_drill') ||
      dmgLow.includes('crush') || dmgLow.includes('run_over');
    let isPotatoCannon = dmgLow.includes('potato_cannon') || dmgLow.includes('potato_recovery') ||
      immLow.includes('potato_projectile');

    if (!isPlayerAttacker && isMechDmg) {
      attacker = findNearbyPilot(target, isMeleeMech ? 18.0 : 160.0, isMeleeMech ? 0 : 32.0);
      isPlayerAttacker = (attacker != null && attacker.isPlayer());
    }

    if (isPlayerAttacker && !target.isPlayer() && Number(target.maxHealth) >= 150) {
      try {
        target.persistentData.putString('rpg_last_attacker_uuid', String(attacker.uuid));
        target.persistentData.putLong('rpg_last_attacker_tick', now);
      } catch (e) {}
    }

    // 1. FRIENDLY FIRE: ON globally, OFF for FTB Teams teammates
    if (target.isPlayer() && isPlayerAttacker && areTeammates(target, attacker)) {
      event.setCanceled(true);
      return;
    }

    if (_inSplashCleave) {
      if (target.isPlayer()) {
        amount = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now);
        event.setAmount(amount);
      }
      return;
    }

    // 2. SEATED MECH PILOT SELF-PROTECTION (own melee saws/drills only)
    if (target.isPlayer() && target.vehicle != null && isMeleeMech) {
      let enemyPilotNearby = (isPlayerAttacker && !areTeammates(target, attacker) && attacker.vehicle != null && getDist(target, attacker) <= 12.0);
      if (!enemyPilotNearby) {
        event.setCanceled(true);
        return;
      }
    }

    if ((isMechDmg || isPotatoCannon) && isPlayerAttacker) {
      try {
        target.persistentData.putString('rpg_mech_pilot_uuid', String(attacker.uuid));
        target.persistentData.putLong('rpg_mech_pilot_tick', now);
      } catch (e) {}
    }

    // =========================================================================
    // 3. ARTIFICER — MECHS, BIG CANNONS, POTATO CANNONS, AERO & NAVAL (39-Node)
    // =========================================================================
    if (isMechDmg || isPotatoCannon) {
      let engRanks = isPlayerAttacker ? getTagRanks(attacker, 'eng_rank_', 30) : 0;
      let bonusPct = engRanks * 0.024;

      if (isPlayerAttacker) {
        let aTags = attacker.tags;
        grantFocusXp(attacker, 'focus_engineer', 5, 100, target, origAmount);

        if (isMeleeMech) {
          let r = getTagRanks(attacker, 'fe_tp_r', 18);
          let tier = getPathTier(aTags, 'fe_tp');
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0) + (tier === 4 ? 0.18 : (tier === 3 ? 0.14 : (tier === 2 ? 0.10 : 0)));
        } else if (isPotatoCannon) {
          let r = getTagRanks(attacker, 'fe_bo_r', 18);
          let tier = getPathTier(aTags, 'fe_bo');
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            bonusPct += (tier === 4 ? 0.38 : (tier === 3 ? 0.30 : (tier === 2 ? 0.22 : 0.15)));
            attacker.potionEffects.add('minecraft:haste', 60, 1);
            if (tier >= 2) attacker.potionEffects.add('minecraft:speed', 60, tier >= 3 ? 1 : 0);
            showProcBar(attacker, tier === 4 ? '§6[Clockwork Overdrive] +38% Potato Punch!' : '§e[Kinetic Surge] Potato Boost!', 35);
          }
        } else {
          let rAm = getTagRanks(attacker, 'fe_am_r', 18);
          let rNv = getTagRanks(attacker, 'fe_nv_r', 18);
          let amTier = getPathTier(aTags, 'fe_am');
          let nvTier = getPathTier(aTags, 'fe_nv');
          bonusPct += rAm * 0.028 + (amTier === 4 ? 0.12 : 0);
          bonusPct += rNv * 0.028 + (nvTier === 4 ? 0.12 : 0);
          if (nvTier > 0) {
            if (nvTier >= 2) target.potionEffects.add('minecraft:glowing', 120, 0);
            if (attacker.vehicle != null || isGlowing(target)) {
              let nvBonus = nvTier === 4 ? 0.44 : (nvTier === 3 ? 0.34 : (nvTier === 2 ? 0.26 : 0.18));
              bonusPct += nvBonus;
              showProcBar(attacker, `§b[Radar Lock-On] +${Math.round(nvBonus * 100)}% Siege Strike!`, 40);
            }
          }
        }

        if (!target.isPlayer() && Number(target.maxHealth) >= 150) {
          if (aTags.contains('eng_keystone_siege')) bonusPct += (aTags.contains('cm_eng_titan') ? 0.35 : 0.25);
          if (!isMeleeMech && !isPotatoCannon) {
            let amTier = getPathTier(aTags, 'fe_am');
            if (amTier === 4) { bonusPct += 0.52; showProcBar(attacker, '§6[Siege Sovereign] +52% Boss Artillery!', 40); }
            else if (amTier === 3) { bonusPct += 0.40; showProcBar(attacker, '§6[Ballistic Calibration] +40% Boss Artillery!', 40); }
            else if (amTier === 2) { bonusPct += 0.32; showProcBar(attacker, '§e[Rangefinder Optics] +32% Boss Artillery!', 40); }
            else if (amTier === 1) { bonusPct += 0.22; showProcBar(attacker, '§e[Bunker Buster] +22% Boss Artillery!', 40); }
          }
        }
      }

      let engMult = 1.0 + bonusPct;
      if (dmgLow.includes('mechanical_saw')) {
        amount *= (2.35 * engMult);
        try {
          if (typeof target.addMotion === 'function') target.addMotion(0, 0.22, 0);
          else if (typeof target.push === 'function') target.push(0, 0.22, 0);
          target.hurtMarked = true;
        } catch (e) {}
      } else if (dmgLow.includes('mechanical_drill')) {
        amount *= (2.20 * engMult);
      } else if (dmgLow.includes('crush')) {
        amount = Math.max(amount, 12.0) * (1.85 * engMult);
      } else if (isPotatoCannon) {
        amount *= (2.15 * engMult);
      } else {
        amount *= (1.90 * engMult);
      }

      if (target.isPlayer()) {
        amount = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now);
      }
      event.setAmount(amount);
      if (isPlayerAttacker) {
        logCombatDebug(attacker, `ARTIFICER type=${dmgType} | ${origAmount.toFixed(1)} -> ${amount.toFixed(1)} (x${(amount / origAmount).toFixed(2)})`);
      }
      return;
    }

    if (!isPlayerAttacker) {
      if (target.isPlayer()) {
        amount = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now);
        event.setAmount(amount);
      }
      return;
    }

    let aTags = attacker.tags;
    let mainHand = attacker.mainHandItem != null ? String(attacker.mainHandItem.id) : '';
    let offHand = attacker.offHandItem != null ? String(attacker.offHandItem.id) : '';

    // Artificer 40% On-Foot Tactical Scaling (Generic weapons +12% crown + +36.8% Gadgets; Full power in Mechs/Cannons/Potato Cannon!)
    let boRanks = getTagRanks(attacker, 'fe_bo_r', 18);
    let boTier = getPathTier(aTags, 'fe_bo');
    let artiFootPct = (aTags.contains('cm_eng_titan') ? 0.12 : 0.0) + boRanks * 0.016 + (boTier === 4 ? 0.08 : 0);
    if (artiFootPct > 0.0 || boTier > 0) {
      amount *= (1.0 + artiFootPct);
      if (boTier > 0) {
        attacker.potionEffects.add('minecraft:haste', 60, 1);
        if (boTier >= 2) attacker.potionEffects.add('minecraft:speed', 60, boTier >= 3 ? 1 : 0);
        grantFocusXp(attacker, 'focus_engineer', 3, 100, target, origAmount);
      }
    }

    // =========================================================================
    // 4. WIZARD — ALL 10 EXCLUSIVE ELEMENTAL & MOD SPELL SCHOOLS (39-Node)
    // =========================================================================
    let isCelestiSrc = dmgLow.includes('celestisynth') || immLow.startsWith('celestisynth:');
    let holdingCataclysmGun = mainHand === 'cataclysm:laser_gatling' || offHand === 'cataclysm:laser_gatling' ||
      mainHand.includes('assault_shoulder_weapon') || offHand.includes('assault_shoulder_weapon');
    let isKnownSpellSrc = isAeromancyMod ||
      dmgLow.includes('irons_spellbooks') || dmgLow.includes('cataclysm_spellbooks') ||
      dmgLow.includes('gtbcs_') || dmgLow.includes('somakespells') || dmgLow.includes('iss_magicfromtheeast') ||
      dmgLow.includes('spell_engine') || dmgLow.includes('paladins') ||
      dmgLow.includes('spell') || dmgLow.includes('magic') ||
      dmgLow.includes('lightning_magic') || dmgLow.includes('fire_magic') ||
      dmgLow.includes('ice_magic') || dmgLow.includes('blood_magic') ||
      dmgLow.includes('ender_magic') || dmgLow.includes('eldritch_magic') ||
      dmgLow.includes('holy_magic') || dmgLow.includes('nature_magic') ||
      dmgLow.includes('evocation_magic') || dmgLow.includes('spirit') ||
      dmgLow.includes('symmetry') || dmgLow.includes('abyssal') ||
      dmgLow.includes('technomancy') || dmgLow.includes('aqua') || dmgLow.includes('geo') ||
      dmgLow.includes('wind') ||
      immLow.startsWith('irons_spellbooks:') || immLow.startsWith('cataclysm_spellbooks:') ||
      immLow.startsWith('gtbcs_geomancy_plus:') || immLow.startsWith('iss_magicfromtheeast:') ||
      immLow.startsWith('somakespells:') || immLow.startsWith('spell_engine:');
    let isHitscanGun = false;
    try {
      let hsTick = Number(target.persistentData.getLong('rpg_hitscan_gun_tick')) || 0;
      if (hsTick > 0 && hsTick === now) isHitscanGun = true;
    } catch (e) {}
    let isTrueMagicMod = isAeromancyMod ||
      dmgLow.includes('irons_spellbooks') || dmgLow.includes('cataclysm_spellbooks') ||
      dmgLow.includes('gtbcs_') || dmgLow.includes('somakespells') || dmgLow.includes('iss_magicfromtheeast') ||
      dmgLow.includes('paladins') || dmgLow.includes('holy') || dmgLow.includes('radiant') ||
      immLow.startsWith('irons_spellbooks:') || immLow.startsWith('cataclysm_spellbooks:') ||
      immLow.startsWith('gtbcs_geomancy_plus:') || immLow.startsWith('iss_magicfromtheeast:') ||
      immLow.startsWith('somakespells:');
    let isCataclysmWeaponEntity = (immLow.startsWith('cataclysm:') || dmgLow.includes('cataclysm')) && !isTrueMagicMod;
    let holdingCataclysmBow = isCataclysmBowItem(mainHand) || isCataclysmBowItem(offHand);
    let holdingCataclysmMelee = isCataclysmMeleeItem(mainHand) || isCataclysmMeleeItem(offHand);
    let isCataclysmGunShot = holdingCataclysmGun && !isTrueMagicMod && !dmgLow.includes('player') &&
      (isCataclysmWeaponEntity || dmgLow.includes('laser') || dmgLow.includes('explosion') || dmgLow.includes('magic') || dmgLow.includes('wither') || dmgLow.includes('void'));
    let isCataclysmBowSkill = holdingCataclysmBow && isCataclysmWeaponEntity;
    let isCataclysmMeleeSkill = holdingCataclysmMelee && !holdingCataclysmGun && !holdingCataclysmBow && isCataclysmWeaponEntity;
    let isGunProjEarly = isHitscanGun || dmgLow.includes('scguns') || immLow.startsWith('scguns:') ||
      immLow.startsWith('reliquary:shot') || isCataclysmGunShot;
    // [v24.26] Don't treat Spell Engine / Cataclysm / Celestisynth melee skills on non-Wizard melee classes as Wizard Spells!
    let isNonMageMeleeSkill = !isTrueMagicMod && !aTags.contains('oath_mage') &&
      (holdingCataclysmMelee || (mainHand.startsWith('celestisynth:') && mainHand !== 'celestisynth:rainfall_serenity') ||
       mainHand.includes('sword') || mainHand.includes('axe') || mainHand.includes('blade') || mainHand.includes('katana') ||
       mainHand.includes('scythe') || mainHand.includes('glaive') || mainHand.includes('hammer') || mainHand.includes('dagger') ||
       mainHand.includes('spear') || mainHand.includes('halberd') || mainHand.includes('mace') || mainHand.includes('cleaver') ||
       mainHand.includes('rapier') || mainHand.includes('claymore') || mainHand.includes('knife') || mainHand.includes('skillet') ||
       mainHand.includes('gauntlet') || mainHand.includes('claw'));
    let isSpellDmg = !isCelestiSrc && !isGunProjEarly && !isCataclysmBowSkill && !isCataclysmMeleeSkill && !isNonMageMeleeSkill && isKnownSpellSrc && !dmgLow.includes('thorns') && !dmgLow.includes('player');

    if (isSpellDmg) {
      grantFocusXp(attacker, 'focus_mage', 4, 90, target, origAmount);
      let bonusPct = 0.0;
      let targetIsBoss = !target.isPlayer() && Number(target.maxHealth) >= 150;
      if (aTags.contains('cm_mag_sovereign') && targetIsBoss) bonusPct += 0.15;

      // 4.1 Spirit & Symmetry (Magic From The East)
      let isEasternSoul = dmgLow.includes('soul_') && !dmgLow.includes('fire') && !dmgLow.includes('flame') &&
        !dmgLow.includes('abyssal') && !dmgLow.includes('blood') && !dmgLow.includes('ender');
      if (dmgLow.includes('iss_magicfromtheeast') || immLow.startsWith('iss_magicfromtheeast:') ||
        dmgLow.includes('spirit') || dmgLow.includes('symmetry') || dmgLow.includes('jade') || isEasternSoul) {
        let r = getTagRanks(attacker, 'fm_sp_r', 18);
        let tier = getPathTier(aTags, 'fm_sp');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            attacker.potionEffects.add('minecraft:speed', 60, tier === 4 ? 1 : 0);
            if (tier >= 2) target.potionEffects.add('minecraft:glowing', 100, 0);
            if (tier >= 3) {
              let uid = String(attacker.uuid);
              if (!_siphonCooldown[uid] || (now - _siphonCooldown[uid]) >= 14) {
                _siphonCooldown[uid] = now;
                try { attacker.heal(tier === 4 ? 3.0 : 2.0); } catch (e) {}
              }
            }
            if (isGlowing(target) || targetIsBoss) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§b[Celestial Daoist] +36% Spirit/Symmetry!' : '§b[Soul Resonance] Spirit Surge!', 40);
            }
          }
        }
      }
      // 4.2 Abyssal & Aqua
      else if (dmgLow.includes('abyssal') || dmgLow.includes('aqua') || dmgLow.includes('water') ||
        immLow.includes('abyssal') || immLow.includes('tidal') || immLow.includes('bubble') || immLow.includes('water_splash')) {
        let r = getTagRanks(attacker, 'fm_ab_r', 18);
        let tier = getPathTier(aTags, 'fm_ab');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            if (isSlowedOrChilled(target) || target.isInWater() || targetIsBoss) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§3[Leviathan Chosen] +36% Abyssal/Aqua!' : '§3[Crushing Depth] Tidal Surge!', 40);
            }
            target.potionEffects.add('minecraft:slowness', tier === 4 ? 100 : 60, tier >= 2 ? 1 : 0);
          }
        }
      }
      // 4.3 Geomancy, Technomancy & Arcane Siege Spellblade
      else if (dmgLow.includes('gtbcs_') || immLow.startsWith('gtbcs_geomancy_plus:') ||
        dmgLow.includes('somakespells') || immLow.startsWith('somakespells:') ||
        dmgLow.includes('geo') || dmgLow.includes('technomancy') || dmgLow.includes('gravity') || dmgLow.includes('shockwave') ||
        dmgLow.includes('earthquake') || dmgLow.includes('laser') || dmgLow.includes('arcane_siege') ||
        immLow.includes('geomancy') || immLow.includes('techno') || immLow.includes('missile') ||
        ((aTags.contains('fm_gt_r1') || getPathTier(aTags, 'fm_gt') > 0) && (() => { let sc = getMeleeCategories(mainHand, false); return sc.sword || sc.greatsword || sc.axe || sc.polearm; })())) {
        let r = getTagRanks(attacker, 'fm_gt_r', 18);
        let tier = getPathTier(aTags, 'fm_gt');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            target.potionEffects.add('minecraft:weakness', 60, tier === 4 ? 1 : 0);
            if (getArmorVal(target) >= 6 || targetIsBoss) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§6[Titan-Forge Archmage] +36% Arcane Siege!' : '§6[Tectonic Pulse] Armor Shatter!', 40);
            }
          }
        }
      }
      // 4.4 Holy & Radiance
      else if (dmgLow.includes('holy') || dmgLow.includes('radiant') || dmgLow.includes('paladins') ||
        immLow.includes('holy') || immLow.includes('sunbeam') || immLow.includes('divine')) {
        let r = getTagRanks(attacker, 'fm_hl_r', 18);
        let tier = getPathTier(aTags, 'fm_hl');
        let rc = getTagRanks(attacker, 'ft_cl_r', 18);
        let clTier = getPathTier(aTags, 'ft_cl');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            let uid = String(attacker.uuid);
            if (!_siphonCooldown[uid] || (now - _siphonCooldown[uid]) >= 16) {
              _siphonCooldown[uid] = now;
              try { attacker.heal(tier === 4 ? 3.5 : (tier >= 2 ? 2.5 : 1.8)); } catch (e) {}
              if (tier >= 3) attacker.potionEffects.add('minecraft:absorption', 80, tier === 4 ? 1 : 0);
            }
            let tTypeLow = String(target.type).toLowerCase();
            if (targetIsBoss || tTypeLow.includes('undead') || tTypeLow.includes('skeleton') || tTypeLow.includes('zombie') || tTypeLow.includes('wither')) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§e[Seraphic Archon] +36% Radiant Smite!' : '§e[Radiant Smite] Holy Surge!', 40);
            }
          }
        }
        if (rc > 0 || clTier > 0) {
          bonusPct += rc * 0.033 + (clTier === 4 ? 0.16 : 0) + (clTier === 4 && targetIsBoss ? 0.30 : 0);
          grantFocusXp(attacker, 'focus_tank', 4, 90, target, origAmount);
        }
      }
      // 4.5 Nature & Venom
      else if (dmgLow.includes('nature') || dmgLow.includes('poison') || dmgLow.includes('acid') ||
        immLow.includes('poison') || immLow.includes('acid') || immLow.includes('firefly') || immLow.includes('root')) {
        let r = getTagRanks(attacker, 'fm_nt_r', 18);
        let tier = getPathTier(aTags, 'fm_nt');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            if (hasEffectSafe(target, 'minecraft:poison') || hasEffectSafe(target, 'minecraft:wither')) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§2[Elder Sylvan] +36% Blightburst!' : '§2[Blightbloom] Venom Surge!', 40);
            }
            target.potionEffects.add('minecraft:poison', tier === 4 ? 120 : 80, tier >= 3 ? 1 : 0);
            if (tier === 4) target.potionEffects.add('minecraft:wither', 80, 0);
          }
        }
      }
      // 4.6 Evocation & Summoner
      else if (dmgLow.includes('evocation') || dmgLow.includes('fang') || dmgLow.includes('arrow_volley') ||
        immLow.includes('fang') || immLow.includes('evocation') || immLow.includes('firecracker') || immLow.includes('chain_creeper')) {
        let r = getTagRanks(attacker, 'fm_ev_r', 18);
        let tier = getPathTier(aTags, 'fm_ev');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0 && (getArmorVal(target) >= 6 || targetIsBoss)) {
            let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
            bonusPct += add;
            showProcBar(attacker, tier === 4 ? '§a[High Evoker] +36% Arcane Fang!' : '§a[Arcane Fang] Armor-Crack!', 40);
          }
        }
      }
      // 4.7 Lightning & Aeromancy Wind (Stormcaller)
      else if (isAeromancyMod || dmgLow.includes('lightning') || dmgLow.includes('wind') ||
        immLow.includes('lightning') || immLow.includes('shockwave') || immLow.includes('wind')) {
        let r = getTagRanks(attacker, 'fm_lt_r', 18);
        let tier = getPathTier(aTags, 'fm_lt');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            target.potionEffects.add('minecraft:slowness', 45, tier >= 3 ? 1 : 0);
            if (targetIsBoss) {
              let add = tier === 4 ? 0.34 : (tier === 3 ? 0.26 : (tier === 2 ? 0.20 : 0.14));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§b[Tempest Archmage] +34% Boss Shock!' : '§b[Static Shock] Boss Surge!', 40);
            }
          }
        }
      }
      // 4.8 Fire & Infernal Fire
      else if (dmgLow.includes('fire') || dmgLow.includes('flame') || dmgLow.includes('magma') || dmgLow.includes('infernal') || immLow.includes('fire')) {
        let r = getTagRanks(attacker, 'fm_fr_r', 18);
        let tier = getPathTier(aTags, 'fm_fr');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            if (target.isOnFire()) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§c[Sovereign of Ash] +36% vs Burning!' : '§c[Wildfire] Burn Bonus!', 40);
            }
            igniteEntitySafe(target, tier === 4 ? 180 : (tier >= 2 ? 130 : 100));
          }
        }
      }
      // 4.9 Ice
      else if (dmgLow.includes('ice') || dmgLow.includes('frost') || dmgLow.includes('freeze') || immLow.includes('icicle') || immLow.includes('cone_of_cold')) {
        let r = getTagRanks(attacker, 'fm_ic_r', 18);
        let tier = getPathTier(aTags, 'fm_ic');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            if (isSlowedOrChilled(target)) {
              let add = tier === 4 ? 0.36 : (tier === 3 ? 0.28 : (tier === 2 ? 0.22 : 0.15));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§3[Frostbound Sovereign] +36% Shatter!' : '§3[Shatter Frost] Ice Surge!', 40);
            }
            target.potionEffects.add('minecraft:slowness', tier === 4 ? 100 : 60, tier >= 2 ? 1 : 0);
          }
        }
      }
      // 4.10 Blood, Ender, Crimson & Eldritch
      else if (dmgLow.includes('blood') || dmgLow.includes('ender') || dmgLow.includes('void') || dmgLow.includes('eldritch') || dmgLow.includes('crimson') ||
        immLow.includes('blood') || immLow.includes('ender') || immLow.includes('void') || immLow.includes('crimson')) {
        let r = getTagRanks(attacker, 'fm_bv_r', 18);
        let tier = getPathTier(aTags, 'fm_bv');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
          if (tier > 0) {
            let uid = String(attacker.uuid);
            if (!_siphonCooldown[uid] || (now - _siphonCooldown[uid]) >= 12) {
              _siphonCooldown[uid] = now;
              let maxHeal = tier === 4 ? 4.0 : (tier === 3 ? 3.0 : (tier === 2 ? 2.4 : 1.8));
              try { attacker.heal(Math.min(maxHeal, amount * (1.0 + bonusPct) * 0.07)); } catch (e) {}
            }
            let tMax = Math.max(1.0, Number(target.maxHealth) || 20.0);
            if (Number(target.health) / tMax <= 0.45) {
              let add = tier === 4 ? 0.34 : (tier === 3 ? 0.26 : (tier === 2 ? 0.20 : 0.14));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§5[Blood Moon Archon] +34% Execute!' : '§5[Crimson Siphon] Execute!', 40);
            }
          }
        }
      }

      let finalSpell = amount * (1.0 + bonusPct);
      if (target.isPlayer()) {
        let msKey = String(attacker.uuid) + ':' + String(target.uuid);
        let lastSp = _pvpMultiSpellWindow[msKey] || 0;
        if (lastSp > 0 && (now - lastSp) <= 8) finalSpell *= 0.78;
        _pvpMultiSpellWindow[msKey] = now;
      }
      if (target.isPlayer()) finalSpell = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, finalSpell, now);
      event.setAmount(finalSpell);
      logCombatDebug(attacker, `SPELL type=${dmgType} | ${origAmount.toFixed(1)} -> ${finalSpell.toFixed(1)} (x${(finalSpell / origAmount).toFixed(2)})`);
      return;
    }

    // =========================================================================
    // 5. GUNSLINGER — 5 ARCHETYPE PATHS (39-Node Balanced Scaling)
    // =========================================================================
    let gunHand = isGunItem(mainHand) ? mainHand : (isGunItem(offHand) ? offHand : '');
    let isCataclysmGun = gunHand === 'cataclysm:laser_gatling' || gunHand.includes('assault_shoulder_weapon');
    let isNotMeleeOrThorns = !dmgLow.includes('player') && !dmgLow.includes('thorns');
    let isGunHit = isHitscanGun || dmgLow.includes('scguns') || immLow.startsWith('scguns:') ||
      immLow.startsWith('reliquary:shot') || (gunHand === 'reliquary:handgun' && isNotMeleeOrThorns) ||
      (isCataclysmGun && isNotMeleeOrThorns) ||
      (gunHand.startsWith('scguns:') && (dmgLow.includes('bullet') || dmgLow.includes('projectile') || dmgLow.includes('explosion')));

    if (isGunHit) {
      if (!isHitscanGun && origAmount >= 2.0) {
        if (!RpgBridge.lastRawGunDmg) RpgBridge.lastRawGunDmg = {};
        RpgBridge.lastRawGunDmg[String(attacker.uuid)] = { dmg: origAmount, tick: now, item: gunHand || mainHand };
      }
      grantFocusXp(attacker, 'focus_gunslinger', 4, 90, target, origAmount);
      let ranged = getAttrTotal(attacker, 'puffish_attributes:ranged_damage');
      let gunRanks = getTagRanks(attacker, 'gun_rank_', 24);
      let bonusPct = (ranged * 0.020) + (gunRanks * 0.018);
      let targetIsBoss = !target.isPlayer() && Number(target.maxHealth) >= 150;

      if (aTags.contains('gun_keystone_ap') && (getArmorVal(target) >= 6 || targetIsBoss)) {
        bonusPct += (aTags.contains('cm_gun_ace') ? 0.18 : 0.13);
      }

      let gunClass = classifyGun(gunHand || mainHand);
      if (((dmgLow.includes('explosion') && (gunClass === 'rifle' || gunClass === 'heavy')) || gunHand === 'scguns:rocket_rifle' || gunHand.includes('assault_shoulder_weapon')) && getTagRanks(attacker, 'fg_ex_r', 18) > 0) {
        gunClass = 'explosive';
      }

      if (gunClass === 'pistol') {
        let r = getTagRanks(attacker, 'fg_pi_r', 18);
        let tier = getPathTier(aTags, 'fg_pi');
        if (r > 0 || tier > 0) bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
        let uid = String(attacker.uuid);
        if (!_gunShotTick[uid] || (now - _gunShotTick[uid]) >= 2) {
          _gunShotTick[uid] = now;
          let cnt = (_gunShotCounter[uid] || 0) + 1;
          let cadence = tier >= 3 ? 3 : 4;
          if (cnt >= cadence) {
            _gunShotCounter[uid] = 0;
            if (tier > 0) {
              let add = tier === 4 ? 0.52 : (tier === 3 ? 0.42 : (tier === 2 ? 0.34 : 0.26));
              bonusPct += add;
              showProcBar(attacker, tier === 4 ? '§6[Sundown Duelist] 3rd Shot +52%!' : '§e[High Noon] Crit Shot!', 10);
            } else {
              bonusPct += 0.16;
            }
            attacker.potionEffects.add('minecraft:speed', 60, tier >= 3 ? 1 : 0);
          } else {
            _gunShotCounter[uid] = cnt;
          }
        }
      } else if (gunClass === 'shotgun') {
        // [v24.5 LIVE BALANCE] Shotguns fire 6-10 pellets/shot — tuned so Tanks & Warriors aren't insta-melted!
        let r = getTagRanks(attacker, 'fg_sg_r', 18);
        let tier = getPathTier(aTags, 'fg_sg');
        if (r > 0 || tier > 0) bonusPct += r * 0.018 + (tier === 4 ? 0.08 : 0);
        let dist = getDist(attacker, target);
        if (dist <= 8.0) {
          target.potionEffects.add('minecraft:slowness', 35, 0);
          if (tier >= 2) attacker.potionEffects.add('minecraft:resistance', 45, 0);
        }
        if (tier > 0 && dist <= 9.0) {
          let maxPb = tier === 4 ? 0.26 : (tier === 3 ? 0.21 : (tier === 2 ? 0.16 : 0.12));
          let bonus = ((9.0 - dist) / 9.0) * maxPb;
          bonusPct += bonus;
          if (bonus >= 0.12) showProcBar(attacker, `§c[Point-Blank] +${Math.round(bonus * 100)}% Blast!`, 35);
        }
        if (target.isPlayer()) amount *= 0.78;
      } else if (gunClass === 'rifle') {
        let r = getTagRanks(attacker, 'fg_rf_r', 18);
        let tier = getPathTier(aTags, 'fg_rf');
        if (r > 0 || tier > 0) bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
        let dist = Math.min(48.0, getDist(attacker, target));
        if (isGlowing(target)) bonusPct += 0.12;
        if (dist >= 16.0) target.potionEffects.add('minecraft:glowing', 100, 0);
        if (tier > 0 && dist > 8.0) {
          let maxLr = target.isPlayer() ? (tier === 4 ? 0.42 : (tier === 3 ? 0.34 : (tier === 2 ? 0.28 : 0.20))) : (tier === 4 ? 0.54 : (tier === 3 ? 0.44 : (tier === 2 ? 0.34 : 0.24)));
          let bonus = ((dist - 8.0) / 40.0) * maxLr;
          bonusPct += bonus;
          if (bonus >= 0.16) showProcBar(attacker, `§b[Long-Range Zero] +${Math.round(bonus * 100)}% Precision!`, 35);
        }
      } else if (gunClass === 'heavy') {
        let r = getTagRanks(attacker, 'fg_hv_r', 18);
        let tier = getPathTier(aTags, 'fg_hv');
        if (r > 0 || tier > 0) bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
        if (target.isOnFire()) {
          let burnBonus = tier === 4 ? 0.46 : (tier === 3 ? 0.36 : (tier === 2 ? 0.28 : (tier === 1 ? 0.20 : 0.10)));
          bonusPct += burnBonus;
          showProcBar(attacker, `§6[Thermal Meltdown] +${Math.round(burnBonus * 100)}% vs Burning!`, 40);
        }
        if (tier >= 3) target.potionEffects.add('minecraft:weakness', 50, 0);
        igniteEntitySafe(target, 100);
      } else if (gunClass === 'explosive') {
        let r = getTagRanks(attacker, 'fg_ex_r', 18);
        let tier = getPathTier(aTags, 'fg_ex');
        if (r > 0 || tier > 0) bonusPct += r * 0.026 + (tier === 4 ? 0.12 : 0);
        if (tier > 0) {
          if (getArmorVal(target) >= 6 || targetIsBoss) {
            let add = tier === 4 ? 0.42 : (tier === 3 ? 0.34 : (tier === 2 ? 0.28 : 0.20));
            bonusPct += add;
            showProcBar(attacker, tier === 4 ? '§6[Doomsday Bombardier] +42% Demo!' : '§e[Blast Shred] +Armor Break!', 35);
          }
          if (tier >= 3) splashCleave(attacker, target, 3.5, amount * (1.0 + bonusPct) * 0.24, 'minecraft:slowness', 60, 1);
        }
      }

      if (CATACLYSM_APEX_WEAPONS[gunHand]) bonusPct += (CATACLYSM_APEX_WEAPONS[gunHand] - 1.0);

      let finalGun = amount * (1.0 + bonusPct);
      if (target.isPlayer()) finalGun = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, finalGun, now);
      event.setAmount(finalGun);
      logCombatDebug(attacker, `GUN[${gunClass}] | ${origAmount.toFixed(1)} -> ${finalGun.toFixed(1)} (x${(finalGun / origAmount).toFixed(2)})`);
      return;
    }

    // =========================================================================
    // 6. RANGER / ARCHER — 4 PATHS (39-Node)
    // =========================================================================
    let isThrown = dmgLow.includes('trident') || immLow.includes('trident') || immLow.includes('javelin') || immLow.includes('spear') || immLow.includes('kunai');
    let isHitscanArrow = false; try { let hat = Number(target.persistentData.getLong('rpg_hitscan_arrow_tick')) || 0; if (hat > 0 && hat === now) isHitscanArrow = true; } catch (e) {}
    let mainIsCelestiMelee = mainHand.startsWith('celestisynth:') && mainHand !== 'celestisynth:rainfall_serenity';
    let isBowHit = isHitscanArrow || dmgLow.includes('arrow') || immLow.includes('arrow') || immLow.includes('bolt') || isThrown ||
      dmgLow.includes('rainfall') || immLow.includes('rainfall') || isCataclysmBowSkill ||
      ((mainHand === 'celestisynth:rainfall_serenity' || (offHand === 'celestisynth:rainfall_serenity' && !mainIsCelestiMelee)) && isCelestiSrc) ||
      immLow.startsWith('too_many_bows:') || immLow.startsWith('archers:') ||
      immLow.startsWith('archers_expansion:') || immLow.startsWith('expanded_combat:');

    if (isBowHit) {
      if (!isHitscanArrow && origAmount >= 2.0) {
        if (!RpgBridge.lastRawBowDmg) RpgBridge.lastRawBowDmg = {};
        let bowItemKey = (mainHand.includes('bow') || mainHand.includes('rainfall') || mainHand.includes('arbalest')) ? mainHand : (offHand && offHand !== 'minecraft:air' ? offHand : mainHand);
        RpgBridge.lastRawBowDmg[String(attacker.uuid)] = { dmg: origAmount, tick: now, item: bowItemKey };
      }
      grantFocusXp(attacker, 'focus_archer', 4, 90, target, origAmount);
      let bonusPct = 0.0;
      let targetIsBoss = !target.isPlayer() && Number(target.maxHealth) >= 150;
      if (aTags.contains('cm_arc_phantom') && targetIsBoss) bonusPct += 0.20;

      let isRainfall = mainHand === 'celestisynth:rainfall_serenity' || offHand === 'celestisynth:rainfall_serenity';
      let isCrossbow = !isRainfall && (mainHand.includes('crossbow') || mainHand.includes('arbalest') ||
        offHand.includes('crossbow') || offHand.includes('arbalest') || immLow.includes('bolt'));
      let hasElemPath = aTags.contains('fa_eb_r1') || getPathTier(aTags, 'fa_eb') > 0;
      let hasSkirmPath = aTags.contains('fa_sk_r1') || getPathTier(aTags, 'fa_sk') > 0;
      let hasLongbowPath = aTags.contains('fa_lb_r1') || getPathTier(aTags, 'fa_lb') > 0;
      let isElemBow = !isRainfall && !isCrossbow && (mainHand.startsWith('too_many_bows:') || offHand.startsWith('too_many_bows:') ||
        immLow.startsWith('too_many_bows:') || (hasElemPath && isTippedOrSpecialArrow(immediate, offHand)));
      let isShortbow = !isRainfall && !isCrossbow && !isElemBow && (
        mainHand.includes('shortbow') || mainHand.includes('short_bow') || mainHand.includes('rapid') ||
        offHand.includes('shortbow') || offHand.includes('short_bow') || isThrown ||
        (hasSkirmPath && !hasLongbowPath && getDist(attacker, target) <= 16.0)
      );
      let isLongbow = isRainfall || (!isCrossbow && !isElemBow && !isShortbow);

      if (isShortbow && hasSkirmPath) {
        let r = getTagRanks(attacker, 'fa_sk_r', 18);
        let tier = getPathTier(aTags, 'fa_sk');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        if (tier > 0 && getDist(attacker, target) <= 16.0) {
          bonusPct += (tier === 4 ? 0.42 : (tier === 3 ? 0.34 : (tier === 2 ? 0.26 : 0.18)));
          attacker.potionEffects.add('minecraft:speed', 60, 1);
          showProcBar(attacker, tier === 4 ? '§a[Tempest Windrunner] +42% Skirmish!' : '§a[Windstep Kite] Speed II + Burst!', 30);
        }
      } else if (isLongbow) {
        let r = getTagRanks(attacker, 'fa_lb_r', 18);
        let tier = getPathTier(aTags, 'fa_lb');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        let dist = Math.min(44.0, getDist(attacker, target));
        if (dist >= 15.0) target.potionEffects.add('minecraft:glowing', 80, 0);
        if (isRainfall) target.potionEffects.add('minecraft:weakness', 60, 0);
        if (tier > 0 && dist > 6.0) {
          let maxLs = target.isPlayer() ? (tier === 4 ? 0.38 : (tier === 3 ? 0.32 : (tier === 2 ? 0.26 : 0.20))) : (tier === 4 ? 0.58 : (tier === 3 ? 0.48 : (tier === 2 ? 0.38 : 0.28)));
          let bonus = ((dist - 6.0) / 38.0) * maxLs;
          bonusPct += bonus;
          if (bonus >= 0.16) showProcBar(attacker, `§a[Longshot] +${Math.round(bonus * 100)}% Distance Dmg!`, 35);
        }
      } else if (isCrossbow) {
        let r = getTagRanks(attacker, 'fa_cb_r', 18);
        let tier = getPathTier(aTags, 'fa_cb');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        if (getArmorVal(target) >= 6) bonusPct += (tier >= 3 ? 0.20 : 0.15);
        if (tier > 0) {
          let uid = String(attacker.uuid);
          let tid = String(target.uuid);
          let rec = _huntersMark[uid];
          if (rec && rec.targetId === tid && (now - rec.time) <= 140) {
            rec.stacks = Math.min(5, rec.stacks + 1);
            rec.time = now;
          } else {
            rec = { targetId: tid, stacks: 1, time: now };
          }
          _huntersMark[uid] = rec;
          let per = tier === 4 ? 0.12 : (tier === 3 ? 0.10 : (tier === 2 ? 0.08 : 0.06));
          let bonus = rec.stacks * per;
          bonusPct += bonus;
          if (rec.stacks >= 2) showProcBar(attacker, `§b[Hunter's Mark x${rec.stacks}] +${Math.round(bonus * 100)}% Dmg`, 25);
        }
      } else if (isElemBow) {
        let r = getTagRanks(attacker, 'fa_eb_r', 18);
        let tier = getPathTier(aTags, 'fa_eb');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        target.potionEffects.add('minecraft:glowing', 100, 0);
        if (tier > 0) {
          target.potionEffects.add('minecraft:weakness', 100, tier === 4 ? 1 : 0);
          target.potionEffects.add('minecraft:slowness', 80, 0);
          if (tier >= 3) target.potionEffects.add('minecraft:wither', 80, tier === 4 ? 1 : 0);
          if (targetIsBoss) {
            bonusPct += (tier === 4 ? 0.44 : (tier === 3 ? 0.34 : (tier === 2 ? 0.26 : 0.18)));
            showProcBar(attacker, tier === 4 ? '§5[Eclipse Fletcher] Wither II +44% Boss!' : '§5[Hex Arrows] Boss Surge!', 40);
          }
        }
      }

      // [v24.26] Scale Cataclysm Bow special skill entities with Archer Ranged Damage (Apex bonus applied cleanly once in Section 8!)
      if (isCataclysmBowSkill && !dmgLow.includes('arrow') && !immLow.includes('arrow')) {
        let rangedCat = getAttrTotal(attacker, 'puffish_attributes:ranged_damage');
        if (rangedCat > 0) bonusPct += Math.min(1.60, rangedCat * 0.024);
      }
      amount *= (1.0 + bonusPct);
    }

    // =========================================================================
    // 7. MELEE WEAPON-TYPE PATHS (WARRIOR x5, VANGUARD x4, COOK BUTCHER)
    // =========================================================================
    let isDirectPlayerBody = !isCyberMod && (immediate == null || String(immediate.uuid) === String(attacker.uuid)) &&
      !dmgLow.includes('thorns') && !dmgLow.includes('explosion') && !dmgLow.includes('magic') &&
      !dmgLow.includes('fire') && !dmgLow.includes('burn') && !dmgLow.includes('wither') &&
      !dmgLow.includes('poison') && !dmgLow.includes('fall');
    let isModdedMeleeSkill = isCataclysmMeleeSkill ||
      (!isBowHit && !isGunHit && !isSpellDmg && (immLow.startsWith('mowziesmobs:') || immLow.startsWith('born_in_chaos_v1:') || immLow.startsWith('legendary_monsters:')));
    let isMeleeHit = !isBowHit && !dmgLow.includes('thorns') && (
      dmgLow.includes('player') || dmgLow.includes('mob') ||
      isCelestiSrc || isModdedMeleeSkill || (mainHand.startsWith('cataclysm:') && !isGunHit && isDirectPlayerBody) || isDirectPlayerBody
    );

    if (isMeleeHit) {
      grantFocusXp(attacker, 'focus_warrior', 4, 95, target, origAmount);
      let bonusPct = 0.0;
      let flatBonus = 0.0;
      let targetIsBoss = !target.isPlayer() && Number(target.maxHealth) >= 150;
      if (aTags.contains('cm_war_sovereign') && targetIsBoss) bonusPct += 0.18;

      let mCats = getMeleeCategories(mainHand, true);
      let oCats = getMeleeCategories(offHand, false);
      let hasShield = offHand.includes('shield') || offHand.includes('bulwark') || offHand.includes('targe') || offHand.includes('buckler') ||
        mainHand.includes('shield') || mainHand.includes('bulwark') || mainHand.includes('targe') || mainHand.includes('buckler') ||
        mainHand === 'celestisynth:crescentia' || offHand === 'celestisynth:crescentia';
      let pendingCleave = null;

      if (mCats.katana && nextHitCount(attacker, 'katana', 3)) {
        bonusPct += 0.22;
        attacker.potionEffects.add('minecraft:speed', 50, 0);
        showProcBar(attacker, '§6[Iaijutsu] 3rd-Hit +22% Slash + Speed!', 25);
      }

      if (mCats.dagger || oCats.dagger) {
        let r = getTagRanks(attacker, 'fw_dg_r', 18);
        let tier = getPathTier(aTags, 'fw_dg');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        let allowBaseDagger = (r > 0 || tier > 0 || (!mCats.sword && !mainHand.startsWith('farmersdelight:')) || aTags.contains('oath_warrior'));
        let isAmbush = allowBaseDagger && (isBehindTarget(attacker, target) || attacker.isCrouching() || hasEffectSafe(attacker, 'minecraft:invisibility') || hasEffectSafe(target, 'minecraft:poison') || hasEffectSafe(target, 'minecraft:wither') || nextHitCount(attacker, 'dagger_shadowstep', 4));
        if (allowBaseDagger && (isAmbush || getArmorVal(target) >= 8)) {
          let ambBonus = tier === 4 ? 0.52 : (tier === 3 ? 0.42 : (tier === 2 ? 0.32 : (tier === 1 ? 0.22 : 0.16)));
          bonusPct += ambBonus;
          if (tier > 0) {
            attacker.potionEffects.add('minecraft:speed', 50, tier >= 3 ? 1 : 0);
            if (tier === 2) target.potionEffects.add('minecraft:poison', 60, 0);
            if (tier >= 3) target.potionEffects.add('minecraft:wither', 60, 0);
            if (tier === 4) {
              let uid = String(attacker.uuid);
              if (!_siphonCooldown[uid] || (now - _siphonCooldown[uid]) >= 16) {
                _siphonCooldown[uid] = now;
                try { attacker.heal(2.5); } catch (e) {}
              }
            }
          }
          showProcBar(attacker, `§5[Shadow Ambush] +${Math.round(ambBonus * 100)}% Vital Strike!`, 25);
        }
      }

      if (mCats.sword || oCats.sword) {
        let r = getTagRanks(attacker, 'fw_sw_r', 18);
        let tier = getPathTier(aTags, 'fw_sw');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        if (mainHand === 'celestisynth:keres' || mainHand === 'cataclysm:the_incinerator') {
          igniteEntitySafe(target, 80);
          target.potionEffects.add('minecraft:weakness', 60, 0);
        }
        if (tier > 0) {
          let uid = String(attacker.uuid);
          let rec = _swordStreak[uid];
          if (rec && (now - rec.time) <= 70) {
            rec.stacks = Math.min(5, rec.stacks + 1);
            rec.time = now;
          } else {
            rec = { stacks: 1, time: now };
          }
          _swordStreak[uid] = rec;
          let perStack = tier === 4 ? 0.08 : (tier === 3 ? 0.065 : (tier === 2 ? 0.05 : 0.035));
          let bonus = rec.stacks * perStack;
          bonusPct += bonus;
          if (rec.stacks >= 4 && tier >= 2) attacker.potionEffects.add('minecraft:speed', 50, 0);
          if (rec.stacks >= 2) showProcBar(attacker, `§c[Blade Streak x${rec.stacks}] +${Math.round(bonus * 100)}% Sword Dmg`, 25);
        }
      }

      if (mCats.greatsword) {
        let r = getTagRanks(attacker, 'fw_gs_r', 18);
        let tier = getPathTier(aTags, 'fw_gs');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        let cleaveRad = tier >= 3 ? 3.4 : (tier === 2 ? 3.0 : 2.6);
        pendingCleave = { rad: cleaveRad, mult: 0.28, eff: null, effTicks: 0, effAmp: 0, tag: 'greatsword' };
        if (tier > 0) {
          let tMax = Math.max(1.0, Number(target.maxHealth) || 20.0);
          if (Number(target.health) / tMax <= 0.45) {
            bonusPct += (tier === 4 ? 0.40 : (tier === 3 ? 0.32 : (tier === 2 ? 0.24 : 0.18)));
            showProcBar(attacker, tier === 4 ? '§6[Worldbreaker Execute] +40% Dmg!' : '§e[Finishing Cleave] Execute!', 30);
          }
        }
      }

      if (mCats.axe) {
        let r = getTagRanks(attacker, 'fw_ax_r', 18);
        let tier = getPathTier(aTags, 'fw_ax');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        let allowBaseAxeSunder = (r > 0 || tier > 0 || !mCats.hammer || aTags.contains('oath_warrior') || mainHand === 'cataclysm:the_immolator');
        if (allowBaseAxeSunder && (getArmorVal(target) >= 6 || targetIsBoss)) {
          target.potionEffects.add('minecraft:weakness', 60, tier >= 3 ? 1 : 0);
          bonusPct += (tier === 4 ? 0.38 : (tier === 3 ? 0.30 : (tier === 2 ? 0.24 : (tier === 1 ? 0.18 : 0.12))));
          if (tier > 0) showProcBar(attacker, tier === 4 ? '§4[Cataclysmic Sunder] +38% vs Armor/Boss!' : '§c[Armor Sunder] Rend!', 35);
        }
      }

      if (mCats.hammer) {
        let r = getTagRanks(attacker, 'ft_hm_r', 18);
        let tier = getPathTier(aTags, 'ft_hm');
        if (r > 0 || tier > 0) {
          bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
          if (tier >= 2 && targetIsBoss) bonusPct += (tier === 4 ? 0.22 : (tier === 3 ? 0.15 : 0.10));
          grantFocusXp(attacker, 'focus_tank', 4, 95, target, origAmount);
        }
        let allowHammerSlam = (r > 0 || tier > 0 || aTags.contains('oath_tank') || mainHand === 'cataclysm:void_forge');
        if (allowHammerSlam && nextHitCount(attacker, 'hammer', 3)) {
          bonusPct += 0.18;
          target.potionEffects.add('minecraft:slowness', 50, 1);
          pendingCleave = { rad: 2.5, mult: 0.24, eff: 'minecraft:slowness', effTicks: 50, effAmp: 0, tag: 'hammer' };
          showProcBar(attacker, '§e[Concussive Slam] +18% Shockwave + Slow II!', 25);
        }
      }

      if (mCats.cleric || getTagRanks(attacker, 'ft_cl_r', 18) > 0) {
        let r = getTagRanks(attacker, 'ft_cl_r', 18);
        let tier = getPathTier(aTags, 'ft_cl');
        if ((r > 0 || tier > 0) && (mCats.cleric || mainHand.startsWith('paladins:'))) {
          bonusPct += r * 0.033 + (tier === 4 ? 0.16 : 0);
          if (tier === 4 && targetIsBoss) bonusPct += 0.30;
          grantFocusXp(attacker, 'focus_tank', 4, 95, target, origAmount);
        }
      }

      if (mCats.polearm) {
        let r = getTagRanks(attacker, 'fw_pl_r', 18);
        let tier = getPathTier(aTags, 'fw_pl');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        if (mainHand === 'celestisynth:frostbound' || tier >= 2) target.potionEffects.add('minecraft:slowness', 50, 0);
        if (mainHand === 'cataclysm:soul_render' || tier >= 3) {
          let uid = String(attacker.uuid);
          if (!_siphonCooldown[uid] || (now - _siphonCooldown[uid]) >= 16) {
            _siphonCooldown[uid] = now;
            try { attacker.heal(tier === 4 ? 2.5 : 1.8); } catch (e) {}
          }
        }
        let allowPolearmBase = (r > 0 || tier > 0 || !mCats.sword);
        if (allowPolearmBase && getDist(attacker, target) >= 2.6) {
          let reachBonus = tier === 4 ? 0.38 : (tier === 3 ? 0.30 : (tier === 2 ? 0.24 : (tier === 1 ? 0.18 : 0.12)));
          bonusPct += reachBonus;
          showProcBar(attacker, `§b[Reaper's Reach] +${Math.round(reachBonus * 100)}% Sweet-Spot!`, 30);
        }
      }

      if (hasShield) {
        let r = getTagRanks(attacker, 'ft_sh_r', 18);
        let tier = getPathTier(aTags, 'ft_sh');
        if (r > 0 || tier > 0) bonusPct += r * 0.030 + (tier === 4 ? 0.14 : 0);
        if (r > 0 || tier > 0 || aTags.contains('oath_tank')) {
          grantFocusXp(attacker, 'focus_tank', 4, 95, target, origAmount);
        }
      }

      // [v24.26] Wizard Arcane Siege & Spellblade (`fm_gt`) melee weapon scaling!
      if (aTags.contains('oath_mage') && (mCats.sword || mCats.greatsword || mCats.axe || mCats.polearm || mCats.dagger)) {
        let rSb = getTagRanks(attacker, 'fm_gt_r', 18);
        let sbTier = getPathTier(aTags, 'fm_gt');
        if (rSb > 0 || sbTier > 0) {
          let spSb = Math.max(1.0, getAttrTotal(attacker, 'irons_spellbooks:spell_power'));
          bonusPct += rSb * 0.026 + (sbTier === 4 ? 0.14 : 0) + Math.min(0.45, Math.max(0.0, (spSb - 1.0) * 0.24));
          grantFocusXp(attacker, 'focus_mage', 4, 95, target, origAmount);
        }
      }

      if (mCats.gauntlet || oCats.gauntlet) {
        let gnRanks = getTagRanks(attacker, 'ft_gn_r', 18);
        let tier = getPathTier(aTags, 'ft_gn');
        if (tier > 0) {
          let effectiveArmor = Math.min(getArmorVal(attacker), 50.0);
          let mult = tier === 4 ? 0.35 : (tier === 3 ? 0.30 : (tier === 2 ? 0.24 : 0.18));
          flatBonus += effectiveArmor * mult * (target.isPlayer() ? 0.50 : 1.0);
        }
        bonusPct += gnRanks * 0.030 + (tier === 4 ? 0.14 : 0);
        if (nextHitCount(attacker, 'gauntlet', 3)) {
          bonusPct += 0.20;
          try {
            if (typeof target.addMotion === 'function') target.addMotion(0, 0.28, 0);
            else if (typeof target.push === 'function') target.push(0, 0.28, 0);
            target.hurtMarked = true;
          } catch (e) {}
          if (tier >= 2) attacker.potionEffects.add('minecraft:resistance', 50, 0);
          if (tier === 4) pendingCleave = { rad: 3.0, mult: 0.24, eff: 'minecraft:slowness', effTicks: 40, effAmp: 0, tag: 'gauntlet' };
          showProcBar(attacker, '§5[Momentum Uppercut] +20% Launch!', 25);
        }
        grantFocusXp(attacker, 'focus_tank', 4, 95, target, origAmount);
      }

      if (mainHand.startsWith('farmersdelight:') && (mainHand.includes('knife') || mainHand.includes('skillet'))) {
        let r = getTagRanks(attacker, 'fc_bc_r', 18);
        let tier = getPathTier(aTags, 'fc_bc');
        if (r > 0 || tier > 0) bonusPct += r * 0.034 + (tier === 4 ? 0.16 : 0);
        if (tier > 0) {
          target.potionEffects.add('minecraft:weakness', 100, 1);
          bonusPct += (tier === 4 ? 0.32 : (tier === 3 ? 0.24 : (tier === 2 ? 0.18 : 0.12)));
          if (tier >= 2) {
            let uid = String(attacker.uuid);
            if (!_butcherHealCooldown[uid] || (now - _butcherHealCooldown[uid]) >= 25) {
              _butcherHealCooldown[uid] = now;
              try { attacker.heal(tier === 4 ? 3.5 : (tier === 3 ? 2.0 : 1.5)); } catch (e) {}
            }
          }
          let rad = tier >= 3 ? 3.4 : (tier === 2 ? 3.1 : 2.8);
          pendingCleave = { rad: rad, mult: tier === 4 ? 0.40 : 0.28, eff: 'minecraft:weakness', effTicks: 80, effAmp: 1, tag: tier === 4 ? 'butcher_apex' : 'butcher' };
        }
        grantFocusXp(attacker, 'focus_cook', 4, 95, target, origAmount);
      }

      amount = (amount + flatBonus) * (1.0 + bonusPct);

      if (pendingCleave != null) {
        let cleaved = splashCleave(attacker, target, pendingCleave.rad, amount * pendingCleave.mult, pendingCleave.eff, pendingCleave.effTicks, pendingCleave.effAmp);
        if (cleaved > 0) {
          if (pendingCleave.tag === 'greatsword') showProcBar(attacker, `§6[Heavy Cleave] Swept ${cleaved} nearby foe(s)!`, 30);
          else if (pendingCleave.tag === 'butcher_apex') showProcBar(attacker, `§4[Crimson Butcher] Cleaved ${cleaved} foes!`, 25);
          else if (pendingCleave.tag === 'butcher') showProcBar(attacker, `§c[Tenderize] Cleaved ${cleaved} foes!`, 25);
        }
      }
    }

    // =========================================================================
    // 8. PACK WEAPON TIER TUNING
    // =========================================================================
    // [v24.27] Zero Off-Hand Stat-Stick Exploit: offhand Celestisynth only applies for Crescentia shield-glaive, offhand Rainfall bow shots, or direct Celestisynth skill sources!
    let offCelestiValid = offHand === 'celestisynth:crescentia' ||
      (isBowHit && offHand === 'celestisynth:rainfall_serenity' && !mainHand.includes('bow') && !mainHand.includes('crossbow') && !mainHand.includes('arbalest')) ||
      (isCelestiSrc && offHand.startsWith('celestisynth:'));
    let celestiKey = CELESTI_TUNING[mainHand] ? mainHand : (offCelestiValid && CELESTI_TUNING[offHand] ? offHand : null);
    let isCelesti = celestiKey != null || mainHand.startsWith('celestisynth:') || offCelestiValid || isCelestiSrc;
    if (isCelesti) {
      let mult = celestiKey ? CELESTI_TUNING[celestiKey] : 1.18;
      let isVanillaArrow = dmgLow.includes('arrow') || immLow.includes('arrow');
      let isRainfallSkill = (mainHand === 'celestisynth:rainfall_serenity' || (offHand === 'celestisynth:rainfall_serenity' && !mainIsCelestiMelee) || dmgLow.includes('rainfall') || immLow.includes('rainfall')) && isCelestiSrc && !isVanillaArrow;
      let isMeleeCelestiSkill = isCelestiSrc && !isBowHit && !isRainfallSkill && !dmgLow.includes('player');
      if (isRainfallSkill) {
        let ranged = getAttrTotal(attacker, 'puffish_attributes:ranged_damage');
        if (ranged > 0) mult += Math.min(2.40, ranged * 0.032);
      } else if (isMeleeCelestiSkill) {
        // [v24.26] Scale ALL 7 Celestisynth melee right-click skills with maxed Attack Damage!
        let atkCel = getAttrTotal(attacker, 'minecraft:generic.attack_damage');
        if (atkCel > 8.0) mult += Math.min(2.35, (atkCel - 8.0) * 0.030);
      }
      amount *= mult;
      if (target.isPlayer()) amount = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now);
      event.setAmount(amount);
      logCombatDebug(attacker, `APEX[CELESTISYNTH] hand=${mainHand} | ${origAmount.toFixed(1)} -> ${amount.toFixed(1)} (x${(amount / origAmount).toFixed(2)})`);
      return;
    }

    // [v24.27] Zero Off-Hand Stat-Stick Exploit + Scale ALL Cataclysm Melee Right-Click Skills (Apex AND Non-Apex!)
    let offCataValid = (isBowHit && isCataclysmBowItem(offHand) && !isCataclysmBowItem(mainHand)) ||
      (isCataclysmMeleeSkill && isCataclysmMeleeItem(offHand) && !isCataclysmMeleeItem(mainHand));
    let cataKey = CATACLYSM_APEX_WEAPONS[mainHand] ? mainHand : (offCataValid && CATACLYSM_APEX_WEAPONS[offHand] ? offHand : '');
    if (cataKey) {
      let cataMult = CATACLYSM_APEX_WEAPONS[cataKey];
      if (isCataclysmMeleeSkill && !dmgLow.includes('player')) {
        let atkCat = getAttrTotal(attacker, 'minecraft:generic.attack_damage');
        if (atkCat > 8.0) cataMult += Math.min(2.00, (atkCat - 8.0) * 0.028);
      }
      amount *= cataMult;
    } else if (mainHand.startsWith('cataclysm:') || offCataValid || mainHand.startsWith('legendary_monsters:')) {
      let cataBaseMult = 1.09;
      if (isCataclysmMeleeSkill && !dmgLow.includes('player')) {
        let atkCat2 = getAttrTotal(attacker, 'minecraft:generic.attack_damage');
        if (atkCat2 > 8.0) cataBaseMult += Math.min(2.00, (atkCat2 - 8.0) * 0.028);
      }
      amount *= cataBaseMult;
    } else if (mainHand.startsWith('fabledweaponry:') || mainHand.startsWith('creatorsword:')) amount *= 1.07;
    else if (mainHand.startsWith('born_in_chaos_v1:')) amount *= 1.05;
    else if (mainHand === 'reliquary:magicbane') {
      let spAttrs = ['irons_spellbooks:spell_power', 'irons_spellbooks:fire_spell_power', 'irons_spellbooks:ice_spell_power', 'irons_spellbooks:lightning_spell_power', 'irons_spellbooks:blood_spell_power', 'irons_spellbooks:ender_spell_power', 'irons_spellbooks:eldritch_spell_power', 'irons_spellbooks:holy_spell_power', 'irons_spellbooks:nature_spell_power', 'irons_spellbooks:evocation_spell_power'];
      let sp = 1.0;
      for (let spi = 0; spi < spAttrs.length; spi++) {
        let sv = getAttrTotal(attacker, spAttrs[spi]);
        if (sv > sp) sp = sv;
      }
      amount *= (1.05 + Math.min(0.32, Math.max(0.0, (sp - 1.0) * 0.16)));
    } else if (mainHand.startsWith('mowziesmobs:') || mainHand.startsWith('too_many_bows:') ||
      mainHand.startsWith('archers:') || mainHand.startsWith('archers_expansion:') ||
      mainHand.startsWith('paladins:') || mainHand.startsWith('reliquary:')) amount *= 1.04;
    else if (mainHand.startsWith('expanded_combat:') || mainHand.startsWith('punchy:')) amount *= 1.03;

    if (target.isPlayer()) amount = applyPlayerDefensiveHooks(target, attacker, immediate, dmgLow, amount, now);
    event.setAmount(amount);
    logCombatDebug(attacker, `COMBAT[${isBowHit ? 'BOW' : (isMeleeHit ? 'MELEE' : 'OTHER')}] hand=${mainHand} | ${origAmount.toFixed(1)} -> ${amount.toFixed(1)} (x${(amount / origAmount).toFixed(2)})`);
  } catch (err) {
    if (!_combatScriptWarned) {
      _combatScriptWarned = true;
      console.error('[ModpackGenGen] Combat handler error: ' + err);
    }
  }
});

// ============================================================================
// 9. COOK CLASS — RAID FEASTS, HEARTY MEALS & ALCHEMICAL BREWMASTER
// [v17.0 ANTI-CHEESE]: Strict 120-second cooldown on ALL Culinarian consumable XP!
// ============================================================================
function tryGrantCookXp(player, uname, now, coreAmt, classAmt, focusAmt) {
  if (!uname || player.server == null) return;
  let uid = String(player.uuid);
  // [v18.2 ANTI-KITCHEN-AFK]: Cook meal XP requires real hostile PvE combat within the last 60s (1200 ticks)!
  if (!_lastPveCombatTick[uid] || (now - _lastPveCombatTick[uid]) > 1200) {
    return;
  }
  try {
    let lp = _cookLastPos[uid];
    let cx = Number(player.x) || 0, cz = Number(player.z) || 0;
    if (lp) {
      let moved = Math.sqrt((cx - lp.x) * (cx - lp.x) + (cz - lp.z) * (cz - lp.z));
      if (moved < 4.0) {
        _cookRepeatCount[uid] = (_cookRepeatCount[uid] || 0) + 1;
        if (_cookRepeatCount[uid] >= 2) return;
      } else {
        _cookRepeatCount[uid] = 0;
      }
    }
    _cookLastPos[uid] = { x: cx, z: cz };
  } catch (e) {}
  // Strict 180s cooldown (3600 ticks) & Focus XP only (Core/Class earned via real combat & bosses!)
  if (_cookXpCooldown[uid] && (now - _cookXpCooldown[uid]) < 3600) return;
  _cookXpCooldown[uid] = now;
  let finalFocus = Math.min(24, Math.max(0, Number(focusAmt) || 0));
  if (finalFocus > 0) {
    player.server.runCommandSilent(`puffish_skills experience add ${uname} rpg_pack:focus_cook ${finalFocus}`);
  }
}

function handleConsumableFinished(player, itemId, isKnownFood) {
  try {
    if (player == null || !itemId || player.level == null || player.level.clientSide) return;
    let id = String(itemId);
    let uid = String(player.uuid);
    let now = getGameTick(player.level);
    let dedupKey = uid + ':' + id;
    if (_lastConsumeDedup[dedupKey] && (now - _lastConsumeDedup[dedupKey]) <= 2) return;
    _lastConsumeDedup[dedupKey] = now;

    let tags = player.tags;
    let isCookClass = tags.contains('oath_cook');
    let classCookRanks = getTagRanks(player, 'cook_rank_', 24);
    let gbRanks = getTagRanks(player, 'fc_gb_r', 18);
    let ggRanks = getTagRanks(player, 'fc_gg_r', 18);
    let alRanks = getTagRanks(player, 'fc_al_r', 18);
    let totalCookRanks = classCookRanks + gbRanks + ggRanks + alRanks;
    let durationMult = 1.0 + (classCookRanks * 0.05) + ((gbRanks + ggRanks + alRanks) * 0.045);

    let hasKeystone = tags.contains('cook_keystone_banquet') || tags.contains('cm_cok_grand');
    let gbTier = getPathTier(tags, 'fc_gb');
    let ggTier = getPathTier(tags, 'fc_gg');
    let alTier = getPathTier(tags, 'fc_al');
    let ampBonus = (hasKeystone ? 1 : 0) + (gbTier === 4 ? 1 : 0);
    let uname = getPlayerNameSafe(player);

    let isRawMilk = id === 'minecraft:milk_bucket' || id.endsWith(':milk_bucket');
    let isDrinkOrElixir = id.includes('potion') || id.includes('cider') || id.includes('tea') ||
      id.includes('juice') || id.includes('milk') || id.includes('honey_bottle') ||
      id.includes('cocoa') || id.includes('tonic') || id.includes('elixir') || id.includes('golden_apple');
    let isRealConsumable = Boolean(isKnownFood) || isDrinkOrElixir || id.startsWith('farmersdelight:') ||
      id.includes('stew') || id.includes('soup') || id.includes('bread') || id.includes('steak') ||
      id.includes('beef') || id.includes('porkchop') || id.includes('chicken') || id.includes('mutton') ||
      id.includes('cod') || id.includes('salmon') || id.includes('apple') || id.includes('carrot') ||
      id.includes('potato') || id.includes('pie') || id.includes('cake') || id.includes('cookie') ||
      id.includes('melon') || id.includes('berry') || id.includes('berries') || id.includes('kelp') ||
      id.includes('jerky') || id.includes('chorus_fruit');

    // [v23.0] Culinarian S+ APEX Boss Relic: Sugar Rush Stride (Boots) — ANY food grants 6s Speed III/Jump II/Haste II + 3 Caramelized Cleaves!
    try {
      let srsLvl = isRealConsumable && typeof RpgBridge.getPlayerEnch === 'function' ? RpgBridge.getPlayerEnch(player, 'rpg_pack:sugar_rush_stride') : 0;
      if (srsLvl > 0 && player.level != null) {
        let srsKey = 'sugarrush:' + uid;
        if (!_xpCooldown[srsKey] || (now - _xpCooldown[srsKey]) >= 200) {
          _xpCooldown[srsKey] = now;
          player.potionEffects.add('minecraft:speed', 120, 2);
          player.potionEffects.add('minecraft:jump_boost', 120, 1);
          player.potionEffects.add('minecraft:haste', 120, 1);
          try {
            player.persistentData.putInt('rpg_sugar_cleave_charges', 3);
            player.persistentData.putInt('rpg_sugar_cleave_lvl', srsLvl);
            player.persistentData.putLong('rpg_sugar_cleave_until', now + 160);
          } catch (ep) {}
          if (typeof RpgBridge.spawnExpandingShockwaveFx === 'function') RpgBridge.spawnExpandingShockwaveFx(player.level, 'FIREWORK', 'END_ROD', player.x, Number(player.y) + 0.4, player.z, 3.6, false);
          else if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'FIREWORK', player.x, Number(player.y) + 0.5, player.z, 1.8, 18, 0.08);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.player.levelup', 0.65, 1.55);
          showProcBar(player, `§e[SUGAR RUSH STRIDE ${srsLvl}] Speed III + Next 3 Melee Hits Caramelized Cleave!`, 25);
        }
      }
    } catch (e) {}

    // [v20.6] Culinarian Boss Relic: Iron Stomach (Boots) — ONLY real food/drink triggers 16m Squad Comfort Shield!
    try {
      let isLvl = isRealConsumable && typeof RpgBridge.getPlayerEnch === 'function' ? RpgBridge.getPlayerEnch(player, 'rpg_pack:iron_stomach') : 0;
      if (isLvl > 0 && player.level != null) {
        let isKey = 'ironstomach:' + uid;
        if (!_xpCooldown[isKey] || (now - _xpCooldown[isKey]) >= 200) {
          _xpCooldown[isKey] = now;
          let pls = player.level.players;
          let shielded = 0;
          for (let i = 0; i < pls.size(); i++) {
            let ally = pls.get(i);
            if (ally != null && ally.isAlive() && areTeammates(player, ally) && getDist(player, ally) <= 16.0) {
              removeEffectSafe(ally, 'minecraft:poison');
              removeEffectSafe(ally, 'minecraft:hunger');
              removeEffectSafe(ally, 'minecraft:nausea');
              ally.potionEffects.add('minecraft:absorption', isLvl >= 2 ? 240 : 160, isLvl >= 2 ? 2 : 1);
              ally.potionEffects.add('minecraft:resistance', 60, 0);
              if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'HEART', ally.x, Number(ally.y) + 1.1, ally.z, 1.5, 14, 0.04);
              if (typeof RpgBridge.spawnFx === 'function') RpgBridge.spawnFx(player.level, 'WAX_ON', ally.x, Number(ally.y) + 1.0, ally.z, 10, 0.4, 0.5, 0.4, 0.04);
              shielded++;
            }
          }
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.player.burp', 0.55, 1.2);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:block.amethyst_block.chime', 0.65, 1.4);
          showProcBar(player, `§e[Iron Stomach ${isLvl}] Comfort Shielded ${shielded} Ally(s)!`, 25);
        }
      }
    } catch (e) {}

    if (isDrinkOrElixir && (alRanks > 0 || alTier > 0)) {
      let ticks = Math.floor(20 * 140 * durationMult);
      if (alTier > 0) {
        let onBrewCd = _brewCooldown[uid] && (now - _brewCooldown[uid]) < 400;
        if (!onBrewCd) {
          _brewCooldown[uid] = now;
          removeEffectSafe(player, 'minecraft:poison');
          removeEffectSafe(player, 'minecraft:weakness');
          player.potionEffects.add('minecraft:haste', ticks, 1);
          if (!isRawMilk) {
            player.potionEffects.add('minecraft:absorption', ticks, alTier === 4 ? 2 : 1);
            if (alTier === 4) {
              player.potionEffects.add('minecraft:resistance', ticks, 0);
              player.potionEffects.add('minecraft:strength', ticks, 1);
            }
            if (alTier >= 2 && player.level != null) {
              let shared = 0;
              let players = player.level.players;
              for (let i = 0; i < players.size(); i++) {
                let ally = players.get(i);
                if (ally != null && ally.isAlive() && String(ally.uuid) !== String(player.uuid) &&
                  areTeammates(player, ally) && getDist(player, ally) <= 20.0) {
                  ally.potionEffects.add('minecraft:speed', ticks, alTier >= 3 ? 1 : 0);
                  if (alTier >= 3) ally.potionEffects.add('minecraft:resistance', ticks, 0);
                  if (alTier === 4) healAllyWithCredit(player, ally, 6.0, now);
                  shared++;
                }
              }
              if (shared > 0) showProcBar(player, `§d[Alchemical Splash] Tonic shared with ${shared} ally(s)!`, 20);
            }
          } else {
            showProcBar(player, '§d[Alchemical Cleanse] Debuffs purged!', 20);
          }
        } else {
          let rem = Math.ceil((400 - (now - _brewCooldown[uid])) / 20);
          showProcBar(player, `§7[Alchemical Brew] Aura on cooldown (${rem}s)`, 20);
        }
      }
      if (isCookClass) tryGrantCookXp(player, uname, now, 0, 0, Math.floor(10 * (1 + alRanks * 0.04)));
      if (!id.startsWith('farmersdelight:')) return;

    }

    if (!id.startsWith('farmersdelight:')) return;

    // [v22.0] Culinarian S+ APEX Boss Relic: Divine Feast (Chestplate) — 30m Raid Banquet!
    try {
      let dfLvl = typeof RpgBridge.getPlayerEnch === 'function' ? RpgBridge.getPlayerEnch(player, 'rpg_pack:divine_feast') : 0;
      if (dfLvl > 0 && player.level != null) {
        let dfKey = 'divinefeast:' + uid;
        if (!_xpCooldown[dfKey] || (now - _xpCooldown[dfKey]) >= 400) {
          _xpCooldown[dfKey] = now;
          let plsDf = player.level.players;
          let blessed = 0;
          let healAmt = dfLvl >= 2 ? 14.0 : 8.0;
          for (let i = 0; i < plsDf.size(); i++) {
            let ally = plsDf.get(i);
            if (ally != null && ally.isAlive() && areTeammates(player, ally) && getDist(player, ally) <= 30.0) {
              removeEffectSafe(ally, 'minecraft:poison');
              removeEffectSafe(ally, 'minecraft:wither');
              removeEffectSafe(ally, 'minecraft:weakness');
              removeEffectSafe(ally, 'minecraft:slowness');
              removeEffectSafe(ally, 'minecraft:darkness');
              removeEffectSafe(ally, 'minecraft:nausea');
              removeEffectSafe(ally, 'minecraft:mining_fatigue');
              removeEffectSafe(ally, 'minecraft:hunger');
              healAllyWithCredit(player, ally, healAmt, now);
              ally.potionEffects.add('minecraft:absorption', 160, 3);
              ally.potionEffects.add('minecraft:strength', 160, dfLvl >= 2 ? 1 : 0);
              ally.potionEffects.add('minecraft:resistance', 160, 1);
              ally.potionEffects.add('minecraft:haste', 160, 1);
              if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'TOTEM_OF_UNDYING', ally.x, Number(ally.y) + 1.0, ally.z, 2.4, 24, 0.10);
              if (typeof RpgBridge.spawnFx === 'function') RpgBridge.spawnFx(player.level, 'END_ROD', ally.x, Number(ally.y) + 1.4, ally.z, 14, 0.5, 0.8, 0.5, 0.08);
              blessed++;
            }
          }
          if (typeof RpgBridge.spawnExpandingShockwaveFx === 'function') RpgBridge.spawnExpandingShockwaveFx(player.level, 'TOTEM_OF_UNDYING', 'END_ROD', player.x, Number(player.y) + 0.4, player.z, 6.0, false);
          if (typeof RpgBridge.spawnBeaconFx === 'function') RpgBridge.spawnBeaconFx(player.level, 'TOTEM_OF_UNDYING', 'END_ROD', player.x, Number(player.y) + 0.2, player.z, 3.5, 10.0);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:item.totem.use', 0.75, 1.15);
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:block.beacon.activate', 0.85, 1.25);
          showProcBar(player, `§6[DIVINE FEAST ${dfLvl}] Blessed ${blessed} Ally(s) (+${Math.round(healAmt)} HP + Abs IV + Res II)!`, 25);
        }
      }
    } catch (e) {}

    // [v18.2] Ambrosia Aura Boss Relic (Helmet): Cleanse Poison/Wither/Weakness + Absorption II for squad!
    try {
      let ambLvl = typeof RpgBridge.getPlayerEnch === 'function' ? RpgBridge.getPlayerEnch(player, 'rpg_pack:ambrosia_aura') : 0;
      if (ambLvl > 0 && player.level != null) {
        let ambCdKey = 'ambrosia:' + uid;
        if (!_xpCooldown[ambCdKey] || (now - _xpCooldown[ambCdKey]) >= 240) {
          _xpCooldown[ambCdKey] = now;
          let absTicks = ambLvl >= 2 ? 280 : 200;
          let pls = player.level.players;
          let cleansedCount = 0;
          for (let i = 0; i < pls.size(); i++) {
            let ally = pls.get(i);
            if (ally != null && ally.isAlive() && areTeammates(player, ally) && getDist(player, ally) <= 28.0) {
              removeEffectSafe(ally, 'minecraft:poison');
              removeEffectSafe(ally, 'minecraft:wither');
              removeEffectSafe(ally, 'minecraft:weakness');
              removeEffectSafe(ally, 'minecraft:slowness');
              removeEffectSafe(ally, 'minecraft:darkness');
              ally.potionEffects.add('minecraft:absorption', absTicks, ambLvl >= 2 ? 3 : 2);
              ally.potionEffects.add('minecraft:regeneration', 140, 1);
              ally.potionEffects.add('minecraft:resistance', 80, 1);
              if (ambLvl >= 2) ally.potionEffects.add('minecraft:strength', 160, 0);
              if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'TOTEM_OF_UNDYING', ally.x, Number(ally.y) + 1.0, ally.z, 1.8, 18, 0.08);
              if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'HAPPY_VILLAGER', ally.x, Number(ally.y) + 1.3, ally.z, 1.3, 12, 0.04);
              cleansedCount++;
            }
          }
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:item.totem.use', 0.55, 1.35);
          showProcBar(player, `§6[Golden Sanctuary ${ambLvl}] Cleansed & Empowered ${cleansedCount} Ally(s)!`, 25);
        }
      }
    } catch (e) {}

    let xpMult = (1.0 + ggRanks * 0.04) * (ggTier === 4 ? 1.85 : (ggTier === 3 ? 1.65 : (ggTier === 2 ? 1.50 : (ggTier === 1 ? 1.35 : 1.0))));

    let royalBanqLvl = 0;
    let feastBlessLvl = 0;
    try {
      if (typeof RpgBridge.getPlayerEnch === 'function') {
        royalBanqLvl = RpgBridge.getPlayerEnch(player, 'rpg_pack:royal_banquet');
        feastBlessLvl = RpgBridge.getPlayerEnch(player, 'rpg_pack:feast_blessing');
      }
    } catch (e) {}
    if (royalBanqLvl > 0) durationMult *= (royalBanqLvl >= 2 ? 1.45 : 1.25);
    if (feastBlessLvl > 0) {
      let fbKey = 'feastbless:' + uid;
      if (!_xpCooldown[fbKey] || (now - _xpCooldown[fbKey]) >= 240) {
        _xpCooldown[fbKey] = now;
        player.potionEffects.add('minecraft:regeneration', feastBlessLvl >= 2 ? 180 : 120, feastBlessLvl >= 2 ? 1 : 0);
        player.potionEffects.add('minecraft:absorption', 220, feastBlessLvl >= 2 ? 1 : 0);
        player.potionEffects.add('minecraft:speed', 140, 0);
        if (typeof RpgBridge.spawnFx === 'function') RpgBridge.spawnFx(player.level, 'HEART', player.x, Number(player.y) + 1.2, player.z, 8, 0.4, 0.35, 0.4, 0.04);
        if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.player.levelup', 0.45, 1.5);
        showProcBar(player, `§6[Feast's Blessing ${feastBlessLvl}] Vitality & Regen Boosted!`, 25);
      }
    }

    const applyFeastTo = (healer, p, ticks, regenTicks, amp, allowInstantHeal) => {
      p.potionEffects.add('minecraft:absorption', ticks, Math.min(2, 1 + amp));
      p.potionEffects.add('minecraft:strength', ticks, Math.min(1, 0 + amp));
      p.potionEffects.add('minecraft:resistance', ticks, 0);
      p.potionEffects.add('minecraft:regeneration', regenTicks, Math.min(1, 0 + amp));
      if (allowInstantHeal) {
        let baseHeal = gbTier === 4 ? 8.0 : (gbTier === 3 ? 5.0 : (gbTier === 2 ? 3.0 : 0.0));
        let relicHeal = royalBanqLvl >= 2 ? 10.0 : (royalBanqLvl === 1 ? 6.0 : 0.0);
        if (baseHeal + relicHeal > 0) healAllyWithCredit(healer, p, baseHeal + relicHeal, now);
      }
    };

    const isFeastFood = id.includes('feast') || id.includes('roast') ||
      id.includes('shepherds_pie') || id.includes('honey_glazed_ham') ||
      id.includes('stuffed_pumpkin') || id.includes('rice_roll_medley');

    const isHeartyMeal = id.includes('stew') || id.includes('soup') || id.includes('pasta') ||
      id.includes('noodle') || id.includes('steak') || id.includes('burger') ||
      id.includes('curry') || id.includes('rice') || id.includes('ratatouille') ||
      id.includes('salmon') || id.includes('bacon') || id.includes('chop') ||
      id.includes('dumpling') || id.includes('sandwich') || id.includes('wrap') ||
      id.includes('roll') || id.includes('salad') || id.includes('pie') ||
      id.includes('stuffed_potato') || id.includes('barbecue') || id.includes('custard') ||
      id.includes('cider');

    if (isFeastFood) {
      if (isCookClass) {
        let ticks = Math.floor(20 * 220 * durationMult);
        let regenTicks = Math.floor(20 * 70 * durationMult);
        let allowFeastHeal = !_feastHealCooldown[uid] || (now - _feastHealCooldown[uid]) >= 280;
        if (allowFeastHeal) _feastHealCooldown[uid] = now;
        applyFeastTo(player, player, ticks, regenTicks, ampBonus, allowFeastHeal);

        if (gbTier > 0 && player.level != null) {
          let shared = 0;
          let players = player.level.players;
          for (let i = 0; i < players.size(); i++) {
            let ally = players.get(i);
            if (ally != null && ally.isAlive() && String(ally.uuid) !== String(player.uuid) &&
              areTeammates(player, ally) && getDist(player, ally) <= 28.0) {
              applyFeastTo(player, ally, ticks, regenTicks, ampBonus, allowFeastHeal);
              ally.tell(Text.gold('[Banquet Shared] ').append(Text.white(uname + ' shared a Raid Feast with you!')));
              shared++;
            }
          }
          if (shared > 0) showProcBar(player, `§6[Party Banquet] Shared feast with ${shared} teammate(s)!`, 20);
        }
        tryGrantCookXp(player, uname, now, Math.floor(16 * xpMult), Math.floor(12 * xpMult), Math.floor(20 * xpMult));
      } else {
        let fDur = Math.floor(20 * 60 * durationMult);
        player.potionEffects.add('minecraft:absorption', fDur, 0);
        player.potionEffects.add('minecraft:regeneration', Math.floor(20 * 20 * durationMult), 0);
        if (royalBanqLvl > 0 && player.level != null && (!_feastHealCooldown[uid] || (now - _feastHealCooldown[uid]) >= 280)) {
          _feastHealCooldown[uid] = now;
          let rHeal = royalBanqLvl >= 2 ? 10.0 : 6.0;
          let pls = player.level.players;
          for (let i = 0; i < pls.size(); i++) {
            let ally = pls.get(i);
            if (ally != null && ally.isAlive() && areTeammates(player, ally) && getDist(player, ally) <= 26.0) {
              healAllyWithCredit(player, ally, rHeal, now);
              if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'HEART', ally.x, Number(ally.y) + 1.1, ally.z, 1.3, 12, 0.04);
            }
          }
          if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.player.levelup', 0.55, 1.3);
          showProcBar(player, `§6[Royal Banquet ${royalBanqLvl}] +${rHeal} HP Party Pulse!`, 25);
        }
      }
    } else if (isHeartyMeal) {
      if (isCookClass) {
        let ticks = Math.floor(20 * 140 * durationMult);
        player.potionEffects.add('minecraft:absorption', ticks, (ggTier === 4 ? 2 : 0) + (hasKeystone ? 1 : 0));
        player.potionEffects.add('minecraft:speed', ticks, ggTier > 0 ? 1 : 0);
        if (totalCookRanks >= 4 || ggTier >= 2) player.potionEffects.add('minecraft:haste', ticks, ggTier >= 3 ? 1 : 0);
        if (ggTier > 0) player.potionEffects.add('minecraft:saturation', 40, 0);
        if (ggTier >= 3) player.potionEffects.add('minecraft:strength', ticks, ggTier === 4 ? 1 : 0);
        tryGrantCookXp(player, uname, now, Math.floor(8 * xpMult), Math.floor(6 * xpMult), Math.floor(12 * xpMult));
      } else {
        player.potionEffects.add('minecraft:absorption', Math.floor(20 * 45 * durationMult), 0);
      }
      if (royalBanqLvl > 0 && player.level != null && (!_feastHealCooldown[uid] || (now - _feastHealCooldown[uid]) >= 280)) {
        _feastHealCooldown[uid] = now;
        let rHeal = royalBanqLvl >= 2 ? 10.0 : 6.0;
        let pls = player.level.players;
        for (let i = 0; i < pls.size(); i++) {
          let ally = pls.get(i);
          if (ally != null && ally.isAlive() && areTeammates(player, ally) && getDist(player, ally) <= 26.0) {
            healAllyWithCredit(player, ally, rHeal, now);
            if (typeof RpgBridge.spawnRingFx === 'function') RpgBridge.spawnRingFx(player.level, 'HEART', ally.x, Number(ally.y) + 1.1, ally.z, 1.3, 12, 0.04);
          }
        }
        if (typeof RpgBridge.playFxSound === 'function') RpgBridge.playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.player.levelup', 0.55, 1.3);
        showProcBar(player, `§6[Royal Banquet ${royalBanqLvl}] +${rHeal} HP Party Pulse!`, 25);
      }
    }
  } catch (err) {
    console.error('[ModpackGenGen] Food/Drink handler error: ' + err);
  }
}

ItemEvents.foodEaten(event => {
  try {
    if (event.player != null && event.item != null) handleConsumableFinished(event.player, String(event.item.id), true);
  } catch (e) {}
});

if (CombatUseItemFinishEvent != null) {
  NativeEvents.onEvent(CombatUseItemFinishEvent, event => {
    try {
      let ent = event.getEntity();
      if (ent == null || !ent.isPlayer() || ent.level == null || ent.level.clientSide) return;
      let st = event.getItem();
      if (st == null || st.isEmpty()) return;
      let id = '';
      try { if (st.id != null) id = String(st.id); } catch (e) {}
      if (!id) {
        try {
          let key = CombatBuiltInRegistries.ITEM.getKey(st.getItem());
          if (key != null) id = String(key);
        } catch (e) {}
      }
      let hasFoodComp = false;
      try {
        if (CombatDataComponents != null && typeof st.has === 'function' && st.has(CombatDataComponents.FOOD)) hasFoodComp = true;
      } catch (ef) {}
      if (!hasFoodComp) {
        try { if (typeof st.getFoodProperties === 'function' && st.getFoodProperties(ent) != null) hasFoodComp = true; } catch (ef2) {}
      }
      if (id) handleConsumableFinished(ent, id, hasFoodComp);
    } catch (e) {}
  });
}

// Periodic 60s cleanup to prevent unbounded map growth on long-running servers
ServerEvents.tick(event => {
  try {
    _combatPruneCounter++;
    if (_combatPruneCounter < 1200) return;
    _combatPruneCounter = 0;
    _recentCannonBlasts = [];
    if (Object.keys(_lastConsumeDedup).length > 200) _lastConsumeDedup = {};
    if (Object.keys(_xpCooldown).length > 200) _xpCooldown = {};
    if (Object.keys(_mobXpGrants).length > 500) _mobXpGrants = {};
    if (Object.keys(_hudCooldown).length > 200) _hudCooldown = {};
    if (Object.keys(_huntersMark).length > 100) _huntersMark = {};
    if (Object.keys(_swordStreak).length > 100) _swordStreak = {};
    if (Object.keys(_pvpMultiSpellWindow).length > 100) _pvpMultiSpellWindow = {};
    if (Object.keys(_lastPveCombatTick).length > 100) _lastPveCombatTick = {};
    if (Object.keys(_brewCooldown).length > 100) _brewCooldown = {};
    if (Object.keys(_feastHealCooldown).length > 100) _feastHealCooldown = {};
  } catch (e) {}
});

// ============================================================================
// 10. LIVE DIAGNOSTIC COMMANDS: `/pathcheck` & `/combatdebug` (ALL 36 PATHS!)
// ============================================================================
const PATH_DIAG = [
  ['fm_lt', 'Lightning & Wind Mage (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_fr', 'Fire Mage (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_ic', 'Ice Mage (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_bv', 'Blood & Void Mage (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_hl', 'Holy & Radiance (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_nt', 'Nature & Venom (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_ev', 'Evocation & Summoner (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_sp', 'Spirit & Symmetry (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_ab', 'Abyssal & Aqua (Wizard)', 2.6, 12, 'Dmg'],
  ['fm_gt', 'Arcane Siege & Spellblade (Wizard)', 2.6, 12, 'Dmg'],
  ['fw_sw', 'Swords & Katanas (Warrior)', 3.0, 14, 'Dmg'],
  ['fw_gs', 'Greatswords & Claymores (Warrior)', 3.0, 14, 'Dmg'],
  ['fw_ax', 'Axes & Hammers (Warrior)', 3.0, 14, 'Dmg'],
  ['fw_pl', 'Polearms & Scythes (Warrior)', 3.0, 14, 'Dmg'],
  ['fw_dg', 'Daggers & Twinblades (Warrior)', 3.0, 14, 'Dmg'],
  ['fg_pi', 'Pistols & Revolvers (Gunslinger)', 2.6, 12, 'Dmg'],
  ['fg_sg', 'Shotguns (Gunslinger)', 1.8, 8, 'Dmg'],
  ['fg_rf', 'Rifles & Snipers (Gunslinger)', 2.6, 12, 'Dmg'],
  ['fg_hv', 'SMGs, Heavy & Energy (Gunslinger)', 2.6, 12, 'Dmg'],
  ['fg_ex', 'Ordnance & Demolitions (Gunslinger)', 2.6, 12, 'Dmg'],
  ['ft_sh', 'Shield & Bulwark (Vanguard)', 3.0, 14, 'Dmg'],
  ['ft_hm', 'Paladin Hammers & Maces (Vanguard)', 3.0, 14, 'Dmg'],
  ['ft_gn', 'Gauntlets & Brawlers (Vanguard)', 3.0, 14, 'Dmg'],
  ['ft_cl', 'Sacred Cleric (Vanguard)', 3.3, 16, 'Holy Dmg'],
  ['fa_lb', 'Longbows & Mythic Bows (Ranger)', 3.0, 14, 'Dmg'],
  ['fa_cb', 'Crossbows (Ranger)', 3.0, 14, 'Dmg'],
  ['fa_eb', 'Elemental Bows (Ranger)', 3.0, 14, 'Dmg'],
  ['fa_sk', 'Skirmisher & Shortbows (Ranger)', 3.0, 14, 'Dmg'],
  ['fe_tp', 'Mech Saws & Drills (Artificer)', 2.8, 12, 'Mech Dmg'],
  ['fe_am', 'Big Cannons (Artificer)', 2.8, 12, 'Cannon Dmg'],
  ['fe_bo', 'Overclocked Gadgets (Artificer)', 1.6, 8, 'On-Foot Wpn (Full on Potato Cannon)'],
  ['fe_nv', 'Aero & Naval Commander (Artificer)', 2.8, 12, 'Aero/Naval Dmg'],
  ['fc_gb', 'Plated Feasts (Culinarian)', 4.5, 0, 'Feast Dur'],
  ['fc_bc', 'Knives & Skillets (Culinarian)', 3.4, 16, 'Dmg'],
  ['fc_gg', 'Hearty Meals (Culinarian)', 4.5, 0, 'Meal Dur'],
  ['fc_al', 'Alchemical Brewmaster (Culinarian)', 4.5, 0, 'Elixir Dur']
];

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event;
  event.register(
    Commands.literal('pathcheck').executes(ctx => {
      let p = ctx.source.player;
      if (p == null) return 0;
      let tags = p.tags;
      p.tell(Text.darkRed('============= Active Weapon & School Paths [v24.28 — 126 Enchants / 85 Relics] ============='));
      let found = 0;
      for (let i = 0; i < PATH_DIAG.length; i++) {
        let [pref, label, unit, apexPct, suffix] = PATH_DIAG[i];
        let effR = getTagRanks(p, pref + '_r', 18);
        let rawR = getRawTagRanks(p, pref + '_r', 24);
        let tier = getPathTier(tags, pref);
        let hasTrans = tags.contains(pref + '_trans');
        if (rawR > 0 || tier > 0 || hasTrans) {
          found++;
          let pct = Math.round(effR * unit + (tier === 4 ? apexPct : 0));
          let st = hasTrans ? '§5[TRANSCENDENT]' : (tier === 4 ? '§6[APEX CROWN]' : (tier === 3 ? '§d[ASCENDANT]' : (tier === 2 ? '§b[VETERAN]' : (tier === 1 ? '§a[Mid Proc]' : '§7[Scaling]'))));
          p.tell(Text.white(`• ${label}: `).append(Text.yellow(`Rank ${rawR}/24 (+${pct}% ${suffix}) `)).append(Text.of(st)));
        }
      }
      if (found === 0) p.tell(Text.gray('No Focus Path unlocked yet. Pick a Class Oath in [K] to unlock your Focus Tree!'));
      let mh = p.mainHandItem != null ? String(p.mainHandItem.id) : 'empty';
      let rngVal = getAttrTotal(p, 'puffish_attributes:ranged_damage');
      p.tell(Text.gray(`Held: ${mh} | Gun class: ${classifyGun(mh)} | Ranged Dmg Bonus: +${rngVal.toFixed(1)}`));
      p.tell(Text.darkRed('================================================================'));
      return 1;
    })
  );

  event.register(
    Commands.literal('combatdebug').executes(ctx => {
      let p = ctx.source.player;
      if (p == null) return 0;
      let uid = String(p.uuid);
      _combatDebugPlayers[uid] = !_combatDebugPlayers[uid];
      let st = _combatDebugPlayers[uid] ? '§aENABLED' : '§cDISABLED';
      p.tell(Text.darkAqua('[CombatDebug] ').append(Text.of(`Live per-hit damage & Artificer/Path logging ${st}`)));
      return 1;
    })
  );
});
