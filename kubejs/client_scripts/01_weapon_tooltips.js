// ============================================================================
// 01_weapon_tooltips.js — In-Game Weapon Passive & Tier Tooltips (1.21.1) [v18.2]
// ============================================================================

const WEAPON_TIPS = {
  'kubejs:crimson_shard': ['§c[Boss Currency | Tier 1]', '§7Delivered straight to every participant on Tier 1-2 Boss kills.', '§7Used to forge B-Tier Relics, Assassin Masks, Warp Stones & Reliquary gear (cannot upconvert!).'],
  'kubejs:dread_sigil': ['§d[Boss Currency | Tier 2 ONLY]', '§7Earned ONLY from Tier 2 Bosses (Night Lich, Dead King, Gauntlet, Obsidilith, Golems).', '§7Required to forge B-Tier & A-Tier Class Relics and mid-tier Boss gear.'],
  'kubejs:abyssal_core': ['§5[Boss Currency | Tier 3 ONLY]', '§7Earned ONLY from Tier 3 Bosses (Wither, Dragon, Warden, Traverser, Monstrosity, etc.).', '§7Required to forge A-Tier & S-Tier Relics, Apex Guns, Celestisynth gear & Blood Moon Masks.'],
  'kubejs:eclipse_heart': ['§6[Boss Currency | Tier 4 ONLY]', '§7Earned ONLY from Tier 4 Raid Bosses (Harbinger, Ancient Remnant, Maledictus, Scylla).', '§7Required to forge S-Tier & S+ APEX Relics and Mythic weapons.'],
  'kubejs:sovereign_ember': ['§4[Mythic Boss Currency | Tier 5 TITANS ONLY]', '§7Earned ONLY by conquering Ignis or The Leviathan (Tier 5)!', '§7Required to forge S+ APEX Signature Class Relics & Mythic S+ weapons (Keres / Rainfall).'],
  'kubejs:boss_token_t1': ['§c[Boss Summon Token | Tier 1]', '§7Right-Click in a clear 7x6x7 arena (dry land for land bosses, ocean for Elder Guardian)!', '§eCrouch + Right-Click §7to cycle/choose which Tier 1 Boss to summon.', '§8(30m per-boss fatigue & 60s ritual cooldown still apply)'],
  'kubejs:boss_token_t2': ['§d[Boss Summon Token | Tier 2]', '§7Right-Click in a clear 7x6x7 open arena to summon a Tier 2 Boss!', '§eCrouch + Right-Click §7to choose your target Tier 2 Boss.', '§cRequires: §7Defeating at least 1 Tier 2 Boss naturally first (/slayer).'],
  'kubejs:boss_token_t3': ['§b[Boss Summon Token | Tier 3]', '§7Right-Click in a clear 7x6x7 arena (dry land for land bosses, ocean for Ancient Guardian)!', '§eCrouch + Right-Click §7to choose your target Tier 3 Boss (excl. Ender Dragon).', '§cRequires: §7Defeating at least 1 Tier 3 Boss naturally first (/slayer).'],
  'kubejs:boss_token_t4': ['§6[Boss Summon Token | Tier 4 Raid]', '§7Right-Click in a clear 7x6x7 open arena to summon a Tier 4 Cataclysm Boss!', '§eCrouch + Right-Click §7to choose Harbinger, Remnant, Maledictus, or Scylla.', '§cRequires: §7Defeating at least 1 Tier 4 Boss naturally first (/slayer).'],
  'kubejs:boss_token_t5': ['§4[Mythic Boss Summon Token | Tier 5 Titan]', '§7Right-Click in a clear 7x6x7 arena (dry land for Ignis, open ocean for The Leviathan)!', '§eCrouch + Right-Click §7to choose your Tier 5 Titan.', '§cRequires: §7Defeating at least 1 Tier 5 Titan naturally first (/slayer).'],
  'kubejs:phantom_mask': ['§5[Anonymous Assassin Mask | Curios Head Slot]', '§7Conceals your nametag and hides your identity on PvP kills (Unknown Assassin).', '§7Loses 10 durability per PvP elimination. Repair with Crimson Shard + Phantom Membrane.'],
  'kubejs:bloodmoon_mask': ['§4[Mythic Assassin Mask | Curios Head Slot]', '§7Conceals your nametag and PvP kill identity as Unknown Assassin.', '§7PvP eliminations grant 3s Invisibility + Speed II!'],
  'kubejs:iron_visage': ['§6[Armored Assassin Visage | Helmet or Curios Head]', '§7Netherite-tier armored mask that conceals your nametag and PvP kill identity.'],
  'celestisynth:keres': ['§6[S+ Apex | Dual Sword & Greatsword]', '§7Passive: §eSoul Burn §7(Ignites + Weakness) + stacks Blade Streak & Execute'],
  'celestisynth:rainfall_serenity': ['§6[S+ Apex | Mythic Longbow]', '§7Passive: §aPinpoint Volley §7(Marks Glowing + Weakness; scales w/ Ranged)'],
  'celestisynth:poltergeist': ['§6[S+ Apex | Soul Greataxe]', '§7Passive: §4Sundering Rend §7(+Armor Sunder & Weakness vs Bosses)'],
  'celestisynth:solaris': ['§6[S+ Apex | Solar Katana]', '§7Passive: §6Iaijutsu §7(Every 3rd hit: +22% Slash + Speed I)'],
  'celestisynth:breezebreaker': ['§6[S+ Apex | Gale Greatsword]', '§7Passive: §6Heavy Cleave §7(AoE Sweep + Execute <45% HP)'],
  'celestisynth:frostbound': ['§6[S+ Apex | Glacial Scythe]', "§7Passive: §bReaper's Reach §7(Sweet-Spot >=2.6m + Slowness Chill)"],
  'celestisynth:aquaflora': ['§5[S Tier | Dual Katanas]', '§7Passive: §6Iaijutsu §7(Every 3rd hit: +22% Slash + Speed I)'],
  'celestisynth:crescentia': ['§5[S Tier | Glaive + Off-Hand Shield]', "§7Passive: §bReaper's Reach §7+ counts as Shield for Vanguard Path"],
  'cataclysm:the_incinerator': ['§6[S+ Apex | Ignis Greatsword]', '§7Passive: §eSoul Burn §7+ Heavy Cleave (Dual Sword & Greatsword)'],
  'cataclysm:soul_render': ['§5[S Tier | Cataclysm Polearm]', "§7Passive: §bReaper's Reach §7+ Siphons HP on hit"],
  'cataclysm:gauntlet_of_maelstrom': ['§5[S Tier | Vortex Gauntlet]', '§7Passive: §5Momentum Uppercut §7(3rd hit: +20% Launch + Armor Slam)'],
  'cataclysm:void_forge': ['§9[A Tier | Cataclysm Hammer]', '§7Passive: §eConcussive Slam §7(3rd hit: +18% Shockwave + Slow II)'],
  'cataclysm:ceraunus': ['§6[S+ Apex | Scylla Anchor]', "§7Scales with §cWarrior Polearms §7+ §a+14% Cataclysm Apex Bonus"],
  'cataclysm:astrape': ['§6[S+ Apex | Scylla Lightning Spear]', "§7Scales with §cWarrior Polearms §7+ §a+14% Cataclysm Apex Bonus"],
  'cataclysm:meat_shredder': ['§6[S+ Apex | Harbinger Chainsaw]', "§7Scales with §cWarrior Axes & Greatswords §7+ §a+14% Cataclysm Apex Bonus"],
  'cataclysm:the_annihilator': ['§5[S Tier | Maledictus Hammer]', "§7Scales with §eVanguard Hammers & Warrior Axes §7+ §a+12% Cataclysm Apex Bonus"],
  'cataclysm:wrath_of_the_desert': ['§6[S+ Apex | Remnant Longbow]', "§7Scales with §aRanger Bows §7+ §a+14% Cataclysm Apex Bonus"],
  'cataclysm:cursed_bow': ['§5[S Tier | Maledictus Bow]', "§7Scales with §aRanger Bows §7+ §a+12% Cataclysm Apex Bonus"],
  'cataclysm:bulwark_of_the_flame': ['§6[S+ Apex | Ignis Greatshield]', "§7Full Vanguard Shield Path & §eVanguard Charge / Gravity Bastion §7support"],
  'cataclysm:black_steel_targe': ['§5[S Tier | Armored Targe]', "§7Full Vanguard Shield Path & §eVanguard Charge / Gravity Bastion §7support"],
  'cataclysm:the_immolator': ['§9[A Tier | Flame Cleaver]', '§7Passive: §4Sundering Rend §7(Armor Sunder + Weakness)'],
  'scguns:gauss_rifle': ['§6[S+ Apex | Electromagnetic Sniper]', '§7Passive: §bDeadeye Mark §7(16m+ marks Glowing; +12% vs Marked)'],
  'scguns:jackhammer': ['§6[S+ Apex | Auto-Shotgun]', '§7Passive: §cShellshock §7(<8m Slowness II + Point-Blank Blast)'],
  'scguns:dozier_rl': ['§6[S+ Apex | Rocket Launcher]', '§7Passive: §6Blast Shred §7(Ordnance & Demolitions — Armor Break + AoE Splash)'],
  'scguns:plasgun': ['§5[S Tier | Plasma Rifle]', '§7Passive: §6Thermal Meltdown §7(Ignites + bonus vs Burning)'],
  'farmersdelight:netherite_knife': ['§6[Culinarian Butcher]', '§7Passive: §cTenderize §7(AoE Cleave + Weakness II + Siphon)'],
  'reliquary:handgun': ['§6[Reliquary | Gunslinger Pistol]', '§7Scales with §eGunslinger Pistol Path §7(High Noon 4th/3rd-Shot Crit + Custom Gun Enchants!)'],
  'reliquary:magicbane': ['§5[Reliquary | Arcane Blade]', '§7Scales with §cWarrior Swords §7+ §5Wizard Spell Power §7(up to +22% Spell-Edge bonus)'],
  'reliquary:mercy_cross': ['§e[Reliquary | Sacred Paladin Blade]', '§7Scales with §eVanguard Hammer/Paladin Path §7& §cWarrior Swords §7+ Massive Undead Smite']
};

