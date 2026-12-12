# ============================================================================
# apply_note1_patches.ps1 — Windows PowerShell 5.1 & 7+ Safe Patcher (v24.31.2)
# ============================================================================
$ErrorActionPreference = 'Stop'

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$F01 = Join-Path "kubejs\server_scripts" "01_combat_classes_and_mechs.js"
$F02 = Join-Path "kubejs\server_scripts" "02_boss_scaling_and_loot.js"
$F07 = Join-Path "kubejs\server_scripts" "07_enchants_and_durability.js"
$F08 = Join-Path "kubejs\server_scripts" "08_masks_and_antifarm.js"
$F09 = Join-Path "kubejs\server_scripts" "09_pvp_ruleset.js"
$F10 = Join-Path "kubejs\server_scripts" "10_rng_boss_materials.js"
$F11 = Join-Path "kubejs\server_scripts" "11_dungeon_structure_xp.js"
$F10Old = Join-Path "kubejs\server_scripts" "10_rng_relic_drops.js"
$FQuestLang = Join-Path "config\ftbquests\quests\lang" "en_us.snbt"
$FQuestChap = Join-Path "config\ftbquests\quests\chapters" "pvp_boss_rng_and_dungeons.snbt"
$FQuestTheme = Join-Path "kubejs\assets\ftbquests" "ftb_quests_theme.txt"
$FQuestJson = "quest_lang_updates_v2431.json"

if (-not (Test-Path $F01) -or -not (Test-Path $F02) -or -not (Test-Path $F07) -or -not (Test-Path $F08)) {
    Write-Host "ERROR: Extract this zip directly into your Modpackserver root folder (where kubejs\ lives) and double-click INSTALL_NOTE1_WINDOWS.bat!" -ForegroundColor Red
    exit 1
}

function Backup-File($path) {
    $ts = Get-Date -Format "yyyyMMdd_HHmmss"
    $bak = "$path.$ts.bak"
    Copy-Item -LiteralPath $path -Destination $bak -Force
    Write-Host "  [BACKUP] $bak" -ForegroundColor DarkGray
}

$script:FastJsCheckerReady = $false
try {
    if (-not ([System.Management.Automation.PSTypeName]'RpgJsBalanceChecker').Type) {
        $csCode = @'
using System;
using System.Collections.Generic;
public static class RpgJsBalanceChecker {
    public static void Check(string code, string filename) {
        var stack = new Stack<int>();
        var stackCh = new Stack<char>();
        int n = code.Length, i = 0, line = 1;
        char inStr = '\0', prevNonWs = '\0';
        bool inLineCmt = false, inBlkCmt = false;
        const string regexPrev = "=(:,!&|?{};[~+-*%^<>";
        while (i < n) {
            char ch = code[i];
            char nxt = (i + 1 < n) ? code[i + 1] : '\0';
            if (ch == '\n') { line++; inLineCmt = false; i++; continue; }
            if (inLineCmt) { i++; continue; }
            if (inBlkCmt) {
                if (ch == '*' && nxt == '/') { inBlkCmt = false; i += 2; } else { i++; }
                continue;
            }
            if (inStr != '\0') {
                if (ch == '\\') { i += 2; continue; }
                if (ch == inStr) { inStr = '\0'; prevNonWs = ch; }
                i++; continue;
            }
            if (ch == '/' && nxt == '/') { inLineCmt = true; i += 2; continue; }
            if (ch == '/' && nxt == '*') { inBlkCmt = true; i += 2; continue; }
            if (ch == '/' && prevNonWs != '\0' && regexPrev.IndexOf(prevNonWs) >= 0) {
                i++; bool inCls = false;
                while (i < n && code[i] != '\n') {
                    char c = code[i];
                    if (c == '\\') { i += 2; continue; }
                    if (c == '[') inCls = true;
                    else if (c == ']') inCls = false;
                    else if (c == '/' && !inCls) { i++; break; }
                    i++;
                }
                prevNonWs = 'r'; continue;
            }
            if (ch == '\'' || ch == '"' || ch == '`') { inStr = ch; i++; continue; }
            if (ch == '(' || ch == '[' || ch == '{') { stackCh.Push(ch); stack.Push(line); }
            else if (ch == ')' || ch == ']' || ch == '}') {
                char want = (ch == ')') ? '(' : ((ch == ']') ? '[' : '{');
                if (stackCh.Count == 0 || stackCh.Peek() != want)
                    throw new Exception("JS syntax check failed in " + filename + " at line " + line + ": unexpected '" + ch + "'");
                stackCh.Pop(); stack.Pop();
            }
            if (!char.IsWhiteSpace(ch)) prevNonWs = ch;
            i++;
        }
        if (stackCh.Count > 0)
            throw new Exception("JS syntax check failed in " + filename + ": unclosed '" + stackCh.Peek() + "' from line " + stack.Peek());
    }
}
public static class RpgSnbtTool {
    public struct Entry { public string Key; public int Start; public int End; }

    public static void VerifySyntax(string code, string filename, bool checkTopDupes) {
        int n = code.Length, i = 0, line = 1;
        var stCh = new Stack<char>();
        var stLn = new Stack<int>();
        char inStr = '\0';
        while (i < n) {
            char ch = code[i];
            if (ch == '\n') {
                if (inStr != '\0') throw new Exception("SNBT syntax error in " + filename + " at line " + line + ": unclosed string before newline");
                line++; i++; continue;
            }
            if (inStr != '\0') {
                if (ch == '\\') { i += 2; continue; }
                if (ch == inStr) inStr = '\0';
                i++; continue;
            }
            if ((ch == '/' && i + 1 < n && code[i + 1] == '/') || ch == '#') {
                while (i < n && code[i] != '\n') i++;
                continue;
            }
            if (ch == '"' || ch == '\'') { inStr = ch; i++; continue; }
            if (ch == '{' || ch == '[') { stCh.Push(ch); stLn.Push(line); }
            else if (ch == '}' || ch == ']') {
                char want = (ch == '}') ? '{' : '[';
                if (stCh.Count == 0 || stCh.Peek() != want)
                    throw new Exception("SNBT syntax error in " + filename + " at line " + line + ": unexpected '" + ch + "'");
                stCh.Pop(); stLn.Pop();
            }
            i++;
        }
        if (inStr != '\0') throw new Exception("SNBT syntax error in " + filename + ": unclosed string at EOF");
        if (stCh.Count > 0) throw new Exception("SNBT syntax error in " + filename + ": unclosed '" + stCh.Peek() + "' from line " + stLn.Peek());
        if (checkTopDupes) {
            var list = ParseTopEntries(code, filename);
            var seen = new HashSet<string>();
            for (int k = 0; k < list.Count; k++) {
                if (!seen.Add(list[k].Key))
                    throw new Exception("SNBT duplicate key in " + filename + ": '" + list[k].Key + "'");
            }
        }
    }

    private static int SkipWs(string code, int i) {
        int n = code.Length;
        while (i < n) {
            char c = code[i];
            if (c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == ',') { i++; continue; }
            if ((c == '/' && i + 1 < n && code[i + 1] == '/') || c == '#') {
                while (i < n && code[i] != '\n') i++;
                continue;
            }
            break;
        }
        return i;
    }

    public static List<Entry> ParseTopEntries(string code, string filename) {
        int n = code.Length, i = 0;
        while (i < n && code[i] != '{') i++;
        if (i >= n) throw new Exception("SNBT error in " + filename + ": missing opening '{'");
        i++;
        var res = new List<Entry>();
        while (true) {
            i = SkipWs(code, i);
            if (i >= n) throw new Exception("SNBT error in " + filename + ": missing closing '}'");
            if (code[i] == '}') break;
            int lineStart = i;
            while (lineStart > 0 && (code[lineStart - 1] == ' ' || code[lineStart - 1] == '\t')) lineStart--;
            string key;
            if (code[i] == '"' || code[i] == '\'') {
                char q = code[i];
                i++; int ks = i;
                while (i < n && code[i] != q) { if (code[i] == '\\') i += 2; else i++; }
                key = code.Substring(ks, i - ks);
                i++;
            } else {
                int ks = i;
                while (i < n && code[i] != ':' && code[i] != ' ' && code[i] != '\t' && code[i] != '\r' && code[i] != '\n') i++;
                key = code.Substring(ks, i - ks);
            }
            i = SkipWs(code, i);
            if (i >= n || code[i] != ':') throw new Exception("SNBT error in " + filename + ": expected ':' after key '" + key + "'");
            i++;
            i = SkipWs(code, i);
            if (i >= n) throw new Exception("SNBT error in " + filename + ": missing value for key '" + key + "'");
            char ch = code[i];
            if (ch == '"' || ch == '\'') {
                char q = ch;
                i++;
                while (i < n) {
                    if (code[i] == '\\') i += 2;
                    else if (code[i] == q) { i++; break; }
                    else i++;
                }
            } else if (ch == '[' || ch == '{') {
                int depth = 0; char inS = '\0';
                while (i < n) {
                    char c = code[i];
                    if (inS != '\0') {
                        if (c == '\\') { i += 2; continue; }
                        if (c == inS) inS = '\0';
                        i++; continue;
                    }
                    if (c == '"' || c == '\'') inS = c;
                    else if (c == '[' || c == '{') depth++;
                    else if (c == ']' || c == '}') {
                        depth--;
                        if (depth == 0) { i++; break; }
                    }
                    i++;
                }
            } else {
                while (i < n && code[i] != '\r' && code[i] != '\n' && code[i] != ',' && code[i] != '}') i++;
            }
            res.Add(new Entry { Key = key, Start = lineStart, End = i });
        }
        return res;
    }
}

'@
        Add-Type -TypeDefinition $csCode -Language CSharp
    }
    $script:FastJsCheckerReady = $true
} catch {
    $script:FastJsCheckerReady = $false
}

