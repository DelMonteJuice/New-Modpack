#!/usr/bin/env python3
"""
apply_note1_patches.py — Safe, Self-Verifying Note 1 Patcher (v24.28 -> v24.31.2)
Usage (run from your Modpackserver root folder where kubejs/ lives):
  python3 apply_note1_patches.py
"""
import os
import re
import shutil
import datetime
import json

SERVER_SCRIPTS = os.path.join("kubejs", "server_scripts")
F01 = os.path.join(SERVER_SCRIPTS, "01_combat_classes_and_mechs.js")
F02 = os.path.join(SERVER_SCRIPTS, "02_boss_scaling_and_loot.js")
F07 = os.path.join(SERVER_SCRIPTS, "07_enchants_and_durability.js")
F08 = os.path.join(SERVER_SCRIPTS, "08_masks_and_antifarm.js")
F09 = os.path.join(SERVER_SCRIPTS, "09_pvp_ruleset.js")
F10 = os.path.join(SERVER_SCRIPTS, "10_rng_boss_materials.js")
F11 = os.path.join(SERVER_SCRIPTS, "11_dungeon_structure_xp.js")
F10_OLD = os.path.join(SERVER_SCRIPTS, "10_rng_relic_drops.js")
QUEST_LANG = os.path.join("config", "ftbquests", "quests", "lang", "en_us.snbt")
QUEST_CHAPTER = os.path.join("config", "ftbquests", "quests", "chapters", "pvp_boss_rng_and_dungeons.snbt")
QUEST_THEME = os.path.join("kubejs", "assets", "ftbquests", "ftb_quests_theme.txt")
QUEST_UPDATES_JSON = "quest_lang_updates_v2431.json"

def backup(path):
    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    bak = f"{path}.{ts}.bak"
    shutil.copy2(path, bak)
    print(f"  [BACKUP] {bak}")

def verify_js_balance(code, filename):
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}
    i, n = 0, len(code)
    in_str = None
    in_line_cmt = False
    in_blk_cmt = False
    line = 1
    prev_non_ws = ''
    regex_prev_chars = set('=(:,!&|?{};[~+-*%^<>')

    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ''
        if ch == '\n':
            line += 1
            in_line_cmt = False
            i += 1
            continue
        if in_line_cmt:
            i += 1
            continue
        if in_blk_cmt:
            if ch == '*' and nxt == '/':
                in_blk_cmt = False
                i += 2
            else:
                i += 1
            continue
        if in_str:
            if ch == '\\':
                i += 2
                continue
            if ch == in_str:
                in_str = None
                prev_non_ws = ch
            i += 1
            continue
        if ch == '/' and nxt == '/':
            in_line_cmt = True
            i += 2
            continue
        if ch == '/' and nxt == '*':
            in_blk_cmt = True
            i += 2
            continue
        if ch == '/' and prev_non_ws in regex_prev_chars:
            i += 1
            in_cls = False
            while i < n and code[i] != '\n':
                c = code[i]
                if c == '\\':
                    i += 2
                    continue
                if c == '[':
                    in_cls = True
                elif c == ']':
                    in_cls = False
                elif c == '/' and not in_cls:
                    i += 1
                    break
                i += 1
            prev_non_ws = 'r'
            continue
        if ch in ("'", '"', '`'):
            in_str = ch
            i += 1
            continue
        if ch in '([{':
            stack.append((ch, line))
        elif ch in ')]}':
            if not stack or stack[-1][0] != pairs[ch]:
                raise RuntimeError(f"JS syntax check failed in {filename} at line {line}: unexpected '{ch}'")
            stack.pop()
        if not ch.isspace():
            prev_non_ws = ch
        i += 1
    if stack:
        raise RuntimeError(f"JS syntax check failed in {filename}: unclosed {stack[-1]}")

def apply_regex(text, label, pattern, repl_fn, marker):
    if marker in text:
        print(f"  [SKIP]   {label} (already applied)")
        return text
    matches = list(re.finditer(pattern, text, flags=re.MULTILINE))
    if len(matches) != 1:
        raise RuntimeError(f"Expected 1 match for '{label}', found {len(matches)}")
    m = matches[0]
    replacement = repl_fn(m)
    print(f"  [OK]     {label}")
    return text[:m.start()] + replacement + text[m.end():]

def patch_01():
    print("\nPatching 01_combat_classes_and_mechs.js...")
    with open(F01, "r", encoding="utf-8", newline="") as f:
        txt = f.read()
    backup(F01)

    txt = apply_regex(
        txt,
        "Keres greatsword-only tag (remove sword+polearm triple-dipping)",
        r"(^[ \t]*)if\s*\(\s*id\s*===\s*'celestisynth:keres'\s*\)\s*\{\s*cats\.sword\s*=\s*true;\s*cats\.greatsword\s*=\s*true;\s*cats\.polearm\s*=\s*true;\s*return\s+cats;\s*\}",
        lambda m: f"{m.group(1)}if (id === 'celestisynth:keres') {{ cats.greatsword = true; return cats; }} // [v24.29 Note 1] Greatsword only",
        "[v24.29 Note 1] Greatsword only"
    )

    verify_js_balance(txt, F01)
    with open(F01, "w", encoding="utf-8", newline="") as f:
        f.write(txt)
    print("  [VERIFY] 01_combat_classes_and_mechs.js passed JS balance check.")


