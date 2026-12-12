// ============================================================================
// 04_starter_kit.js — Starter Kit + Strict 1-Class Lock Enforcement [v17.0]
// ============================================================================

const CORE_CATEGORIES = [
  'rpg_pack:core_stats',
  'rpg_pack:class_mastery'
];

const OATH_TO_FOCUS_CAT = [
  ['oath_warrior', 'rpg_pack:focus_warrior'],
  ['oath_tank', 'rpg_pack:focus_tank'],
  ['oath_mage', 'rpg_pack:focus_mage'],
  ['oath_archer', 'rpg_pack:focus_archer'],
  ['oath_gunslinger', 'rpg_pack:focus_gunslinger'],
  ['oath_engineer', 'rpg_pack:focus_engineer'],
  ['oath_cook', 'rpg_pack:focus_cook']
];

function starterPlayerName(player) {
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

PlayerEvents.loggedIn(event => {
  let player = event.player;
  if (player == null) return;
  let uname = starterPlayerName(player);
  let isBrandNewPlayer = !player.persistentData.getBoolean('rpg_starter_kit_given');

  if (player.server != null && uname) {
    player.server.scheduleInTicks(20, () => {
      try {
        if (player == null || (typeof player.isRemoved === 'function' && player.isRemoved())) return;
      } catch (e) { return; }

      for (let i = 0; i < CORE_CATEGORIES.length; i++) {
        try { player.server.runCommandSilent(`puffish_skills category unlock ${uname} ${CORE_CATEGORIES[i]}`); } catch (e) {}
      }

      let pTags = player.tags;
      for (let i = 0; i < OATH_TO_FOCUS_CAT.length; i++) {
        let [oathTag, focusCat] = OATH_TO_FOCUS_CAT[i];
        if (pTags.contains(oathTag)) {
          try { player.server.runCommandSilent(`puffish_skills category unlock ${uname} ${focusCat}`); } catch (e) {}
        } else {
          try { player.server.runCommandSilent(`puffish_skills category lock ${uname} ${focusCat}`); } catch (e) {}
        }
      }

      if (isBrandNewPlayer) {
        player.persistentData.putBoolean('rpg_v18_migrated', true);
      } else if (!player.persistentData.getBoolean('rpg_v18_migrated')) {
        player.persistentData.putBoolean('rpg_v18_migrated', true);
        player.tell(Text.darkRed('[v24.28 Performance Optimized (85 Relics + Active Dungeon Loot + Full Bug Audit)] ').append(Text.gold('Boss Currency Economy, 126 Custom Enchants (85 Oath-Bound Craftable Boss Relics) (Manual Hitscan/All-Block Wallbang/Thermal Scope), Anonymous Assassin Masks, Fair Class Relics & Anti-Farm Guards are now LIVE! Type /packcheck to inspect.')));
      }
    });
  }

  if (!isBrandNewPlayer) return;

  const giveSafe = (id, count) => {
    try {
      let stack = Item.of(id, count);
      if (!stack.isEmpty()) player.give(stack);
    } catch (e) {}
  };

  giveSafe('ftbquests:book', 1);
  giveSafe('sophisticatedbackpacks:backpack', 1);
  giveSafe('waystones:warp_scroll', 2);
  giveSafe('farmersdelight:beef_stew', 4);
  giveSafe('minecraft:torch', 16);

  player.persistentData.putBoolean('rpg_starter_kit_given', true);

  player.tell(Text.darkRed('=================================================='));
  player.tell(Text.gold(' Welcome to the RPG Sandbox [v24.28 Performance Optimized (85 Relics + Active Dungeon Loot + Full Bug Audit)]!'));
  player.tell(Text.white('• Press [K] for 280-node Core Roots & 357-node Class Mastery.'));
  player.tell(Text.white('• Choosing a Class Oath unlocks its exclusive 55-node Focus Tree!'));
  player.tell(Text.white('• XP is earned through real combat & Boss hunts (no mining/AFK cheeses).'));
  player.tell(Text.white('• Commands: /slayer, /respec, /pathcheck, /raidstats, /packcheck, /enchdebug, /testaim, /testfx'));
  player.tell(Text.white('• Friendly Fire is ON! Use /ftbteams party create to squad up safely.'));
  player.tell(Text.darkRed('=================================================='));
});


// ============================================================================
// [v24.20] Live Server FTB Quests Broken Pink/Black ChapterImage Cleaner
// ============================================================================
let _srvFtbQuestsApi = null;
try { _srvFtbQuestsApi = Java.loadClass('dev.ftb.mods.ftbquests.api.FTBQuestsAPI'); } catch (e) {}

function scrubServerQuestBrokenImages() {
  if (_srvFtbQuestsApi == null) return;
  try {
    let api = _srvFtbQuestsApi.api();
    if (api == null) return;
    let qf = api.getQuestFile(false);
    if (qf == null) return;
    let chapters = [];
    try {
      if (typeof qf.forAllChapters === 'function') {
        qf.forAllChapters(ch => { if (ch != null) chapters.push(ch); });
      }
    } catch (e1) {}
    if (chapters.length === 0) {
      try {
        if (typeof qf.getChapterGroups === 'function') {
          let groups = qf.getChapterGroups();
          for (let g = 0; g < groups.size(); g++) {
            let grp = groups.get(g);
            if (grp == null || typeof grp.getChapters !== 'function') continue;
            let chs = grp.getChapters();
            for (let c = 0; c < chs.size(); c++) chapters.push(chs.get(c));
          }
        }
      } catch (e2) {}
    }
    for (let i = 0; i < chapters.length; i++) {
      let ch = chapters[i];
      if (ch == null) continue;
      let imgs = null;
      try { imgs = typeof ch.getImages === 'function' ? ch.getImages() : ch.images; } catch (e3) {}
      if (imgs == null || imgs.size() === 0) continue;
      let snap = [];
      for (let j = 0; j < imgs.size(); j++) snap.push(imgs.get(j));
      for (let j = 0; j < snap.length; j++) {
        try {
          if (typeof ch.removeImage === 'function') ch.removeImage(snap[j]);
          else if (typeof imgs.remove === 'function') imgs.remove(snap[j]);
        } catch (e4) {}
      }
      try {
        if (imgs.size() > 0 && typeof imgs.clear === 'function') imgs.clear();
      } catch (e5) {}
    }
  } catch (e) {}
}

ServerEvents.loaded(event => {
  scrubServerQuestBrokenImages();
  try { event.server.scheduleInTicks(40, () => scrubServerQuestBrokenImages()); } catch (e) {}
});