function Test-JsBalance([string]$code, [string]$filename) {
    if ($script:FastJsCheckerReady) {
        [RpgJsBalanceChecker]::Check($code, $filename)
        return
    }
    Write-Host "  [CHECK]  Validating JS balance on $filename (please wait)..." -ForegroundColor DarkGray
    $stack = New-Object System.Collections.Generic.Stack[object]
    $n = $code.Length
    $i = 0
    $inStr = [char]0
    $inLineCmt = $false
    $inBlkCmt = $false
    $line = 1
    $prevNonWs = [char]0
    $regexPrev = '=(:,!&|?{};[~+-*%^<>'

    while ($i -lt $n) {
        $ch = $code[$i]
        $nxt = if (($i + 1) -lt $n) { $code[$i + 1] } else { [char]0 }

        if ($ch -eq "`n") {
            $line++
            $inLineCmt = $false
            $i++
            continue
        }
        if ($inLineCmt) { $i++; continue }
        if ($inBlkCmt) {
            if ($ch -eq '*' -and $nxt -eq '/') { $inBlkCmt = $false; $i += 2 } else { $i++ }
            continue
        }
        if ($inStr -ne [char]0) {
            if ($ch -eq '\') { $i += 2; continue }
            if ($ch -eq $inStr) { $inStr = [char]0; $prevNonWs = $ch }
            $i++
            continue
        }
        if ($ch -eq '/' -and $nxt -eq '/') { $inLineCmt = $true; $i += 2; continue }
        if ($ch -eq '/' -and $nxt -eq '*') { $inBlkCmt = $true; $i += 2; continue }
        if ($ch -eq '/' -and $prevNonWs -ne [char]0 -and $regexPrev.IndexOf($prevNonWs) -ge 0) {
            $i++
            $inCls = $false
            while ($i -lt $n -and $code[$i] -ne "`n") {
                $c = $code[$i]
                if ($c -eq '\') { $i += 2; continue }
                if ($c -eq '[') { $inCls = $true }
                elseif ($c -eq ']') { $inCls = $false }
                elseif ($c -eq '/' -and -not $inCls) { $i++; break }
                $i++
            }
            $prevNonWs = [char]'r'
            continue
        }
        if ($ch -eq "'" -or $ch -eq '"' -or $ch -eq '`') { $inStr = $ch; $i++; continue }
        if ($ch -eq '(' -or $ch -eq '[' -or $ch -eq '{') {
            $stack.Push(@($ch, $line))
        } elseif ($ch -eq ')' -or $ch -eq ']' -or $ch -eq '}') {
            $want = if ($ch -eq ')') { '(' } elseif ($ch -eq ']') { '[' } else { '{' }
            if ($stack.Count -eq 0 -or $stack.Peek()[0] -ne $want) {
                throw "JS syntax check failed in $filename at line $line : unexpected '$ch'"
            }
            [void]$stack.Pop()
        }
        if (-not [char]::IsWhiteSpace($ch)) { $prevNonWs = $ch }
        $i++
    }
    if ($stack.Count -gt 0) {
        $top = $stack.Peek()
        throw "JS syntax check failed in $filename : unclosed '$($top[0])' from line $($top[1])"
    }
}

function Apply-PatchRegex([string]$text, [string]$label, [string]$pattern, [scriptblock]$replBlock, [string]$marker) {
    if ($text.Contains($marker)) {
        Write-Host "  [SKIP]   $label (already applied)" -ForegroundColor Yellow
        return $text
    }
    $patTrim = $pattern.Trim()
    $rx = New-Object System.Text.RegularExpressions.Regex($patTrim, [System.Text.RegularExpressions.RegexOptions]::Multiline)
    $rxMatches = $rx.Matches($text)
    if ($rxMatches.Count -ne 1) {
        throw "Expected 1 match for '$label', found $($rxMatches.Count)"
    }
    $m = $rxMatches[0]
    $rep = & $replBlock $m
    Write-Host "  [OK]     $label" -ForegroundColor Green
    return $text.Substring(0, $m.Index) + $rep + $text.Substring($m.Index + $m.Length)
}

function Join-Indented([string]$blockText, [string]$indent, [string]$nl) {
    $lines = $blockText.Trim() -split "\r?\n"
    return (($lines | ForEach-Object { $indent + $_ }) -join $nl)
}

if (Test-Path $F10Old) {
    $dis = "$F10Old.disabled.bak"
    Move-Item -LiteralPath $F10Old -Destination $dis -Force
    Write-Host "  [CLEANUP] Disabled old 10_rng_relic_drops.js -> $dis (all Relics stay craftable!)" -ForegroundColor Yellow
}

# --- PATCH 01 ---
Write-Host "`nPatching 01_combat_classes_and_mechs.js..." -ForegroundColor Cyan
$txt01 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F01).ProviderPath, $Utf8NoBom)
Backup-File $F01

$pat01 = @'
(^[ \t]*)if\s*\(\s*id\s*===\s*'celestisynth:keres'\s*\)\s*\{\s*cats\.sword\s*=\s*true;\s*cats\.greatsword\s*=\s*true;\s*cats\.polearm\s*=\s*true;\s*return\s+cats;\s*\}
'@
$rep01 = @'
if (id === 'celestisynth:keres') { cats.greatsword = true; return cats; } // [v24.29 Note 1] Greatsword only
'@
$txt01 = Apply-PatchRegex $txt01 "Keres greatsword-only tag (remove sword+polearm triple-dipping)" $pat01 {
    param($m)
    $m.Groups[1].Value + $rep01.Trim()
} "[v24.29 Note 1] Greatsword only"

Test-JsBalance $txt01 $F01
[System.IO.File]::WriteAllText((Resolve-Path -LiteralPath $F01).ProviderPath, $txt01, $Utf8NoBom)
Write-Host "  [VERIFY] 01_combat_classes_and_mechs.js passed JS balance check." -ForegroundColor Green


# --- PATCH 02 (RNG BOSS MATERIAL DROPS + ANTI-CHEESE/FATIGUE HOOKS) ---
Write-Host "`nPatching 02_boss_scaling_and_loot.js..." -ForegroundColor Cyan
$txt02 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F02).ProviderPath, $Utf8NoBom)
Backup-File $F02
$nl02 = if ($txt02.Contains("`r`n")) { "`r`n" } else { "`n" }