def patch_02():
    print("\nPatching 02_boss_scaling_and_loot.js...")
    with open(F02, "r", encoding="utf-8", newline="") as f:
        txt = f.read()
    backup(F02)
    nl = "\r\n" if "\r\n" in txt else "\n"

    # 1. Reset rngBossMatsV29 flag on 02 load + mark 02 as patched for /bosscheck
    txt = apply_regex(
        txt,
        "Register 02<->10 RNG Boss Materials bridge flags on 02 load",
        r"(^[ \t]*)RpgBridge\.isRegisteredBoss = function\(typeStr\) \{",
        lambda m: nl.join([
            f"{m.group(1)}RpgBridge.rngBossMatsV29 = false; // [v24.31.2] Reset before 10_rng_boss_materials.js loads",
            f"{m.group(1)}RpgBridge.bossLoot02Patched = true;",
            f"{m.group(1)}RpgBridge.bossModDrops02Patched = true;",
            f"{m.group(1)}RpgBridge.isRegisteredBoss = function(typeStr) {{"
        ]),
        "RpgBridge.bossModDrops02Patched = true;"
    )

    # 2. Fix _lastBossDropRecipient prune order & attach `fatigued: isRepeatFarmed` (closes 30m boss-fatigue drop loophole!)
    txt = apply_regex(
        txt,
        "Fix _lastBossDropRecipient prune order & track repeat-farm fatigue for LivingDropsEvent",
        r"(^[ \t]*)_lastBossDropRecipient\[String\(entity\.uuid\)\] = \{\r?\n"
        r"[ \t]*playerUid: killer != null \? String\(killer\.uuid\) : '',\r?\n"
        r"[ \t]*cheesed: isCheesedKill,\r?\n"
        r"[ \t]*bossName: cfg\.name,\r?\n"
        r"[ \t]*tick: curTick\r?\n"
        r"[ \t]*\};\r?\n"
        r"[ \t]*if \(Object\.keys\(_lastBossDropRecipient\)\.length > 60\) _lastBossDropRecipient = \{\};\r?\n"
        r"\r?\n"
        r"[ \t]*// \[v18\.2 SERVER-WIDE CROSS-DIMENSION BOSS FATIGUE\][^\r\n]*\r?\n"
        r"[ \t]*let globalKey = bossType;\r?\n"
        r"[ \t]*let lastGlobalKill = _globalBossFarmHistory\[globalKey\] \|\| 0;\r?\n"
        r"[ \t]*let isRepeatFarmed = lastGlobalKill > 0 && curTick > 0 && \(curTick - lastGlobalKill\) < 36000;\r?\n"
        r"[ \t]*if \(!isRepeatFarmed && killer != null\) \{\r?\n"
        r"[ \t]*let fk = String\(killer\.uuid\) \+ ':' \+ bossType;\r?\n"
        r"[ \t]*let lk = _bossFarmHistory\[fk\] \|\| 0;\r?\n"
        r"[ \t]*if \(lk > 0 && curTick > 0 && \(curTick - lk\) < 36000\) isRepeatFarmed = true;\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}// [v18.2 SERVER-WIDE CROSS-DIMENSION BOSS FATIGUE] + [v24.31.2] Prune BEFORE insert & record fatigued!",
            f"{m.group(1)}let globalKey = bossType;",
            f"{m.group(1)}let lastGlobalKill = _globalBossFarmHistory[globalKey] || 0;",
            f"{m.group(1)}let isRepeatFarmed = lastGlobalKill > 0 && curTick > 0 && (curTick - lastGlobalKill) < 36000;",
            f"{m.group(1)}if (!isRepeatFarmed && killer != null) {{",
            f"{m.group(1)}  let fk = String(killer.uuid) + ':' + bossType;",
            f"{m.group(1)}  let lk = _bossFarmHistory[fk] || 0;",
            f"{m.group(1)}  if (lk > 0 && curTick > 0 && (curTick - lk) < 36000) isRepeatFarmed = true;",
            f"{m.group(1)}}}",
            f"{m.group(1)}if (Object.keys(_lastBossDropRecipient).length > 60) _lastBossDropRecipient = {{}};",
            f"{m.group(1)}_lastBossDropRecipient[String(entity.uuid)] = {{",
            f"{m.group(1)}  playerUid: killer != null ? String(killer.uuid) : '',",
            f"{m.group(1)}  cheesed: isCheesedKill,",
            f"{m.group(1)}  fatigued: isRepeatFarmed,",
            f"{m.group(1)}  bossName: cfg.name,",
            f"{m.group(1)}  tick: curTick",
            f"{m.group(1)}}};"
        ]),
        "fatigued: isRepeatFarmed,"
    )

    # 3. Delegate personal boss currencies & reagents to 10_rng_boss_materials.js (auto-falls back if 10 removed!)
    txt = apply_regex(
        txt,
        "Delegate personal Boss Currencies & Reagents to 10_rng_boss_materials.js RNG roller",
        r"(^[ \t]*)// \[v24\.23\] Pure Progression Currencies \+ RPG Reagents ONLY[^\r\n]*\r?\n"
        r"([\s\S]*?)"
        r"([ \t]*)if \(isFirstClear\) \{\r?\n"
        r"[ \t]*p\.tell\(Text\.aqua\('\[FIRST-CLEAR BOUNTY!\] '\)\.append\(Text\.white\(`First time defeating \$\{cfg\.name\} \(\$\{uniqCount\} Unique Bosses\) -> \+1 Bonus \$\{tierCurrencyNames\[cfg\.tier\]\}! Run /slayer to track\.`\)\)\);\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}// [v24.31.2] Delegate Boss Currencies & Reagents to 10_rng_boss_materials.js RNG roller (falls back cleanly if 10 removed)",
            f"{m.group(1)}if (RpgBridge.rngBossMatsV29 && typeof RpgBridge.rollRngBossMaterials === 'function') {{",
            f"{m.group(1)}  RpgBridge.rollRngBossMaterials(p, cfg.tier, cfg.name, newRank, isFirstClear, uniqCount, givePersonalLoot);",
            f"{m.group(1)}}} else {{",
            f"{m.group(1)}  // [v24.23] Pure Progression Currencies + RPG Reagents ONLY (fallback)",
            m.group(2).rstrip('\r\n'),
            f"{m.group(3)}if (isFirstClear) {{",
            f"{m.group(3)}  p.tell(Text.aqua('[FIRST-CLEAR BOUNTY!] ').append(Text.white(`First time defeating ${{cfg.name}} (${{uniqCount}} Unique Bosses) -> +1 Bonus ${{tierCurrencyNames[cfg.tier]}}! Run /slayer to track.`)));",
            f"{m.group(3)}}}",
            f"{m.group(1)}}}"
        ]),
        "RpgBridge.rollRngBossMaterials(p, cfg.tier"
    )

    # 4. Apply RNG filter AND Anti-Cheese/Fatigue strip to native modded boss drops in BossLivingDropsEvent
    txt = apply_regex(
        txt,
        "Apply RNG filter + Anti-Cheese/Fatigue strip to native modded boss drops in BossLivingDropsEvent",
        r"(^[ \t]*)let toRemove = \[\];\r?\n"
        r"[ \t]*let teleportedCount = 0;\r?\n"
        r"[ \t]*let it = drops\.iterator\(\);\r?\n"
        r"([\s\S]*?)"
        r"([ \t]*)// Teleport real boss drops straight into the killer's inventory[^\r\n]*\r?\n"
        r"[ \t]*if \(recipient != null && !\(rec && rec\.cheesed\)\) \{\r?\n"
        r"[ \t]*if \(deliverStackDirect\(recipient, st\)\) \{\r?\n"
        r"[ \t]*toRemove\.push\(itemEnt\);\r?\n"
        r"[ \t]*teleportedCount\+\+;\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*for \(let r = 0; r < toRemove\.length; r\+\+\) \{\r?\n"
        r"[ \t]*try \{ drops\.remove\(toRemove\[r\]\); \} catch \(er\) \{\}\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*if \(teleportedCount > 0 && recipient != null\) \{\r?\n"
        r"[ \t]*recipient\.tell\(\r?\n"
        r"[ \t]*Text\.aqua\('\[BOSS DROP TELEPORT\] '\)\r?\n"
        r"[ \t]*\.append\(Text\.white\(`Teleported \$\{teleportedCount\} \$\{cfg\.name\} drop stack\(s\) directly into your inventory!`\)\)\r?\n"
        r"[ \t]*\);\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}let toRemove = [];",
            f"{m.group(1)}let teleportedCount = 0;",
            f"{m.group(1)}let missedRngDrops = 0;",
            f"{m.group(1)}let blockedModDrops = 0; // [v24.31.2]",
            f"{m.group(1)}let isInvalidKill = Boolean(rec && (rec.cheesed || rec.fatigued));",
            f"{m.group(1)}let it = drops.iterator();",
            m.group(2).rstrip('\r\n'),
            f"{m.group(3)}// [v24.31.2] Block modded boss ground drops on Cheesed or 30m Fatigued kills (closes floor-pickup loophole!)",
            f"{m.group(3)}if (isInvalidKill && RpgBridge.rngBossMatsV29 && typeof RpgBridge.isModdedBossDropId === 'function' && RpgBridge.isModdedBossDropId(sid)) {{",
            f"{m.group(3)}  toRemove.push(itemEnt);",
            f"{m.group(3)}  blockedModDrops++;",
            f"{m.group(3)}  if (typeof RpgBridge.recordBlockedModDrop === 'function') RpgBridge.recordBlockedModDrop();",
            f"{m.group(3)}  continue;",
            f"{m.group(3)}}}",
            f"{m.group(3)}// [v24.31.2] RNG-filtered boss drop teleport (keeps modded drops out of lava/void while making materials harder to earn!)",
            f"{m.group(3)}if (recipient != null && !isInvalidKill) {{",
            f"{m.group(3)}  if (RpgBridge.rngBossMatsV29 && typeof RpgBridge.filterRngModdedBossDrop === 'function') {{",
            f"{m.group(3)}    let rngRes = RpgBridge.filterRngModdedBossDrop(recipient, st, sid);",
            f"{m.group(3)}    toRemove.push(itemEnt);",
            f"{m.group(3)}    missedRngDrops += (rngRes.missedCount || 0);",
            f"{m.group(3)}    if (rngRes.keepStack != null && !rngRes.keepStack.isEmpty() && deliverStackDirect(recipient, rngRes.keepStack)) {{",
            f"{m.group(3)}      teleportedCount++;",
            f"{m.group(3)}    }}",
            f"{m.group(3)}  }} else if (deliverStackDirect(recipient, st)) {{",
            f"{m.group(3)}    toRemove.push(itemEnt);",
            f"{m.group(3)}    teleportedCount++;",
            f"{m.group(3)}  }}",
            f"{m.group(3)}}}",
            f"{m.group(1)}}}",
            f"{m.group(1)}for (let r = 0; r < toRemove.length; r++) {{",
            f"{m.group(1)}  try {{ drops.remove(toRemove[r]); }} catch (er) {{}}",
            f"{m.group(1)}}}",
            f"{m.group(1)}if (recipient != null) {{",
            f"{m.group(1)}  if (blockedModDrops > 0) {{",
            f"{m.group(1)}    recipient.tell(Text.red('[Boss Drop Lock] ').append(Text.gray(`${{cfg.name}}'s modded drops were locked due to ${{rec && rec.cheesed ? 'Anti-Cheese' : '30m Boss Fatigue'}}.`)));",
            f"{m.group(1)}  }} else if (teleportedCount > 0) {{",
            f"{m.group(1)}    recipient.tell(",
            f"{m.group(1)}      Text.aqua('[BOSS DROP TELEPORT] ')",
            f"{m.group(1)}        .append(Text.white(`Teleported ${{teleportedCount}} ${{cfg.name}} drop stack(s) into your inventory!` + (missedRngDrops > 0 ? ` (${{missedRngDrops}} missed RNG roll)` : '')))",
            f"{m.group(1)}    );",
            f"{m.group(1)}  }} else if (missedRngDrops > 0) {{",
            f"{m.group(1)}    recipient.tell(Text.darkGray(`[Boss Drop RNG] ${{cfg.name}}'s native modded drop(s) (${{missedRngDrops}}) missed the RNG roll this time.`));",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}}"
        ]),
        "RpgBridge.filterRngModdedBossDrop(recipient, st, sid)"
    )

    # 5. Update /slayer tooltip text so it accurately reflects Luck Bonus under RNG Boss Materials
    txt = apply_regex(
        txt,
        "Update /slayer milestone hint dynamically for RNG Boss Materials",
        r"(^[ \t]*)p\.tell\(Text\.gray\('• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses \(First-Clear = \+1 Bonus Currency!\)'\)\);",
        lambda m: f"{m.group(1)}p.tell(Text.gray(RpgBridge.rngBossMatsV29 ? '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +8% Boss Material Luck! /bossrates)' : '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +1 Bonus Currency!)')); // [v24.31.2]",
        "(First-Clear = +8% Boss Material Luck! /bossrates)"
    )

    verify_js_balance(txt, F02)
    with open(F02, "w", encoding="utf-8", newline="") as f:
        f.write(txt)
    print("  [VERIFY] 02_boss_scaling_and_loot.js passed JS balance check.")

