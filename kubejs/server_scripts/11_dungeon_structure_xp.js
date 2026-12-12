// ============================================================================
// 11_dungeon_structure_xp.js — Anti-Abuse Dungeon Structure Skill XP [v24.31.2]
// NeoForge 1.21.1 / KubeJS 2101.7.2 (Rhino-Safe & Full-Audit Verified)
//
// WHAT THIS DOES:
// - Dynamically checks Minecraft 1.21.1's ServerLevel.structureManager() to
//   detect ANY vanilla or modded Dungeon-type structure (Dungeon Crawl, YUNG's
//   Better Dungeons, When Dungeons Arise, Cataclysm, Iron's Spellbooks, Mowzie's,
//   BOMD, Legendary Monsters, Scorched Guns labs, Trial Chambers, Fortresses,
//   Bastions, Strongholds, Ancient Cities, Mansions, Monuments, End Cities, etc.)
//   while EXCLUDING peaceful structures (villages, shipwrecks, ruined portals).
// - Natural / Pre-Placed Dungeon Mobs & Elites earn 1.65x (Classic) or 1.75x
//   (High-Danger) RPG Skill Tree XP compared to outside!
// - Dungeon Spawner / Trial Spawner Mobs INSIDE genuine dungeon structures earn
//   1.35x Skill XP under 6 strict anti-abuse locks (6 kills per 16x12x16 room
//   per 60m, 24 kills global per 15m, persistent zero-XP lock for player-placed
//   spawner rooms across restarts, zero XP outside dungeons, plus 08's 60% dmg,
//   cram & kill-box locks!).
// - Destroying a genuine dungeon spawner (Survival, NO Silk Touch on main hand,
//   not player-placed) awards a one-time Room-Clear Skill XP burst!
// - Includes `/dungeoncheck` & `/dungeonrates`.
// ============================================================================

const DngBridge = (function() {
  try { if (typeof global !== 'undefined' && global.rpgBridge) return global.rpgBridge; } catch (e) {}
  try { if (typeof RpgBridge !== 'undefined' && RpgBridge != null) return RpgBridge; } catch (e) {}
  return {};
})();

DngBridge.dungeonXpV29 = true;