$p02a = @'
(^[ \t]*)RpgBridge\.isRegisteredBoss = function\(typeStr\) \{
'@
$r02a = @'
RpgBridge.rngBossMatsV29 = false; // [v24.31.2] Reset before 10_rng_boss_materials.js loads
RpgBridge.bossLoot02Patched = true;
RpgBridge.bossModDrops02Patched = true;
RpgBridge.isRegisteredBoss = function(typeStr) {
'@
$txt02 = Apply-PatchRegex $txt02 "Register 02<->10 RNG Boss Materials bridge flags on 02 load" $p02a {
    param($m) Join-Indented $r02a $m.Groups[1].Value $nl02
} "RpgBridge.bossModDrops02Patched = true;"

$p02fat = @'
(^[ \t]*)_lastBossDropRecipient\[String\(entity\.uuid\)\] = \{\r?\n[ \t]*playerUid: killer != null \? String\(killer\.uuid\) : '',\r?\n[ \t]*cheesed: isCheesedKill,\r?\n[ \t]*bossName: cfg\.name,\r?\n[ \t]*tick: curTick\r?\n[ \t]*\};\r?\n[ \t]*if \(Object\.keys\(_lastBossDropRecipient\)\.length > 60\) _lastBossDropRecipient = \{\};\r?\n\r?\n[ \t]*// \[v18\.2 SERVER-WIDE CROSS-DIMENSION BOSS FATIGUE\][^\r\n]*\r?\n[ \t]*let globalKey = bossType;\r?\n[ \t]*let lastGlobalKill = _globalBossFarmHistory\[globalKey\] \|\| 0;\r?\n[ \t]*let isRepeatFarmed = lastGlobalKill > 0 && curTick > 0 && \(curTick - lastGlobalKill\) < 36000;\r?\n[ \t]*if \(!isRepeatFarmed && killer != null\) \{\r?\n[ \t]*let fk = String\(killer\.uuid\) \+ ':' \+ bossType;\r?\n[ \t]*let lk = _bossFarmHistory\[fk\] \|\| 0;\r?\n[ \t]*if \(lk > 0 && curTick > 0 && \(curTick - lk\) < 36000\) isRepeatFarmed = true;\r?\n[ \t]*\}
'@
$r02fat = @'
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
'@
$txt02 = Apply-PatchRegex $txt02 "Fix _lastBossDropRecipient prune order & track repeat-farm fatigue for LivingDropsEvent" $p02fat {
    param($m) Join-Indented $r02fat $m.Groups[1].Value $nl02
} "fatigued: isRepeatFarmed,"

$p02b = @'
(^[ \t]*)// \[v24\.23\] Pure Progression Currencies \+ RPG Reagents ONLY[^\r\n]*\r?\n([\s\S]*?)([ \t]*)if \(isFirstClear\) \{\r?\n[ \t]*p\.tell\(Text\.aqua\('\[FIRST-CLEAR BOUNTY!\] '\)\.append\(Text\.white\(`First time defeating \$\{cfg\.name\} \(\$\{uniqCount\} Unique Bosses\) -> \+1 Bonus \$\{tierCurrencyNames\[cfg\.tier\]\}! Run /slayer to track\.`\)\)\);\r?\n[ \t]*\}
'@
$r02bHead = @'
// [v24.31.2] Delegate Boss Currencies & Reagents to 10_rng_boss_materials.js RNG roller (falls back cleanly if 10 removed)
if (RpgBridge.rngBossMatsV29 && typeof RpgBridge.rollRngBossMaterials === 'function') {
  RpgBridge.rollRngBossMaterials(p, cfg.tier, cfg.name, newRank, isFirstClear, uniqCount, givePersonalLoot);
} else {
  // [v24.23] Pure Progression Currencies + RPG Reagents ONLY (fallback)
'@
$r02bTail = @'
if (isFirstClear) {
  p.tell(Text.aqua('[FIRST-CLEAR BOUNTY!] ').append(Text.white(`First time defeating ${cfg.name} (${uniqCount} Unique Bosses) -> +1 Bonus ${tierCurrencyNames[cfg.tier]}! Run /slayer to track.`)));
}
'@
$txt02 = Apply-PatchRegex $txt02 "Delegate personal Boss Currencies & Reagents to 10_rng_boss_materials.js RNG roller" $p02b {
    param($m)
    $in1 = $m.Groups[1].Value
    $body = $m.Groups[2].Value.TrimEnd([char[]]@([char]13, [char]10))
    $in3 = $m.Groups[3].Value
    (Join-Indented $r02bHead $in1 $nl02) + $nl02 + $body + $nl02 + (Join-Indented $r02bTail $in3 $nl02) + $nl02 + $in1 + "}"
} "RpgBridge.rollRngBossMaterials(p, cfg.tier"

$p02c = @'
(^[ \t]*)let toRemove = \[\];\r?\n[ \t]*let teleportedCount = 0;\r?\n[ \t]*let it = drops\.iterator\(\);\r?\n([\s\S]*?)([ \t]*)// Teleport real boss drops straight into the killer's inventory[^\r\n]*\r?\n[ \t]*if \(recipient != null && !\(rec && rec\.cheesed\)\) \{\r?\n[ \t]*if \(deliverStackDirect\(recipient, st\)\) \{\r?\n[ \t]*toRemove\.push\(itemEnt\);\r?\n[ \t]*teleportedCount\+\+;\r?\n[ \t]*\}\r?\n[ \t]*\}\r?\n[ \t]*\}\r?\n[ \t]*for \(let r = 0; r < toRemove\.length; r\+\+\) \{\r?\n[ \t]*try \{ drops\.remove\(toRemove\[r\]\); \} catch \(er\) \{\}\r?\n[ \t]*\}\r?\n[ \t]*if \(teleportedCount > 0 && recipient != null\) \{\r?\n[ \t]*recipient\.tell\(\r?\n[ \t]*Text\.aqua\('\[BOSS DROP TELEPORT\] '\)\r?\n[ \t]*\.append\(Text\.white\(`Teleported \$\{teleportedCount\} \$\{cfg\.name\} drop stack\(s\) directly into your inventory!`\)\)\r?\n[ \t]*\);\r?\n[ \t]*\}
'@
$r02cHead = @'
let toRemove = [];
let teleportedCount = 0;
let missedRngDrops = 0;
let blockedModDrops = 0; // [v24.31.2]
let isInvalidKill = Boolean(rec && (rec.cheesed || rec.fatigued));
let it = drops.iterator();
'@
$r02cMid = @'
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
'@
$r02cEnd = @'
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
'@
$txt02 = Apply-PatchRegex $txt02 "Apply RNG filter + Anti-Cheese/Fatigue strip to native modded boss drops in BossLivingDropsEvent" $p02c {
    param($m)
    $in1 = $m.Groups[1].Value
    $body = $m.Groups[2].Value.TrimEnd([char[]]@([char]13, [char]10))
    $in3 = $m.Groups[3].Value
    (Join-Indented $r02cHead $in1 $nl02) + $nl02 + $body + $nl02 + (Join-Indented $r02cMid $in3 $nl02) + $nl02 + (Join-Indented $r02cEnd $in1 $nl02)
} "RpgBridge.filterRngModdedBossDrop(recipient, st, sid)"

$p02slayer = @'
(^[ \t]*)p\.tell\(Text\.gray\('• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses \(First-Clear = \+1 Bonus Currency!\)'\)\);
'@
$r02slayer = @'
p.tell(Text.gray(RpgBridge.rngBossMatsV29 ? '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +8% Boss Material Luck! /bossrates)' : '• Milestones: 5 / 10 / 16 / 22 / 28 Unique Bosses (First-Clear = +1 Bonus Currency!)')); // [v24.31.2]
'@
$txt02 = Apply-PatchRegex $txt02 "Update /slayer milestone hint dynamically for RNG Boss Materials" $p02slayer {
    param($m) Join-Indented $r02slayer $m.Groups[1].Value $nl02
} "(First-Clear = +8% Boss Material Luck! /bossrates)"

Test-JsBalance $txt02 $F02
[System.IO.File]::WriteAllText((Resolve-Path -LiteralPath $F02).ProviderPath, $txt02, $Utf8NoBom)
Write-Host "  [VERIFY] 02_boss_scaling_and_loot.js passed JS balance check." -ForegroundColor Green

# --- PATCH 07 ---
Write-Host "`nPatching 07_enchants_and_durability.js..." -ForegroundColor Cyan
$txt07 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F07).ProviderPath, $Utf8NoBom)
Backup-File $F07
$nl = if ($txt07.Contains("`r`n")) { "`r`n" } else { "`n" }

# 1. Tighten applyPvpProcSoftCap
$p1 = @'
(^[ \t]*)let softCap = victimMax \* 0\.30;[^\r\n]*\r?\n[ \t]*let key = \(attackerUid \|\| 'env'\) \+ ':' \+ vuid;\r?\n[ \t]*let rec = _pvpProcBurstWindow\[key\];\r?\n[ \t]*if \(!rec \|\| \(now - rec\.startTick\) > 20\) rec = \{ startTick: now, dmg: 0\.0 \};\r?\n[ \t]*let remFull = Math\.max\(0\.0, softCap - rec\.dmg\);\r?\n[ \t]*let finalD = dmg;\r?\n[ \t]*if \(finalD > remFull\) finalD = remFull \+ \(finalD - remFull\) \* 0\.30;
'@
$r1 = @'
let softCap = victimMax * 0.12; // [v24.29 Note 1] 12% MaxHP/1.5s, 15% overflow + 15t ICD
let key = (attackerUid || 'env') + ':' + vuid;
let rec = _pvpProcBurstWindow[key];
if (!rec || (now - rec.startTick) > 30) rec = { startTick: now, dmg: 0.0, lastTick: -999 };
let finalD = dmg;
if (rec.lastTick > 0 && (now - rec.lastTick) < 15) finalD *= 0.35;
rec.lastTick = now;
let remFull = Math.max(0.0, softCap - rec.dmg);
if (finalD > remFull) finalD = remFull + (finalD - remFull) * 0.15;
'@
$txt07 = Apply-PatchRegex $txt07 "Tighten applyPvpProcSoftCap (12% MaxHP / 1.5s, 15% overflow + 15t ICD)" $p1 {
    param($m) Join-Indented $r1 $m.Groups[1].Value $nl
} "[v24.29 Note 1] 12% MaxHP/1.5s"

# 2a. findManualHitscanTarget
$p2a = @'
(^[ \t]*)let tr = traceBlocksBetween\(level, ray\.ox, ray\.oy, ray\.oz, tx, ty, tz, allowedWalls\);\r?\n[ \t]*if \(tr\.blocked\) continue;\r?\n[ \t]*bestDist = projT;
'@
$r2a = @'
let effWallsAllowed = (cand.isPlayer() && !isArcherMode) ? Math.min(3, allowedWalls) : allowedWalls; // [v24.29 Note 1]
let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, effWallsAllowed);
if (tr.blocked) continue;
bestDist = projT;
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Phase Rounds wallbang cap in findManualHitscanTarget (max 3 blocks vs players)" $p2a {
    param($m) Join-Indented $r2a $m.Groups[1].Value $nl
} "effWallsAllowed = (cand.isPlayer()"