def patch_07():
    print("\nPatching 07_enchants_and_durability.js...")
    with open(F07, "r", encoding="utf-8", newline="") as f:
        txt = f.read()
    backup(F07)
    nl = "\r\n" if "\r\n" in txt else "\n"

    # 1. Tighten applyPvpProcSoftCap (12% MaxHP / 1.5s = 30t, 15% overflow + 15t ICD)
    txt = apply_regex(
        txt,
        "Tighten applyPvpProcSoftCap (12% MaxHP / 1.5s, 15% overflow + 15t ICD)",
        r"(^[ \t]*)let softCap = victimMax \* 0\.30;[^\r\n]*\r?\n"
        r"[ \t]*let key = \(attackerUid \|\| 'env'\) \+ ':' \+ vuid;\r?\n"
        r"[ \t]*let rec = _pvpProcBurstWindow\[key\];\r?\n"
        r"[ \t]*if \(!rec \|\| \(now - rec\.startTick\) > 20\) rec = \{ startTick: now, dmg: 0\.0 \};\r?\n"
        r"[ \t]*let remFull = Math\.max\(0\.0, softCap - rec\.dmg\);\r?\n"
        r"[ \t]*let finalD = dmg;\r?\n"
        r"[ \t]*if \(finalD > remFull\) finalD = remFull \+ \(finalD - remFull\) \* 0\.30;",
        lambda m: nl.join([
            f"{m.group(1)}let softCap = victimMax * 0.12; // [v24.29 Note 1] 12% MaxHP/1.5s, 15% overflow + 15t ICD",
            f"{m.group(1)}let key = (attackerUid || 'env') + ':' + vuid;",
            f"{m.group(1)}let rec = _pvpProcBurstWindow[key];",
            f"{m.group(1)}if (!rec || (now - rec.startTick) > 30) rec = {{ startTick: now, dmg: 0.0, lastTick: -999 }};",
            f"{m.group(1)}let finalD = dmg;",
            f"{m.group(1)}if (rec.lastTick > 0 && (now - rec.lastTick) < 15) finalD *= 0.35;",
            f"{m.group(1)}rec.lastTick = now;",
            f"{m.group(1)}let remFull = Math.max(0.0, softCap - rec.dmg);",
            f"{m.group(1)}if (finalD > remFull) finalD = remFull + (finalD - remFull) * 0.15;"
        ]),
        "[v24.29 Note 1] 12% MaxHP/1.5s"
    )

    # 2a. PvP Phase Rounds wallbang cap in findManualHitscanTarget (max 3 blocks vs players)
    txt = apply_regex(
        txt,
        "PvP Phase Rounds wallbang cap in findManualHitscanTarget (max 3 blocks vs players)",
        r"(^[ \t]*)let tr = traceBlocksBetween\(level, ray\.ox, ray\.oy, ray\.oz, tx, ty, tz, allowedWalls\);\r?\n"
        r"[ \t]*if \(tr\.blocked\) continue;\r?\n"
        r"[ \t]*bestDist = projT;",
        lambda m: nl.join([
            f"{m.group(1)}let effWallsAllowed = (cand.isPlayer() && !isArcherMode) ? Math.min(3, allowedWalls) : allowedWalls; // [v24.29 Note 1]",
            f"{m.group(1)}let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, effWallsAllowed);",
            f"{m.group(1)}if (tr.blocked) continue;",
            f"{m.group(1)}bestDist = projT;"
        ]),
        "effWallsAllowed = (cand.isPlayer()"
    )

    # 2b. PvP Standalone Wall-Pierce cap (max 3 blocks vs players)
    txt = apply_regex(
        txt,
        "PvP Standalone Wall-Pierce cap (max 3 blocks vs players)",
        r"(^[ \t]*)let allowedWalls = maxWallCap;\r?\n"
        r"[ \t]*let tr = traceBlocksBetween\(level, ray\.ox, ray\.oy, ray\.oz, tx, ty, tz, allowedWalls\);\r?\n"
        r"[ \t]*if \(tr\.blocked \|\| tr\.wallCount <= 0\) continue;",
        lambda m: nl.join([
            f"{m.group(1)}let allowedWalls = (cand.isPlayer() && !isArcherMode) ? Math.min(3, maxWallCap) : maxWallCap; // [v24.29 Note 1]",
            f"{m.group(1)}let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, allowedWalls);",
            f"{m.group(1)}if (tr.blocked || tr.wallCount <= 0) continue;"
        ]),
        "(cand.isPlayer() && !isArcherMode) ? Math.min(3, maxWallCap)"
    )

    # 2c. PvP Phase Rounds -35% damage tax vs players
    txt = apply_regex(
        txt,
        "PvP Phase Rounds -35% wallbang damage tax vs players",
        r"(^[ \t]*)let effectiveWalls = Math\.min\(isGunProjHit \? 18 : 8, phasedBlocks\);\r?\n"
        r"[ \t]*let decay = isGunProjHit \? Math\.min\(0\.30, effectiveWalls \* 0\.025\) : Math\.min\(0\.32, effectiveWalls \* 0\.04\);",
        lambda m: nl.join([
            f"{m.group(1)}let effectiveWalls = Math.min((isGunProjHit && target.isPlayer()) ? 3 : (isGunProjHit ? 18 : 8), phasedBlocks);",
            f"{m.group(1)}let decay = (isGunProjHit && target.isPlayer()) ? 0.35 : (isGunProjHit ? Math.min(0.30, effectiveWalls * 0.025) : Math.min(0.32, effectiveWalls * 0.04)); // [v24.29 Note 1]"
        ]),
        "(isGunProjHit && target.isPlayer()) ? 0.35"
    )

    # 3. PvP Orbital Laser 2.0s telegraph + warning alert to players in blast radius
    txt = apply_regex(
        txt,
        "PvP Orbital Laser 2.0s telegraph + target player warning",
        r"(^[ \t]*)enchProcMsg\(player, `§c\[ORBITAL LASER \$\{olLvl\}\$\{isMechOl \? ' MECH' : ''\}\] Locked \(\$\{distM\}m\)! Impact in 1\.0s\.\.\.`, 18\);\r?\n"
        r"(?:[ \t]*\r?\n)*"
        r"[ \t]*scheduleV20Task\(lvlRef, 10, \(\) => \{\r?\n"
        r"[ \t]*spawnBeaconFx\(lvlRef, 'FLAME', 'ELECTRIC_SPARK', lx, ly, lz, olRad \* 0\.65, 40\.0\);\r?\n"
        r"[ \t]*playFxSound\(lvlRef, lx, ly, lz, 'minecraft:block\.note_block\.pling', 0\.90, 1\.75\);\r?\n"
        r"[ \t]*\}\);\r?\n"
        r"[ \t]*scheduleV20Task\(lvlRef, 20, \(\) => \{",
        lambda m: nl.join([
            f"{m.group(1)}let hasPvpTargetInZone = false; // [v24.29 Note 1] 2.0s PvP Orbital telegraph",
            f"{m.group(1)}try {{",
            f"{m.group(1)}  let wPls = lvlRef.players;",
            f"{m.group(1)}  for (let wi = 0; wi < wPls.size(); wi++) {{",
            f"{m.group(1)}    let wp = wPls.get(wi);",
            f"{m.group(1)}    if (wp == null || !wp.isAlive() || String(wp.uuid) === uid || enchAreTeammates(player, wp)) continue;",
            f"{m.group(1)}    let wd = Math.sqrt(Math.pow(Number(wp.x) - lx, 2) + Math.pow(Number(wp.z) - lz, 2));",
            f"{m.group(1)}    if (wd <= (olRad + 3.0)) {{",
            f"{m.group(1)}      hasPvpTargetInZone = true;",
            f"{m.group(1)}      enchProcMsg(wp, '§c§l⚠ [ORBITAL LASER INCOMING] Move out! Impact in 2.0s!', 5);",
            f"{m.group(1)}      playFxSound(lvlRef, wp.x, wp.y, wp.z, 'minecraft:block.beacon.deactivate', 1.0, 1.6);",
            f"{m.group(1)}    }}",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}} catch (ew) {{}}",
            f"{m.group(1)}let olDelay = hasPvpTargetInZone ? 40 : 20;",
            f"{m.group(1)}enchProcMsg(player, `§c[ORBITAL LASER ${{olLvl}}${{isMechOl ? ' MECH' : ''}}] Locked (${{distM}}m)! Impact in ${{(olDelay / 20.0).toFixed(1)}}s...`, 18);",
            f"{m.group(1)}scheduleV20Task(lvlRef, Math.floor(olDelay / 2), () => {{",
            f"{m.group(1)}  spawnBeaconFx(lvlRef, 'FLAME', 'ELECTRIC_SPARK', lx, ly, lz, olRad * 0.65, 40.0);",
            f"{m.group(1)}  playFxSound(lvlRef, lx, ly, lz, 'minecraft:block.note_block.pling', 0.90, 1.75);",
            f"{m.group(1)}}});",
            f"{m.group(1)}scheduleV20Task(lvlRef, olDelay, () => {{"
        ]),
        "[v24.29 Note 1] 2.0s PvP Orbital telegraph"
    )

    # 4. PvP Railgun Sight target player warning cue
    txt = apply_regex(
        txt,
        "PvP Railgun Sight target player warning cue",
        r"(^[ \t]*)let wTag = onCrosshair\.trace && onCrosshair\.trace\.wallCount > 0 \? ` \[\$\{onCrosshair\.trace\.wallCount\}W\]` : '';\r?\n"
        r"[ \t]*enchProcMsg\(p, `§b\[Railgun ⌖ ON TARGET\] §f\$\{tName\} §7\(\$\{Math\.round\(onCrosshair\.dist\)\}m\$\{wTag\}\)`, 8\);",
        lambda m: nl.join([
            f"{m.group(1)}let wTag = onCrosshair.trace && onCrosshair.trace.wallCount > 0 ? ` [${{onCrosshair.trace.wallCount}}W]` : '';",
            f"{m.group(1)}enchProcMsg(p, `§b[Railgun ⌖ ON TARGET] §f${{tName}} §7(${{Math.round(onCrosshair.dist)}}m${{wTag}})`, 8);",
            f"{m.group(1)}if (onCrosshair.ent.isPlayer()) {{ // [v24.29 Note 1] PvP Scope-Lock Warning",
            f"{m.group(1)}  enchProcMsg(onCrosshair.ent, '§c⚠ [SCOPE LOCK] A sniper has sights on you!', 24);",
            f"{m.group(1)}  playFxSound(p.level, onCrosshair.ent.x, onCrosshair.ent.y, onCrosshair.ent.z, 'minecraft:block.note_block.bit', 0.55, 1.8);",
            f"{m.group(1)}}}"
        ]),
        "[v24.29 Note 1] PvP Scope-Lock Warning"
    )

    # 5. PvP Ghost Ghillie 14m shimmer near enemies
    txt = apply_regex(
        txt,
        "PvP Ghost Ghillie 14m shimmer particles near enemies",
        r"(^[ \t]*)p\.potionEffects\.add\('minecraft:invisibility', 18, 0\);\r?\n"
        r"([ \t]*)\}\r?\n"
        r"([ \t]*)\} else \{",
        lambda m: nl.join([
            f"{m.group(1)}p.potionEffects.add('minecraft:invisibility', 18, 0);",
            f"{m.group(1)}try {{ // [v24.29 Note 1] Ghost Ghillie 14m Enemy Shimmer",
            f"{m.group(1)}  for (let ei = 0; ei < plsG.size(); ei++) {{",
            f"{m.group(1)}    let ep = plsG.get(ei);",
            f"{m.group(1)}    if (ep != null && ep.isAlive() && String(ep.uuid) !== puid && !enchAreTeammates(p, ep) && enchDist(p, ep) <= 14.0) {{",
            f"{m.group(1)}      spawnFx(p.level, 'SMOKE', px, py + 0.35, pz, 2, 0.20, 0.15, 0.20, 0.01);",
            f"{m.group(1)}      break;",
            f"{m.group(1)}    }}",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}} catch (es) {{}}",
            f"{m.group(2)}}}",
            f"{m.group(3)}}} else {{"
        ]),
        "[v24.29 Note 1] Ghost Ghillie 14m Enemy Shimmer"
    )

    # 6a. Add shared countActiveGunOffRelics helper + enforce 3-gun-relic PvP cap inside tryProcessGunShot (Seeker + Phase!)
    txt = apply_regex(
        txt,
        "Enforce 3-offensive-gun-relic PvP cap on Seeker Rounds & Phase Rounds in tryProcessGunShot",
        r"(^[ \t]*)function tryProcessGunShot\(shooter, entOpt, cancelEventOpt\) \{\r?\n"
        r"[ \t]*if \(shooter == null \|\| shooter\.level == null \|\| shooter\.level\.clientSide\) return false;\r?\n"
        r"[ \t]*let uid = String\(shooter\.uuid\);\r?\n"
        r"[ \t]*let now = enchGameTick\(shooter\.level\);\r?\n"
        r"[ \t]*let seekerLvl = getHeldMaxEnch\(shooter, 'rpg_pack:seeker_rounds'\);\r?\n"
        r"[ \t]*let phaseLvl = getHeldMaxEnch\(shooter, 'rpg_pack:phase_rounds'\);",
        lambda m: nl.join([
            f"{m.group(1)}function countActiveGunOffRelics(player) {{ // [v24.31.2 Note 1]",
            f"{m.group(1)}  let ids = ['rpg_pack:seeker_rounds', 'rpg_pack:phase_rounds', 'rpg_pack:apex_railcharge', 'rpg_pack:ricochet_slug', 'rpg_pack:deadman_chamber', 'rpg_pack:fan_the_hammer', 'rpg_pack:dragons_breath', 'rpg_pack:concussion_slug', 'rpg_pack:overheat_spool', 'rpg_pack:suppressing_fire', 'rpg_pack:cluster_warhead', 'rpg_pack:bunker_buster', 'rpg_pack:phantom_salvo'];",
            f"{m.group(1)}  let c = 0;",
            f"{m.group(1)}  for (let i = 0; i < ids.length; i++) {{ if (getHeldMaxEnch(player, ids[i]) > 0) c++; }}",
            f"{m.group(1)}  return c;",
            f"{m.group(1)}}}",
            f"{m.group(1)}function tryProcessGunShot(shooter, entOpt, cancelEventOpt) {{",
            f"{m.group(1)}  if (shooter == null || shooter.level == null || shooter.level.clientSide) return false;",
            f"{m.group(1)}  let uid = String(shooter.uuid);",
            f"{m.group(1)}  let now = enchGameTick(shooter.level);",
            f"{m.group(1)}  let seekerLvl = getHeldMaxEnch(shooter, 'rpg_pack:seeker_rounds');",
            f"{m.group(1)}  let phaseLvl = getHeldMaxEnch(shooter, 'rpg_pack:phase_rounds');",
            f"{m.group(1)}  let pvpGunRelicCount = countActiveGunOffRelics(shooter);"
        ]),
        "function countActiveGunOffRelics(player)"
    )

    txt = apply_regex(
        txt,
        "Gate Railgun Sight hitscan on 3-gun-relic PvP cap",
        r"(^[ \t]*)if \(hitPick != null\) \{\r?\n"
        r"[ \t]*_hitscanShotCd\[uid\] = now;\r?\n"
        r"[ \t]*executeHitscanGunStrike\(shooter, entOpt, hitPick\.ent, hitPick\.trace, hitPick\.dist, seekerLvl, false, cancelEventOpt\);\r?\n"
        r"[ \t]*return true;\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}if (hitPick != null) {{",
            f"{m.group(1)}  if (hitPick.ent.isPlayer() && pvpGunRelicCount > 3) {{ // [v24.31.2]",
            f"{m.group(1)}    enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);",
            f"{m.group(1)}  }} else {{",
            f"{m.group(1)}    _hitscanShotCd[uid] = now;",
            f"{m.group(1)}    executeHitscanGunStrike(shooter, entOpt, hitPick.ent, hitPick.trace, hitPick.dist, seekerLvl, false, cancelEventOpt);",
            f"{m.group(1)}    return true;",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}}"
        ]),
        "hitPick.ent.isPlayer() && pvpGunRelicCount > 3"
    )

    txt = apply_regex(
        txt,
        "Gate Phase Rounds wallbang hitscan on 3-gun-relic PvP cap",
        r"(^[ \t]*)if \(wpPick != null\) \{\r?\n"
        r"[ \t]*_hitscanShotCd\[uid\] = now;\r?\n"
        r"[ \t]*executeHitscanGunStrike\(shooter, entOpt, wpPick\.ent, wpPick\.trace, wpPick\.dist, 0, true, cancelEventOpt\);\r?\n"
        r"[ \t]*return true;\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}if (wpPick != null) {{",
            f"{m.group(1)}  if (wpPick.ent.isPlayer() && pvpGunRelicCount > 3) {{ // [v24.31.2]",
            f"{m.group(1)}    enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);",
            f"{m.group(1)}  }} else {{",
            f"{m.group(1)}    _hitscanShotCd[uid] = now;",
            f"{m.group(1)}    executeHitscanGunStrike(shooter, entOpt, wpPick.ent, wpPick.trace, wpPick.dist, 0, true, cancelEventOpt);",
            f"{m.group(1)}    return true;",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}}"
        ]),
        "wpPick.ent.isPlayer() && pvpGunRelicCount > 3"
    )

    # 6b. Compute PvP 3-offensive-gun-relic cap at top of isRangedHit
    txt = apply_regex(
        txt,
        "Compute PvP 3-offensive-gun-relic cap at top of isRangedHit",
        r"(^[ \t]*)if \(isRangedHit\) \{\r?\n"
        r"[ \t]*let baLvl = getHeldMaxEnch\(attacker, 'rpg_pack:ballistic_accelerator'\);",
        lambda m: nl.join([
            f"{m.group(1)}if (isRangedHit) {{",
            f"{m.group(1)}  let gunOffRelicLimitOk = true; // [v24.31.2 Note 1]",
            f"{m.group(1)}  if (isGunProjHit && target.isPlayer()) {{",
            f"{m.group(1)}    let activeGunOff = countActiveGunOffRelics(attacker);",
            f"{m.group(1)}    if (activeGunOff > 3) {{ gunOffRelicLimitOk = false; enchProcMsg(attacker, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + activeGunOff + ')!', 35); }}",
            f"{m.group(1)}  }}",
            f"{m.group(1)}  let isGunRelicSilenced = isHexSilenced || (isGunProjHit && !gunOffRelicLimitOk);",
            f"{m.group(1)}  let baLvl = getHeldMaxEnch(attacker, 'rpg_pack:ballistic_accelerator');"
        ]),
        "let isGunRelicSilenced = isHexSilenced || (isGunProjHit && !gunOffRelicLimitOk);"
    )

    txt = apply_regex(
        txt,
        "Enforce 3-gun-relic cap on Phantom Salvo",
        r"(^[ \t]*)let salvoLvl = !isHexSilenced \? getHeldMaxEnch\(attacker, 'rpg_pack:phantom_salvo'\) : 0;",
        lambda m: f"{m.group(1)}let salvoLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_salvo') : 0; // [v24.31.2]",
        "!isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_salvo')"
    )
    txt = apply_regex(
        txt,
        "Enforce 3-gun-relic cap on Apex Railcharge",
        r"(^[ \t]*)let railLvl = !isHexSilenced \? getHeldMaxEnch\(attacker, 'rpg_pack:apex_railcharge'\) : 0;",
        lambda m: f"{m.group(1)}let railLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:apex_railcharge') : 0; // [v24.31.2]",
        "!isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:apex_railcharge')"
    )
    txt = apply_regex(
        txt,
        "Enforce 3-gun-relic cap on Ricochet Slug",
        r"(^[ \t]*)let ricLvl = \(isGunProjHit && !isHexSilenced\) \? getHeldMaxEnch\(attacker, 'rpg_pack:ricochet_slug'\) : 0;",
        lambda m: f"{m.group(1)}let ricLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:ricochet_slug') : 0; // [v24.31.2]",
        "isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:ricochet_slug')"
    )
    txt = apply_regex(
        txt,
        "Enforce 3-gun-relic cap on Deadman's Chamber",
        r"(^[ \t]*)let dmLvl = \(isGunProjHit && !isHexSilenced\) \? getHeldMaxEnch\(attacker, 'rpg_pack:deadman_chamber'\) : 0;",
        lambda m: f"{m.group(1)}let dmLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:deadman_chamber') : 0; // [v24.31.2]",
        "isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:deadman_chamber')"
    )
    txt = apply_regex(
        txt,
        "Enforce 3-gun-relic cap on v21.0 gun weapon relics",
        r"(^[ \t]*)// --- PISTOL / REVOLVER \(OUTLAW\): Fan the Hammer",
        lambda m: f"{m.group(1)}if (gunOffRelicLimitOk) {{ // [v24.31.2] Weapon-only gun relic cap gate{nl}{m.group(1)}// --- PISTOL / REVOLVER (OUTLAW): Fan the Hammer",
        "Weapon-only gun relic cap gate"
    )
    txt = apply_regex(
        txt,
        "Close weapon-only gun relic cap gate before wallbang section",
        r"(^[ \t]*)\}\r?\n(?:[ \t]*\r?\n)*([ \t]*)// \[v21\.0\] BUFFED MANUAL WALLBANG",
        lambda m: f"{m.group(1)}}}{nl}{m.group(1)}}} // [v24.31.2] end gunOffRelicLimitOk{nl}{nl}{m.group(2)}// [v21.0] BUFFED MANUAL WALLBANG",
        "end gunOffRelicLimitOk"
    )

    # 7. Silence Hex respects CC Resolve & arms 5s CC Resolve when it ends!
    txt = apply_regex(
        txt,
        "Silence Hex respects & arms 5s CC Resolve in PvP",
        r"(^[ \t]*)if \(target\.isPlayer\(\)\) \{\r?\n"
        r"[ \t]*let tuidH = String\(target\.uuid\);\r?\n"
        r"[ \t]*_hexSilencedUntil\[tuidH\] = now \+ 60;\r?\n"
        r"[ \t]*delete _seekerScopeLocks\[tuidH\];\r?\n"
        r"[ \t]*enchProcMsg\(target, '§5\[Hex Silenced!\] Your Railgun Sight & Boss Relics are jammed for 3s!', 15\);\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}if (target.isPlayer()) {{ // [v24.31.2] CC Resolve integration",
            f"{m.group(1)}  if (typeof RpgBridge.isCcResolved === 'function' && RpgBridge.isCcResolved(target, now)) {{",
            f"{m.group(1)}    enchProcMsg(target, '§b[CC Resolve] Resisted Silence Hex!', 15);",
            f"{m.group(1)}  }} else {{",
            f"{m.group(1)}    let tuidH = String(target.uuid);",
            f"{m.group(1)}    _hexSilencedUntil[tuidH] = now + 60;",
            f"{m.group(1)}    delete _seekerScopeLocks[tuidH];",
            f"{m.group(1)}    if (typeof RpgBridge.trackMajorCcEnd === 'function') RpgBridge.trackMajorCcEnd(target, now + 60);",
            f"{m.group(1)}    enchProcMsg(target, '§5[Hex Silenced!] Your Railgun Sight & Boss Relics are jammed for 3s!', 15);",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}}"
        ]),
        "RpgBridge.isCcResolved(target, now)"
    )

    # 8. Guard Sniper Exhaustion self-debuff so 09 never cuts it or grants free CC Resolve!
    txt = apply_regex(
        txt,
        "Guard Sniper Exhaustion (spell-cast) as self-debuff",
        r"(^[ \t]*)player\.potionEffects\.add\('minecraft:slowness', 55, 1\);\r?\n"
        r"[ \t]*player\.potionEffects\.add\('minecraft:weakness', 55, 0\);",
        lambda m: nl.join([
            f"{m.group(1)}RpgBridge.inSelfDebuff = true; // [v24.31.2]",
            f"{m.group(1)}try {{ player.potionEffects.add('minecraft:slowness', 55, 1); player.potionEffects.add('minecraft:weakness', 55, 0); }} finally {{ RpgBridge.inSelfDebuff = false; }}"
        ]),
        "RpgBridge.inSelfDebuff = true; // [v24.31.2]"
    )
    txt = apply_regex(
        txt,
        "Guard Sniper Exhaustion (displacement) as self-debuff",
        r"(^[ \t]*)p\.potionEffects\.add\('minecraft:slowness', 55, 1\);\r?\n"
        r"[ \t]*p\.potionEffects\.add\('minecraft:weakness', 55, 0\);",
        lambda m: nl.join([
            f"{m.group(1)}RpgBridge.inSelfDebuff = true; // [v24.31.2-disp]",
            f"{m.group(1)}try {{ p.potionEffects.add('minecraft:slowness', 55, 1); p.potionEffects.add('minecraft:weakness', 55, 0); }} finally {{ RpgBridge.inSelfDebuff = false; }}"
        ]),
        "RpgBridge.inSelfDebuff = true; // [v24.31.2-disp]"
    )

    # 9. Delegate BOTH PvP burst cap AND PvP Blood Pact guard to 09_pvp_ruleset.js
    txt = apply_regex(
        txt,
        "Delegate PvP burst cap + PvP Blood Pact guard to 09_pvp_ruleset.js",
        r"(^[ \t]*)// --- TIGHTENED PVP vs PVE GLOBAL BALANCE[^\r\n]*\r?\n"
        r"[ \t]*if \(target\.isPlayer\(\) && auid !== String\(target\.uuid\)\) \{\r?\n"
        r"([\s\S]*?)"
        r"([ \t]*)\} else if \(!target\.isPlayer\(\)\) \{\r?\n"
        r"[ \t]*amount = applyFinalBossSoftCap\(target, amount, auid, now\);\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*if \(target\.isPlayer\(\)\) \{\r?\n"
        r"[ \t]*amount = applyBloodPactGuard\(target, amount, now\);\r?\n"
        r"[ \t]*if \(amount < 0\.0\) \{ event\.setCanceled\(true\); return; \}\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}// --- TIGHTENED PVP vs PVE GLOBAL BALANCE (delegated to 09_pvp_ruleset.js when loaded) ---",
            f"{m.group(1)}let isPvpHandledBy09 = Boolean(RpgBridge.pvpRulesetV29) && target.isPlayer() && auid !== String(target.uuid); // [v24.31.2]",
            f"{m.group(1)}if (target.isPlayer() && auid !== String(target.uuid) && !isPvpHandledBy09) {{",
            m.group(2).rstrip('\r\n'),
            f"{m.group(3)}}} else if (!target.isPlayer()) {{",
            f"{m.group(3)}  amount = applyFinalBossSoftCap(target, amount, auid, now);",
            f"{m.group(3)}}}",
            f"{m.group(3)}if (target.isPlayer() && !isPvpHandledBy09) {{",
            f"{m.group(3)}  amount = applyBloodPactGuard(target, amount, now);",
            f"{m.group(3)}  if (amount < 0.0) {{ event.setCanceled(true); return; }}",
            f"{m.group(3)}}}"
        ]),
        "let isPvpHandledBy09 = Boolean(RpgBridge.pvpRulesetV29)"
    )

    # 10. Expose Blood Pact, Mobility CD Reset & Stealth Break on RpgBridge for 09
    txt = apply_regex(
        txt,
        "Expose Blood Pact, Mobility CD Reset & Stealth Break on RpgBridge for 09",
        r"(^[ \t]*)RpgBridge\.playFxSound = playFxSound;",
        lambda m: nl.join([
            f"{m.group(1)}RpgBridge.playFxSound = playFxSound;",
            f"{m.group(1)}RpgBridge.pvpRulesetV29 = false; // [v24.31.2] Reset before 09 loads (auto-restores 07 fallback if 09 is removed)",
            f"{m.group(1)}RpgBridge.applyBloodPactGuard = function(target, amount, now) {{ return applyBloodPactGuard(target, amount, now); }}; // [v24.31.2]",
            f"{m.group(1)}RpgBridge.breakGhillieStealth = function(player, now) {{",
            f"{m.group(1)}  if (player == null) return;",
            f"{m.group(1)}  let uid = String(player.uuid);",
            f"{m.group(1)}  let rec = _enchGhillieState[uid];",
            f"{m.group(1)}  if (rec && rec.cloaked) {{",
            f"{m.group(1)}    rec.cloaked = false; rec.lockUntil = now + 60; rec.crouchTicks = 0;",
            f"{m.group(1)}    removeMobEffectSafe(player, 'minecraft:invisibility');",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}};",
            f"{m.group(1)}RpgBridge.resetMobilityRelicCds = function(player) {{",
            f"{m.group(1)}  if (player == null) return;",
            f"{m.group(1)}  let uid = String(player.uuid);",
            f"{m.group(1)}  delete _enchWarlordLeapCd[uid]; delete _enchShadowLungeCd[uid]; delete _enchVanguardChargeCd[uid];",
            f"{m.group(1)}  delete _enchRiftBlinkCd[uid]; delete _enchGaleDashCd[uid]; delete _enchOutlawRollCd[uid];",
            f"{m.group(1)}  delete _enchThrusterCd[uid]; delete _sniperExhaustCd[uid]; delete _lastSniperShotTick[uid];",
            f"{m.group(1)}}};"
        ]),
        "RpgBridge.breakGhillieStealth"
    )

    verify_js_balance(txt, F07)
    with open(F07, "w", encoding="utf-8", newline="") as f:
        f.write(txt)
    print("  [VERIFY] 07_enchants_and_durability.js passed JS balance check.")