// --- Safe NeoForge 1.21.1 Java Class Loads ---
let DngBlockPos = null;
let DngRegistries = null;
let DngDataComponents = null;
let DngCompoundTag = null;
try { DngBlockPos = Java.loadClass('net.minecraft.core.BlockPos'); } catch (e) {}
try { DngCompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag'); } catch (e) {}
try { DngRegistries = Java.loadClass('net.minecraft.core.registries.Registries'); } catch (e) {}
try { DngDataComponents = Java.loadClass('net.minecraft.core.component.DataComponents'); } catch (e) {}

// ============================================================================
// CONFIG — Tune Dungeon XP multipliers & Anti-Abuse caps in one place
// ============================================================================
const DNG_CFG = {
  CLASSIC_NATURAL_MULT: 1.65,   // +65% Skill XP inside Dungeon Crawl / Better Dungeons / Dungeons Arise / etc.
  HIGHDANGER_NATURAL_MULT: 1.75,// +75% Skill XP inside Cataclysm / Trial Chambers / Bastion / Fortress / BOMD / etc.
  SPAWNER_DUNGEON_MULT: 1.35,   // +35% Skill XP for genuine dungeon spawner mobs (still > outside!)

  // Strict Anti-Abuse Spawner Caps (INSIDE genuine Dungeon Structures ONLY; outside = 0 XP!)
  ROOM_CELL_XZ: 16.0,           // 16x12x16 room cell granularity
  ROOM_CELL_Y: 12.0,
  ROOM_SPAWNER_CAP: 6,          // Max 6 rewarded spawner kills per player per room per 60 minutes
  ROOM_SPAWNER_WINDOW: 72000,   // 60 minutes (72,000 ticks)
  GLOBAL_SPAWNER_CAP: 24,       // Max 24 rewarded dungeon spawner kills per player per 15 minutes
  GLOBAL_SPAWNER_WINDOW: 18000, // 15 minutes (18,000 ticks)

  // One-Time Spawner-Clear Bonus (destroying genuine dungeon spawners without Silk Touch)
  SPAWNER_CLEAR_CORE_XP: 30,
  SPAWNER_CLEAR_CLASS_XP: 25,
  SPAWNER_CLEAR_FOCUS_XP: 28,
  SPAWNER_CLEAR_15M_CAP: 12     // Max 12 spawner-clear bonuses per player per 15 minutes
};

const DNG_HIGHDANGER_NS = [
  'cataclysm:',
  'bosses_of_mass_destruction:',
  'legendary_monsters:',
  'celestisynth:'
];

const DNG_CLASSIC_NS = [
  'dungeoncrawl:',
  'betterdungeons:',
  'dungeons_arise:',
  'irons_spellbooks:',
  'mowziesmobs:',
  'born_in_chaos_v1:',
  'scguns:'
];

const DNG_VANILLA_TIER = {
  'minecraft:trial_chambers': 2,
  'minecraft:bastion_remnant': 2,
  'minecraft:fortress': 2,
  'minecraft:ancient_city': 2,
  'minecraft:monument': 2,
  'minecraft:mansion': 2,
  'minecraft:end_city': 2,
  'minecraft:stronghold': 1,
  'minecraft:pillager_outpost': 1,
  'minecraft:mineshaft': 1,
  'minecraft:mineshaft_mesa': 1,
  'minecraft:desert_pyramid': 1,
  'minecraft:jungle_pyramid': 1,
  'minecraft:swamp_hut': 1
};

const DNG_EXCLUDED_KEYWORDS = [
  'village', 'igloo', 'buried_treasure', 'shipwreck', 'ruined_portal',
  'nether_fossil', 'trail_ruins', 'ocean_ruin', 'campsite', 'tavern',
  'inn', 'house', 'farm', 'merchant', 'trader', 'windmill', 'cottage'
];

const DNG_GENERIC_KEYWORDS = [
  'dungeon', 'catacomb', 'crypt', 'tomb', 'fortress', 'bastion', 'citadel',
  'castle', 'tower', 'labyrinth', 'maze', 'temple', 'pyramid', 'stronghold',
  'arena', 'sanctum', 'vault', 'chamber', 'keep', 'monastery', 'foundry',
  'prison', 'lair', 'outpost', 'bunker', 'lab', 'necropolis', 'palace',
  'abbey', 'coliseum', 'mineshaft', 'shrine', 'spire', 'factory', 'ruin'
];

// Runtime rolling window maps + persistent anti-abuse fallback
let _roomSpawnerKills = {};     // playerUid:dim:cx:cy:cz -> { count, startTick }
let _globalSpawnerKills = {};   // playerUid -> { count, startTick }
let _spawnerClearCap = {};      // playerUid -> { count, startTick }
let _brokenSpawnerCoords = {};  // dim:x:y:z -> true
let _placedRamFallback = {};    // dim:x:y:z -> true
let _contamRamFallback = {};    // dim:cx:cy:cz -> true
let _dngHudCd = {};             // playerUid:key -> lastTick
let _dngPruneTick = 0;

let _dngStats = {
  natDungeonKills: 0,
  spawnerDungeonKills: 0,
  spawnerRoomBlocked: 0,
  spawnerGlobalBlocked: 0,
  spawnerContamBlocked: 0,
  spawnerOutsideBlocked: 0,
  spawnersCleared: 0,
  placedBlocked: 0,
  outsideKills: 0
};

// ============================================================================
// UTILITY & PERSISTENT ANTI-ABUSE HELPERS (Survives restarts & /reload!)
// ============================================================================
function dngGameTick(level) {
  try { if (level != null && typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { if (level != null) return Number(level.time) || 0; } catch (e) {}
  return 0;
}

function dngHudMsg(player, key, text, minGap) {
  try {
    if (player == null || player.level == null) return;
    let uid = String(player.uuid);
    let now = dngGameTick(player.level);
    let k = uid + ':' + key;
    if (_dngHudCd[k] && (now - _dngHudCd[k]) < (minGap || 80)) return;
    _dngHudCd[k] = now;
    if (typeof player.displayClientMessage === 'function') player.displayClientMessage(Text.of(text), true);
  } catch (e) {}
}

// Safe BlockPos XYZ extractor (handles BOTH Java BlockPos.getX() and KubeJS block.x!)
function dngPosXYZ(block) {
  if (block == null) return { x: 0, y: 0, z: 0 };
  try {
    let pos = block.pos;
    if (pos != null) {
      let x = typeof pos.getX === 'function' ? Number(pos.getX()) : Number(pos.x);
      let y = typeof pos.getY === 'function' ? Number(pos.getY()) : Number(pos.y);
      let z = typeof pos.getZ === 'function' ? Number(pos.getZ()) : Number(pos.z);
      if (!isNaN(x) && !isNaN(y) && !isNaN(z)) return { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) };
    }
  } catch (e) {}
  return {
    x: Math.floor(Number(block.x) || 0),
    y: Math.floor(Number(block.y) || 0),
    z: Math.floor(Number(block.z) || 0)
  };
}

function dngRoomKey(level, x, y, z) {
  let dim = level != null ? String(level.dimension) : 'overworld';
  let cx = Math.floor(Number(x) / DNG_CFG.ROOM_CELL_XZ);
  let cy = Math.floor(Number(y) / DNG_CFG.ROOM_CELL_Y);
  let cz = Math.floor(Number(z) / DNG_CFG.ROOM_CELL_XZ);
  return dim + ':' + cx + ':' + cy + ':' + cz;
}

function dngCoordKey(level, x, y, z) {
  let dim = level != null ? String(level.dimension) : 'overworld';
  return dim + ':' + Math.floor(x) + ':' + Math.floor(y) + ':' + Math.floor(z);
}

function dngIsCanceled(event) {
  try { return typeof event.isCanceled === 'function' && Boolean(event.isCanceled()); } catch (e) { return false; }
}

function getDngPersistMap(server, tagName) {
  if (server == null) return null;
  try {
    let sp = server.persistentData;
    if (sp != null) {
      if (!sp.contains(tagName)) {
        if (DngCompoundTag != null) sp.put(tagName, new DngCompoundTag());
        else sp.put(tagName, {});
      }
      return sp.getCompound(tagName);
    }
  } catch (e) {}
  return null;
}

function markPlacedSpawner(level, x, y, z, bKey) {
  _placedRamFallback[bKey] = true;
  let srv = level != null ? level.server : null;
  let dim = level != null ? String(level.dimension) : 'overworld';
  let cx0 = Math.floor(Number(x) / DNG_CFG.ROOM_CELL_XZ);
  let cy0 = Math.floor(Number(y) / DNG_CFG.ROOM_CELL_Y);
  let cz0 = Math.floor(Number(z) / DNG_CFG.ROOM_CELL_XZ);
  let mp = getDngPersistMap(srv, 'rpg_dng_placed_v1');
  let mc = getDngPersistMap(srv, 'rpg_dng_contam_v1');
  try { if (mp != null) { mp.putBoolean(bKey, true); if (srv != null && srv.persistentData != null) srv.persistentData.put('rpg_dng_placed_v1', mp); } } catch (e0) {}
  // Contaminate full 3x3x3 room-cell neighborhood (48x36x48 blocks) so water streams cannot push mobs into a "clean" adjacent cell!
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        let rk = dim + ':' + (cx0 + dx) + ':' + (cy0 + dy) + ':' + (cz0 + dz);
        _contamRamFallback[rk] = true;
        try { if (mc != null) mc.putBoolean(rk, true); } catch (e1) {}
      }
    }
  }
  try { if (mc != null && srv != null && srv.persistentData != null) srv.persistentData.put('rpg_dng_contam_v1', mc); } catch (e2) {}
}