ItemEvents.modifyTooltips(event => {
  let keys = Object.keys(WEAPON_TIPS);
  for (let i = 0; i < keys.length; i++) {
    let id = keys[i];
    try {
      if (typeof Item !== 'undefined' && typeof Item.exists === 'function' && !Item.exists(id)) continue;
      let lines = WEAPON_TIPS[id].map(s => Text.of(s));
      event.add(id, lines);
    } catch (e) {}
  }
});

// ============================================================================
// [v24.20] Live Client FTB Quests Broken Pink/Black ChapterImage Cleaner
// Uses official FTBQuestsAPI (100% KubeJS ClassFilter-safe!) to strip broken
// decorative image overlays from pre-existing modpack chapters without touching
// any quest icons, text, lines, or rewards!
// ============================================================================
let _clientFtbQuestsApi = null;
try { _clientFtbQuestsApi = Java.loadClass('dev.ftb.mods.ftbquests.api.FTBQuestsAPI'); } catch (e) {}
let _clientQuestImgTick = 0;
let _clientQuestScrubPasses = 0;

function scrubClientQuestBrokenImages() {
  if (_clientFtbQuestsApi == null) return;
  try {
    let api = _clientFtbQuestsApi.api();
    if (api == null) return;
    let qf = api.getQuestFile(true);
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

ClientEvents.tick(event => {
  _clientQuestImgTick++;
  // [v24.28 PERF] Scrub 4x on startup/join (every 2s), then back off to once every 30s (600 ticks)!
  let interval = _clientQuestScrubPasses < 4 ? 40 : 600;
  if (_clientQuestImgTick >= interval) {
    _clientQuestImgTick = 0;
    _clientQuestScrubPasses++;
    scrubClientQuestBrokenImages();
  }
});