def patch_08():
    print("\nPatching 08_masks_and_antifarm.js...")
    with open(F08, "r", encoding="utf-8", newline="") as f:
        txt = f.read()
    backup(F08)
    nl = "\r\n" if "\r\n" in txt else "\n"

    # 1. Separate real SPAWNER/TRIAL_SPAWNER from cheese spawns (SPAWN_EGG/DISPENSER/BREEDING/REINFORCEMENT)
    txt = apply_regex(
        txt,
        "Separate SPAWNER/TRIAL_SPAWNER vs cheese spawns in FinalizeSpawnEvent",
        r"(^[ \t]*)if \(st === 'SPAWNER' \|\| st === 'TRIAL_SPAWNER' \|\| st === 'SPAWN_EGG' \|\|\r?\n"
        r"[ \t]*st === 'DISPENSER' \|\| st === 'BREEDING' \|\| st === 'REINFORCEMENT'\) \{\r?\n"
        r"[ \t]*if \(!isBossEntity\(ent\)\) \{\r?\n"
        r"[ \t]*ent\.persistentData\.putBoolean\('rpg_spawner_mob', true\);\r?\n"
        r"[ \t]*\}\r?\n"
        r"[ \t]*\}",
        lambda m: nl.join([
            f"{m.group(1)}if (st === 'SPAWNER' || st === 'TRIAL_SPAWNER') {{ // [v24.31.2]",
            f"{m.group(1)}  if (!isBossEntity(ent)) {{",
            f"{m.group(1)}    ent.persistentData.putBoolean('rpg_spawner_mob', true);",
            f"{m.group(1)}    ent.persistentData.putBoolean('rpg_real_spawner', true);",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}} else if (st === 'SPAWN_EGG' || st === 'DISPENSER' || st === 'BREEDING' || st === 'REINFORCEMENT') {{",
            f"{m.group(1)}  if (!isBossEntity(ent)) {{",
            f"{m.group(1)}    ent.persistentData.putBoolean('rpg_spawner_mob', true);",
            f"{m.group(1)}    ent.persistentData.putBoolean('rpg_cheese_spawn', true);",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}}"
        ]),
        "ent.persistentData.putBoolean('rpg_real_spawner', true);"
    )

    # 2. Expose cram check, kill-box check, and Puffish XP helper on RpgBridge for 11_dungeon_structure_xp.js
    txt = apply_regex(
        txt,
        "Expose 08<->11 bridge helpers (cram, kill-box, Puffish XP award) on RpgBridge",
        r"(^[ \t]*)RpgBridge\.isFarmThrottled = function\(player, targetEntity, skipCounters\) \{",
        lambda m: nl.join([
            f"{m.group(1)}RpgBridge.dungeonXpV29 = false; // [v24.31.2] Reset before 11_dungeon_structure_xp.js loads",
            f"{m.group(1)}RpgBridge.antifarm08Patched = true;",
            f"{m.group(1)}RpgBridge.isMobCrammed = function(entity) {{",
            f"{m.group(1)}  if (entity == null || entity.isPlayer() || entity.level == null || isBossEntity(entity)) return false;",
            f"{m.group(1)}  try {{ if (entity.persistentData && entity.persistentData.getBoolean('rpg_farm_flagged')) return true; }} catch (e) {{}}",
            f"{m.group(1)}  let eid = String(entity.uuid);",
            f"{m.group(1)}  let now = maskGameTick(entity.level);",
            f"{m.group(1)}  let cached = _cramScanCache[eid];",
            f"{m.group(1)}  if (cached && (now - cached.tick) <= 10) return cached.crammed;",
            f"{m.group(1)}  try {{",
            f"{m.group(1)}    let box = new MaskAABB(Number(entity.x) - 2.0, Number(entity.y) - 2.0, Number(entity.z) - 2.0, Number(entity.x) + 2.0, Number(entity.y) + 2.0, Number(entity.z) + 2.0);",
            f"{m.group(1)}    let list = entity.level.getEntitiesOfClass(MaskLivingEntity, box);",
            f"{m.group(1)}    let sameType = 0, tid = String(entity.type);",
            f"{m.group(1)}    for (let i = 0; i < list.size(); i++) {{ let o = list.get(i); if (o != null && String(o.type) === tid) {{ sameType++; if (sameType >= 7) break; }} }}",
            f"{m.group(1)}    let crammed = sameType >= 7;",
            f"{m.group(1)}    _cramScanCache[eid] = {{ tick: now, crammed: crammed }};",
            f"{m.group(1)}    if (crammed) {{ entity.persistentData.putBoolean('rpg_farm_flagged', true); return true; }}",
            f"{m.group(1)}  }} catch (e2) {{}}",
            f"{m.group(1)}  return false;",
            f"{m.group(1)}}};",
            f"{m.group(1)}RpgBridge.isStationaryKillBox = function(player, skipCounters) {{",
            f"{m.group(1)}  if (player == null || player.level == null) return false;",
            f"{m.group(1)}  let now = maskGameTick(player.level), puid = String(player.uuid);",
            f"{m.group(1)}  try {{",
            f"{m.group(1)}    let cx = Number(player.x) || 0, cz = Number(player.z) || 0, cyaw = (typeof player.getYRot === 'function' ? (Number(player.getYRot()) || 0) : 0);",
            f"{m.group(1)}    let kb = _killBoxTracker[puid];",
            f"{m.group(1)}    if (kb) {{",
            f"{m.group(1)}      let moved = Math.sqrt((cx - kb.x) * (cx - kb.x) + (cz - kb.z) * (cz - kb.z));",
            f"{m.group(1)}      if (moved < 2.0) {{",
            f"{m.group(1)}        if (!skipCounters) kb.kills++;",
            f"{m.group(1)}        if (kb.kills >= 5) {{ warnAntiFarmOnce(player, now, 'Stationary kill-box detected — explore & move to keep earning Skill XP!'); return true; }}",
            f"{m.group(1)}      }} else if (!skipCounters) {{ kb.x = cx; kb.z = cz; kb.yaw = cyaw; kb.kills = 1; }}",
            f"{m.group(1)}    }} else if (!skipCounters) {{ _killBoxTracker[puid] = {{ x: cx, z: cz, yaw: cyaw, kills: 1 }}; }}",
            f"{m.group(1)}  }} catch (e) {{}}",
            f"{m.group(1)}  return false;",
            f"{m.group(1)}}};",
            f"{m.group(1)}RpgBridge.awardSkillTreeXp = function(player, coreXp, classXp, focusXp) {{",
            f"{m.group(1)}  if (player == null || player.level == null || player.level.server == null) return;",
            f"{m.group(1)}  let uname = maskPlayerName(player);",
            f"{m.group(1)}  if (!uname) return;",
            f"{m.group(1)}  let srv = player.level.server;",
            f"{m.group(1)}  if (coreXp > 0) srv.runCommandSilent(`puffish_skills experience add ${{uname}} rpg_pack:core_stats ${{coreXp}}`);",
            f"{m.group(1)}  if (classXp > 0) srv.runCommandSilent(`puffish_skills experience add ${{uname}} rpg_pack:class_mastery ${{classXp}}`);",
            f"{m.group(1)}  if (focusXp > 0) {{",
            f"{m.group(1)}    let pTags = player.tags;",
            f"{m.group(1)}    for (let f = 0; f < ANTIFARM_OATH_FOCUS.length; f++) {{",
            f"{m.group(1)}      let pair = ANTIFARM_OATH_FOCUS[f]; let oathTag = pair[0], fCat = pair[1];",
            f"{m.group(1)}      if (pTags.contains(oathTag)) {{ srv.runCommandSilent(`puffish_skills experience add ${{uname}} rpg_pack:${{fCat}} ${{focusXp}}`); break; }}",
            f"{m.group(1)}    }}",
            f"{m.group(1)}  }}",
            f"{m.group(1)}}};",
            f"{m.group(1)}RpgBridge.isFarmThrottled = function(player, targetEntity, skipCounters) {{"
        ]),
        "RpgBridge.antifarm08Patched = true;"
    )

    # 3. Route mob Skill XP evaluation through 11_dungeon_structure_xp.js when loaded (falls back cleanly if 11 removed!)
    txt = apply_regex(
        txt,
        "Apply Dungeon Structure XP multiplier & anti-abuse spawner budget in 08 EntityEvents.death",
        r"(^[ \t]*)if \(typeof RpgBridge\.isFarmThrottled === 'function' && RpgBridge\.isFarmThrottled\(killer, entity, false\)\) return;\r?\n"
        r"\r?\n"
        r"[ \t]*// Increment 48x48 region & global caps \(regular mobs < 80 HP only — Dungeon Elites stay uncapped!\)\r?\n"
        r"[ \t]*let puid = String\(killer\.uuid\);\r?\n"
        r"[ \t]*let maxHp = Math\.min\(149\.0, Math\.max\(12\.0, Number\(entity\.maxHealth\) \|\| 20\.0\)\);\r?\n"
        r"[ \t]*if \(maxHp < 80\.0\) \{\r?\n"
        r"([\s\S]*?)"
        r"([ \t]*)\}\r?\n"
        r"\r?\n"
        r"[ \t]*// Balanced True-Grind Mob XP scaling by Mob Max HP[^\r\n]*\r?\n"
        r"[ \t]*let coreXp = Math\.max\(6, Math\.round\(4 \+ maxHp \* 0\.30\)\);\r?\n"
        r"[ \t]*let classXp = Math\.max\(5, Math\.round\(coreXp \* 0\.82\)\);\r?\n"
        r"[ \t]*let focusXp = Math\.max\(6, Math\.round\(coreXp \* 0\.95\)\);",
        lambda m: nl.join([
            f"{m.group(1)}let dngEval = null; // [v24.31.2] Dungeon Structure Skill XP + Anti-Abuse Spawner Budget",
            f"{m.group(1)}if (RpgBridge.dungeonXpV29 && typeof RpgBridge.evaluateDungeonMobXp === 'function') {{",
            f"{m.group(1)}  dngEval = RpgBridge.evaluateDungeonMobXp(killer, entity, now);",
            f"{m.group(1)}  if (!dngEval || !dngEval.allowed) return;",
            f"{m.group(1)}}} else {{",
            f"{m.group(1)}  if (typeof RpgBridge.isFarmThrottled === 'function' && RpgBridge.isFarmThrottled(killer, entity, false)) return;",
            f"{m.group(1)}}}",
            f"{m.group(1)}let xpMult = (dngEval && dngEval.mult) ? Number(dngEval.mult) : 1.0;",
            f"{m.group(1)}let isDngSpawnerKill = Boolean(dngEval && dngEval.isDungeonSpawner);",
            f"{m.group(1)}let puid = String(killer.uuid);",
            f"{m.group(1)}let maxHp = Math.min(149.0, Math.max(12.0, Number(entity.maxHealth) || 20.0));",
            f"{m.group(1)}if (maxHp < 80.0 && !isDngSpawnerKill) {{",
            m.group(2).rstrip('\r\n'),
            f"{m.group(3)}}}",
            f"{m.group(1)}let coreXp = Math.max(6, Math.round((4 + maxHp * 0.30) * xpMult));",
            f"{m.group(1)}let classXp = Math.max(5, Math.round(coreXp * 0.82));",
            f"{m.group(1)}let focusXp = Math.max(6, Math.round(coreXp * 0.95));"
        ]),
        "RpgBridge.evaluateDungeonMobXp(killer, entity, now)"
    )

    verify_js_balance(txt, F08)
    with open(F08, "w", encoding="utf-8", newline="") as f:
        f.write(txt)
    print("  [VERIFY] 08_masks_and_antifarm.js passed JS balance check.")