function isPlacedSpawner(level, bKey) {
  if (_placedRamFallback[bKey]) return true;
  let srv = level != null ? level.server : null;
  try {
    let mp = getDngPersistMap(srv, 'rpg_dng_placed_v1');
    if (mp != null && mp.getBoolean(bKey)) return true;
  } catch (e) {}
  return false;
}

function isRoomContaminated(level, rKey) {
  if (_contamRamFallback[rKey]) return true;
  let srv = level != null ? level.server : null;
  try {
    let mc = getDngPersistMap(srv, 'rpg_dng_contam_v1');
    if (mc != null && mc.getBoolean(rKey)) return true;
  } catch (e) {}
  return false;
}

function formatStructureName(idStr) {
  let raw = String(idStr || '');
  let parts = raw.split(':');
  let path = parts.length > 1 ? parts[1] : raw;
  let words = path.replace(/[\/_-]+/g, ' ').trim().split(/\s+/);
  let out = [];
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    if (!w) continue;
    out.push(w.charAt(0).toUpperCase() + w.slice(1));
  }
  return out.join(' ') || raw;
}

function classifyDungeonStructure(idStr) {
  let low = String(idStr || '').toLowerCase();
  if (!low) return null;

  for (let e = 0; e < DNG_EXCLUDED_KEYWORDS.length; e++) {
    if (low.includes(DNG_EXCLUDED_KEYWORDS[e])) return null;
  }

  if (DNG_VANILLA_TIER[low]) {
    let vt = DNG_VANILLA_TIER[low];
    return {
      id: low,
      name: formatStructureName(low),
      tier: vt,
      naturalMult: vt >= 2 ? DNG_CFG.HIGHDANGER_NATURAL_MULT : DNG_CFG.CLASSIC_NATURAL_MULT,
      spawnerMult: DNG_CFG.SPAWNER_DUNGEON_MULT
    };
  }

  for (let h = 0; h < DNG_HIGHDANGER_NS.length; h++) {
    if (low.startsWith(DNG_HIGHDANGER_NS[h])) {
      return {
        id: low,
        name: formatStructureName(low),
        tier: 2,
        naturalMult: DNG_CFG.HIGHDANGER_NATURAL_MULT,
        spawnerMult: DNG_CFG.SPAWNER_DUNGEON_MULT
      };
    }
  }

  for (let c = 0; c < DNG_CLASSIC_NS.length; c++) {
    if (low.startsWith(DNG_CLASSIC_NS[c])) {
      return {
        id: low,
        name: formatStructureName(low),
        tier: 1,
        naturalMult: DNG_CFG.CLASSIC_NATURAL_MULT,
        spawnerMult: DNG_CFG.SPAWNER_DUNGEON_MULT
      };
    }
  }

  for (let g = 0; g < DNG_GENERIC_KEYWORDS.length; g++) {
    if (low.includes(DNG_GENERIC_KEYWORDS[g])) {
      return {
        id: low,
        name: formatStructureName(low),
        tier: 1,
        naturalMult: DNG_CFG.CLASSIC_NATURAL_MULT,
        spawnerMult: DNG_CFG.SPAWNER_DUNGEON_MULT
      };
    }
  }
  return null;
}