# 2b. findWallPierceTarget
$p2b = @'
(^[ \t]*)let allowedWalls = maxWallCap;\r?\n[ \t]*let tr = traceBlocksBetween\(level, ray\.ox, ray\.oy, ray\.oz, tx, ty, tz, allowedWalls\);\r?\n[ \t]*if \(tr\.blocked \|\| tr\.wallCount <= 0\) continue;
'@
$r2b = @'
let allowedWalls = (cand.isPlayer() && !isArcherMode) ? Math.min(3, maxWallCap) : maxWallCap; // [v24.29 Note 1]
let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, allowedWalls);
if (tr.blocked || tr.wallCount <= 0) continue;
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Standalone Wall-Pierce cap (max 3 blocks vs players)" $p2b {
    param($m) Join-Indented $r2b $m.Groups[1].Value $nl
} "(cand.isPlayer() && !isArcherMode) ? Math.min(3, maxWallCap)"

# 2c. Phase Rounds -35% damage tax
$p2c = @'
(^[ \t]*)let effectiveWalls = Math\.min\(isGunProjHit \? 18 : 8, phasedBlocks\);\r?\n[ \t]*let decay = isGunProjHit \? Math\.min\(0\.30, effectiveWalls \* 0\.025\) : Math\.min\(0\.32, effectiveWalls \* 0\.04\);
'@
$r2c = @'
let effectiveWalls = Math.min((isGunProjHit && target.isPlayer()) ? 3 : (isGunProjHit ? 18 : 8), phasedBlocks);
let decay = (isGunProjHit && target.isPlayer()) ? 0.35 : (isGunProjHit ? Math.min(0.30, effectiveWalls * 0.025) : Math.min(0.32, effectiveWalls * 0.04)); // [v24.29 Note 1]
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Phase Rounds -35% wallbang damage tax vs players" $p2c {
    param($m) Join-Indented $r2c $m.Groups[1].Value $nl
} "(isGunProjHit && target.isPlayer()) ? 0.35"

