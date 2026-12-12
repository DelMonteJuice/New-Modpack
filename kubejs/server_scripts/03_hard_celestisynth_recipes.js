// ============================================================================
// 03_hard_celestisynth_recipes.js — Boss Economy Progression, Hard Recipes & Assassin Masks
// NeoForge 1.21.1 / KubeJS 2101.7.2 [v18.2]
// ============================================================================

ServerEvents.recipes(event => {
  const has = id => {
    try { return typeof Item !== 'undefined' && typeof Item.exists === 'function' && Item.exists(id); } catch (e) { return false; }
  };
  const safeShaped = (out, pattern, key) => {
    try {
      if (!has(out)) return;
      let keys = Object.keys(key);
      for (let i = 0; i < keys.length; i++) {
        let v = key[keys[i]];
        if (typeof v === 'string' && !v.startsWith('#') && !has(v)) return;
      }
      event.shaped(out, pattern, key);
    } catch (e) {}
  };
  const safeShapeless = (out, inputs) => {
    try {
      if (!has(out)) return;
      for (let i = 0; i < inputs.length; i++) {
        let v = inputs[i];
        if (typeof v === 'string' && !v.startsWith('#') && !has(v)) return;
      }
      event.shapeless(out, inputs);
    } catch (e) {}
  };

  // ---------------------------------------------------------------------------
  // 1. ANONYMOUS ASSASSIN MASKS (Crafted with Boss Currencies)
  // ---------------------------------------------------------------------------
  safeShaped('kubejs:phantom_mask', [
    'PMP',
    'ASA',
    'LCL'
  ], {
    P: 'minecraft:phantom_membrane',
    M: 'minecraft:tinted_glass',
    A: 'minecraft:amethyst_shard',
    S: 'kubejs:crimson_shard',
    L: 'minecraft:leather',
    C: 'minecraft:crying_obsidian'
  });

  safeShaped('kubejs:bloodmoon_mask', [
    'ENE',
    'CMC',
    'RNR'
  ], {
    E: 'minecraft:echo_shard',
    N: 'minecraft:netherite_scrap',
    C: 'kubejs:abyssal_core',
    M: 'kubejs:phantom_mask',
    R: 'minecraft:redstone_block'
  });

  safeShaped('kubejs:iron_visage', [
    'ISI',
    'IHI',
    'GIG'
  ], {
    I: 'minecraft:iron_block',
    S: 'kubejs:crimson_shard',
    H: 'minecraft:netherite_helmet',
    G: 'minecraft:gold_ingot'
  });

  // Mask Repair Recipes (Economy sink)
  safeShapeless('kubejs:phantom_mask', ['kubejs:phantom_mask', 'kubejs:crimson_shard', 'minecraft:phantom_membrane']);
  safeShapeless('kubejs:bloodmoon_mask', ['kubejs:bloodmoon_mask', 'kubejs:crimson_shard', 'minecraft:phantom_membrane']);
  safeShapeless('kubejs:iron_visage', ['kubejs:iron_visage', 'kubejs:crimson_shard', 'minecraft:iron_ingot']);

  // ---------------------------------------------------------------------------
  // 2. NO TIER-SKIPPING! [v22.0]
  //    Currency upconversion is REMOVED so players MUST climb all 5 Boss Tiers:
  //    T1 Crimson Shard -> T2 Dread Sigil -> T3 Abyssal Core -> T4 Eclipse Heart -> T5 Sovereign Ember!
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // 3. HARDER CELESTISYNTH ENDGAME RECIPES (Requires Boss Currencies + Create)
  // ---------------------------------------------------------------------------
  const celestiApex = ['celestisynth:keres', 'celestisynth:rainfall_serenity'];
  for (let i = 0; i < celestiApex.length; i++) {
    let wid = celestiApex[i];
    if (!has(wid)) continue;
    event.remove({ output: wid });
    safeShaped(wid, [
      'ESE',
      'PNP',
      'AHA'
    ], {
      E: 'kubejs:eclipse_heart',
      S: 'kubejs:sovereign_ember',
      P: has('create:precision_mechanism') ? 'create:precision_mechanism' : 'minecraft:netherite_ingot',
      N: 'minecraft:netherite_ingot',
      A: 'kubejs:abyssal_core',
      H: 'minecraft:nether_star'
    });
  }

  const celestiHigh = [
    'celestisynth:solaris',
    'celestisynth:breezebreaker',
    'celestisynth:poltergeist',
    'celestisynth:frostbound',
    'celestisynth:aquaflora',
    'celestisynth:crescentia'
  ];
  const celestiCatalysts = {
    'celestisynth:solaris': 'minecraft:blaze_rod',
    'celestisynth:breezebreaker': 'minecraft:phantom_membrane',
    'celestisynth:poltergeist': 'minecraft:wither_skeleton_skull',
    'celestisynth:frostbound': 'minecraft:blue_ice',
    'celestisynth:aquaflora': 'minecraft:heart_of_the_sea',
    'celestisynth:crescentia': 'minecraft:shield'
  };
  for (let i = 0; i < celestiHigh.length; i++) {
    let wid = celestiHigh[i];
    if (!has(wid)) continue;
    event.remove({ output: wid });
    safeShaped(wid, [
      'ACA',
      'PNP',
      'SCS'
    ], {
      A: 'kubejs:abyssal_core',
      C: celestiCatalysts[wid] || 'minecraft:amethyst_cluster',
      P: has('create:precision_mechanism') ? 'create:precision_mechanism' : 'minecraft:diamond_block',
      N: 'minecraft:netherite_ingot',
      S: 'kubejs:dread_sigil'
    });
  }

  // ---------------------------------------------------------------------------
  // 4. HARDER SCORCHED GUNS APEX FIREARMS
  // ---------------------------------------------------------------------------
  const apexGuns = [
    ['scguns:gauss_rifle', 'minecraft:lightning_rod'],
    ['scguns:jackhammer', 'minecraft:blaze_powder'],
    ['scguns:dozier_rl', 'minecraft:tnt'],
    ['scguns:plasgun', 'minecraft:beacon'],
    ['scguns:astella', 'minecraft:ender_eye'],
    ['scguns:lockewood', 'minecraft:spyglass'],
    ['scguns:rocket_rifle', 'minecraft:fire_charge'],
    ['scguns:laser_musket', 'minecraft:amethyst_block']
  ];
  for (let i = 0; i < apexGuns.length; i++) {
    let [gid, cat] = apexGuns[i];
    if (!has(gid)) continue;
    event.remove({ output: gid });
    safeShaped(gid, [
      'ACA',
      'PNP',
      'SRS'
    ], {
      A: 'kubejs:abyssal_core',
      C: cat,
      P: has('create:precision_mechanism') ? 'create:precision_mechanism' : 'minecraft:netherite_scrap',
      N: 'minecraft:netherite_ingot',
      S: 'kubejs:dread_sigil',
      R: 'minecraft:redstone_block'
    });
  }

  // ---------------------------------------------------------------------------
  // 5. HARDER HIGH-TIER MAGIC, RELIQUARY & UTILITY ITEMS
  // ---------------------------------------------------------------------------
  if (has('irons_spellbooks:legendary_ink') && has('irons_spellbooks:epic_ink')) {
    event.remove({ output: 'irons_spellbooks:legendary_ink' });
    safeShaped('irons_spellbooks:legendary_ink', [
      'EAE',
      'CIC',
      'EAE'
    ], {
      E: 'minecraft:echo_shard',
      A: 'kubejs:abyssal_core',
      C: 'minecraft:amethyst_cluster',
      I: 'irons_spellbooks:epic_ink'
    });
  }

  const reliquaryGated = [
    ['reliquary:handgun', 'minecraft:gold_block'],
    ['reliquary:magicbane', 'minecraft:enchanted_book'],
    ['reliquary:mercy_cross', 'minecraft:totem_of_undying']
  ];
  for (let i = 0; i < reliquaryGated.length; i++) {
    let [rid, cat] = reliquaryGated[i];
    if (!has(rid)) continue;
    event.remove({ output: rid });
    safeShaped(rid, [
      'SCS',
      'PDP',
      'SCS'
    ], {
      S: 'kubejs:crimson_shard',
      C: cat,
      P: has('create:precision_mechanism') ? 'create:precision_mechanism' : 'minecraft:diamond',
      D: 'minecraft:diamond_block'
    });
  }

  if (has('waystones:warp_stone')) {
    event.remove({ output: 'waystones:warp_stone' });
    safeShaped('waystones:warp_stone', [
      'AEA',
      'ESE',
      'AEA'
    ], {
      A: 'minecraft:amethyst_shard',
      E: 'minecraft:ender_pearl',
      S: 'kubejs:crimson_shard'
    });
  }

  if (has('sophisticatedbackpacks:netherite_upgrade')) {
    event.remove({ output: 'sophisticatedbackpacks:netherite_upgrade' });
    safeShaped('sophisticatedbackpacks:netherite_upgrade', [
      'ANA',
      'NUN',
      'ANA'
    ], {
      A: 'kubejs:abyssal_core',
      N: 'minecraft:netherite_ingot',
      U: has('sophisticatedbackpacks:diamond_upgrade') ? 'sophisticatedbackpacks:diamond_upgrade' : 'minecraft:diamond_block'
    });
  }

  // --- Anti-WMD / Anti-Black-Hole Missile Safeguard (v18.3) ---
  // Defense-in-depth: even if an enhanced shells / nuke addon is left installed,
  // strip crafting recipes for black-hole, singularity, H-bomb, and nuclear warheads.
  try {
    event.remove({ output: /cbc.*:(.*(nuke|nuclear|h_?bomb|singularity|black_?hole|thermo|antimatter).*)/ });
    event.remove({ output: /create.*:(.*(nuke|nuclear|h_?bomb|singularity|black_?hole|thermo|antimatter).*)/ });
  } catch (e) {}
});