// ============================================================================
// 1. LIVE 3D DUNGEON STRUCTURE DETECTOR (Piece-Exact + ±2 Block Room Grace!)
//    Note: Skips hasAnyStructureAt(pos) so ±2 block floor/ceiling checks NEVER
//    short-circuit when a mob jumps or stands right on a room boundary!
// ============================================================================
function detectDungeonAt(level, x, y, z) {
  if (level == null || level.clientSide || DngBlockPos == null || DngRegistries == null) return null;
  try {
    if (typeof level.structureManager !== 'function' || typeof level.registryAccess !== 'function') return null;
    let sm = level.structureManager();
    if (sm == null) return null;

    let pos = new DngBlockPos(Math.floor(Number(x) || 0), Math.floor(Number(y) || 0), Math.floor(Number(z) || 0));
    let map = sm.getAllStructuresAt(pos);
    if (map == null || map.isEmpty()) return null;

    let reg = level.registryAccess().registryOrThrow(DngRegistries.STRUCTURE);
    let best = null;
    let it = map.keySet().iterator();

    while (it.hasNext()) {
      let struct = it.next();
      if (struct == null) continue;
      let rl = null;
      try { rl = reg.getKey(struct); } catch (ek) {}
      if (rl == null) continue;
      let idStr = String(rl).toLowerCase();
      let cls = classifyDungeonStructure(idStr);
      if (!cls) continue;

      let insidePiece = false;
      let matchMode = 'none';
      try {
        let st0 = sm.getStructureWithPieceAt(pos, struct);
        if (st0 != null && st0.isValid()) { insidePiece = true; matchMode = 'piece'; }
        if (!insidePiece) {
          let stB = sm.getStructureWithPieceAt(pos.below(2), struct);
          if (stB != null && stB.isValid()) { insidePiece = true; matchMode = 'piece-floor'; }
        }
        if (!insidePiece) {
          let stB4 = sm.getStructureWithPieceAt(pos.below(4), struct);
          if (stB4 != null && stB4.isValid()) { insidePiece = true; matchMode = 'piece-air'; }
        }
        if (!insidePiece) {
          let stA = sm.getStructureWithPieceAt(pos.above(2), struct);
          if (stA != null && stA.isValid()) { insidePiece = true; matchMode = 'piece-ceil'; }
        }
      } catch (ep) {
        try {
          let stBox = sm.getStructureAt(pos, struct);
          if (stBox != null && stBox.isValid()) { insidePiece = true; matchMode = 'bbox-fallback'; }
        } catch (eb) {}
      }

      if (insidePiece) {
        if (best == null || cls.naturalMult > best.naturalMult) {
          best = {
            id: cls.id,
            name: cls.name,
            tier: cls.tier,
            naturalMult: cls.naturalMult,
            spawnerMult: cls.spawnerMult,
            matchMode: matchMode
          };
        }
      }
    }
    return best;
  } catch (err) {
    return null;
  }
}

DngBridge.detectDungeonAt = detectDungeonAt;