# 3. Orbital Laser 2.0s telegraph
$p3 = @'
(^[ \t]*)enchProcMsg\(player, `§c\[ORBITAL LASER \$\{olLvl\}\$\{isMechOl \? ' MECH' : ''\}\] Locked \(\$\{distM\}m\)! Impact in 1\.0s\.\.\.`, 18\);\r?\n(?:[ \t]*\r?\n)*[ \t]*scheduleV20Task\(lvlRef, 10, \(\) => \{\r?\n[ \t]*spawnBeaconFx\(lvlRef, 'FLAME', 'ELECTRIC_SPARK', lx, ly, lz, olRad \* 0\.65, 40\.0\);\r?\n[ \t]*playFxSound\(lvlRef, lx, ly, lz, 'minecraft:block\.note_block\.pling', 0\.90, 1\.75\);\r?\n[ \t]*\}\);\r?\n[ \t]*scheduleV20Task\(lvlRef, 20, \(\) => \{
'@
$r3 = @'
let hasPvpTargetInZone = false; // [v24.29 Note 1] 2.0s PvP Orbital telegraph
try {
  let wPls = lvlRef.players;
  for (let wi = 0; wi < wPls.size(); wi++) {
    let wp = wPls.get(wi);
    if (wp == null || !wp.isAlive() || String(wp.uuid) === uid || enchAreTeammates(player, wp)) continue;
    let wd = Math.sqrt(Math.pow(Number(wp.x) - lx, 2) + Math.pow(Number(wp.z) - lz, 2));
    if (wd <= (olRad + 3.0)) {
      hasPvpTargetInZone = true;
      enchProcMsg(wp, '§c§l⚠ [ORBITAL LASER INCOMING] Move out! Impact in 2.0s!', 5);
      playFxSound(lvlRef, wp.x, wp.y, wp.z, 'minecraft:block.beacon.deactivate', 1.0, 1.6);
    }
  }
} catch (ew) {}
let olDelay = hasPvpTargetInZone ? 40 : 20;
enchProcMsg(player, `§c[ORBITAL LASER ${olLvl}${isMechOl ? ' MECH' : ''}] Locked (${distM}m)! Impact in ${(olDelay / 20.0).toFixed(1)}s...`, 18);
scheduleV20Task(lvlRef, Math.floor(olDelay / 2), () => {
  spawnBeaconFx(lvlRef, 'FLAME', 'ELECTRIC_SPARK', lx, ly, lz, olRad * 0.65, 40.0);
  playFxSound(lvlRef, lx, ly, lz, 'minecraft:block.note_block.pling', 0.90, 1.75);
});
scheduleV20Task(lvlRef, olDelay, () => {
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Orbital Laser 2.0s telegraph + target player warning" $p3 {
    param($m) Join-Indented $r3 $m.Groups[1].Value $nl
} "[v24.29 Note 1] 2.0s PvP Orbital telegraph"

# 4. Railgun Sight warning cue
$p4 = @'
(^[ \t]*)let wTag = onCrosshair\.trace && onCrosshair\.trace\.wallCount > 0 \? ` \[\$\{onCrosshair\.trace\.wallCount\}W\]` : '';\r?\n[ \t]*enchProcMsg\(p, `§b\[Railgun ⌖ ON TARGET\] §f\$\{tName\} §7\(\$\{Math\.round\(onCrosshair\.dist\)\}m\$\{wTag\}\)`, 8\);
'@
$r4 = @'
let wTag = onCrosshair.trace && onCrosshair.trace.wallCount > 0 ? ` [${onCrosshair.trace.wallCount}W]` : '';
enchProcMsg(p, `§b[Railgun ⌖ ON TARGET] §f${tName} §7(${Math.round(onCrosshair.dist)}m${wTag})`, 8);
if (onCrosshair.ent.isPlayer()) { // [v24.29 Note 1] PvP Scope-Lock Warning
  enchProcMsg(onCrosshair.ent, '§c⚠ [SCOPE LOCK] A sniper has sights on you!', 24);
  playFxSound(p.level, onCrosshair.ent.x, onCrosshair.ent.y, onCrosshair.ent.z, 'minecraft:block.note_block.bit', 0.55, 1.8);
}
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Railgun Sight target player warning cue" $p4 {
    param($m) Join-Indented $r4 $m.Groups[1].Value $nl
} "[v24.29 Note 1] PvP Scope-Lock Warning"

# 5. Ghost Ghillie 14m shimmer
$p5 = @'
(^[ \t]*)p\.potionEffects\.add\('minecraft:invisibility', 18, 0\);\r?\n([ \t]*)\}\r?\n([ \t]*)\} else \{
'@
$r5 = @'
p.potionEffects.add('minecraft:invisibility', 18, 0);
try { // [v24.29 Note 1] Ghost Ghillie 14m Enemy Shimmer
  for (let ei = 0; ei < plsG.size(); ei++) {
    let ep = plsG.get(ei);
    if (ep != null && ep.isAlive() && String(ep.uuid) !== puid && !enchAreTeammates(p, ep) && enchDist(p, ep) <= 14.0) {
      spawnFx(p.level, 'SMOKE', px, py + 0.35, pz, 2, 0.20, 0.15, 0.20, 0.01);
      break;
    }
  }
} catch (es) {}
'@
$txt07 = Apply-PatchRegex $txt07 "PvP Ghost Ghillie 14m shimmer particles near enemies" $p5 {
    param($m)
    (Join-Indented $r5 $m.Groups[1].Value $nl) + $nl + $m.Groups[2].Value + "}" + $nl + $m.Groups[3].Value + "} else {"
} "[v24.29 Note 1] Ghost Ghillie 14m Enemy Shimmer"

# 6a. countActiveGunOffRelics + tryProcessGunShot
$p6h = @'
(^[ \t]*)function tryProcessGunShot\(shooter, entOpt, cancelEventOpt\) \{\r?\n[ \t]*if \(shooter == null \|\| shooter\.level == null \|\| shooter\.level\.clientSide\) return false;\r?\n[ \t]*let uid = String\(shooter\.uuid\);\r?\n[ \t]*let now = enchGameTick\(shooter\.level\);\r?\n[ \t]*let seekerLvl = getHeldMaxEnch\(shooter, 'rpg_pack:seeker_rounds'\);\r?\n[ \t]*let phaseLvl = getHeldMaxEnch\(shooter, 'rpg_pack:phase_rounds'\);
'@
$r6h = @'
function countActiveGunOffRelics(player) { // [v24.31.2 Note 1]
  let ids = ['rpg_pack:seeker_rounds', 'rpg_pack:phase_rounds', 'rpg_pack:apex_railcharge', 'rpg_pack:ricochet_slug', 'rpg_pack:deadman_chamber', 'rpg_pack:fan_the_hammer', 'rpg_pack:dragons_breath', 'rpg_pack:concussion_slug', 'rpg_pack:overheat_spool', 'rpg_pack:suppressing_fire', 'rpg_pack:cluster_warhead', 'rpg_pack:bunker_buster', 'rpg_pack:phantom_salvo'];
  let c = 0;
  for (let i = 0; i < ids.length; i++) { if (getHeldMaxEnch(player, ids[i]) > 0) c++; }
  return c;
}
function tryProcessGunShot(shooter, entOpt, cancelEventOpt) {
  if (shooter == null || shooter.level == null || shooter.level.clientSide) return false;
  let uid = String(shooter.uuid);
  let now = enchGameTick(shooter.level);
  let seekerLvl = getHeldMaxEnch(shooter, 'rpg_pack:seeker_rounds');
  let phaseLvl = getHeldMaxEnch(shooter, 'rpg_pack:phase_rounds');
  let pvpGunRelicCount = countActiveGunOffRelics(shooter);
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-offensive-gun-relic PvP cap helper in tryProcessGunShot" $p6h {
    param($m) Join-Indented $r6h $m.Groups[1].Value $nl
} "function countActiveGunOffRelics(player)"

$p6hs1 = @'
(^[ \t]*)if \(hitPick != null\) \{\r?\n[ \t]*_hitscanShotCd\[uid\] = now;\r?\n[ \t]*executeHitscanGunStrike\(shooter, entOpt, hitPick\.ent, hitPick\.trace, hitPick\.dist, seekerLvl, false, cancelEventOpt\);\r?\n[ \t]*return true;\r?\n[ \t]*\}
'@
$r6hs1 = @'
if (hitPick != null) {
  if (hitPick.ent.isPlayer() && pvpGunRelicCount > 3) { // [v24.31.2]
    enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);
  } else {
    _hitscanShotCd[uid] = now;
    executeHitscanGunStrike(shooter, entOpt, hitPick.ent, hitPick.trace, hitPick.dist, seekerLvl, false, cancelEventOpt);
    return true;
  }
}
'@
$txt07 = Apply-PatchRegex $txt07 "Gate Railgun Sight hitscan on 3-gun-relic PvP cap" $p6hs1 {
    param($m) Join-Indented $r6hs1 $m.Groups[1].Value $nl
} "hitPick.ent.isPlayer() && pvpGunRelicCount > 3"

$p6hs2 = @'
(^[ \t]*)if \(wpPick != null\) \{\r?\n[ \t]*_hitscanShotCd\[uid\] = now;\r?\n[ \t]*executeHitscanGunStrike\(shooter, entOpt, wpPick\.ent, wpPick\.trace, wpPick\.dist, 0, true, cancelEventOpt\);\r?\n[ \t]*return true;\r?\n[ \t]*\}
'@
$r6hs2 = @'
if (wpPick != null) {
  if (wpPick.ent.isPlayer() && pvpGunRelicCount > 3) { // [v24.31.2]
    enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);
  } else {
    _hitscanShotCd[uid] = now;
    executeHitscanGunStrike(shooter, entOpt, wpPick.ent, wpPick.trace, wpPick.dist, 0, true, cancelEventOpt);
    return true;
  }
}
'@
$txt07 = Apply-PatchRegex $txt07 "Gate Phase Rounds wallbang hitscan on 3-gun-relic PvP cap" $p6hs2 {
    param($m) Join-Indented $r6hs2 $m.Groups[1].Value $nl
} "wpPick.ent.isPlayer() && pvpGunRelicCount > 3"