# ============================================================================
# FTB QUESTS 1.21.1 SNBT PARSER, UPDATER & STRICT VALIDATOR
# ============================================================================
def snbt_escape(s):
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\r", "").replace("\n", "\\n")

def format_snbt_entry(key, val, nl):
    if isinstance(val, list):
        if len(val) == 0:
            return f'\t{key}: [ ]'
        lines = [f'\t{key}: [']
        for item in val:
            lines.append(f'\t\t"{snbt_escape(str(item))}"')
        lines.append('\t]')
        return nl.join(lines)
    return f'\t{key}: "{snbt_escape(str(val))}"'

def verify_snbt_syntax(code, filename, check_top_dupes=False):
    n = len(code)
    i = 0
    line = 1
    stack = []
    pairs = {'}': '{', ']': '['}
    in_str = None
    top_keys = set()

    # Pass 1: Strict bracket + single/double-quoted string balance check
    while i < n:
        ch = code[i]
        if ch == '\n':
            if in_str is not None:
                raise RuntimeError(f"SNBT syntax error in {filename} at line {line}: unclosed string before newline")
            line += 1
            i += 1
            continue
        if in_str is not None:
            if ch == '\\':
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch == '/' and i + 1 < n and code[i + 1] == '/':
            while i < n and code[i] != '\n': i += 1
            continue
        if ch == '#':
            while i < n and code[i] != '\n': i += 1
            continue
        if ch in ('"', "'"):
            in_str = ch
            i += 1
            continue
        if ch in '{[':
            stack.append((ch, line))
        elif ch in '}]':
            if not stack or stack[-1][0] != pairs[ch]:
                raise RuntimeError(f"SNBT syntax error in {filename} at line {line}: unexpected '{ch}'")
            stack.pop()
        i += 1
    if in_str is not None:
        raise RuntimeError(f"SNBT syntax error in {filename}: unclosed string at EOF")
    if stack:
        raise RuntimeError(f"SNBT syntax error in {filename}: unclosed '{stack[-1][0]}' from line {stack[-1][1]}")

    # Pass 2: Top-level entry scanner + duplicate key check (for lang en_us.snbt)
    if check_top_dupes:
        entries = parse_snbt_top_entries(code, filename)
        for key, _, _ in entries:
            if key in top_keys:
                raise RuntimeError(f"SNBT duplicate key in {filename}: '{key}'")
            top_keys.add(key)