// Main-hand-only Silk Touch check (offhand Silk Touch tools never falsely block spawner-clear XP!)
function hasMainHandSilkTouch(player) {
  if (player == null) return false;
  try {
    let mh = player.mainHandItem;
    if (mh == null || mh.isEmpty()) return false;
    if (DngDataComponents != null && typeof mh.get === 'function') {
      let enchComp = mh.get(DngDataComponents.ENCHANTMENTS);
      if (enchComp != null && String(enchComp).toLowerCase().includes('silk_touch')) return true;
    }
    if (mh.enchantments != null && String(mh.enchantments).toLowerCase().includes('silk_touch')) return true;
    if (typeof mh.getComponents === 'function') {
      let compStr = String(mh.getComponents()).toLowerCase();
      if (compStr.includes('silk_touch')) return true;
    }
  } catch (e) {}
  return false;
}

// ============================================================================
// 2. UNIFIED DUNGEON MOB XP EVALUATOR (Called by 08_masks_and_antifarm.js!)
// ============================================================================
DngBridge.evaluateDungeonMobXp = function(player, entity, now) {
  try {
    if (player == null || entity == null || entity.level == null) {
      return { allowed: false, mult: 1.0, isDungeonSpawner: false, dungeon: null };
    }
    let level = entity.level;
    let pd = entity.persistentData;
    let isCheeseSpawn = Boolean(pd && pd.getBoolean('rpg_cheese_spawn'));
    let isRealSpawner = Boolean(pd && pd.getBoolean('rpg_real_spawner'));
    let isLegacySpawner = Boolean(pd && pd.getBoolean('rpg_spawner_mob')) && !isRealSpawner;

    // A) Spawn Eggs / Dispensers / Breeding / Reinforcements -> ALWAYS 0 Skill XP!
    if (isCheeseSpawn || isLegacySpawner) {
      return { allowed: false, mult: 1.0, isDungeonSpawner: false, dungeon: null };
    }

    let dng = detectDungeonAt(level, entity.x, entity.y, entity.z);

    // B) Genuine Spawner / Trial Spawner Mobs -> ONLY rewarded INSIDE Dungeon Structures under 6 anti-abuse locks!
    if (isRealSpawner) {
      if (!dng) {
        _dngStats.spawnerOutsideBlocked++;
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: null };
      }

      if (typeof DngBridge.isMobCrammed === 'function' && DngBridge.isMobCrammed(entity)) {
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: dng };
      }
      if (typeof DngBridge.isStationaryKillBox === 'function' && DngBridge.isStationaryKillBox(player, false)) {
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: dng };
      }

      let rKeyBase = dngRoomKey(level, entity.x, entity.y, entity.z);
      if (isRoomContaminated(level, rKeyBase)) {
        _dngStats.spawnerContamBlocked++;
        dngHudMsg(player, 'contam', '§c[Anti-Farm] Player-placed spawner room gives 0 Skill XP!', 120);
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: dng };
      }

      let puid = String(player.uuid);
      let prKey = puid + ':' + rKeyBase;
      let rRec = _roomSpawnerKills[prKey];
      if (!rRec || (now - rRec.startTick) >= DNG_CFG.ROOM_SPAWNER_WINDOW) {
        rRec = { count: 0, startTick: now };
      }
      if (rRec.count >= DNG_CFG.ROOM_SPAWNER_CAP) {
        _dngStats.spawnerRoomBlocked++;
        dngHudMsg(player, 'roomcap', '§e[Dungeon Room Cap] ' + DNG_CFG.ROOM_SPAWNER_CAP + '/' + DNG_CFG.ROOM_SPAWNER_CAP + ' spawner kills used here — break the spawner & push deeper!', 100);
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: dng };
      }

      let gRec = _globalSpawnerKills[puid];
      if (!gRec || (now - gRec.startTick) >= DNG_CFG.GLOBAL_SPAWNER_WINDOW) {
        gRec = { count: 0, startTick: now };
      }
      if (gRec.count >= DNG_CFG.GLOBAL_SPAWNER_CAP) {
        _dngStats.spawnerGlobalBlocked++;
        dngHudMsg(player, 'gspcap', '§e[Dungeon Spawner Cap] ' + DNG_CFG.GLOBAL_SPAWNER_CAP + '/15m reached — fight natural guards, Elites, or Bosses!', 120);
        return { allowed: false, mult: 1.0, isDungeonSpawner: true, dungeon: dng };
      }

      rRec.count++;
      _roomSpawnerKills[prKey] = rRec;
      gRec.count++;
      _globalSpawnerKills[puid] = gRec;
      _dngStats.spawnerDungeonKills++;

      dngHudMsg(
        player, 'dngsp',
        '§b[' + dng.name + ' Spawner +' + Math.round((dng.spawnerMult - 1.0) * 100) + '% Skill XP] §7(' + rRec.count + '/' + DNG_CFG.ROOM_SPAWNER_CAP + ' room cap)',
        20
      );
      return { allowed: true, mult: dng.spawnerMult, isDungeonSpawner: true, dungeon: dng };
    }

    // C) Natural / Structure-Placed Mobs & Dungeon Elites -> run 08's full anti-farm gate first!
    if (typeof DngBridge.isFarmThrottled === 'function' && DngBridge.isFarmThrottled(player, entity, false)) {
      return { allowed: false, mult: 1.0, isDungeonSpawner: false, dungeon: dng };
    }

    if (dng) {
      _dngStats.natDungeonKills++;
      let pct = Math.round((dng.naturalMult - 1.0) * 100);
      dngHudMsg(player, 'dngnat', '§d[' + dng.name + ' +' + pct + '% Skill XP!]', 120);
      return { allowed: true, mult: dng.naturalMult, isDungeonSpawner: false, dungeon: dng };
    }

    _dngStats.outsideKills++;
    return { allowed: true, mult: 1.0, isDungeonSpawner: false, dungeon: null };
  } catch (err) {
    console.error('[11_dungeon_structure_xp] evaluateDungeonMobXp error: ' + err);
    return { allowed: true, mult: 1.0, isDungeonSpawner: false, dungeon: null };
  }
};

