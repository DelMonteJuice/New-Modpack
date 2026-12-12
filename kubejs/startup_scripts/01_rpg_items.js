// ============================================================================
// 01_rpg_items.js — Boss Economy Currencies & Anonymous Assassin Masks [v18.2]
// NeoForge 1.21.1 / KubeJS 2101.7.2
// ============================================================================

// Shared cross-script bridge (global is writable in startup_scripts, read-only in server_scripts)
if (typeof global.rpgBridge === 'undefined') {
  global.rpgBridge = {
    isRegisteredBoss: null,
    getPlayerEnch: null,
    getMaskType: null,
    isMasked: null,
    getPlayerDamageShare: null,
    isFarmThrottled: null,
    inSplashBurst: false,
    spawnFx: null,
    spawnRingFx: null,
    spawnExpandingShockwaveFx: null,
    spawnImpactFlashFx: null,
    spawnVortexImplosionFx: null,
    spawnStarburstFx: null,
    spawnHelixFx: null,
    spawnBeaconFx: null,
    playFxSound: null,
    lastRawBowDmg: {},
    lastRawGunDmg: {}
  };
}

StartupEvents.registry('item', event => {
  event.create('crimson_shard')
    .displayName('Crimson Shard')
    .maxStackSize(64)
    .rarity('uncommon');

  event.create('dread_sigil')
    .displayName('Dread Sigil')
    .maxStackSize(64)
    .rarity('uncommon')
    .glow(true);

  event.create('abyssal_core')
    .displayName('Abyssal Core')
    .maxStackSize(64)
    .rarity('rare')
    .glow(true);

  event.create('eclipse_heart')
    .displayName('Eclipse Heart')
    .maxStackSize(64)
    .rarity('epic')
    .glow(true);

  event.create('sovereign_ember')
    .displayName('Sovereign Ember')
    .maxStackSize(64)
    .rarity('epic')
    .glow(true);

  // [v23.2] Craftable Boss Summoning Tokens (Tier 1 - Tier 5 | Max Stack 4)
  event.create('boss_token_t1')
    .displayName('Crimson Summoning Token')
    .maxStackSize(4)
    .rarity('uncommon')
    .glow(true);

  event.create('boss_token_t2')
    .displayName('Dread Summoning Token')
    .maxStackSize(4)
    .rarity('uncommon')
    .glow(true);

  event.create('boss_token_t3')
    .displayName('Abyssal Summoning Token')
    .maxStackSize(4)
    .rarity('rare')
    .glow(true);

  event.create('boss_token_t4')
    .displayName('Eclipse Summoning Token')
    .maxStackSize(4)
    .rarity('epic')
    .glow(true);

  event.create('boss_token_t5')
    .displayName('Sovereign Summoning Token')
    .maxStackSize(4)
    .rarity('epic')
    .glow(true);

  // Curios Head Slot Masks (keep your main helmet!)
  event.create('phantom_mask')
    .displayName('Phantom Mask')
    .unstackable()
    .maxDamage(120)
    .rarity('rare');

  event.create('bloodmoon_mask')
    .displayName('Blood Moon Mask')
    .unstackable()
    .maxDamage(240)
    .rarity('epic')
    .glow(true);

  // Iron Visage: Netherite-tier Helmet OR Curios Head Slot
  try {
    let visage = event.create('iron_visage', 'helmet')
      .displayName('Iron Visage')
      .maxDamage(420)
      .rarity('rare');
    if (typeof visage.tier === 'function') visage.tier('netherite');
  } catch (e) {
    event.create('iron_visage')
      .displayName('Iron Visage')
      .unstackable()
      .maxDamage(420)
      .rarity('rare');
  }
});