def parse_snbt_top_entries(code, filename):
    """Return list of (key, start_idx, end_idx) for every top-level entry inside outer { ... }."""
    n = len(code)
    i = 0
    while i < n and code[i] != '{':
        i += 1
    if i >= n:
        raise RuntimeError(f"SNBT error in {filename}: missing opening '{{'")
    i += 1
    entries = []

    def skip_ws(idx):
        while idx < n:
            c = code[idx]
            if c in ' \t\r\n,':
                idx += 1; continue
            if c == '/' and idx + 1 < n and code[idx + 1] == '/':
                while idx < n and code[idx] != '\n': idx += 1
                continue
            if c == '#':
                while idx < n and code[idx] != '\n': idx += 1
                continue
            break
        return idx

    while True:
        i = skip_ws(i)
        if i >= n:
            raise RuntimeError(f"SNBT error in {filename}: missing closing '}}'")
        if code[i] == '}':
            break
        line_start = i
        while line_start > 0 and code[line_start - 1] in ' \t':
            line_start -= 1
        # Parse key (double-quoted, single-quoted, or unquoted up to ':')
        if code[i] in ('"', "'"):
            q = code[i]
            i += 1
            k_start = i
            while i < n and code[i] != q:
                if code[i] == '\\': i += 2
                else: i += 1
            key = code[k_start:i]
            i += 1
        else:
            k_start = i
            while i < n and code[i] not in ': \t\r\n':
                i += 1
            key = code[k_start:i]
        i = skip_ws(i)
        if i >= n or code[i] != ':':
            raise RuntimeError(f"SNBT error in {filename}: expected ':' after key '{key}'")
        i += 1
        i = skip_ws(i)
        if i >= n:
            raise RuntimeError(f"SNBT error in {filename}: missing value for key '{key}'")
        # Parse value (single/double-quoted string, list, compound, or primitive)
        ch = code[i]
        if ch in ('"', "'"):
            q = ch
            i += 1
            while i < n:
                if code[i] == '\\': i += 2
                elif code[i] == q: i += 1; break
                else: i += 1
        elif ch in '[{':
            depth = 0
            in_s = None
            while i < n:
                c = code[i]
                if in_s is not None:
                    if c == '\\': i += 2; continue
                    if c == in_s: in_s = None
                    i += 1; continue
                if c in ('"', "'"): in_s = c
                elif c in '[{': depth += 1
                elif c in ']}':
                    depth -= 1
                    if depth == 0:
                        i += 1
                        break
                i += 1
        else:
            while i < n and code[i] not in '\r\n,}':
                i += 1
        val_end = i
        entries.append((key, line_start, val_end))
    return entries