// ============================================================================
// 3. PERSISTENT PLAYER-PLACED SPAWNER LOCK + ONE-TIME SPAWNER CLEAR BONUS
// ============================================================================
BlockEvents.placed(event => {
  try {
    if (dngIsCanceled(event)) return;
    let block = event.block;
    let level = event.level;
    if (block == null || level == null || level.clientSide) return;
    let bid = String(block.id || '').toLowerCase();
    if (bid !== 'minecraft:spawner' && bid !== 'minecraft:trial_spawner') return;

    let xyz = dngPosXYZ(block);
    let bKey = dngCoordKey(level, xyz.x, xyz.y, xyz.z);
    markPlacedSpawner(level, xyz.x, xyz.y, xyz.z, bKey);
    _dngStats.placedBlocked++;
  } catch (e) {}
});

BlockEvents.broken(event => {
  try {
    if (dngIsCanceled(event)) return;
    let player = event.player;
    let block = event.block;
    let level = event.level;
    if (player == null || block == null || level == null || level.clientSide) return;
    let bid = String(block.id || '').toLowerCase();
    if (bid !== 'minecraft:spawner' && bid !== 'minecraft:trial_spawner') return;

    try { if (player.isCreative() || player.isSpectator()) return; } catch (ec) {}
    if (hasMainHandSilkTouch(player)) return;

    let xyz = dngPosXYZ(block);
    let bKey = dngCoordKey(level, xyz.x, xyz.y, xyz.z);
    if (isPlacedSpawner(level, bKey) || _brokenSpawnerCoords[bKey]) return;
    try {
      let mbCheck = getDngPersistMap(level.server, 'rpg_dng_broken_v1');
      if (mbCheck != null && mbCheck.getBoolean(bKey)) return;
    } catch (eb0) {}

    let dng = detectDungeonAt(level, xyz.x, xyz.y, xyz.z);
    if (!dng) return;

    let now = dngGameTick(level);
    let puid = String(player.uuid);
    let cRec = _spawnerClearCap[puid];
    if (!cRec || (now - cRec.startTick) >= DNG_CFG.GLOBAL_SPAWNER_WINDOW) {
      cRec = { count: 0, startTick: now };
    }
    if (cRec.count >= DNG_CFG.SPAWNER_CLEAR_15M_CAP) {
      dngHudMsg(player, 'spclrcap', '§e[Dungeon Spawner Clear] 15m bonus cap reached (12/15m).', 80);
      return;
    }

    _brokenSpawnerCoords[bKey] = true;
    try {
      let mbSet = getDngPersistMap(level.server, 'rpg_dng_broken_v1');
      if (mbSet != null) {
        mbSet.putBoolean(bKey, true);
        if (level.server != null && level.server.persistentData != null) level.server.persistentData.put('rpg_dng_broken_v1', mbSet);
      }
    } catch (eb1) {}
    cRec.count++;
    _spawnerClearCap[puid] = cRec;
    _dngStats.spawnersCleared++;

    let bonusMult = dng.tier >= 2 ? 1.25 : 1.0;
    let coreXp = Math.round(DNG_CFG.SPAWNER_CLEAR_CORE_XP * bonusMult);
    let classXp = Math.round(DNG_CFG.SPAWNER_CLEAR_CLASS_XP * bonusMult);
    let focusXp = Math.round(DNG_CFG.SPAWNER_CLEAR_FOCUS_XP * bonusMult);

    if (typeof DngBridge.awardSkillTreeXp === 'function') {
      DngBridge.awardSkillTreeXp(player, coreXp, classXp, focusXp);
    }
    if (typeof DngBridge.playFxSound === 'function') {
      DngBridge.playFxSound(level, xyz.x + 0.5, xyz.y + 0.5, xyz.z + 0.5, 'minecraft:entity.experience_orb.pickup', 0.9, 1.35);
    }
    player.tell(
      Text.green('[DUNGEON ROOM CLEARED!] ')
        .append(Text.white('Destroyed ' + dng.name + ' spawner -> '))
        .append(Text.aqua('+' + coreXp + ' Core / +' + classXp + ' Class / +' + focusXp + ' Focus Skill XP!'))
    );
  } catch (e) {}
});

