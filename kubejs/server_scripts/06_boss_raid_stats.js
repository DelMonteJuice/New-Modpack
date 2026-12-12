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
// 06_boss_raid_stats.js — Multiplayer Boss Raid Stat Board (NeoForge 1.21.1) [v18.2 Masked Privacy]
// ============================================================================

const RaidDamagePostEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post');
const RaidHealEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingHealEvent');
const RaidBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const RaidResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');

let _activeBossFights = {};
let _lastCompletedFight = null;
let _lastCompletedByPlayer = {};
let _buffSampleTick = 0;

const COMBAT_BUFF_IDS = ['minecraft:strength', 'minecraft:resistance', 'minecraft:absorption', 'minecraft:regeneration', 'minecraft:speed', 'minecraft:haste'];

function raidGameTick(level) {
  try { if (level != null && typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { if (level != null) return Number(level.time) || 0; } catch (e) {}
  return 0;
}

function raidPlayerName(player) {
  if (player == null) return 'Unknown';
  try {
    if (typeof RpgBridge.isMasked === 'function' && RpgBridge.isMasked(player)) {
      return '§8§k|||§r §4Unknown Assassin §8§k|||§r';
    }
  } catch (e) {}
  try {
    if (typeof player.getGameProfile === 'function') {
      let gp = player.getGameProfile();
      if (gp != null && typeof gp.getName === 'function') return String(gp.getName());
    }
  } catch (e) {}
  try { if (player.username) return String(player.username); } catch (e) {}
  return 'Player';
}

function findServerPlayerByUuid(level, uidStr) {
  if (level == null || !uidStr) return null;
  try {
    let pls = (level.server != null) ? level.server.players : level.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p != null && String(p.uuid) === uidStr) return p;
    }
  } catch (e) {}
  return null;
}

function isTrackedBoss(entity) {
  if (entity == null || entity.isPlayer()) return false;
  try {
    let tid = String(entity.type).toLowerCase();
    if (tid.startsWith('dummmmmmy:')) return false;
    if (Number(entity.maxHealth) >= 150.0) return true;
  } catch (e) {}
  return false;
}

function getOrCreateFight(boss, now) {
  let bid = String(boss.uuid);
  if (!_activeBossFights[bid]) {
    let bName = 'Boss';
    try { bName = String(boss.displayName.getString()); } catch (e) {
      try { bName = String(boss.type).split(':')[1].replace(/_/g, ' '); } catch (ex) {}
    }
    _activeBossFights[bid] = { id: bid, name: bName, startTick: now, lastTick: now, players: {} };
  }
  _activeBossFights[bid].lastTick = now;
  return _activeBossFights[bid];
}

function getOrCreatePlayerStat(fight, player) {
  let pid = String(player.uuid);
  if (!fight.players[pid]) {
    fight.players[pid] = { name: raidPlayerName(player), dmgDealt: 0.0, dmgTaken: 0.0, healed: 0.0, buffSecs: 0, fightSecs: 0 };
  } else {
    fight.players[pid].name = raidPlayerName(player);
  }
  return fight.players[pid];
}

function raidHasEffect(player, effectId) {
  if (player == null) return false;
  try {
    let rl = RaidResourceLocation.tryParse(effectId);
    if (rl != null) {
      let opt = RaidBuiltInRegistries.MOB_EFFECT.getHolder(rl);
      if (opt != null && opt.isPresent() && player.hasEffect(opt.get())) return true;
    }
  } catch (e) {}
  try { if (player.potionEffects != null && typeof player.potionEffects.isActive === 'function' && player.potionEffects.isActive(effectId)) return true; } catch (e) {}
  return false;
}

function hasAnyCombatBuff(player) {
  for (let i = 0; i < COMBAT_BUFF_IDS.length; i++) if (raidHasEffect(player, COMBAT_BUFF_IDS[i])) return true;
  return false;
}