def patch_quests():
    print("\nUpdating & validating FTB Quests (v24.31.2)...")
    if os.path.exists(QUEST_CHAPTER):
        with open(QUEST_CHAPTER, "r", encoding="utf-8") as f:
            ch_txt = f.read()
        verify_snbt_syntax(ch_txt, QUEST_CHAPTER, check_top_dupes=False)
        if "images: [ ]" not in ch_txt:
            raise RuntimeError(f"{QUEST_CHAPTER} must have empty images: [ ] (no purple/black tiles!)")
        print("  [VERIFY] pvp_boss_rng_and_dungeons.snbt passed SNBT syntax & zero-broken-image check.")
    else:
        print("  [WARNING] Missing config/ftbquests/quests/chapters/pvp_boss_rng_and_dungeons.snbt!")

    if os.path.exists(QUEST_THEME):
        with open(QUEST_THEME, "r", encoding="utf-8") as f:
            th_txt = f.read()
        bad_pngs = [p for p in re.findall(r'[a-z0-9_.-]+:[a-z0-9_/.-]+\.png', th_txt.lower()) if not p.startswith(('ftblibrary:', 'ftbquests:', 'minecraft:'))]
        if bad_pngs:
            raise RuntimeError(f"ftb_quests_theme.txt references non-builtin texture(s) that could show purple/black tiles: {bad_pngs}")
        print("  [VERIFY] ftb_quests_theme.txt verified (official FTB Library dark theme — zero missing textures).")

    if not os.path.exists(QUEST_UPDATES_JSON):
        print(f"  [WARNING] {QUEST_UPDATES_JSON} not found; skipping en_us.snbt auto-update.")
        return

    with open(QUEST_UPDATES_JSON, "r", encoding="utf-8") as f:
        payload = json.load(f)

    replace_if_exists = payload.get("replace_if_exists", {})
    upsert_map = payload.get("upsert", {})

    os.makedirs(os.path.dirname(QUEST_LANG), exist_ok=True)
    if os.path.exists(QUEST_LANG):
        with open(QUEST_LANG, "r", encoding="utf-8", newline="") as f:
            txt = f.read()
        backup(QUEST_LANG)
    else:
        txt = "{\n}\n"

    nl = "\r\n" if "\r\n" in txt else "\n"
    entries = parse_snbt_top_entries(txt, QUEST_LANG)
    existing_keys = {k for k, _, _ in entries}

    # Build replacement spans (replace in reverse index order so offsets stay exact!)
    edits = []
    replaced_stale = 0
    updated_new = 0
    for key, start_i, end_i in entries:
        if key in replace_if_exists:
            edits.append((start_i, end_i, format_snbt_entry(key, replace_if_exists[key], nl)))
            replaced_stale += 1
        elif key in upsert_map:
            edits.append((start_i, end_i, format_snbt_entry(key, upsert_map[key], nl)))
            updated_new += 1

    for start_i, end_i, new_seg in sorted(edits, key=lambda x: x[0], reverse=True):
        txt = txt[:start_i] + new_seg + txt[end_i:]

    # Append missing upsert keys cleanly before the final closing '}'
    to_append = [k for k in upsert_map.keys() if k not in existing_keys]
    if to_append:
        close_idx = txt.rfind("}")
        if close_idx < 0:
            raise RuntimeError(f"SNBT error in {QUEST_LANG}: missing closing '}}'")
        prefix = txt[:close_idx]
        suffix = txt[close_idx:]
        if not prefix.endswith("\n"):
            prefix += nl
        block = nl.join(format_snbt_entry(k, upsert_map[k], nl) for k in to_append) + nl
        txt = prefix + block + suffix

    verify_snbt_syntax(txt, QUEST_LANG, check_top_dupes=True)
    with open(QUEST_LANG, "w", encoding="utf-8", newline="") as f:
        f.write(txt)
    print(f"  [OK]     en_us.snbt updated (stale updated={replaced_stale}, new added={len(to_append)}, new refreshed={updated_new}).")
    print("  [VERIFY] en_us.snbt passed strict SNBT syntax & zero-duplicate-key check.")