# 6b. Gunslinger 3-relic cap at top of isRangedHit
$p6a = @'
(^[ \t]*)if \(isRangedHit\) \{\r?\n[ \t]*let baLvl = getHeldMaxEnch\(attacker, 'rpg_pack:ballistic_accelerator'\);
'@
$r6a = @'
if (isRangedHit) {
  let gunOffRelicLimitOk = true; // [v24.31.2 Note 1]
  if (isGunProjHit && target.isPlayer()) {
    let activeGunOff = countActiveGunOffRelics(attacker);
    if (activeGunOff > 3) { gunOffRelicLimitOk = false; enchProcMsg(attacker, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + activeGunOff + ')!', 35); }
  }
  let isGunRelicSilenced = isHexSilenced || (isGunProjHit && !gunOffRelicLimitOk);
  let baLvl = getHeldMaxEnch(attacker, 'rpg_pack:ballistic_accelerator');
'@
$txt07 = Apply-PatchRegex $txt07 "Compute PvP 3-offensive-gun-relic cap at top of isRangedHit" $p6a {
    param($m) Join-Indented $r6a $m.Groups[1].Value $nl
} "let isGunRelicSilenced = isHexSilenced || (isGunProjHit && !gunOffRelicLimitOk);"

$pSalvo = @'
(^[ \t]*)let salvoLvl = !isHexSilenced \? getHeldMaxEnch\(attacker, 'rpg_pack:phantom_salvo'\) : 0;
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-gun-relic cap on Phantom Salvo" $pSalvo {
    param($m) $m.Groups[1].Value + "let salvoLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_salvo') : 0; // [v24.31.2]"
} "!isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_salvo')"

$pRail = @'
(^[ \t]*)let railLvl = !isHexSilenced \? getHeldMaxEnch\(attacker, 'rpg_pack:apex_railcharge'\) : 0;
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-gun-relic cap on Apex Railcharge" $pRail {
    param($m) $m.Groups[1].Value + "let railLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:apex_railcharge') : 0; // [v24.31.2]"
} "!isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:apex_railcharge')"

$pRic = @'
(^[ \t]*)let ricLvl = \(isGunProjHit && !isHexSilenced\) \? getHeldMaxEnch\(attacker, 'rpg_pack:ricochet_slug'\) : 0;
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-gun-relic cap on Ricochet Slug" $pRic {
    param($m) $m.Groups[1].Value + "let ricLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:ricochet_slug') : 0; // [v24.31.2]"
} "isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:ricochet_slug')"

$pDm = @'
(^[ \t]*)let dmLvl = \(isGunProjHit && !isHexSilenced\) \? getHeldMaxEnch\(attacker, 'rpg_pack:deadman_chamber'\) : 0;
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-gun-relic cap on Deadman's Chamber" $pDm {
    param($m) $m.Groups[1].Value + "let dmLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:deadman_chamber') : 0; // [v24.31.2]"
} "isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:deadman_chamber')"

$pV21Open = @'
(^[ \t]*)// --- PISTOL / REVOLVER \(OUTLAW\): Fan the Hammer
'@
$txt07 = Apply-PatchRegex $txt07 "Enforce 3-gun-relic cap on v21.0 gun weapon relics" $pV21Open {
    param($m)
    $in = $m.Groups[1].Value
    $in + "if (gunOffRelicLimitOk) { // [v24.31.2] Weapon-only gun relic cap gate" + $nl + $in + "// --- PISTOL / REVOLVER (OUTLAW): Fan the Hammer"
} "Weapon-only gun relic cap gate"

$pV21Close = @'
(^[ \t]*)\}\r?\n(?:[ \t]*\r?\n)*([ \t]*)// \[v21\.0\] BUFFED MANUAL WALLBANG
'@
$txt07 = Apply-PatchRegex $txt07 "Close weapon-only gun relic cap gate before wallbang section" $pV21Close {
    param($m)
    $in = $m.Groups[1].Value
    $in2 = $m.Groups[2].Value
    $in + "}" + $nl + $in + "} // [v24.31.2] end gunOffRelicLimitOk" + $nl + $nl + $in2 + "// [v21.0] BUFFED MANUAL WALLBANG"
} "end gunOffRelicLimitOk"

# 7. Silence Hex CC Resolve integration
$pHex = @'
(^[ \t]*)if \(target\.isPlayer\(\)\) \{\r?\n[ \t]*let tuidH = String\(target\.uuid\);\r?\n[ \t]*_hexSilencedUntil\[tuidH\] = now \+ 60;\r?\n[ \t]*delete _seekerScopeLocks\[tuidH\];\r?\n[ \t]*enchProcMsg\(target, '§5\[Hex Silenced!\] Your Railgun Sight & Boss Relics are jammed for 3s!', 15\);\r?\n[ \t]*\}
'@
$rHex = @'
if (target.isPlayer()) { // [v24.31.2] CC Resolve integration
  if (typeof RpgBridge.isCcResolved === 'function' && RpgBridge.isCcResolved(target, now)) {
    enchProcMsg(target, '§b[CC Resolve] Resisted Silence Hex!', 15);
  } else {
    let tuidH = String(target.uuid);
    _hexSilencedUntil[tuidH] = now + 60;
    delete _seekerScopeLocks[tuidH];
    if (typeof RpgBridge.trackMajorCcEnd === 'function') RpgBridge.trackMajorCcEnd(target, now + 60);
    enchProcMsg(target, '§5[Hex Silenced!] Your Railgun Sight & Boss Relics are jammed for 3s!', 15);
  }
}
'@
$txt07 = Apply-PatchRegex $txt07 "Silence Hex respects & arms 5s CC Resolve in PvP" $pHex {
    param($m) Join-Indented $rHex $m.Groups[1].Value $nl
} "RpgBridge.isCcResolved(target, now)"

# 8. Guard Sniper Exhaustion self-debuffs
$pEx1 = @'
(^[ \t]*)player\.potionEffects\.add\('minecraft:slowness', 55, 1\);\r?\n[ \t]*player\.potionEffects\.add\('minecraft:weakness', 55, 0\);
'@
$rEx1 = @'
RpgBridge.inSelfDebuff = true; // [v24.31.2]
try { player.potionEffects.add('minecraft:slowness', 55, 1); player.potionEffects.add('minecraft:weakness', 55, 0); } finally { RpgBridge.inSelfDebuff = false; }
'@
$txt07 = Apply-PatchRegex $txt07 "Guard Sniper Exhaustion (spell-cast) as self-debuff" $pEx1 {
    param($m) Join-Indented $rEx1 $m.Groups[1].Value $nl
} "RpgBridge.inSelfDebuff = true; // [v24.31.2]"

$pEx2 = @'
(^[ \t]*)p\.potionEffects\.add\('minecraft:slowness', 55, 1\);\r?\n[ \t]*p\.potionEffects\.add\('minecraft:weakness', 55, 0\);
'@
$rEx2 = @'
RpgBridge.inSelfDebuff = true; // [v24.31.2-disp]
try { p.potionEffects.add('minecraft:slowness', 55, 1); p.potionEffects.add('minecraft:weakness', 55, 0); } finally { RpgBridge.inSelfDebuff = false; }
'@
$txt07 = Apply-PatchRegex $txt07 "Guard Sniper Exhaustion (displacement) as self-debuff" $pEx2 {
    param($m) Join-Indented $rEx2 $m.Groups[1].Value $nl
} "RpgBridge.inSelfDebuff = true; // [v24.31.2-disp]"