function formatRaidBoard(fight, isLive) {
  let lines = [];
  let durSec = Math.max(1, Math.round((fight.lastTick - fight.startTick) / 20.0));
  let mins = Math.floor(durSec / 60), secs = durSec % 60;
  let timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  lines.push(Text.darkRed('===================================================='));
  lines.push(Text.gold(isLive ? '[LIVE RAID STATS] ' : '[RAID COMPLETE] ').append(Text.red(fight.name)).append(Text.gray(` (${timeStr})`)));
  let arr = Object.keys(fight.players).map(k => fight.players[k]);
  arr.sort((a, b) => b.dmgDealt - a.dmgDealt);
  let totalDmg = 0.0, topDps = null, topTank = null, topHeal = null, topBuff = null;
  for (let i = 0; i < arr.length; i++) {
    let s = arr[i];
    totalDmg += s.dmgDealt;
    if (!topDps || s.dmgDealt > topDps.dmgDealt) topDps = s;
    if (!topTank || s.dmgTaken > topTank.dmgTaken) topTank = s;
    if (!topHeal || s.healed > topHeal.healed) topHeal = s;
    let up = s.fightSecs > 0 ? (s.buffSecs / s.fightSecs) : 0;
    let bestUp = topBuff && topBuff.fightSecs > 0 ? (topBuff.buffSecs / topBuff.fightSecs) : -1;
    if (up > bestUp && s.buffSecs > 0) topBuff = s;
  }
  for (let i = 0; i < arr.length; i++) {
    let s = arr[i];
    let pct = totalDmg > 0 ? Math.round((s.dmgDealt / totalDmg) * 100) : 0;
    let upPct = s.fightSecs > 0 ? Math.min(100, Math.round((s.buffSecs / s.fightSecs) * 100)) : 0;
    let badges = [];
    if (arr.length > 1) {
      if (s === topDps && s.dmgDealt > 0) badges.push('§c[Top DPS]');
      if (s === topTank && s.dmgTaken > 0) badges.push('§e[Iron Wall]');
      if (s === topHeal && s.healed >= 10) badges.push('§a[Lifesaver]');
      if (s === topBuff && upPct >= 40) badges.push('§6[Buff Master]');
    }
    lines.push(
      Text.white(`${i + 1}. ${s.name}: `).append(Text.red(`${Math.round(s.dmgDealt)} DMG (${pct}%)`))
        .append(Text.gray(' | ')).append(Text.yellow(`${Math.round(s.dmgTaken)} Taken`))
        .append(Text.gray(' | ')).append(Text.green(`${Math.round(s.healed)} Heal`))
        .append(Text.gray(' | ')).append(Text.aqua(`${upPct}% Buffs`))
        .append(Text.of(badges.length > 0 ? ' ' + badges.join(' ') : ''))
    );
  }
  lines.push(Text.darkRed('===================================================='));
  return lines;
}

NativeEvents.onEvent(RaidDamagePostEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || target.level == null || target.level.clientSide) return;
    let dmg = Number(event.getNewDamage());
    if (isNaN(dmg) || dmg <= 0) return;
    let source = event.getSource();
    let attacker = null;
    try { attacker = source.player; } catch (e) {}
    if (attacker == null) { try { attacker = source.actual; } catch (e) {} }
    if (attacker == null) { try { if (typeof source.getEntity === 'function') attacker = source.getEntity(); } catch (e) {} }
    let now = raidGameTick(target.level);
    if (isTrackedBoss(target)) {
      let player = (attacker != null && attacker.isPlayer()) ? attacker : null;
      if (player == null) {
        try {
          let pTick = Number(target.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
          let pUid = String(target.persistentData.getString('rpg_mech_pilot_uuid') || '');
          if (pUid && pTick > 0 && Math.abs(now - pTick) <= 2) {
            let plsM = target.level.players;
            for (let i = 0; i < plsM.size(); i++) if (String(plsM.get(i).uuid) === pUid) { player = plsM.get(i); break; }
          }
        } catch (em) {}
      }
      if (player == null) {
        try {
          let lastUid = String(target.persistentData.getString('rpg_last_attacker_uuid') || '');
          let lastTick = Number(target.persistentData.getLong('rpg_last_attacker_tick')) || 0;
          if (lastUid && (now - lastTick) <= 40) {
            let pls = target.level.players;
            for (let i = 0; i < pls.size(); i++) if (String(pls.get(i).uuid) === lastUid) { player = pls.get(i); break; }
          }
        } catch (e) {}
      }
      if (player != null) { getOrCreatePlayerStat(getOrCreateFight(target, now), player).dmgDealt += dmg; }
    } else if (target.isPlayer() && isTrackedBoss(attacker)) {
      getOrCreatePlayerStat(getOrCreateFight(attacker, now), target).dmgTaken += dmg;
    }
  } catch (e) {}
});