def main():
    if not os.path.exists(F01) or not os.path.exists(F02) or not os.path.exists(F07) or not os.path.exists(F08):
        raise SystemExit("ERROR: Run this script from your Modpackserver root folder (the folder containing kubejs/).")
    if os.path.exists(F10_OLD):
        dis = F10_OLD + ".disabled.bak"
        shutil.move(F10_OLD, dis)
        print(f"  [CLEANUP] Disabled old 10_rng_relic_drops.js -> {dis} (all Relics stay craftable!)")
    patch_01()
    patch_02()
    patch_07()
    patch_08()
    patch_quests()
    all_ok = True
    for fp, label in [(F09, "09_pvp_ruleset.js"), (F10, "10_rng_boss_materials.js"), (F11, "11_dungeon_structure_xp.js")]:
        if os.path.exists(fp):
            with open(fp, "r", encoding="utf-8") as f:
                verify_js_balance(f.read(), fp)
            print(f"[VERIFY] {label} passed JS balance check.")
        else:
            all_ok = False
            print(f"[WARNING] Missing kubejs/server_scripts/{label}!")
    if all_ok:
        print("[DONE] All v24.31.2 Note 1 PvP + Harder Boss RNG + Dungeon Structure XP patches applied cleanly! Restart (or /reload), then run /packcheck, /pvpcheck, /bosscheck, and /dungeoncheck.")

if __name__ == "__main__":
    main()