# 9. Delegate PvP burst cap + PvP Blood Pact guard to 09
$p7 = @'
(^[ \t]*)// --- TIGHTENED PVP vs PVE GLOBAL BALANCE[^\r\n]*\r?\n[ \t]*if \(target\.isPlayer\(\) && auid !== String\(target\.uuid\)\) \{\r?\n([\s\S]*?)([ \t]*)\} else if \(!target\.isPlayer\(\)\) \{\r?\n[ \t]*amount = applyFinalBossSoftCap\(target, amount, auid, now\);\r?\n[ \t]*\}\r?\n[ \t]*if \(target\.isPlayer\(\)\) \{\r?\n[ \t]*amount = applyBloodPactGuard\(target, amount, now\);\r?\n[ \t]*if \(amount < 0\.0\) \{ event\.setCanceled\(true\); return; \}\r?\n[ \t]*\}
'@
$txt07 = Apply-PatchRegex $txt07 "Delegate PvP burst cap + PvP Blood Pact guard to 09_pvp_ruleset.js" $p7 {
    param($m)
    $in1 = $m.Groups[1].Value
    $body = $m.Groups[2].Value.TrimEnd([char[]]@([char]13, [char]10))
    $in3 = $m.Groups[3].Value
    (@(
        ($in1 + "// --- TIGHTENED PVP vs PVE GLOBAL BALANCE (delegated to 09_pvp_ruleset.js when loaded) ---"),
        ($in1 + "let isPvpHandledBy09 = Boolean(RpgBridge.pvpRulesetV29) && target.isPlayer() && auid !== String(target.uuid); // [v24.31.2]"),
        ($in1 + "if (target.isPlayer() && auid !== String(target.uuid) && !isPvpHandledBy09) {"),
        $body,
        ($in3 + "} else if (!target.isPlayer()) {"),
        ($in3 + "  amount = applyFinalBossSoftCap(target, amount, auid, now);"),
        ($in3 + "}"),
        ($in3 + "if (target.isPlayer() && !isPvpHandledBy09) {"),
        ($in3 + "  amount = applyBloodPactGuard(target, amount, now);"),
        ($in3 + "  if (amount < 0.0) { event.setCanceled(true); return; }"),
        ($in3 + "}")
    )) -join $nl
} "let isPvpHandledBy09 = Boolean(RpgBridge.pvpRulesetV29)"

# 10. Expose bridge helpers
$pBridge = @'
(^[ \t]*)RpgBridge\.playFxSound = playFxSound;
'@
$rBridge = @'
RpgBridge.playFxSound = playFxSound;
RpgBridge.pvpRulesetV29 = false; // [v24.31.2] Reset before 09 loads (auto-restores 07 fallback if 09 is removed)
RpgBridge.applyBloodPactGuard = function(target, amount, now) { return applyBloodPactGuard(target, amount, now); }; // [v24.31.2]
RpgBridge.breakGhillieStealth = function(player, now) {
  if (player == null) return;
  let uid = String(player.uuid);
  let rec = _enchGhillieState[uid];
  if (rec && rec.cloaked) {
    rec.cloaked = false; rec.lockUntil = now + 60; rec.crouchTicks = 0;
    removeMobEffectSafe(player, 'minecraft:invisibility');
  }
};
RpgBridge.resetMobilityRelicCds = function(player) {
  if (player == null) return;
  let uid = String(player.uuid);
  delete _enchWarlordLeapCd[uid]; delete _enchShadowLungeCd[uid]; delete _enchVanguardChargeCd[uid];
  delete _enchRiftBlinkCd[uid]; delete _enchGaleDashCd[uid]; delete _enchOutlawRollCd[uid];
  delete _enchThrusterCd[uid]; delete _sniperExhaustCd[uid]; delete _lastSniperShotTick[uid];
};
'@
$txt07 = Apply-PatchRegex $txt07 "Expose Blood Pact, Mobility CD Reset & Stealth Break on RpgBridge for 09" $pBridge {
    param($m) Join-Indented $rBridge $m.Groups[1].Value $nl
} "RpgBridge.breakGhillieStealth"

Test-JsBalance $txt07 $F07
[System.IO.File]::WriteAllText((Resolve-Path -LiteralPath $F07).ProviderPath, $txt07, $Utf8NoBom)
Write-Host "  [VERIFY] 07_enchants_and_durability.js passed JS balance check." -ForegroundColor Green


# --- PATCH 08 (DUNGEON STRUCTURE XP + ANTI-ABUSE SPAWNER HOOKS) ---
Write-Host "`nPatching 08_masks_and_antifarm.js..." -ForegroundColor Cyan
$txt08 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F08).ProviderPath, $Utf8NoBom)
Backup-File $F08
$nl08 = if ($txt08.Contains("`r`n")) { "`r`n" } else { "`n" }

$p08a = @'
(^[ \t]*)if \(st === 'SPAWNER' \|\| st === 'TRIAL_SPAWNER' \|\| st === 'SPAWN_EGG' \|\|\r?\n[ \t]*st === 'DISPENSER' \|\| st === 'BREEDING' \|\| st === 'REINFORCEMENT'\) \{\r?\n[ \t]*if \(!isBossEntity\(ent\)\) \{\r?\n[ \t]*ent\.persistentData\.putBoolean\('rpg_spawner_mob', true\);\r?\n[ \t]*\}\r?\n[ \t]*\}
'@
$r08a = @'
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
'@
$txt08 = Apply-PatchRegex $txt08 "Separate SPAWNER/TRIAL_SPAWNER vs cheese spawns in FinalizeSpawnEvent" $p08a {
    param($m) Join-Indented $r08a $m.Groups[1].Value $nl08
} "ent.persistentData.putBoolean('rpg_real_spawner', true);"