ServerEvents.tick(event => {
  try {
    _dngPruneTick++;
    if (_dngPruneTick < 1200) return;
    _dngPruneTick = 0;
    let nowT = 0;
    try {
      let ow = typeof event.server.overworld === 'function' ? event.server.overworld() : event.server.overworld;
      if (ow != null) nowT = dngGameTick(ow);
      if (nowT <= 0 && event.server.players != null && event.server.players.size() > 0) {
        let fp = event.server.players.get(0);
        if (fp != null && fp.level != null) nowT = dngGameTick(fp.level);
      }
    } catch (et) {}
    if (nowT > 0) {
      // Expire-only pruning: NEVER wipes active room or global spawner caps!
      let rks = Object.keys(_roomSpawnerKills);
      for (let i = 0; i < rks.length; i++) {
        let r = _roomSpawnerKills[rks[i]];
        if (!r || (nowT - r.startTick) >= DNG_CFG.ROOM_SPAWNER_WINDOW) delete _roomSpawnerKills[rks[i]];
      }
      let gks = Object.keys(_globalSpawnerKills);
      for (let j = 0; j < gks.length; j++) {
        let g = _globalSpawnerKills[gks[j]];
        if (!g || (nowT - g.startTick) >= DNG_CFG.GLOBAL_SPAWNER_WINDOW) delete _globalSpawnerKills[gks[j]];
      }
      let cks = Object.keys(_spawnerClearCap);
      for (let k = 0; k < cks.length; k++) {
        let c = _spawnerClearCap[cks[k]];
        if (!c || (nowT - c.startTick) >= DNG_CFG.GLOBAL_SPAWNER_WINDOW) delete _spawnerClearCap[cks[k]];
      }
    }
    if (Object.keys(_dngHudCd).length > 150) _dngHudCd = {};
    if (Object.keys(_brokenSpawnerCoords).length > 2000) _brokenSpawnerCoords = {};
  } catch (e) {}
});