NativeEvents.onEvent(RaidHealEvent, event => {
  try {
    let entity = event.getEntity();
    if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
    let rawAmt = Number(event.getAmount());
    if (isNaN(rawAmt) || rawAmt <= 0) return;
    let amt = Math.min(rawAmt, Math.max(0.0, (Number(entity.maxHealth) || 20.0) - (Number(entity.health) || 0.0)));
    if (amt <= 0.05) return;
    let targetPid = String(entity.uuid), now = raidGameTick(entity.level);
    let creditPid = targetPid;
    let healerPlayer = null;
    try {
      let hTick = Number(entity.persistentData.getLong('rpg_last_healer_tick')) || 0;
      if (hTick > 0 && Math.abs(now - hTick) <= 2) {
        entity.persistentData.putLong('rpg_last_healer_tick', 0);
        let hUid = String(entity.persistentData.getString('rpg_last_healer_uuid') || '');
        if (hUid) {
          creditPid = hUid;
          healerPlayer = findServerPlayerByUuid(entity.level, hUid);
        }
      }
    } catch (e) {}
    let keys = Object.keys(_activeBossFights);
    for (let i = 0; i < keys.length; i++) {
      let f = _activeBossFights[keys[i]];
      if ((now - f.lastTick) <= 600 && (f.players[targetPid] || f.players[creditPid])) {
        if (!f.players[creditPid] && healerPlayer != null) getOrCreatePlayerStat(f, healerPlayer);
        if (f.players[creditPid]) f.players[creditPid].healed += amt;
      }
    }
  } catch (e) {}
});

ServerEvents.tick(event => {
  try {
    _buffSampleTick++;
    if (_buffSampleTick < 20) return;
    _buffSampleTick = 0;
    let hasActive = false; for (let _k in _activeBossFights) { hasActive = true; break; }
    if (!hasActive) return;
    let keys = Object.keys(_activeBossFights);
    let players = event.server.players;
    for (let k = 0; k < keys.length; k++) {
      let f = _activeBossFights[keys[k]], anyOnline = false;
      for (let i = 0; i < players.size(); i++) {
        let p = players.get(i);
        if (p == null) continue;
        let pid = String(p.uuid);
        if (f.players[pid]) {
          anyOnline = true;
          f.players[pid].fightSecs += 1;
          if (hasAnyCombatBuff(p)) f.players[pid].buffSecs += 1;
        }
      }
      let stale = false;
      for (let i = 0; i < players.size(); i++) {
        let p = players.get(i);
        if (p != null && f.players[String(p.uuid)]) {
          let curTick = raidGameTick(p.level);
          if (curTick > 0 && (curTick - f.lastTick) > 6000) stale = true;
          break;
        }
      }
      if (!anyOnline || stale) delete _activeBossFights[keys[k]];
    }
  } catch (e) {}
});

EntityEvents.death(event => {
  try {
    let entity = event.entity;
    if (entity == null || entity.level == null || entity.level.clientSide) return;
    let bid = String(entity.uuid);
    let fight = _activeBossFights[bid];
    if (!fight) return;
    fight.lastTick = raidGameTick(entity.level) || fight.lastTick;
    _lastCompletedFight = fight;
    let pKeys = Object.keys(fight.players);
    for (let pk = 0; pk < pKeys.length; pk++) _lastCompletedByPlayer[pKeys[pk]] = fight;
    delete _activeBossFights[bid];
    let lines = formatRaidBoard(fight, false);
    let players = (entity.level.server != null) ? entity.level.server.players : entity.level.players;
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p != null && fight.players[String(p.uuid)]) {
        for (let l = 0; l < lines.length; l++) p.tell(lines[l]);
      }
    }
  } catch (e) {}
});

ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event;
  event.register(Commands.literal('raidstats').executes(ctx => {
    let p = ctx.source.player;
    if (p == null) return 0;
    let pid = String(p.uuid);
    let keys = Object.keys(_activeBossFights);
    for (let i = 0; i < keys.length; i++) {
      let f = _activeBossFights[keys[i]];
      if (f.players[pid]) {
        let lines = formatRaidBoard(f, true);
        for (let l = 0; l < lines.length; l++) p.tell(lines[l]);
        return 1;
      }
    }
    let personalLast = _lastCompletedByPlayer[pid] || _lastCompletedFight;
    if (personalLast != null) {
      let lines = formatRaidBoard(personalLast, false);
      for (let l = 0; l < lines.length; l++) p.tell(lines[l]);
      return 1;
    }
    p.tell(Text.gray('[Raid Stats] No active or recent Boss fight recorded yet.'));
    return 1;
  }));
});