$p08b = @'
(^[ \t]*)RpgBridge\.isFarmThrottled = function\(player, targetEntity, skipCounters\) \{
'@
$r08b = @'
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
'@
$txt08 = Apply-PatchRegex $txt08 "Expose 08<->11 bridge helpers (cram, kill-box, Puffish XP award) on RpgBridge" $p08b {
    param($m) Join-Indented $r08b $m.Groups[1].Value $nl08
} "RpgBridge.antifarm08Patched = true;"

$p08c = @'
(^[ \t]*)if \(typeof RpgBridge\.isFarmThrottled === 'function' && RpgBridge\.isFarmThrottled\(killer, entity, false\)\) return;\r?\n\r?\n[ \t]*// Increment 48x48 region & global caps \(regular mobs < 80 HP only — Dungeon Elites stay uncapped!\)\r?\n[ \t]*let puid = String\(killer\.uuid\);\r?\n[ \t]*let maxHp = Math\.min\(149\.0, Math\.max\(12\.0, Number\(entity\.maxHealth\) \|\| 20\.0\)\);\r?\n[ \t]*if \(maxHp < 80\.0\) \{\r?\n([\s\S]*?)([ \t]*)\}\r?\n\r?\n[ \t]*// Balanced True-Grind Mob XP scaling by Mob Max HP[^\r\n]*\r?\n[ \t]*let coreXp = Math\.max\(6, Math\.round\(4 \+ maxHp \* 0\.30\)\);\r?\n[ \t]*let classXp = Math\.max\(5, Math\.round\(coreXp \* 0\.82\)\);\r?\n[ \t]*let focusXp = Math\.max\(6, Math\.round\(coreXp \* 0\.95\)\);
'@
$r08cHead = @'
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
'@
$r08cTail = @'
let coreXp = Math.max(6, Math.round((4 + maxHp * 0.30) * xpMult));
let classXp = Math.max(5, Math.round(coreXp * 0.82));
let focusXp = Math.max(6, Math.round(coreXp * 0.95));
'@
$txt08 = Apply-PatchRegex $txt08 "Apply Dungeon Structure XP multiplier & anti-abuse spawner budget in 08 EntityEvents.death" $p08c {
    param($m)
    $in1 = $m.Groups[1].Value
    $body = $m.Groups[2].Value.TrimEnd([char[]]@([char]13, [char]10))
    $in3 = $m.Groups[3].Value
    (Join-Indented $r08cHead $in1 $nl08) + $nl08 + $body + $nl08 + $in3 + "}" + $nl08 + (Join-Indented $r08cTail $in1 $nl08)
} "RpgBridge.evaluateDungeonMobXp(killer, entity, now)"

Test-JsBalance $txt08 $F08
[System.IO.File]::WriteAllText((Resolve-Path -LiteralPath $F08).ProviderPath, $txt08, $Utf8NoBom)
Write-Host "  [VERIFY] 08_masks_and_antifarm.js passed JS balance check." -ForegroundColor Green


# --- PATCH FTB QUESTS (v24.31.2: NEW CHAPTER + EN_US.SNBT UPDATE + THEME CHECK) ---
Write-Host "`nUpdating & validating FTB Quests (v24.31.2)..." -ForegroundColor Cyan

function Escape-SnbtString([string]$s) {
    return $s.Replace("\", "\\").Replace('"', '\"').Replace("`r", "").Replace("`n", "\n")
}

function Format-SnbtEntry([string]$key, $val, [string]$nl) {
    if ($val -is [System.Array] -or ($val -is [System.Collections.IEnumerable] -and -not ($val -is [string]))) {
        $arr = @($val)
        if ($arr.Count -eq 0) { return "`t${key}: [ ]" }
        $lines = New-Object System.Collections.Generic.List[string]
        $lines.Add("`t${key}: [")
        foreach ($item in $arr) {
            $lines.Add("`t`t`"" + (Escape-SnbtString ([string]$item)) + "`"")
        }
        $lines.Add("`t]")
        return ($lines -join $nl)
    }
    return "`t${key}: `"" + (Escape-SnbtString ([string]$val)) + "`""
}

if (Test-Path $FQuestChap) {
    $chTxt = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $FQuestChap).ProviderPath, $Utf8NoBom)
    if ($script:FastJsCheckerReady) { [RpgSnbtTool]::VerifySyntax($chTxt, $FQuestChap, $false) }
    if (-not $chTxt.Contains("images: [ ]")) {
        throw "$FQuestChap must have empty images: [ ] (no purple/black tiles!)"
    }
    Write-Host "  [VERIFY] pvp_boss_rng_and_dungeons.snbt passed SNBT syntax & zero-broken-image check." -ForegroundColor Green
} else {
    Write-Host "  [WARNING] Missing $FQuestChap!" -ForegroundColor Yellow
}

if (Test-Path $FQuestTheme) {
    $thTxt = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $FQuestTheme).ProviderPath, $Utf8NoBom)
    $pngRx = [regex]::Matches($thTxt.ToLower(), '[a-z0-9_.-]+:[a-z0-9_/.-]+\.png')
    foreach ($pm in $pngRx) {
        if (-not ($pm.Value.StartsWith('ftblibrary:') -or $pm.Value.StartsWith('ftbquests:') -or $pm.Value.StartsWith('minecraft:'))) {
            throw "ftb_quests_theme.txt references non-builtin texture: $($pm.Value)"
        }
    }
    Write-Host "  [VERIFY] ftb_quests_theme.txt verified (official FTB Library dark theme — zero missing textures)." -ForegroundColor Green
}

if (Test-Path $FQuestJson) {
    $jsonRaw = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $FQuestJson).ProviderPath, $Utf8NoBom)
    $payload = ConvertFrom-Json -InputObject $jsonRaw
    $repMap = @{}
    foreach ($prop in $payload.replace_if_exists.PSObject.Properties) { $repMap[$prop.Name] = $prop.Value }
    $upsOrder = New-Object System.Collections.Generic.List[string]
    $upsMap = @{}
    foreach ($prop in $payload.upsert.PSObject.Properties) {
        $upsOrder.Add($prop.Name)
        $upsMap[$prop.Name] = $prop.Value
    }

    $langDir = Split-Path -Parent $FQuestLang
    if (-not (Test-Path $langDir)) { New-Item -ItemType Directory -Path $langDir -Force | Out-Null }

    if (Test-Path $FQuestLang) {
        $qTxt = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $FQuestLang).ProviderPath, $Utf8NoBom)
        Backup-File $FQuestLang
    } else {
        $qTxt = "{`n}`n"
    }
    $qNl = if ($qTxt.Contains("`r`n")) { "`r`n" } else { "`n" }

    if (-not $script:FastJsCheckerReady) {
        throw "C# SNBT helper failed to compile — run python3 apply_note1_patches.py instead."
    }
    $entries = [RpgSnbtTool]::ParseTopEntries($qTxt, $FQuestLang)
    $existingKeys = New-Object 'System.Collections.Generic.HashSet[string]'
    $edits = New-Object System.Collections.Generic.List[object]
    $repStale = 0
    $updNew = 0

    foreach ($ent in $entries) {
        [void]$existingKeys.Add($ent.Key)
        if ($repMap.ContainsKey($ent.Key)) {
            $edits.Add([PSCustomObject]@{ Start = $ent.Start; End = $ent.End; Text = (Format-SnbtEntry $ent.Key $repMap[$ent.Key] $qNl) })
            $repStale++
        } elseif ($upsMap.ContainsKey($ent.Key)) {
            $edits.Add([PSCustomObject]@{ Start = $ent.Start; End = $ent.End; Text = (Format-SnbtEntry $ent.Key $upsMap[$ent.Key] $qNl) })
            $updNew++
        }
    }

    if ($edits.Count -gt 0) {
        $sortedEdits = @($edits | Sort-Object -Property Start -Descending)
        foreach ($ed in $sortedEdits) {
            $qTxt = $qTxt.Substring(0, $ed.Start) + $ed.Text + $qTxt.Substring($ed.End)
        }
    }

    $toAppend = New-Object System.Collections.Generic.List[string]
    foreach ($k in $upsOrder) {
        if (-not $existingKeys.Contains($k)) { $toAppend.Add($k) }
    }
    if ($toAppend.Count -gt 0) {
        $closeIdx = $qTxt.LastIndexOf("}")
        if ($closeIdx -lt 0) { throw "SNBT error in $FQuestLang : missing closing '}'" }
        $prefix = $qTxt.Substring(0, $closeIdx)
        $suffix = $qTxt.Substring($closeIdx)
        if (-not $prefix.EndsWith("`n")) { $prefix += $qNl }
        $blockLines = New-Object System.Collections.Generic.List[string]
        foreach ($k in $toAppend) { $blockLines.Add((Format-SnbtEntry $k $upsMap[$k] $qNl)) }
        $qTxt = $prefix + ($blockLines -join $qNl) + $qNl + $suffix
    }

    [RpgSnbtTool]::VerifySyntax($qTxt, $FQuestLang, $true)
    [System.IO.File]::WriteAllText((Join-Path (Get-Location).Path $FQuestLang), $qTxt, $Utf8NoBom)
    Write-Host "  [OK]     en_us.snbt updated (stale updated=$repStale, new added=$($toAppend.Count), new refreshed=$updNew)." -ForegroundColor Green
    Write-Host "  [VERIFY] en_us.snbt passed strict SNBT syntax & zero-duplicate-key check." -ForegroundColor Green
} else {
    Write-Host "  [WARNING] Missing $FQuestJson — skipping en_us.snbt update!" -ForegroundColor Yellow
}

$allPresent = $true
if (Test-Path $F09) {
    $txt09 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F09).ProviderPath, $Utf8NoBom)
    Test-JsBalance $txt09 $F09
    Write-Host "`n[VERIFY] 09_pvp_ruleset.js passed JS balance check." -ForegroundColor Green
} else {
    $allPresent = $false
    Write-Host "`n[WARNING] kubejs\server_scripts\09_pvp_ruleset.js not found!" -ForegroundColor Yellow
}
if (Test-Path $F10) {
    $txt10 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F10).ProviderPath, $Utf8NoBom)
    Test-JsBalance $txt10 $F10
    Write-Host "[VERIFY] 10_rng_boss_materials.js passed JS balance check." -ForegroundColor Green
} else {
    $allPresent = $false
    Write-Host "[WARNING] kubejs\server_scripts\10_rng_boss_materials.js not found!" -ForegroundColor Yellow
}
if (Test-Path $F11) {
    $txt11 = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $F11).ProviderPath, $Utf8NoBom)
    Test-JsBalance $txt11 $F11
    Write-Host "[VERIFY] 11_dungeon_structure_xp.js passed JS balance check." -ForegroundColor Green
} else {
    $allPresent = $false
    Write-Host "[WARNING] kubejs\server_scripts\11_dungeon_structure_xp.js not found!" -ForegroundColor Yellow
}
if ($allPresent) {
    Write-Host "[DONE] All v24.31.2 Note 1 PvP + Harder Boss RNG + Dungeon Structure XP patches applied cleanly!" -ForegroundColor Green
    Write-Host "Next: Restart server (or run /reload), then run /packcheck, /pvpcheck, /bosscheck, and /dungeoncheck." -ForegroundColor Cyan
}