// ============================================================================
// 4. DIAGNOSTIC & PLAYER INFO COMMANDS: /dungeoncheck & /dungeonrates
// ============================================================================
ServerEvents.commandRegistry(event => {
  const Commands = event.commands;

  event.register(Commands.literal('dungeonrates').executes(ctx => {
    let p = ctx.source.player;
    if (p == null) return 0;
    p.tell(Text.lightPurple('=========== [Dungeon Structure Skill XP Guide] ==========='));
    p.tell(Text.white('• Outside World Mobs: ').append(Text.gray('1.00x Base Skill XP (Spawners = 0 XP)')));
    p.tell(Text.white('• Classic Dungeons (Dungeon Crawl / Better Dungeons / Dungeons Arise / Iron\'s / Stronghold / Mineshaft): ')
      .append(Text.green('1.65x Natural & Elites (+65%!)')));
    p.tell(Text.white('• High-Danger Dungeons (Cataclysm / Trial Chambers / Bastion / Fortress / Ancient City / BOMD / Leg. Monsters): ')
      .append(Text.gold('1.75x Natural & Elites (+75%!)')));
    p.tell(Text.white('• Genuine Dungeon Spawner Mobs: ').append(Text.aqua('1.35x Skill XP'))
      .append(Text.gray(' (Anti-Abuse Cap: 6/room/60m & 24/15m global; base/placed spawners = 0 XP)')));
    p.tell(Text.white('• Destroying Dungeon Spawners (No Silk Touch): ')
      .append(Text.green('+30 Core / +25 Class / +28 Focus Skill XP (x1.25 in High-Danger!)')));
    p.tell(Text.gray('• Tip: Stand inside any structure and run /dungeoncheck to inspect it live!'));
    p.tell(Text.lightPurple('=========================================================='));
    return 1;
  }));

  event.register(Commands.literal('dungeoncheck').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    let level = p.level;
    let now = dngGameTick(level);
    let hooked08 = Boolean(DngBridge.antifarm08Patched);
    let dng = detectDungeonAt(level, p.x, p.y, p.z);
    let rKeyBase = dngRoomKey(level, p.x, p.y, p.z);
    let puid = String(p.uuid);
    let rRec = _roomSpawnerKills[puid + ':' + rKeyBase];
    let rUsed = (rRec && (now - rRec.startTick) < DNG_CFG.ROOM_SPAWNER_WINDOW) ? rRec.count : 0;
    let gRec = _globalSpawnerKills[puid];
    let gUsed = (gRec && (now - gRec.startTick) < DNG_CFG.GLOBAL_SPAWNER_WINDOW) ? gRec.count : 0;
    let isContam = isRoomContaminated(level, rKeyBase);
    let persistOk = getDngPersistMap(level.server, 'rpg_dng_placed_v1') != null;

    let rawIds = [];
    try {
      if (DngBlockPos != null && DngRegistries != null && typeof level.structureManager === 'function') {
        let pos = new DngBlockPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        let map = level.structureManager().getAllStructuresAt(pos);
        if (map != null && !map.isEmpty()) {
          let reg = level.registryAccess().registryOrThrow(DngRegistries.STRUCTURE);
          let it = map.keySet().iterator();
          while (it.hasNext()) {
            let rl = reg.getKey(it.next());
            if (rl != null) rawIds.push(String(rl));
          }
        }
      }
    } catch (er) {}

    p.tell(Text.lightPurple('========= [Dungeon Structure XP v24.31.2 Self-Check] ========='));
    p.tell(Text.white('• 08<->11 Anti-Farm Hook: ').append(hooked08
      ? Text.green('OK (08 delegates Dungeon XP | PersistLock=' + persistOk + ')')
      : Text.red('NOT PATCHED! Run INSTALL_NOTE1_WINDOWS.bat or apply_note1_patches.py!')));
    if (dng) {
      p.tell(Text.white('• Current Location: ').append(Text.green('INSIDE DUNGEON — ' + dng.name + ' (' + dng.id + ') [' + dng.matchMode + ']')));
      p.tell(Text.white('• Active Multipliers: ').append(Text.gold('Natural/Elites=' + dng.naturalMult.toFixed(2) + 'x'))
        .append(Text.gray(' | ')).append(Text.aqua('Dungeon Spawners=' + dng.spawnerMult.toFixed(2) + 'x')));
    } else {
      p.tell(Text.white('• Current Location: ').append(Text.gray('OUTSIDE (1.00x Natural | 0x Spawners)'))
        .append(rawIds.length ? Text.darkGray(' | Chunk refs: ' + rawIds.join(', ')) : Text.darkGray('')));
    }
    p.tell(Text.white('• Spawner Anti-Abuse Budget: ').append(Text.yellow('Room=' + rUsed + '/' + DNG_CFG.ROOM_SPAWNER_CAP + ' (60m) | Global=' + gUsed + '/' + DNG_CFG.GLOBAL_SPAWNER_CAP + ' (15m)'))
      .append(isContam ? Text.red(' [PLAYER-PLACED ROOM BLOCKED]') : Text.green(' [Clean Room]')));
    p.tell(Text.white('• Live XP Triggers: ').append(Text.aqua(
      'DngNat=' + _dngStats.natDungeonKills +
      ' DngSpwn=' + _dngStats.spawnerDungeonKills +
      ' SpwnClear=' + _dngStats.spawnersCleared +
      ' Out=' + _dngStats.outsideKills
    )));
    p.tell(Text.white('• Anti-Abuse Blocks: ').append(Text.yellow(
      'RoomCap=' + _dngStats.spawnerRoomBlocked +
      ' GlobCap=' + _dngStats.spawnerGlobalBlocked +
      ' Placed=' + _dngStats.spawnerContamBlocked +
      ' OutsideSpwn=' + _dngStats.spawnerOutsideBlocked
    )));
    p.tell(Text.lightPurple('=============================================================='));
    return 1;
  }));
});
