===================================================================
  RPG Pack v24.31.2 — PvP + Pity Boss RNG + Dungeon XP + Quests
===================================================================

WHAT THIS INSTALLS:
  1. kubejs/server_scripts/09_pvp_ruleset.js          (Full Note 1 PvP layer)
  2. kubejs/server_scripts/10_rng_boss_materials.js   (Fair RNG Boss Materials + Persistent Bad-Luck Pity + Fair Boss Tokens; ALL 85 Relics craftable!)
  3. kubejs/server_scripts/11_dungeon_structure_xp.js (1.65x-1.75x Dungeon Structure Skill XP + Persistent 3x3x3 Spawner Anti-Abuse + Spawner-Clear Bonus!)
  4. config/ftbquests/quests/chapters/pvp_boss_rng_and_dungeons.snbt (NEW 12-quest chapter covering PvP, Boss RNG Pity & Dungeon XP!)
  5. kubejs/assets/ftbquests/ftb_quests_theme.txt     (Official FTB Library dark slate theme — ZERO purple-and-black missing-texture tiles!)
  6. Automatic, syntax-verified patching of 01, 02, 07, 08, AND config/ftbquests/quests/lang/en_us.snbt (with .bak backups!)

HOW TO INSTALL (10 SECONDS — NO PYTHON NEEDED ON WINDOWS):
1. Back up Modpackserver/kubejs/server_scripts/, Modpackserver/config/ftbquests/, and /world.
2. Extract ALL files from this zip directly into your Modpackserver/ root folder
   (the folder containing kubejs/, config/, and mods/).
3. Double-click:  INSTALL_NOTE1_WINDOWS.bat
   (On Linux/Mac/Panel instead, run:  python3 apply_note1_patches.py)
   -> Confirm all 31 JS patches + en_us.snbt print [OK], and all 7 JS + 2 SNBT files pass [VERIFY]!
4. Start the server (or run /reload).
5. Client Theme Tip (Optional): Also copy kubejs/assets/ftbquests/ftb_quests_theme.txt
   to client folders if anyone had an old broken theme, then press F3+T in-game!
6. In-game verification:
   - /packcheck    -> Zero KubeJS/Rhino errors
   - /pvpcheck     -> 07<->09 Bridge Handoff: OK
   - /bosscheck    -> 02<->10 Boss Loot Hooks: OK, Persistent Pity: OK, ~85 Relics INTACT
   - /dungeoncheck -> 08<->11 Anti-Farm Hook: OK, PersistLock=true
   - Open Quest Book -> Open "PvP, Boss RNG & Dungeon Mastery" chapter (all 12 quests & icons crisp, dark background, zero purple/black tiles!)
