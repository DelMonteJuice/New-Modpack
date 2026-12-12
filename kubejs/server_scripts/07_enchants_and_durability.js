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
// 07_enchants_and_durability.js — 77 Custom Enchants (35 Fair Class Boss Relics)
// + Sniper Thermal Scope, Homing Seeker Rounds, Solid-Block Wall-Phase,
// + Outward Knockback Shockwaves, Anti-Pellet Durability & PvP/Boss Caps
// NeoForge 1.21.1 / KubeJS 2101.7.2 [v18.2 Anti-Cheese + Over-Enchant Clamp]
// ============================================================================

const EnchDataComponents = Java.loadClass('net.minecraft.core.component.DataComponents');
const EnchIncomingEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent');
const EnchPostDamageEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post');
const EnchLivingEntity = Java.loadClass('net.minecraft.world.entity.LivingEntity');
const EnchRegistries = Java.loadClass('net.minecraft.core.registries.Registries');
const EnchBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const EnchResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
const EnchBlockPos = Java.loadClass('net.minecraft.core.BlockPos');
const EnchEquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot');
const EnchAABB = Java.loadClass('net.minecraft.world.phys.AABB');
let EnchHelper = null;
let EnchParticleTypes = null;
let EnchSoundSource = null;
try { EnchHelper = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper'); } catch (e) {}
try { EnchParticleTypes = Java.loadClass('net.minecraft.core.particles.ParticleTypes'); } catch (e) {}
try { EnchSoundSource = Java.loadClass('net.minecraft.sounds.SoundSource'); } catch (e) {}

let EnchArmorHurtEvent = null;
let EnchShieldBlockEvent = null;
let EnchProjectileImpactEvent = null;
let EnchEventPriority = null;
let EnchFTBTeamsAPI = null;
let EnchMobEffectInstance = null;
let EnchEntityJoinLevelEvent = null;
let EnchScgunsFirePostEvent = null;
let EnchMotionPacket = null;
let EnchRightClickItemEvent = null;
let EnchAnvilUpdateEvent = null;
let EnchAttrModifier = null;
let EnchAttrOp = null;
let EnchServerBossEvent = null;
let EnchBossBarColor = null;
let EnchBossBarOverlay = null;
let EnchComponent = null;
try { EnchServerBossEvent = Java.loadClass('net.minecraft.server.level.ServerBossEvent'); } catch (e) {}
try { EnchBossBarColor = Java.loadClass('net.minecraft.world.BossEvent$BossBarColor'); } catch (e) {}
try { EnchBossBarOverlay = Java.loadClass('net.minecraft.world.BossEvent$BossBarOverlay'); } catch (e) {}
try { EnchComponent = Java.loadClass('net.minecraft.network.chat.Component'); } catch (e) {}
try { EnchMotionPacket = Java.loadClass('net.minecraft.network.protocol.game.ClientboundSetEntityMotionPacket'); } catch (e) {}
try { EnchRightClickItemEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickItem'); } catch (e) {}
try { EnchAnvilUpdateEvent = Java.loadClass('net.neoforged.neoforge.event.AnvilUpdateEvent'); } catch (e) {}
try { EnchAttrModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier'); } catch (e) {}
try { EnchAttrOp = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation'); } catch (e) {}
let EnchIssSpellCastEvent = null;
try { EnchEntityJoinLevelEvent = Java.loadClass('net.neoforged.neoforge.event.entity.EntityJoinLevelEvent'); } catch (e) {}
try { EnchScgunsFirePostEvent = Java.loadClass('top.ribs.scguns.event.GunFireEvent$Post'); } catch (e) {}
try { EnchIssSpellCastEvent = Java.loadClass('io.redspace.ironsspellbooks.api.events.SpellOnCastEvent'); } catch (e) {}
try { EnchArmorHurtEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.ArmorHurtEvent'); } catch (e) {}
try { EnchShieldBlockEvent = Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingShieldBlockEvent'); } catch (e) {}
try { EnchProjectileImpactEvent = Java.loadClass('net.neoforged.neoforge.event.entity.ProjectileImpactEvent'); } catch (e) {}
try { EnchEventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority'); } catch (e) {}
try { EnchFTBTeamsAPI = Java.loadClass('dev.ftb.mods.ftbteams.api.FTBTeamsAPI'); } catch (e) {}
try { EnchMobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance'); } catch (e) {}

const EXPECTED_CUSTOM_ENCHANTS = [
  // Original 44
  'rpg_pack:bloodthirst', 'rpg_pack:sundering', 'rpg_pack:executioner', 'rpg_pack:long_reach',
  'rpg_pack:duelist_tempo', 'rpg_pack:boss_bane', 'rpg_pack:blood_frenzy', 'rpg_pack:deadeye',
  'rpg_pack:high_velocity', 'rpg_pack:hollow_point', 'rpg_pack:armor_shredder', 'rpg_pack:phantom_salvo',
  'rpg_pack:arcane_reservoir', 'rpg_pack:mana_flow', 'rpg_pack:quickcast', 'rpg_pack:spellforce',
  'rpg_pack:chronomancy', 'rpg_pack:adamant_plating', 'rpg_pack:vitality', 'rpg_pack:steadfast',
  'rpg_pack:aegis_parry', 'rpg_pack:last_stand', 'rpg_pack:windstride', 'rpg_pack:architect_reach',
  'rpg_pack:living_steel', 'rpg_pack:feast_blessing',
  'rpg_pack:ballistic_accelerator', 'rpg_pack:rifled_barrel', 'rpg_pack:tracer_rounds', 'rpg_pack:steady_aim',
  'rpg_pack:apex_railcharge', 'rpg_pack:shadowstrike', 'rpg_pack:venom_edge', 'rpg_pack:frostbite_edge',
  'rpg_pack:colossus_breaker', 'rpg_pack:soul_reaver', 'rpg_pack:arcane_echo', 'rpg_pack:mana_siphon',
  'rpg_pack:spellward', 'rpg_pack:astral_overdrive', 'rpg_pack:bastion_guard', 'rpg_pack:phantom_step',
  'rpg_pack:second_wind', 'rpg_pack:celestial_ward',
  // v18.0 (19)
  'rpg_pack:thermal_optics', 'rpg_pack:seeker_rounds', 'rpg_pack:phase_rounds', 'rpg_pack:phantom_arrow',
  'rpg_pack:silencer_baffle', 'rpg_pack:gravity_draw', 'rpg_pack:parry_riposte', 'rpg_pack:sundering_wave',
  'rpg_pack:bulwark_nova', 'rpg_pack:unyielding_soul', 'rpg_pack:null_barrier', 'rpg_pack:arcane_cataclysm',
  'rpg_pack:spell_leech', 'rpg_pack:kinetic_overclock', 'rpg_pack:overdrive_chassis', 'rpg_pack:blast_deflector',
  'rpg_pack:royal_banquet', 'rpg_pack:searing_cleaver',
  // v18.1 (14 New Fair Class Boss Relics)
  'rpg_pack:crimson_tempest', 'rpg_pack:titan_cleave', 'rpg_pack:aegis_reflect', 'rpg_pack:martyr_vow',
  'rpg_pack:leyline_surge', 'rpg_pack:prismatic_rift', 'rpg_pack:starfall_volley', 'rpg_pack:windpiercer',
  'rpg_pack:ricochet_slug', 'rpg_pack:deadman_chamber', 'rpg_pack:tesla_coil', 'rpg_pack:siege_capacitor',
  'rpg_pack:ambrosia_aura', 'rpg_pack:hearthfire_baste',
  // v20.0 (14 New Endgame Boss Relics — 49 Boss Relics / 91 Total!)
  'rpg_pack:phantom_guillotine', 'rpg_pack:blood_pact', 'rpg_pack:gravity_bastion', 'rpg_pack:citadel_dome',
  'rpg_pack:mirror_swap', 'rpg_pack:silence_hex', 'rpg_pack:ricochet_feather', 'rpg_pack:duelist_rhythm',
  'rpg_pack:ghost_ghillie', 'rpg_pack:quickdraw_holster', 'rpg_pack:orbital_laser', 'rpg_pack:auto_turret_drone',
  'rpg_pack:aromatic_broth', 'rpg_pack:iron_stomach',
  // v21.0 (8 Non-Sniper Gun Archetype Boss Relics — 57 Boss Relics / 99 Total!)
  'rpg_pack:fan_the_hammer', 'rpg_pack:outlaws_roll', 'rpg_pack:dragons_breath', 'rpg_pack:concussion_slug',
  'rpg_pack:overheat_spool', 'rpg_pack:suppressing_fire', 'rpg_pack:cluster_warhead', 'rpg_pack:bunker_buster',
  // v22.0 (19 New OP Balanced Class Relics — 76 Boss Relics / 118 Total!)
  'rpg_pack:berserkers_nova', 'rpg_pack:warlords_leap', 'rpg_pack:ironblood_parry',
  'rpg_pack:juggernauts_wrath', 'rpg_pack:titans_aegis', 'rpg_pack:earthshaker_slam',
  'rpg_pack:arcane_singularity', 'rpg_pack:spellwarp_cloak',
  'rpg_pack:tempest_barrage', 'rpg_pack:hawks_eye', 'rpg_pack:zephyr_mantle', 'rpg_pack:piercing_quiver',
  'rpg_pack:aether_railcannon', 'rpg_pack:shockwave_thrusters', 'rpg_pack:chrono_repair_core', 'rpg_pack:magnetic_snare',
  'rpg_pack:divine_feast', 'rpg_pack:pepper_spray', 'rpg_pack:chefs_resolve',
  // v23.0 (8 Class-Completing OP Balanced Boss Relics — 84 Craftable Relics / 126 Total!)
  'rpg_pack:warlords_crown', 'rpg_pack:vanguard_charge', 'rpg_pack:astral_obliteration', 'rpg_pack:eclipse_volley',
  'rpg_pack:tactical_visor', 'rpg_pack:kevlar_reactive_rig', 'rpg_pack:clockwork_overdrive', 'rpg_pack:sugar_rush_stride',
  'rpg_pack:ballistic_greaves'
];

const MAX_ENCH_LEVELS = {
  'rpg_pack:bloodthirst': 3, 'rpg_pack:sundering': 3, 'rpg_pack:executioner': 3, 'rpg_pack:long_reach': 3,
  'rpg_pack:duelist_tempo': 3, 'rpg_pack:boss_bane': 3, 'rpg_pack:blood_frenzy': 2, 'rpg_pack:deadeye': 3,
  'rpg_pack:high_velocity': 3, 'rpg_pack:hollow_point': 3, 'rpg_pack:armor_shredder': 3, 'rpg_pack:phantom_salvo': 2,
  'rpg_pack:arcane_reservoir': 3, 'rpg_pack:mana_flow': 3, 'rpg_pack:quickcast': 3, 'rpg_pack:spellforce': 3,
  'rpg_pack:chronomancy': 2, 'rpg_pack:adamant_plating': 3, 'rpg_pack:vitality': 3, 'rpg_pack:steadfast': 3,
  'rpg_pack:aegis_parry': 3, 'rpg_pack:last_stand': 2, 'rpg_pack:windstride': 3, 'rpg_pack:architect_reach': 3,
  'rpg_pack:living_steel': 3, 'rpg_pack:feast_blessing': 2,
  'rpg_pack:ballistic_accelerator': 3, 'rpg_pack:rifled_barrel': 3, 'rpg_pack:tracer_rounds': 3, 'rpg_pack:steady_aim': 3,
  'rpg_pack:apex_railcharge': 2, 'rpg_pack:shadowstrike': 3, 'rpg_pack:venom_edge': 3, 'rpg_pack:frostbite_edge': 3,
  'rpg_pack:colossus_breaker': 3, 'rpg_pack:soul_reaver': 2, 'rpg_pack:arcane_echo': 3, 'rpg_pack:mana_siphon': 3,
  'rpg_pack:spellward': 3, 'rpg_pack:astral_overdrive': 2, 'rpg_pack:bastion_guard': 3, 'rpg_pack:phantom_step': 3,
  'rpg_pack:second_wind': 3, 'rpg_pack:celestial_ward': 2,
  'rpg_pack:thermal_optics': 2, 'rpg_pack:seeker_rounds': 2, 'rpg_pack:phase_rounds': 3, 'rpg_pack:phantom_arrow': 3,
  'rpg_pack:silencer_baffle': 3, 'rpg_pack:gravity_draw': 2, 'rpg_pack:parry_riposte': 3, 'rpg_pack:sundering_wave': 2,
  'rpg_pack:bulwark_nova': 2, 'rpg_pack:unyielding_soul': 3, 'rpg_pack:null_barrier': 2, 'rpg_pack:arcane_cataclysm': 2,
  'rpg_pack:spell_leech': 3, 'rpg_pack:kinetic_overclock': 2, 'rpg_pack:overdrive_chassis': 2, 'rpg_pack:blast_deflector': 3,
  'rpg_pack:royal_banquet': 2, 'rpg_pack:searing_cleaver': 2,
  'rpg_pack:crimson_tempest': 2, 'rpg_pack:titan_cleave': 2, 'rpg_pack:aegis_reflect': 2, 'rpg_pack:martyr_vow': 2,
  'rpg_pack:leyline_surge': 2, 'rpg_pack:prismatic_rift': 2, 'rpg_pack:starfall_volley': 2, 'rpg_pack:windpiercer': 2,
  'rpg_pack:ricochet_slug': 2, 'rpg_pack:deadman_chamber': 2, 'rpg_pack:tesla_coil': 2, 'rpg_pack:siege_capacitor': 2,
  'rpg_pack:ambrosia_aura': 2, 'rpg_pack:hearthfire_baste': 2,
  'rpg_pack:phantom_guillotine': 2, 'rpg_pack:blood_pact': 2, 'rpg_pack:gravity_bastion': 2, 'rpg_pack:citadel_dome': 2,
  'rpg_pack:mirror_swap': 2, 'rpg_pack:silence_hex': 2, 'rpg_pack:ricochet_feather': 2, 'rpg_pack:duelist_rhythm': 2,
  'rpg_pack:ghost_ghillie': 2, 'rpg_pack:quickdraw_holster': 2, 'rpg_pack:orbital_laser': 2, 'rpg_pack:auto_turret_drone': 2,
  'rpg_pack:aromatic_broth': 2, 'rpg_pack:iron_stomach': 2,
  'rpg_pack:fan_the_hammer': 2, 'rpg_pack:outlaws_roll': 2, 'rpg_pack:dragons_breath': 2, 'rpg_pack:concussion_slug': 2,
  'rpg_pack:overheat_spool': 2, 'rpg_pack:suppressing_fire': 2, 'rpg_pack:cluster_warhead': 2, 'rpg_pack:bunker_buster': 2,
  'rpg_pack:berserkers_nova': 2, 'rpg_pack:warlords_leap': 2, 'rpg_pack:ironblood_parry': 2,
  'rpg_pack:juggernauts_wrath': 2, 'rpg_pack:titans_aegis': 2, 'rpg_pack:earthshaker_slam': 2,
  'rpg_pack:arcane_singularity': 2, 'rpg_pack:spellwarp_cloak': 2,
  'rpg_pack:tempest_barrage': 2, 'rpg_pack:hawks_eye': 2, 'rpg_pack:zephyr_mantle': 2, 'rpg_pack:piercing_quiver': 2,
  'rpg_pack:aether_railcannon': 2, 'rpg_pack:shockwave_thrusters': 2, 'rpg_pack:chrono_repair_core': 2, 'rpg_pack:magnetic_snare': 2,
  'rpg_pack:divine_feast': 2, 'rpg_pack:pepper_spray': 2, 'rpg_pack:chefs_resolve': 2,
  'rpg_pack:warlords_crown': 2, 'rpg_pack:vanguard_charge': 2, 'rpg_pack:astral_obliteration': 2, 'rpg_pack:eclipse_volley': 2,
  'rpg_pack:tactical_visor': 2, 'rpg_pack:kevlar_reactive_rig': 2, 'rpg_pack:clockwork_overdrive': 2, 'rpg_pack:sugar_rush_stride': 2,
  'rpg_pack:ballistic_greaves': 2
};

// [v23.0] STRICT CLASS-OATH BINDING FOR ALL 83 CLASS BOSS RELICS (Zero Off-Class Loopholes!)
// Universal Titan Slayer ('rpg_pack:boss_bane') and all 41 Standard Enchants remain usable by EVERY class.
const RELIC_REQUIRED_OATH = {
  // Warrior (11)
  'rpg_pack:berserkers_nova': 'oath_warrior', 'rpg_pack:titan_cleave': 'oath_warrior', 'rpg_pack:blood_pact': 'oath_warrior',
  'rpg_pack:warlords_crown': 'oath_warrior', 'rpg_pack:phantom_guillotine': 'oath_warrior', 'rpg_pack:warlords_leap': 'oath_warrior',
  'rpg_pack:crimson_tempest': 'oath_warrior', 'rpg_pack:sundering_wave': 'oath_warrior', 'rpg_pack:ironblood_parry': 'oath_warrior',
  'rpg_pack:soul_reaver': 'oath_warrior', 'rpg_pack:blood_frenzy': 'oath_warrior',
  // Vanguard / Tank (11)
  'rpg_pack:juggernauts_wrath': 'oath_tank', 'rpg_pack:bulwark_nova': 'oath_tank', 'rpg_pack:vanguard_charge': 'oath_tank',
  'rpg_pack:citadel_dome': 'oath_tank', 'rpg_pack:titans_aegis': 'oath_tank', 'rpg_pack:gravity_bastion': 'oath_tank',
  'rpg_pack:aegis_reflect': 'oath_tank', 'rpg_pack:martyr_vow': 'oath_tank', 'rpg_pack:earthshaker_slam': 'oath_tank',
  'rpg_pack:celestial_ward': 'oath_tank', 'rpg_pack:last_stand': 'oath_tank',
  // Wizard (11)
  'rpg_pack:arcane_singularity': 'oath_mage', 'rpg_pack:astral_obliteration': 'oath_mage', 'rpg_pack:chronomancy': 'oath_mage',
  'rpg_pack:null_barrier': 'oath_mage', 'rpg_pack:prismatic_rift': 'oath_mage', 'rpg_pack:mirror_swap': 'oath_mage',
  'rpg_pack:silence_hex': 'oath_mage', 'rpg_pack:spellwarp_cloak': 'oath_mage', 'rpg_pack:arcane_cataclysm': 'oath_mage',
  'rpg_pack:astral_overdrive': 'oath_mage', 'rpg_pack:leyline_surge': 'oath_mage',
  // Archer (10 exclusive + 1 shared)
  'rpg_pack:tempest_barrage': 'oath_archer', 'rpg_pack:starfall_volley': 'oath_archer', 'rpg_pack:eclipse_volley': 'oath_archer',
  'rpg_pack:phantom_arrow': 'oath_archer', 'rpg_pack:hawks_eye': 'oath_archer', 'rpg_pack:ricochet_feather': 'oath_archer',
  'rpg_pack:windpiercer': 'oath_archer', 'rpg_pack:duelist_rhythm': 'oath_archer', 'rpg_pack:zephyr_mantle': 'oath_archer',
  'rpg_pack:piercing_quiver': 'oath_archer', 'rpg_pack:phantom_salvo': ['oath_archer', 'oath_gunslinger'],
  // Gunslinger (17)
  'rpg_pack:seeker_rounds': 'oath_gunslinger', 'rpg_pack:phase_rounds': 'oath_gunslinger', 'rpg_pack:ghost_ghillie': 'oath_gunslinger',
  'rpg_pack:quickdraw_holster': 'oath_gunslinger', 'rpg_pack:tactical_visor': 'oath_gunslinger', 'rpg_pack:kevlar_reactive_rig': 'oath_gunslinger',
  'rpg_pack:fan_the_hammer': 'oath_gunslinger', 'rpg_pack:outlaws_roll': 'oath_gunslinger', 'rpg_pack:dragons_breath': 'oath_gunslinger',
  'rpg_pack:concussion_slug': 'oath_gunslinger', 'rpg_pack:overheat_spool': 'oath_gunslinger', 'rpg_pack:suppressing_fire': 'oath_gunslinger',
  'rpg_pack:cluster_warhead': 'oath_gunslinger', 'rpg_pack:bunker_buster': 'oath_gunslinger', 'rpg_pack:apex_railcharge': 'oath_gunslinger',
  'rpg_pack:ricochet_slug': 'oath_gunslinger', 'rpg_pack:deadman_chamber': 'oath_gunslinger', 'rpg_pack:ballistic_greaves': 'oath_gunslinger',
  // Artificer (11)
  'rpg_pack:aether_railcannon': 'oath_engineer', 'rpg_pack:clockwork_overdrive': 'oath_engineer', 'rpg_pack:orbital_laser': 'oath_engineer',
  'rpg_pack:tesla_coil': 'oath_engineer', 'rpg_pack:shockwave_thrusters': 'oath_engineer', 'rpg_pack:siege_capacitor': 'oath_engineer',
  'rpg_pack:auto_turret_drone': 'oath_engineer', 'rpg_pack:kinetic_overclock': 'oath_engineer', 'rpg_pack:overdrive_chassis': 'oath_engineer',
  'rpg_pack:chrono_repair_core': 'oath_engineer', 'rpg_pack:magnetic_snare': 'oath_engineer',
  // Culinarian (11)
  'rpg_pack:divine_feast': 'oath_cook', 'rpg_pack:sugar_rush_stride': 'oath_cook', 'rpg_pack:ambrosia_aura': 'oath_cook',
  'rpg_pack:pepper_spray': 'oath_cook', 'rpg_pack:aromatic_broth': 'oath_cook', 'rpg_pack:royal_banquet': 'oath_cook',
  'rpg_pack:hearthfire_baste': 'oath_cook', 'rpg_pack:chefs_resolve': 'oath_cook', 'rpg_pack:searing_cleaver': 'oath_cook',
  'rpg_pack:iron_stomach': 'oath_cook', 'rpg_pack:feast_blessing': 'oath_cook'
};
const OATH_DISPLAY_NAMES = {
  oath_warrior: 'Warrior', oath_tank: 'Vanguard', oath_mage: 'Wizard',
  oath_archer: 'Archer', oath_gunslinger: 'Gunslinger', oath_engineer: 'Artificer', oath_cook: 'Culinarian'
};
function canPlayerUseEnch(player, enchId) {
  let req = RELIC_REQUIRED_OATH[enchId];
  if (!req) return true;
  if (player == null || player.tags == null) return false;
  if (Array.isArray(req)) {
    for (let i = 0; i < req.length; i++) {
      if (player.tags.contains(req[i])) return true;
    }
    return false;
  }
  return player.tags.contains(req);
}

// [v21.1] Wallbang pierces EVERYTHING (Obsidian, Netherite, Reinforced Deepslate, Bedrock, modded blocks!)
const UNPHASEABLE_BLOCKS = {};

let _enchSalvoCount = {}, _enchSalvoTick = {}, _enchRailCount = {}, _enchRailTick = {}, _enchRailSpawnCount = {}, _enchRailSpawnTick = {};
let _enchParryCd = {}, _enchLastStandCd = {}, _enchSecondWindCd = {}, _enchCelestialCd = {};
let _enchEchoCd = {}, _enchSoulReaverCd = {}, _enchLastHurtTick = {}, _enchLastAttackerWasPlayer = {};
let _enchLastMeleeHitTick = {}, _enchSunderingCount = {}, _enchTempestCount = {}, _enchBulwarkCd = {};
let _enchNullBarrierCd = {}, _enchNullBarrierUntil = {}, _enchArcaneCatCount = {}, _enchSpellLeechCd = {};
let _enchOverdriveCd = {}, _enchCleaverCd = {}, _enchAegisMirrorCd = {}, _enchMartyrCd = {};
let _enchLeylineCount = {}, _enchLeylineCd = {}, _enchLeylineReady = {}, _enchRiftCd = {};
let _enchStarfallCount = {}, _enchRicochetCount = {}, _enchDeadmanCd = {}, _enchSiegeCapCount = {};
let _enchChronoCd = {}, _enchAstralCd = {};
let _enchHolderCache = {};
let _enchRegCached = false;
let _enchDiagStats = { regMode: 'UNREGISTERED', incomingCalls: 0, postCalls: 0, blockCalls: 0, spawnCalls: 0, procsFired: 0, seekerLocks: 0, seekerHits: 0, wallsPhased: 0, lastProjType: 'none' };
let _seekerScopeLocks = {}; // playerUid -> { ent, tick, dist, mode }
let _bowScopeLocks = {};    // playerUid -> { ent, tick, dist }
let _hitscanShotCd = {};    // playerUid -> lastTick
let _empJammedUntil = {};   // playerUid -> tick (Artificer Tesla EMP jams enemy Seeker Lock!)
let _empDomeUntil = {};       // playerUid -> tick (On-foot 16m EMP Dome cuts incoming wallbang shots by 35%)
let _empDomeStrongUntil = {}; // playerUid -> tick (Seated Mech 26m EMP Fortress Dome cuts wallbang shots by 45%!)
let _enchShadowLungeCd = {};
let _enchShadowLungeReady = {}; // playerUid -> { until, lvl }
let _enchCleaverCount = {};
let _enchStarfallOrbitalCd = {};
// v20.0 Endgame Relic & Class Identity State Maps
let _enchBloodPactCd = {}, _enchBloodPactUntil = {};
let _enchGravityBastionCd = {}, _enchCitadelBlocks = {}, _enchCitadelCd = {};
let _enchChronoCount = {}, _enchAstralCount = {}, _enchMirrorSwapCount = {}, _enchMirrorSwapCd = {};
let _enchSilenceHexCd = {}, _hexSilencedUntil = {};
let _enchRiftBlinkCd = {}, _enchGaleDashCd = {}, _enchDuelistRhythm = {};
let _enchGhillieState = {}, _enchQuickdrawState = {}, _enchQuickdrawCd = {};
let _lastSniperShotTick = {}, _sniperLastPos = {}, _sniperExhaustCd = {};
let _enchOrbitalLaserCd = {}, _enchBrothCd = {}, _enchLastAttackTick = {};
// v21.0 Non-Sniper Gun Archetype Relic State Maps
let _enchFanCount = {}, _enchOutlawRollCd = {}, _enchOutlawRollReady = {};
let _enchDragonBreathCount = {}, _enchConcussionCd = {};
let _enchOverheatState = {}, _enchSuppressState = {}, _enchSuppressCd = {};
let _enchClusterCount = {}, _enchClusterCd = {}, _enchBunkerCd = {};
// v22.0 New 19 OP Balanced Class Relic State Maps
let _enchBerserkNovaCount = {}, _enchWarlordLeapCd = {}, _enchIronbloodCd = {}, _enchIronbloodUntil = {}, _enchIronbloodReady = {};
let _enchJuggStacks = {}, _enchJuggCd = {}, _enchTitanAegisCd = {}, _enchTitanAegisActive = {}, _enchEarthshakerCd = {}, _enchEarthAirY = {};
let _enchSingularityCount = {}, _enchSingularityCd = {}, _enchSpellwarpCd = {};
let _enchTempestBarrageCount = {}, _enchTempestBarrageCd = {}, _enchHawksEye = {}, _enchZephyrCd = {}, _enchPiercingQuiverCd = {};
let _enchAetherRailCount = {}, _enchAetherRailCd = {}, _enchThrusterCd = {}, _enchChronoRepairCd = {}, _enchMagSnareCount = {}, _enchMagSnareCd = {};
let _enchPepperSprayCd = {}, _enchChefsResolveCd = {};
let _v22PassiveCounter = 0;
// v23.0 Complete-Class Relic State Maps
let _enchBloodlustState = {}, _enchBloodlustCleanseCd = {};
let _enchVanguardChargeCd = {}, _enchObliterationState = {}, _enchObliterationCd = {};
let _enchEclipseVolleyCd = {}, _enchTacticalVisorPurgeCd = {};
let _enchKevlarCd = {}, _enchKevlarUntil = {}, _enchSkirmishUntil = {}, _pvpProcBurstWindow = {}, _enchRightClickTick = {}, _enchDragonBreathCd = {}, _enchAnvilWarnCd = {}, _enchOffClassWarnCd = {}, _oathAttrCounter = 0;
let _teslaMarkedTargets = {}, _enchGestureState = {};
let _enchThrusterShieldUntil = {}, _enchThrusterSafeFallUntil = {}, _enchOrbitalHitCount = {}, _enchOrbitalHitTick = {};
let _enchGaleDashReady = {}, _enchFeatherSafeFallUntil = {}, _enchUnyieldingCd = {};
let _playerCdBars = {}, _playerCdBarRef = {}, _playerCdBarHadCd = {}, _cdBarTickCounter = 0;
let _enchClockworkCount = {}, _enchClockworkCd = {}, _enchClockworkUntil = {};
let _droneTickCounter = 0, _zoneTickCounter = 0, _ghillieTickCounter = 0;
let _v20DelayedTasks = []; // Gameplay tasks (Chronomancy, Orbital Laser, Singularity, Starfall, etc.)
let _v20VfxTasks = [];     // Cosmetic VFX frames (isolated so heavy raid VFX never evicts gameplay procs!)
let _v20ActiveZones = [];  // { type, level, ownerUuid, x, y, z, radius, lvl, endTick }
function scheduleV20Task(level, delayTicks, fn) {
  if (level == null || typeof fn !== 'function') return;
  if (_v20DelayedTasks.length > 250) _v20DelayedTasks.shift();
  _v20DelayedTasks.push({ dueTick: enchGameTick(level) + Math.max(1, Math.floor(delayTicks)), level: level, fn: fn });
}
function scheduleV20VfxTask(level, delayTicks, fn) {
  if (level == null || typeof fn !== 'function') return;
  if (_v20VfxTasks.length > 160) _v20VfxTasks.shift();
  _v20VfxTasks.push({ dueTick: enchGameTick(level) + Math.max(1, Math.floor(delayTicks)), level: level, fn: fn });
}
let _seekerLockCounter = 0;
let _enchArmorDuraWindow = {}, _enchShieldDuraWindow = {}, _pvpBurstWindow = {}, _bossBurstWindow07 = {};
let _enchHudCd = {}, _livingSteelCounter = 0, _scopeScanCounter = 0, _teslaCounter = 0, _enchPruneCycle = 0;
let _inEnchSplash = false;
RpgBridge.inSplashBurst = false;

// Active projectile state keyed by projectile UUID string
let _activeProjectiles = {};
let _activeProjCount = 0;

function enchAreTeammates(p1, p2) {
  if (p1 == null || p2 == null) return false;
  if (String(p1.uuid) === String(p2.uuid)) return true;
  try { if (EnchFTBTeamsAPI != null && EnchFTBTeamsAPI.api().getManager().arePlayersInSameTeam(p1.uuid, p2.uuid)) return true; } catch (e) {}
  try {
    let t1 = typeof p1.getTeam === 'function' ? p1.getTeam() : null;
    if (t1 != null && String(t1.getName()) === 'rpg_masked') return false;
    let t2 = typeof p2.getTeam === 'function' ? p2.getTeam() : null;
    if (t2 != null && String(t2.getName()) === 'rpg_masked') return false;
    return p1.isAlliedTo(p2);
  } catch (e) { return false; }
}
function enchGameTick(level) {
  try { if (typeof level.getGameTime === 'function') return Number(level.getGameTime()) || 0; } catch (e) {}
  try { return Number(level.time) || 0; } catch (e) {}
  return 0;
}
function enchDist(e1, e2) {
  let dx = Number(e1.x) - Number(e2.x), dy = Number(e1.y) - Number(e2.y), dz = Number(e1.z) - Number(e2.z);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function getEntityYawSafe(ent) {
  if (ent == null) return 0;
  try { if (typeof ent.getYHeadRot === 'function') return Number(ent.getYHeadRot()) || 0; } catch (e) {}
  try { if (typeof ent.getYRot === 'function') return Number(ent.getYRot()) || 0; } catch (e) {}
  return 0;
}
function getEntityPitchSafe(ent) {
  if (ent == null) return 0;
  try { if (typeof ent.getXRot === 'function') return Number(ent.getXRot()) || 0; } catch (e) {}
  return 0;
}
function getEntityHeightSafe(ent) {
  if (ent == null) return 1.6;
  try { if (typeof ent.getBbHeight === 'function') { let h = Number(ent.getBbHeight()); if (!isNaN(h) && h > 0.2) return h; } } catch (e) {}
  return 1.6;
}
function enchIsBehind(attacker, target) {
  try {
    let tx = 0, tz = 1;
    if (typeof target.getLookAngle === 'function') {
      let la = target.getLookAngle();
      tx = Number(typeof la.x === 'function' ? la.x() : la.x) || 0;
      tz = Number(typeof la.z === 'function' ? la.z() : la.z) || 0;
      let h = Math.sqrt(tx * tx + tz * tz);
      if (h > 0.01) { tx /= h; tz /= h; }
    } else {
      let yawRad = getEntityYawSafe(target) * (Math.PI / 180.0);
      tx = -Math.sin(yawRad); tz = Math.cos(yawRad);
    }
    let dx = Number(attacker.x) - Number(target.x), dz = Number(attacker.z) - Number(target.z);
    let len = Math.sqrt(dx * dx + dz * dz);
    return len >= 0.01 && (((dx / len) * tx + (dz / len) * tz) < -0.35);
  } catch (e) { return false; }
}
function enchHasEffect(entity, effectId) {
  if (entity == null) return false;
  try {
    let rl = EnchResourceLocation.tryParse(effectId);
    if (rl != null) {
      let opt = EnchBuiltInRegistries.MOB_EFFECT.getHolder(rl);
      if (opt != null && opt.isPresent() && entity.hasEffect(opt.get())) return true;
    }
  } catch (e) {}
  try { if (entity.potionEffects && entity.potionEffects.isActive(effectId)) return true; } catch (e) {}
  return false;
}
function enchProcMsg(player, msg, minGap) {
  try {
    if (player == null || player.level == null) return;
    _enchDiagStats.procsFired++;
    let uid = String(player.uuid), now = enchGameTick(player.level);
    let tagEnd = msg.indexOf(']');
    let tagKey = tagEnd > 0 ? (uid + ':' + msg.slice(0, tagEnd + 1)) : uid;
    let gap = Math.min(18, minGap || 15);
    if (_enchHudCd[tagKey] && (now - _enchHudCd[tagKey]) < gap) return;
    _enchHudCd[tagKey] = now;
    if (typeof player.displayClientMessage === 'function') player.displayClientMessage(Text.of(msg), true);
    else if (typeof player.setStatusMessage === 'function') player.setStatusMessage(Text.of(msg));
  } catch (e) {}
}

// --- VISUAL & AUDIO FX ENGINE (100% Vanilla ServerLevel.sendParticles + BuiltInRegistries.SOUND_EVENT) ---
let _fxParticleCache = {};
let _fxSoundCache = {};

function getFxParticle(name) {
  if (_fxParticleCache[name] !== undefined) return _fxParticleCache[name];
  let p = null;
  if (EnchParticleTypes != null) {
    try { p = EnchParticleTypes[name]; } catch (e) {}
  }
  if (p == null) {
    try {
      let rl = EnchResourceLocation.tryParse('minecraft:' + String(name).toLowerCase());
      if (rl != null) p = EnchBuiltInRegistries.PARTICLE_TYPE.get(rl);
    } catch (e2) {}
  }
  if (p == null && EnchParticleTypes != null) {
    try { p = EnchParticleTypes.CRIT; } catch (e3) {}
  }
  _fxParticleCache[name] = p;
  return p;
}

function getFxSound(soundId) {
  if (_fxSoundCache[soundId] !== undefined) return _fxSoundCache[soundId];
  let s = null;
  try {
    let rl = EnchResourceLocation.tryParse(soundId);
    if (rl != null) s = EnchBuiltInRegistries.SOUND_EVENT.get(rl);
  } catch (e) {}
  _fxSoundCache[soundId] = s;
  return s;
}

function sendParticleLongDist(level, pt, x, y, z, count, dx, dy, dz, speed, maxDistSqOpt) {
  if (level == null || level.clientSide || pt == null) return;
  let c = Math.max(1, Math.floor(count || 1));
  let maxSq = maxDistSqOpt || 9216.0; // [v24.28 PERF] 96m default (vs 512m) — cuts raid particle network spam by ~70%!
  let sentForced = false;
  try {
    let pls = level.players;
    if (pls != null && typeof level.sendParticles === 'function') {
      let nx = Number(x), ny = Number(y), nz = Number(z);
      let ndx = Number(dx || 0), ndy = Number(dy || 0), ndz = Number(dz || 0), nsp = Number(speed || 0);
      for (let i = 0; i < pls.size(); i++) {
        let sp = pls.get(i);
        if (sp == null) continue;
        let ddx = Number(sp.x) - nx, ddz = Number(sp.z) - nz;
        if ((ddx * ddx + ddz * ddz) <= maxSq) {
          level.sendParticles(sp, pt, true, nx, ny, nz, c, ndx, ndy, ndz, nsp);
          sentForced = true;
        }
      }
    }
  } catch (e) {}
  if (!sentForced) {
    try {
      if (typeof level.sendParticles === 'function') {
        level.sendParticles(pt, Number(x), Number(y), Number(z), c, Number(dx || 0), Number(dy || 0), Number(dz || 0), Number(speed || 0));
      }
    } catch (e2) {}
  }
}

function spawnFx(level, particleName, x, y, z, count, dx, dy, dz, speed) {
  if (level == null || level.clientSide) return;
  let pt = getFxParticle(particleName);
  if (pt == null) return;
  sendParticleLongDist(level, pt, x, y, z, count || 8, dx || 0.3, dy || 0.3, dz || 0.3, speed || 0.05);
}

function spawnRingFx(level, particleName, cx, cy, cz, radius, points, speed) {
  if (level == null || level.clientSide) return;
  let pt = getFxParticle(particleName);
  if (pt == null) return;
  let n = Math.min(32, Math.max(8, points || 16));
  let r = Number(radius) || 2.5;
  for (let i = 0; i < n; i++) {
    let ang = (i / n) * Math.PI * 2.0;
    let px = Number(cx) + Math.cos(ang) * r;
    let pz = Number(cz) + Math.sin(ang) * r;
    sendParticleLongDist(level, pt, px, Number(cy), pz, 2, 0.08, 0.12, 0.08, speed || 0.03);
  }
}

function spawnLineFx(level, particleName, x1, y1, z1, x2, y2, z2, steps) {
  if (level == null || level.clientSide) return;
  let pt = getFxParticle(particleName);
  if (pt == null) return;
  let n = Math.min(28, Math.max(5, steps || 10));
  for (let i = 1; i <= n; i++) {
    let t = i / n;
    let px = Number(x1) + (Number(x2) - Number(x1)) * t;
    let py = Number(y1) + (Number(y2) - Number(y1)) * t;
    let pz = Number(z1) + (Number(z2) - Number(z1)) * t;
    sendParticleLongDist(level, pt, px, py, pz, 2, 0.05, 0.05, 0.05, 0.01);
  }
}

function spawnPillarFx(level, particleName, x, y, z, height, steps) {
  if (level == null || level.clientSide) return;
  let pt = getFxParticle(particleName);
  if (pt == null) return;
  let n = Math.min(24, Math.max(6, steps || 12));
  for (let i = 0; i < n; i++) {
    let py = Number(y) + (i / n) * (Number(height) || 6.0);
    sendParticleLongDist(level, pt, Number(x), py, Number(z), 3, 0.18, 0.10, 0.18, 0.02);
  }
}

// [v20.0 ENHANCED CINEMATIC VFX SUITE]
function spawnHelixFx(level, p1Name, p2Name, cx, cy, cz, radius, height, steps) {
  if (level == null || level.clientSide) return;
  let pt1 = getFxParticle(p1Name);
  let pt2 = p2Name ? getFxParticle(p2Name) : pt1;
  let n = Math.min(26, Math.max(10, steps || 18));
  let r = Number(radius) || 1.1;
  let h = Number(height) || 2.8;
  for (let i = 0; i < n; i++) {
    let t = i / n;
    let ang = t * Math.PI * 4.0;
    let py = Number(cy) + t * h;
    if (pt1 != null) sendParticleLongDist(level, pt1, Number(cx) + Math.cos(ang) * r, py, Number(cz) + Math.sin(ang) * r, 1, 0.03, 0.03, 0.03, 0.01);
    if (pt2 != null) sendParticleLongDist(level, pt2, Number(cx) - Math.cos(ang) * r, py, Number(cz) - Math.sin(ang) * r, 1, 0.03, 0.03, 0.03, 0.01);
  }
}

// [v24.0] PUNCHY IMPACT FLASH + 1.21 BREEZE GUST BURST
function spawnImpactFlashFx(level, x, y, z, accentParticle, largeGust) {
  if (level == null || level.clientSide) return;
  let ptFlash = getFxParticle('FLASH');
  if (ptFlash != null) sendParticleLongDist(level, ptFlash, x, y, z, 1, 0.0, 0.0, 0.0, 0.0);
  let ptGust = getFxParticle(largeGust ? 'GUST_EMITTER_LARGE' : 'GUST_EMITTER_SMALL');
  if (ptGust != null) sendParticleLongDist(level, ptGust, x, y, z, 1, 0.0, 0.0, 0.0, 0.0);
  if (accentParticle) spawnFx(level, accentParticle, x, y, z, 14, 0.45, 0.45, 0.45, 0.14);
}

// [v24.0] 3-FRAME ANIMATED EXPANDING SHOCKWAVE (ripples outward + Impact Flash + Gust!)
function spawnExpandingShockwaveFx(level, pInner, pOuter, cx, cy, cz, maxRadius, withEmitter) {
  if (level == null || level.clientSide) return;
  let r = Number(maxRadius) || 4.2;
  spawnImpactFlashFx(level, cx, cy + 0.5, cz, pInner, r >= 4.5);
  if (withEmitter) {
    let ptEm = getFxParticle('EXPLOSION_EMITTER');
    if (ptEm != null) sendParticleLongDist(level, ptEm, cx, cy + 0.6, cz, 1, 0.0, 0.0, 0.0, 0.0);
  }
  spawnRingFx(level, pInner, cx, cy + 0.15, cz, r * 0.35, 14, 0.06);
  scheduleV20VfxTask(level, 2, () => {
    spawnRingFx(level, pInner, cx, cy + 0.25, cz, r * 0.70, 20, 0.08);
    spawnRingFx(level, pOuter, cx, cy + 0.45, cz, r * 0.55, 16, 0.06);
  });
  scheduleV20VfxTask(level, 4, () => {
    spawnRingFx(level, pOuter, cx, cy + 0.30, cz, r, 28, 0.09);
    spawnFx(level, pOuter, cx, cy + 0.6, cz, 14, r * 0.32, 0.35, r * 0.32, 0.10);
  });
}

// [v24.0] 3-FRAME INWARD GRAVITY IMPLOSION VORTEX (for Singularity, Gravity Bastion, Magnetic Snare!)
function spawnVortexImplosionFx(level, pOuter, pCore, cx, cy, cz, radius) {
  if (level == null || level.clientSide) return;
  let r = Number(radius) || 5.5;
  spawnRingFx(level, pOuter, cx, cy + 0.4, cz, r, 26, 0.05);
  scheduleV20VfxTask(level, 3, () => {
    spawnRingFx(level, pOuter, cx, cy + 0.6, cz, r * 0.60, 20, 0.06);
    spawnFx(level, 'TRIAL_SPAWNER_DETECTION_OMINOUS', cx, cy + 0.8, cz, 16, r * 0.35, 0.6, r * 0.35, 0.06);
  });
  scheduleV20VfxTask(level, 6, () => {
    spawnImpactFlashFx(level, cx, cy + 0.9, cz, pCore, false);
    spawnRingFx(level, pCore, cx, cy + 0.7, cz, r * 0.25, 14, 0.08);
  });
}

// [v24.0] 3D 6-AXIS STARBURST NOVA (for Astral Obliteration, Starfall, Eclipse Volley, Guillotine, Railgun Crits!)
function spawnStarburstFx(level, p1Name, p2Name, cx, cy, cz, radius) {
  if (level == null || level.clientSide) return;
  let r = Number(radius) || 2.8;
  spawnImpactFlashFx(level, cx, cy, cz, p1Name, r >= 3.2);
  spawnLineFx(level, p1Name, cx - r, cy, cz, cx + r, cy, cz, 10);
  spawnLineFx(level, p1Name, cx, cy, cz - r, cx, cy, cz + r, 10);
  spawnLineFx(level, p2Name || p1Name, cx, cy - r * 0.6, cz, cx, cy + r * 1.1, cz, 10);
  spawnRingFx(level, p2Name || p1Name, cx, cy, cz, r * 0.75, 18, 0.06);
}

// Upgraded Shockwave (ripples outward with Impact Flash + Breeze Gust automatically!)
function spawnShockwaveFx(level, pInner, pOuter, cx, cy, cz, radius) {
  if (level == null || level.clientSide) return;
  let r = Number(radius) || 3.8;
  spawnExpandingShockwaveFx(level, pInner, pOuter, cx, cy, cz, r, r >= 4.8);
}

function spawnSlashArcFx(level, p1Name, p2Name, ray, dist, arcHalfWidth) {
  if (level == null || level.clientSide || ray == null) return;
  let pt1 = getFxParticle(p1Name);
  let pt2 = p2Name ? getFxParticle(p2Name) : null;
  let d = Number(dist) || 2.4;
  let w = Number(arcHalfWidth) || 2.0;
  let hlen = Math.sqrt(ray.lx * ray.lx + ray.lz * ray.lz) || 1.0;
  let rx = -ray.lz / hlen, rz = ray.lx / hlen;
  for (let i = -5; i <= 5; i++) {
    let frac = i / 5.0;
    let fwd = d - (frac * frac) * 0.8;
    let px = ray.ox + ray.lx * fwd + rx * (frac * w);
    let py = ray.oy - 0.15 + ray.ly * fwd + (frac * 0.22);
    let pz = ray.oz + ray.lz * fwd + rz * (frac * w);
    if (pt1 != null) sendParticleLongDist(level, pt1, px, py, pz, 2, 0.06, 0.06, 0.06, 0.02);
    if (pt2 != null && (i % 2 === 0)) sendParticleLongDist(level, pt2, px, py, pz, 1, 0.04, 0.04, 0.04, 0.01);
  }
}

function spawnBeaconFx(level, pRing, pBeam, cx, cy, cz, radius, height) {
  if (level == null || level.clientSide) return;
  let r = radius || 3.5;
  let h = height || 14.0;
  spawnImpactFlashFx(level, cx, cy + 0.7, cz, pBeam, r >= 4.0);
  spawnRingFx(level, pRing, cx, cy + 0.2, cz, r, 24, 0.04);
  spawnRingFx(level, pBeam, cx, cy + 0.45, cz, r * 0.50, 14, 0.03);
  spawnPillarFx(level, pBeam, cx, cy + 0.3, cz, h, 22);
  spawnHelixFx(level, pRing, pBeam, cx, cy + 0.2, cz, Math.min(1.6, r * 0.35), Math.min(8.0, h * 0.6), 16);
}

function playFxSound(level, x, y, z, soundId, vol, pitch) {
  if (level == null || level.clientSide || EnchSoundSource == null) return;
  let snd = getFxSound(soundId);
  if (snd == null) return;
  try {
    level.playSound(null, Number(x), Number(y), Number(z), snd, EnchSoundSource.PLAYERS, vol || 0.7, pitch || 1.0);
  } catch (e) {}
}

RpgBridge.spawnFx = spawnFx;
RpgBridge.spawnRingFx = spawnRingFx;
RpgBridge.spawnExpandingShockwaveFx = spawnExpandingShockwaveFx;
RpgBridge.spawnImpactFlashFx = spawnImpactFlashFx;
RpgBridge.spawnVortexImplosionFx = spawnVortexImplosionFx;
RpgBridge.spawnStarburstFx = spawnStarburstFx;
RpgBridge.spawnHelixFx = spawnHelixFx;
RpgBridge.spawnBeaconFx = spawnBeaconFx;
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

function getSlotItemSafe(player, slotName) {
  if (player == null) return null;
  let st = null;
  try {
    if (typeof player.getItemBySlot === 'function') {
      if (slotName === 'head') st = player.getItemBySlot(EnchEquipmentSlot.HEAD);
      else if (slotName === 'chest') st = player.getItemBySlot(EnchEquipmentSlot.CHEST);
      else if (slotName === 'legs') st = player.getItemBySlot(EnchEquipmentSlot.LEGS);
      else if (slotName === 'feet') st = player.getItemBySlot(EnchEquipmentSlot.FEET);
      else if (slotName === 'mainhand') st = player.getItemBySlot(EnchEquipmentSlot.MAINHAND);
      else if (slotName === 'offhand') st = player.getItemBySlot(EnchEquipmentSlot.OFFHAND);
    }
  } catch (e) {}
  if (st == null || st.isEmpty()) {
    try {
      if (slotName === 'head') st = player.headArmorItem;
      else if (slotName === 'chest') st = player.chestArmorItem;
      else if (slotName === 'legs') st = player.legsArmorItem;
      else if (slotName === 'feet') st = player.feetArmorItem;
      else if (slotName === 'mainhand') st = player.mainHandItem;
      else if (slotName === 'offhand') st = player.offHandItem;
    } catch (e) {}
  }
  return st;
}

function getHolderRegName(holder) {
  if (holder == null) return '';
  try {
    if (typeof holder.getRegisteredName === 'function') return String(holder.getRegisteredName());
  } catch (e) {}
  try {
    if (typeof holder.unwrapKey === 'function') {
      let opt = holder.unwrapKey();
      if (opt != null && opt.isPresent()) return String(opt.get().location());
    }
  } catch (e) {}
  return '';
}

function ensureEnchHolderCache(level) {
  if (_enchRegCached || level == null) return;
  try {
    let reg = level.registryAccess().registryOrThrow(EnchRegistries.ENCHANTMENT);
    for (let i = 0; i < EXPECTED_CUSTOM_ENCHANTS.length; i++) {
      let eid = EXPECTED_CUSTOM_ENCHANTS[i];
      let rl = EnchResourceLocation.tryParse(eid);
      if (rl != null) {
        let opt = reg.getHolder(rl);
        if (opt != null && opt.isPresent()) _enchHolderCache[eid] = opt.get();
      }
    }
    _enchRegCached = true;
  } catch (e) {}
}

function getStackEnchLevel(stack, enchId, levelOpt) {
  if (stack == null || stack.isEmpty()) return 0;
  if (!_enchRegCached && levelOpt != null) ensureEnchHolderCache(levelOpt);
  let cap = MAX_ENCH_LEVELS[enchId] || 3;

  // [v24.28 PERF] O(1) Fast-Path: direct EnchantmentHelper lookup returns immediately on 0 (no iterator/string churn!)
  let cachedHolder = _enchHolderCache[enchId];
  if (cachedHolder != null) {
    if (EnchHelper != null && typeof EnchHelper.getItemEnchantmentLevel === 'function') {
      try {
        let hl = Number(EnchHelper.getItemEnchantmentLevel(cachedHolder, stack)) || 0;
        return hl > 0 ? Math.min(cap, hl) : 0;
      } catch (e0) {}
    }
    if (typeof stack.getEnchantmentLevel === 'function') {
      try {
        let sl = Number(stack.getEnchantmentLevel(cachedHolder)) || 0;
        return sl > 0 ? Math.min(cap, sl) : 0;
      } catch (e0b) {}
    }
  }

  // Layer 2: Direct DataComponents.ENCHANTMENTS (early-exit if unenchanted!)
  try {
    let comps = null;
    try { comps = stack.get(EnchDataComponents.ENCHANTMENTS); } catch (e1) {}
    if (comps == null) { try { if (typeof stack.getTagEnchantments === 'function') comps = stack.getTagEnchantments(); } catch (e2) {} }
    if (comps == null) { try { if (typeof stack.getEnchantments === 'function') comps = stack.getEnchantments(); } catch (e3) {} }
    if (comps == null || (typeof comps.isEmpty === 'function' && comps.isEmpty())) return 0;

    if (comps != null && typeof comps.keySet === 'function' && typeof comps.getLevel === 'function') {
      let it = comps.keySet().iterator();
      while (it.hasNext()) {
        let holder = it.next();
        if (getHolderRegName(holder) === enchId) {
          let rawLvl = Number(comps.getLevel(holder)) || 0;
          return Math.min(cap, Math.max(0, rawLvl));
        }
      }
      return 0;
    }

    // Layer 3: entrySet fallback
    if (comps != null && typeof comps.entrySet === 'function') {
      let it = comps.entrySet().iterator();
      while (it.hasNext()) {
        let entry = it.next();
        let holder = entry.getKey();
        if (getHolderRegName(holder) === enchId) {
          let rawLvl = 0;
          try { rawLvl = Number(entry.getValue()) || 0; } catch (ex1) {}
          if (rawLvl <= 0) { try { rawLvl = Number(entry.getIntValue()) || 0; } catch (ex2) {} }
          return Math.min(cap, Math.max(0, rawLvl));
        }
      }
    }
  } catch (e) {
    console.error('[ModpackGenGen] getStackEnchLevel error for ' + enchId + ': ' + e);
  }
  return 0;
}

function getMainHandEnch(player, enchId, bypassOath) {
  if (player == null) return 0;
  if (!bypassOath && !canPlayerUseEnch(player, enchId)) return 0;
  try { return getStackEnchLevel(getSlotItemSafe(player, 'mainhand'), enchId, player.level); } catch (e) { return 0; }
}

function getHeldMaxEnch(player, enchId, bypassOath) {
  if (player == null) return 0;
  if (!bypassOath && !canPlayerUseEnch(player, enchId)) return 0;
  let lv = player.level;
  let m = 0, o = 0;
  try { m = getStackEnchLevel(getSlotItemSafe(player, 'mainhand'), enchId, lv); } catch (e) {}
  try { o = getStackEnchLevel(getSlotItemSafe(player, 'offhand'), enchId, lv); } catch (e) {}
  return Math.max(m, o);
}

function getArmorSlotEnch(player, slotName, enchId, bypassOath) {
  if (player == null) return 0;
  if (!bypassOath && !canPlayerUseEnch(player, enchId)) return 0;
  try {
    let st = getSlotItemSafe(player, slotName);
    if (st != null && !st.isEmpty()) return getStackEnchLevel(st, enchId, player.level);
  } catch (e) {}
  return 0;
}

function getTotalArmorEnch(player, enchId) {
  return getArmorSlotEnch(player, 'head', enchId) +
         getArmorSlotEnch(player, 'chest', enchId) +
         getArmorSlotEnch(player, 'legs', enchId) +
         getArmorSlotEnch(player, 'feet', enchId);
}

RpgBridge.getPlayerEnch = function(player, enchId) {
  if (player == null) return 0;
  return Math.max(getHeldMaxEnch(player, enchId), getTotalArmorEnch(player, enchId));
};

function getAttrSafe07(entity, attrId, fallbackVal) {
  if (entity == null) return fallbackVal;
  try {
    let rl = EnchResourceLocation.tryParse(attrId);
    if (rl != null) {
      let opt = EnchBuiltInRegistries.ATTRIBUTE.getHolder(rl);
      if (opt != null && opt.isPresent()) {
        let inst = entity.getAttribute(opt.get());
        if (inst != null) {
          let v = Number(inst.getValue());
          if (!isNaN(v)) return v;
        }
      }
    }
  } catch (e) {}
  try {
    if (typeof entity.getAttributeTotalValue === 'function') {
      let v2 = Number(entity.getAttributeTotalValue(attrId));
      if (!isNaN(v2)) return v2;
    }
  } catch (e2) {}
  return fallbackVal;
}

// ============================================================================
// [v24.23] DYNAMIC RELIC POWER SCALING ENGINE
//   Scales standalone active/defensive/AoE/tick Boss Relics with your real
//   Skill Tree stats, Armor, Max HP, Spell Power, Weapon Damage & Focus Path!
//   - PvE / Bosses: 1.00x (fresh) up to ~2.50x (maxed endgame build)
//   - PvP: gentle slope (1.00x up to 1.45x) + existing PvP burst soft-caps!
// ============================================================================
const WIZARD_SCHOOL_POWER_ATTRS = [
  'irons_spellbooks:spell_power',
  'irons_spellbooks:fire_spell_power',
  'irons_spellbooks:ice_spell_power',
  'irons_spellbooks:lightning_spell_power',
  'irons_spellbooks:blood_spell_power',
  'irons_spellbooks:ender_spell_power',
  'irons_spellbooks:eldritch_spell_power',
  'irons_spellbooks:holy_spell_power',
  'irons_spellbooks:nature_spell_power',
  'irons_spellbooks:evocation_spell_power'
];

function getRelicPowerScale(player, mode, isPvp) {
  if (player == null) return 1.0;
  let scale = 1.0;
  try {
    let atk = Math.max(1.0, getAttrSafe07(player, 'minecraft:generic.attack_damage', 6.0));
    let maxHp = Math.max(20.0, Number(player.maxHealth) || 20.0);
    let armor = 0.0;
    try { armor = typeof player.getArmorValue === 'function' ? (Number(player.getArmorValue()) || 0) : 0; } catch (ea) {}
    let critDmg = Math.max(1.5, getAttrSafe07(player, 'apothic_attributes:crit_damage', 1.5));
    let rangedDmg = Math.max(0.0, getAttrSafe07(player, 'puffish_attributes:ranged_damage', 0.0));

    // [v24.25] Real Focus Path Tier bonus (_mid/+0.10, _vet/+0.20, _asc/+0.32, _apex/+0.45, _trans/+0.55!)
    let pathBonus = 0.0;
    let pTags = player.tags;
    if (pTags != null) {
      let it = pTags.iterator();
      while (it.hasNext()) {
        let tg = String(it.next());
        if (tg.endsWith('_trans')) { pathBonus = Math.max(pathBonus, 0.55); break; }
        else if (tg.endsWith('_apex')) pathBonus = Math.max(pathBonus, 0.45);
        else if (tg.endsWith('_asc')) pathBonus = Math.max(pathBonus, 0.32);
        else if (tg.endsWith('_vet')) pathBonus = Math.max(pathBonus, 0.20);
        else if (tg.endsWith('_mid')) pathBonus = Math.max(pathBonus, 0.10);
      }
    }

    if (mode === 'melee') {
      scale = 1.0 + Math.max(0.0, (atk - 7.0) * 0.042) + Math.max(0.0, (critDmg - 1.5) * 0.40) + pathBonus;
    } else if (mode === 'tank') {
      scale = 1.0 + Math.max(0.0, (armor - 12.0) * 0.025) + Math.max(0.0, (maxHp - 20.0) * 0.015) + Math.max(0.0, (atk - 7.0) * 0.020) + pathBonus;
    } else if (mode === 'spell') {
      let bestSpellPwr = 1.0;
      for (let si = 0; si < WIZARD_SCHOOL_POWER_ATTRS.length; si++) {
        let sv = getAttrSafe07(player, WIZARD_SCHOOL_POWER_ATTRS[si], 1.0);
        if (sv > bestSpellPwr) bestSpellPwr = sv;
      }
      scale = 1.0 + Math.max(0.0, (bestSpellPwr - 1.0) * 0.72) + pathBonus;
    } else if (mode === 'ranged') {
      scale = 1.0 + (rangedDmg * 0.045) + Math.max(0.0, (critDmg - 1.5) * 0.32) + pathBonus;
    } else if (mode === 'tech') {
      let mechBonus = player.vehicle != null ? 0.25 : 0.0;
      scale = 1.0 + Math.max(0.0, (atk - 7.0) * 0.030) + Math.max(0.0, (armor - 12.0) * 0.016) + Math.max(0.0, (maxHp - 20.0) * 0.010) + pathBonus + mechBonus;
    } else {
      scale = 1.0 + Math.max(0.0, (atk - 7.0) * 0.030) + pathBonus;
    }
  } catch (e) {}

  let pveScale = Math.max(1.0, Math.min(2.60, scale));
  if (isPvp) return Math.min(1.45, 1.0 + (pveScale - 1.0) * 0.35);
  return pveScale;
}

function getAnyStackEnchLevel(stack, enchId, maxCap) {
  if (stack == null || stack.isEmpty()) return 0;
  let cap = maxCap || 15;
  try {
    let comps = null;
    try { comps = stack.get(EnchDataComponents.ENCHANTMENTS); } catch (e1) {}
    if (comps == null) { try { if (typeof stack.getTagEnchantments === 'function') comps = stack.getTagEnchantments(); } catch (e2) {} }
    if (comps == null) { try { if (typeof stack.getEnchantments === 'function') comps = stack.getEnchantments(); } catch (e3) {} }
    if (comps != null && typeof comps.keySet === 'function' && typeof comps.getLevel === 'function') {
      let it = comps.keySet().iterator();
      while (it.hasNext()) {
        let holder = it.next();
        if (getHolderRegName(holder) === enchId) {
          return Math.min(cap, Math.max(0, Number(comps.getLevel(holder)) || 0));
        }
      }
    }
  } catch (e) {}
  return 0;
}

function removeMobEffectSafe(entity, effectId) {
  try {
    let rl = EnchResourceLocation.tryParse(effectId);
    if (rl != null) {
      let opt = EnchBuiltInRegistries.MOB_EFFECT.getHolder(rl);
      if (opt != null && opt.isPresent()) entity.removeEffect(opt.get());
    }
  } catch (e) {}
}

function getSourcePlayerSafe(source) {
  if (source == null) return null;
  try { if (source.player != null) return source.player; } catch (e) {}
  try { let a = source.actual; if (a != null && a.isPlayer()) return a; } catch (e) {}
  try { if (typeof source.getEntity === 'function') { let e = source.getEntity(); if (e != null && e.isPlayer()) return e; } } catch (ex) {}
  return null;
}

function getAnyAttackerSafe(source) {
  if (source == null) return null;
  try { if (source.actual != null) return source.actual; } catch (e) {}
  try { if (typeof source.getEntity === 'function') return source.getEntity(); } catch (e) {}
  return null;
}

function getSourceImmediateSafe(source) {
  if (source == null) return null;
  try { if (source.immediate != null) return source.immediate; } catch (e) {}
  try { if (typeof source.getDirectEntity === 'function') return source.getDirectEntity(); } catch (e) {}
  return null;
}

function getDmgLowSafe(source) {
  if (source == null) return '';
  let parts = [];
  try {
    if (typeof source.typeHolder === 'function') {
      let holder = source.typeHolder();
      if (holder != null && typeof holder.unwrapKey === 'function') {
        let opt = holder.unwrapKey();
        if (opt != null && opt.isPresent()) parts.push(String(opt.get().location()));
      }
    }
  } catch (e) {}
  try {
    if (typeof source.getMsgId === 'function') {
      let mid = source.getMsgId();
      if (mid != null) parts.push(String(mid));
    }
  } catch (e) {}
  try {
    if (typeof source.type === 'function') {
      let dt = source.type();
      if (dt != null && typeof dt.msgId === 'function') parts.push(String(dt.msgId()));
    } else if (source.type != null && typeof source.type !== 'function') {
      parts.push(String(source.type));
    }
  } catch (e) {}
  return parts.join(' ').toLowerCase();
}

function findPlayerByUuid(level, uidStr) {
  if (level == null || !uidStr) return null;
  try {
    let pls = level.players;
    for (let i = 0; i < pls.size(); i++) if (pls.get(i) != null && String(pls.get(i).uuid) === uidStr) return pls.get(i);
  } catch (e) {}
  return null;
}

function isPlayerScopingSniper(player) {
  if (player == null) return false;
  try {
    let mh = player.mainHandItem != null ? String(player.mainHandItem.id) : '';
    if (mh === 'minecraft:spyglass' && typeof player.isUsingItem === 'function' && player.isUsingItem()) return true;
    try {
      let ed = typeof player.getEntityData === 'function' ? player.getEntityData() : null;
      if (ed != null && String(ed).includes('scguns:aiming=true')) return true;
    } catch (ex) {}
    try {
      if (player.persistentData && player.persistentData.getBoolean('scguns:aiming')) return true;
    } catch (ex2) {}
    if (player.isCrouching()) return true;
  } catch (e) {}
  return false;
}

function isSolidBlockState(state) {
  if (state == null || state.isAir()) return false;
  try { if (typeof state.blocksMotion === 'function') return Boolean(state.blocksMotion()); } catch (e) {}
  try { if (typeof state.isSolid === 'function') return Boolean(state.isSolid()); } catch (e) {}
  return true;
}

function isBlockPassableForPhase(level, bx, by, bz) {
  // v21.1: Wallbang pierces every solid block type!
  return true;
}

function getVelVec(ent) {
  try {
    let dm = typeof ent.getDeltaMovement === 'function' ? ent.getDeltaMovement() : ent.deltaMovement;
    if (dm == null) return null;
    let vx = Number(typeof dm.x === 'function' ? dm.x() : dm.x) || 0;
    let vy = Number(typeof dm.y === 'function' ? dm.y() : dm.y) || 0;
    let vz = Number(typeof dm.z === 'function' ? dm.z() : dm.z) || 0;
    return { x: vx, y: vy, z: vz };
  } catch (e) { return null; }
}

function setVelVec(ent, vx, vy, vz) {
  try {
    if (typeof ent.setDeltaMovement === 'function') ent.setDeltaMovement(vx, vy, vz);
    else if (typeof ent.setMotion === 'function') ent.setMotion(vx, vy, vz);
    ent.hurtMarked = true;
  } catch (e) {}
}

// [v24.5 LIVE FIX] Guaranteed Server->Client Velocity Impulse (fixes Dash, Roll, Leap, Charge, Thrusters & Pull!)
function launchEntityVelocity(entity, vx, vy, vz) {
  if (entity == null) return;
  try {
    if (typeof entity.setDeltaMovement === 'function') entity.setDeltaMovement(vx, vy, vz);
    else if (typeof entity.push === 'function') entity.push(vx, vy, vz);
    try { entity.hurtMarked = true; } catch (e1) {}
    try { entity.hasImpulse = true; } catch (e2) {}
    if (entity.isPlayer() && EnchMotionPacket != null && entity.connection != null) {
      entity.connection.send(new EnchMotionPacket(entity));
    }
  } catch (ex) {}
}

// [v24.7] Bulletproof Multi-Tick Kinematic Dash / Rocket Boost / Leap / Roll / Charge Engine!
// Moves smoothly via collision-checked player.teleportTo() across N ticks (100% immune to velocity/crouch/bow/shield clamps!)
// [v24.8] 4-Corner Hitbox-Safe Clearance Check (+0.05 floor epsilon & +-0.25 width margin — zero wall clipping/floor bounce!)
function isHazardousBlinkBlock(state) {
  if (state == null || state.isAir()) return false;
  try {
    let k = String(EnchBuiltInRegistries.BLOCK.getKey(state.getBlock())).toLowerCase();
    if (k.includes('lava') || k.includes('fire') || k.includes('magma') || k.includes('cactus') || k.includes('sweet_berry')) return true;
  } catch (e) {}
  try {
    let fs = typeof state.getFluidState === 'function' ? state.getFluidState() : null;
    if (fs != null && !fs.isEmpty() && String(fs).toLowerCase().includes('lava')) return true;
  } catch (e2) {}
  return false;
}

function isSafeBlinkSpot(level, bx, by, bz) {
  if (level == null) return false;
  try {
    let fx = Math.floor(bx), fy = Math.floor(by), fz = Math.floor(bz);
    let stF = level.getBlockState(new EnchBlockPos(fx, fy, fz));
    let stH = level.getBlockState(new EnchBlockPos(fx, fy + 1, fz));
    let stB = level.getBlockState(new EnchBlockPos(fx, fy - 1, fz));
    if (isSolidBlockState(stF) || isSolidBlockState(stH)) return false;
    if (isHazardousBlinkBlock(stF) || isHazardousBlinkBlock(stH) || isHazardousBlinkBlock(stB)) return false;
    return true;
  } catch (e) { return false; }
}

function hasEntityClearance(lvlRef, cx, cy, cz) {
  try {
    let fy = Math.floor(cy + 0.05);
    let hy = Math.floor(cy + 1.05);
    let offs = [-0.24, 0.24];
    for (let xi = 0; xi < 2; xi++) {
      for (let zi = 0; zi < 2; zi++) {
        let bx = Math.floor(cx + offs[xi]);
        let bz = Math.floor(cz + offs[zi]);
        let bf = lvlRef.getBlockState(new EnchBlockPos(bx, fy, bz));
        let bh = lvlRef.getBlockState(new EnchBlockPos(bx, hy, bz));
        if (isSolidBlockState(bf) || isSolidBlockState(bh)) return false;
      }
    }
    return true;
  } catch (e) { return false; }
}

function performSmoothDash(player, totalHorizDist, verticalHeight, steps, opts) {
  if (player == null || player.level == null || player.vehicle != null) return false;
  let lvlRef = player.level;
  let dirX = 0.0, dirZ = 1.0;
  if (opts && typeof opts.dirX === 'number' && typeof opts.dirZ === 'number') {
    let olen = Math.sqrt(opts.dirX * opts.dirX + opts.dirZ * opts.dirZ) || 1.0;
    dirX = opts.dirX / olen; dirZ = opts.dirZ / olen;
  } else {
    let ray = getPlayerLookRay(player);
    let hlen = Math.sqrt(ray.lx * ray.lx + ray.lz * ray.lz) || 1.0;
    dirX = ray.lx / hlen; dirZ = ray.lz / hlen;
  }
  let nSteps = Math.max(2, Math.floor(steps || 5));
  let stepH = (Number(totalHorizDist) || 8.0) / nSteps;
  let vH = Number(verticalHeight) || 0.0;
  let climbOnly = Boolean(opts && opts.climbOnly);
  let snapGround = !climbOnly && Boolean(opts && opts.snapGround);
  let trailP1 = (opts && opts.p1) ? opts.p1 : 'GUST';
  let trailP2 = (opts && opts.p2) ? opts.p2 : 'END_ROD';
  let onStep = (opts && typeof opts.onStep === 'function') ? opts.onStep : null;
  let onFinish = (opts && typeof opts.onFinish === 'function') ? opts.onFinish : null;

  let st = {
    x: Number(player.x),
    y: Number(player.y),
    z: Number(player.z),
    stopped: false,
    finished: false
  };

  const finishOnce = () => {
    if (st.finished) return;
    st.finished = true;
    if (isEntityAliveValid(player) && player.level === lvlRef && player.vehicle == null) {
      if (snapGround) {
        // [v24.9] Continuous downward ground snap up to 6.0 blocks (even if Warlord's Leap hits a wall at peak height!)
        let curSnapY = st.y;
        let landedY = null;
        for (let dy = 0.25; dy <= 6.0; dy += 0.25) {
          let testY = st.y - dy;
          if (hasEntityClearance(lvlRef, st.x, testY, st.z)) {
            curSnapY = testY;
          } else {
            landedY = Math.floor(testY + 0.05) + 1.0;
            break;
          }
        }
        if (landedY != null && hasEntityClearance(lvlRef, st.x, landedY, st.z)) {
          st.y = landedY;
          try {
            if (typeof player.teleportTo === 'function') player.teleportTo(st.x, st.y, st.z);
            else setProjPosSafe(player, st.x, st.y, st.z);
          } catch (e) {}
        }
      }
      try { player.fallDistance = 0.0; } catch (ef) {}
      if (onFinish != null) {
        try { onFinish(Number(player.x), Number(player.y), Number(player.z)); } catch (e) {}
      }
    }
  };

  const advanceStep = (sIdx) => {
    if (st.stopped || !isEntityAliveValid(player) || player.level !== lvlRef || player.vehicle != null) {
      finishOnce();
      return;
    }
    let frac = sIdx / nSteps;
    let prevFrac = (sIdx - 1) / nSteps;
    let targetDy = 0.0;
    if (climbOnly) {
      let easeCur = 1.0 - Math.pow(1.0 - frac, 1.6);
      let easePrev = 1.0 - Math.pow(1.0 - prevFrac, 1.6);
      targetDy = (easeCur - easePrev) * vH;
    } else if (vH > 0.0) {
      let arcCur = sIdx >= nSteps ? 0.0 : Math.sin(frac * Math.PI) * vH;
      let arcPrev = Math.sin(prevFrac * Math.PI) * vH;
      targetDy = arcCur - arcPrev;
    }

    let microN = Math.max(2, Math.ceil(Math.max(stepH, Math.abs(targetDy)) / 0.45));
    let mDx = (dirX * stepH) / microN;
    let mDy = targetDy / microN;
    let mDz = (dirZ * stepH) / microN;

    for (let m = 0; m < microN; m++) {
      let nx = st.x + mDx;
      let ny = st.y + mDy;
      let nz = st.z + mDz;
      if (hasEntityClearance(lvlRef, nx, ny, nz)) {
        st.x = nx; st.y = ny; st.z = nz;
      } else if (mDy < -0.05 && hasEntityClearance(lvlRef, nx, Math.floor(ny + 0.05) + 1.0, nz)) {
        // Clean landing onto floor during descent (no +1 block upward bounce!)
        st.x = nx; st.y = Math.floor(ny + 0.05) + 1.0; st.z = nz;
      } else if (!climbOnly && mDy >= -0.05 && hasEntityClearance(lvlRef, nx, ny + 1.0, nz)) {
        // Auto-step up 1-block ledges/stairs/curbs while moving horizontally!
        st.x = nx; st.y = ny + 1.0; st.z = nz;
      } else if (hasEntityClearance(lvlRef, st.x, ny, st.z)) {
        st.y = ny;
        if (!climbOnly) { st.stopped = true; break; }
      } else if (hasEntityClearance(lvlRef, nx, st.y, nz)) {
        st.x = nx; st.z = nz;
      } else {
        st.stopped = true;
        break;
      }
    }

    try {
      player.fallDistance = 0.0;
      if (typeof player.teleportTo === 'function') player.teleportTo(st.x, st.y, st.z);
      else setProjPosSafe(player, st.x, st.y, st.z);
    } catch (e) {}

    spawnFx(lvlRef, trailP1, st.x, st.y + 0.5, st.z, 6, 0.25, 0.22, 0.25, 0.04);
    if (trailP2) spawnFx(lvlRef, trailP2, st.x, st.y + 0.7, st.z, 4, 0.20, 0.20, 0.20, 0.02);
    if (onStep != null) {
      try { onStep(sIdx, st.x, st.y, st.z, dirX, dirZ); } catch (es) {}
    }
    if (sIdx >= nSteps || st.stopped) finishOnce();
  };

  advanceStep(1);
  for (let i = 2; i <= nSteps; i++) {
    ((stepIdx) => {
      scheduleV20Task(lvlRef, stepIdx - 1, () => advanceStep(stepIdx));
    })(i);
  }
  return true;
}

// [v24.8] Guaranteed Smooth Pull toward Anchor (4-corner wall safe + mount safe!)
function pullEntitySmooth(anchor, target, stopDist, steps) {
  if (anchor == null || target == null || target.level == null || target.vehicle != null) return;
  let lvlRef = target.level;
  let nSteps = Math.max(2, Math.floor(steps || 3));
  let startX = Number(target.x), startY = Number(target.y), startZ = Number(target.z);
  let ax = Number(anchor.x), ay = Number(anchor.y), az = Number(anchor.z);
  let dx = ax - startX, dz = az - startZ;
  let dist = Math.sqrt(dx * dx + dz * dz);
  if (dist <= stopDist + 0.2) return;
  let pullTotal = dist - stopDist;
  let ux = dx / dist, uz = dz / dist;

  let cur = { x: startX, y: startY, z: startZ, stopped: false };
  const doPullStep = (idx) => {
    if (cur.stopped || !isEntityAliveValid(target) || target.level !== lvlRef || target.vehicle != null) return;
    let frac = idx / nSteps;
    let nx = startX + ux * (pullTotal * frac);
    let nz = startZ + uz * (pullTotal * frac);
    let ny = startY + (ay - startY) * frac + Math.sin(frac * Math.PI) * 0.55;
    if (hasEntityClearance(lvlRef, nx, ny, nz)) {
      cur.x = nx; cur.y = ny; cur.z = nz;
    } else if (hasEntityClearance(lvlRef, nx, ny + 1.0, nz)) {
      cur.x = nx; cur.y = ny + 1.0; cur.z = nz;
    } else {
      cur.stopped = true;
      return;
    }
    try {
      if (typeof target.teleportTo === 'function') target.teleportTo(cur.x, cur.y, cur.z);
      else setProjPosSafe(target, cur.x, cur.y, cur.z);
    } catch (e) {}
    spawnFx(lvlRef, 'PORTAL', cur.x, cur.y + 0.9, cur.z, 5, 0.25, 0.3, 0.25, 0.04);
  };

  doPullStep(1);
  for (let s = 2; s <= nSteps; s++) {
    ((si) => { scheduleV20Task(lvlRef, si - 1, () => doPullStep(si)); })(s);
  }
}

function pushEntityOutward(origin, victim, force) {
  if (!force || force <= 0 || origin == null || victim == null) return;
  try {
    let dx = Number(victim.x) - Number(origin.x);
    let dz = Number(victim.z) - Number(origin.z);
    let len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.05) { dx = 0.5; dz = 0.5; len = 0.71; }
    let px = (dx / len) * force;
    let pz = (dz / len) * force;
    launchEntityVelocity(victim, px, 0.34, pz);
  } catch (e) {}
}

// Safe non-recursive AoE burst (uses indirectMagic + RpgBridge.inSplashBurst so 01 won't re-multiply!)
function enchSplashBurst(attacker, origin, radius, splashDmg, effectId, effectTicks, effectAmp, knockbackForce, maxTargets, beamParticle, excludeUids, outHitUids, scaleMode) {
  if (_inEnchSplash || attacker == null || origin == null || origin.level == null) return 0;
  _inEnchSplash = true;
  RpgBridge.inSplashBurst = true;
  let hitCount = 0;
  let limit = maxTargets || 8;
  try {
    let box = new EnchAABB(
      Number(origin.x) - radius, Number(origin.y) - 1.5, Number(origin.z) - radius,
      Number(origin.x) + radius, Number(origin.y) + 2.5, Number(origin.z) + radius
    );
    let list = origin.level.getEntitiesOfClass(EnchLivingEntity, box);
    for (let i = 0; i < list.size() && hitCount < limit; i++) {
      let ent = list.get(i);
      if (ent == null || !ent.isAlive()) continue;
      let euid = String(ent.uuid);
      if (euid === String(attacker.uuid) || euid === String(origin.uuid)) continue;
      if (excludeUids != null && excludeUids[euid]) continue;
      if (ent.isPlayer() && enchAreTeammates(attacker, ent)) continue;
      let tid = String(ent.type).toLowerCase();
      if (tid.includes('villager') || tid.includes('iron_golem') || tid.includes('armor_stand')) continue;
      if (enchDist(origin, ent) > radius) continue;
      try {
        let scaledSplash = scaleMode ? (splashDmg * getRelicPowerScale(attacker, scaleMode, ent.isPlayer())) : splashDmg;
        let finalSplash = ent.isPlayer() ? applyPvpProcSoftCap(String(attacker.uuid), ent, Math.min(scaledSplash * 0.55, 18.0), origin.level) : Math.min(scaledSplash, 180.0);
        if (finalSplash >= 0.5) {
          let ds = null;
          try { ds = origin.level.damageSources().indirectMagic(attacker, attacker); } catch (ex) { ds = origin.level.damageSources().generic(); }
          if (typeof ent.hurt === 'function') ent.hurt(ds, finalSplash);
          else ent.attack(ds, finalSplash);
        }
        if (effectId) ent.potionEffects.add(effectId, effectTicks || 50, effectAmp || 0);
        if (knockbackForce && knockbackForce > 0) pushEntityOutward(origin, ent, knockbackForce);
        if (beamParticle) {
          spawnLineFx(origin.level, beamParticle, Number(origin.x), Number(origin.y) + 1.0, Number(origin.z), Number(ent.x), Number(ent.y) + 1.0, Number(ent.z), 8);
          spawnFx(origin.level, beamParticle, ent.x, Number(ent.y) + 1.0, ent.z, 6, 0.25, 0.25, 0.25, 0.05);
        }
        if (outHitUids != null) outHitUids[euid] = true;
        hitCount++;
      } catch (e) {}
    }
  } catch (e) {} finally {
    RpgBridge.inSplashBurst = false;
    _inEnchSplash = false;
  }
  return hitCount;
}

function applyFinalBossSoftCap(target, dmg, attackerUid, now) {
  if (target == null || target.isPlayer()) return dmg;
  try { if (String(target.type).toLowerCase().includes('dummy')) return dmg; } catch (e) {}
  let maxHp = Number(target.maxHealth) || 20.0;
  if (maxHp < 600.0) return dmg;
  let softCap = maxHp * 0.16;
  let key = (attackerUid || 'env') + ':' + String(target.uuid);
  let rec = _bossBurstWindow07[key];
  if (!rec || (now - rec.startTick) > 10) rec = { startTick: now, dmg: 0.0 };
  let remainingFull = Math.max(0.0, softCap - rec.dmg);
  let outDmg = dmg > remainingFull ? (remainingFull + (dmg - remainingFull) * 0.25) : dmg;
  rec.dmg += outDmg;
  _bossBurstWindow07[key] = rec;
  return outDmg;
}

// --- AUTO-AIM HITSCAN LOCK-ON, 14-BLOCK WALL-PIERCE & CLASS APEX ENGINE (v19.5) ---
// [v23.3] Rolling 20-tick PvP Soft-Cap for staggered delayed multi-proc hits (PvE / Bosses 100% untouched!)
function applyPvpProcSoftCap(attackerUid, victim, dmg, level) {
  if (victim == null || !victim.isPlayer() || dmg <= 0) return dmg;
  let vuid = String(victim.uuid);
  if (attackerUid && attackerUid === vuid) return dmg;
  let now = enchGameTick(level || victim.level);
  let victimMax = Math.max(20.0, Number(victim.maxHealth) || 20.0);
  let softCap = victimMax * 0.12; // [v24.29 Note 1] 12% MaxHP/1.5s, 15% overflow + 15t ICD
  let key = (attackerUid || 'env') + ':' + vuid;
  let rec = _pvpProcBurstWindow[key];
  if (!rec || (now - rec.startTick) > 30) rec = { startTick: now, dmg: 0.0, lastTick: -999 };
  let finalD = dmg;
  if (rec.lastTick > 0 && (now - rec.lastTick) < 15) finalD *= 0.35;
  rec.lastTick = now;
  let remFull = Math.max(0.0, softCap - rec.dmg);
  if (finalD > remFull) finalD = remFull + (finalD - remFull) * 0.15;
  rec.dmg += finalD;
  _pvpProcBurstWindow[key] = rec;
  return finalD;
}

function getMaxPhaseBlocks(phaseLvl, isArcherMode) {
  if (!phaseLvl || phaseLvl <= 0) return 0;
  if (isArcherMode) {
    if (phaseLvl === 1) return 4;
    if (phaseLvl === 2) return 6;
    return 8; // Archer Mid-Range Duelist cover pierce: 4/6/8 blocks
  }
  if (phaseLvl === 1) return 8;
  if (phaseLvl === 2) return 13;
  return 18; // Gunslinger Phase Rounds (v21.0 Buffed Manual Wallbang): 8/13/18 non-obsidian solid blocks
}
function setProjPosSafe(proj, x, y, z) {
  try {
    if (typeof proj.setPos === 'function') proj.setPos(Number(x), Number(y), Number(z));
    else { proj.x = Number(x); proj.y = Number(y); proj.z = Number(z); }
  } catch (e) {}
}

function setProjRotFromVel(proj, vx, vy, vz) {
  try {
    let horiz = Math.sqrt(vx * vx + vz * vz);
    let yaw = Math.atan2(vx, vz) * (180.0 / Math.PI);
    let pitch = Math.atan2(vy, horiz) * (180.0 / Math.PI);
    if (typeof proj.setYRot === 'function') proj.setYRot(yaw);
    if (typeof proj.setXRot === 'function') proj.setXRot(pitch);
  } catch (e) {}
}

// 100% EXACT Minecraft 1.21.1 Look Vector & Eye Position (uses native getEyePosition() + getLookAngle()!)
function getPlayerLookRay(player) {
  let ox = Number(player.x), oy = Number(player.y) + (player.isCrouching() ? 1.27 : 1.62), oz = Number(player.z);
  try {
    if (typeof player.getEyePosition === 'function') {
      let ep = player.getEyePosition();
      if (ep != null) {
        ox = Number(typeof ep.x === 'function' ? ep.x() : ep.x);
        oy = Number(typeof ep.y === 'function' ? ep.y() : ep.y);
        oz = Number(typeof ep.z === 'function' ? ep.z() : ep.z);
      }
    } else if (typeof player.getEyeY === 'function') {
      oy = Number(player.getEyeY());
    }
  } catch (e) {}

  let lx = 0, ly = 0, lz = 1;
  let gotVec = false;
  try {
    if (typeof player.getLookAngle === 'function') {
      let la = player.getLookAngle();
      if (la != null) {
        let vx = Number(typeof la.x === 'function' ? la.x() : la.x);
        let vy = Number(typeof la.y === 'function' ? la.y() : la.y);
        let vz = Number(typeof la.z === 'function' ? la.z() : la.z);
        let len = Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (!isNaN(len) && len > 0.01) {
          lx = vx / len; ly = vy / len; lz = vz / len;
          gotVec = true;
        }
      }
    }
  } catch (e) {}

  if (!gotVec) {
    let yaw = getEntityYawSafe(player) * (Math.PI / 180.0);
    let pitch = getEntityPitchSafe(player) * (Math.PI / 180.0);
    lx = -Math.sin(yaw) * Math.cos(pitch);
    ly = -Math.sin(pitch);
    lz = Math.cos(yaw) * Math.cos(pitch);
  }
  return { ox: ox, oy: oy, oz: oz, lx: lx, ly: ly, lz: lz };
}

function isEntityAliveValid(ent) {
  if (ent == null) return false;
  try {
    return ent.isAlive() && !(typeof ent.isRemoved === 'function' && ent.isRemoved());
  } catch (e) { return false; }
}

function isValidAutoAimTarget(shooter, cand, dist) {
  if (!isEntityAliveValid(cand)) return false;
  if (String(cand.uuid) === String(shooter.uuid)) return false;
  if (cand.isPlayer()) {
    if (enchAreTeammates(shooter, cand)) return false;
  } else {
    let ctid = String(cand.type).toLowerCase();
    if (ctid.includes('villager') || ctid.includes('iron_golem') || ctid.includes('armor_stand')) return false;
  }
  return true;
}

// Blocks you can literally SEE through (leaves, glass, bars, fences, chains, grates) never block sniper sightlines!
function isSeeThroughForSightline(state) {
  if (state == null || state.isAir()) return true;
  if (!isSolidBlockState(state)) return true;
  try {
    let blkKey = String(EnchBuiltInRegistries.BLOCK.getKey(state.getBlock())).toLowerCase();
    if (blkKey.includes('leaves') || blkKey.includes('glass') || blkKey.includes('pane') ||
        blkKey.includes('bars') || blkKey.includes('fence') || blkKey.includes('chain') ||
        blkKey.includes('grate') || blkKey.includes('scaffold') || blkKey.includes('bamboo') ||
        blkKey.includes('web') || blkKey.includes('vine') || blkKey.includes('ladder') ||
        blkKey.includes('trapdoor')) {
      return true;
    }
  } catch (e) {}
  return false;
}

// Fast chunk-safe sightline & wall counter up to 256+ blocks!
function traceBlocksBetween(level, x1, y1, z1, x2, y2, z2, maxPassableWalls) {
  let dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.35) return { blocked: false, wallCount: 0, firstPos: null, lastPos: null, unphaseable: false };
  let nx = dx / dist, ny = dy / dist, nz = dz / dist;
  let seen = {};
  let wallCount = 0;
  let firstPos = null, lastPos = null;
  let maxDist = Math.max(0.25, dist - 0.35);
  let step = maxPassableWalls > 0 ? 0.30 : 0.42;
  for (let d = 0.45; d <= maxDist; d += step) {
    let sx = x1 + nx * d, sy = y1 + ny * d, sz = z1 + nz * d;
    let bx = Math.floor(sx), by = Math.floor(sy), bz = Math.floor(sz);
    let bKey = bx + ',' + by + ',' + bz;
    if (seen[bKey]) continue;
    let bPos = new EnchBlockPos(bx, by, bz);
    try { if (typeof level.isLoaded === 'function' && !level.isLoaded(bPos)) break; } catch (e) {}
    let bState = level.getBlockState(bPos);
    if (!isSeeThroughForSightline(bState)) {
      seen[bKey] = true;
      if (!isBlockPassableForPhase(level, bx, by, bz)) {
        return { blocked: true, wallCount: wallCount + 1, firstPos: firstPos || { x: sx, y: sy, z: sz }, lastPos: { x: sx, y: sy, z: sz }, unphaseable: true };
      }
      wallCount++;
      if (!firstPos) firstPos = { x: sx, y: sy, z: sz };
      lastPos = { x: sx, y: sy, z: sz };
      if (wallCount > maxPassableWalls) {
        return { blocked: true, wallCount: wallCount, firstPos: firstPos, lastPos: lastPos, unphaseable: false };
      }
    }
  }
  return { blocked: false, wallCount: wallCount, firstPos: firstPos, lastPos: lastPos, unphaseable: false };
}

// Fast segmented ray-cone entity collector — scans up to 256 blocks cleanly with zero server lag!
function collectRayCandidates(level, ray, maxRange, minDot) {
  let out = [];
  let seen = {};
  if (level == null) return out;
  try {
    let pls = level.players;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p == null) continue;
      let u = String(p.uuid);
      if (!seen[u]) { seen[u] = true; out.push(p); }
    }
  } catch (e) {}

  let sinCone = Math.sqrt(Math.max(0.01, 1.0 - minDot * minDot));
  let segLen = 48.0;
  for (let d0 = 0.0; d0 < maxRange; d0 += segLen) {
    let d1 = Math.min(maxRange, d0 + segLen);
    let pad = Math.min(46.0, Math.max(4.5, d1 * sinCone + 2.5));
    let x0 = ray.ox + ray.lx * d0, y0 = ray.oy + ray.ly * d0, z0 = ray.oz + ray.lz * d0;
    let x1 = ray.ox + ray.lx * d1, y1 = ray.oy + ray.ly * d1, z1 = ray.oz + ray.lz * d1;
    let midPos = new EnchBlockPos(Math.floor((x0 + x1) * 0.5), Math.floor((y0 + y1) * 0.5), Math.floor((z0 + z1) * 0.5));
    try { if (typeof level.isLoaded === 'function' && !level.isLoaded(midPos)) continue; } catch (e) {}
    try {
      let box = new EnchAABB(
        Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.min(z0, z1) - pad,
        Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, Math.max(z0, z1) + pad
      );
      let list = level.getEntitiesOfClass(EnchLivingEntity, box);
      for (let i = 0; i < list.size(); i++) {
        let e = list.get(i);
        if (e == null) continue;
        let u = String(e.uuid);
        if (!seen[u]) { seen[u] = true; out.push(e); }
      }
    } catch (e) {}
  }
  return out;
}

function findAutoAimTarget(shooter, maxRange, minDot, phaseLvl, minRangeOpt, isArcherMode) {
  if (shooter == null || shooter.level == null) return null;
  let minR = (minRangeOpt && minRangeOpt > 1.2) ? minRangeOpt : 1.2;
  let ray = getPlayerLookRay(shooter);
  let bestEnt = null, bestTrace = null, bestDist = 999.0, bestScore = -999.0;
  try {
    let cands = collectRayCandidates(shooter.level, ray, maxRange, minDot);
    for (let c = 0; c < cands.length; c++) {
      let cand = cands[c];
      if (cand == null) continue;
      let tx = Number(cand.x);
      let ty = Number(cand.y) + getEntityHeightSafe(cand) * 0.58;
      let tz = Number(cand.z);
      let dx = tx - ray.ox, dy = ty - ray.oy, dz = tz - ray.oz;
      let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < minR || d > maxRange) continue;
      if (!isValidAutoAimTarget(shooter, cand, d)) continue;
      let dot = (dx / d) * ray.lx + (dy / d) * ray.ly + (dz / d) * ray.lz;
      if (dot < minDot) continue;

      let allowedWalls = getMaxPhaseBlocks(phaseLvl, isArcherMode);
      let tr = traceBlocksBetween(shooter.level, ray.ox, ray.oy, ray.oz, tx, ty, tz, allowedWalls);
      if (tr.blocked) continue;

      let glowBonus = enchHasEffect(cand, 'minecraft:glowing') ? 0.14 : 0.0;
      let score = (dot * 4.0) + glowBonus - (d * 0.00012) - (tr.wallCount * 0.02);
      if (score > bestScore) {
        bestScore = score;
        bestEnt = cand;
        bestTrace = tr;
        bestDist = d;
      }
    }
  } catch (e) {}
  return bestEnt != null ? { ent: bestEnt, trace: bestTrace, dist: bestDist, ray: ray } : null;
}

// [v21.0] PURE MANUAL CROSSHAIR INSTANT HITSCAN (Zero Auto-Aim! Crosshair must be directly on target hitbox!)
function findManualHitscanTarget(shooter, maxRange, phaseLvl, minRangeOpt, isArcherMode) {
  if (shooter == null || shooter.level == null) return null;
  let minR = (minRangeOpt && minRangeOpt > 1.2) ? minRangeOpt : 1.2;
  let ray = getPlayerLookRay(shooter);
  let level = shooter.level;
  let bestEnt = null, bestTrace = null, bestDist = 9999.0;
  try {
    let cands = collectRayCandidates(level, ray, maxRange, 0.990);
    let allowedWalls = getMaxPhaseBlocks(phaseLvl, isArcherMode);
    for (let c = 0; c < cands.length; c++) {
      let cand = cands[c];
      if (cand == null) continue;
      let entH = getEntityHeightSafe(cand);
      let tx = Number(cand.x);
      let ty = Number(cand.y) + entH * 0.55;
      let tz = Number(cand.z);
      let dx = tx - ray.ox, dy = ty - ray.oy, dz = tz - ray.oz;
      let projT = dx * ray.lx + dy * ray.ly + dz * ray.lz;
      if (projT < minR || projT > maxRange || projT >= bestDist) continue;
      if (!isValidAutoAimTarget(shooter, cand, projT)) continue;

      let rx = ray.ox + ray.lx * projT - tx;
      let ry = ray.oy + ray.ly * projT - ty;
      let rz = ray.oz + ray.lz * projT - tz;
      let horizSq = rx * rx + rz * rz;
      let maxHoriz = 0.48 + Math.min(0.58, projT * 0.0024);
      let maxVert = entH * 0.58 + 0.16 + Math.min(0.42, projT * 0.0018);
      if (horizSq > (maxHoriz * maxHoriz) || Math.abs(ry) > maxVert) continue;

      let effWallsAllowed = (cand.isPlayer() && !isArcherMode) ? Math.min(3, allowedWalls) : allowedWalls; // [v24.29 Note 1]
      let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, effWallsAllowed);
      if (tr.blocked) continue;
      bestDist = projT;
      bestEnt = cand;
      bestTrace = tr;
    }
  } catch (e) {}
  return bestEnt != null ? { ent: bestEnt, trace: bestTrace, dist: bestDist, ray: ray } : null;
}

// Standalone Manual Wall-Pierce raycast (up to 180m for Phase Rounds guns / 55m for Phantom Arrow bows!)
function findWallPierceTarget(shooter, maxRange, phaseLvl, isArcherMode) {
  if (shooter == null || shooter.level == null || phaseLvl <= 0) return null;
  let ray = getPlayerLookRay(shooter);
  let level = shooter.level;

  let firstWallD = -1;
  let maxWallCap = getMaxPhaseBlocks(phaseLvl, isArcherMode);
  for (let d = 0.45; d <= maxRange; d += 0.30) {
    let sx = ray.ox + ray.lx * d, sy = ray.oy + ray.ly * d, sz = ray.oz + ray.lz * d;
    let bx = Math.floor(sx), by = Math.floor(sy), bz = Math.floor(sz);
    let bPos = new EnchBlockPos(bx, by, bz);
    try { if (typeof level.isLoaded === 'function' && !level.isLoaded(bPos)) break; } catch (e) {}
    let bs = level.getBlockState(bPos);
    if (!isSeeThroughForSightline(bs)) {
      if (!isBlockPassableForPhase(level, bx, by, bz)) return null;
      firstWallD = d;
      break;
    }
  }
  if (firstWallD < 0) return null;

  let cands = collectRayCandidates(level, ray, maxRange, 0.96);

  for (let i = 0; i < cands.length; i++) {
    let e = cands[i];
    if (e == null || !isEntityAliveValid(e) || String(e.uuid) === String(shooter.uuid)) continue;
    let dx = Number(e.x) - ray.ox;
    let dy = (Number(e.y) + getEntityHeightSafe(e) * 0.55) - ray.oy;
    let dz = Number(e.z) - ray.oz;
    let projT = dx * ray.lx + dy * ray.ly + dz * ray.lz;
    if (projT > 0.3 && projT < firstWallD) {
      let px = ray.ox + ray.lx * projT - Number(e.x);
      let py = ray.oy + ray.ly * projT - (Number(e.y) + getEntityHeightSafe(e) * 0.55);
      let pz = ray.oz + ray.lz * projT - Number(e.z);
      if ((px * px + py * py + pz * pz) <= 1.2) return null;
    }
  }

  let bestEnt = null, bestTrace = null, bestDist = 999.0;
  for (let i = 0; i < cands.length; i++) {
    let cand = cands[i];
    if (cand == null) continue;
    let tx = Number(cand.x);
    let ty = Number(cand.y) + getEntityHeightSafe(cand) * 0.58;
    let tz = Number(cand.z);
    let dx = tx - ray.ox, dy = ty - ray.oy, dz = tz - ray.oz;
    let projT = dx * ray.lx + dy * ray.ly + dz * ray.lz;
    if (projT <= firstWallD || projT > maxRange) continue;
    if (!isValidAutoAimTarget(shooter, cand, projT)) continue;
    let entH = getEntityHeightSafe(cand);
    let px = ray.ox + ray.lx * projT - tx;
    let py = ray.oy + ray.ly * projT - ty;
    let pz = ray.oz + ray.lz * projT - tz;
    let horizSq = px * px + pz * pz;
    let glowPad = enchHasEffect(cand, 'minecraft:glowing') ? 0.22 : 0.0;
    let maxHoriz = 0.58 + glowPad + Math.min(0.65, projT * 0.003);
    let maxVert = entH * 0.60 + 0.22 + glowPad + Math.min(0.48, projT * 0.0022);
    if (horizSq > (maxHoriz * maxHoriz) || Math.abs(py) > maxVert) continue;

    let allowedWalls = (cand.isPlayer() && !isArcherMode) ? Math.min(3, maxWallCap) : maxWallCap; // [v24.29 Note 1]
    let tr = traceBlocksBetween(level, ray.ox, ray.oy, ray.oz, tx, ty, tz, allowedWalls);
    if (tr.blocked || tr.wallCount <= 0) continue;
    if (projT < bestDist) {
      bestDist = projT;
      bestEnt = cand;
      bestTrace = tr;
    }
  }
  return bestEnt != null ? { ent: bestEnt, trace: bestTrace, dist: bestDist, ray: ray } : null;
}

function estimateGunBulletDamage(ent, shooter) {
  let est = 12.0;
  let gotEntityDmg = false;
  try {
    if (ent != null && typeof ent.getDamage === 'function') {
      let d = Number(ent.getDamage());
      if (!isNaN(d) && d >= 2.0 && d <= 250.0) { est = d; gotEntityDmg = true; }
    }
  } catch (e) {}
  let mhSt = getSlotItemSafe(shooter, 'mainhand');
  let ohSt = getSlotItemSafe(shooter, 'offhand');
  let mhRaw = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';
  let ohRaw = ohSt != null && !ohSt.isEmpty() ? String(ohSt.id).toLowerCase() : '';
  let mh = (mhRaw.startsWith('scguns:') || mhRaw === 'reliquary:handgun' || mhRaw.startsWith('cataclysm:')) ? mhRaw : (ohRaw || mhRaw);
  if (!gotEntityDmg) {
    if (mh.includes('gauss') || mh.includes('rocket') || mh.includes('astella') || mh.includes('llr_director') || mh.includes('laser_gatling')) est = 22.0;
    else if (mh.includes('sequoia') || mh.includes('lockewood') || mh.includes('niami') || mh.includes('micina') || mh.includes('stigg') || mh.includes('iron_javelin') || mh.includes('iron_spear')) est = 18.0;
    else if (mh.includes('grandle') || mh.includes('kalaskah') || mh.includes('mas_55') || mh.includes('mk43') || mh.includes('marlin') || mh.includes('winnie') || mh.includes('saketini')) est = 15.0;
    else if (mh.includes('musket') || mh.includes('carabine') || mh.includes('rifle') || mh.includes('shotgun') || mh.includes('boomstick') || mh.includes('jackhammer')) est = 13.0;
  }
  // Calibrate against recent real physical gun shot from the same weapon (preserves attachments/Apotheosis affixes!)
  try {
    if (shooter != null && shooter.level != null && RpgBridge.lastRawGunDmg) {
      let rec = RpgBridge.lastRawGunDmg[String(shooter.uuid)];
      let now = enchGameTick(shooter.level);
      if (rec != null && (now - rec.tick) <= 600 && rec.item === mh && rec.dmg > est) {
        est = Math.min(350.0, rec.dmg);
      }
    }
  } catch (e) {}
  return est;
}

function estimateArrowDamage(ent, shooter) {
  let bd = 2.0;
  let spd = 3.0;
  let isCrit = false;
  try {
    if (ent != null) {
      if (typeof ent.getBaseDamage === 'function') {
        let rawBd = Number(ent.getBaseDamage());
        if (!isNaN(rawBd) && rawBd > 0.1) bd = rawBd;
      }
      let v = getVelVec(ent);
      if (v != null) {
        let rawSpd = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
        if (!isNaN(rawSpd) && rawSpd > 0.2) spd = rawSpd;
      }
      if (typeof ent.isCritArrow === 'function' && ent.isCritArrow()) isCrit = true;
    }
  } catch (e) {}

  let mhSt = getSlotItemSafe(shooter, 'mainhand');
  let ohSt = getSlotItemSafe(shooter, 'offhand');
  let mhId = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';
  let ohId = ohSt != null && !ohSt.isEmpty() ? String(ohSt.id).toLowerCase() : '';
  let bowId = (mhId.includes('bow') || mhId.includes('rainfall') || mhId.includes('arbalest')) ? mhId : (ohId || mhId);

  // 1. Include Minecraft 1.21.1 Power enchantment (evaluated on hit in 1.21.1, NOT baked into baseDamage on spawn!)
  let powerLvl = Math.max(
    getAnyStackEnchLevel(mhSt, 'minecraft:power', 15),
    getAnyStackEnchLevel(ohSt, 'minecraft:power', 15)
  );
  if (powerLvl > 0) {
    bd += 0.5 * (powerLvl + 1);
  }

  let est = bd * Math.max(1.8, Math.min(4.2, spd));
  if (isCrit) est *= 1.35;

  // Modded apex bow base floors
  if (bowId === 'celestisynth:rainfall_serenity') est = Math.max(est, 18.0 + powerLvl * 2.5);
  else if (bowId === 'cataclysm:cursed_bow') est = Math.max(est, 14.0 + powerLvl * 2.0);

  // 2. Include Puffish Attributes flat Ranged Damage + Apothic Attributes Arrow Damage multiplier!
  let rangedFlat = Math.max(0.0, getAttrSafe07(shooter, 'puffish_attributes:ranged_damage', 0.0));
  let arrowMult = Math.max(1.0, getAttrSafe07(shooter, 'apothic_attributes:arrow_damage', 1.0));
  est = (est + rangedFlat) * arrowMult;

  // 3. Live calibration floor from recent real physical shots 1 & 2 with the same bow (guarantees Shot 3 is ALWAYS +38%/+55% stronger!)
  try {
    if (shooter != null && shooter.level != null && RpgBridge.lastRawBowDmg) {
      let rec = RpgBridge.lastRawBowDmg[String(shooter.uuid)];
      let now = enchGameTick(shooter.level);
      if (rec != null && (now - rec.tick) <= 600 && rec.item === bowId && rec.dmg > est) {
        est = rec.dmg;
      }
    }
  } catch (e) {}

  return Math.max(6.0, Math.min(350.0, est));
}

function drawHitscanBeamFx(level, x1, y1, z1, x2, y2, z2, primaryParticle, accentParticle) {
  if (level == null || level.clientSide) return;
  let dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  let dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.1) return;
  let nx = dx / dist, ny = dy / dist, nz = dz / dist;
  let ux = -nz, uy = 0.0, uz = nx;
  let ulen = Math.sqrt(ux * ux + uz * uz);
  if (ulen < 0.001) { ux = 1.0; uz = 0.0; ulen = 1.0; }
  ux /= ulen; uz /= ulen;
  let vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;

  let steps = Math.min(48, Math.max(10, Math.floor(dist / 1.7)));
  let pt1 = getFxParticle(primaryParticle);
  let pt2 = accentParticle ? getFxParticle(accentParticle) : null;
  for (let i = 1; i <= steps; i++) {
    let t = i / steps;
    let px = x1 + dx * t, py = y1 + dy * t, pz = z1 + dz * t;
    if (pt1 != null) sendParticleLongDist(level, pt1, px, py, pz, 2, 0.03, 0.03, 0.03, 0.008, 65536.0);
    if (pt2 != null) {
      let ang = i * 0.85;
      let sr = 0.24;
      let sxP = px + (ux * Math.cos(ang) + vx * Math.sin(ang)) * sr;
      let syP = py + (uy * Math.cos(ang) + vy * Math.sin(ang)) * sr;
      let szP = pz + (uz * Math.cos(ang) + vz * Math.sin(ang)) * sr;
      sendParticleLongDist(level, pt2, sxP, syP, szP, 1, 0.02, 0.02, 0.02, 0.005, 65536.0);
    }
  }
  spawnImpactFlashFx(level, x2, y2, z2, null, false);
}

function hasArtificerSetup(player) {
  if (player == null) return false;
  try {
    if (player.vehicle != null || player.tags.contains('oath_engineer')) return true;
    let slots = ['mainhand', 'offhand', 'head', 'chest', 'feet'];
    for (let i = 0; i < slots.length; i++) {
      let st = getSlotItemSafe(player, slots[i]);
      if (st == null || st.isEmpty()) continue;
      let sid = String(st.id).toLowerCase();
      if (sid.includes('create') || sid.includes('cbc') || sid.includes('aero') ||
          sid.includes('wrench') || sid.includes('drill') || sid.includes('saw') ||
          sid.includes('backtank') || sid.includes('diving_')) {
        return true;
      }
    }
  } catch (e) {}
  return false;
}

// [v23.1] Distinguishes Mech/Cannon/Create Tech hits (60% Full Siege Power) vs Generic On-Foot Weapons (40% Tactical Power)
function isMechOrCreateAttack(player, isMechPilotFallback, dmgLow) {
  if (isMechPilotFallback) return true;
  if (player != null && player.vehicle != null) return true;
  if (dmgLow) {
    if (dmgLow.includes('mechanical_') || dmgLow.includes('createbigcannons') ||
        dmgLow.includes('potato') || dmgLow.includes('cannon') || dmgLow.includes('shrapnel') ||
        dmgLow.includes('grapeshot') || dmgLow.includes('flak') || dmgLow.includes('torpedo') ||
        dmgLow.includes('crush') || dmgLow.includes('run_over')) return true;
  }
  if (player != null) {
    let mhSt = getSlotItemSafe(player, 'mainhand');
    let mh = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';
    if (mh.startsWith('create:') || mh.startsWith('createbigcannons:') || mh.includes('potato_cannon') || mh.includes('wrench')) return true;
  }
  return false;
}

// [v24.0] Unified Melee Weapon ID Check (covers Mace, Glaive, Spear, Halberd, Dagger, Knife, Skillet, Reliquary, Celestisynth, Cataclysm!)
// [v24.1] Unified Shield Check (covers Vanilla Shield, Cataclysm Bulwark of the Flame & Black Steel Targe, Crescentia & Bucklers!)
function isShieldItemId(idLow) {
  if (!idLow) return false;
  return idLow.includes('shield') || idLow.includes('bulwark') || idLow.includes('targe') ||
    idLow.includes('buckler') || idLow === 'celestisynth:crescentia';
}

function isMeleeWeaponId(idLow) {
  if (!idLow) return false;
  if (idLow.includes('shield') || idLow.includes('bulwark') || idLow.includes('targe') ||
      idLow.includes('bow') || idLow.includes('rainfall_serenity') || idLow.includes('wrath_of_the_desert') ||
      idLow.startsWith('scguns:') || idLow === 'cataclysm:laser_gatling' || idLow.includes('assault_shoulder_weapon') ||
      idLow.includes('spell_book') || idLow.includes('boss_token') ||
      idLow.includes('helmet') || idLow.includes('chestplate') || idLow.includes('leggings') || idLow.includes('boots')) return false;
  return idLow.includes('sword') || idLow.includes('axe') || idLow.includes('blade') ||
    idLow.includes('katana') || idLow.includes('scythe') || idLow.includes('glaive') ||
    idLow.includes('hammer') || idLow.includes('dagger') || idLow.includes('spear') ||
    idLow.includes('halberd') || idLow.includes('mace') || idLow.includes('cleaver') ||
    idLow.includes('rapier') || idLow.includes('sabre') || idLow.includes('lance') ||
    idLow.includes('claymore') || idLow.includes('trident') || idLow.includes('knife') ||
    idLow.includes('skillet') || idLow.includes('gauntlet') || idLow.includes('claw') ||
    idLow === 'celestisynth:keres' || idLow === 'celestisynth:solaris' || idLow === 'celestisynth:aquaflora' ||
    idLow === 'celestisynth:breezebreaker' || idLow === 'celestisynth:poltergeist' ||
    idLow === 'celestisynth:frostbound' || idLow === 'celestisynth:crescentia' ||
    idLow === 'cataclysm:the_incinerator' || idLow === 'cataclysm:soul_render' ||
    idLow === 'cataclysm:ceraunus' || idLow === 'cataclysm:astrape' ||
    idLow === 'cataclysm:meat_shredder' || idLow === 'cataclysm:the_annihilator' ||
    idLow === 'cataclysm:infernal_forge' || idLow === 'cataclysm:void_forge' ||
    idLow === 'cataclysm:the_immolator' || idLow === 'cataclysm:ancient_spear' ||
    idLow === 'reliquary:magicbane' || idLow === 'reliquary:mercy_cross';
}

// [v24.0] Prevents Artificer active Crouch+RC abilities from misfiring on Food, Potions, Boss Tokens, Books, or Blocks!
function isArtificerActiveHand(player, mhId) {
  if (player == null) return false;
  if (player.vehicle != null) return true;
  if (!mhId || mhId === 'minecraft:air') return true;
  if (mhId.includes('boss_token') || mhId.includes('potion') || mhId.includes('apple') ||
      mhId.includes('stew') || mhId.includes('soup') || mhId.includes('bread') ||
      mhId.includes('meat') || mhId.includes('beef') || mhId.includes('pork') ||
      mhId.includes('chicken') || mhId.includes('carrot') || mhId.includes('pie') ||
      mhId.includes('cake') || mhId.includes('milk') || mhId.includes('honey') ||
      mhId.includes('book') || mhId.includes('scroll') || mhId.includes('torch') ||
      mhId.includes('chest') || mhId.includes('bed') || mhId.includes('door')) return false;
  if (mhId.includes('create') || mhId.includes('cbc') || mhId.includes('aero') ||
      mhId.includes('wrench') || mhId.includes('drill') || mhId.includes('saw') ||
      mhId.includes('cannon') || mhId.includes('spyglass') || isMeleeWeaponId(mhId) ||
      mhId.startsWith('scguns:') || mhId.includes('bow')) return true;
  return false;
}

function isSniperIdMatch(idLow) {
  if (!idLow) return false;
  return idLow.includes('gauss') || idLow.includes('astella') || idLow.includes('lockewood') || idLow.includes('sequoia') ||
    idLow.includes('niami') || idLow.includes('micina') || idLow.includes('stigg') || idLow.includes('iron_javelin') ||
    idLow.includes('iron_spear') || idLow.includes('llr_director') || idLow.includes('laser_musket') ||
    idLow.includes('marlin') || idLow.includes('winnie') || idLow.includes('saketini') || idLow.includes('musket') ||
    idLow.includes('rifle') || idLow.includes('carabine') || idLow.includes('grandle') || idLow.includes('mas_55') ||
    idLow.includes('mk43') || idLow.includes('kalaskah') || idLow.includes('plasgun') || idLow.includes('sculk_resonator') ||
    idLow.includes('vulcanic_repeater') || idLow.includes('prima_materia') || idLow.includes('nervepinch') ||
    idLow.includes('echoes_2') || idLow.includes('pyroclastic_flow');
}

function isSniperWeaponHeld(player) {
  if (player == null) return false;
  if (getHeldMaxEnch(player, 'rpg_pack:seeker_rounds') > 0 || getHeldMaxEnch(player, 'rpg_pack:thermal_optics') > 0) return true;
  let mhSt = getSlotItemSafe(player, 'mainhand');
  let ohSt = getSlotItemSafe(player, 'offhand');
  let mh = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';
  let oh = ohSt != null && !ohSt.isEmpty() ? String(ohSt.id).toLowerCase() : '';
  return isSniperIdMatch(mh) || isSniperIdMatch(oh);
}

function executeHitscanGunStrike(shooter, ent, target, trace, dist, seekerLvl, isPhaseOnly, cancelEventOpt) {
  let level = shooter.level;
  let now = enchGameTick(level);
  let baseDmg = estimateGunBulletDamage(ent, shooter);
  let ray = getPlayerLookRay(shooter);
  let sx = ray.ox + ray.lx * 0.75;
  let sy = ray.oy + ray.ly * 0.75 - 0.10;
  let sz = ray.oz + ray.lz * 0.75;
  let tx = Number(target.x);
  let ty = Number(target.y) + getEntityHeightSafe(target) * 0.58;
  let tz = Number(target.z);

  let wallCnt = trace ? (trace.wallCount || 0) : 0;
  try {
    target.persistentData.putLong('rpg_hitscan_gun_tick', now);
    target.persistentData.putInt('rpg_hitscan_phased_blocks', wallCnt);
    if (ent != null && ent.persistentData.getBoolean('rpg_rail_charged')) {
      target.persistentData.putLong('rpg_hitscan_rail_tick', now);
    }
  } catch (e) {}

  try { if (cancelEventOpt != null && typeof cancelEventOpt.setCanceled === 'function') cancelEventOpt.setCanceled(true); } catch (e) {}
  try { if (ent != null && typeof ent.discard === 'function') ent.discard(); } catch (e) {}

  let suid = String(shooter.uuid);
  let isCloakedSniper = Boolean(_enchGhillieState[suid] && _enchGhillieState[suid].cloaked);
  if (isSniperWeaponHeld(shooter)) _lastSniperShotTick[suid] = now;

  let ds = null;
  try { ds = level.damageSources().playerAttack(shooter); } catch (e1) {}
  if (ds == null) { try { ds = level.damageSources().generic(); } catch (e2) {} }
  try {
    if (typeof target.hurt === 'function') target.hurt(ds, baseDmg);
    else target.attack(ds, baseDmg);
  } catch (ex) {} finally {
    try {
      target.persistentData.putLong('rpg_hitscan_gun_tick', 0);
      target.persistentData.putInt('rpg_hitscan_phased_blocks', 0);
      target.persistentData.putLong('rpg_hitscan_rail_tick', 0);
    } catch (ec) {}
  }

  if (wallCnt > 0) {
    _enchDiagStats.wallsPhased += wallCnt;
    if (!isCloakedSniper) {
      drawHitscanBeamFx(level, sx, sy, sz, tx, ty, tz, 'SOUL_FIRE_FLAME', 'END_ROD');
    } else if (trace.lastPos) {
      drawHitscanBeamFx(level, trace.lastPos.x, trace.lastPos.y, trace.lastPos.z, tx, ty, tz, 'SOUL_FIRE_FLAME', 'CRIT');
    }
    if (trace.firstPos) spawnFx(level, 'SOUL_FIRE_FLAME', trace.firstPos.x, trace.firstPos.y, trace.firstPos.z, 10, 0.22, 0.22, 0.22, 0.05);
    if (trace.lastPos) spawnFx(level, 'SOUL_FIRE_FLAME', trace.lastPos.x, trace.lastPos.y, trace.lastPos.z, 12, 0.24, 0.24, 0.24, 0.05);
    playFxSound(level, tx, ty, tz, 'minecraft:entity.enderman.teleport', 0.45, 1.5);
  } else if (!isCloakedSniper) {
    let nearX = tx - ray.lx * Math.min(4.5, dist * 0.25);
    let nearY = ty - ray.ly * Math.min(4.5, dist * 0.25);
    let nearZ = tz - ray.lz * Math.min(4.5, dist * 0.25);
    drawHitscanBeamFx(level, nearX, nearY, nearZ, tx, ty, tz, 'ELECTRIC_SPARK', 'END_ROD');
  }
  spawnStarburstFx(level, isPhaseOnly ? 'SOUL_FIRE_FLAME' : 'ELECTRIC_SPARK', 'END_ROD', tx, ty, tz, 2.2);
  playFxSound(level, tx, ty, tz, 'minecraft:entity.player.attack.crit', 0.80, 1.35);
  playFxSound(level, shooter.x, shooter.y, shooter.z, 'minecraft:entity.arrow.hit_player', 0.65, 1.45);
  playFxSound(level, tx, ty, tz, 'minecraft:block.amethyst_block.chime', 0.55, 1.6);

  let tName = 'Target';
  try { if (target.name && target.name.string) tName = String(target.name.string); } catch (e) {}
  if (seekerLvl > 0) {
    _enchDiagStats.seekerHits++;
    let wallNote = wallCnt > 0 ? ` + Wallbang ${wallCnt}W` : '';
    enchProcMsg(shooter, `§b[Railgun Hitscan ${seekerLvl}] ⌖ ${tName} (${Math.round(dist)}m${wallNote})!`, 6);
  } else if (wallCnt > 0) {
    enchProcMsg(shooter, `§b[Wallbang Pierce] Pierced ${wallCnt} block(s) → Hit ${tName} (${Math.round(dist)}m)!`, 6);
  } else {
    enchProcMsg(shooter, `§a[Long-Range Snipe] ⌖ ${tName} (${Math.round(dist)}m)!`, 6);
  }
}

function executeHitscanArrowStrike(shooter, ent, target, trace, dist, sfLvl, isStarfallLock, cancelEventOpt) {
  let level = shooter.level;
  let now = enchGameTick(level);
  let baseDmg = estimateArrowDamage(ent, shooter);
  let ray = getPlayerLookRay(shooter);
  let sx = ray.ox + ray.lx * 0.75;
  let sy = ray.oy + ray.ly * 0.75 - 0.10;
  let sz = ray.oz + ray.lz * 0.75;
  let tx = Number(target.x);
  let ty = Number(target.y) + getEntityHeightSafe(target) * 0.58;
  let tz = Number(target.z);

  let wallCnt = trace ? (trace.wallCount || 0) : 0;
  try {
    target.persistentData.putLong('rpg_hitscan_arrow_tick', now);
    target.persistentData.putInt('rpg_hitscan_phased_blocks', wallCnt);
    if (isStarfallLock) target.persistentData.putLong('rpg_starfall_orbital_tick', now);
  } catch (e) {}

  try { if (cancelEventOpt != null && typeof cancelEventOpt.setCanceled === 'function') cancelEventOpt.setCanceled(true); } catch (e) {}
  try { if (ent != null && typeof ent.discard === 'function') ent.discard(); } catch (e) {}

  let finalBase = isStarfallLock ? (baseDmg * (sfLvl >= 2 ? 1.68 : 1.48)) : baseDmg;
  let ds = null;
  try { ds = level.damageSources().playerAttack(shooter); } catch (e1) {}
  if (ds == null) { try { ds = level.damageSources().generic(); } catch (e2) {} }
  try {
    if (typeof target.hurt === 'function') target.hurt(ds, finalBase);
    else target.attack(ds, finalBase);
  } catch (ex) {} finally {
    try {
      target.persistentData.putLong('rpg_hitscan_arrow_tick', 0);
      target.persistentData.putInt('rpg_hitscan_phased_blocks', 0);
      target.persistentData.putLong('rpg_starfall_orbital_tick', 0);
    } catch (ec) {}
  }

  if (isStarfallLock) {
    target.potionEffects.add('minecraft:glowing', 120, 0);
    target.potionEffects.add('minecraft:slowness', 60, 0);
    let sfSplash = finalBase * (sfLvl >= 2 ? 0.68 : 0.48);
    enchSplashBurst(shooter, target, 5.5, sfSplash, 'minecraft:glowing', 140, 0, 0.25, 8, 'END_ROD');
    spawnBeaconFx(level, 'FIREWORK', 'END_ROD', tx, Number(target.y) + 0.2, tz, 3.8, 12.0);
    playFxSound(level, tx, ty, tz, 'minecraft:entity.firework_rocket.blast', 0.85, 1.3);
    playFxSound(level, shooter.x, shooter.y, shooter.z, 'minecraft:entity.arrow.hit_player', 0.70, 1.4);
    let bX = tx, bY = Number(target.y), bZ = tz;
    let pillarOffsets = [[1.7, 1.2, 8], [-1.6, 1.3, 16]];
    for (let pi = 0; pi < pillarOffsets.length; pi++) {
      ((oxP, ozP, dly) => {
        scheduleV20Task(level, dly, () => {
          if (!isEntityAliveValid(shooter)) return;
          spawnBeaconFx(level, 'FIREWORK', 'END_ROD', oxP, bY + 0.2, ozP, 2.8, 11.0);
          playFxSound(level, oxP, bY, ozP, 'minecraft:entity.firework_rocket.blast', 0.70, 1.45);
          try {
            let pBox = new EnchAABB(oxP - 3.6, bY - 2.0, ozP - 3.6, oxP + 3.6, bY + 3.5, ozP + 3.6);
            let pList = level.getEntitiesOfClass(EnchLivingEntity, pBox);
            RpgBridge.inSplashBurst = true;
            try {
              let pds = level.damageSources().indirectMagic(shooter, shooter);
              for (let k = 0; k < pList.size(); k++) {
                let foe = pList.get(k);
                if (foe == null || !foe.isAlive() || String(foe.uuid) === String(shooter.uuid)) continue;
                if (foe.isPlayer() && enchAreTeammates(shooter, foe)) continue;
                let ftid = String(foe.type).toLowerCase();
                if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
                let pDmg = foe.isPlayer() ? applyPvpProcSoftCap(String(shooter.uuid), foe, Math.min(sfSplash * 0.55, 11.5), level) : Math.min(sfSplash * 0.90, 120.0);
                try { foe.invulnerableTime = 0; } catch (ie) {}
                if (typeof foe.hurt === 'function') foe.hurt(pds, pDmg);
                else foe.attack(pds, pDmg);
                foe.potionEffects.add('minecraft:glowing', 100, 0);
                foe.potionEffects.add('minecraft:slowness', 50, 0);
              }
            } finally {
              RpgBridge.inSplashBurst = false;
            }
          } catch (ex) {}
        });
      })(bX + pillarOffsets[pi][0], bZ + pillarOffsets[pi][1], pillarOffsets[pi][2]);
    }
    let tName = 'Target';
    try { if (target.name && target.name.string) tName = String(target.name.string); } catch (e) {}
    enchProcMsg(shooter, `§e[Starfall 3-Pillar Barrage ${sfLvl}] ⌖ ${tName} (${Math.round(dist)}m)!`, 8);
  } else {
    _enchDiagStats.wallsPhased += wallCnt;
    drawHitscanBeamFx(level, sx, sy, sz, tx, ty, tz, 'PORTAL', 'DRAGON_BREATH');
    if (trace.firstPos) spawnFx(level, 'PORTAL', trace.firstPos.x, trace.firstPos.y, trace.firstPos.z, 10, 0.22, 0.22, 0.22, 0.05);
    if (trace.lastPos) spawnFx(level, 'DRAGON_BREATH', trace.lastPos.x, trace.lastPos.y, trace.lastPos.z, 10, 0.24, 0.24, 0.24, 0.05);
    playFxSound(level, tx, ty, tz, 'minecraft:entity.enderman.teleport', 0.45, 1.5);
    let tName = 'Target';
    try { if (target.name && target.name.string) tName = String(target.name.string); } catch (e) {}
    enchProcMsg(shooter, `§d[Phantom Arrow] Pierced ${wallCnt} wall(s) → Hit ${tName} (${Math.round(dist)}m)!`, 8);
  }
}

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

  if (isSniperWeaponHeld(shooter)) _lastSniperShotTick[uid] = now;
  let empJammed = (_empJammedUntil[uid] && now <= _empJammedUntil[uid]) || (_hexSilencedUntil[uid] && now <= _hexSilencedUntil[uid]);

  // A. Railgun Sight (ex-Seeker Rounds): PURE MANUAL INSTANT HITSCAN (ZERO Auto-Aim! 14m-180m/256m!)
  if (seekerLvl > 0 && !empJammed) {
    let lastHs = _hitscanShotCd[uid] || 0;
    if ((now - lastHs) >= 5) {
      let maxR = seekerLvl >= 2 ? 256.0 : 180.0;
      let hitPick = findManualHitscanTarget(shooter, maxR, phaseLvl, 14.0, false);
      if (hitPick != null) {
        if (hitPick.ent.isPlayer() && pvpGunRelicCount > 3) { // [v24.31.2]
          enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);
        } else {
          _hitscanShotCd[uid] = now;
          executeHitscanGunStrike(shooter, entOpt, hitPick.ent, hitPick.trace, hitPick.dist, seekerLvl, false, cancelEventOpt);
          return true;
        }
      }
    }
  } else if (seekerLvl > 0 && empJammed) {
    enchProcMsg(shooter, '§c[Jammed!] Railgun Sight disrupted by EMP / Wizard Hex!', 20);
  }

  // B. Standalone Phase Rounds Manual Wallbang Strike (v21.0 Buffed: up to 180m & 8/13/18 blocks!)
  if (phaseLvl > 0) {
    let lastHs = _hitscanShotCd[uid] || 0;
    if ((now - lastHs) >= 4) {
      let wpPick = findWallPierceTarget(shooter, 180.0, phaseLvl, false);
      if (wpPick != null) {
        if (wpPick.ent.isPlayer() && pvpGunRelicCount > 3) { // [v24.31.2]
          enchProcMsg(shooter, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + pvpGunRelicCount + ')!', 35);
        } else {
          _hitscanShotCd[uid] = now;
          executeHitscanGunStrike(shooter, entOpt, wpPick.ent, wpPick.trace, wpPick.dist, 0, true, cancelEventOpt);
          return true;
        }
      }
    }
  }

  // C. Thermal Optics Long-Range True-Sightline Snipe (pure manual crosshair >=24m up to 160m/256m!)
  let toLvl = getHeldMaxEnch(shooter, 'rpg_pack:thermal_optics');
  if (toLvl > 0) {
    let lastHs = _hitscanShotCd[uid] || 0;
    if ((now - lastHs) >= 5) {
      let toRange = toLvl >= 2 ? 256.0 : 160.0;
      let directPick = findManualHitscanTarget(shooter, toRange, phaseLvl, 24.0, false);
      if (directPick != null) {
        _hitscanShotCd[uid] = now;
        executeHitscanGunStrike(shooter, entOpt, directPick.ent, directPick.trace, directPick.dist, 0, false, cancelEventOpt);
        return true;
      }
    }
  }
  return false;
}

// Unified Entity Spawn / Join Handler (used by EntityJoinLevelEvent with clean event.setCanceled(true))
function handleProjectileJoin(ent, cancelEventOpt) {
  if (ent == null || ent.level == null || ent.level.clientSide) return;
  let tid = String(ent.type).toLowerCase();
  let isGunProj = tid.startsWith('scguns:') || tid.startsWith('reliquary:shot') ||
    (tid.startsWith('cataclysm:') && (tid.includes('laser') || tid.includes('bullet') || tid.includes('missile')));
  let isArrowProj = !isGunProj && (tid === 'minecraft:arrow' || tid === 'minecraft:spectral_arrow' ||
    tid.startsWith('too_many_bows:') || tid.startsWith('archers:') ||
    tid.startsWith('archers_expansion:') || tid.startsWith('expanded_combat:') ||
    tid.includes('arrow') || tid.includes('bolt') || tid.includes('rainfall'));
  if (!isGunProj && !isArrowProj) return;

  // Deduplicate if both EntityJoinLevelEvent and EntityEvents.spawned fire for the same entity
  try {
    if (ent.persistentData.getBoolean('rpg_proj_seen')) return;
    ent.persistentData.putBoolean('rpg_proj_seen', true);
  } catch (e) {}

  _enchDiagStats.spawnCalls++;
  _enchDiagStats.lastProjType = tid;

  let shooter = null;
  try { if (typeof ent.getShooter === 'function') { let sh = ent.getShooter(); if (sh != null && sh.isPlayer()) shooter = sh; } } catch (e) {}
  if (shooter == null) { try { if (ent.owner != null && ent.owner.isPlayer()) shooter = ent.owner; } catch (e) {} }
  if (shooter == null) { try { if (typeof ent.getOwner === 'function') { let o = ent.getOwner(); if (o != null && o.isPlayer()) shooter = o; } } catch (e) {} }
  if (shooter == null && isGunProj) {
    let pls = ent.level.players, bestD = 5.5;
    for (let i = 0; i < pls.size(); i++) {
      let p = pls.get(i);
      if (p == null || !p.isAlive()) continue;
      let mhSt = getSlotItemSafe(p, 'mainhand');
      let ohSt = getSlotItemSafe(p, 'offhand');
      let mh = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id) : '';
      let oh = ohSt != null && !ohSt.isEmpty() ? String(ohSt.id) : '';
      if (!mh.startsWith('scguns:') && !oh.startsWith('scguns:') && mh !== 'reliquary:handgun' && !mh.startsWith('cataclysm:')) continue;
      let d = enchDist(p, ent);
      if (d < bestD) { bestD = d; shooter = p; }
    }
  }
  if (shooter == null) return;

  let uid = String(shooter.uuid);
  let nowSpawn = enchGameTick(ent.level);
  let velBonus = 0.0;
  let baLvl = getHeldMaxEnch(shooter, 'rpg_pack:ballistic_accelerator');
  let rbLvl = getHeldMaxEnch(shooter, 'rpg_pack:rifled_barrel');
  let hvLvl = getHeldMaxEnch(shooter, 'rpg_pack:high_velocity');
  let railLvl = getHeldMaxEnch(shooter, 'rpg_pack:apex_railcharge');
  let wpLvl = isArrowProj ? getHeldMaxEnch(shooter, 'rpg_pack:windpiercer') : 0;
  let sfLvl = isArrowProj ? getHeldMaxEnch(shooter, 'rpg_pack:starfall_volley') : 0;
  let phaseLvl = isGunProj
    ? getHeldMaxEnch(shooter, 'rpg_pack:phase_rounds')
    : getHeldMaxEnch(shooter, 'rpg_pack:phantom_arrow');

  if (railLvl > 0) {
    let cadence = railLvl >= 2 ? 4 : 5;
    let lastT = _enchRailSpawnTick[uid] || 0;
    if (nowSpawn - lastT >= 3) {
      _enchRailSpawnTick[uid] = nowSpawn;
      let cnt = (_enchRailSpawnCount[uid] || 0) + 1;
      if (cnt >= cadence) {
        _enchRailSpawnCount[uid] = 0;
        velBonus += 0.40;
        try { ent.persistentData.putBoolean('rpg_rail_charged', true); } catch (e) {}
        spawnFx(ent.level, 'ELECTRIC_SPARK', ent.x, ent.y, ent.z, 10, 0.2, 0.2, 0.2, 0.12);
        playFxSound(ent.level, ent.x, ent.y, ent.z, 'minecraft:entity.firework_rocket.launch', 0.65, 1.5);
      } else {
        _enchRailSpawnCount[uid] = cnt;
      }
    }
  }

  // --- A. GUNSLINGER: AUTO-AIM HITSCAN & WALL-PIERCE ---
  if (isGunProj) {
    if (tryProcessGunShot(shooter, ent, cancelEventOpt)) return;
  }

  // --- B. ARCHER: STARFALL ORBITAL LOCK-ON & PHANTOM ARROW WALL-PIERCE ---
  if (isArrowProj) {
    if (sfLvl > 0 && !(_hexSilencedUntil[uid] && nowSpawn <= _hexSilencedUntil[uid])) {
      let sfc = (_enchStarfallCount[uid] || 0) + 1;
      let crouchReady = shooter.isCrouching() && (!_enchStarfallOrbitalCd[uid] || (nowSpawn - _enchStarfallOrbitalCd[uid]) >= 30);
      let wantOrbital = sfc >= 3 || crouchReady;
      let bowLock = _bowScopeLocks[uid];
      let lockEnt = (bowLock != null && (nowSpawn - bowLock.tick) <= 45 && isEntityAliveValid(bowLock.ent)) ? bowLock.ent : null;
      if (wantOrbital) {
        let maxR = 85.0;
        let pick = null;
        if (lockEnt != null) {
          let ray = getPlayerLookRay(shooter);
          let tx = Number(lockEnt.x), ty = Number(lockEnt.y) + getEntityHeightSafe(lockEnt) * 0.58, tz = Number(lockEnt.z);
          let d = Math.sqrt(Math.pow(tx - ray.ox, 2) + Math.pow(ty - ray.oy, 2) + Math.pow(tz - ray.oz, 2));
          let allowW = getMaxPhaseBlocks(phaseLvl, true);
          let tr = traceBlocksBetween(shooter.level, ray.ox, ray.oy, ray.oz, tx, ty, tz, allowW);
          if (d <= maxR && !tr.blocked && isValidAutoAimTarget(shooter, lockEnt, d)) pick = { ent: lockEnt, trace: tr, dist: d };
        }
        if (pick == null) pick = findAutoAimTarget(shooter, maxR, 0.85, phaseLvl, 1.2, true);
        if (pick != null) {
          _enchStarfallCount[uid] = 0;
          _enchStarfallOrbitalCd[uid] = nowSpawn;
          executeHitscanArrowStrike(shooter, ent, pick.ent, pick.trace, pick.dist, sfLvl, true, cancelEventOpt);
          return;
        }
      }
    }
    if (phaseLvl > 0) {
      let wpArrow = findWallPierceTarget(shooter, 75.0, phaseLvl, true);
      if (wpArrow != null) {
        executeHitscanArrowStrike(shooter, ent, wpArrow.ent, wpArrow.trace, wpArrow.dist, 0, false, cancelEventOpt);
        return;
      }
    }
  }

  // --- C. STANDARD VELOCITY BOOST & PHANTOM ARROW FALLBACK REGISTRATION ---
  if (isGunProj) {
    if (baLvl > 0) velBonus += baLvl * 0.14;
    if (rbLvl > 0) velBonus += rbLvl * 0.10;
    if (hvLvl > 0) velBonus += hvLvl * 0.10;
    let tags = shooter.tags;
    if (tags.contains('fg_rf_apex')) velBonus += 0.24;
    else if (tags.contains('fg_rf_asc')) velBonus += 0.18;
    else if (tags.contains('fg_rf_vet')) velBonus += 0.14;
    else if (tags.contains('fg_rf_mid')) velBonus += 0.10;
  } else {
    if (baLvl > 0) velBonus += baLvl * 0.06;
    if (rbLvl > 0) velBonus += rbLvl * 0.10;
    if (wpLvl > 0) velBonus += wpLvl * 0.12;
  }

  if (velBonus > 0.001) {
    let mult = Math.min(isGunProj ? 1.65 : 1.55, 1.0 + velBonus);
    let v = getVelVec(ent);
    if (v != null && (v.x * v.x + v.y * v.y + v.z * v.z) >= 0.0001) {
      setVelVec(ent, v.x * mult, v.y * mult, v.z * mult);
    }
    if (isGunProj && (baLvl > 0 || rbLvl > 0 || getHeldMaxEnch(shooter, 'rpg_pack:thermal_optics') > 0)) {
      try { if (typeof ent.setNoGravity === 'function') ent.setNoGravity(true); } catch (e) {}
    }
  }

  if (isArrowProj && phaseLvl > 0) {
    let puid = String(ent.uuid);
    let maxCharges = getMaxPhaseBlocks(phaseLvl, true);
    if (!_activeProjectiles[puid]) {
      if (_activeProjCount >= 48) {
        for (let oldKey in _activeProjectiles) {
          delete _activeProjectiles[oldKey];
          _activeProjCount = Math.max(0, _activeProjCount - 1);
          break;
        }
      }
      _activeProjCount++;
    }
    _activeProjectiles[puid] = {
      ent: ent,
      shooterUid: uid,
      isGun: false,
      phaseLeft: maxCharges,
      phasedBlocks: 0,
      lastBlockKey: '',
      ticksAlive: 0
    };
    try {
      ent.persistentData.putInt('rpg_phase_left', maxCharges);
      ent.persistentData.putInt('rpg_phased_blocks', 0);
    } catch (e) {}
  }
}

// ============================================================================
// 1. PROJECTILE HOOKS (EntityJoinLevelEvent + Scorched Guns GunFireEvent$Post)
//    + WARRIOR TITAN'S CLEAVE SHADOW-LUNGE BLINK-STEP
// ============================================================================
if (EnchEntityJoinLevelEvent != null) {
  NativeEvents.onEvent(EnchEntityJoinLevelEvent, event => {
    try {
      if (event.getLevel() == null || event.getLevel().clientSide) return;
      handleProjectileJoin(event.getEntity(), event);
    } catch (e) {}
  });
} else {
  EntityEvents.spawned(event => {
    try { handleProjectileJoin(event.entity, null); } catch (e) {}
  });
}

// Native Scorched Guns GunFireEvent$Post hook (catches even instant-beam / laser / hitscan guns!)
if (EnchScgunsFirePostEvent != null) {
  NativeEvents.onEvent(EnchScgunsFirePostEvent, event => {
    try {
      let shooter = typeof event.getEntity === 'function' ? event.getEntity() : null;
      if (shooter == null || !shooter.isPlayer() || shooter.level == null || shooter.level.clientSide) return;
      tryProcessGunShot(shooter, null, null);
    } catch (e) {}
  });
}

// SNIPER EXHAUSTION WEAKNESS: Casting escape/mobility spells within 4s of firing a sniper fatigues the sniper!
if (EnchIssSpellCastEvent != null) {
  NativeEvents.onEvent(EnchIssSpellCastEvent, event => {
    try {
      let player = typeof event.getEntity === 'function' ? event.getEntity() : null;
      if (player == null || !player.isPlayer() || player.level == null || player.level.clientSide) return;
      let uid = String(player.uuid);
      let now = enchGameTick(player.level);
      if (!_lastSniperShotTick[uid] || (now - _lastSniperShotTick[uid]) > 80) return;
      let spId = '';
      try { spId = String(typeof event.getSpellId === 'function' ? event.getSpellId() : '').toLowerCase(); } catch (e) {}
      if (spId.includes('teleport') || spId.includes('step') || spId.includes('dash') || spId.includes('leap') ||
          spId.includes('ascension') || spId.includes('recall') || spId.includes('invis') || spId.includes('charge') ||
          spId.includes('portal') || spId.includes('angel') || spId.includes('frost_step') || spId.includes('blood_step')) {
        if (!_sniperExhaustCd[uid] || (now - _sniperExhaustCd[uid]) >= 40) {
          _sniperExhaustCd[uid] = now;
          RpgBridge.inSelfDebuff = true; // [v24.31.2]
          try { player.potionEffects.add('minecraft:slowness', 55, 1); player.potionEffects.add('minecraft:weakness', 55, 0); } finally { RpgBridge.inSelfDebuff = false; }
          spawnFx(player.level, 'SMOKE', player.x, Number(player.y) + 1.0, player.z, 12, 0.4, 0.5, 0.4, 0.05);
          playFxSound(player.level, player.x, player.y, player.z, 'minecraft:block.fire.extinguish', 0.55, 0.8);
          enchProcMsg(player, '§c[Sniper Exhaustion] Escaping right after sniping slowed & weakened you (2.5s)!', 20);
        }
      }
    } catch (e) {}
  });
}

// ACTIVE RIGHT-CLICK BOSS RELICS (ALL 6 CLASSES — ZERO OVERLAP!)
// [v24.7] Reusable Active Relic Trigger Functions (callable from Right-Click OR Zero-Conflict Crouch Gestures!)
function triggerVanguardCharge(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let vcLvl = Math.max(getHeldMaxEnch(player, 'rpg_pack:vanguard_charge'), getArmorSlotEnch(player, 'chest', 'rpg_pack:vanguard_charge'));
  if (vcLvl <= 0 || (_enchVanguardChargeCd[uid] && (now - _enchVanguardChargeCd[uid]) < 180)) return false;
  _enchVanguardChargeCd[uid] = now;
  player.potionEffects.add('minecraft:resistance', 60, 1);
  player.potionEffects.add('minecraft:speed', 60, 1);
  spawnShockwaveFx(player.level, 'END_ROD', 'GUST', player.x, Number(player.y) + 0.5, player.z, 3.0);
  playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.ravager.roar', 0.65, 1.15);
  enchProcMsg(player, `§9[VANGUARD CHARGE ${vcLvl}] Bulwark Freight-Train Rushdown!`, 18);
  let lvlRefVc = player.level;
  let hitOnce = {};
  const crushAround = (cxV, cyV, czV, dirX, dirZ, isFinalSlam) => {
    let radV = isFinalSlam ? 4.8 : 3.4;
    let vBox = new EnchAABB(cxV - radV, cyV - 2.0, czV - radV, cxV + radV, cyV + 3.0, czV + radV);
    let vList = lvlRefVc.getEntitiesOfClass(EnchLivingEntity, vBox);
    let slammed = 0;
    RpgBridge.inSplashBurst = true;
    try {
      let vds = lvlRefVc.damageSources().thorns(player);
      for (let k = 0; k < vList.size(); k++) {
        let foe = vList.get(k);
        if (foe == null || !foe.isAlive() || String(foe.uuid) === uid) continue;
        if (foe.isPlayer() && enchAreTeammates(player, foe)) continue;
        let ftid = String(foe.type).toLowerCase();
        if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
        let fuid = String(foe.uuid);
        if (!isFinalSlam && hitOnce[fuid]) continue;
        hitOnce[fuid] = true;
        let vcSc = getRelicPowerScale(player, 'tank', foe.isPlayer());
        let baseD = (isFinalSlam ? (foe.isPlayer() ? (vcLvl >= 2 ? 15.0 : 10.5) : (vcLvl >= 2 ? 38.0 : 24.0))
                                 : (foe.isPlayer() ? (vcLvl >= 2 ? 8.5 : 5.5) : (vcLvl >= 2 ? 22.0 : 14.0))) * vcSc;
        try { foe.invulnerableTime = 0; } catch (ie) {}
        if (typeof foe.hurt === 'function') foe.hurt(vds, baseD);
        else foe.attack(vds, baseD);
        foe.potionEffects.add('minecraft:slowness', 65, 2);
        foe.potionEffects.add('minecraft:weakness', 70, 1);
        launchEntityVelocity(foe, dirX * 1.05, 0.38, dirZ * 1.05);
        slammed++;
      }
    } finally {
      RpgBridge.inSplashBurst = false;
    }
    if (isFinalSlam) {
      spawnExpandingShockwaveFx(lvlRefVc, 'TOTEM_OF_UNDYING', 'EXPLOSION', cxV, cyV + 0.5, czV, 4.8, true);
      playFxSound(lvlRefVc, cxV, cyV, czV, 'minecraft:entity.iron_golem.attack', 0.95, 0.70);
      if (slammed > 0) enchProcMsg(player, `§9[VANGUARD CHARGE ${vcLvl}] Crushed ${slammed} Foe(s)!`, 15);
    } else if (slammed > 0) {
      spawnRingFx(lvlRefVc, 'END_ROD', cxV, cyV + 0.6, czV, 3.0, 16, 0.06);
      playFxSound(lvlRefVc, cxV, cyV, czV, 'minecraft:item.shield.block', 0.85, 0.85);
    }
  };
  performSmoothDash(player, vcLvl >= 2 ? 13.0 : 10.0, 0.8, 6, {
    p1: 'END_ROD', p2: 'GUST',
    onStep: (sIdx, sx, sy, sz, dx, dz) => {
      if (sIdx === 2 || sIdx === 4) crushAround(sx, sy, sz, dx, dz, false);
    },
    onFinish: (fx, fy, fz) => {
      let rEnd = getPlayerLookRay(player);
      let hE = Math.sqrt(rEnd.lx * rEnd.lx + rEnd.lz * rEnd.lz) || 1.0;
      crushAround(fx, fy, fz, rEnd.lx / hE, rEnd.lz / hE, true);
    }
  });
  return true;
}

function triggerWindpiercerDash(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let wpLvl = getHeldMaxEnch(player, 'rpg_pack:windpiercer');
  if (wpLvl <= 0 || (_enchGaleDashCd[uid] && (now - _enchGaleDashCd[uid]) < 100)) return false;
  _enchGaleDashCd[uid] = now;
  _enchGaleDashReady[uid] = { until: now + 70, lvl: wpLvl };
  player.potionEffects.add('minecraft:speed', 80, 1);
  player.potionEffects.add('minecraft:jump_boost', 65, 1);
  player.potionEffects.add('minecraft:resistance', 40, 0);
  spawnImpactFlashFx(player.level, player.x, Number(player.y) + 0.7, player.z, 'GUST', true);
  spawnHelixFx(player.level, 'GUST', 'END_ROD', player.x, Number(player.y) + 0.2, player.z, 1.3, 2.4, 18);
  playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.breeze.shoot', 0.90, 1.3);
  performSmoothDash(player, wpLvl >= 2 ? 13.0 : 9.5, 1.3, 5, {
    p1: 'GUST', p2: 'END_ROD',
    onFinish: (fx, fy, fz) => {
      spawnRingFx(player.level, 'END_ROD', fx, fy + 0.4, fz, 2.2, 16, 0.06);
    }
  });
  enchProcMsg(player, `§a[Gale Dash ${wpLvl}] Repositioned — Next Arrow +${wpLvl >= 2 ? 40 : 25}% Crit!`, 15);
  return true;
}

function triggerOutlawsRoll(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let orLvl = getHeldMaxEnch(player, 'rpg_pack:outlaws_roll');
  if (orLvl <= 0 || (_enchOutlawRollCd[uid] && (now - _enchOutlawRollCd[uid]) < 120)) return false;
  _enchOutlawRollCd[uid] = now;
  _enchOutlawRollReady[uid] = { until: now + 60, lvl: orLvl };
  player.potionEffects.add('minecraft:resistance', 26, 0);
  player.potionEffects.add('minecraft:speed', 60, 1);
  spawnHelixFx(player.level, 'FLAME', 'CLOUD', player.x, Number(player.y) + 0.2, player.z, 1.1, 2.0, 16);
  playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.breeze.shoot', 0.80, 1.45);
  performSmoothDash(player, orLvl >= 2 ? 10.0 : 7.5, 0.6, 4, {
    p1: 'FLAME', p2: 'CLOUD',
    onFinish: (fx, fy, fz) => {
      spawnRingFx(player.level, 'FLAME', fx, fy + 0.3, fz, 1.8, 14, 0.05);
    }
  });
  enchProcMsg(player, `§6[Outlaw's Roll ${orLvl}] Combat Roll — Next Pistol Shot +${orLvl >= 2 ? 45 : 30}% Crit!`, 15);
  return true;
}

// [v24.13] Artificer Shockwave Thrusters — works while WORN on Feet with ANY item in hand!
// Includes Afterburner Deflector Shield (Resistance II + Absorption II + 40% Ranged/Spell DR + 4s Safe-Fall + Exhaust Blind!)
function triggerShockwaveThrusters(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let thrLvl = getArmorSlotEnch(player, 'feet', 'rpg_pack:shockwave_thrusters');
  if (thrLvl <= 0 || !hasArtificerSetup(player)) return false;
  if (_enchThrusterCd[uid] && (now - _enchThrusterCd[uid]) < 140) return false;
  _enchThrusterCd[uid] = now;
  let oxT = Number(player.x), oyT = Number(player.y), ozT = Number(player.z);
  // Snappy 1.75s Slow Falling + 4.0s Fall-Damage Immunity (no more helpless 4.5s slow-floating!)
  player.potionEffects.add('minecraft:slow_falling', 35, 0);
  // Afterburner Deflector Shield: Resistance II (2.5s), Absorption II (3.5s), Speed II (3.5s), + 40% Ranged/Spell DR (3.5s)
  player.potionEffects.add('minecraft:resistance', 50, 1);
  player.potionEffects.add('minecraft:absorption', 70, 1);
  player.potionEffects.add('minecraft:speed', 70, 1);
  _enchThrusterShieldUntil[uid] = now + 70;
  _enchThrusterSafeFallUntil[uid] = now + 80;
  // Exhaust blast + Chaff Flare blind on nearby pursuers!
  enchSplashBurst(player, player, 5.0, thrLvl >= 2 ? 30.0 : 18.0, 'minecraft:slowness', 55, 1, 0.75, 8, 'FLAME', null, null, 'tech');
  try {
    let chBox = new EnchAABB(oxT - 5.0, oyT - 2.0, ozT - 5.0, oxT + 5.0, oyT + 3.5, ozT + 5.0);
    let chList = player.level.getEntitiesOfClass(EnchLivingEntity, chBox);
    for (let ci = 0; ci < chList.size(); ci++) {
      let ce = chList.get(ci);
      if (ce == null || !ce.isAlive() || String(ce.uuid) === uid) continue;
      if (ce.isPlayer() && enchAreTeammates(player, ce)) continue;
      ce.potionEffects.add('minecraft:darkness', 50, 0);
    }
  } catch (ech) {}
  spawnExpandingShockwaveFx(player.level, 'FLAME', 'EXPLOSION', oxT, oyT + 0.3, ozT, 4.8, true);
  spawnHelixFx(player.level, 'FLAME', 'CAMPFIRE_COSY_SMOKE', oxT, oyT + 0.2, ozT, 1.4, 2.6, 18);
  playFxSound(player.level, oxT, oyT, ozT, 'minecraft:entity.firework_rocket.launch', 0.95, 0.85);
  playFxSound(player.level, oxT, oyT, ozT, 'minecraft:entity.blaze.shoot', 0.75, 0.80);
  performSmoothDash(player, thrLvl >= 2 ? 10.5 : 7.5, thrLvl >= 2 ? 8.0 : 6.0, 6, {
    climbOnly: true,
    p1: 'FLAME', p2: 'ELECTRIC_SPARK',
    onFinish: (fx, fy, fz) => {
      spawnRingFx(player.level, 'ELECTRIC_SPARK', fx, fy + 0.6, fz, 2.2, 16, 0.06);
    }
  });
  enchProcMsg(player, `§6[SHOCKWAVE THRUSTERS ${thrLvl}] Jet-Boost + Deflector Shield (-40% Ranged/Spell Dmg)!`, 15);
  return true;
}

// [v24.13] Warrior Warlord's Leap — Dynamic Range Based on Where You Look (3m to 20m max!)
function triggerWarlordsLeap(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let wlLvl = getArmorSlotEnch(player, 'feet', 'rpg_pack:warlords_leap');
  if (wlLvl <= 0 || (_enchWarlordLeapCd[uid] && (now - _enchWarlordLeapCd[uid]) < 160)) return false;

  let lvlRefW = player.level;
  let rayL = getPlayerLookRay(player);
  let px = Number(player.x), pz = Number(player.z);
  let maxLeap = 20.0;
  let targetDist = null;

  // 1. Check if aiming at a living enemy within 20 blocks
  let aimPick = findAutoAimTarget(player, maxLeap, 0.92, 0);
  if (aimPick != null && aimPick.ent != null) {
    let edx = Number(aimPick.ent.x) - px;
    let edz = Number(aimPick.ent.z) - pz;
    targetDist = Math.sqrt(edx * edx + edz * edz);
  }
  // 2. Otherwise raycast along player's look vector up to 20 blocks for aimed ground/wall point
  if (targetDist == null) {
    for (let d = 1.5; d <= maxLeap; d += 0.4) {
      let sx = rayL.ox + rayL.lx * d;
      let sy = rayL.oy + rayL.ly * d;
      let sz = rayL.oz + rayL.lz * d;
      let st = lvlRefW.getBlockState(new EnchBlockPos(Math.floor(sx), Math.floor(sy), Math.floor(sz)));
      if (isSolidBlockState(st)) {
        targetDist = Math.sqrt(Math.pow(sx - px, 2) + Math.pow(sz - pz, 2));
        break;
      }
    }
  }
  // 3. Open-sky fallback: scale horizontal leap distance by horizontal look angle (up to 20 blocks)
  if (targetDist == null) {
    let hComp = Math.sqrt(rayL.lx * rayL.lx + rayL.lz * rayL.lz);
    targetDist = hComp * maxLeap;
  }
  let leapDist = Math.max(3.0, Math.min(maxLeap, targetDist));
  let arcHeight = Math.max(2.2, Math.min(5.8, leapDist * 0.30));
  let leapSteps = Math.max(4, Math.min(9, Math.round(leapDist * 0.45)));

  _enchWarlordLeapCd[uid] = now;
  player.potionEffects.add('minecraft:resistance', 50, 0);
  spawnImpactFlashFx(lvlRefW, player.x, Number(player.y) + 0.5, player.z, 'FLAME', false);
  spawnHelixFx(lvlRefW, 'FLAME', 'CLOUD', player.x, Number(player.y) + 0.2, player.z, 1.3, 2.2, 16);
  playFxSound(lvlRefW, player.x, player.y, player.z, 'minecraft:entity.ravager.roar', 0.65, 1.3);
  enchProcMsg(player, `§c[WARLORD'S LEAP ${wlLvl}] Leaped ${Math.round(leapDist)}m — Slamming Impact Zone!`, 18);
  performSmoothDash(player, leapDist, arcHeight, leapSteps, {
    snapGround: true,
    p1: 'FLAME', p2: 'CLOUD',
    onFinish: (sx, sy, sz) => {
      enchSplashBurst(player, player, 5.0, wlLvl >= 2 ? 40.0 : 24.0, 'minecraft:slowness', 65, 2, 0.75, 10, 'EXPLOSION', null, null, 'melee');
      spawnExpandingShockwaveFx(lvlRefW, 'DAMAGE_INDICATOR', 'EXPLOSION', sx, sy + 0.4, sz, 5.0, true);
      playFxSound(lvlRefW, sx, sy, sz, 'minecraft:entity.generic.explode', 0.85, 1.0);
    }
  });
  return true;
}

// [v24.18] Reworked Artificer Orbital Laser (100% Reliable!):
//   1) Combat Auto-Call: Every 5th/4th hit with any weapon/cannon/mech calls an Orbital Strike on your target (12s CD)!
//   2) Manual Free-Aim: Ground Double-Tap Crouch (`Shift x2`) drops an Orbital Strike right where you're looking (120m / 180m Mech)!
function callOrbitalStrikeAt(player, now, lx, ly, lz, olLvl, isMechOl) {
  if (player == null || player.level == null) return false;
  let uid = String(player.uuid);
  let lvlRef = player.level;
  let olRad = isMechOl ? 7.5 : 6.0;
  _enchOrbitalLaserCd[uid] = now;

  let distM = Math.round(Math.sqrt(Math.pow(lx - Number(player.x), 2) + Math.pow(lz - Number(player.z), 2)));
  spawnBeaconFx(lvlRef, 'FLAME', 'END_ROD', lx, ly, lz, olRad, 38.0);
  playFxSound(lvlRef, lx, ly, lz, 'minecraft:block.beacon.activate', 1.0, 1.5);
  playFxSound(lvlRef, player.x, player.y, player.z, 'minecraft:block.note_block.bit', 0.75, 1.7);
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
    if (!isEntityAliveValid(player)) return;
    spawnBeaconFx(lvlRef, 'FLAME', 'SONIC_BOOM', lx, ly, lz, olRad, 44.0);
    spawnExpandingShockwaveFx(lvlRef, 'EXPLOSION', 'FLAME', lx, ly + 0.4, lz, olRad, true);
    spawnStarburstFx(lvlRef, 'ELECTRIC_SPARK', 'FLAME', lx, ly + 1.6, lz, olRad * 0.85);
    playFxSound(lvlRef, lx, ly, lz, 'minecraft:entity.warden.sonic_boom', 1.0, 0.85);
    playFxSound(lvlRef, lx, ly, lz, 'minecraft:entity.generic.explode', 1.0, 0.9);
    playFxSound(lvlRef, player.x, player.y, player.z, 'minecraft:entity.warden.sonic_boom', 0.55, 1.1);
    let vaporized = 0;
    try {
      let lBox = new EnchAABB(lx - olRad, ly - olRad - 2.0, lz - olRad, lx + olRad, ly + olRad + 4.0, lz + olRad);
      let lList = lvlRef.getEntitiesOfClass(EnchLivingEntity, lBox);
      RpgBridge.inSplashBurst = true;
      try {
        let lds = lvlRef.damageSources().indirectMagic(player, player);
        for (let i = 0; i < lList.size(); i++) {
          let foe = lList.get(i);
          if (foe == null || !foe.isAlive() || String(foe.uuid) === uid) continue;
          if (foe.isPlayer() && enchAreTeammates(player, foe)) continue;
          let ftid = String(foe.type).toLowerCase();
          if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
          let olSc = getRelicPowerScale(player, 'tech', foe.isPlayer());
          let dmg = (isMechOl
            ? (foe.isPlayer() ? (olLvl >= 2 ? 24.0 : 18.0) : (olLvl >= 2 ? 95.0 : 65.0))
            : (foe.isPlayer() ? (olLvl >= 2 ? 20.0 : 14.0) : (olLvl >= 2 ? 65.0 : 42.0))) * olSc;
          try { foe.invulnerableTime = 0; } catch (ie) {}
          if (typeof foe.hurt === 'function') foe.hurt(lds, dmg);
          else foe.attack(lds, dmg);
          if (typeof foe.setRemainingFireTicks === 'function') foe.setRemainingFireTicks(100);
          foe.potionEffects.add('minecraft:glowing', 120, 0);
          vaporized++;
        }
      } finally {
        RpgBridge.inSplashBurst = false;
      }
    } catch (ex) {}
    if (vaporized > 0) enchProcMsg(player, `§c[ORBITAL STRIKE ${olLvl}] Vaporized ${vaporized} Target(s)!`, 15);
  });
  return true;
}

function triggerOrbitalManual(player, now) {
  if (player == null || player.level == null) return false;
  let uid = String(player.uuid);
  let olLvl = getArmorSlotEnch(player, 'head', 'rpg_pack:orbital_laser');
  if (olLvl <= 0 || !hasArtificerSetup(player)) return false;
  if (_enchOrbitalLaserCd[uid] && (now - _enchOrbitalLaserCd[uid]) < 240) return false;

  let lvlRef = player.level;
  let isMechOl = player.vehicle != null;
  let olRange = isMechOl ? 180.0 : 120.0;
  let ray = getPlayerLookRay(player);
  let prevX = ray.ox, prevY = ray.oy, prevZ = ray.oz;
  for (let d = 1.5; d <= olRange; d += 0.4) {
    let sx = ray.ox + ray.lx * d, sy = ray.oy + ray.ly * d, sz = ray.oz + ray.lz * d;
    let st = lvlRef.getBlockState(new EnchBlockPos(Math.floor(sx), Math.floor(sy), Math.floor(sz)));
    if (isSolidBlockState(st)) {
      return callOrbitalStrikeAt(player, now, prevX, prevY, prevZ, olLvl, isMechOl);
    }
    prevX = sx; prevY = sy; prevZ = sz;
  }
  return callOrbitalStrikeAt(player, now, ray.ox + ray.lx * olRange, ray.oy + ray.ly * olRange, ray.oz + ray.lz * olRange, olLvl, isMechOl);
}

function triggerTitansCleaveBlink(player, now) {
  if (player == null || player.vehicle != null) return false;
  let uid = String(player.uuid);
  let tcLvl = getMainHandEnch(player, 'rpg_pack:titan_cleave');
  if (tcLvl <= 0) return false;
  let cdTicks = tcLvl >= 2 ? 80 : 110;
  if (_enchShadowLungeCd[uid] && (now - _enchShadowLungeCd[uid]) < cdTicks) return false;

  let pick = findAutoAimTarget(player, 22.0, 0.85, 0);
  if (pick == null) {
    let walled = findAutoAimTarget(player, 22.0, 0.85, 1);
    if (walled != null && walled.trace != null && walled.trace.wallCount <= 4 && enchHasEffect(walled.ent, 'minecraft:glowing')) {
      pick = walled;
    }
  }
  let ox = Number(player.x), oy = Number(player.y), oz = Number(player.z);
  let destX = ox, destY = oy, destZ = oz, blinkDist = 0;

  if (pick != null && pick.dist >= 3.0) {
    let target = pick.ent;
    let tx = Number(target.x), ty = Number(target.y), tz = Number(target.z);
    let dx = ox - tx, dz = oz - tz;
    let hlen = Math.sqrt(dx * dx + dz * dz);
    if (hlen < 0.1) return false;
    destX = tx + (dx / hlen) * 1.85;
    destY = ty + 0.15;
    destZ = tz + (dz / hlen) * 1.85;
    let bHead = player.level.getBlockState(new EnchBlockPos(Math.floor(destX), Math.floor(destY + 1.0), Math.floor(destZ)));
    let bFeet = player.level.getBlockState(new EnchBlockPos(Math.floor(destX), Math.floor(destY), Math.floor(destZ)));
    if (isSolidBlockState(bHead) || isSolidBlockState(bFeet)) {
      destX = tx; destY = ty + 0.2; destZ = tz;
    }
    blinkDist = pick.dist;
  } else {
    let rayTc = getPlayerLookRay(player);
    let hTc = Math.sqrt(rayTc.lx * rayTc.lx + rayTc.lz * rayTc.lz) || 1.0;
    let tcDx = rayTc.lx / hTc, tcDz = rayTc.lz / hTc;
    let tcDy = Math.max(0.0, Math.min(0.45, rayTc.ly));
    let maxStep = tcLvl >= 2 ? 9.0 : 7.0;
    for (let step = 0.8; step <= maxStep; step += 0.55) {
      let cxT = ox + tcDx * step, cyT = oy + tcDy * step + 0.05, czT = oz + tcDz * step;
      if (hasEntityClearance(player.level, cxT, cyT, czT)) {
        destX = cxT; destY = cyT; destZ = czT; blinkDist = step;
      } else if (hasEntityClearance(player.level, cxT, cyT + 1.0, czT)) {
        destX = cxT; destY = cyT + 1.0; destZ = czT; blinkDist = step;
      } else {
        break;
      }
    }
    if (blinkDist < 1.5) return false;
  }

  _enchShadowLungeCd[uid] = now;
  _enchShadowLungeReady[uid] = { until: now + 60, lvl: tcLvl };

  spawnHelixFx(player.level, 'CLOUD', 'SMOKE', ox, oy + 0.2, oz, 1.0, 2.2, 14);
  drawHitscanBeamFx(player.level, ox, oy + 1.0, oz, destX, destY + 1.0, destZ, 'CLOUD', 'SWEEP_ATTACK');
  try {
    player.fallDistance = 0.0;
    if (typeof player.teleportTo === 'function') player.teleportTo(destX, destY, destZ);
    else setProjPosSafe(player, destX, destY, destZ);
  } catch (e) {}
  player.potionEffects.add('minecraft:resistance', 50, 0);
  player.potionEffects.add('minecraft:speed', 60, 1);
  spawnSlashArcFx(player.level, 'SWEEP_ATTACK', 'CRIT', getPlayerLookRay(player), 2.2, 2.0);
  playFxSound(player.level, destX, destY, destZ, 'minecraft:entity.enderman.teleport', 0.70, 1.3);
  playFxSound(player.level, destX, destY, destZ, 'minecraft:entity.player.attack.sweep', 0.85, 1.1);
  enchProcMsg(player, `§6[SHADOW-LUNGE ${tcLvl}] Blink-Stepped ${Math.round(blinkDist)}m — Next Hit +${tcLvl >= 2 ? 50 : 35}%!`, 15);
  return true;
}

// [v24.7] Unified Active Relic Right-Click Handler (Item + Block + HIGH-Priority RightClickItem)
function handleActiveRelicClick(player) {
  try {
    if (player == null || player.level == null || player.level.clientSide) return;
    let uid = String(player.uuid);
    let now = enchGameTick(player.level);
    if (_enchRightClickTick[uid] === now) return;
    _enchRightClickTick[uid] = now;
    let mhSt = getSlotItemSafe(player, 'mainhand');
    let ohSt = getSlotItemSafe(player, 'offhand');
    let mhId = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';
    let ohId = ohSt != null && !ohSt.isEmpty() ? String(ohSt.id).toLowerCase() : '';
    if (mhId.includes('boss_token') || ohId.includes('boss_token')) return;
    let isCrouch = player.isCrouching();

    // 0. VANGUARD: Vanguard Charge (Shield/Chest) — Sprint + Right-Click holding Shield!
    if (!isCrouch && player.isSprinting() && (isShieldItemId(mhId) || isShieldItemId(ohId))) {
      if (triggerVanguardCharge(player, now)) return;
    }

    // 1. VANGUARD: Gravity Bastion (Legs) — Crouch + Right-Click with Shield smoothly yanks & crushes enemies within 12m!
    if (isCrouch && (isShieldItemId(mhId) || isShieldItemId(ohId))) {
      let gbLvl = getArmorSlotEnch(player, 'legs', 'rpg_pack:gravity_bastion');
      if (gbLvl > 0 && (!_enchGravityBastionCd[uid] || (now - _enchGravityBastionCd[uid]) >= 200)) {
        _enchGravityBastionCd[uid] = now;
        let box = new EnchAABB(Number(player.x) - 12.0, Number(player.y) - 5.0, Number(player.z) - 12.0, Number(player.x) + 12.0, Number(player.y) + 6.0, Number(player.z) + 12.0);
        let list = player.level.getEntitiesOfClass(EnchLivingEntity, box);
        let pulled = 0;
        for (let i = 0; i < list.size(); i++) {
          let e = list.get(i);
          if (e == null || !e.isAlive() || String(e.uuid) === uid) continue;
          if (e.isPlayer() && enchAreTeammates(player, e)) continue;
          let etid = String(e.type).toLowerCase();
          if (etid.includes('villager') || etid.includes('iron_golem') || etid.includes('armor_stand')) continue;
          let d = enchDist(player, e);
          if (d < 1.8 || d > 12.0) continue;
          pullEntitySmooth(player, e, 2.2, 3);
          RpgBridge.inSplashBurst = true;
          try {
            let gds = player.level.damageSources().thorns(player);
            let gDmg = (e.isPlayer() ? (gbLvl >= 2 ? 12.0 : 7.5) : (gbLvl >= 2 ? 30.0 : 18.0)) * getRelicPowerScale(player, 'tank', e.isPlayer());
            try { e.invulnerableTime = 0; } catch (ie) {}
            if (typeof e.hurt === 'function') e.hurt(gds, gDmg);
            else e.attack(gds, gDmg);
          } catch (exg) {} finally {
            RpgBridge.inSplashBurst = false;
          }
          e.potionEffects.add('minecraft:slowness', 70, 2);
          e.potionEffects.add('minecraft:weakness', 70, 1);
          spawnLineFx(player.level, 'PORTAL', e.x, Number(e.y) + 1.0, e.z, player.x, Number(player.y) + 1.0, player.z, 8);
          pulled++;
        }
        spawnVortexImplosionFx(player.level, 'PORTAL', 'END_ROD', player.x, Number(player.y) + 0.5, player.z, 7.0);
        spawnShockwaveFx(player.level, 'END_ROD', 'PORTAL', player.x, Number(player.y) + 0.4, player.z, 5.5);
        playFxSound(player.level, player.x, player.y, player.z, 'minecraft:entity.iron_golem.attack', 0.95, 0.55);
        playFxSound(player.level, player.x, player.y, player.z, 'minecraft:block.anvil.land', 0.55, 0.65);
        enchProcMsg(player, `§6[Gravity Bastion ${gbLvl}] Yanked & Crushed ${pulled} Enemy(s)!`, 20);
        return;
      }
    }

    // 2. WIZARD: Prismatic Rift Manual Blink (Boots) — Crouch + Right-Click with Spellbook/Staff/Casting Gear!
    let isWizCasterItem = mhId.includes('spell_book') || mhId.includes('staff') || mhId.includes('wand') ||
      mhId.includes('scroll') || mhId.includes('cane') || mhId.includes('scepter') || mhId.includes('tome') ||
      mhId.startsWith('irons_spellbooks:') || mhId.startsWith('cataclysm_spellbooks:') ||
      mhId.startsWith('iss_magicfromtheeast:') || mhId.startsWith('somakespells:') ||
      ohId.includes('spell_book') || ohId.includes('staff') ||
      (player.tags.contains('oath_mage') && (mhSt == null || mhSt.isEmpty() || mhId.includes('sword') || mhId.includes('blade')));
    if (isCrouch && isWizCasterItem && player.vehicle == null) {
      let prLvl = getArmorSlotEnch(player, 'feet', 'rpg_pack:prismatic_rift');
      if (prLvl > 0 && (!_enchRiftBlinkCd[uid] || (now - _enchRiftBlinkCd[uid]) >= 180)) {
        let ray = getPlayerLookRay(player);
        let ox = Number(player.x), oy = Number(player.y), oz = Number(player.z);
        let maxB = prLvl >= 2 ? 12.0 : 9.5;
        let destX = ox, destY = oy, destZ = oz, found = false;
        for (let bd = maxB; bd >= 2.5; bd -= 0.8) {
          let bx = ox + ray.lx * bd, by = oy + Math.max(-2.0, Math.min(4.0, ray.ly * bd)) + 0.25, bz = oz + ray.lz * bd;
          if (isSafeBlinkSpot(player.level, bx, by, bz)) { destX = bx; destY = by; destZ = bz; found = true; break; }
        }
        if (found) {
          _enchRiftBlinkCd[uid] = now;
          try { player.fallDistance = 0.0; } catch (ef0) {}
          enchSplashBurst(player, player, 5.0, prLvl >= 2 ? 16.0 : 10.0, 'minecraft:slowness', 70, 2, 0.45, 8, 'SNOWFLAKE', null, null, 'spell');
          try {
            let dBox = new EnchAABB(ox - 5.0, oy - 2.0, oz - 5.0, ox + 5.0, oy + 3.0, oz + 5.0);
            let dList = player.level.getEntitiesOfClass(EnchLivingEntity, dBox);
            for (let i = 0; i < dList.size(); i++) {
              let e = dList.get(i);
              if (e != null && e.isAlive() && String(e.uuid) !== uid && !(e.isPlayer() && enchAreTeammates(player, e))) {
                e.potionEffects.add('minecraft:darkness', 60, 0);
              }
            }
          } catch (ex) {}
          spawnHelixFx(player.level, 'REVERSE_PORTAL', 'SNOWFLAKE', ox, oy + 0.2, oz, 1.3, 2.5, 16);
          drawHitscanBeamFx(player.level, ox, oy + 1.0, oz, destX, destY + 1.0, destZ, 'REVERSE_PORTAL', 'WITCH');
          try {
            if (typeof player.teleportTo === 'function') player.teleportTo(destX, destY, destZ);
            else setProjPosSafe(player, destX, destY, destZ);
          } catch (ex) {}
          player.potionEffects.add('minecraft:speed', 60, 1);
          spawnHelixFx(player.level, 'WITCH', 'SNOWFLAKE', destX, destY + 0.2, destZ, 1.2, 2.4, 16);
          playFxSound(player.level, destX, destY, destZ, 'minecraft:entity.enderman.teleport', 0.85, 1.35);
          enchProcMsg(player, `§b[Prismatic Blink ${prLvl}] Warped Forward + Blinded Pursuers!`, 15);
          return;
        }
      }
    }

    // 3. ARCHER: Windpiercer Gale Dash (Bow/Crossbow) — Crouch + Right-Click (or Double-Tap Crouch)!
    if (isCrouch && (mhId.includes('bow') || mhId.includes('arbalest') || mhId.includes('rainfall') || mhId.includes('wrath_of_the_desert'))) {
      if (triggerWindpiercerDash(player, now)) return;
    }

    // 3b. GUNSLINGER (OUTLAW): Outlaw's Roll (Pistol/Revolver) — Crouch + Right-Click (or Double-Tap Crouch)!
    if (isCrouch) {
      if (triggerOutlawsRoll(player, now)) return;
    }

    // 3c. ARTIFICER: Shockwave Thrusters (Boots) — Mid-Air Crouch + Right-Click (OR Jump + Tap Crouch mid-air, works with ANY held item)!
    if (isCrouch && hasArtificerSetup(player)) {
      let onGThr = true;
      try { if (typeof player.onGround === 'function') onGThr = player.onGround(); else if (player.onGround !== undefined) onGThr = Boolean(player.onGround); } catch (e) {}
      if (!onGThr && triggerShockwaveThrusters(player, now)) return;
    }

    // 3d. CULINARIAN: Pepper Spray (Knife/Skillet) — Crouch + Right-Click blasts 9m Searing Chili-Smoke Cone!
    if (isCrouch) {
      let psLvl = getHeldMaxEnch(player, 'rpg_pack:pepper_spray');
      if (psLvl > 0 && (!_enchPepperSprayCd[uid] || (now - _enchPepperSprayCd[uid]) >= 180)) {
        _enchPepperSprayCd[uid] = now;
        let rayP = getPlayerLookRay(player);
        let oxP = Number(player.x), oyP = Number(player.y) + 1.1, ozP = Number(player.z);
        let boxP = new EnchAABB(oxP - 9.5, oyP - 3.0, ozP - 9.5, oxP + 9.5, oyP + 3.5, ozP + 9.5);
        let listP = player.level.getEntitiesOfClass(EnchLivingEntity, boxP);
        let hitP = 0;
        RpgBridge.inSplashBurst = true;
        try {
          let pdsP = player.level.damageSources().indirectMagic(player, player);
          for (let i = 0; i < listP.size(); i++) {
            let foe = listP.get(i);
            if (foe == null || !foe.isAlive() || String(foe.uuid) === uid) continue;
            if (foe.isPlayer() && enchAreTeammates(player, foe)) continue;
            let ftid = String(foe.type).toLowerCase();
            if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
            let dx = Number(foe.x) - oxP, dy = (Number(foe.y) + getEntityHeightSafe(foe) * 0.5) - oyP, dz = Number(foe.z) - ozP;
            let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d < 0.6 || d > 9.0) continue;
            let dot = (dx / d) * rayP.lx + (dy / d) * rayP.ly + (dz / d) * rayP.lz;
            if (dot < 0.55) continue;
            let dmgP = (foe.isPlayer() ? (psLvl >= 2 ? 12.0 : 7.5) : (psLvl >= 2 ? 30.0 : 18.0)) * getRelicPowerScale(player, 'melee', foe.isPlayer());
            try { foe.invulnerableTime = 0; } catch (ie) {}
            if (typeof foe.hurt === 'function') foe.hurt(pdsP, dmgP);
            else foe.attack(pdsP, dmgP);
            try { if (typeof foe.setRemainingFireTicks === 'function') foe.setRemainingFireTicks(80); } catch (fe) {}
            foe.potionEffects.add('minecraft:darkness', 50, 0);
            foe.potionEffects.add('minecraft:weakness', 70, 1);
            foe.potionEffects.add('minecraft:slowness', 60, 1);
            hitP++;
          }
        } finally {
          RpgBridge.inSplashBurst = false;
        }
        drawHitscanBeamFx(player.level, oxP + rayP.lx, oyP, ozP + rayP.lz, oxP + rayP.lx * 8.5, oyP + rayP.ly * 8.5, ozP + rayP.lz * 8.5, 'FLAME', 'CAMPFIRE_COSY_SMOKE');
        spawnSlashArcFx(player.level, 'FLAME', 'SMOKE', rayP, 3.6, 3.2);
        playFxSound(player.level, oxP, oyP, ozP, 'minecraft:entity.blaze.shoot', 0.85, 1.35);
        enchProcMsg(player, `§c[Pepper Spray ${psLvl}] Scorched & Blinded ${hitP} Foe(s)!`, 18);
        return;
      }
    }

    // 3e. WARRIOR: Warlord's Leap (Boots) — Crouch + Right-Click fallback (Primary: Jump + Tap Crouch mid-air!)
    if (isCrouch && isMeleeWeaponId(mhId)) {
      if (triggerWarlordsLeap(player, now)) return;
    }

    // 4. ARTIFICER: Orbital Laser (Primary: Every 5th/4th hit auto-calls OR Ground Shift x2 manual free-aim!)

    // 5. CULINARIAN: Aromatic Broth (Knife/Skillet) — Standing Right-Click drops 7m Soothing Steam Aura for 5s!
    let abLvl = !isCrouch ? getHeldMaxEnch(player, 'rpg_pack:aromatic_broth') : 0;
    if (abLvl > 0 && (!_enchBrothCd[uid] || (now - _enchBrothCd[uid]) >= 240)) {
      _enchBrothCd[uid] = now;
      if (_v20ActiveZones.length > 30) _v20ActiveZones.shift();
      _v20ActiveZones.push({
        type: 'broth', level: player.level, ownerUuid: uid,
        x: Number(player.x), y: Number(player.y), z: Number(player.z),
        radius: 7.0, lvl: abLvl, endTick: now + 100
      });
      spawnShockwaveFx(player.level, 'HEART', 'CAMPFIRE_COSY_SMOKE', player.x, Number(player.y) + 0.6, player.z, 6.5);
      spawnHelixFx(player.level, 'HAPPY_VILLAGER', 'CAMPFIRE_COSY_SMOKE', player.x, Number(player.y) + 0.3, player.z, 2.0, 2.8, 18);
      playFxSound(player.level, player.x, player.y, player.z, 'minecraft:block.brewing_stand.brew', 0.90, 1.15);
      enchProcMsg(player, `§a[Aromatic Broth ${abLvl}] Deployed 7m Soothing Steam Sanctuary (5s)!`, 20);
      return;
    }

    // 6. WARRIOR: Titan's Cleave Standing Right-Click fallback (Primary: Double-Tap Crouch on ground!)
    if (!isCrouch) {
      triggerTitansCleaveBlink(player, now);
    }
  } catch (e) {}
}

if (EnchRightClickItemEvent != null && EnchEventPriority != null) {
  try {
    NativeEvents.onEvent(EnchEventPriority.HIGH, EnchRightClickItemEvent, event => {
      try { handleActiveRelicClick(event.getEntity()); } catch (e) {}
    });
  } catch (e) {}
}
ItemEvents.rightClicked(event => { handleActiveRelicClick(event.player); });
BlockEvents.rightClicked(event => { handleActiveRelicClick(event.player); });

// ============================================================================
// [v24.6] STRICT ANVIL CLASS-OATH GUARD (Blocks applying off-class Boss Relics!)
// ============================================================================
function findOffClassRelicOnStack(player, stack) {
  if (player == null || stack == null || stack.isEmpty()) return null;
  let compTypes = [];
  try { if (EnchDataComponents.ENCHANTMENTS != null) compTypes.push(EnchDataComponents.ENCHANTMENTS); } catch (e) {}
  try { if (EnchDataComponents.STORED_ENCHANTMENTS != null) compTypes.push(EnchDataComponents.STORED_ENCHANTMENTS); } catch (e) {}
  for (let c = 0; c < compTypes.length; c++) {
    try {
      let comps = stack.get(compTypes[c]);
      if (comps == null || typeof comps.keySet !== 'function') continue;
      let it = comps.keySet().iterator();
      while (it.hasNext()) {
        let holder = it.next();
        let eid = getHolderRegName(holder);
        if (eid && RELIC_REQUIRED_OATH[eid] && !canPlayerUseEnch(player, eid)) {
          return eid;
        }
      }
    } catch (e) {}
  }
  return null;
}

if (EnchAnvilUpdateEvent != null) {
  NativeEvents.onEvent(EnchAnvilUpdateEvent, event => {
    try {
      let player = event.getPlayer();
      if (player == null || player.level == null || player.level.clientSide) return;
      let blocked = findOffClassRelicOnStack(player, event.getRight()) || findOffClassRelicOnStack(player, event.getLeft());
      if (blocked) {
        event.setCanceled(true);
        let uidA = String(player.uuid);
        let nowA = enchGameTick(player.level);
        if (!_enchAnvilWarnCd[uidA] || (nowA - _enchAnvilWarnCd[uidA]) >= 60) {
          _enchAnvilWarnCd[uidA] = nowA;
          let req = RELIC_REQUIRED_OATH[blocked];
          let reqName = Array.isArray(req) ? req.map(r => OATH_DISPLAY_NAMES[r] || r).join(' or ') : (OATH_DISPLAY_NAMES[req] || req);
          player.tell(
            Text.red('[Oath Lock] ')
              .append(Text.gray('Cannot apply '))
              .append(Text.gold(blocked.replace('rpg_pack:', '')))
              .append(Text.gray(` — requires the ${reqName} Oath!`))
          );
        }
      }
    } catch (e) {}
  });
}

// [v24.6] Oath-Gated Transient Attribute Sync Helper (replaces vanilla JSON attributes on Chronomancy, Astral Overdrive & Feast's Blessing!)
function syncOathAttrMod(player, attrId, modIdStr, amount, opName) {
  if (player == null || EnchAttrModifier == null || EnchAttrOp == null) return;
  try {
    let aRl = EnchResourceLocation.tryParse(attrId);
    let mRl = EnchResourceLocation.tryParse(modIdStr);
    if (aRl == null || mRl == null) return;
    let opt = EnchBuiltInRegistries.ATTRIBUTE.getHolder(aRl);
    if (opt == null || !opt.isPresent()) return;
    let inst = player.getAttribute(opt.get());
    if (inst == null) return;
    let existing = null;
    try { if (typeof inst.getModifier === 'function') existing = inst.getModifier(mRl); } catch (eg) {}
    if (amount <= 0.0) {
      if (existing == null) return;
      try { inst.removeModifier(mRl); } catch (er) {}
      if (attrId === 'minecraft:generic.max_health') {
        let maxH = Number(player.maxHealth) || 20.0;
        if (Number(player.health) > maxH) player.health = maxH;
      }
      return;
    }
    if (existing != null) {
      let curAmt = 0.0;
      try { curAmt = typeof existing.amount === 'function' ? Number(existing.amount()) : Number(existing.amount); } catch (ea) {}
      if (Math.abs(curAmt - amount) < 0.0001) return;
      try { inst.removeModifier(mRl); } catch (er2) {}
    }
    let op = opName === 'ADD_MULTIPLIED_BASE' ? EnchAttrOp.ADD_MULTIPLIED_BASE : EnchAttrOp.ADD_VALUE;
    inst.addTransientModifier(new EnchAttrModifier(mRl, amount, op));
  } catch (e) {}
}

// ============================================================================
// 2. PROJECTILE WALL-PHASE ENGINE (Phase Rounds & Phantom Arrow)
// ============================================================================
if (EnchProjectileImpactEvent != null) {
  NativeEvents.onEvent(EnchProjectileImpactEvent, event => {
    try {
      let proj = event.getProjectile();
      if (proj == null || proj.level == null || proj.level.clientSide) return;
      let hit = event.getRayTraceResult();
      if (hit == null || String(hit.getType()) !== 'BLOCK') return;

      let puid = String(proj.uuid);
      let state = _activeProjectiles[puid];
      let phaseLeft = state ? state.phaseLeft : 0;
      if (!state) {
        try { phaseLeft = Number(proj.persistentData.getInt('rpg_phase_left')) || 0; } catch (e) {}
      }
      if (phaseLeft <= 0) return;

      let bpos = hit.getBlockPos();
      let bx = Number(bpos.getX()), by = Number(bpos.getY()), bz = Number(bpos.getZ());
      let bKey = bx + ',' + by + ',' + bz;
      if (!isBlockPassableForPhase(proj.level, bx, by, bz)) {
        if (state) state.phaseLeft = 0;
        try { proj.persistentData.putInt('rpg_phase_left', 0); } catch (e) {}
        return;
      }

      let v = getVelVec(proj);
      if (v == null) return;
      let spd = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      if (spd < 0.05) return;
      let nx = v.x / spd, ny = v.y / spd, nz = v.z / spd;

      // Step cleanly from the actual block hit location through the wall to the open exit side
      let hx = Number(proj.x), hy = Number(proj.y), hz = Number(proj.z);
      try {
        let loc = typeof hit.getLocation === 'function' ? hit.getLocation() : null;
        if (loc != null) {
          hx = Number(typeof loc.x === 'function' ? loc.x() : loc.x);
          hy = Number(typeof loc.y === 'function' ? loc.y() : loc.y);
          hz = Number(typeof loc.z === 'function' ? loc.z() : loc.z);
        }
      } catch (e) {}

      let seen = {};
      let consumed = 0;
      let stepD = 0.08;
      let exited = false;
      while (stepD <= phaseLeft * 1.8 + 1.5) {
        let sx = hx + nx * stepD, sy = hy + ny * stepD, sz = hz + nz * stepD;
        let sbx = Math.floor(sx), sby = Math.floor(sy), sbz = Math.floor(sz);
        let sk = sbx + ',' + sby + ',' + sbz;
        let bs = proj.level.getBlockState(new EnchBlockPos(sbx, sby, sbz));
        if (!isSolidBlockState(bs)) { exited = true; break; }
        if (!seen[sk]) {
          if (!isBlockPassableForPhase(proj.level, sbx, sby, sbz)) return;
          consumed++;
          if (consumed > phaseLeft) return;
          seen[sk] = true;
        }
        stepD += 0.22;
      }
      if (!exited || consumed <= 0) return;

      event.setCanceled(true);
      let nextX = hx + nx * (stepD + 0.18);
      let nextY = hy + ny * (stepD + 0.18);
      let nextZ = hz + nz * (stepD + 0.18);
      setProjPosSafe(proj, nextX, nextY, nextZ);
      setVelVec(proj, v.x, v.y, v.z);
      setProjRotFromVel(proj, v.x, v.y, v.z);

      let fxName = (state && state.isGun) ? 'SOUL_FIRE_FLAME' : 'PORTAL';
      spawnFx(proj.level, fxName, hx, hy, hz, 8, 0.18, 0.18, 0.18, 0.04);
      spawnFx(proj.level, fxName, nextX, nextY, nextZ, 10, 0.2, 0.2, 0.2, 0.05);
      spawnLineFx(proj.level, fxName, hx, hy, hz, nextX, nextY, nextZ, 6);
      playFxSound(proj.level, nextX, nextY, nextZ, 'minecraft:entity.enderman.teleport', 0.40, 1.55);

      let nextPhase = Math.max(0, phaseLeft - consumed);
      let nextPhasedCount = (state ? state.phasedBlocks : 0) + consumed;
      _enchDiagStats.wallsPhased += consumed;
      if (state) {
        state.phaseLeft = nextPhase;
        state.phasedBlocks = nextPhasedCount;
        state.lastBlockKey = bKey;
      }
      try {
        proj.persistentData.putInt('rpg_phase_left', nextPhase);
        proj.persistentData.putInt('rpg_phased_blocks', nextPhasedCount);
      } catch (e) {}
    } catch (e) {}
  });
}

// ============================================================================
// 3. ARMOR & SHIELD ANTI-PELLET DURABILITY + SHIELD RELIC PROCS
// ============================================================================
if (EnchArmorHurtEvent != null) {
  NativeEvents.onEvent(EnchArmorHurtEvent, event => {
    try {
      let entity = event.getEntity();
      if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
      let uid = String(entity.uuid), now = enchGameTick(entity.level), isPvp = false;
      try {
        if (typeof event.getDamageSource === 'function') {
          let ap = getSourcePlayerSafe(event.getDamageSource());
          if (ap != null && String(ap.uuid) !== uid) isPvp = true;
        }
      } catch (e) {}
      if (!isPvp && _enchLastAttackerWasPlayer[uid] && ((now - _enchLastAttackerWasPlayer[uid]) <= 5)) isPvp = true;
      let maxWindowLoss = isPvp ? 2.0 : 4.0;
      let map = event.getArmorMap();
      if (map == null) return;
      let it = map.keySet().iterator();
      while (it.hasNext()) {
        let slot = it.next(), stack = null, curDmg = 0.0;
        try { stack = event.getArmorItemStack(slot); } catch (e) {}
        try { curDmg = Number(event.getNewDamage(slot)); } catch (e) {}
        if (isNaN(curDmg) || curDmg <= 0) continue;
        let wKey = uid + ':' + String(slot), wRec = _enchArmorDuraWindow[wKey];
        if (!wRec || (now - wRec.tick) > 5) wRec = { tick: now, used: 0.0 };
        let capped = Math.min(curDmg, Math.max(0.0, maxWindowLoss - wRec.used));
        let adm = getStackEnchLevel(stack, 'rpg_pack:adamant_plating', entity.level);
        if (adm > 0 && capped > 0) {
          let negateChance = adm === 1 ? 0.40 : (adm === 2 ? 0.70 : 0.90);
          if (Math.random() < negateChance) capped = 0.0;
        }
        wRec.used += capped;
        _enchArmorDuraWindow[wKey] = wRec;
        event.setNewDamage(slot, capped);
      }
    } catch (e) {}
  });
}

if (EnchShieldBlockEvent != null) {
  NativeEvents.onEvent(EnchShieldBlockEvent, event => {
    try {
      if (typeof event.getBlocked === 'function' && !event.getBlocked()) return;
      let entity = event.getEntity();
      if (entity == null || !entity.isPlayer() || entity.level == null || entity.level.clientSide) return;
      let src = null;
      try { src = event.getDamageSource(); } catch (e) {}
      if (src == null) { try { src = event.getDamageContainer().getSource(); } catch (e) {} }
      let attackerPlayer = getSourcePlayerSafe(src);
      let anyAtt = getAnyAttackerSafe(src);
      if (attackerPlayer != null && enchAreTeammates(entity, attackerPlayer)) return;
      let uid = String(entity.uuid), now = enchGameTick(entity.level);
      let isPvp = (attackerPlayer != null && String(attackerPlayer.uuid) !== uid) || (_enchLastAttackerWasPlayer[uid] && (now - _enchLastAttackerWasPlayer[uid]) <= 5);
      let maxShieldWindow = isPvp ? 3.0 : 6.0;
      try {
        let getSD = typeof event.shieldDamage === 'function' ? () => event.shieldDamage() : (typeof event.getShieldDamage === 'function' ? () => event.getShieldDamage() : null);
        if (getSD != null && typeof event.setShieldDamage === 'function') {
          let cur = Number(getSD()) || 0, sRec = _enchShieldDuraWindow[uid];
          if (!sRec || (now - sRec.tick) > 5) sRec = { tick: now, used: 0.0 };
          let capped = Math.min(cur, Math.max(0.0, maxShieldWindow - sRec.used));
          sRec.used += capped;
          _enchShieldDuraWindow[uid] = sRec;
          if (capped !== cur) event.setShieldDamage(capped);
        }
      } catch (e) {}

      _enchDiagStats.blockCalls++;
      let parryLvl = getHeldMaxEnch(entity, 'rpg_pack:aegis_parry');
      if (parryLvl > 0 && (!_enchParryCd[uid] || (now - _enchParryCd[uid]) >= 60)) {
        _enchParryCd[uid] = now;
        entity.heal(parryLvl * 1.0);
        entity.potionEffects.add('minecraft:resistance', 50, 0);
        spawnFx(entity.level, 'HEART', entity.x, Number(entity.y) + 1.3, entity.z, 5, 0.35, 0.25, 0.35, 0.04);
        playFxSound(entity.level, entity.x, entity.y, entity.z, 'minecraft:item.shield.block', 0.8, 1.3);
        enchProcMsg(entity, `§e[Aegis Parry ${parryLvl}] Blocked + Healed ${parryLvl} HP!`, 25);
      }

      // Vanguard Boss Relic: Bulwark Nova (Melee 5.2m Slam + 36m Radiant Anti-Sniper Counter-Beam!)
      let novaLvl = Math.max(getHeldMaxEnch(entity, 'rpg_pack:bulwark_nova'), getArmorSlotEnch(entity, 'chest', 'rpg_pack:bulwark_nova'));
      if (novaLvl > 0 && (!_enchBulwarkCd[uid] || (now - _enchBulwarkCd[uid]) >= 140)) {
        _enchBulwarkCd[uid] = now;
        entity.potionEffects.add('minecraft:absorption', 140, novaLvl >= 2 ? 2 : 1);
        entity.potionEffects.add('minecraft:resistance', 100, 0);
        let knocked = enchSplashBurst(entity, entity, 5.2, novaLvl >= 2 ? 22.0 : 14.0, 'minecraft:slowness', 80, 1, 0.85, 10, 'CLOUD', null, null, 'tank');
        spawnRingFx(entity.level, 'CLOUD', entity.x, Number(entity.y) + 0.6, entity.z, 4.4, 24, 0.08);
        spawnFx(entity.level, 'EXPLOSION', entity.x, Number(entity.y) + 1.0, entity.z, 4, 0.6, 0.3, 0.6, 0.05);
        playFxSound(entity.level, entity.x, entity.y, entity.z, 'minecraft:entity.generic.explode', 0.55, 1.4);
        let didCounterBeam = false;
        if (anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== uid) {
          let attDist = enchDist(entity, anyAtt);
          if (attDist > 4.5 && attDist <= 80.0) {
            let beamDmg = anyAtt.isPlayer() ? (novaLvl >= 2 ? 22.0 : 14.0) : (novaLvl >= 2 ? 50.0 : 32.0);
            RpgBridge.inSplashBurst = true;
            try {
              let bds = entity.damageSources().thorns(entity);
              if (typeof anyAtt.hurt === 'function') anyAtt.hurt(bds, beamDmg);
              else anyAtt.attack(bds, beamDmg);
            } catch (ex) {} finally {
              RpgBridge.inSplashBurst = false;
            }
            anyAtt.potionEffects.add('minecraft:slowness', 100, 1);
            anyAtt.potionEffects.add('minecraft:glowing', 160, 0);
            drawHitscanBeamFx(entity.level, entity.x, Number(entity.y) + 1.2, entity.z, anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 'END_ROD', 'ELECTRIC_SPARK');
            playFxSound(entity.level, anyAtt.x, anyAtt.y, anyAtt.z, 'minecraft:entity.warden.sonic_boom', 0.45, 1.5);
            didCounterBeam = true;
          }
        }
        enchProcMsg(entity, didCounterBeam ? `§6[Bulwark Counter-Beam ${novaLvl}] Blasted Ranged Attacker!` : `§6[Bulwark Nova ${novaLvl}] Shockwave Repulsed ${knocked} Foe(s)!`, 18);
      }

      // Vanguard Boss Relic: Aegis Mirror on Block (+ golden beam + Resistance I!)
      let amLvl = Math.max(getHeldMaxEnch(entity, 'rpg_pack:aegis_reflect'), getArmorSlotEnch(entity, 'chest', 'rpg_pack:aegis_reflect'));
      if (amLvl > 0 && anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== uid && (!_enchAegisMirrorCd[uid] || (now - _enchAegisMirrorCd[uid]) >= 120)) {
        _enchAegisMirrorCd[uid] = now;
        entity.potionEffects.add('minecraft:absorption', 100, amLvl >= 2 ? 1 : 0);
        entity.potionEffects.add('minecraft:resistance', 50, 0);
        let ref = anyAtt.isPlayer() ? (amLvl >= 2 ? 20.0 : 13.0) : (amLvl >= 2 ? 42.0 : 26.0);
        RpgBridge.inSplashBurst = true;
        try {
          let ds = entity.damageSources().thorns(entity);
          try { anyAtt.invulnerableTime = 0; } catch (ie) {}
          if (typeof anyAtt.hurt === 'function') anyAtt.hurt(ds, ref);
          else anyAtt.attack(ds, ref);
        } catch (ex) {} finally {
          RpgBridge.inSplashBurst = false;
        }
        spawnLineFx(entity.level, 'END_ROD', entity.x, Number(entity.y) + 1.1, entity.z, anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 10);
        spawnFx(entity.level, 'ELECTRIC_SPARK', anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 10, 0.3, 0.3, 0.3, 0.08);
        playFxSound(entity.level, entity.x, entity.y, entity.z, 'minecraft:block.amethyst_block.chime', 0.9, 1.3);
        enchProcMsg(entity, `§e[Aegis Mirror ${amLvl}] Reflected ${Math.round(ref)} Dmg!`, 25);
      }

      // Vanguard S+ APEX: Juggernaut's Wrath — Shield Block charges Vengeance stacks (up to 5)!
      let jwBlkLvl = Math.max(getHeldMaxEnch(entity, 'rpg_pack:juggernauts_wrath'), getArmorSlotEnch(entity, 'chest', 'rpg_pack:juggernauts_wrath'));
      if (jwBlkLvl > 0) {
        let jSt = Math.min(5, (_enchJuggStacks[uid] || 0) + 1);
        _enchJuggStacks[uid] = jSt;
        spawnRingFx(entity.level, 'FLAME', entity.x, Number(entity.y) + 1.0, entity.z, 1.3 + jSt * 0.15, 12, 0.04);
        enchProcMsg(entity, `§6[Juggernaut Vengeance x${jSt}/5] Charged (+${jSt * (jwBlkLvl >= 2 ? 18 : 12)}% Next Melee Nova)!`, 20);
      }

      // Vanguard Boss Relic: Citadel Dome (Boots) — Blocking 3 hits deploys 6m Golden Sanctuary Ring (5s, -40% proj dmg)!
      let cdLvl = getArmorSlotEnch(entity, 'feet', 'rpg_pack:citadel_dome');
      if (cdLvl > 0 && (!_enchCitadelCd[uid] || (now - _enchCitadelCd[uid]) >= 360)) {
        let bcnt = (_enchCitadelBlocks[uid] || 0) + 1;
        if (bcnt >= 3) {
          _enchCitadelBlocks[uid] = 0;
          _enchCitadelCd[uid] = now;
          if (_v20ActiveZones.length > 30) _v20ActiveZones.shift();
          _v20ActiveZones.push({
            type: 'citadel', level: entity.level, ownerUuid: uid,
            x: Number(entity.x), y: Number(entity.y), z: Number(entity.z),
            radius: 6.0, lvl: cdLvl, endTick: now + 100
          });
          spawnShockwaveFx(entity.level, 'TOTEM_OF_UNDYING', 'END_ROD', entity.x, Number(entity.y) + 0.5, entity.z, 6.0);
          spawnBeaconFx(entity.level, 'END_ROD', 'TOTEM_OF_UNDYING', entity.x, Number(entity.y) + 0.2, entity.z, 6.0, 5.0);
          playFxSound(entity.level, entity.x, entity.y, entity.z, 'minecraft:block.beacon.activate', 0.85, 1.15);
          enchProcMsg(entity, `§6[Citadel Dome ${cdLvl}] 6m Golden Sanctuary Deployed (5s, -40% Proj Dmg)!`, 15);
        } else {
          _enchCitadelBlocks[uid] = bcnt;
        }
      }
    } catch (e) {}
  });
}

// ============================================================================
// 4. INCOMING DAMAGE: ALL 77 ENCHANTS + PHASE DECAY + TIGHTENED PVP BURST CAP
// ============================================================================
// [v24.0 BUG FIX] Warrior S+ APEX Blood Pact Guard — works against Bosses, Mobs, Environmental AND PvP lethal hits!
function applyBloodPactGuard(target, amount, now) {
  if (target == null || !target.isPlayer()) return amount;
  let tuidBp = String(target.uuid);
  let bpLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:blood_pact');
  if (bpLvl <= 0) return amount;
  let curHp = Number(target.health) || 20.0;
  let maxHpBp = Math.max(20.0, Number(target.maxHealth) || 20.0);
  let postRatio = (curHp - amount) / maxHpBp;
  let isRaging = _enchBloodPactUntil[tuidBp] && now <= _enchBloodPactUntil[tuidBp];
  if (!isRaging && postRatio <= 0.40 && (amount >= 4.0 || (curHp - amount) < 1.0) && (!_enchBloodPactCd[tuidBp] || (now - _enchBloodPactCd[tuidBp]) >= 700)) {
    _enchBloodPactCd[tuidBp] = now;
    _enchBloodPactUntil[tuidBp] = now + 50;
    isRaging = true;
    target.potionEffects.add('minecraft:strength', 60, bpLvl >= 2 ? 1 : 0);
    target.potionEffects.add('minecraft:speed', 60, 1);
    spawnExpandingShockwaveFx(target.level, 'DAMAGE_INDICATOR', 'FLAME', target.x, Number(target.y) + 0.5, target.z, 4.2, true);
    spawnHelixFx(target.level, 'FLAME', 'DAMAGE_INDICATOR', target.x, Number(target.y) + 0.2, target.z, 1.5, 2.8, 22);
    playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.wither.spawn', 0.45, 1.45);
    playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.55, 0.70);
    enchProcMsg(target, `§4[BLOOD PACT ${bpLvl}] UNDYING RAGE (2.5s — Cannot Die + Melee Lifesteal)!`, 10);
  }
  if (isRaging && (curHp - amount) < 1.0) {
    spawnImpactFlashFx(target.level, target.x, Number(target.y) + 1.0, target.z, 'DAMAGE_INDICATOR', false);
    if (curHp <= 1.05) return -1.0; // Signal full event cancellation at 1 HP floor!
    amount = Math.max(0.0, curHp - 1.0);
  }
  return amount;
}

const handleEnchIncoming = event => {
  try {
    if (typeof event.isCanceled === 'function' && event.isCanceled()) return;
    if (RpgBridge.inSplashBurst) return;
    let target = event.getEntity();
    if (target == null || target.level == null || target.level.clientSide) return;
    let amount = Number(event.getAmount());
    if (isNaN(amount) || amount <= 0) return;
    _enchDiagStats.incomingCalls++;

    let source = event.getSource(), now = enchGameTick(target.level), dmgLow = getDmgLowSafe(source);
    let immediate = getSourceImmediateSafe(source), immLow = immediate != null ? String(immediate.type).toLowerCase() : '';
    let isSplashCleaveHit = false;
    try {
      let cleaveTick = Number(target.persistentData.getLong('rpg_cleave_hit_tick')) || 0;
      if (cleaveTick > 0 && cleaveTick === now) {
        target.persistentData.putLong('rpg_cleave_hit_tick', 0);
        isSplashCleaveHit = true;
      }
    } catch (e) {}
    let attacker = getSourcePlayerSafe(source), isMechPilotFallback = false;
    if (attacker == null) {
      try {
        let pilotTick = Number(target.persistentData.getLong('rpg_mech_pilot_tick')) || 0;
        if (pilotTick > 0 && pilotTick === now) {
          // keep rpg_mech_pilot_tick for LivingDamageEvent$Post combat credit
          let pilotUid = String(target.persistentData.getString('rpg_mech_pilot_uuid') || '');
          if (pilotUid) { attacker = findPlayerByUuid(target.level, pilotUid); if (attacker != null) isMechPilotFallback = true; }
        }
      } catch (e) {}
    }

    if (target.isPlayer() && attacker != null && enchAreTeammates(target, attacker)) return;

    // --- DEFENSIVE ARMOR ENCHANTS ---
    if (target.isPlayer()) {
      let tuid = String(target.uuid);
      _enchLastHurtTick[tuid] = now;
      let isPvpHit = (attacker != null && String(attacker.uuid) !== tuid);
      if (isPvpHit) _enchLastAttackerWasPlayer[tuid] = now;
      let anyAtt = getAnyAttackerSafe(source);
      let isBossAtt = (anyAtt != null && !anyAtt.isPlayer() && Number(anyAtt.maxHealth) >= 150.0);

      let isMagicSrc = dmgLow.includes('magic') || dmgLow.includes('spell') || dmgLow.includes('irons_spellbooks') ||
        dmgLow.includes('cataclysm_spellbooks') || dmgLow.includes('gtbcs_') ||
        dmgLow.includes('iss_magicfromtheeast') || dmgLow.includes('somakespells') ||
        dmgLow.includes('aero_additions') || dmgLow.includes('spirit') || dmgLow.includes('abyssal') ||
        dmgLow.includes('aqua') || dmgLow.includes('geo') || dmgLow.includes('wind') ||
        dmgLow.includes('technomancy') || dmgLow.includes('symmetry') ||
        immLow.startsWith('irons_spellbooks:') || immLow.startsWith('cataclysm_spellbooks:') ||
        immLow.startsWith('gtbcs_geomancy_plus:') || immLow.startsWith('aero_additions:');
      // Taking damage breaks Ghost Ghillie stealth (3s re-cloak lock)!
      if (_enchGhillieState[tuid] && _enchGhillieState[tuid].cloaked && amount >= 1.0) {
        _enchGhillieState[tuid].cloaked = false;
        _enchGhillieState[tuid].lockUntil = now + 60;
        _enchGhillieState[tuid].crouchTicks = 0;
        removeMobEffectSafe(target, 'minecraft:invisibility');
        spawnFx(target.level, 'SMOKE', target.x, Number(target.y) + 1.0, target.z, 8, 0.35, 0.45, 0.35, 0.04);
        enchProcMsg(target, '§c[Ghost Ghillie] Stealth broken by incoming damage!', 20);
      }

      // [v24.13] Artificer Shockwave Thrusters Safe-Fall Immunity (4s) + Afterburner Deflector Shield (-40% Ranged/Spell Dmg for 3.5s!)
      if (dmgLow.includes('fall') && ((_enchThrusterSafeFallUntil[tuid] && now <= _enchThrusterSafeFallUntil[tuid]) || (_enchFeatherSafeFallUntil[tuid] && now <= _enchFeatherSafeFallUntil[tuid]))) {
        event.setCanceled(true);
        return;
      }
      if (_enchThrusterShieldUntil[tuid] && now <= _enchThrusterShieldUntil[tuid]) {
        let isRangedOrSpellIn = isMagicSrc || dmgLow.includes('arrow') || dmgLow.includes('scguns') ||
          dmgLow.includes('bullet') || dmgLow.includes('projectile') || immLow.startsWith('scguns:') ||
          immLow.includes('arrow') ||
          (Number(target.persistentData.getLong('rpg_hitscan_gun_tick')) || 0) === now ||
          (Number(target.persistentData.getLong('rpg_hitscan_arrow_tick')) || 0) === now;
        if (isRangedOrSpellIn) {
          amount *= 0.60;
          spawnFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 1.1, target.z, 6, 0.35, 0.45, 0.35, 0.05);
        }
      }

      if (isMagicSrc) {
        let swTotal = getTotalArmorEnch(target, 'rpg_pack:spellward');
        if (swTotal > 0) amount *= (1.0 - Math.min(0.30, swTotal * 0.03));
      }

      // Vanguard Citadel Dome (-40% incoming projectile/ranged damage while inside an allied 6m Golden Sanctuary!)
      if (dmgLow.includes('arrow') || dmgLow.includes('scguns') || dmgLow.includes('bullet') || dmgLow.includes('projectile') ||
          immLow.startsWith('scguns:') || immLow.includes('arrow') ||
          (Number(target.persistentData.getLong('rpg_hitscan_gun_tick')) || 0) === now ||
          (Number(target.persistentData.getLong('rpg_hitscan_arrow_tick')) || 0) === now) {
        for (let zi = 0; zi < _v20ActiveZones.length; zi++) {
          let zn = _v20ActiveZones[zi];
          if (zn.type === 'citadel' && now <= zn.endTick && zn.level === target.level) {
            let zd = Math.sqrt(Math.pow(Number(target.x) - zn.x, 2) + Math.pow(Number(target.z) - zn.z, 2));
            if (zd <= zn.radius) {
              let ownP = findPlayerByUuid(target.level, zn.ownerUuid);
              if (ownP == null || enchAreTeammates(ownP, target)) {
                amount *= 0.60;
                spawnFx(target.level, 'END_ROD', target.x, Number(target.y) + 1.2, target.z, 6, 0.3, 0.4, 0.3, 0.04);
                break;
              }
            }
          }
        }
      }

      // Wizard Boss Relic: Null Barrier (Chest) — Phase-Parry ANY heavy hit (>=6) <=70% HP!
      let nbLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:null_barrier');
      if (nbLvl > 0) {
        if (_enchNullBarrierUntil[tuid] && now <= _enchNullBarrierUntil[tuid]) {
          amount *= (nbLvl >= 2 ? 0.58 : 0.65);
          spawnFx(target.level, 'WITCH', target.x, Number(target.y) + 1.0, target.z, 6, 0.35, 0.4, 0.35, 0.02);
        } else if (amount >= 6.0 && !dmgLow.includes('thorns')) {
          let hpRatio = Number(target.health) / Math.max(20.0, Number(target.maxHealth) || 20.0);
          if (hpRatio <= 0.70 && (!_enchNullBarrierCd[tuid] || (now - _enchNullBarrierCd[tuid]) >= 280)) {
            _enchNullBarrierCd[tuid] = now;
            _enchNullBarrierUntil[tuid] = now + 80;
            target.potionEffects.add('minecraft:absorption', 90, nbLvl >= 2 ? 1 : 0);
            let rNb = getPlayerLookRay(target);
            let hNb = Math.sqrt(rNb.lx * rNb.lx + rNb.lz * rNb.lz) || 1.0;
            let side = Math.random() < 0.5 ? 1.0 : -1.0;
            let sx = Number(target.x) + (-rNb.lz / hNb) * 4.0 * side;
            let sy = Number(target.y) + 0.2;
            let sz = Number(target.z) + (rNb.lx / hNb) * 4.0 * side;
            spawnHelixFx(target.level, 'WITCH', 'END_ROD', target.x, Number(target.y) + 0.2, target.z, 1.3, 2.5, 18);
            if (target.vehicle == null && isSafeBlinkSpot(target.level, sx, sy, sz)) {
              try {
                target.fallDistance = 0.0;
                if (typeof target.teleportTo === 'function') target.teleportTo(sx, sy, sz);
                else setProjPosSafe(target, sx, sy, sz);
              } catch (ex) {}
              spawnHelixFx(target.level, 'REVERSE_PORTAL', 'WITCH', sx, sy, sz, 1.1, 2.2, 14);
            }
            if (anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== tuid) {
              anyAtt.potionEffects.add('minecraft:darkness', 50, 0);
              if (anyAtt.isPlayer()) {
                _empJammedUntil[String(anyAtt.uuid)] = now + 60;
                delete _seekerScopeLocks[String(anyAtt.uuid)];
              }
            }
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.enchantment_table.use', 0.95, 1.35);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.enderman.teleport', 0.75, 1.4);
            enchProcMsg(target, `§5[Null Phase-Parry ${nbLvl}] Negated Hit + Sidestepped + Blinded Attacker!`, 18);
            event.setCanceled(true);
            return;
          }
        }
      }

      if (dmgLow.includes('explosion') || dmgLow.includes('shrapnel') || dmgLow.includes('firework')) {
        let bdLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:blast_deflector');
        if (bdLvl > 0) {
          amount *= (1.0 - bdLvl * 0.12);
          target.potionEffects.add('minecraft:speed', 40, 0);
          spawnFx(target.level, 'CLOUD', target.x, Number(target.y) + 0.5, target.z, 8, 0.4, 0.2, 0.4, 0.06);
        }
      }

      let cwLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:celestial_ward');
      if (cwLvl > 0 && (isPvpHit || isBossAtt)) {
        amount *= (cwLvl >= 2 ? 0.80 : 0.88);
        if (amount >= 6.0 && (!_enchCelestialCd[tuid] || (now - _enchCelestialCd[tuid]) >= 280)) {
          _enchCelestialCd[tuid] = now;
          target.potionEffects.add('minecraft:absorption', 160, cwLvl >= 2 ? 2 : 1);
          spawnRingFx(target.level, 'END_ROD', target.x, Number(target.y) + 1.1, target.z, 1.5, 16, 0.04);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.amethyst_cluster.break', 0.8, 1.2);
          enchProcMsg(target, `§b[Celestial Ward ${cwLvl}] Burst Shielded!`, 30);
        }
      }

      // Culinarian Boss Relic: Hearthfire Baste (Boss DR while nourished)
      let hbDefLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:hearthfire_baste');
      if (hbDefLvl > 0 && isBossAtt && (enchHasEffect(target, 'minecraft:absorption') || enchHasEffect(target, 'minecraft:regeneration'))) {
        amount *= (hbDefLvl >= 2 ? 0.78 : 0.86);
        spawnFx(target.level, 'FLAME', target.x, Number(target.y) + 0.9, target.z, 6, 0.35, 0.35, 0.35, 0.03);
      }

      // Vanguard Boss Relic: Bulwark Nova on heavy hit <= 65% HP
      let bnLvl = Math.max(getArmorSlotEnch(target, 'chest', 'rpg_pack:bulwark_nova'), getHeldMaxEnch(target, 'rpg_pack:bulwark_nova'));
      if (bnLvl > 0 && amount >= 5.0) {
        let hpRatio = Number(target.health) / Math.max(20.0, Number(target.maxHealth) || 20.0);
        if (hpRatio <= 0.65 && (!_enchBulwarkCd[tuid] || (now - _enchBulwarkCd[tuid]) >= 160)) {
          _enchBulwarkCd[tuid] = now;
          target.potionEffects.add('minecraft:absorption', 140, bnLvl >= 2 ? 2 : 1);
          target.potionEffects.add('minecraft:resistance', 100, 0);
          enchSplashBurst(target, target, 4.8, bnLvl >= 2 ? 20.0 : 12.0, 'minecraft:slowness', 80, 1, 0.85, 10, 'CLOUD', null, null, 'tank');
          spawnRingFx(target.level, 'CLOUD', target.x, Number(target.y) + 0.6, target.z, 4.0, 22, 0.08);
          spawnFx(target.level, 'EXPLOSION', target.x, Number(target.y) + 1.0, target.z, 4, 0.6, 0.3, 0.6, 0.05);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.generic.explode', 0.55, 1.4);
          enchProcMsg(target, `§6[Bulwark Nova ${bnLvl}] Shockwave Repulse!`, 25);
        }
      }

      // Vanguard Boss Relic: Aegis Mirror on incoming hit
      let amHitLvl = Math.max(getArmorSlotEnch(target, 'chest', 'rpg_pack:aegis_reflect'), getHeldMaxEnch(target, 'rpg_pack:aegis_reflect'));
      if (amHitLvl > 0 && amount >= 4.0 && !dmgLow.includes('thorns') && anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== tuid) {
        if (!_enchAegisMirrorCd[tuid] || (now - _enchAegisMirrorCd[tuid]) >= 120) {
          _enchAegisMirrorCd[tuid] = now;
          target.potionEffects.add('minecraft:absorption', 100, amHitLvl >= 2 ? 1 : 0);
          target.potionEffects.add('minecraft:resistance', 50, 0);
          let refRate = amHitLvl >= 2 ? 0.58 : 0.40;
          let ref = anyAtt.isPlayer() ? Math.min(amount * refRate, amHitLvl >= 2 ? 24.0 : 15.0) : Math.min(amount * refRate, 85.0);
          if (ref >= 1.0) {
            RpgBridge.inSplashBurst = true;
            try {
              let ds = target.damageSources().thorns(target);
              if (typeof anyAtt.hurt === 'function') anyAtt.hurt(ds, ref);
              else anyAtt.attack(ds, ref);
            } catch (ex) {} finally {
              RpgBridge.inSplashBurst = false;
            }
            spawnLineFx(target.level, 'END_ROD', target.x, Number(target.y) + 1.1, target.z, anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 10);
            spawnFx(target.level, 'ELECTRIC_SPARK', anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 10, 0.3, 0.3, 0.3, 0.08);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.amethyst_block.chime', 0.9, 1.3);
            enchProcMsg(target, `§e[Aegis Mirror ${amHitLvl}] Reflected ${Math.round(ref)} Dmg!`, 25);
          }
        }
      }

      // Warrior S+ APEX: Warlord's Crown (Helmet) — Taking damage also charges Bloodlust stacks!
      let wcDefLvl = getArmorSlotEnch(target, 'head', 'rpg_pack:warlords_crown');
      if (wcDefLvl > 0 && amount >= 3.0) {
        let blD = _enchBloodlustState[tuid];
        if (blD && (now - blD.tick) <= 100) { blD.stacks = Math.min(5, blD.stacks + 1); blD.tick = now; }
        else { blD = { stacks: 1, tick: now }; }
        _enchBloodlustState[tuid] = blD;
        if (blD.stacks >= 5 && (!_enchBloodlustCleanseCd[tuid] || (now - _enchBloodlustCleanseCd[tuid]) >= 160)) {
          _enchBloodlustCleanseCd[tuid] = now;
          removeMobEffectSafe(target, 'minecraft:slowness');
          removeMobEffectSafe(target, 'minecraft:weakness');
          removeMobEffectSafe(target, 'minecraft:darkness');
          removeMobEffectSafe(target, 'minecraft:nausea');
          target.potionEffects.add('minecraft:speed', 80, 1);
          spawnHelixFx(target.level, 'DAMAGE_INDICATOR', 'FLAME', target.x, Number(target.y) + 0.3, target.z, 1.4, 2.5, 18);
          enchProcMsg(target, `§4[WARLORD'S CROWN ${wcDefLvl}] UNSTOPPABLE BLOODLUST (CC Cleansed + Max Stacks)!`, 18);
        }
      }

      // Gunslinger S+ APEX: Kevlar Reactive Rig (Chestplate) — Heavy hit >=6 deploys 4s Reactive Flak Plate (-25%/-38% DR) + 6m Shrapnel Blast!
      let kevLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:kevlar_reactive_rig');
      if (kevLvl > 0) {
        if (_enchKevlarUntil[tuid] && now <= _enchKevlarUntil[tuid]) {
          amount *= (kevLvl >= 2 ? 0.62 : 0.75);
        } else if (amount >= 6.0 && !dmgLow.includes('thorns') && (!_enchKevlarCd[tuid] || (now - _enchKevlarCd[tuid]) >= 220)) {
          _enchKevlarCd[tuid] = now;
          _enchKevlarUntil[tuid] = now + 80;
          amount *= (kevLvl >= 2 ? 0.62 : 0.75);
          target.potionEffects.add('minecraft:absorption', 110, kevLvl >= 2 ? 2 : 1);
          enchSplashBurst(target, target, 6.0, kevLvl >= 2 ? 30.0 : 18.0, 'minecraft:slowness', 60, 1, 0.90, 8, 'EXPLOSION', null, null, 'ranged');
          spawnShockwaveFx(target.level, 'EXPLOSION', 'FLAME', target.x, Number(target.y) + 0.6, target.z, 5.2);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.generic.explode', 0.70, 1.35);
          enchProcMsg(target, `§b[KEVLAR REACTIVE RIG ${kevLvl}] 4s Flak Plate (-${kevLvl >= 2 ? 38 : 25}% Dmg) + 6m Shrapnel Blast!`, 18);
        }
      }

      // Gunslinger Boss Relic: Ballistic Greaves (Legs) — Active Skirmisher Plating (-14%/-22% close-range dmg <=14m)!
      let bgDefLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:ballistic_greaves');
      if (bgDefLvl > 0 && _enchSkirmishUntil[tuid] && now <= _enchSkirmishUntil[tuid] && anyAtt != null && enchDist(target, anyAtt) <= 14.0) {
        amount *= (bgDefLvl >= 2 ? 0.78 : 0.86);
      }

      // Warrior Boss Relic: Ironblood Parry (Legs) — Heavy hit >=7 while holding melee grants 3s Poise DR + counter!
      let ibLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:ironblood_parry');
      if (ibLvl > 0) {
        if (_enchIronbloodUntil[tuid] && now <= _enchIronbloodUntil[tuid]) {
          amount *= (ibLvl >= 2 ? 0.70 : 0.80);
        } else if (amount >= 7.0 && !dmgLow.includes('thorns')) {
          let mhIb = target.mainHandItem != null ? String(target.mainHandItem.id).toLowerCase() : '';
          let hasMeleeIb = isMeleeWeaponId(mhIb);
          if (hasMeleeIb && (!_enchIronbloodCd[tuid] || (now - _enchIronbloodCd[tuid]) >= 200)) {
            _enchIronbloodCd[tuid] = now;
            _enchIronbloodUntil[tuid] = now + 60;
            _enchIronbloodReady[tuid] = { until: now + 80, lvl: ibLvl };
            amount *= (ibLvl >= 2 ? 0.70 : 0.80);
            spawnRingFx(target.level, 'CRIT', target.x, Number(target.y) + 1.0, target.z, 1.6, 16, 0.06);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:item.shield.block', 0.85, 0.9);
            enchProcMsg(target, `§c[Ironblood Parry ${ibLvl}] 3s Poise DR + Counter Empowered!`, 20);
          }
        }
      }

      // Vanguard S+ APEX: Juggernaut's Wrath (soaking heavy hit >=5 charges Vengeance up to 5!)
      let jwDefLvl = Math.max(getHeldMaxEnch(target, 'rpg_pack:juggernauts_wrath'), getArmorSlotEnch(target, 'chest', 'rpg_pack:juggernauts_wrath'));
      if (jwDefLvl > 0 && amount >= 5.0 && !dmgLow.includes('thorns')) {
        let jSt = Math.min(5, (_enchJuggStacks[tuid] || 0) + 1);
        _enchJuggStacks[tuid] = jSt;
      }

      // Vanguard Boss Relic: Titan's Aegis (Helmet) — Reflects 25%/40% when Aegis Barrier is struck!
      let taLvl = getArmorSlotEnch(target, 'head', 'rpg_pack:titans_aegis');
      if (taLvl > 0 && _enchTitanAegisActive[tuid] && now <= _enchTitanAegisActive[tuid] && amount >= 4.0 && !dmgLow.includes('thorns') && anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== tuid) {
        delete _enchTitanAegisActive[tuid];
        let taRef = anyAtt.isPlayer() ? Math.min(amount * (taLvl >= 2 ? 0.40 : 0.25), 18.0) : Math.min(amount * (taLvl >= 2 ? 0.40 : 0.25), 60.0);
        if (taRef >= 1.0) {
          RpgBridge.inSplashBurst = true;
          try {
            let tads = target.damageSources().thorns(target);
            try { anyAtt.invulnerableTime = 0; } catch (ie) {}
            if (typeof anyAtt.hurt === 'function') anyAtt.hurt(tads, taRef);
            else anyAtt.attack(tads, taRef);
          } catch (ex) {} finally {
            RpgBridge.inSplashBurst = false;
          }
          spawnLineFx(target.level, 'TOTEM_OF_UNDYING', target.x, Number(target.y) + 1.3, target.z, anyAtt.x, Number(anyAtt.y) + 1.0, anyAtt.z, 10);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.amethyst_cluster.break', 0.85, 1.35);
          enchProcMsg(target, `§e[Titan's Aegis ${taLvl}] Barrier Countered ${Math.round(taRef)} Dmg!`, 20);
        }
      }

      // Wizard Boss Relic: Spellwarp Cloak (Legs) — Taking hits <=60% HP splits into Mirage Decoy!
      let swcLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:spellwarp_cloak');
      if (swcLvl > 0 && amount >= 4.0) {
        let hpR = Number(target.health) / Math.max(20.0, Number(target.maxHealth) || 20.0);
        if (hpR <= 0.60 && (!_enchSpellwarpCd[tuid] || (now - _enchSpellwarpCd[tuid]) >= 220)) {
          _enchSpellwarpCd[tuid] = now;
          target.potionEffects.add('minecraft:invisibility', 60, 0);
          target.potionEffects.add('minecraft:speed', 70, 1);
          target.potionEffects.add('minecraft:jump_boost', 70, 1);
          try {
            let swBox = new EnchAABB(Number(target.x) - 4.5, Number(target.y) - 2.0, Number(target.z) - 4.5, Number(target.x) + 4.5, Number(target.y) + 3.0, Number(target.z) + 4.5);
            let swList = target.level.getEntitiesOfClass(EnchLivingEntity, swBox);
            for (let si = 0; si < swList.size(); si++) {
              let se = swList.get(si);
              if (se != null && se.isAlive() && String(se.uuid) !== tuid && !(se.isPlayer() && enchAreTeammates(target, se))) {
                se.potionEffects.add('minecraft:nausea', 65, 0);
                se.potionEffects.add('minecraft:weakness', 65, 0);
              }
            }
          } catch (ex) {}
          spawnHelixFx(target.level, 'REVERSE_PORTAL', 'SMOKE', target.x, Number(target.y) + 0.2, target.z, 1.6, 2.5, 18);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.illusioner.mirror_move', 0.85, 1.15);
          enchProcMsg(target, `§d[Spellwarp Cloak ${swcLvl}] Mirage Decoy + Confounding Fog!`, 20);
        }
      }

      // [v24.21 BUFFED] Archer Boss Relic: Zephyr Mantle (Chest) — -30%/-40% close-range dmg + blasts attacker back + real smooth backward vault!
      let zmLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:zephyr_mantle');
      if (zmLvl > 0 && amount >= 2.5 && anyAtt != null && anyAtt.isLiving() && String(anyAtt.uuid) !== tuid) {
        let dZm = enchDist(target, anyAtt);
        if (dZm <= 8.5 && (!_enchZephyrCd[tuid] || (now - _enchZephyrCd[tuid]) >= 160)) {
          _enchZephyrCd[tuid] = now;
          amount *= (zmLvl >= 2 ? 0.60 : 0.70);
          pushEntityOutward(target, anyAtt, zmLvl >= 2 ? 1.65 : 1.35);
          anyAtt.potionEffects.add('minecraft:slowness', 70, 2);
          let dxZ = Number(target.x) - Number(anyAtt.x), dzZ = Number(target.z) - Number(anyAtt.z);
          let lenZ = Math.sqrt(dxZ * dxZ + dzZ * dzZ);
          if (lenZ < 0.05) {
            let rZm = getPlayerLookRay(target);
            dxZ = -rZm.lx; dzZ = -rZm.lz;
            lenZ = Math.sqrt(dxZ * dxZ + dzZ * dzZ) || 1.0;
          }
          performSmoothDash(target, zmLvl >= 2 ? 9.5 : 7.0, 1.5, 4, {
            dirX: dxZ / lenZ, dirZ: dzZ / lenZ,
            p1: 'GUST', p2: 'END_ROD'
          });
          target.potionEffects.add('minecraft:speed', 80, 1);
          target.potionEffects.add('minecraft:resistance', 50, 0);
          target.potionEffects.add('minecraft:absorption', 100, zmLvl >= 2 ? 2 : 1);
          spawnExpandingShockwaveFx(target.level, 'GUST', 'END_ROD', target.x, Number(target.y) + 0.7, target.z, 4.2, true);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.breeze.shoot', 0.95, 1.2);
          enchProcMsg(target, `§a[ZEPHYR MANTLE ${zmLvl}] -${zmLvl >= 2 ? 40 : 30}% Dmg + Gale Repulse Vault!`, 20);
        }
      }

      // Culinarian Boss Relic: Chef's Resolve (Helmet) — Nourished emergency heal on heavy hit (>=8) to self or ally within 24m!
      if (amount >= 8.0) {
        let plsCr = target.level.players;
        for (let ci = 0; ci < plsCr.size(); ci++) {
          let chef = plsCr.get(ci);
          if (chef == null || !chef.isAlive()) continue;
          if (!enchAreTeammates(target, chef) || enchDist(target, chef) > 24.0) continue;
          let crLvl = getArmorSlotEnch(chef, 'head', 'rpg_pack:chefs_resolve');
          if (crLvl <= 0) continue;
          if (!(enchHasEffect(chef, 'minecraft:absorption') || enchHasEffect(chef, 'minecraft:regeneration'))) continue;
          let cuid = String(chef.uuid);
          if (!_enchChefsResolveCd[cuid] || (now - _enchChefsResolveCd[cuid]) >= 240) {
            _enchChefsResolveCd[cuid] = now;
            try {
              target.persistentData.putString('rpg_last_healer_uuid', cuid);
              target.persistentData.putLong('rpg_last_healer_tick', now);
              target.heal(crLvl >= 2 ? 7.0 : 4.0);
            } catch (he) {}
            target.potionEffects.add('minecraft:resistance', 65, 0);
            spawnRingFx(target.level, 'HEART', target.x, Number(target.y) + 1.1, target.z, 1.5, 14, 0.05);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.amethyst_block.chime', 0.75, 1.45);
            enchProcMsg(chef, `§e[Chef's Resolve ${crLvl}] Emergency Healed ${String(chef.uuid) === tuid ? 'Self' : 'Squadmate'}!`, 20);
            break;
          }
        }
      }

      // Artificer Boss Relic: Overdrive Chassis (Legs) — Massive 6.5m Fortress Blast while Seated in Mech, compact pulse On-Foot!
      let ocLegsLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:overdrive_chassis');
      if (ocLegsLvl > 0 && amount >= 5.0) {
        if (hasArtificerSetup(target)) {
          let isSeatedOc = target.vehicle != null;
          let ocCdTicks = isSeatedOc ? 140 : 200;
          if (!_enchOverdriveCd[tuid] || (now - _enchOverdriveCd[tuid]) >= ocCdTicks) {
            _enchOverdriveCd[tuid] = now;
            if (isSeatedOc) {
              target.potionEffects.add('minecraft:absorption', 140, ocLegsLvl >= 2 ? 3 : 2);
              target.potionEffects.add('minecraft:resistance', 80, 0);
              enchSplashBurst(target, target, 6.5, ocLegsLvl >= 2 ? 42.0 : 26.0, 'minecraft:slowness', 90, 2, 1.15, 10, 'ELECTRIC_SPARK', null, null, 'tech');
              spawnShockwaveFx(target.level, 'FLAME', 'ELECTRIC_SPARK', target.x, Number(target.y) + 0.6, target.z, 6.2);
              enchProcMsg(target, `§6[MECH OVERDRIVE CHASSIS ${ocLegsLvl}] 6.5m Titan Shockwave + Abs ${ocLegsLvl >= 2 ? 'IV' : 'III'}!`, 20);
            } else {
              target.potionEffects.add('minecraft:absorption', 100, 1);
              target.potionEffects.add('minecraft:speed', 90, 1);
              enchSplashBurst(target, target, 4.2, ocLegsLvl >= 2 ? 20.0 : 12.0, 'minecraft:slowness', 65, 1, 0.70, 6, 'ELECTRIC_SPARK', null, null, 'tech');
              spawnRingFx(target.level, 'FLAME', target.x, Number(target.y) + 0.6, target.z, 3.0, 18, 0.06);
              enchProcMsg(target, `§6[Overdrive Chassis ${ocLegsLvl}] Field Pulse!`, 25);
            }
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.piston.extend', 0.85, 0.8);
          }
        }
      }
    }

    if (attacker == null) {
      if (target.isPlayer()) {
        amount = applyBloodPactGuard(target, amount, now);
        if (amount < 0.0) { event.setCanceled(true); return; }
      } else {
        amount = applyFinalBossSoftCap(target, amount, 'env', now);
      }
      event.setAmount(amount);
      return;
    }

    let auid = String(attacker.uuid);
    let prevAttackTick = _enchLastAttackTick[auid] || 0;
    _enchLastAttackTick[auid] = now;
    // [v24.7] Artificer Tesla Coil Target Lock: hitting any non-teammate marks them for 10s (200 ticks)!
    if (!dmgLow.includes('thorns') && !isSplashCleaveHit && String(target.uuid) !== auid && !(target.isPlayer() && enchAreTeammates(attacker, target))) {
      let tcMarkLvl = getArmorSlotEnch(attacker, 'head', 'rpg_pack:tesla_coil');
      if (tcMarkLvl > 0) {
        if (!_teslaMarkedTargets[auid]) _teslaMarkedTargets[auid] = {};
        _teslaMarkedTargets[auid][String(target.uuid)] = { ent: target, expireTick: now + 200 };
      }
    }
    let isHexSilenced = _hexSilencedUntil[auid] && now <= _hexSilencedUntil[auid];

    // [v23.1] ARTIFICER 60% MECH/CANNON / 40% ON-FOOT HYBRID ENGINE
    let isArtMechHit = isMechOrCreateAttack(attacker, isMechPilotFallback, dmgLow);

    // Artificer Boss Relic: Kinetic Overclock (Chest) — +28%/+42% in Mech/Cannon/Create Tech vs +8%/+14% generic on-foot!
    let koChestLvl = getArmorSlotEnch(attacker, 'chest', 'rpg_pack:kinetic_overclock');
    if (koChestLvl > 0) {
      if (isArtMechHit) {
        amount *= (koChestLvl >= 2 ? 1.42 : 1.28);
        spawnFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 1.0, target.z, 8, 0.35, 0.35, 0.35, 0.09);
      } else if (hasArtificerSetup(attacker)) {
        amount *= (koChestLvl >= 2 ? 1.14 : 1.08);
        spawnFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 1.0, target.z, 4, 0.25, 0.25, 0.25, 0.06);
      }
    }

    // Artificer Boss Relic: Siege Capacitor (Boots) — Mech/Cannon: 3rd hit (+42%/+60%, 5.5m) | On-Foot: 5th hit (+20%/+30%, 4.0m)!
    let scBootsLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'feet', 'rpg_pack:siege_capacitor') : 0;
    if (scBootsLvl > 0 && !dmgLow.includes('thorns')) {
      let scCad = isArtMechHit ? 3 : 5;
      let scCnt = (_enchSiegeCapCount[auid] || 0) + 1;
      if (scCnt >= scCad) {
        _enchSiegeCapCount[auid] = 0;
        let bonusMult = isArtMechHit ? (scBootsLvl >= 2 ? 1.60 : 1.42) : (scBootsLvl >= 2 ? 1.30 : 1.20);
        let scRad = isArtMechHit ? 5.5 : 4.0;
        amount *= bonusMult;
        enchSplashBurst(attacker, target, scRad, amount * (isArtMechHit ? 0.50 : 0.35), 'minecraft:slowness', 65, 1, isArtMechHit ? 0.95 : 0.65, 8, 'FLAME');
        spawnPillarFx(target.level, 'FLAME', target.x, Number(target.y) + 0.5, target.z, isArtMechHit ? 9.5 : 6.0, 12);
        spawnRingFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 0.7, target.z, scRad, 22, 0.09);
        spawnFx(target.level, 'EXPLOSION', target.x, Number(target.y) + 1.0, target.z, 4, 0.5, 0.3, 0.5, 0.05);
        playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.generic.explode', 0.70, 1.2);
        enchProcMsg(attacker, `§6[${isArtMechHit ? 'MECH ' : ''}Orbital Siege ${scBootsLvl}] +${Math.round((bonusMult - 1.0) * 100)}% Artillery Shell!`, 18);
      } else {
        _enchSiegeCapCount[auid] = scCnt;
      }
    }

    // Artificer S+ APEX Boss Relic: Clockwork Overdrive (Chest/Backtank) — Mech: 4th hit 7s +35%/+52% Res II | Foot: 6th hit 5s +15%/+24%!
    let cwArtLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'chest', 'rpg_pack:clockwork_overdrive') : 0;
    if (cwArtLvl > 0 && !dmgLow.includes('thorns') && (isArtMechHit || hasArtificerSetup(attacker))) {
      if (_enchClockworkUntil[auid] && now <= _enchClockworkUntil[auid]) {
        amount *= isArtMechHit ? (cwArtLvl >= 2 ? 1.52 : 1.35) : (cwArtLvl >= 2 ? 1.24 : 1.15);
        spawnFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 1.0, target.z, 6, 0.3, 0.3, 0.3, 0.08);
      } else {
        let cwCad = isArtMechHit ? 4 : 6;
        let cwCdTicks = isArtMechHit ? 240 : 320;
        let cwCnt = (_enchClockworkCount[auid] || 0) + 1;
        if (cwCnt >= cwCad && (!_enchClockworkCd[auid] || (now - _enchClockworkCd[auid]) >= cwCdTicks)) {
          _enchClockworkCount[auid] = 0;
          _enchClockworkCd[auid] = now;
          let durCw = isArtMechHit ? 140 : 100;
          _enchClockworkUntil[auid] = now + durCw;
          let cwMult = isArtMechHit ? (cwArtLvl >= 2 ? 1.52 : 1.35) : (cwArtLvl >= 2 ? 1.24 : 1.15);
          amount *= cwMult;
          attacker.potionEffects.add('minecraft:speed', durCw, 1);
          attacker.potionEffects.add('minecraft:haste', durCw, 1);
          attacker.potionEffects.add('minecraft:resistance', durCw, isArtMechHit ? 1 : 0);
          enchSplashBurst(attacker, attacker, isArtMechHit ? 20.0 : 12.0, isArtMechHit ? (cwArtLvl >= 2 ? 42.0 : 28.0) : (cwArtLvl >= 2 ? 22.0 : 14.0), 'minecraft:glowing', 80, 0, 0.0, isArtMechHit ? 4 : 2, 'ELECTRIC_SPARK', null, null, 'tech');
          spawnHelixFx(attacker.level, 'ELECTRIC_SPARK', 'END_ROD', attacker.x, Number(attacker.y) + 0.2, attacker.z, isArtMechHit ? 2.0 : 1.4, 3.0, 20);
          playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:block.beacon.activate', 0.85, 1.4);
          enchProcMsg(attacker, `§6[${isArtMechHit ? 'TITAN ' : 'FIELD '}OVERDRIVE ${cwArtLvl}] ${isArtMechHit ? '7s' : '5s'} Hyper-Mode (+${Math.round((cwMult - 1.0) * 100)}% Dmg)!`, 18);
        } else if (cwCnt < cwCad) _enchClockworkCount[auid] = cwCnt;
      }
    }

    // Artificer S+ APEX Boss Relic: Aether Railcannon (Helmet) — Mech: 3rd hit 32m (70/110 PvE) | Foot: 5th hit 18m (35/55 PvE)!
    let arLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:aether_railcannon') : 0;
    if (arLvl > 0 && !dmgLow.includes('thorns') && (isArtMechHit || hasArtificerSetup(attacker))) {
      let arCad = isArtMechHit ? 3 : 5;
      let arCdTicks = isArtMechHit ? 160 : 240;
      let arCnt = (_enchAetherRailCount[auid] || 0) + 1;
      if (arCnt >= arCad && (!_enchAetherRailCd[auid] || (now - _enchAetherRailCd[auid]) >= arCdTicks)) {
        _enchAetherRailCount[auid] = 0;
        _enchAetherRailCd[auid] = now;
        let arLen = isArtMechHit ? 32.0 : 18.0;
        let rayA = getPlayerLookRay(attacker);
        let ax2 = rayA.ox + rayA.lx * arLen, ay2 = rayA.oy + rayA.ly * arLen, az2 = rayA.oz + rayA.lz * arLen;
        drawHitscanBeamFx(attacker.level, rayA.ox + rayA.lx, rayA.oy - 0.1, rayA.oz + rayA.lz, ax2, ay2, az2, 'ELECTRIC_SPARK', 'SONIC_BOOM');
        spawnShockwaveFx(target.level, 'ELECTRIC_SPARK', 'END_ROD', target.x, Number(target.y) + 0.8, target.z, isArtMechHit ? 4.8 : 3.2);
        playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:entity.warden.sonic_boom', 0.85, 1.35);
        try {
          let aBox = new EnchAABB(
            Math.min(rayA.ox, ax2) - 2.4, Math.min(rayA.oy, ay2) - 2.4, Math.min(rayA.oz, az2) - 2.4,
            Math.max(rayA.ox, ax2) + 2.4, Math.max(rayA.oy, ay2) + 2.4, Math.max(rayA.oz, az2) + 2.4
          );
          let aList = attacker.level.getEntitiesOfClass(EnchLivingEntity, aBox);
          let beamHits = 0;
          RpgBridge.inSplashBurst = true;
          try {
            let ads = attacker.level.damageSources().indirectMagic(attacker, attacker);
            for (let ai = 0; ai < aList.size(); ai++) {
              let ae = aList.get(ai);
              if (ae == null || !ae.isAlive() || String(ae.uuid) === auid) continue;
              if (ae.isPlayer() && enchAreTeammates(attacker, ae)) continue;
              let atid = String(ae.type).toLowerCase();
              if (atid.includes('villager') || atid.includes('iron_golem') || atid.includes('armor_stand')) continue;
              let dx = Number(ae.x) - rayA.ox, dy = (Number(ae.y) + getEntityHeightSafe(ae) * 0.5) - rayA.oy, dz = Number(ae.z) - rayA.oz;
              let pt = dx * rayA.lx + dy * rayA.ly + dz * rayA.lz;
              if (pt < 1.2 || pt > (arLen + 0.5)) continue;
              let px = rayA.ox + rayA.lx * pt - Number(ae.x), py = rayA.oy + rayA.ly * pt - (Number(ae.y) + getEntityHeightSafe(ae) * 0.5), pz = rayA.oz + rayA.lz * pt - Number(ae.z);
              if ((px * px + py * py + pz * pz) <= 4.2) {
                let arSc = getRelicPowerScale(attacker, 'tech', ae.isPlayer());
                let aDmg = (isArtMechHit
                  ? (ae.isPlayer() ? (arLvl >= 2 ? 24.0 : 16.0) : (arLvl >= 2 ? 110.0 : 70.0))
                  : (ae.isPlayer() ? (arLvl >= 2 ? 17.0 : 11.0) : (arLvl >= 2 ? 55.0 : 35.0))) * arSc;
                try { ae.invulnerableTime = 0; } catch (ie) {}
                if (typeof ae.hurt === 'function') ae.hurt(ads, aDmg);
                else ae.attack(ads, aDmg);
                ae.potionEffects.add('minecraft:glowing', 85, 0);
                ae.potionEffects.add('minecraft:slowness', 65, 1);
                beamHits++;
              }
            }
          } finally {
            RpgBridge.inSplashBurst = false;
          }
          enchProcMsg(attacker, `§b[${isArtMechHit ? 'MECH ' : ''}AETHER RAILCANNON ${arLvl}] Pierced ${beamHits} Foe(s) (${Math.round(arLen)}m)!`, 15);
        } catch (ex) {}
      } else if (arCnt < arCad) _enchAetherRailCount[auid] = arCnt;
    }

    // [v24.19] Artificer S+ APEX: Orbital Laser Auto-Call (every 5th/4th attack drops an Orbital Strike directly on your target — 12s CD!)
    let olHitLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:orbital_laser') : 0;
    if (olHitLvl > 0 && !dmgLow.includes('thorns') && !isSplashCleaveHit && (isArtMechHit || hasArtificerSetup(attacker))) {
      if (!_enchOrbitalHitTick[auid] || (now - _enchOrbitalHitTick[auid]) >= 3) {
        _enchOrbitalHitTick[auid] = now;
        let olCnt = (_enchOrbitalHitCount[auid] || 0) + 1;
        let olCad = olHitLvl >= 2 ? 4 : 5;
        if (olCnt >= olCad && (!_enchOrbitalLaserCd[auid] || (now - _enchOrbitalLaserCd[auid]) >= 240)) {
          _enchOrbitalHitCount[auid] = 0;
          callOrbitalStrikeAt(attacker, now, Number(target.x), Number(target.y), Number(target.z), olHitLvl, isArtMechHit);
        } else if (olCnt < olCad) {
          _enchOrbitalHitCount[auid] = olCnt;
        }
      }
    }

    // Artificer Boss Relic: Magnetic Snare (Legs) — 7m Anchor in Mech/Create vs 5m On-Foot!
    let msArtLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'legs', 'rpg_pack:magnetic_snare') : 0;
    if (msArtLvl > 0 && !dmgLow.includes('thorns') && (isArtMechHit || hasArtificerSetup(attacker))) {
      let mCnt = (_enchMagSnareCount[auid] || 0) + 1;
      if (mCnt >= 4 && (!_enchMagSnareCd[auid] || (now - _enchMagSnareCd[auid]) >= 180)) {
        _enchMagSnareCount[auid] = 0;
        _enchMagSnareCd[auid] = now;
        let snareR = isArtMechHit ? 7.0 : 5.0;
        let mxM = Number(target.x), myM = Number(target.y), mzM = Number(target.z);
        try {
          let mBox = new EnchAABB(mxM - snareR, myM - 3.5, mzM - snareR, mxM + snareR, myM + 4.5, mzM + snareR);
          let mList = target.level.getEntitiesOfClass(EnchLivingEntity, mBox);
          for (let mi = 0; mi < mList.size(); mi++) {
            let me = mList.get(mi);
            if (me == null || !me.isAlive() || String(me.uuid) === auid) continue;
            if (me.isPlayer() && enchAreTeammates(attacker, me)) continue;
            let md = enchDist(target, me);
            if (md > 0.6 && md <= snareR) {
              launchEntityVelocity(me, ((mxM - Number(me.x)) / md) * (isArtMechHit ? 1.10 : 0.85), -0.60, ((mzM - Number(me.z)) / md) * (isArtMechHit ? 1.10 : 0.85));
            }
            me.potionEffects.add('minecraft:slowness', 55, 2);
            if (me.isPlayer()) _empJammedUntil[String(me.uuid)] = now + 60;
          }
        } catch (ex) {}
        spawnVortexImplosionFx(target.level, 'ELECTRIC_SPARK', 'PORTAL', mxM, myM + 0.4, mzM, snareR);
        playFxSound(target.level, mxM, myM, mzM, 'minecraft:block.beacon.deactivate', 0.80, 1.3);
        enchProcMsg(attacker, `§3[${isArtMechHit ? 'MECH ' : ''}Magnetic Snare ${msArtLvl}] ${snareR.toFixed(0)}m Electromagnetic Anchor!`, 18);
      } else if (mCnt < 4) _enchMagSnareCount[auid] = mCnt;
    }

    // Culinarian Boss Relic: Hearthfire Baste (Legs) — +16%/+26% dmg while nourished
    let hbOffLvl = getArmorSlotEnch(attacker, 'legs', 'rpg_pack:hearthfire_baste');
    if (hbOffLvl > 0 && (enchHasEffect(attacker, 'minecraft:absorption') || enchHasEffect(attacker, 'minecraft:regeneration'))) {
      amount *= (hbOffLvl >= 2 ? 1.26 : 1.16);
      spawnFx(target.level, 'FLAME', target.x, Number(target.y) + 1.0, target.z, 5, 0.28, 0.28, 0.28, 0.04);
    }

    if (!dmgLow.includes('thorns') && !isMechPilotFallback && !isSplashCleaveHit) {
      let bonusPct = 0.0, dist = enchDist(attacker, target);
      let mhId = attacker.mainHandItem != null ? String(attacker.mainHandItem.id) : '';
      let ohId = attacker.offHandItem != null ? String(attacker.offHandItem.id) : '';
      let mhLow07 = mhId.toLowerCase(), ohLow07 = ohId.toLowerCase();
      let holdingCataclysmGun07 = mhLow07 === 'cataclysm:laser_gatling' || ohLow07 === 'cataclysm:laser_gatling' ||
        mhLow07.includes('assault_shoulder_weapon') || ohLow07.includes('assault_shoulder_weapon');
      let holdingGun = mhLow07.startsWith('scguns:') || ohLow07.startsWith('scguns:') ||
        mhLow07 === 'reliquary:handgun' || ohLow07 === 'reliquary:handgun' || holdingCataclysmGun07;
      let mhIsMelee07 = isMeleeWeaponId(mhLow07);
      let holdingRainfall07 = mhLow07 === 'celestisynth:rainfall_serenity' || (!mhIsMelee07 && ohLow07 === 'celestisynth:rainfall_serenity');
      let holdingCataclysmBow07 = mhLow07 === 'cataclysm:cursed_bow' || mhLow07 === 'cataclysm:wrath_of_the_desert' ||
        (!mhIsMelee07 && (ohLow07 === 'cataclysm:cursed_bow' || ohLow07 === 'cataclysm:wrath_of_the_desert'));

      let isDotOrEnvSrc = dmgLow.includes('explosion') || dmgLow.includes('fire') || dmgLow.includes('burn') ||
        dmgLow.includes('wither') || dmgLow.includes('poison') || dmgLow.includes('fall') ||
        dmgLow.includes('lava') || dmgLow.includes('drown') || dmgLow.includes('cramming') ||
        dmgLow.includes('starve') || dmgLow.includes('chromeware');

      let isTrueMagicMod07 = dmgLow.includes('irons_spellbooks') || dmgLow.includes('cataclysm_spellbooks') ||
        dmgLow.includes('gtbcs_') || dmgLow.includes('iss_magicfromtheeast') ||
        dmgLow.includes('somakespells') || dmgLow.includes('aero_additions') ||
        dmgLow.includes('paladins') || dmgLow.includes('holy') || dmgLow.includes('radiant') ||
        immLow.startsWith('irons_spellbooks:') || immLow.startsWith('cataclysm_spellbooks:') ||
        immLow.startsWith('gtbcs_geomancy_plus:') || immLow.startsWith('iss_magicfromtheeast:') ||
        immLow.startsWith('somakespells:') || immLow.startsWith('aero_additions:');
      let isCelestiSrc07 = dmgLow.includes('celestisynth') || immLow.startsWith('celestisynth:');
      let isCataEnt07 = (immLow.startsWith('cataclysm:') || dmgLow.includes('cataclysm')) && !isTrueMagicMod07;
      let isCataGunShot07 = holdingCataclysmGun07 && !isTrueMagicMod07 && !dmgLow.includes('player') &&
        (isCataEnt07 || dmgLow.includes('laser') || dmgLow.includes('explosion') || dmgLow.includes('magic') || dmgLow.includes('wither') || dmgLow.includes('void'));

      let isSpellSrc = !isCelestiSrc07 && !isCataGunShot07 && !(holdingCataclysmBow07 && isCataEnt07) && (dmgLow.includes('spell') || dmgLow.includes('magic') ||
        isTrueMagicMod07 ||
        dmgLow.includes('lightning_magic') || dmgLow.includes('fire_magic') || dmgLow.includes('ice_magic') ||
        dmgLow.includes('blood_magic') || dmgLow.includes('ender_magic') || dmgLow.includes('eldritch_magic') ||
        dmgLow.includes('holy_magic') || dmgLow.includes('nature_magic') || dmgLow.includes('evocation_magic') ||
        dmgLow.includes('spirit') || dmgLow.includes('symmetry') || dmgLow.includes('abyssal') ||
        dmgLow.includes('technomancy') || dmgLow.includes('aqua') || dmgLow.includes('geo') || dmgLow.includes('wind') ||
        immLow.startsWith('spell_engine:'));

      let isHitscanGunHit = false;
      let hitscanPhasedBlocks = 0;
      let hitscanRailCharged = false;
      try {
        let hsT = Number(target.persistentData.getLong('rpg_hitscan_gun_tick')) || 0;
        if (hsT > 0 && hsT === now) {
          isHitscanGunHit = true;
          hitscanPhasedBlocks = Number(target.persistentData.getInt('rpg_hitscan_phased_blocks')) || 0;
          let hrT = Number(target.persistentData.getLong('rpg_hitscan_rail_tick')) || 0;
          if (hrT > 0 && hrT === now) hitscanRailCharged = true;
        }
      } catch (e) {}
      let holdingOrdnance = mhLow07 === 'scguns:dozier_rl' || mhLow07 === 'scguns:bomb_lance' || mhLow07 === 'scguns:rocket_rifle' ||
        mhLow07.includes('assault_shoulder_weapon') || ohLow07 === 'scguns:dozier_rl' || ohLow07 === 'scguns:bomb_lance' || ohLow07.includes('assault_shoulder_weapon');
      let isExplicitGunSrc = isHitscanGunHit || isCataGunShot07 || dmgLow.includes('scguns') || dmgLow.includes('bullet') || immLow.startsWith('scguns:') ||
        immLow.startsWith('reliquary:shot') || (holdingOrdnance && dmgLow.includes('explosion'));
      let isGunProjHit = !isSpellSrc && (isExplicitGunSrc || (!isDotOrEnvSrc && holdingGun && !dmgLow.includes('player')));
      let isHitscanArrowHit = false;
      try { let hat07 = Number(target.persistentData.getLong('rpg_hitscan_arrow_tick')) || 0; if (hat07 > 0 && hat07 === now) { isHitscanArrowHit = true; hitscanPhasedBlocks = Math.max(hitscanPhasedBlocks, Number(target.persistentData.getInt('rpg_hitscan_phased_blocks')) || 0); } } catch (e) {}
      // [v24.26] Recognize Rainfall Serenity (mainhand/offhand Celestisynth skills) & Cataclysm Bow skills as real Bow hits!
      let isArrowProjHit = !isGunProjHit && !isSpellSrc && (isHitscanArrowHit || dmgLow.includes('arrow') ||
        dmgLow.includes('rainfall') || immLow.includes('rainfall') || (holdingRainfall07 && isCelestiSrc07) ||
        (holdingCataclysmBow07 && isCataEnt07) ||
        dmgLow.includes('trident') || immLow.includes('arrow') || immLow.includes('bolt') ||
        immLow.startsWith('too_many_bows:') || immLow.startsWith('archers:') || immLow.startsWith('archers_expansion:'));
      let isRangedHit = isGunProjHit || isArrowProjHit || (!isSpellSrc && (dmgLow.includes('projectile') || dmgLow.includes('reliquary')));
      let isNonMageMeleeSkill07 = !isTrueMagicMod07 && !attacker.tags.contains('oath_mage') && (isMeleeWeaponId(mhLow07) || isMeleeWeaponId(ohLow07));
      let isSpellHit = !isRangedHit && isSpellSrc && !isNonMageMeleeSkill07;
      let isDirectContact = (immediate == null || String(immediate.uuid) === auid) &&
        !dmgLow.includes('thorns') && !isDotOrEnvSrc && !isSpellSrc;
      let isCataMeleeSkill07 = !isRangedHit && !isSpellHit && isCataEnt07 && (isMeleeWeaponId(mhLow07) || isMeleeWeaponId(ohLow07));
      // [v24.26] Recognizes Celestisynth melee skills, Cataclysm melee skills, Swift Strikes / Flurry & all melee weapons!
      let isMeleeHit = !isRangedHit && !isSpellHit && !isDotOrEnvSrc && (dmgLow.includes('player') || dmgLow.includes('mob') || isCelestiSrc07 || isCataMeleeSkill07 || isDirectContact || isMeleeWeaponId(mhLow07));

      let targetHpRatio = Number(target.health) / Math.max(1.0, Number(target.maxHealth) || 20.0);
      let targetIsBoss = !target.isPlayer() && Number(target.maxHealth) >= 150.0;

      let execLvl = getMainHandEnch(attacker, 'rpg_pack:executioner');
      if (execLvl > 0 && targetHpRatio <= 0.40) {
        bonusPct += execLvl * 0.10;
        enchProcMsg(attacker, `§4[Executioner ${execLvl}] +${execLvl * 10}% Execute!`, 35);
      }
      let baneLvl = getHeldMaxEnch(attacker, 'rpg_pack:boss_bane');
      if (baneLvl > 0 && targetIsBoss) {
        let bAdd = baneLvl === 1 ? 0.14 : (baneLvl === 2 ? 0.24 : 0.35);
        bonusPct += bAdd;
        spawnFx(target.level, 'ENCHANTED_HIT', target.x, Number(target.y) + 1.2, target.z, 8, 0.4, 0.4, 0.4, 0.10);
        enchProcMsg(attacker, `§6[Titan Slayer ${baneLvl}] +${Math.round(bAdd * 100)}% Boss Dmg!`, 45);
      }
      let colLvl = getMainHandEnch(attacker, 'rpg_pack:colossus_breaker');
      if (colLvl > 0 && Number(target.maxHealth) > Number(attacker.maxHealth)) {
        bonusPct += colLvl * 0.07;
        enchProcMsg(attacker, `§6[Colossus Breaker ${colLvl}] +${colLvl * 7}% Anti-Titan!`, 40);
      }

      if (isRangedHit) {
        let gunOffRelicLimitOk = true; // [v24.31.2 Note 1]
        if (isGunProjHit && target.isPlayer()) {
          let activeGunOff = countActiveGunOffRelics(attacker);
          if (activeGunOff > 3) { gunOffRelicLimitOk = false; enchProcMsg(attacker, '§c[PvP Relic Cap] Max 3 offensive gun relics active in PvP (found ' + activeGunOff + ')!', 35); }
        }
        let isGunRelicSilenced = isHexSilenced || (isGunProjHit && !gunOffRelicLimitOk);
        let baLvl = getHeldMaxEnch(attacker, 'rpg_pack:ballistic_accelerator');
        if (baLvl > 0 && dist >= 20.0) bonusPct += baLvl * 0.04;
        let trLvl = getHeldMaxEnch(attacker, 'rpg_pack:tracer_rounds');
        if (trLvl > 0) {
          if (enchHasEffect(target, 'minecraft:glowing')) bonusPct += trLvl * 0.06;
          if (dist >= 12.0) target.potionEffects.add('minecraft:glowing', 100, 0);
        }
        let saLvl = getHeldMaxEnch(attacker, 'rpg_pack:steady_aim');
        if (saLvl > 0 && attacker.isCrouching()) {
          bonusPct += saLvl * 0.08;
          enchProcMsg(attacker, `§b[Steady Aim ${saLvl}] +${saLvl * 8}% Crouched Shot!`, 35);
        }
        let silLvl = getHeldMaxEnch(attacker, 'rpg_pack:silencer_baffle');
        if (silLvl > 0 && enchIsBehind(attacker, target)) {
          bonusPct += silLvl * 0.08;
          enchProcMsg(attacker, `§8[Silencer Baffle ${silLvl}] +${silLvl * 8}% Flank Shot!`, 30);
        }
        let gravLvl = getHeldMaxEnch(attacker, 'rpg_pack:gravity_draw');
        if (gravLvl > 0) {
          let onG = true;
          try { if (typeof target.onGround === 'function') onG = target.onGround(); else if (target.onGround !== undefined) onG = Boolean(target.onGround); } catch (e) {}
          if (!onG || Number(target.y) > Number(attacker.y) + 2.0) {
            target.potionEffects.add('minecraft:slowness', 60 + gravLvl * 20, 1);
            launchEntityVelocity(target, 0, -0.65 * gravLvl, 0);
            spawnFx(target.level, 'PORTAL', target.x, Number(target.y) + 1.0, target.z, 12, 0.3, 0.4, 0.3, 0.08);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.anvil.fall', 0.55, 0.7);
            enchProcMsg(attacker, `§3[Gravity Draw ${gravLvl}] Grounded Aerial Target!`, 30);
          }
        }
        let salvoLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_salvo') : 0; // [v24.31.2]
        if (salvoLvl > 0 && (!_enchSalvoTick[auid] || (now - _enchSalvoTick[auid]) >= 3)) {
          _enchSalvoTick[auid] = now;
          let cnt = (_enchSalvoCount[auid] || 0) + 1, cadence = salvoLvl >= 2 ? 3 : 4;
          if (cnt >= cadence) {
            _enchSalvoCount[auid] = 0;
            let salvoAdd = isArrowProjHit ? (salvoLvl >= 2 ? 0.55 : 0.42) : (salvoLvl >= 2 ? 0.45 : 0.35);
            bonusPct += salvoAdd;
            target.potionEffects.add('minecraft:glowing', 100, 0);
            target.potionEffects.add('minecraft:weakness', 100, 1);
            if (isArrowProjHit) {
              try { attacker.heal(salvoLvl >= 2 ? 7.0 : 4.0); } catch (e) {}
              spawnFx(attacker.level, 'HEART', attacker.x, Number(attacker.y) + 1.3, attacker.z, 4, 0.3, 0.25, 0.3, 0.04);
            }
            spawnShockwaveFx(target.level, 'GLOW', 'CRIT', target.x, Number(target.y) + 1.0, target.z, 1.6);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.arrow.hit_player', 0.75, 1.4);
            enchProcMsg(attacker, `§b[Phantom Salvo ${salvoLvl}] +${Math.round(salvoAdd * 100)}%${isArrowProjHit ? ' + Healed' : ''} Burst!`, 20);
          } else _enchSalvoCount[auid] = cnt;
        }
        // [v24.5 REWORK] Apex Railcharge — Every 4th/3rd gun hit unleashes Overcharged Ion-Arc (+35%/+55% + 9m Chain Lightning to 3 foes!)
        let railLvl = !isGunRelicSilenced ? getHeldMaxEnch(attacker, 'rpg_pack:apex_railcharge') : 0; // [v24.31.2]
        if (railLvl > 0 && (!_enchRailTick[auid] || (now - _enchRailTick[auid]) >= 4)) {
          _enchRailTick[auid] = now;
          let rCnt = (_enchRailCount[auid] || 0) + 1;
          let rCad = railLvl >= 2 ? 3 : 4;
          if (rCnt >= rCad) {
            _enchRailCount[auid] = 0;
            let railAdd = railLvl >= 2 ? 0.55 : 0.35;
            bonusPct += railAdd;
            target.potionEffects.add('minecraft:glowing', 100, 0);
            target.potionEffects.add('minecraft:slowness', 60, 1);
            let arcBase = Math.max(railLvl >= 2 ? 36.0 : 22.0, amount * (railLvl >= 2 ? 0.65 : 0.45));
            let arcHits = enchSplashBurst(attacker, target, 9.0, arcBase, 'minecraft:glowing', 80, 0, 0.0, 3, 'ELECTRIC_SPARK', null, null, 'ranged');
            spawnStarburstFx(target.level, 'ELECTRIC_SPARK', 'END_ROD', target.x, Number(target.y) + 1.1, target.z, 3.0);
            spawnFx(target.level, 'SONIC_BOOM', target.x, Number(target.y) + 1.1, target.z, 1, 0.0, 0.0, 0.0, 0.0);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.55, 1.55);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.lightning_bolt.impact', 0.60, 1.6);
            enchProcMsg(attacker, `§b[APEX ION-ARC ${railLvl}] +${Math.round(railAdd * 100)}% + Chained ${arcHits} Foe(s)!`, 15);
          } else _enchRailCount[auid] = rCnt;
        }

        // [v24.21 BUFFED] Archer Boss Relic: Starfall Volley (every 3rd arrow hit -> +45%/+65% + 5.5m Starlight Splash!)
        let alreadyOrbital = false;
        try { let sot = Number(target.persistentData.getLong('rpg_starfall_orbital_tick')) || 0; if (sot > 0 && sot === now) alreadyOrbital = true; } catch (e) {}
        let sfLvl = (isArrowProjHit && !alreadyOrbital && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:starfall_volley') : 0;
        if (sfLvl > 0) {
          let sfc = (_enchStarfallCount[auid] || 0) + 1;
          if (sfc >= 3) {
            _enchStarfallCount[auid] = 0;
            bonusPct += (sfLvl >= 2 ? 0.65 : 0.45);
            target.potionEffects.add('minecraft:glowing', 140, 0);
            target.potionEffects.add('minecraft:slowness', 70, 1);
            let sfSplash = amount * (sfLvl >= 2 ? 0.72 : 0.50);
            enchSplashBurst(attacker, target, 5.5, sfSplash, 'minecraft:glowing', 140, 0, 0.30, 8, 'END_ROD');
            spawnBeaconFx(target.level, 'FIREWORK', 'END_ROD', target.x, Number(target.y) + 0.3, target.z, 4.5, 12.0);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.firework_rocket.blast', 0.85, 1.3);
            enchProcMsg(attacker, `§e[Starfall Volley ${sfLvl}] +${sfLvl >= 2 ? 65 : 45}% Starlight Strike!`, 20);
          } else _enchStarfallCount[auid] = sfc;
        }

        // [v24.21 BUFFED] Archer Boss Relic: Windpiercer (4m-70m Duelist Sweet-Spot + Gale Dash Empowered Arrow!)
        let wpLvl = (isArrowProjHit && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:windpiercer') : 0;
        if (wpLvl > 0 && dist >= 4.0 && dist <= 70.0) {
          let wpAdd = target.isPlayer() ? (wpLvl >= 2 ? 0.36 : 0.24) : (wpLvl >= 2 ? 0.48 : 0.32);
          bonusPct += wpAdd;
          attacker.potionEffects.add('minecraft:speed', 80, 1);
          attacker.potionEffects.add('minecraft:jump_boost', 65, 1);
          if (dist <= 18.0) pushEntityOutward(attacker, target, 0.45);
          spawnShockwaveFx(target.level, 'CLOUD', 'CRIT', target.x, Number(target.y) + 1.0, target.z, 2.0);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.breeze.shoot', 0.75, 1.3);
          enchProcMsg(attacker, `§a[Gale Duelist ${wpLvl}] +${Math.round(wpAdd * 100)}% Sweet-Spot!`, 25);
        }
        if (isArrowProjHit && _enchGaleDashReady[auid]) {
          let gdRec = _enchGaleDashReady[auid];
          delete _enchGaleDashReady[auid];
          if (now <= gdRec.until) {
            let gdAdd = gdRec.lvl >= 2 ? 0.40 : 0.25;
            bonusPct += gdAdd;
            spawnStarburstFx(target.level, 'GUST', 'END_ROD', target.x, Number(target.y) + 1.1, target.z, 2.2);
            enchProcMsg(attacker, `§a[Gale-Empowered Shot ${gdRec.lvl}] +${Math.round(gdAdd * 100)}% Dash Crit!`, 15);
          }
        }

        // [v24.21 BUFFED] Archer Boss Relic: Duelist's Rhythm (8s window, +10%/+15% up to 5x = +50%/+75%!)
        let drLvl = (isArrowProjHit && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:duelist_rhythm') : 0;
        if (drLvl > 0) {
          let tIdR = String(target.uuid);
          let recR = _enchDuelistRhythm[auid];
          if (recR && recR.tid === tIdR && (now - recR.tick) <= 160) {
            recR.stacks = Math.min(5, recR.stacks + 1);
            recR.tick = now;
          } else {
            recR = { tid: tIdR, stacks: 1, tick: now };
          }
          _enchDuelistRhythm[auid] = recR;
          let drAdd = recR.stacks * (drLvl >= 2 ? 0.15 : 0.10);
          bonusPct += drAdd;
          attacker.potionEffects.add('minecraft:speed', 70, recR.stacks >= 4 ? 1 : 0);
          attacker.potionEffects.add('minecraft:haste', 70, recR.stacks >= 4 ? 1 : 0);
          if (recR.stacks >= 2) {
            spawnRingFx(target.level, 'CRIT', target.x, Number(target.y) + 1.0, target.z, 1.0 + recR.stacks * 0.25, 14, 0.04);
            enchProcMsg(attacker, `§e[Duelist Rhythm x${recR.stacks}] +${Math.round(drAdd * 100)}% Focus!`, 18);
          }
        }

        // [v24.21 BUFFED] Archer Boss Relic: Ricochet Feather (Boots) — +40%/+60% Aerial Crit + Resistance I + 3s Fall Immunity + Client-Synced Hop!
        let rfLvl = (isArrowProjHit && !isHexSilenced) ? getArmorSlotEnch(attacker, 'feet', 'rpg_pack:ricochet_feather') : 0;
        if (rfLvl > 0) {
          let attOnG = true;
          try { if (typeof attacker.onGround === 'function') attOnG = attacker.onGround(); else if (attacker.onGround !== undefined) attOnG = Boolean(attacker.onGround); } catch (e) {}
          if (!attOnG) {
            let rfAdd = rfLvl >= 2 ? 0.60 : 0.40;
            bonusPct += rfAdd;
            attacker.potionEffects.add('minecraft:slow_falling', 22, 0);
            attacker.potionEffects.add('minecraft:resistance', 40, 0);
            attacker.potionEffects.add('minecraft:speed', 60, 1);
            _enchFeatherSafeFallUntil[auid] = now + 60;
            let rA = getPlayerLookRay(attacker);
            launchEntityVelocity(attacker, -rA.lx * 0.45, 0.24, -rA.lz * 0.45);
            spawnRingFx(attacker.level, 'GUST', attacker.x, Number(attacker.y) + 0.3, attacker.z, 1.8, 16, 0.06);
            spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.2, target.z, 14, 0.35, 0.35, 0.35, 0.12);
            playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:entity.phantom.flap', 0.80, 1.4);
            enchProcMsg(attacker, `§f[Ricochet Feather ${rfLvl}] +${Math.round(rfAdd * 100)}% Aerial Crit + Safe-Fall!`, 18);
          }
        }

        // [v24.21 BUFFED] Archer S+ APEX: Tempest Barrage (every 3rd hit <=75m, 5.5s CD -> 4/6 Storm-Lightning arrows up to 4 foes in 12m!)
        let tbLvl = (isArrowProjHit && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:tempest_barrage') : 0;
        if (tbLvl > 0 && dist <= 75.0) {
          let tbCnt = (_enchTempestBarrageCount[auid] || 0) + 1;
          if (tbCnt >= 3 && (!_enchTempestBarrageCd[auid] || (now - _enchTempestBarrageCd[auid]) >= 110)) {
            _enchTempestBarrageCount[auid] = 0;
            _enchTempestBarrageCd[auid] = now;
            let volleyCnt = tbLvl >= 2 ? 6 : 4;
            let volleyDmg = Math.max(4.5, amount * (tbLvl >= 2 ? 0.44 : 0.32));
            let lvlRefTb = target.level;
            attacker.potionEffects.add('minecraft:speed', 80, 1);
            spawnStarburstFx(lvlRefTb, 'ELECTRIC_SPARK', 'GUST', target.x, Number(target.y) + 1.2, target.z, 3.8);
            spawnHelixFx(lvlRefTb, 'ELECTRIC_SPARK', 'END_ROD', target.x, Number(target.y) + 0.2, target.z, 2.0, 4.0, 22);
            enchProcMsg(attacker, `§a[TEMPEST BARRAGE ${tbLvl}] Unleashed ${volleyCnt}-Arrow Storm Volley!`, 15);
            for (let vi = 1; vi <= volleyCnt; vi++) {
              ((dlyV) => {
                scheduleV20Task(lvlRefTb, dlyV, () => {
                  if (!isEntityAliveValid(attacker) || !isEntityAliveValid(target)) return;
                  let vBox = new EnchAABB(Number(target.x) - 12.0, Number(target.y) - 4.5, Number(target.z) - 12.0, Number(target.x) + 12.0, Number(target.y) + 4.5, Number(target.z) + 12.0);
                  let vList = lvlRefTb.getEntitiesOfClass(EnchLivingEntity, vBox);
                  let struck = 0;
                  RpgBridge.inSplashBurst = true;
                  try {
                    let vds = lvlRefTb.damageSources().indirectMagic(attacker, attacker);
                    let targetsV = [target];
                    for (let k = 0; k < vList.size() && targetsV.length < 4; k++) {
                      let foe = vList.get(k);
                      if (foe == null || !foe.isAlive() || String(foe.uuid) === auid || String(foe.uuid) === String(target.uuid)) continue;
                      if (foe.isPlayer() && enchAreTeammates(attacker, foe)) continue;
                      let ftid = String(foe.type).toLowerCase();
                      if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
                      targetsV.push(foe);
                    }
                    for (let ti = 0; ti < targetsV.length; ti++) {
                      let vt = targetsV[ti];
                      let vFinal = vt.isPlayer() ? applyPvpProcSoftCap(auid, vt, Math.min(volleyDmg * 0.52, 11.0), lvlRefTb) : Math.min(volleyDmg, 110.0);
                      try { vt.invulnerableTime = 0; } catch (ie) {}
                      if (typeof vt.hurt === 'function') vt.hurt(vds, vFinal);
                      else vt.attack(vds, vFinal);
                      vt.potionEffects.add('minecraft:slowness', 50, 1);
                      vt.potionEffects.add('minecraft:glowing', 80, 0);
                      spawnFx(lvlRefTb, 'ELECTRIC_SPARK', vt.x, Number(vt.y) + 1.1, vt.z, 8, 0.3, 0.4, 0.3, 0.10);
                      struck++;
                    }
                  } finally {
                    RpgBridge.inSplashBurst = false;
                  }
                  if (struck > 0) playFxSound(lvlRefTb, target.x, target.y, target.z, 'minecraft:entity.arrow.hit_player', 0.45, 1.65);
                });
              })(vi * 3);
            }
          } else if (tbCnt < 3) _enchTempestBarrageCount[auid] = tbCnt;
        }

        // [v24.21 BUFFED] Archer S+ APEX: Eclipse Volley (4m-75m vs Glowing, 5.5s CD -> 4/5 Crescent arrows + Strips Absorption & Resistance + Heals 3/5 HP!)
        let evLvl = (isArrowProjHit && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:eclipse_volley') : 0;
        if (evLvl > 0 && dist >= 4.0 && dist <= 75.0 && enchHasEffect(target, 'minecraft:glowing')) {
          if (!_enchEclipseVolleyCd[auid] || (now - _enchEclipseVolleyCd[auid]) >= 110) {
            _enchEclipseVolleyCd[auid] = now;
            removeMobEffectSafe(target, 'minecraft:absorption');
            removeMobEffectSafe(target, 'minecraft:resistance');
            try { attacker.heal(evLvl >= 2 ? 5.0 : 3.0); } catch (eh) {}
            attacker.potionEffects.add('minecraft:speed', 80, 1);
            let evCnt = evLvl >= 2 ? 5 : 4;
            let evBase = Math.max(4.0, amount * (evLvl >= 2 ? 0.32 : 0.22));
            let lvlRefEv = target.level;
            spawnStarburstFx(lvlRefEv, 'END_ROD', 'TRIAL_SPAWNER_DETECTION_OMINOUS', target.x, Number(target.y) + 1.1, target.z, 3.6);
            enchProcMsg(attacker, `§d[ECLIPSE VOLLEY ${evLvl}] ${evCnt}-Arrow Crescent + Stripped Shields + Healed!`, 15);
            for (let ei = 1; ei <= evCnt; ei++) {
              ((dlyEv) => {
                scheduleV20Task(lvlRefEv, dlyEv, () => {
                  if (!isEntityAliveValid(target) || !isEntityAliveValid(attacker)) return;
                  RpgBridge.inSplashBurst = true;
                  try {
                    let eds = lvlRefEv.damageSources().indirectMagic(attacker, attacker);
                    let eFinal = target.isPlayer() ? applyPvpProcSoftCap(auid, target, Math.min(evBase * 0.55, 10.5), lvlRefEv) : Math.min(evBase, 95.0);
                    try { target.invulnerableTime = 0; } catch (ie) {}
                    if (typeof target.hurt === 'function') target.hurt(eds, eFinal);
                    else target.attack(eds, eFinal);
                  } catch (ex) {} finally {
                    RpgBridge.inSplashBurst = false;
                  }
                  spawnFx(lvlRefEv, 'END_ROD', target.x, Number(target.y) + 1.1, target.z, 6, 0.35, 0.35, 0.35, 0.10);
                  playFxSound(lvlRefEv, target.x, target.y, target.z, 'minecraft:entity.arrow.hit_player', 0.45, 1.75);
                });
              })(ei * 2);
            }
          }
        }

        // [v24.21 BUFFED] Archer Boss Relic: Hawk's Eye (Helmet) — 1st hit marks Glowing (7s); 2nd+ hits deal +28%/+42% + Haste II & Speed II!
        let heLvl = (isArrowProjHit && !isHexSilenced) ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:hawks_eye') : 0;
        if (heLvl > 0) {
          let tidHe = String(target.uuid);
          let recHe = _enchHawksEye[auid];
          target.potionEffects.add('minecraft:glowing', 140, 0);
          if (recHe && recHe.tid === tidHe && (now - recHe.tick) <= 140) {
            recHe.hits++;
            recHe.tick = now;
            if (recHe.hits >= 2) {
              bonusPct += (heLvl >= 2 ? 0.42 : 0.28);
              attacker.potionEffects.add('minecraft:haste', 60, 1);
              attacker.potionEffects.add('minecraft:speed', 60, 1);
              spawnFx(target.level, 'GLOW', target.x, Number(target.y) + 1.2, target.z, 12, 0.3, 0.35, 0.3, 0.06);
              enchProcMsg(attacker, `§e[Hawk's Eye ${heLvl}] Predator's Mark +${heLvl >= 2 ? 42 : 28}%!`, 20);
            }
          } else {
            recHe = { tid: tidHe, hits: 1, tick: now };
          }
          _enchHawksEye[auid] = recHe;
        }

        // [v24.21 BUFFED] Archer Boss Relic: Piercing Quiver (Legs) — 6m-75m arrows shred armor (+24%/+38% vs >=6 armor or Bosses + Weakness II & Slow I!)
        let pqLvl = (isArrowProjHit && !isHexSilenced) ? getArmorSlotEnch(attacker, 'legs', 'rpg_pack:piercing_quiver') : 0;
        if (pqLvl > 0 && dist >= 6.0 && dist <= 75.0) {
          let tArmPq = 0;
          try { tArmPq = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
          if (tArmPq >= 6 || targetIsBoss) {
            bonusPct += (pqLvl >= 2 ? 0.38 : 0.24);
            if (!_enchPiercingQuiverCd[auid] || (now - _enchPiercingQuiverCd[auid]) >= 60) {
              _enchPiercingQuiverCd[auid] = now;
              target.potionEffects.add('minecraft:weakness', 80, 1);
              target.potionEffects.add('minecraft:slowness', 60, 0);
              spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.1, target.z, 10, 0.3, 0.3, 0.3, 0.10);
            }
          }
        }

        // [v24.21 BUFFED] Archer Boss Relic: Phantom Arrow Mirage Echoes (1/2/3 delayed follow-up hits at 30%/36%/42% dmg!)
        let paEchoLvl = (isArrowProjHit && !isHexSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:phantom_arrow') : 0;
        if (paEchoLvl > 0) {
          let echoCnt = paEchoLvl >= 3 ? 3 : (paEchoLvl >= 2 ? 2 : 1);
          let echoPct = paEchoLvl >= 3 ? 0.42 : (paEchoLvl >= 2 ? 0.36 : 0.30);
          let echoDmg = Math.max(3.0, amount * echoPct);
          let lvlRef = target.level;
          for (let ei = 1; ei <= echoCnt; ei++) {
            ((delayT) => {
              scheduleV20Task(lvlRef, delayT, () => {
                if (!isEntityAliveValid(target) || !isEntityAliveValid(attacker)) return;
                RpgBridge.inSplashBurst = true;
                try {
                  let eds = lvlRef.damageSources().indirectMagic(attacker, attacker);
                  let finalE = target.isPlayer() ? applyPvpProcSoftCap(auid, target, Math.min(echoDmg * 0.52, 11.5), lvlRef) : Math.min(echoDmg, 110.0);
                  try { target.invulnerableTime = 0; } catch (ie) {}
                  if (typeof target.hurt === 'function') target.hurt(eds, finalE);
                  else target.attack(eds, finalE);
                } catch (ex) {} finally {
                  RpgBridge.inSplashBurst = false;
                }
                spawnFx(lvlRef, 'PORTAL', target.x, Number(target.y) + 1.0, target.z, 8, 0.3, 0.4, 0.3, 0.08);
                playFxSound(lvlRef, target.x, target.y, target.z, 'minecraft:entity.arrow.hit', 0.45, 1.7);
              });
            })(ei * 4);
          }
        }

        // Gunslinger Boss Relic: Ghost Ghillie Opener (+30%/+45% on cloaked sniper shot, breaks cloak for 3s!)
        if (isGunProjHit && !isHexSilenced) {
          let ggRec = _enchGhillieState[auid];
          if (ggRec && ggRec.cloaked) {
            let ggAdd = ggRec.lvl >= 2 ? 0.45 : 0.30;
            bonusPct += ggAdd;
            ggRec.cloaked = false;
            ggRec.lockUntil = now + 60;
            ggRec.crouchTicks = 0;
            removeMobEffectSafe(attacker, 'minecraft:invisibility');
            spawnShockwaveFx(target.level, 'SOUL', 'CRIT', target.x, Number(target.y) + 1.1, target.z, 2.0);
            enchProcMsg(attacker, `§8[Ghost Ghillie ${ggRec.lvl}] +${Math.round(ggAdd * 100)}% Phantom Opener!`, 18);
          }
        }

        // Gunslinger Boss Relic: Quickdraw Holster (Boots) — +35%/+50% First-Strike Crit on weapon swap or 3s pause (8s CD)!
        let qdLvl = (isGunProjHit && !isHexSilenced) ? getArmorSlotEnch(attacker, 'feet', 'rpg_pack:quickdraw_holster') : 0;
        if (qdLvl > 0 && (!_enchQuickdrawCd[auid] || (now - _enchQuickdrawCd[auid]) >= 160)) {
          let curMhLow = mhId.toLowerCase();
          let qRec = _enchQuickdrawState[auid];
          let swappedJustNow = qRec && qRec.lastItem && curMhLow && qRec.lastItem !== curMhLow;
          if (swappedJustNow) {
            _enchQuickdrawState[auid] = { lastItem: curMhLow, swapTick: now };
            qRec = _enchQuickdrawState[auid];
          }
          let swappedRecently = swappedJustNow || (qRec && (now - qRec.swapTick) <= 60);
          let freshFight = !prevAttackTick || (now - prevAttackTick) >= 60;
          if (swappedRecently || freshFight) {
            _enchQuickdrawCd[auid] = now;
            let qdAdd = qdLvl >= 2 ? 0.50 : 0.35;
            bonusPct += qdAdd;
            attacker.potionEffects.add('minecraft:speed', 60, 1);
            spawnRingFx(attacker.level, 'END_ROD', attacker.x, Number(attacker.y) + 1.0, attacker.z, 1.5, 14, 0.05);
            spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.1, target.z, 14, 0.35, 0.35, 0.35, 0.14);
            playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:entity.experience_orb.pickup', 0.85, 1.6);
            enchProcMsg(attacker, `§e[Quickdraw Holster ${qdLvl}] +${Math.round(qdAdd * 100)}% First-Strike Crit!`, 18);
          }
        }

        // Gunslinger Boss Relic: Ricochet Slug (every 3rd gun hit bounces to 2/3 foes with spark beam!)
        let ricLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:ricochet_slug') : 0; // [v24.31.2]
        if (ricLvl > 0) {
          let rcnt = (_enchRicochetCount[auid] || 0) + 1;
          if (rcnt >= 3) {
            _enchRicochetCount[auid] = 0;
            let ricDmg = amount * (ricLvl >= 2 ? 0.75 : 0.55);
            let bounced = enchSplashBurst(attacker, target, 8.5, ricDmg, null, 0, 0, 0, ricLvl >= 2 ? 3 : 2, 'ELECTRIC_SPARK');
            spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.0, target.z, 10, 0.35, 0.35, 0.35, 0.12);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.anvil.place', 0.5, 2.0);
            if (bounced > 0) enchProcMsg(attacker, `§6[Ricochet Slug ${ricLvl}] Bounced to ${bounced} Target(s)!`, 20);
          } else _enchRicochetCount[auid] = rcnt;
        }

        // Gunslinger Boss Relic: Deadman's Chamber (<= 60% HP adrenaline + flame spark FX!)
        let dmLvl = (isGunProjHit && !isGunRelicSilenced) ? getHeldMaxEnch(attacker, 'rpg_pack:deadman_chamber') : 0; // [v24.31.2]
        if (dmLvl > 0) {
          let attHpRatio = Number(attacker.health) / Math.max(20.0, Number(attacker.maxHealth) || 20.0);
          if (attHpRatio <= 0.60) {
            bonusPct += (dmLvl >= 2 ? 0.35 : 0.22);
            if (!_enchDeadmanCd[auid] || (now - _enchDeadmanCd[auid]) >= 160) {
              _enchDeadmanCd[auid] = now;
              attacker.potionEffects.add('minecraft:speed', 80, 1);
              attacker.potionEffects.add('minecraft:absorption', 80, 0);
              spawnFx(attacker.level, 'FLAME', attacker.x, Number(attacker.y) + 1.0, attacker.z, 12, 0.35, 0.4, 0.35, 0.08);
              playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:entity.blaze.shoot', 0.65, 1.4);
              enchProcMsg(attacker, `§c[Deadman's Chamber ${dmLvl}] +${dmLvl >= 2 ? 35 : 22}% Adrenaline!`, 25);
            }
          }
        }

        // =========================================================================
        // [v21.0] NON-SNIPER GUN ARCHETYPE BOSS RELICS (PISTOL, SHOTGUN, HEAVY, ORDNANCE)
        // =========================================================================
        if (isGunProjHit && !isHexSilenced) {
          // --- GUNSLINGER HELMET: Tactical Visor (+15%/+24% Weakpoint Dmg vs Glowing or <=80% HP!) ---
          let tvLvl = getArmorSlotEnch(attacker, 'head', 'rpg_pack:tactical_visor');
          if (tvLvl > 0 && (enchHasEffect(target, 'minecraft:glowing') || targetHpRatio <= 0.80)) {
            let tvAdd = tvLvl >= 2 ? 0.24 : 0.15;
            bonusPct += tvAdd;
            spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.2, target.z, 6, 0.25, 0.25, 0.25, 0.08);
          }

          // --- GUNSLINGER LEGGINGS: Ballistic Greaves (Non-Sniper <=22m gun hits activate 3s Skirmisher Plating + Speed I/II!) ---
          let bgOffLvl = getArmorSlotEnch(attacker, 'legs', 'rpg_pack:ballistic_greaves');
          if (bgOffLvl > 0 && dist <= 22.0 && !isSniperWeaponHeld(attacker)) {
            _enchSkirmishUntil[auid] = now + 60;
            attacker.potionEffects.add('minecraft:speed', 55, bgOffLvl >= 2 ? 1 : 0);
            spawnFx(attacker.level, 'CLOUD', attacker.x, Number(attacker.y) + 0.3, attacker.z, 5, 0.25, 0.1, 0.25, 0.03);
          }

          if (gunOffRelicLimitOk) { // [v24.31.2] Weapon-only gun relic cap gate
          // --- PISTOL / REVOLVER (OUTLAW): Fan the Hammer (every 4th/3rd hit <=20m -> 2/3 rapid phantom follow-up shots!) ---
          let fthLvl = getHeldMaxEnch(attacker, 'rpg_pack:fan_the_hammer');
          if (fthLvl > 0 && dist <= 20.0) {
            let fcnt = (_enchFanCount[auid] || 0) + 1;
            let fCad = fthLvl >= 2 ? 3 : 4;
            if (fcnt >= fCad) {
              _enchFanCount[auid] = 0;
              let fanShots = fthLvl >= 2 ? 3 : 2;
              let fanPct = fthLvl >= 2 ? 0.28 : 0.24;
              let fanBase = Math.max(2.0, amount * fanPct);
              let lvlRefF = target.level;
              attacker.potionEffects.add('minecraft:speed', 50, 1);
              for (let fi = 1; fi <= fanShots; fi++) {
                ((dlyF) => {
                  scheduleV20Task(lvlRefF, dlyF, () => {
                    if (!isEntityAliveValid(target) || !isEntityAliveValid(attacker)) return;
                    RpgBridge.inSplashBurst = true;
                    try {
                      let fds = lvlRefF.damageSources().indirectMagic(attacker, attacker);
                      let finalF = target.isPlayer() ? applyPvpProcSoftCap(auid, target, Math.min(fanBase * 0.55, 9.0), lvlRefF) : Math.min(fanBase, 34.0);
                      try { target.invulnerableTime = 0; } catch (ie) {}
                      if (typeof target.hurt === 'function') target.hurt(fds, finalF);
                      else target.attack(fds, finalF);
                    } catch (ex) {} finally {
                      RpgBridge.inSplashBurst = false;
                    }
                    spawnFx(lvlRefF, 'CRIT', target.x, Number(target.y) + 1.0, target.z, 8, 0.3, 0.3, 0.3, 0.12);
                    playFxSound(lvlRefF, target.x, target.y, target.z, 'minecraft:entity.firework_rocket.blast', 0.45, 1.85);
                  });
                })(fi * 3);
              }
              enchProcMsg(attacker, `§6[Fan the Hammer ${fthLvl}] Unleashed ${fanShots} Rapid Follow-Up Shots!`, 18);
            } else _enchFanCount[auid] = fcnt;
          }

          // --- PISTOL / REVOLVER (OUTLAW): Outlaw's Roll Primed Deadeye Crit (+30%/+45%) ---
          let orRec = _enchOutlawRollReady[auid];
          if (orRec && now <= orRec.until && getHeldMaxEnch(attacker, 'rpg_pack:outlaws_roll') > 0) {
            delete _enchOutlawRollReady[auid];
            let orAdd = orRec.lvl >= 2 ? 0.45 : 0.30;
            bonusPct += orAdd;
            spawnShockwaveFx(target.level, 'FLAME', 'CRIT', target.x, Number(target.y) + 1.1, target.z, 1.8);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.player.attack.crit', 0.85, 1.45);
            enchProcMsg(attacker, `§6[Deadeye Roll ${orRec.lvl}] +${Math.round(orAdd * 100)}% Pistol Crit!`, 15);
          }

          // --- SHOTGUN (BREACHER): Dragon's Breath (<=9m ignite + 1.5s CD Incendiary Blast + 2/3.5 HP siphon!) ---
          let dbLvl = getHeldMaxEnch(attacker, 'rpg_pack:dragons_breath');
          if (dbLvl > 0 && dist <= 9.0) {
            try { if (typeof target.setRemainingFireTicks === 'function') target.setRemainingFireTicks(60); } catch (e) {}
            if (!_enchDragonBreathCd[auid] || (now - _enchDragonBreathCd[auid]) >= 30) {
              _enchDragonBreathCd[auid] = now;
              let dbSplash = amount * (dbLvl >= 2 ? 0.42 : 0.30);
              let hitDb = enchSplashBurst(attacker, target, 4.2, dbSplash, 'minecraft:weakness', 60, 0, 0.30, 6, 'FLAME');
              try { attacker.heal(dbLvl >= 2 ? 3.5 : 2.0); } catch (e) {}
              spawnShockwaveFx(target.level, 'FLAME', 'SMOKE', target.x, Number(target.y) + 0.8, target.z, 3.8);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.blaze.shoot', 0.80, 0.95);
              enchProcMsg(attacker, `§c[Dragon's Breath ${dbLvl}] Incendiary Blast (${hitDb + 1} Foe(s))!`, 18);
            }
          }

          // --- SHOTGUN (BREACHER): Concussion Slug (<=10m, 5s CD: knockback slam + Slow III + +25%/+40% Armor-Break!) ---
          let csLvl = getHeldMaxEnch(attacker, 'rpg_pack:concussion_slug');
          if (csLvl > 0 && dist <= 10.0 && (!_enchConcussionCd[auid] || (now - _enchConcussionCd[auid]) >= 100)) {
            _enchConcussionCd[auid] = now;
            let tArmor = 0;
            try { tArmor = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
            let isBlocking = false;
            try { if (typeof target.isBlocking === 'function' && target.isBlocking()) isBlocking = true; } catch (e) {}
            if (tArmor >= 10 || isBlocking || targetIsBoss) {
              let csAdd = csLvl >= 2 ? 0.40 : 0.25;
              bonusPct += csAdd;
            }
            pushEntityOutward(attacker, target, csLvl >= 2 ? 1.15 : 0.85);
            target.potionEffects.add('minecraft:slowness', 45, 2);
            spawnShockwaveFx(target.level, 'CLOUD', 'EXPLOSION', target.x, Number(target.y) + 0.9, target.z, 2.6);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.iron_golem.attack', 0.85, 0.8);
            enchProcMsg(attacker, `§e[Concussion Slug ${csLvl}] Armor-Break Slam + Slowness III!`, 18);
          }

          // --- HEAVY / SMG / ENERGY (SUPPRESSOR): Overheat Spool (up to 8 stacks -> Thermal Vent Nova!) ---
          let ohLvl = getHeldMaxEnch(attacker, 'rpg_pack:overheat_spool');
          if (ohLvl > 0) {
            let recOh = _enchOverheatState[auid];
            if (recOh && (now - recOh.tick) <= 70) {
              recOh.stacks = Math.min(8, recOh.stacks + 1);
              recOh.tick = now;
            } else {
              recOh = { stacks: 1, tick: now };
            }
            let perOh = ohLvl >= 2 ? 0.06 : 0.04;
            bonusPct += recOh.stacks * perOh;
            if (recOh.stacks >= 8) {
              recOh.stacks = 0;
              let ventDmg = amount * (ohLvl >= 2 ? 0.55 : 0.35);
              enchSplashBurst(attacker, target, 4.5, ventDmg, 'minecraft:slowness', 60, 1, 0.45, 8, 'FLAME');
              attacker.potionEffects.add('minecraft:speed', 45, 0);
              spawnShockwaveFx(target.level, 'FLAME', 'ELECTRIC_SPARK', target.x, Number(target.y) + 0.8, target.z, 4.5);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.fire.extinguish', 0.85, 0.9);
              enchProcMsg(attacker, `§c[Thermal Vent Nova ${ohLvl}] Max Spool Overheat Detonation!`, 18);
            } else if (recOh.stacks >= 3) {
              enchProcMsg(attacker, `§6[Overheat Spool x${recOh.stacks}] +${Math.round(recOh.stacks * perOh * 100)}% Heat!`, 15);
            }
            _enchOverheatState[auid] = recOh;
          }

          // --- HEAVY / SMG / ENERGY (SUPPRESSOR): Suppressing Fire (3+ hits same foe <=4s -> Slow II, Weakness I, Glow + Abs!) ---
          let sfGunLvl = getHeldMaxEnch(attacker, 'rpg_pack:suppressing_fire');
          if (sfGunLvl > 0 && (!_enchSuppressCd[auid] || (now - _enchSuppressCd[auid]) >= 120)) {
            let tIdS = String(target.uuid);
            let recS = _enchSuppressState[auid];
            if (recS && recS.tid === tIdS && (now - recS.tick) <= 80) {
              recS.hits++;
              recS.tick = now;
            } else {
              recS = { tid: tIdS, hits: 1, tick: now };
            }
            if (recS.hits >= 3) {
              recS.hits = 0;
              _enchSuppressCd[auid] = now;
              target.potionEffects.add('minecraft:slowness', 55, 1);
              target.potionEffects.add('minecraft:weakness', 60, 0);
              target.potionEffects.add('minecraft:glowing', 100, 0);
              attacker.potionEffects.add('minecraft:absorption', 90, sfGunLvl >= 2 ? 1 : 0);
              spawnRingFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 0.9, target.z, 2.0, 16, 0.05);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.anvil.place', 0.45, 1.5);
              enchProcMsg(attacker, `§e[Suppressing Fire ${sfGunLvl}] Pinned Target + Absorption Shield!`, 18);
            }
            _enchSuppressState[auid] = recS;
          }

          // --- ORDNANCE / LAUNCHER (DEMOLITIONIST): Cluster Warhead (every 2nd hit, 5s CD -> 3/5 delayed micro-bomblets!) ---
          let cwGunLvl = getHeldMaxEnch(attacker, 'rpg_pack:cluster_warhead');
          if (cwGunLvl > 0 && (!_enchClusterCd[auid] || (now - _enchClusterCd[auid]) >= 100)) {
            let clCnt = (_enchClusterCount[auid] || 0) + 1;
            if (clCnt >= 2) {
              _enchClusterCount[auid] = 0;
              _enchClusterCd[auid] = now;
              let bombCnt = cwGunLvl >= 2 ? 5 : 3;
              let bombDmg = Math.max(4.0, amount * (cwGunLvl >= 2 ? 0.42 : 0.30));
              let cxB = Number(target.x), cyB = Number(target.y), czB = Number(target.z);
              let lvlRefB = target.level;
              spawnRingFx(lvlRefB, 'SMOKE', cxB, cyB + 0.5, czB, 4.8, 20, 0.04);
              enchProcMsg(attacker, `§6[Cluster Warhead ${cwGunLvl}] Deployed ${bombCnt} Delayed Micro-Bomblets!`, 18);
              for (let bi = 0; bi < bombCnt; bi++) {
                let ang = (bi / bombCnt) * Math.PI * 2.0;
                let bx = cxB + Math.cos(ang) * 2.4;
                let bz = czB + Math.sin(ang) * 2.4;
                ((bpx, bpz, dlyB) => {
                  scheduleV20Task(lvlRefB, dlyB, () => {
                    if (!isEntityAliveValid(attacker)) return;
                    spawnShockwaveFx(lvlRefB, 'EXPLOSION', 'FLAME', bpx, cyB + 0.4, bpz, 2.8);
                    playFxSound(lvlRefB, bpx, cyB, bpz, 'minecraft:entity.generic.explode', 0.65, 1.35);
                    try {
                      let cBox = new EnchAABB(bpx - 3.0, cyB - 2.0, bpz - 3.0, bpx + 3.0, cyB + 3.0, bpz + 3.0);
                      let cList = lvlRefB.getEntitiesOfClass(EnchLivingEntity, cBox);
                      RpgBridge.inSplashBurst = true;
                      try {
                        let cds = lvlRefB.damageSources().indirectMagic(attacker, attacker);
                        for (let k = 0; k < cList.size(); k++) {
                          let foe = cList.get(k);
                          if (foe == null || !foe.isAlive() || String(foe.uuid) === auid) continue;
                          if (foe.isPlayer() && enchAreTeammates(attacker, foe)) continue;
                          let ftid = String(foe.type).toLowerCase();
                          if (ftid.includes('villager') || ftid.includes('iron_golem') || ftid.includes('armor_stand')) continue;
                          let finalB = foe.isPlayer() ? applyPvpProcSoftCap(auid, foe, Math.min(bombDmg * 0.45, 9.0), lvlRefB) : Math.min(bombDmg, 36.0);
                          try { foe.invulnerableTime = 0; } catch (ie) {}
                          if (typeof foe.hurt === 'function') foe.hurt(cds, finalB);
                          else foe.attack(cds, finalB);
                          foe.potionEffects.add('minecraft:slowness', 45, 0);
                        }
                      } finally {
                        RpgBridge.inSplashBurst = false;
                      }
                    } catch (ex) {}
                  });
                })(bx, bz, 14 + bi * 2);
              }
            } else _enchClusterCount[auid] = clCnt;
          }

          // --- ORDNANCE / LAUNCHER (DEMOLITIONIST): Bunker Buster (+28%/+42% vs Boss/Heavy Armor + 5.5m Grounding Shockwave!) ---
          let bbLvl = getHeldMaxEnch(attacker, 'rpg_pack:bunker_buster');
          if (bbLvl > 0) {
            let tArmB = 0;
            try { tArmB = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
            if (targetIsBoss || tArmB >= 12) {
              bonusPct += (bbLvl >= 2 ? 0.42 : 0.28);
            }
            if (!_enchBunkerCd[auid] || (now - _enchBunkerCd[auid]) >= 160) {
              _enchBunkerCd[auid] = now;
              let bShockDmg = amount * (bbLvl >= 2 ? 0.50 : 0.35);
              enchSplashBurst(attacker, target, 5.5, bShockDmg, 'minecraft:weakness', 65, 1, 0.35, 8, 'EXPLOSION');
              try {
                let gBoxB = new EnchAABB(Number(target.x) - 5.5, Number(target.y) - 2.0, Number(target.z) - 5.5, Number(target.x) + 5.5, Number(target.y) + 5.0, Number(target.z) + 5.5);
                let gListB = target.level.getEntitiesOfClass(EnchLivingEntity, gBoxB);
                for (let bi = 0; bi < gListB.size(); bi++) {
                  let ge = gListB.get(bi);
                  if (ge == null || !ge.isAlive() || String(ge.uuid) === auid) continue;
                  if (ge.isPlayer() && enchAreTeammates(attacker, ge)) continue;
                  launchEntityVelocity(ge, 0, -0.85, 0);
                  ge.potionEffects.add('minecraft:weakness', 65, 1);
                }
              } catch (ex) {}
              spawnShockwaveFx(target.level, 'EXPLOSION', 'FLAME', target.x, Number(target.y) + 0.5, target.z, 5.2);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.65, 0.75);
              enchProcMsg(attacker, `§4[Bunker Buster ${bbLvl}] 5.5m Siege Shockwave + Defense Shatter!`, 18);
            }
          }
        }
        } // [v24.31.2] end gunOffRelicLimitOk

        // [v21.0] BUFFED MANUAL WALLBANG (Phase Rounds: 8/13/18 blocks, -2.5%/block max -30%, 3s Glow + Wall-Breach Shred!)
        let phasedBlocks = hitscanPhasedBlocks;
        if (phasedBlocks <= 0 && immediate != null) {
          let pState = _activeProjectiles[String(immediate.uuid)];
          if (pState) phasedBlocks = pState.phasedBlocks || 0;
          else { try { phasedBlocks = Number(immediate.persistentData.getInt('rpg_phased_blocks')) || 0; } catch (e) {} }
        }
        if (phasedBlocks > 0) {
          let effectiveWalls = Math.min((isGunProjHit && target.isPlayer()) ? 3 : (isGunProjHit ? 18 : 8), phasedBlocks);
          let decay = (isGunProjHit && target.isPlayer()) ? 0.35 : (isGunProjHit ? Math.min(0.30, effectiveWalls * 0.025) : Math.min(0.32, effectiveWalls * 0.04)); // [v24.29 Note 1]
          bonusPct -= decay;
          if (isGunProjHit) {
            target.potionEffects.add('minecraft:glowing', 60, 0);
            let pLvlW = getHeldMaxEnch(attacker, 'rpg_pack:phase_rounds');
            let tArmW = 0;
            try { tArmW = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
            if (pLvlW > 0 && (tArmW >= 6 || targetIsBoss)) {
              let shredAdd = pLvlW >= 3 ? 0.20 : (pLvlW === 2 ? 0.15 : 0.10);
              bonusPct += shredAdd;
            }
          }
          // Artificer EMP Dome reduces incoming wallbang hits (-45% inside Seated Mech 26m Fortress, -35% on-foot 16m)!
          if (target.isPlayer() && _empDomeUntil[String(target.uuid)] && now <= _empDomeUntil[String(target.uuid)]) {
            let isStrongEmp = _empDomeStrongUntil[String(target.uuid)] && now <= _empDomeStrongUntil[String(target.uuid)];
            amount *= (isStrongEmp ? 0.55 : 0.65);
            spawnRingFx(target.level, 'ELECTRIC_SPARK', target.x, Number(target.y) + 1.1, target.z, 1.5, 14, 0.06);
            enchProcMsg(target, isStrongEmp ? '§b[MECH EMP FORTRESS] Intercepted Wallbang (-45% Dmg)!' : '§b[EMP Dome] Intercepted Wallbang (-35% Dmg)!', 15);
          } else if (target.isPlayer() && effectiveWalls >= 4) {
            enchProcMsg(target, `§c[Wallbanged!] Shot pierced ${effectiveWalls} solid block(s) — check soul-fire trail!`, 15);
          }
          enchProcMsg(attacker, `§b[Wallbang] Pierced ${effectiveWalls} block(s) (-${Math.round(decay * 100)}% dmg)!`, 20);
        }
      }

      if (isMeleeHit) {
        let shLvl = getMainHandEnch(attacker, 'rpg_pack:shadowstrike');
        if (shLvl > 0 && (enchIsBehind(attacker, target) || attacker.isCrouching() || enchHasEffect(attacker, 'minecraft:invisibility'))) {
          bonusPct += shLvl * 0.10;
          enchProcMsg(attacker, `§5[Shadowstrike ${shLvl}] +${shLvl * 10}% Ambush!`, 30);
        }
        let parryRipLvl = getMainHandEnch(attacker, 'rpg_pack:parry_riposte');
        if (parryRipLvl > 0 && _enchLastHurtTick[auid] && (now - _enchLastHurtTick[auid]) <= 40) {
          bonusPct += parryRipLvl * 0.10;
          enchProcMsg(attacker, `§e[Parry Riposte ${parryRipLvl}] +${parryRipLvl * 10}% Counter!`, 25);
        }
        let venLvl = getMainHandEnch(attacker, 'rpg_pack:venom_edge');
        if (venLvl > 0) {
          if (enchHasEffect(target, 'minecraft:poison')) bonusPct += venLvl * 0.06;
          target.potionEffects.add('minecraft:poison', 60 + venLvl * 20, venLvl >= 3 ? 1 : 0);
        }
        let frLvl = getMainHandEnch(attacker, 'rpg_pack:frostbite_edge');
        if (frLvl > 0) {
          if (enchHasEffect(target, 'minecraft:slowness')) bonusPct += frLvl * 0.06;
          target.potionEffects.add('minecraft:slowness', 50 + frLvl * 20, frLvl >= 3 ? 1 : 0);
        }
        let srLvl = getMainHandEnch(attacker, 'rpg_pack:soul_reaver');
        if (srLvl > 0) {
          target.potionEffects.add('minecraft:weakness', 80, 0);
          if (targetHpRatio <= 0.50) bonusPct += (srLvl >= 2 ? 0.30 : 0.18);
          if (!_enchSoulReaverCd[auid] || (now - _enchSoulReaverCd[auid]) >= 30) {
            _enchSoulReaverCd[auid] = now;
            try { attacker.heal(srLvl >= 2 ? 5.0 : 3.0); } catch (e) {}
            spawnLineFx(target.level, 'SOUL', target.x, Number(target.y) + 1.0, target.z, attacker.x, Number(attacker.y) + 1.1, attacker.z, 8);
            spawnFx(target.level, 'SOUL_FIRE_FLAME', target.x, Number(target.y) + 1.0, target.z, 8, 0.3, 0.3, 0.3, 0.05);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:particle.soul_escape', 0.9, 1.1);
            enchProcMsg(attacker, `§4[Soul Reaver ${srLvl}] Siphoned ${srLvl >= 2 ? 5 : 3} HP!`, 30);
          }
        }
        // Warrior S+ APEX: Warlord's Crown (Helmet) — Melee hits build Bloodlust (+5%/+8% per stack up to 5x + CC Cleanse!)
        let wcAtkLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:warlords_crown') : 0;
        if (wcAtkLvl > 0) {
          let blA = _enchBloodlustState[auid];
          if (blA && (now - blA.tick) <= 100) { blA.stacks = Math.min(5, blA.stacks + 1); blA.tick = now; }
          else { blA = { stacks: 1, tick: now }; }
          _enchBloodlustState[auid] = blA;
          let blPct = blA.stacks * (wcAtkLvl >= 2 ? 0.08 : 0.05);
          bonusPct += blPct;
          if (blA.stacks >= 5 && (!_enchBloodlustCleanseCd[auid] || (now - _enchBloodlustCleanseCd[auid]) >= 160)) {
            _enchBloodlustCleanseCd[auid] = now;
            removeMobEffectSafe(attacker, 'minecraft:slowness');
            removeMobEffectSafe(attacker, 'minecraft:weakness');
            removeMobEffectSafe(attacker, 'minecraft:darkness');
            removeMobEffectSafe(attacker, 'minecraft:nausea');
            attacker.potionEffects.add('minecraft:speed', 80, 1);
            spawnHelixFx(attacker.level, 'DAMAGE_INDICATOR', 'FLAME', attacker.x, Number(attacker.y) + 0.3, attacker.z, 1.4, 2.5, 18);
            enchProcMsg(attacker, `§4[WARLORD'S CROWN ${wcAtkLvl}] 5x BLOODLUST (+${Math.round(blPct * 100)}% + CC Cleansed)!`, 18);
          }
        }

        // Culinarian S+ APEX: Sugar Rush Stride Caramelized Cleaves (next 3 melee/knife/skillet hits!)
        if (!isHexSilenced && getArmorSlotEnch(attacker, 'feet', 'rpg_pack:sugar_rush_stride') > 0) {
          let sChg = 0, sUntil = 0, sLvlC = 0;
          try {
            sChg = Number(attacker.persistentData.getInt('rpg_sugar_cleave_charges')) || 0;
            sUntil = Number(attacker.persistentData.getLong('rpg_sugar_cleave_until')) || 0;
            sLvlC = Number(attacker.persistentData.getInt('rpg_sugar_cleave_lvl')) || 1;
          } catch (es) {}
          if (sChg > 0 && now <= sUntil) {
            try { attacker.persistentData.putInt('rpg_sugar_cleave_charges', sChg - 1); } catch (es2) {}
            let sAdd = sLvlC >= 2 ? 0.65 : 0.40;
            bonusPct += sAdd;
            let sSplash = amount * (1.0 + sAdd) * 0.45;
            enchSplashBurst(attacker, target, 4.5, sSplash, 'minecraft:slowness', 60, 1, 0.40, 8, 'FIREWORK');
            try { attacker.heal(sLvlC >= 2 ? 6.0 : 4.0); } catch (eh) {}
            spawnShockwaveFx(target.level, 'FIREWORK', 'FLAME', target.x, Number(target.y) + 0.7, target.z, 3.8);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.firework_rocket.blast', 0.65, 1.5);
            enchProcMsg(attacker, `§e[CARAMELIZED CLEAVE ${sLvlC}] +${Math.round(sAdd * 100)}% Burst + Healed (${sChg - 1} left)!`, 15);
          }
        }

        // Warrior Boss Relic: Ironblood Parry Counter-Hit (+20%/+32%!)
        let ibRec = _enchIronbloodReady[auid];
        if (ibRec && now <= ibRec.until) {
          delete _enchIronbloodReady[auid];
          bonusPct += (ibRec.lvl >= 2 ? 0.32 : 0.20);
          spawnSlashArcFx(target.level, 'CRIT', 'SWEEP_ATTACK', getPlayerLookRay(attacker), 2.2, 2.0);
          enchProcMsg(attacker, `§c[Ironblood Counter ${ibRec.lvl}] +${ibRec.lvl >= 2 ? 32 : 20}% Riposte!`, 18);
        }

        // Warrior S+ APEX Boss Relic: Berserker's Nova (every 4th melee strike -> 5.5m Crimson Shockwave + Shatters Absorption + Heals!)
        let bznLvl = !isHexSilenced ? getMainHandEnch(attacker, 'rpg_pack:berserkers_nova') : 0;
        if (bznLvl > 0) {
          let bCnt = (_enchBerserkNovaCount[auid] || 0) + 1;
          if (bCnt >= 4) {
            _enchBerserkNovaCount[auid] = 0;
            let novaDmgB = amount * (1.0 + Math.max(-0.5, bonusPct)) * (bznLvl >= 2 ? 0.95 : 0.70);
            enchSplashBurst(attacker, target, 5.5, novaDmgB, 'minecraft:weakness', 70, 1, 0.55, 10, 'DAMAGE_INDICATOR');
            removeMobEffectSafe(target, 'minecraft:absorption');
            target.potionEffects.add('minecraft:weakness', 70, 1);
            target.potionEffects.add('minecraft:slowness', 60, 1);
            try { attacker.heal(bznLvl >= 2 ? 6.0 : 4.0); } catch (e) {}
            spawnStarburstFx(target.level, 'DAMAGE_INDICATOR', 'FLAME', target.x, Number(target.y) + 1.1, target.z, 3.6);
            spawnExpandingShockwaveFx(target.level, 'DAMAGE_INDICATOR', 'FLAME', target.x, Number(target.y) + 0.5, target.z, 5.5, true);
            spawnHelixFx(target.level, 'DAMAGE_INDICATOR', 'SWEEP_ATTACK', target.x, Number(target.y) + 0.2, target.z, 1.8, 3.0, 20);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.60, 1.2);
            enchProcMsg(attacker, `§4[BERSERKER'S NOVA ${bznLvl}] 5.5m Shield-Shatter Shockwave + Healed!`, 15);
          } else _enchBerserkNovaCount[auid] = bCnt;
        }

        // Vanguard S+ APEX Boss Relic: Juggernaut's Wrath (Release Vengeance Stacks on Melee -> +60%/+90% Radiant Nova + Heal!)
        let jwAtkLvl = !isHexSilenced ? Math.max(getHeldMaxEnch(attacker, 'rpg_pack:juggernauts_wrath'), getArmorSlotEnch(attacker, 'chest', 'rpg_pack:juggernauts_wrath')) : 0;
        let jStacks = _enchJuggStacks[auid] || 0;
        if (jwAtkLvl > 0 && jStacks > 0 && (!_enchJuggCd[auid] || (now - _enchJuggCd[auid]) >= 120)) {
          _enchJuggStacks[auid] = 0;
          _enchJuggCd[auid] = now;
          let jBonus = jStacks * (jwAtkLvl >= 2 ? 0.18 : 0.12);
          bonusPct += jBonus;
          let jNovaDmg = amount * (1.0 + jBonus) * (jwAtkLvl >= 2 ? 0.65 : 0.45);
          enchSplashBurst(attacker, target, 5.5, jNovaDmg, 'minecraft:slowness', 50, 2, 0.70, 10, 'END_ROD');
          try { attacker.heal(jwAtkLvl >= 2 ? 8.0 : 5.0); } catch (e) {}
          spawnStarburstFx(target.level, 'TOTEM_OF_UNDYING', 'END_ROD', target.x, Number(target.y) + 1.1, target.z, 3.8);
          spawnExpandingShockwaveFx(target.level, 'TOTEM_OF_UNDYING', 'END_ROD', target.x, Number(target.y) + 0.5, target.z, 5.5, true);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.iron_golem.attack', 0.95, 0.65);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.beacon.power_select', 0.80, 1.25);
          enchProcMsg(attacker, `§6[JUGGERNAUT'S WRATH ${jwAtkLvl}] Unleashed ${jStacks}x Vengeance (+${Math.round(jBonus * 100)}% Nova + Healed)!`, 15);
        }

        // Warrior Boss Relic: Blood Pact Active Undying Rage (+30%/+45% Melee Dmg + 20% Lifesteal!)
        if (_enchBloodPactUntil[auid] && now <= _enchBloodPactUntil[auid]) {
          let bpLvl = getArmorSlotEnch(attacker, 'chest', 'rpg_pack:blood_pact');
          bonusPct += (bpLvl >= 2 ? 0.45 : 0.30);
          try { attacker.heal(Math.min(8.0, amount * 0.20)); } catch (e) {}
          spawnFx(target.level, 'DAMAGE_INDICATOR', target.x, Number(target.y) + 1.1, target.z, 10, 0.35, 0.35, 0.35, 0.08);
        }
        // Warrior Boss Relic: Phantom Guillotine (Crimson Execute <=30% mob / <=15% boss or player!)
        let pgLvl = !isHexSilenced ? getMainHandEnch(attacker, 'rpg_pack:phantom_guillotine') : 0;
        if (pgLvl > 0) {
          let thresh = (target.isPlayer() || targetIsBoss) ? 0.15 : 0.30;
          if (targetHpRatio <= thresh) {
            let pgAdd = target.isPlayer() ? (pgLvl >= 2 ? 0.35 : 0.25) : (pgLvl >= 2 ? 0.70 : 0.45);
            bonusPct += pgAdd;
            spawnStarburstFx(target.level, 'DAMAGE_INDICATOR', 'SWEEP_ATTACK', target.x, Number(target.y) + 1.1, target.z, 3.2);
            spawnPillarFx(target.level, 'DAMAGE_INDICATOR', target.x, Number(target.y) + 0.3, target.z, 7.5, 16);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.42, 1.45);
            spawnSlashArcFx(target.level, 'SWEEP_ATTACK', 'DAMAGE_INDICATOR', getPlayerLookRay(attacker), 2.4, 2.2);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.wither.break_block', 0.65, 1.4);
            enchProcMsg(attacker, `§4[Phantom Guillotine ${pgLvl}] +${Math.round(pgAdd * 100)}% EXECUTION!`, 15);
          }
        }
        // Warrior Boss Relic: Titan's Cleave (Opener >= 70% HP OR Shadow-Lunge Empowered Strike!)
        let tcLvl = getMainHandEnch(attacker, 'rpg_pack:titan_cleave');
        let lungeRec = _enchShadowLungeReady[auid];
        let lungeActive = lungeRec != null && now <= lungeRec.until;
        if (tcLvl > 0 && (targetHpRatio >= 0.70 || lungeActive)) {
          let tcAdd = lungeActive ? (tcLvl >= 2 ? 0.50 : 0.35) : (targetIsBoss ? (tcLvl >= 2 ? 0.40 : 0.26) : (tcLvl >= 2 ? 0.34 : 0.22));
          if (lungeActive) delete _enchShadowLungeReady[auid];
          bonusPct += tcAdd;
          target.potionEffects.add('minecraft:weakness', 80, 1);
          spawnImpactFlashFx(target.level, target.x, Number(target.y) + 1.1, target.z, 'ENCHANTED_HIT', lungeActive);
          spawnSlashArcFx(target.level, 'SWEEP_ATTACK', 'CRIT', getPlayerLookRay(attacker), 2.3, 2.2);
          spawnFx(target.level, 'CRIT', target.x, Number(target.y) + 1.1, target.z, 10, 0.35, 0.35, 0.35, 0.12);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.anvil.land', 0.45, 1.5);
          enchProcMsg(attacker, `§6[${lungeActive ? 'Shadow-Lunge Cleave' : "Titan's Cleave"} ${tcLvl}] +${Math.round(tcAdd * 100)}% Rend!`, 25);
        }
        // Culinarian Boss Relic: Searing Cleaver (Sear + Siphon + 3rd-Hit 4.2m Blazing Flambé Ring!)
        let scLvl = getMainHandEnch(attacker, 'rpg_pack:searing_cleaver');
        if (scLvl > 0) {
          try { if (typeof target.setRemainingFireTicks === 'function') target.setRemainingFireTicks(120); } catch (e) {}
          if (target.isOnFire() || enchHasEffect(target, 'minecraft:weakness')) {
            bonusPct += (scLvl >= 2 ? 0.35 : 0.22);
          }
          if (!_enchCleaverCd[auid] || (now - _enchCleaverCd[auid]) >= 30) {
            _enchCleaverCd[auid] = now;
            try { attacker.heal(scLvl >= 2 ? 4.0 : 2.5); } catch (e) {}
            spawnFx(target.level, 'FLAME', target.x, Number(target.y) + 1.0, target.z, 10, 0.35, 0.35, 0.35, 0.06);
            spawnFx(attacker.level, 'HEART', attacker.x, Number(attacker.y) + 1.3, attacker.z, 3, 0.25, 0.2, 0.25, 0.03);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.blaze.shoot', 0.5, 1.5);
          }
        }
        // Warrior & Culinarian 3rd/5th-Hit Melee Wave Relics
        let isFreshMeleeTick = (!_enchLastMeleeHitTick[auid] || (now - _enchLastMeleeHitTick[auid]) >= 3);
        if (isFreshMeleeTick) {
          _enchLastMeleeHitTick[auid] = now;
          if (scLvl > 0) {
            let fcnt = (_enchCleaverCount[auid] || 0) + 1;
            if (fcnt >= 3) {
              _enchCleaverCount[auid] = 0;
              let flDmg = amount * (1.0 + Math.max(-0.5, bonusPct)) * (scLvl >= 2 ? 0.68 : 0.45);
              let burned = enchSplashBurst(attacker, target, 4.8, flDmg, null, 0, 0, 0.40, 8, 'FLAME');
              try {
                let fBox = new EnchAABB(Number(target.x) - 4.8, Number(target.y) - 1.5, Number(target.z) - 4.8, Number(target.x) + 4.8, Number(target.y) + 2.5, Number(target.z) + 4.8);
                let fList = target.level.getEntitiesOfClass(EnchLivingEntity, fBox);
                for (let fi = 0; fi < fList.size(); fi++) {
                  let fe = fList.get(fi);
                  if (fe != null && fe.isAlive() && String(fe.uuid) !== auid && !(fe.isPlayer() && enchAreTeammates(attacker, fe))) {
                    if (typeof fe.setRemainingFireTicks === 'function') fe.setRemainingFireTicks(120);
                  }
                }
              } catch (ex) {}
              try { attacker.heal(scLvl >= 2 ? 6.5 : 4.5); } catch (e) {}
              attacker.potionEffects.add('minecraft:speed', 80, 0);
              spawnRingFx(target.level, 'FLAME', target.x, Number(target.y) + 0.7, target.z, 3.8, 24, 0.08);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.blaze.shoot', 0.85, 0.9);
              enchProcMsg(attacker, `§6[Blazing Flambé ${scLvl}] Scorched ${burned + 1} Foe(s) + Healed!`, 18);
            } else _enchCleaverCount[auid] = fcnt;
          }
          let swaveLvl = getMainHandEnch(attacker, 'rpg_pack:sundering_wave');
          if (swaveLvl > 0) {
            let scnt = (_enchSunderingCount[auid] || 0) + 1;
            if (scnt >= 3) {
              _enchSunderingCount[auid] = 0;
              let waveDmg = amount * (1.0 + Math.max(-0.5, bonusPct)) * (swaveLvl >= 2 ? 0.68 : 0.48);
              let waveHitSet = {};
              let swept = enchSplashBurst(attacker, target, 4.0, waveDmg, 'minecraft:slowness', 60, 1, 0.45, 8, 'CRIT', null, waveHitSet);
              // 16-Block Terrain-Piercing Shockwave Slash Beam straight along Warrior's look ray!
              let rayW = getPlayerLookRay(attacker);
              let wx2 = rayW.ox + rayW.lx * 16.0, wy2 = rayW.oy + rayW.ly * 16.0, wz2 = rayW.oz + rayW.lz * 16.0;
              drawHitscanBeamFx(attacker.level, rayW.ox + rayW.lx, rayW.oy - 0.15, rayW.oz + rayW.lz, wx2, wy2, wz2, 'SWEEP_ATTACK', 'CRIT');
              try {
                let wBox = new EnchAABB(
                  Math.min(rayW.ox, wx2) - 1.8, Math.min(rayW.oy, wy2) - 1.8, Math.min(rayW.oz, wz2) - 1.8,
                  Math.max(rayW.ox, wx2) + 1.8, Math.max(rayW.oy, wy2) + 1.8, Math.max(rayW.oz, wz2) + 1.8
                );
                let wList = attacker.level.getEntitiesOfClass(EnchLivingEntity, wBox);
                RpgBridge.inSplashBurst = true;
                try {
                  for (let wi = 0; wi < wList.size(); wi++) {
                    let we = wList.get(wi);
                    if (we == null || !we.isAlive() || String(we.uuid) === auid || String(we.uuid) === String(target.uuid) || waveHitSet[String(we.uuid)]) continue;
                    if (we.isPlayer() && enchAreTeammates(attacker, we)) continue;
                    let wtid = String(we.type).toLowerCase();
                    if (wtid.includes('villager') || wtid.includes('iron_golem') || wtid.includes('armor_stand')) continue;
                    let dx = Number(we.x) - rayW.ox, dy = (Number(we.y) + getEntityHeightSafe(we) * 0.5) - rayW.oy, dz = Number(we.z) - rayW.oz;
                    let pt = dx * rayW.lx + dy * rayW.ly + dz * rayW.lz;
                    if (pt < 1.5 || pt > 16.5) continue;
                    let px = rayW.ox + rayW.lx * pt - Number(we.x), py = rayW.oy + rayW.ly * pt - (Number(we.y) + getEntityHeightSafe(we) * 0.5), pz = rayW.oz + rayW.lz * pt - Number(we.z);
                    if ((px * px + py * py + pz * pz) <= 3.6) {
                      let wFinal = we.isPlayer() ? Math.min(waveDmg * 0.55, 18.0) : Math.min(waveDmg, 165.0);
                      let wds = attacker.level.damageSources().indirectMagic(attacker, attacker);
                      if (typeof we.hurt === 'function') we.hurt(wds, wFinal);
                      else we.attack(wds, wFinal);
                      we.potionEffects.add('minecraft:slowness', 60, 1);
                      swept++;
                    }
                  }
                } finally {
                  RpgBridge.inSplashBurst = false;
                }
              } catch (ex) {}
              spawnRingFx(target.level, 'CRIT', target.x, Number(target.y) + 0.6, target.z, 3.4, 20, 0.08);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.player.attack.sweep', 0.95, 0.8);
              enchProcMsg(attacker, `§6[Sundering Slash Wave ${swaveLvl}] Cleaved ${swept + 1} Target(s)!`, 18);
            } else _enchSunderingCount[auid] = scnt;
          }
          let ctLvl = getMainHandEnch(attacker, 'rpg_pack:crimson_tempest');
          if (ctLvl > 0) {
            let ccnt = (_enchTempestCount[auid] || 0) + 1;
            if (ccnt >= 5) {
              _enchTempestCount[auid] = 0;
              let vortexDmg = amount * (1.0 + Math.max(-0.5, bonusPct)) * (ctLvl >= 2 ? 0.68 : 0.48);
              let hitFoes = enchSplashBurst(attacker, target, 4.2, vortexDmg, null, 0, 0, 0.30, 8, 'DAMAGE_INDICATOR');
              let healTotal = Math.min(14.0, (hitFoes + 1) * (ctLvl >= 2 ? 5.5 : 3.5));
              try { attacker.heal(healTotal); } catch (e) {}
              spawnRingFx(target.level, 'DAMAGE_INDICATOR', target.x, Number(target.y) + 0.8, target.z, 3.6, 22, 0.06);
              spawnFx(target.level, 'SWEEP_ATTACK', target.x, Number(target.y) + 1.1, target.z, 4, 0.7, 0.3, 0.7, 0.0);
              spawnFx(attacker.level, 'HEART', attacker.x, Number(attacker.y) + 1.4, attacker.z, 5, 0.35, 0.25, 0.35, 0.04);
              playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.player.attack.crit', 0.9, 0.8);
              enchProcMsg(attacker, `§4[Crimson Tempest ${ctLvl}] Vortex Healed ${healTotal.toFixed(1)} HP!`, 20);
            } else _enchTempestCount[auid] = ccnt;
          }
        }
      }

      if (isSpellHit) {
        let echoLvl = getArmorSlotEnch(attacker, 'head', 'rpg_pack:arcane_echo');
        if (echoLvl > 0 && (!_enchEchoCd[auid] || (now - _enchEchoCd[auid]) >= 40)) {
          if (Math.random() < (echoLvl === 1 ? 0.12 : (echoLvl === 2 ? 0.22 : 0.32))) {
            _enchEchoCd[auid] = now; bonusPct += 0.30;
            spawnFx(target.level, 'WITCH', target.x, Number(target.y) + 1.1, target.z, 12, 0.35, 0.4, 0.35, 0.06);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.amethyst_block.chime', 0.75, 1.5);
            enchProcMsg(attacker, `§d[Arcane Echo ${echoLvl}] +30% Spell Resonance!`, 25);
          }
        }
        let slLvl = getArmorSlotEnch(attacker, 'head', 'rpg_pack:spell_leech');
        if (slLvl > 0 && (!_enchSpellLeechCd[auid] || (now - _enchSpellLeechCd[auid]) >= 50)) {
          _enchSpellLeechCd[auid] = now;
          try { attacker.heal(0.5 + slLvl * 0.5); } catch (e) {}
          spawnLineFx(target.level, 'ENCHANT', target.x, Number(target.y) + 1.0, target.z, attacker.x, Number(attacker.y) + 1.1, attacker.z, 7);
        }
        // Wizard Boss Relic: Chronomancy (Helmet) — TIME RUBBERBAND!
        let chrLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:chronomancy') : 0;
        if (chrLvl > 0) {
          let ccnt = (_enchChronoCount[auid] || 0) + 1;
          if (ccnt >= 3 && (!_enchChronoCd[auid] || (now - _enchChronoCd[auid]) >= 80)) {
            _enchChronoCount[auid] = 0;
            _enchChronoCd[auid] = now;
            bonusPct += (chrLvl >= 2 ? 0.18 : 0.10);
            let mx = Number(target.x), my = Number(target.y), mz = Number(target.z);
            let lvlRef = target.level;
            spawnHelixFx(lvlRef, 'ENCHANT', 'END_ROD', mx, my + 0.2, mz, 1.1, 2.4, 16);
            playFxSound(lvlRef, mx, my, mz, 'minecraft:block.note_block.chime', 0.8, 1.6);
            if (targetIsBoss || target.vehicle != null) {
              target.potionEffects.add('minecraft:slowness', 60, 1);
              target.potionEffects.add('minecraft:mining_fatigue', 70, 1);
              enchProcMsg(attacker, `§b[Chronomancy ${chrLvl}] Temporal Slow + Burst (Boss/Pilot)!`, 18);
            } else {
              enchProcMsg(attacker, `§b[Time Rubberband ${chrLvl}] Target Anchored — Rewinding in 2.5s!`, 18);
              if (target.isPlayer()) enchProcMsg(target, '§b[Chrono-Anchored!] You will be yanked back in 2.5s!', 15);
              scheduleV20Task(lvlRef, 50, () => {
                if (!isEntityAliveValid(target) || target.level !== lvlRef || target.vehicle != null) return;
              let cx = Number(target.x), cy = Number(target.y), cz = Number(target.z);
              let distPull = Math.sqrt(Math.pow(cx - mx, 2) + Math.pow(cy - my, 2) + Math.pow(cz - mz, 2));
              if (distPull <= 18.0 && distPull >= 0.8) {
                if (isSafeBlinkSpot(lvlRef, mx, my, mz)) {
                  drawHitscanBeamFx(lvlRef, cx, cy + 1.0, cz, mx, my + 1.0, mz, 'ENCHANT', 'REVERSE_PORTAL');
                  try {
                    target.fallDistance = 0.0;
                    if (typeof target.teleportTo === 'function') target.teleportTo(mx, my + 0.1, mz);
                    else setProjPosSafe(target, mx, my + 0.1, mz);
                  } catch (ex) {}
                  target.potionEffects.add('minecraft:slowness', 60, 1);
                  target.potionEffects.add('minecraft:mining_fatigue', 70, 1);
                  spawnHelixFx(lvlRef, 'REVERSE_PORTAL', 'ENCHANT', mx, my + 0.2, mz, 1.3, 2.5, 18);
                  playFxSound(lvlRef, mx, my, mz, 'minecraft:entity.enderman.teleport', 0.85, 0.85);
                  if (target.isPlayer()) enchProcMsg(target, '§b[Time Rewound!] Yanked Back by Chronomancy!', 15);
                }
              }
            });
            }
          } else if (ccnt < 3) _enchChronoCount[auid] = ccnt;
        }

        // Wizard Boss Relic: Astral Overdrive (Chest) — 6m GRAVITY YOINK (Levitation II 1.2s)!
        let aoLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'chest', 'rpg_pack:astral_overdrive') : 0;
        if (aoLvl > 0) {
          let acntG = (_enchAstralCount[auid] || 0) + 1;
          if (acntG >= 3 && (!_enchAstralCd[auid] || (now - _enchAstralCd[auid]) >= 90)) {
            _enchAstralCount[auid] = 0;
            _enchAstralCd[auid] = now;
            bonusPct += (aoLvl >= 2 ? 0.28 : 0.16);
            try {
              let gBox = new EnchAABB(Number(target.x) - 6.0, Number(target.y) - 3.0, Number(target.z) - 6.0, Number(target.x) + 6.0, Number(target.y) + 4.0, Number(target.z) + 6.0);
              let gList = target.level.getEntitiesOfClass(EnchLivingEntity, gBox);
              for (let i = 0; i < gList.size(); i++) {
                let ge = gList.get(i);
                if (ge == null || !ge.isAlive() || String(ge.uuid) === auid) continue;
                if (ge.isPlayer() && enchAreTeammates(attacker, ge)) continue;
                let gtid = String(ge.type).toLowerCase();
                if (gtid.includes('villager') || gtid.includes('iron_golem') || gtid.includes('armor_stand')) continue;
                ge.potionEffects.add('minecraft:levitation', 24, 1);
                launchEntityVelocity(ge, 0, 0.55, 0);
              }
            } catch (ex) {}
            spawnHelixFx(target.level, 'DRAGON_BREATH', 'END_ROD', target.x, Number(target.y) + 0.2, target.z, 2.2, 4.0, 22);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.shulker.shoot', 0.85, 0.75);
            enchProcMsg(attacker, `§5[Gravity Yoink ${aoLvl}] Launched Enemies into Mid-Air!`, 18);
          } else if (acntG < 3) _enchAstralCount[auid] = acntG;
        }

        // Wizard Boss Relic: Leyline Surge (Legs) — 4th spell Mirage Kiting (Speed II, Jump II + 1.5s Invis)!
        let leyLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'legs', 'rpg_pack:leyline_surge') : 0;
        if (leyLvl > 0) {
          if (_enchLeylineReady[auid] && now <= _enchLeylineReady[auid]) {
            bonusPct += (leyLvl >= 2 ? 0.35 : 0.22);
            spawnFx(target.level, 'SOUL_FIRE_FLAME', target.x, Number(target.y) + 1.1, target.z, 10, 0.35, 0.35, 0.35, 0.06);
          } else {
            let lcnt = (_enchLeylineCount[auid] || 0) + 1;
            if (lcnt >= 4 && (!_enchLeylineCd[auid] || (now - _enchLeylineCd[auid]) >= 240)) {
              _enchLeylineCount[auid] = 0;
              _enchLeylineCd[auid] = now;
              _enchLeylineReady[auid] = now + 100;
              bonusPct += (leyLvl >= 2 ? 0.35 : 0.22);
              attacker.potionEffects.add('minecraft:speed', 100, 1);
              attacker.potionEffects.add('minecraft:jump_boost', 100, 1);
              attacker.potionEffects.add('minecraft:invisibility', 30, 0);
              attacker.potionEffects.add('minecraft:regeneration', 100, 0);
              spawnHelixFx(attacker.level, 'SOUL_FIRE_FLAME', 'REVERSE_PORTAL', attacker.x, Number(attacker.y) + 0.2, attacker.z, 1.5, 2.4, 18);
              playFxSound(attacker.level, attacker.x, attacker.y, attacker.z, 'minecraft:block.beacon.power_select', 0.65, 1.3);
              enchProcMsg(attacker, `§b[Leyline Mirage ${leyLvl}] 5s Spell Surge + Speed II + Invis Flicker!`, 20);
            } else if (lcnt < 4) _enchLeylineCount[auid] = lcnt;
          }
        }

        // Wizard Boss Relic: Arcane Cataclysm (Head) — 4.5m Nova + 15m HEX CHAIN!
        let acLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:arcane_cataclysm') : 0;
        if (acLvl > 0) {
          let acnt = (_enchArcaneCatCount[auid] || 0) + 1;
          if (acnt >= 3) {
            _enchArcaneCatCount[auid] = 0;
            let novaHitSet = {};
            let burstDmg = amount * (1.0 + Math.max(-0.5, bonusPct)) * (acLvl >= 2 ? 0.65 : 0.45);
            enchSplashBurst(attacker, target, 4.5, burstDmg, 'minecraft:slowness', 60, 1, 0.45, 8, 'WITCH', null, novaHitSet);
            let chainDmg = amount * (1.0 + Math.max(-0.5, bonusPct)) * (acLvl >= 2 ? 0.55 : 0.38);
            let chainHitSet = {};
            let chained = enchSplashBurst(attacker, target, 15.0, chainDmg, 'minecraft:glowing', 100, 0, 0.0, acLvl >= 2 ? 4 : 3, 'DRAGON_BREATH', novaHitSet, chainHitSet);
            target.potionEffects.add('minecraft:darkness', 60, 0);
            target.potionEffects.add('minecraft:weakness', 70, 1);
            try {
              let hBox = new EnchAABB(Number(target.x) - 15.0, Number(target.y) - 5.0, Number(target.z) - 15.0, Number(target.x) + 15.0, Number(target.y) + 5.0, Number(target.z) + 15.0);
              let hList = target.level.getEntitiesOfClass(EnchLivingEntity, hBox);
              for (let hi = 0; hi < hList.size(); hi++) {
                let he = hList.get(hi);
                if (he != null && chainHitSet[String(he.uuid)]) {
                  he.potionEffects.add('minecraft:darkness', 60, 0);
                  he.potionEffects.add('minecraft:weakness', 70, 1);
                  he.potionEffects.add('minecraft:slowness', 60, 1);
                }
              }
            } catch (ex) {}
            spawnShockwaveFx(target.level, 'WITCH', 'DRAGON_BREATH', target.x, Number(target.y) + 0.8, target.z, 4.5);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.evoker.cast_spell', 0.85, 0.9);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.lightning_bolt.impact', 0.45, 1.6);
            enchProcMsg(attacker, `§d[Hex Chain Cataclysm ${acLvl}] Blinded & Chained ${chained} Foe(s)!`, 18);
          } else _enchArcaneCatCount[auid] = acnt;
        }

        // Wizard Boss Relic: Mirror Swap (Legs) — Every 4th spell within 24m SWAPS positions + Darkness!
        let msLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'legs', 'rpg_pack:mirror_swap') : 0;
        if (msLvl > 0 && dist <= 24.0 && !targetIsBoss && attacker.vehicle == null && target.vehicle == null && attacker.level === target.level) {
          let mcnt = (_enchMirrorSwapCount[auid] || 0) + 1;
          if (mcnt >= 4 && (!_enchMirrorSwapCd[auid] || (now - _enchMirrorSwapCd[auid]) >= 240)) {
            _enchMirrorSwapCount[auid] = 0;
            _enchMirrorSwapCd[auid] = now;
            let ax = Number(attacker.x), ay = Number(attacker.y), az = Number(attacker.z);
            let txS = Number(target.x), tyS = Number(target.y), tzS = Number(target.z);
            if (!isSafeBlinkSpot(target.level, ax, ay, az) || !isSafeBlinkSpot(target.level, txS, tyS, tzS)) {
              // Unsafe swap spot (lava/fire) — apply blind & speed without hazardous teleport!
              target.potionEffects.add('minecraft:darkness', 50, 0);
              attacker.potionEffects.add('minecraft:speed', 60, 1);
            } else {
            drawHitscanBeamFx(target.level, ax, ay + 1.0, az, txS, tyS + 1.0, tzS, 'PORTAL', 'WITCH');
            spawnHelixFx(target.level, 'PORTAL', 'END_ROD', ax, ay + 0.2, az, 1.2, 2.4, 16);
            spawnHelixFx(target.level, 'WITCH', 'PORTAL', txS, tyS + 0.2, tzS, 1.2, 2.4, 16);
            try {
              attacker.fallDistance = 0.0;
              target.fallDistance = 0.0;
              if (typeof attacker.teleportTo === 'function') attacker.teleportTo(txS, tyS + 0.15, tzS);
              else setProjPosSafe(attacker, txS, tyS + 0.15, tzS);
              if (typeof target.teleportTo === 'function') target.teleportTo(ax, ay + 0.15, az);
              else setProjPosSafe(target, ax, ay + 0.15, az);
            } catch (ex) {}
            }
            target.potionEffects.add('minecraft:darkness', 50, 0);
            attacker.potionEffects.add('minecraft:speed', 60, 1);
            playFxSound(target.level, txS, tyS, tzS, 'minecraft:entity.enderman.teleport', 0.90, 1.4);
            enchProcMsg(attacker, `§d[Mirror Swap ${msLvl}] Swapped Positions & Blinded Target!`, 18);
            if (target.isPlayer()) {
              let maskedMs = typeof RpgBridge.isMasked === 'function' && RpgBridge.isMasked(attacker);
              enchProcMsg(target, maskedMs ? '§d[Mirror Swapped!] Someone swapped places with you!' : '§d[Mirror Swapped!] A Wizard swapped places with you!', 15);
            }
          } else if (mcnt < 4) _enchMirrorSwapCount[auid] = mcnt;
        }

        // Wizard S+ APEX Boss Relic: Astral Obliteration (Helmet) — Every 4th spell on SAME target detonates Arcane Supernova (+45%/+70% Boss Nuke)!
        let aoObLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:astral_obliteration') : 0;
        if (aoObLvl > 0) {
          let tidOb = String(target.uuid);
          let recOb = _enchObliterationState[auid];
          if (recOb && recOb.tid === tidOb && (now - recOb.tick) <= 140) {
            recOb.hits++;
            recOb.tick = now;
          } else {
            recOb = { tid: tidOb, hits: 1, tick: now };
          }
          if (recOb.hits >= 4 && (!_enchObliterationCd[auid] || (now - _enchObliterationCd[auid]) >= 160)) {
            recOb.hits = 0;
            _enchObliterationCd[auid] = now;
            let baseOb = Math.max(8.0, amount * (1.0 + Math.max(-0.5, bonusPct)));
            let multOb = targetIsBoss ? (aoObLvl >= 2 ? 0.70 : 0.45) : (aoObLvl >= 2 ? 0.38 : 0.25);
            let nukeDmg = target.isPlayer() ? Math.min(baseOb * multOb * 0.65, 22.0) : Math.min(baseOb * (1.0 + multOb), 240.0);
            let lvlRefOb = target.level;
            spawnHelixFx(lvlRefOb, 'END_ROD', 'DRAGON_BREATH', target.x, Number(target.y) + 0.2, target.z, 1.5, 3.6, 20);
            playFxSound(lvlRefOb, target.x, target.y, target.z, 'minecraft:block.beacon.activate', 0.70, 1.65);
            enchProcMsg(attacker, `§d[ASTRAL OBLITERATION ${aoObLvl}] Supernova Branded — Detonating in 0.8s!`, 15);
            scheduleV20Task(lvlRefOb, 16, () => {
              if (!isEntityAliveValid(target) || !isEntityAliveValid(attacker) || target.level !== lvlRefOb) return;
              RpgBridge.inSplashBurst = true;
              try {
                let ods = lvlRefOb.damageSources().indirectMagic(attacker, attacker);
                try { target.invulnerableTime = 0; } catch (ie) {}
                if (typeof target.hurt === 'function') target.hurt(ods, nukeDmg);
                else target.attack(ods, nukeDmg);
              } catch (ex) {} finally {
                RpgBridge.inSplashBurst = false;
              }
              target.potionEffects.add('minecraft:weakness', 80, 1);
              target.potionEffects.add('minecraft:glowing', 100, 0);
              spawnBeaconFx(lvlRefOb, 'DRAGON_BREATH', 'END_ROD', target.x, Number(target.y) + 0.2, target.z, 3.2, 16.0);
              spawnStarburstFx(lvlRefOb, 'END_ROD', 'DRAGON_BREATH', target.x, Number(target.y) + 1.2, target.z, 3.8);
              spawnExpandingShockwaveFx(lvlRefOb, 'END_ROD', 'WITCH', target.x, Number(target.y) + 0.5, target.z, 4.4, true);
              playFxSound(lvlRefOb, target.x, target.y, target.z, 'minecraft:entity.generic.explode', 0.70, 0.70);
              playFxSound(lvlRefOb, target.x, target.y, target.z, 'minecraft:entity.warden.sonic_boom', 0.80, 1.25);
            });
          }
          _enchObliterationState[auid] = recOb;
        }

        // Wizard S+ APEX Boss Relic: Arcane Singularity (Chest) — Every 5th spell rips open 7m Void Singularity (yanks inward + detonates 1s later!)
        let asLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'chest', 'rpg_pack:arcane_singularity') : 0;
        if (asLvl > 0) {
          let sCnt = (_enchSingularityCount[auid] || 0) + 1;
          if (sCnt >= 5 && (!_enchSingularityCd[auid] || (now - _enchSingularityCd[auid]) >= 240)) {
            _enchSingularityCount[auid] = 0;
            _enchSingularityCd[auid] = now;
            let sxV = Number(target.x), syV = Number(target.y), szV = Number(target.z);
            let lvlRefV = target.level;
            // Immediate gravitational yank inward
            try {
              let vBox = new EnchAABB(sxV - 7.0, syV - 3.5, szV - 7.0, sxV + 7.0, syV + 4.5, szV + 7.0);
              let vList = lvlRefV.getEntitiesOfClass(EnchLivingEntity, vBox);
              for (let vi = 0; vi < vList.size(); vi++) {
                let ve = vList.get(vi);
                if (ve == null || !ve.isAlive() || String(ve.uuid) === auid) continue;
                if (ve.isPlayer() && enchAreTeammates(attacker, ve)) continue;
                let vtid = String(ve.type).toLowerCase();
                if (vtid.includes('villager') || vtid.includes('iron_golem') || vtid.includes('armor_stand')) continue;
                let vd = enchDist(target, ve);
                if (vd > 0.8 && vd <= 7.0) {
                  launchEntityVelocity(ve, ((sxV - Number(ve.x)) / vd) * 1.35, 0.34, ((szV - Number(ve.z)) / vd) * 1.35);
                }
                ve.potionEffects.add('minecraft:slowness', 65, 2);
              }
            } catch (ex) {}
            spawnHelixFx(lvlRefV, 'REVERSE_PORTAL', 'DRAGON_BREATH', sxV, syV + 0.2, szV, 2.8, 4.2, 24);
            spawnVortexImplosionFx(lvlRefV, 'WITCH', 'TRIAL_SPAWNER_DETECTION_OMINOUS', sxV, syV + 0.5, szV, 7.0);
            playFxSound(lvlRefV, sxV, syV, szV, 'minecraft:block.portal.trigger', 0.65, 1.5);
            enchProcMsg(attacker, `§5[ARCANE SINGULARITY ${asLvl}] Void Vortex Pulling — Detonating in 1.0s!`, 15);
            scheduleV20Task(lvlRefV, 20, () => {
              if (!isEntityAliveValid(attacker)) return;
              spawnExpandingShockwaveFx(lvlRefV, 'DRAGON_BREATH', 'WITCH', sxV, syV + 0.6, szV, 7.0, true);
              spawnStarburstFx(lvlRefV, 'TRIAL_SPAWNER_DETECTION_OMINOUS', 'END_ROD', sxV, syV + 1.2, szV, 4.2);
              spawnBeaconFx(lvlRefV, 'REVERSE_PORTAL', 'END_ROD', sxV, syV + 0.2, szV, 5.5, 12.0);
              playFxSound(lvlRefV, sxV, syV, szV, 'minecraft:entity.warden.sonic_boom', 0.85, 0.85);
              try {
                let dBoxV = new EnchAABB(sxV - 7.0, syV - 3.5, szV - 7.0, sxV + 7.0, syV + 4.5, szV + 7.0);
                let dListV = lvlRefV.getEntitiesOfClass(EnchLivingEntity, dBoxV);
                RpgBridge.inSplashBurst = true;
                try {
                  let vds = lvlRefV.damageSources().indirectMagic(attacker, attacker);
                  for (let vi = 0; vi < dListV.size(); vi++) {
                    let ve = dListV.get(vi);
                    if (ve == null || !ve.isAlive() || String(ve.uuid) === auid) continue;
                    if (ve.isPlayer() && enchAreTeammates(attacker, ve)) continue;
                    let vtid = String(ve.type).toLowerCase();
                    if (vtid.includes('villager') || vtid.includes('iron_golem') || vtid.includes('armor_stand')) continue;
                    let vDmg = (ve.isPlayer() ? (asLvl >= 2 ? 22.0 : 15.0) : (asLvl >= 2 ? 75.0 : 48.0)) * getRelicPowerScale(attacker, 'spell', ve.isPlayer());
                    try { ve.invulnerableTime = 0; } catch (ie) {}
                    if (typeof ve.hurt === 'function') ve.hurt(vds, vDmg);
                    else ve.attack(vds, vDmg);
                    ve.potionEffects.add('minecraft:darkness', 65, 0);
                    ve.potionEffects.add('minecraft:slowness', 65, 2);
                  }
                } finally {
                  RpgBridge.inSplashBurst = false;
                }
              } catch (ex) {}
            });
          } else if (sCnt < 5) _enchSingularityCount[auid] = sCnt;
        }

        // Wizard Boss Relic: Silence Hex (Helmet) — 25%/40% chance inflicts Nausea + jams Seeker & Boss Relics (3s)!
        let shxLvl = !isHexSilenced ? getArmorSlotEnch(attacker, 'head', 'rpg_pack:silence_hex') : 0;
        if (shxLvl > 0 && (!_enchSilenceHexCd[auid] || (now - _enchSilenceHexCd[auid]) >= 200)) {
          if (Math.random() < (shxLvl >= 2 ? 0.40 : 0.25)) {
            _enchSilenceHexCd[auid] = now;
            target.potionEffects.add('minecraft:nausea', 70, 0);
            target.potionEffects.add('minecraft:mining_fatigue', 60, 1);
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
            spawnHelixFx(target.level, 'WITCH', 'SOUL', target.x, Number(target.y) + 0.2, target.z, 1.3, 2.5, 18);
            playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.elder_guardian.curse', 0.45, 1.6);
            enchProcMsg(attacker, `§5[Silence Hex ${shxLvl}] Jammed Target's Relics & Lock (3s)!`, 18);
          }
        }
      }

      let frenzyLvl = getMainHandEnch(attacker, 'rpg_pack:blood_frenzy');
      if (frenzyLvl > 0 && targetIsBoss) attacker.potionEffects.add('minecraft:haste', 60, frenzyLvl >= 2 ? 1 : 0);
      if (bonusPct !== 0.0) amount *= Math.max(0.25, 1.0 + bonusPct);
    }

    // --- TIGHTENED PVP vs PVE GLOBAL BALANCE (delegated to 09_pvp_ruleset.js when loaded) ---
    let isPvpHandledBy09 = Boolean(RpgBridge.pvpRulesetV29) && target.isPlayer() && auid !== String(target.uuid); // [v24.31.2]
    if (target.isPlayer() && auid !== String(target.uuid) && !isPvpHandledBy09) {
      amount *= 0.58;
      let victimMax = Math.max(20.0, Number(target.maxHealth) || 20.0);
      let victimArmor = 0.0;
      try { victimArmor = typeof target.getArmorValue === 'function' ? (Number(target.getArmorValue()) || 0) : 0; } catch (e) {}
      let pvpCap = victimMax * (0.36 + Math.min(32.0, Math.max(0.0, victimArmor)) * 0.018);
      let wKey = auid + ':' + String(target.uuid), rec = _pvpBurstWindow[wKey];
      if (!rec || (now - rec.startTick) > 10) rec = { startTick: now, dmg: 0.0 };
      let remainingFull = Math.max(0.0, pvpCap - rec.dmg);
      if (amount > remainingFull) amount = remainingFull + (amount - remainingFull) * 0.25;
      rec.dmg += amount;
      _pvpBurstWindow[wKey] = rec;
    } else if (!target.isPlayer()) {
      amount = applyFinalBossSoftCap(target, amount, auid, now);
    }
    if (target.isPlayer() && !isPvpHandledBy09) {
      amount = applyBloodPactGuard(target, amount, now);
      if (amount < 0.0) { event.setCanceled(true); return; }
    }
    event.setAmount(amount);
  } catch (e) {}
};

let _enchIncomingLowOk = false;
if (EnchEventPriority != null) {
  try {
    NativeEvents.onEvent(EnchEventPriority.LOW, EnchIncomingEvent, handleEnchIncoming);
    _enchIncomingLowOk = true;
    _enchDiagStats.regMode = 'LOW';
  } catch (e) {
    console.warn('[ModpackGenGen] EventPriority.LOW fallback to NORMAL: ' + e);
  }
}
if (!_enchIncomingLowOk) {
  NativeEvents.onEvent(EnchIncomingEvent, handleEnchIncoming);
  _enchDiagStats.regMode = 'NORMAL';
}

// ============================================================================
// 5. POST-DAMAGE: SECOND WIND, LAST STAND, PRISMATIC RIFT, MARTYR'S VOW, UNYIELDING SOUL
// ============================================================================
NativeEvents.onEvent(EnchPostDamageEvent, event => {
  try {
    let target = event.getEntity();
    if (target == null || !target.isPlayer() || !target.isAlive() || target.level == null || target.level.clientSide) return;
    let hpRatio = Number(target.health) / Math.max(20.0, Number(target.maxHealth) || 20.0);
    let uid = String(target.uuid), now = enchGameTick(target.level);

    _enchDiagStats.postCalls++;
    let swLvl = getArmorSlotEnch(target, 'legs', 'rpg_pack:second_wind');
    if (swLvl > 0 && hpRatio <= 0.40 && (!_enchSecondWindCd[uid] || (now - _enchSecondWindCd[uid]) >= 700)) {
      _enchSecondWindCd[uid] = now;
      let dur = (1 + swLvl * 2) * 20;
      target.potionEffects.add('minecraft:regeneration', dur, 1);
      target.potionEffects.add('minecraft:speed', dur, 0);
      spawnFx(target.level, 'HAPPY_VILLAGER', target.x, Number(target.y) + 1.0, target.z, 12, 0.45, 0.5, 0.45, 0.05);
      playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.beacon.power_select', 0.65, 1.3);
      enchProcMsg(target, `§a[Second Wind ${swLvl}] Regen II + Speed Surge!`, 15);
    }

    // Artificer Boss Relic: Chrono-Repair Core (Chest/Backtank) — <=50% HP triggers Regen III + Abs + Repairs 25/50 dura!
    let crcLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:chrono_repair_core');
    if (crcLvl > 0 && hpRatio <= 0.50 && (!_enchChronoRepairCd[uid] || (now - _enchChronoRepairCd[uid]) >= 440)) {
      _enchChronoRepairCd[uid] = now;
      target.potionEffects.add('minecraft:regeneration', 65, 2);
      target.potionEffects.add('minecraft:absorption', 140, crcLvl >= 2 ? 2 : 1);
      let repAmt = crcLvl >= 2 ? 50 : 25;
      let rSlots = ['head', 'chest', 'legs', 'feet', 'mainhand', 'offhand'];
      for (let ri = 0; ri < rSlots.length; ri++) {
        let rst = getSlotItemSafe(target, rSlots[ri]);
        if (rst != null && !rst.isEmpty() && rst.isDamageableItem()) {
          let curD = typeof rst.getDamageValue === 'function' ? (Number(rst.getDamageValue()) || 0) : (Number(rst.damageValue) || 0);
          if (curD > 0) {
            let nxtD = Math.max(0, curD - repAmt);
            try { if (typeof rst.setDamageValue === 'function') rst.setDamageValue(nxtD); else rst.damageValue = nxtD; } catch (re) {}
          }
        }
      }
      spawnHelixFx(target.level, 'ELECTRIC_SPARK', 'HAPPY_VILLAGER', target.x, Number(target.y) + 0.2, target.z, 1.4, 2.4, 18);
      playFxSound(target.level, target.x, target.y, target.z, 'minecraft:block.anvil.use', 0.60, 1.45);
      enchProcMsg(target, `§b[Chrono-Repair Core ${crcLvl}] Nanite Overdrive (+Regen III + Repaired ${repAmt} Dura)!`, 15);
    }

    let lsLvl = getArmorSlotEnch(target, 'chest', 'rpg_pack:last_stand');
    if (lsLvl > 0 && hpRatio <= 0.35 && (!_enchLastStandCd[uid] || (now - _enchLastStandCd[uid]) >= 600)) {
      _enchLastStandCd[uid] = now;
      target.potionEffects.add('minecraft:resistance', 120, 1);
      target.potionEffects.add('minecraft:absorption', 160, lsLvl >= 2 ? 2 : 1);
      target.potionEffects.add('minecraft:regeneration', 100, 1);
      removeMobEffectSafe(target, 'minecraft:wither');
      removeMobEffectSafe(target, 'minecraft:poison');
      removeMobEffectSafe(target, 'minecraft:weakness');
      spawnRingFx(target.level, 'TOTEM_OF_UNDYING', target.x, Number(target.y) + 1.0, target.z, 1.8, 20, 0.12);
      spawnFx(target.level, 'FLAME', target.x, Number(target.y) + 1.0, target.z, 14, 0.4, 0.5, 0.4, 0.08);
      playFxSound(target.level, target.x, target.y, target.z, 'minecraft:item.totem.use', 0.65, 1.2);
      enchProcMsg(target, `§6[Last Stand ${lsLvl}] Saved! Resistance II + Absorption + Regen II!`, 10);
    }

    // Wizard Boss Relic: Prismatic Rift (Boots) — <= 45% HP Frost Nova + Safe 9-Block Escape Phase-Blink + 1.5s Resistance III!
    let prLvl = getArmorSlotEnch(target, 'feet', 'rpg_pack:prismatic_rift');
    if (prLvl > 0 && hpRatio <= 0.45 && (!_enchRiftCd[uid] || (now - _enchRiftCd[uid]) >= 240)) {
      _enchRiftCd[uid] = now;
      let ox = Number(target.x), oy = Number(target.y), oz = Number(target.z);
      target.potionEffects.add('minecraft:invisibility', 80, 0);
      target.potionEffects.add('minecraft:speed', 90, 1);
      target.potionEffects.add('minecraft:absorption', 100, prLvl >= 2 ? 2 : 1);
      target.potionEffects.add('minecraft:resistance', 30, 2);
      enchSplashBurst(target, target, 5.5, prLvl >= 2 ? 30.0 : 18.0, 'minecraft:slowness', 100, 2, 0.95, 10, 'SNOWFLAKE', null, null, 'spell');
      spawnRingFx(target.level, 'SNOWFLAKE', ox, oy + 0.8, oz, 4.6, 24, 0.08);
      spawnFx(target.level, 'REVERSE_PORTAL', ox, oy + 1.0, oz, 20, 0.5, 0.5, 0.5, 0.10);
      let dirX = 0, dirZ = 0;
      try {
        let attP = getAnyAttackerSafe(event.getSource());
        if (attP != null && String(attP.uuid) !== uid) {
          dirX = ox - Number(attP.x); dirZ = oz - Number(attP.z);
        } else {
          let rLook = getPlayerLookRay(target);
          dirX = -rLook.lx; dirZ = -rLook.lz;
        }
      } catch (e) {}
      let dLen = Math.sqrt(dirX * dirX + dirZ * dirZ);
      let blinked = false;
      if (dLen > 0.05 && target.vehicle == null) {
        dirX /= dLen; dirZ /= dLen;
        for (let bDist = 9.0; bDist >= 2.5; bDist -= 1.0) {
          let bx = ox + dirX * bDist, by = oy + 0.3, bz = oz + dirZ * bDist;
          if (isSafeBlinkSpot(target.level, bx, by, bz)) {
            drawHitscanBeamFx(target.level, ox, oy + 1.0, oz, bx, by + 1.0, bz, 'REVERSE_PORTAL', 'SNOWFLAKE');
            try {
              target.fallDistance = 0.0;
              if (typeof target.teleportTo === 'function') target.teleportTo(bx, by, bz);
              else setProjPosSafe(target, bx, by, bz);
            } catch (ex) {}
            spawnFx(target.level, 'REVERSE_PORTAL', bx, by + 1.0, bz, 16, 0.4, 0.5, 0.4, 0.08);
            blinked = true;
            break;
          }
        }
      }
      playFxSound(target.level, target.x, target.y, target.z, 'minecraft:entity.enderman.teleport', 0.90, 1.25);
      enchProcMsg(target, blinked ? `§b[Prismatic Rift ${prLvl}] Frost Nova + 9m Phase-Blink Escape!` : `§b[Prismatic Rift ${prLvl}] Frost Nova + Shadow Warp!`, 15);
    }

    // Vanguard Boss Relic: Martyr's Vow (Helmet) — protects nearby teammate (26m) dropping <= 45% HP!
    if (hpRatio <= 0.45) {
      let pls = target.level.players;
      for (let i = 0; i < pls.size(); i++) {
        let guardian = pls.get(i);
        if (guardian == null || !guardian.isAlive() || String(guardian.uuid) === uid) continue;
        if (!enchAreTeammates(target, guardian) || enchDist(target, guardian) > 26.0) continue;
        let mvLvl = getArmorSlotEnch(guardian, 'head', 'rpg_pack:martyr_vow');
        let guid = String(guardian.uuid);
        if (mvLvl > 0 && (!_enchMartyrCd[guid] || (now - _enchMartyrCd[guid]) >= 280)) {
          _enchMartyrCd[guid] = now;
          target.potionEffects.add('minecraft:absorption', 140, 2);
          target.potionEffects.add('minecraft:regeneration', 120, 1);
          target.potionEffects.add('minecraft:resistance', 120, 0);
          try { guardian.heal(mvLvl >= 2 ? 8.0 : 5.0); } catch (e) {}
          spawnLineFx(target.level, 'END_ROD', guardian.x, Number(guardian.y) + 1.3, guardian.z, target.x, Number(target.y) + 1.2, target.z, 12);
          spawnPillarFx(target.level, 'TOTEM_OF_UNDYING', target.x, Number(target.y) + 0.3, target.z, 3.0, 8);
          playFxSound(target.level, target.x, target.y, target.z, 'minecraft:item.totem.use', 0.55, 1.4);
          enchProcMsg(guardian, `§e[Martyr's Vow ${mvLvl}] Shielded Teammate + Healed!`, 20);
          enchProcMsg(target, `§e[Martyr's Vow] A Vanguard Ally Shielded You!`, 20);
          break;
        }
      }
    }

    let usLvl = getArmorSlotEnch(target, 'feet', 'rpg_pack:unyielding_soul');
    if (usLvl > 0 && EnchMobEffectInstance != null && (!_enchUnyieldingCd[uid] || (now - _enchUnyieldingCd[uid]) >= 40)) {
      let trimmedAny = false;
      let keepRatio = 1.0 - (usLvl * 0.20);
      let debuffs = ['minecraft:slowness', 'minecraft:weakness', 'minecraft:poison'];
      for (let i = 0; i < debuffs.length; i++) {
        let rl = EnchResourceLocation.tryParse(debuffs[i]);
        if (rl == null) continue;
        let opt = EnchBuiltInRegistries.MOB_EFFECT.getHolder(rl);
        if (opt == null || !opt.isPresent()) continue;
        let inst = target.getEffect(opt.get());
        if (inst != null) {
          let dur = Number(inst.getDuration()) || 0;
          let amp = Number(inst.getAmplifier()) || 0;
          if (dur > 25) {
            let trimmed = Math.max(15, Math.floor(dur * keepRatio));
            if (trimmed < dur - 5) {
              target.removeEffect(opt.get());
              target.addEffect(new EnchMobEffectInstance(opt.get(), trimmed, amp));
              trimmedAny = true;
            }
          }
        }
      }
      if (trimmedAny) _enchUnyieldingCd[uid] = now;
    }
  } catch (e) {}
});

EntityEvents.death(event => {
  try {
    let entity = event.entity;
    if (entity == null || !entity.isLiving() || entity.level == null || entity.level.clientSide) return;
    let etidD = String(entity.type).toLowerCase();
    if (etidD.includes('armor_stand') || etidD.includes('dummy')) return;
    let killer = getSourcePlayerSafe(event.source);
    if (killer == null || String(killer.uuid) === String(entity.uuid)) return;
    let frenzyLvl = getMainHandEnch(killer, 'rpg_pack:blood_frenzy');
    if (frenzyLvl > 0) {
      killer.potionEffects.add('minecraft:strength', 160, frenzyLvl >= 2 ? 1 : 0);
      killer.potionEffects.add('minecraft:speed', 160, frenzyLvl >= 2 ? 1 : 0);
      killer.potionEffects.add('minecraft:haste', 160, 0);
      try { killer.heal(frenzyLvl >= 2 ? 5.0 : 3.0); } catch (e) {}
      spawnFx(killer.level, 'FLAME', killer.x, Number(killer.y) + 1.0, killer.z, 12, 0.4, 0.4, 0.4, 0.06);
      spawnFx(killer.level, 'DAMAGE_INDICATOR', entity.x, Number(entity.y) + 1.0, entity.z, 8, 0.35, 0.35, 0.35, 0.08);
      playFxSound(killer.level, killer.x, killer.y, killer.z, 'minecraft:entity.blaze.shoot', 0.55, 0.7);
      enchProcMsg(killer, `§c[Blood Frenzy ${frenzyLvl}] Rampage Active!`, 30);
    }
    let pgKillLvl = getMainHandEnch(killer, 'rpg_pack:phantom_guillotine');
    if (pgKillLvl > 0) {
      let kuid = String(killer.uuid);
      delete _enchShadowLungeCd[kuid];
      killer.potionEffects.add('minecraft:speed', 60, 1);
      spawnHelixFx(killer.level, 'DAMAGE_INDICATOR', 'SWEEP_ATTACK', killer.x, Number(killer.y) + 0.2, killer.z, 1.3, 2.2, 16);
      playFxSound(killer.level, killer.x, killer.y, killer.z, 'minecraft:block.amethyst_block.chime', 0.80, 1.5);
      enchProcMsg(killer, `§4[Phantom Guillotine ${pgKillLvl}] Execution Kill — Shadow-Lunge RESET!`, 15);
    }
  } catch (e) {}
});

// ============================================================================
// 6. SERVER TICK: HOMING, SOLID-BLOCK WALL-PHASE, THERMAL SCOPE, TESLA COIL & REPAIR
// ============================================================================
// ============================================================================
// [v24.13] SEPARATE PERSONAL RELIC COOLDOWN BAR (Top-of-Screen ServerBossEvent!)
//          Auto-hides when all relics are ready; flashes green "All Relics Ready!"
// ============================================================================
function updatePlayerCooldownBar(player, now) {
  if (player == null || EnchServerBossEvent == null || EnchBossBarColor == null || EnchBossBarOverlay == null || EnchComponent == null) return;
  let uid = String(player.uuid);
  let lungeTot = 110;
  if (_enchShadowLungeCd[uid]) {
    let tcLvlBar = getMainHandEnch(player, 'rpg_pack:titan_cleave');
    if (tcLvlBar >= 2) lungeTot = 80;
  }

  // [v24.19] Exact 1:1 synced cooldown durations matching every relic check in 07!
  let tracked = [
    ['Leap', _enchWarlordLeapCd[uid], 160],
    ['Lunge', _enchShadowLungeCd[uid], lungeTot],
    ['BloodPact', _enchBloodPactCd[uid], 700],
    ['Charge', _enchVanguardChargeCd[uid], 180],
    ['Gravity', _enchGravityBastionCd[uid], 200],
    ['Earthshaker', _enchEarthshakerCd[uid], 140],
    ['Citadel', _enchCitadelCd[uid], 360],
    ['LastStand', _enchLastStandCd[uid], 600],
    ['Rift', _enchRiftBlinkCd[uid], 180],
    ['NullParry', _enchNullBarrierCd[uid], 280],
    ['Chrono', _enchChronoCd[uid], 80],
    ['GaleDash', _enchGaleDashCd[uid], 100],
    ['Zephyr', _enchZephyrCd[uid], 160],
    ['Tempest', _enchTempestBarrageCd[uid], 110],
    ['Eclipse', _enchEclipseVolleyCd[uid], 110],
    ['Roll', _enchOutlawRollCd[uid], 120],
    ['Kevlar', _enchKevlarCd[uid], 220],
    ['Thrusters', _enchThrusterCd[uid], 140],
    ['Orbital', _enchOrbitalLaserCd[uid], 240],
    ['ChronoRep', _enchChronoRepairCd[uid], 440],
    ['Pepper', _enchPepperSprayCd[uid], 180],
    ['Broth', _enchBrothCd[uid], 240]
  ];

  let active = [];
  let maxFrac = 0.0;
  for (let i = 0; i < tracked.length; i++) {
    let [name, startT, totalT] = tracked[i];
    if (!startT) continue;
    let rem = totalT - (now - startT);
    if (rem > 0) {
      active.push({ name: name, rem: rem, total: totalT });
      let f = rem / totalT;
      if (f > maxFrac) maxFrac = f;
    }
  }

  let bar = _playerCdBars[uid];
  if (active.length > 0) {
    active.sort((a, b) => a.rem - b.rem);
    let parts = [];
    let lim = Math.min(4, active.length);
    for (let k = 0; k < lim; k++) {
      let secs = (active[k].rem / 20.0).toFixed(1);
      parts.push(`§e${active[k].name} §f${secs}s`);
    }
    let titleStr = '§b⚡ Cooldowns: ' + parts.join(' §8| ');
    try {
      if (!bar) {
        bar = new EnchServerBossEvent(EnchComponent.literal(titleStr), EnchBossBarColor.BLUE, EnchBossBarOverlay.PROGRESS);
        bar.setDarkenScreen(false);
        bar.setPlayBossMusic(false);
        bar.setCreateWorldFog(false);
        bar.addPlayer(player);
        _playerCdBars[uid] = bar;
        _playerCdBarRef[uid] = player;
      } else {
        // [v24.19] Re-attach after death/respawn or dimension transfer (new ServerPlayer instance!)
        if (_playerCdBarRef[uid] !== player) {
          try { bar.removeAllPlayers(); } catch (er0) {}
          bar.addPlayer(player);
          _playerCdBarRef[uid] = player;
        }
        bar.setName(EnchComponent.literal(titleStr));
        bar.setColor(EnchBossBarColor.BLUE);
      }
      bar.setProgress(Math.max(0.0, Math.min(1.0, maxFrac)));
      bar.setVisible(true);
      _playerCdBarHadCd[uid] = now;
    } catch (e) {}
  } else if (bar != null) {
    try {
      if (_playerCdBarRef[uid] !== player) {
        try { bar.removeAllPlayers(); } catch (er1) {}
        bar.addPlayer(player);
        _playerCdBarRef[uid] = player;
      }
      let lastCdT = _playerCdBarHadCd[uid] || 0;
      if (lastCdT > 0 && (now - lastCdT) <= 25) {
        bar.setName(EnchComponent.literal('§a✦ All Relics Ready!'));
        bar.setColor(EnchBossBarColor.GREEN);
        bar.setProgress(1.0);
        bar.setVisible(true);
      } else {
        bar.setVisible(false);
        delete _playerCdBarHadCd[uid];
      }
    } catch (e) {}
  }
}

PlayerEvents.loggedOut(event => {
  try {
    let p = event.player;
    if (p == null) return;
    let uid = String(p.uuid);
    let bar = _playerCdBars[uid];
    if (bar != null) {
      try { bar.removeAllPlayers(); } catch (e1) {}
      delete _playerCdBars[uid];
    }
    delete _playerCdBarRef[uid];
    delete _playerCdBarHadCd[uid];
  } catch (e) {}
});

ServerEvents.tick(event => {
  try {
    // --- 0. Process v20.5 Re-Entrancy-Safe Delayed Task Queue ---
    if (_v20DelayedTasks.length > 0) {
      let batch = _v20DelayedTasks;
      _v20DelayedTasks = [];
      let dueNow = [];
      for (let ti = 0; ti < batch.length; ti++) {
        let task = batch[ti];
        if (!task || task.level == null) continue;
        let curT = enchGameTick(task.level);
        if (curT >= task.dueTick) dueNow.push(task);
        else _v20DelayedTasks.push(task);
      }
      for (let di = 0; di < dueNow.length; di++) {
        try { dueNow[di].fn(); } catch (e) {}
      }
    }
    if (_v20VfxTasks.length > 0) {
      let vBatch = _v20VfxTasks;
      _v20VfxTasks = [];
      let vDue = [];
      for (let vi = 0; vi < vBatch.length; vi++) {
        let vt = vBatch[vi];
        if (!vt || vt.level == null) continue;
        if (enchGameTick(vt.level) >= vt.dueTick) vDue.push(vt);
        else _v20VfxTasks.push(vt);
      }
      for (let vd = 0; vd < vDue.length; vd++) {
        try { vDue[vd].fn(); } catch (e) {}
      }
    }

    // --- 00. Every Tick: [v24.7] Zero-Conflict Crouch-Gesture Detector (Immune to Swift Strikes / Bow Draw / Shield Block!) ---
    let plsG = event.server.players;
    if (plsG.size() === 0) return;
    for (let gi = 0; gi < plsG.size(); gi++) {
      let gp = plsG.get(gi);
      if (gp == null || !gp.isAlive() || gp.level == null) continue;
      let guid = String(gp.uuid);
      let gNow = enchGameTick(gp.level);
      let gCrouch = false;
      try { gCrouch = (typeof gp.isShiftKeyDown === 'function' && gp.isShiftKeyDown()) || Boolean(gp.isCrouching()); } catch (ec) {}
      let gs = _enchGestureState[guid];
      if (!gs) { gs = { prevCrouch: gCrouch, wasAirStanding: false, lastTapTick: 0, dismountLockUntil: 0 }; _enchGestureState[guid] = gs; }
      if (gp.vehicle != null) {
        // Suppress movement dash gestures while riding AND for 12 ticks after dismounting,
        // EXCEPT allow Artificer Orbital Laser (Paint / Fire) via Double-Tap Shift inside a Mech!
        gs.dismountLockUntil = gNow + 12;
        if (gCrouch && !gs.prevCrouch) {
          if (gs.lastTapTick > 0 && (gNow - gs.lastTapTick) <= 12) {
            gs.lastTapTick = 0;
            triggerOrbitalManual(gp, gNow);
          } else {
            gs.lastTapTick = gNow;
          }
        }
        gs.prevCrouch = gCrouch;
        gs.wasAirStanding = false;
        continue;
      }
      if (gs.dismountLockUntil && gNow <= gs.dismountLockUntil) {
        gs.prevCrouch = gCrouch;
        continue;
      }
      let gOnG = true;
      try { if (typeof gp.onGround === 'function') gOnG = gp.onGround(); else if (gp.onGround !== undefined) gOnG = Boolean(gp.onGround); } catch (e) {}

      if (gOnG) {
        gs.wasAirStanding = false;
      } else if (!gCrouch && !gs.prevCrouch) {
        gs.wasAirStanding = true;
      }

      // Detect fresh Shift press edge (false -> true)
      if (gCrouch && !gs.prevCrouch) {
        let gMhSt = getSlotItemSafe(gp, 'mainhand');
        let gOhSt = getSlotItemSafe(gp, 'offhand');
        let gMhId = gMhSt != null && !gMhSt.isEmpty() ? String(gMhSt.id).toLowerCase() : '';
        let gOhId = gOhSt != null && !gOhSt.isEmpty() ? String(gOhSt.id).toLowerCase() : '';

        // A) MID-AIR CROUCH TAP (Jump -> Tap Shift): Jet Thrusters (Artificer) OR Warlord's Leap (Warrior)!
        if (!gOnG && gs.wasAirStanding) {
          gs.wasAirStanding = false;
          if (triggerShockwaveThrusters(gp, gNow)) {
            gs.lastTapTick = 0;
          } else if (isMeleeWeaponId(gMhId) && triggerWarlordsLeap(gp, gNow)) {
            gs.lastTapTick = 0;
          }
        } else if (gOnG) {
          // B) GROUND DOUBLE-TAP CROUCH (Shift x2 within 0.6s): Immune to Swift Strikes, Bow Draw & Shield Block!
          if (gs.lastTapTick > 0 && (gNow - gs.lastTapTick) <= 12) {
            gs.lastTapTick = 0;
            if (isMeleeWeaponId(gMhId) && triggerTitansCleaveBlink(gp, gNow)) {
              // Titan's Cleave Shadow-Lunge fired!
            } else if ((gMhId.includes('bow') || gMhId.includes('arbalest') || gMhId.includes('rainfall') || gMhId.includes('wrath_of_the_desert')) && triggerWindpiercerDash(gp, gNow)) {
              // Archer Gale Dash fired!
            } else if ((isShieldItemId(gMhId) || isShieldItemId(gOhId)) && triggerVanguardCharge(gp, gNow)) {
              // Vanguard Charge fired!
            } else if (triggerOutlawsRoll(gp, gNow)) {
              // Gunslinger Outlaw's Roll fired!
            } else {
              // Artificer Orbital Laser 2-Stage (Shift x2 to Paint spot, Shift x2 or Right-Click to Fire — works empty-handed anywhere!)
              triggerOrbitalManual(gp, gNow);
            }
          } else {
            gs.lastTapTick = gNow;
          }
        }
      }
      gs.prevCrouch = gCrouch;
    }

    // --- 00b. Every 5 Ticks (0.25s): [v24.13] Personal Relic Cooldown Bar Update ---
    _cdBarTickCounter++;
    if (_cdBarTickCounter >= 5) {
      _cdBarTickCounter = 0;
      let plsCd = event.server.players;
      for (let ci = 0; ci < plsCd.size(); ci++) {
        let cp = plsCd.get(ci);
        if (cp == null || !cp.isAlive() || cp.level == null) continue;
        updatePlayerCooldownBar(cp, enchGameTick(cp.level));
      }
    }

    // --- 0a. Every 20 Ticks (1s): [v24.6] Oath-Gated Passive Attribute Sync & Off-Class Relic Warning ---
    _oathAttrCounter++;
    if (_oathAttrCounter >= 20) {
      _oathAttrCounter = 0;
      let plsO = event.server.players;
      for (let oi = 0; oi < plsO.size(); oi++) {
        let p = plsO.get(oi);
        if (p == null || !p.isAlive() || p.level == null) continue;
        // All 3 getters enforce canPlayerUseEnch(p, id) -> 0 for any off-class player!
        let chrL = getArmorSlotEnch(p, 'head', 'rpg_pack:chronomancy');
        let aoL = getArmorSlotEnch(p, 'chest', 'rpg_pack:astral_overdrive');
        let fbL = getArmorSlotEnch(p, 'chest', 'rpg_pack:feast_blessing');
        syncOathAttrMod(p, 'irons_spellbooks:cooldown_reduction', 'rpg_pack:oath_chronomancy_cdr', chrL * 0.07, 'ADD_MULTIPLIED_BASE');
        syncOathAttrMod(p, 'irons_spellbooks:spell_power', 'rpg_pack:oath_astral_sp', aoL * 0.10, 'ADD_MULTIPLIED_BASE');
        syncOathAttrMod(p, 'irons_spellbooks:max_mana', 'rpg_pack:oath_astral_mana', aoL * 75.0, 'ADD_VALUE');
        syncOathAttrMod(p, 'apothic_attributes:healing_received', 'rpg_pack:oath_feast_heal', fbL * 0.12, 'ADD_VALUE');
        syncOathAttrMod(p, 'minecraft:generic.max_health', 'rpg_pack:oath_feast_hp', fbL * 4.0, 'ADD_VALUE');

        // Periodic reminder (once per 20s) if player equips/holds an off-class Boss Relic handed to them by another player
        let nowO = enchGameTick(p.level);
        let puidO = String(p.uuid);
        // [v24.28 PERF] Only scan all 6 equipment slots once every 10s (200 ticks) instead of every 1s!
        if (!_enchOffClassWarnCd[puidO] || (nowO - _enchOffClassWarnCd[puidO]) >= 200) {
          _enchOffClassWarnCd[puidO] = nowO;
          let checkSlots = ['mainhand', 'offhand', 'head', 'chest', 'legs', 'feet'];
          for (let cs = 0; cs < checkSlots.length; cs++) {
            let offRelic = findOffClassRelicOnStack(p, getSlotItemSafe(p, checkSlots[cs]));
            if (offRelic) {
              _enchOffClassWarnCd[puidO] = nowO + 200;
              let req = RELIC_REQUIRED_OATH[offRelic];
              let reqName = Array.isArray(req) ? req.map(r => OATH_DISPLAY_NAMES[r] || r).join('/') : (OATH_DISPLAY_NAMES[req] || req);
              enchProcMsg(p, `§c[Oath Lock] Off-Class Relic (${offRelic.replace('rpg_pack:', '')}) is INACTIVE — Needs ${reqName} Oath!`, 40);
              break;
            }
          }
        }
      }
    }

    // --- 0b. Process Active World Zones (Every 10 Ticks: Vanguard Citadel Dome & Culinarian Aromatic Broth) ---
    _zoneTickCounter++;
    if (_zoneTickCounter >= 10) {
      _zoneTickCounter = 0;
      if (_v20ActiveZones.length > 0) {
        let keepZones = [];
        for (let zi = 0; zi < _v20ActiveZones.length; zi++) {
          let zn = _v20ActiveZones[zi];
          if (!zn || zn.level == null) continue;
          let curT = enchGameTick(zn.level);
          if (curT > zn.endTick) continue;
          keepZones.push(zn);
          let owner = findPlayerByUuid(zn.level, zn.ownerUuid);
          let plsZ = zn.level.players;
          if (zn.type === 'citadel') {
            spawnRingFx(zn.level, 'END_ROD', zn.x, zn.y + 0.3, zn.z, zn.radius, 22, 0.02);
            for (let pi = 0; pi < plsZ.size(); pi++) {
              let ally = plsZ.get(pi);
              if (ally == null || !ally.isAlive()) continue;
              if (owner != null && !enchAreTeammates(owner, ally)) continue;
              let d = Math.sqrt(Math.pow(Number(ally.x) - zn.x, 2) + Math.pow(Number(ally.z) - zn.z, 2));
              if (d <= zn.radius) {
                ally.potionEffects.add('minecraft:resistance', 30, 1);
                ally.potionEffects.add('minecraft:absorption', 40, zn.lvl >= 2 ? 1 : 0);
              }
            }
          } else if (zn.type === 'broth') {
            spawnRingFx(zn.level, 'CAMPFIRE_COSY_SMOKE', zn.x, zn.y + 0.4, zn.z, zn.radius, 18, 0.03);
            spawnFx(zn.level, 'HEART', zn.x, zn.y + 1.0, zn.z, 6, zn.radius * 0.4, 0.4, zn.radius * 0.4, 0.03);
            for (let pi = 0; pi < plsZ.size(); pi++) {
              let ally = plsZ.get(pi);
              if (ally == null || !ally.isAlive()) continue;
              if (owner != null && !enchAreTeammates(owner, ally)) continue;
              let d = Math.sqrt(Math.pow(Number(ally.x) - zn.x, 2) + Math.pow(Number(ally.z) - zn.z, 2));
              if (d <= zn.radius) {
                try {
                  if (zn.ownerUuid) {
                    ally.persistentData.putString('rpg_last_healer_uuid', zn.ownerUuid);
                    ally.persistentData.putLong('rpg_last_healer_tick', curT);
                  }
                  ally.heal(zn.lvl >= 2 ? 3.5 : 2.0);
                } catch (e) {}
                removeMobEffectSafe(ally, 'minecraft:poison');
                removeMobEffectSafe(ally, 'minecraft:wither');
                removeMobEffectSafe(ally, 'minecraft:darkness');
                removeMobEffectSafe(ally, 'minecraft:weakness');
              }
            }
          }
        }
        _v20ActiveZones = keepZones;
      }
    }

    // --- 0c. Ghost Ghillie Stealth, Quickdraw Swap & Sniper Displacement Exhaustion (Every 6 Ticks) ---
    _ghillieTickCounter++;
    if (_ghillieTickCounter >= 6) {
      _ghillieTickCounter = 0;
      let plsG = event.server.players;
      for (let i = 0; i < plsG.size(); i++) {
        let p = plsG.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let puid = String(p.uuid);
        let nowT = enchGameTick(p.level);
        let mhSt = getSlotItemSafe(p, 'mainhand');
        let mhId = mhSt != null && !mhSt.isEmpty() ? String(mhSt.id).toLowerCase() : '';

        let qdRec = _enchQuickdrawState[puid];
        if (!qdRec || qdRec.lastItem !== mhId) {
          _enchQuickdrawState[puid] = { lastItem: mhId, swapTick: nowT };
        }

        let px = Number(p.x), py = Number(p.y), pz = Number(p.z);
        let lp = _sniperLastPos[puid];
        if (lp != null && _lastSniperShotTick[puid] && (nowT - _lastSniperShotTick[puid]) <= 80) {
          let moved = Math.sqrt(Math.pow(px - lp.x, 2) + Math.pow(pz - lp.z, 2));
          if (moved >= 5.5 && p.vehicle == null && (!_sniperExhaustCd[puid] || (nowT - _sniperExhaustCd[puid]) >= 40)) {
            _sniperExhaustCd[puid] = nowT;
            RpgBridge.inSelfDebuff = true; // [v24.31.2-disp]
            try { p.potionEffects.add('minecraft:slowness', 55, 1); p.potionEffects.add('minecraft:weakness', 55, 0); } finally { RpgBridge.inSelfDebuff = false; }
            spawnFx(p.level, 'SMOKE', px, py + 1.0, pz, 10, 0.4, 0.4, 0.4, 0.04);
            enchProcMsg(p, '§c[Sniper Exhaustion] High-speed escape right after sniping slowed you (2.5s)!', 20);
          }
        }
        _sniperLastPos[puid] = { x: px, y: py, z: pz };

        let ggLvl = getArmorSlotEnch(p, 'legs', 'rpg_pack:ghost_ghillie');
        if (ggLvl > 0) {
          let rec = _enchGhillieState[puid] || { crouchTicks: 0, cloaked: false, lvl: ggLvl, lockUntil: 0, x: px, z: pz };
          rec.lvl = ggLvl;
          let holdingSniper = mhId.startsWith('scguns:') || mhId === 'reliquary:handgun';
          let movedDist = Math.sqrt(Math.pow(px - rec.x, 2) + Math.pow(pz - rec.z, 2));
          let empBlocked = _empJammedUntil[puid] && nowT <= _empJammedUntil[puid];
          if (p.isCrouching() && holdingSniper && movedDist < 0.18 && nowT >= rec.lockUntil && !empBlocked) {
            rec.crouchTicks += 6;
            if (rec.crouchTicks >= 30) {
              if (!rec.cloaked) {
                rec.cloaked = true;
                spawnFx(p.level, 'SMOKE', px, py + 1.0, pz, 8, 0.3, 0.5, 0.3, 0.02);
                playFxSound(p.level, px, py, pz, 'minecraft:entity.phantom.flap', 0.45, 0.7);
                enchProcMsg(p, `§8[Ghost Ghillie ${ggLvl}] Cloaked! Next Shot +${ggLvl >= 2 ? 45 : 30}%!`, 20);
              }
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
            }
          } else {
            if (rec.cloaked) {
              rec.cloaked = false;
              removeMobEffectSafe(p, 'minecraft:invisibility');
            }
            rec.crouchTicks = 0;
          }
          rec.x = px; rec.z = pz;
          _enchGhillieState[puid] = rec;
        }
      }
    }

    // --- 0c2. Vanguard Titan's Aegis (16s Regenerating Barrier) & Earthshaker Slam (Landing >=2.5m) ---
    _v22PassiveCounter++;
    if (_v22PassiveCounter >= 4) {
      _v22PassiveCounter = 0;
      let plsV = event.server.players;
      for (let i = 0; i < plsV.size(); i++) {
        let p = plsV.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let puid = String(p.uuid);
        let nowV = enchGameTick(p.level);

        // Gunslinger Tactical Visor (Helmet): auto-purges Darkness & Nausea every 8s!
        let tvTickLvl = getArmorSlotEnch(p, 'head', 'rpg_pack:tactical_visor');
        if (tvTickLvl > 0 && (enchHasEffect(p, 'minecraft:darkness') || enchHasEffect(p, 'minecraft:nausea'))) {
          if (!_enchTacticalVisorPurgeCd[puid] || (nowV - _enchTacticalVisorPurgeCd[puid]) >= 160) {
            _enchTacticalVisorPurgeCd[puid] = nowV;
            removeMobEffectSafe(p, 'minecraft:darkness');
            removeMobEffectSafe(p, 'minecraft:nausea');
            spawnFx(p.level, 'END_ROD', p.x, Number(p.y) + 1.6, p.z, 6, 0.25, 0.15, 0.25, 0.03);
            enchProcMsg(p, `§b[Tactical Visor ${tvTickLvl}] Optical Filter Purged Blindness/Nausea!`, 20);
          }
        }

        // Titan's Aegis (Helmet): regenerates 8s Absorption III/IV every 16s!
        let taHLvl = getArmorSlotEnch(p, 'head', 'rpg_pack:titans_aegis');
        if (taHLvl > 0 && (!_enchTitanAegisCd[puid] || (nowV - _enchTitanAegisCd[puid]) >= 320)) {
          _enchTitanAegisCd[puid] = nowV;
          _enchTitanAegisActive[puid] = nowV + 160;
          p.potionEffects.add('minecraft:absorption', 160, taHLvl >= 2 ? 3 : 2);
          spawnRingFx(p.level, 'TOTEM_OF_UNDYING', p.x, Number(p.y) + 1.1, p.z, 1.4, 14, 0.04);
          playFxSound(p.level, p.x, p.y, p.z, 'minecraft:block.beacon.power_select', 0.45, 1.4);
        }

        // Earthshaker Slam (Boots): track peak airborne Y -> slam on landing >=2.5 blocks!
        let esLvl = getArmorSlotEnch(p, 'feet', 'rpg_pack:earthshaker_slam');
        if (esLvl > 0) {
          let onG = true;
          try { if (typeof p.onGround === 'function') onG = p.onGround(); else if (p.onGround !== undefined) onG = Boolean(p.onGround); } catch (e) {}
          let curY = Number(p.y);
          if (!onG) {
            let prevPeak = _enchEarthAirY[puid];
            if (prevPeak === undefined || curY > prevPeak) _enchEarthAirY[puid] = curY;
          } else if (_enchEarthAirY[puid] !== undefined) {
            let dropDist = _enchEarthAirY[puid] - curY;
            delete _enchEarthAirY[puid];
            if (dropDist >= 2.5 && (!_enchEarthshakerCd[puid] || (nowV - _enchEarthshakerCd[puid]) >= 140)) {
              _enchEarthshakerCd[puid] = nowV;
              enchSplashBurst(p, p, 5.0, esLvl >= 2 ? 34.0 : 20.0, 'minecraft:slowness', 65, 1, 0.45, 10, 'EXPLOSION', null, null, 'tank');
              try {
                let eBox = new EnchAABB(Number(p.x) - 5.0, curY - 2.0, Number(p.z) - 5.0, Number(p.x) + 5.0, curY + 4.0, Number(p.z) + 5.0);
                let eList = p.level.getEntitiesOfClass(EnchLivingEntity, eBox);
                for (let k = 0; k < eList.size(); k++) {
                  let fe = eList.get(k);
                  if (fe == null || !fe.isAlive() || String(fe.uuid) === puid) continue;
                  if (fe.isPlayer() && enchAreTeammates(p, fe)) continue;
                  launchEntityVelocity(fe, 0, 0.65, 0);
                }
              } catch (ex) {}
              spawnShockwaveFx(p.level, 'EXPLOSION', 'CLOUD', p.x, curY + 0.3, p.z, 4.8);
              playFxSound(p.level, p.x, curY, p.z, 'minecraft:entity.iron_golem.attack', 0.90, 0.65);
              enchProcMsg(p, `§6[Earthshaker Slam ${esLvl}] 5m Seismic Quake!`, 18);
            }
          }
        }
      }
    }

    // --- 0d. Artificer Auto-Turret Drone (Every 40 Ticks = 2s: fires homing electric bolt within 16m while in combat!) ---
    _droneTickCounter++;
    if (_droneTickCounter >= 40) {
      _droneTickCounter = 0;
      let plsD = event.server.players;
      for (let i = 0; i < plsD.size(); i++) {
        let p = plsD.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let drnLvl = getArmorSlotEnch(p, 'chest', 'rpg_pack:auto_turret_drone');
        if (drnLvl <= 0) continue;
        let puid = String(p.uuid);
        let nowD = enchGameTick(p.level);
        let inFight = (_enchLastHurtTick[puid] && (nowD - _enchLastHurtTick[puid]) <= 120) ||
                      (_enchLastAttackTick[puid] && (nowD - _enchLastAttackTick[puid]) <= 120);
        if (!inFight) continue;
        let isMechDrn = p.vehicle != null;
        let drnR = isMechDrn ? 22.0 : 16.0;
        let dBox = new EnchAABB(Number(p.x) - drnR, Number(p.y) - 6.0, Number(p.z) - drnR, Number(p.x) + drnR, Number(p.y) + 8.0, Number(p.z) + drnR);
        let dList = p.level.getEntitiesOfClass(EnchLivingEntity, dBox);
        let bestFoe = null, bestD = 999.0;
        for (let k = 0; k < dList.size(); k++) {
          let e = dList.get(k);
          if (e == null || !e.isAlive() || String(e.uuid) === puid) continue;
          if (e.isPlayer() && enchAreTeammates(p, e)) continue;
          let etid = String(e.type).toLowerCase();
          if (etid.includes('villager') || etid.includes('iron_golem') || etid.includes('armor_stand') ||
              etid.includes('trader') || etid.includes('cow') || etid.includes('pig') || etid.includes('sheep') ||
              etid.includes('chicken') || etid.includes('horse') || etid.includes('donkey') || etid.includes('mule') ||
              etid.includes('camel') || etid.includes('llama') || etid.includes('wolf') || etid.includes('cat') ||
              etid.includes('fox') || etid.includes('rabbit') || etid.includes('bee') || etid.includes('parrot') ||
              etid.includes('axolotl') || etid.includes('allay') || etid.includes('turtle') || etid.includes('dolphin') ||
              etid.includes('squid') || etid.includes('sniffer') || etid.includes('strider') || etid.includes('frog') ||
              etid.includes('goat') || etid.includes('panda') || etid.includes('ocelot') || etid.includes('mooshroom')) continue;
          let distF = enchDist(p, e);
          let isMarkedBoost = _teslaMarkedTargets[puid] && _teslaMarkedTargets[puid][String(e.uuid)] ? -8.0 : 0.0;
          if (distF <= drnR && (distF + isMarkedBoost) < bestD) { bestD = distF + isMarkedBoost; bestFoe = e; }
        }
        if (bestFoe != null) {
          let droneX = Number(p.x) + 0.7, droneY = Number(p.y) + 2.2, droneZ = Number(p.z) + 0.7;
          let drnSc = getRelicPowerScale(p, 'tech', bestFoe.isPlayer());
          let bDmg = (isMechDrn
            ? (bestFoe.isPlayer() ? (drnLvl >= 2 ? 10.0 : 6.5) : (drnLvl >= 2 ? 30.0 : 18.0))
            : (bestFoe.isPlayer() ? (drnLvl >= 2 ? 7.5 : 4.5) : (drnLvl >= 2 ? 20.0 : 12.0))) * drnSc;
          RpgBridge.inSplashBurst = true;
          try {
            let bds = p.level.damageSources().indirectMagic(p, p);
            try { bestFoe.invulnerableTime = 0; } catch (ie) {}
            if (typeof bestFoe.hurt === 'function') bestFoe.hurt(bds, bDmg);
            else bestFoe.attack(bds, bDmg);
          } catch (ex) {} finally {
            RpgBridge.inSplashBurst = false;
          }
          bestFoe.potionEffects.add('minecraft:glowing', 60, 0);
          spawnFx(p.level, 'END_ROD', droneX, droneY, droneZ, 4, 0.12, 0.12, 0.12, 0.02);
          drawHitscanBeamFx(p.level, droneX, droneY, droneZ, bestFoe.x, Number(bestFoe.y) + getEntityHeightSafe(bestFoe) * 0.55, bestFoe.z, 'ELECTRIC_SPARK', 'END_ROD');
          playFxSound(p.level, droneX, droneY, droneZ, 'minecraft:entity.guardian.attack', 0.40, 1.8);
        }
      }
    }

    // --- A. Live Scope Auto-Aim Lock-On (Every 6 Ticks) + Phantom Arrow Cleanup ---
    if (_activeProjCount > 0) {
      let projKeys = Object.keys(_activeProjectiles);
      _activeProjCount = projKeys.length;
      for (let i = 0; i < projKeys.length; i++) {
        let pk = projKeys[i];
        let st = _activeProjectiles[pk];
        if (!st || st.ent == null) { delete _activeProjectiles[pk]; _activeProjCount = Math.max(0, _activeProjCount - 1); continue; }
        st.ticksAlive++;
        if (!isEntityAliveValid(st.ent) || st.ticksAlive > 120 || st.ent.level == null) {
          delete _activeProjectiles[pk];
          _activeProjCount = Math.max(0, _activeProjCount - 1);
        }
      }
    }

    _seekerLockCounter++;
    if (_seekerLockCounter >= 6) {
      _seekerLockCounter = 0;
      let players = event.server.players;
      for (let i = 0; i < players.size(); i++) {
        let p = players.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let puid = String(p.uuid);
        let nowT = enchGameTick(p.level);

        // 1. Gunslinger Railgun Sight: Pure Manual Crosshair Rangefinder HUD (ZERO auto-aim lock!)
        let sLvl = getHeldMaxEnch(p, 'rpg_pack:seeker_rounds');
        if (sLvl > 0) {
          if (!((_empJammedUntil[puid] && nowT <= _empJammedUntil[puid]) || (_hexSilencedUntil[puid] && nowT <= _hexSilencedUntil[puid]))) {
            let pLvl = getHeldMaxEnch(p, 'rpg_pack:phase_rounds');
            let maxR = sLvl >= 2 ? 256.0 : 180.0;
            let onCrosshair = findManualHitscanTarget(p, maxR, pLvl, 14.0, false);
            if (onCrosshair != null) {
              _enchDiagStats.seekerLocks++;
              let isCloaked = _enchGhillieState[puid] && _enchGhillieState[puid].cloaked;
              if (!isCloaked && (nowT % 24 < 6)) {
                let rGl = getPlayerLookRay(p);
                spawnFx(p.level, 'END_ROD', rGl.ox + rGl.lx * 0.9, rGl.oy, rGl.oz + rGl.lz * 0.9, 1, 0.04, 0.04, 0.04, 0.0);
              }
              let tName = 'Target';
              try { if (onCrosshair.ent.name && onCrosshair.ent.name.string) tName = String(onCrosshair.ent.name.string); } catch (e) {}
              let wTag = onCrosshair.trace && onCrosshair.trace.wallCount > 0 ? ` [${onCrosshair.trace.wallCount}W]` : '';
              enchProcMsg(p, `§b[Railgun ⌖ ON TARGET] §f${tName} §7(${Math.round(onCrosshair.dist)}m${wTag})`, 8);
              if (onCrosshair.ent.isPlayer()) { // [v24.29 Note 1] PvP Scope-Lock Warning
                enchProcMsg(onCrosshair.ent, '§c⚠ [SCOPE LOCK] A sniper has sights on you!', 24);
                playFxSound(p.level, onCrosshair.ent.x, onCrosshair.ent.y, onCrosshair.ent.z, 'minecraft:block.note_block.bit', 0.55, 1.8);
              }
            }
          }
        }

        // 2. Archer Starfall Volley Bow Lock-On (85m Range!)
        let sfLvl = getHeldMaxEnch(p, 'rpg_pack:starfall_volley');
        if (sfLvl > 0) {
          let paLvl = getHeldMaxEnch(p, 'rpg_pack:phantom_arrow');
          let maxR = 85.0;
          let bLock = findAutoAimTarget(p, maxR, 0.87, paLvl, 1.2, true);
          if (bLock != null) {
            _bowScopeLocks[puid] = { ent: bLock.ent, tick: nowT, dist: bLock.dist };
            spawnFx(p.level, 'END_ROD', bLock.ent.x, Number(bLock.ent.y) + getEntityHeightSafe(bLock.ent) + 0.4, bLock.ent.z, 2, 0.12, 0.10, 0.12, 0.01);
            let tName = 'Target';
            try { if (bLock.ent.name && bLock.ent.name.string) tName = String(bLock.ent.name.string); } catch (e) {}
            enchProcMsg(p, `§e[Starfall ⌖ LOCKED] §f${tName} §7(${Math.round(bLock.dist)}m)`, 10);
          } else {
            delete _bowScopeLocks[puid];
          }
        }
      }
    }

    // --- B. Every 10 Ticks (0.5s): Sniper Thermal Scope Glow (uses native getPlayerLookRay!) ---
    _scopeScanCounter++;
    if (_scopeScanCounter >= 10) {
      _scopeScanCounter = 0;
      let players = event.server.players;
      for (let i = 0; i < players.size(); i++) {
        let p = players.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let toLvl = getHeldMaxEnch(p, 'rpg_pack:thermal_optics');
        if (toLvl <= 0) continue;

        let maxRange = toLvl >= 2 ? 256.0 : 160.0;
        let ray = getPlayerLookRay(p);
        let ents = collectRayCandidates(p.level, ray, maxRange, 0.92);
        let highlighted = 0;
        for (let j = 0; j < ents.length; j++) {
          let target = ents[j];
          if (target == null || !target.isAlive() || String(target.uuid) === String(p.uuid)) continue;
          let dx = Number(target.x) - ray.ox;
          let dy = (Number(target.y) + getEntityHeightSafe(target) * 0.58) - ray.oy;
          let dz = Number(target.z) - ray.oz;
          let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < 2.0 || d > maxRange) continue;

          if (target.isPlayer()) {
            if (enchAreTeammates(p, target)) continue;
          }

          let dot = (dx / d) * ray.lx + (dy / d) * ray.ly + (dz / d) * ray.lz;
          if (dot >= 0.92) {
            target.potionEffects.add('minecraft:glowing', 30, 0);
            spawnFx(p.level, 'END_ROD', target.x, Number(target.y) + getEntityHeightSafe(target) + 0.3, target.z, 2, 0.15, 0.15, 0.15, 0.01);
            highlighted++;
          }
        }
        if (highlighted > 0) {
          enchProcMsg(p, `§a[Thermal Optics ${toLvl}] Highlighted ${highlighted} Target(s)!`, 25);
        }
      }
    }

    // --- C. Every 50 Ticks (2.5s): Artificer Autonomous EMP Auto-Targeting Tesla Turret (10m!) ---
    _teslaCounter++;
    if (_teslaCounter >= 50) {
      _teslaCounter = 0;
      let players = event.server.players;
      for (let i = 0; i < players.size(); i++) {
        let p = players.get(i);
        if (p == null || !p.isAlive() || p.level == null) continue;
        let tcLvl = getArmorSlotEnch(p, 'head', 'rpg_pack:tesla_coil');
        if (tcLvl <= 0) continue;
        if (!hasArtificerSetup(p)) continue;
        // Seated Mech: 26m EMP Fortress Dome (-45% wallbang DR, 16m zap) | On-Foot: 16m EMP Dome (-35% DR, 10m zap)!
        let isMechTc = p.vehicle != null;
        let domeR = isMechTc ? 26.0 : 16.0;
        let zapR = isMechTc ? 16.0 : 10.0;
        let nowEmp = enchGameTick(p.level);
        _empDomeUntil[String(p.uuid)] = nowEmp + 60;
        if (isMechTc) _empDomeStrongUntil[String(p.uuid)] = nowEmp + 60;
        for (let j = 0; j < players.size(); j++) {
          let other = players.get(j);
          if (other == null || !other.isAlive() || String(other.uuid) === String(p.uuid)) continue;
          let od = enchDist(p, other);
          if (od <= domeR) {
            let ouid = String(other.uuid);
            if (enchAreTeammates(p, other)) {
              _empDomeUntil[ouid] = nowEmp + 60;
              if (isMechTc) _empDomeStrongUntil[ouid] = nowEmp + 60;
            } else {
              _empJammedUntil[ouid] = nowEmp + 55;
              delete _seekerScopeLocks[ouid];
              if (_enchGhillieState[ouid] && _enchGhillieState[ouid].cloaked) {
                _enchGhillieState[ouid].cloaked = false;
                _enchGhillieState[ouid].lockUntil = nowEmp + 80;
                removeMobEffectSafe(other, 'minecraft:invisibility');
                other.potionEffects.add('minecraft:glowing', 80, 0);
                spawnRingFx(p.level, 'ELECTRIC_SPARK', other.x, Number(other.y) + 1.0, other.z, 1.8, 16, 0.06);
                let maskedEmp = typeof RpgBridge.isMasked === 'function' && RpgBridge.isMasked(p);
                enchProcMsg(other, maskedEmp ? '§c[EMP Revealed!] An EMP pulse broke your Ghost Ghillie stealth!' : '§c[EMP Revealed!] Artificer Tesla Dome broke your Ghost Ghillie stealth!', 15);
              }
              // [v24.8] Weakness moved onto hit-marked Tesla zap so unmarked bystanders receive zero combat debuffs
            }
          }
        }
        // [v24.7] Tesla Coil ONLY auto-zaps targets the Artificer hit within the last 10s (200 ticks)!
        let puidTc = String(p.uuid);
        let markedMap = _teslaMarkedTargets[puidTc];
        if (markedMap) {
          let mKeys = Object.keys(markedMap);
          let zapDmgBase = isMechTc ? (tcLvl >= 2 ? 44.0 : 26.0) : (tcLvl >= 2 ? 24.0 : 14.0);
          let zapCap = isMechTc ? (tcLvl >= 2 ? 6 : 4) : (tcLvl >= 2 ? 4 : 2);
          let zapped = 0;
          RpgBridge.inSplashBurst = true;
          try {
            let tds = p.level.damageSources().indirectMagic(p, p);
            for (let mk = 0; mk < mKeys.length; mk++) {
              let tKey = mKeys[mk];
              let recM = markedMap[tKey];
              if (!recM || nowEmp > recM.expireTick || !isEntityAliveValid(recM.ent) || recM.ent.level !== p.level) {
                delete markedMap[tKey];
                continue;
              }
              if (zapped >= zapCap) continue;
              let foe = recM.ent;
              if (foe.isPlayer() && enchAreTeammates(p, foe)) { delete markedMap[tKey]; continue; }
              if (enchDist(p, foe) > zapR) continue;
              let tcSc = getRelicPowerScale(p, 'tech', foe.isPlayer());
              let finalZap = foe.isPlayer() ? Math.min(zapDmgBase * 0.42 * tcSc, isMechTc ? 15.0 : 11.0) : (zapDmgBase * tcSc);
              try { foe.invulnerableTime = 0; } catch (ie) {}
              if (typeof foe.hurt === 'function') foe.hurt(tds, finalZap);
              else foe.attack(tds, finalZap);
              foe.potionEffects.add('minecraft:slowness', 60, 1);
              foe.potionEffects.add('minecraft:weakness', 50, 0);
              drawHitscanBeamFx(p.level, Number(p.x), Number(p.y) + 1.6, Number(p.z), Number(foe.x), Number(foe.y) + getEntityHeightSafe(foe) * 0.55, Number(foe.z), 'ELECTRIC_SPARK', 'END_ROD');
              spawnFx(p.level, 'ELECTRIC_SPARK', foe.x, Number(foe.y) + 1.0, foe.z, 10, 0.3, 0.4, 0.3, 0.08);
              zapped++;
            }
          } catch (exT) {} finally {
            RpgBridge.inSplashBurst = false;
          }
          if (Object.keys(markedMap).length === 0) delete _teslaMarkedTargets[puidTc];
          if (zapped > 0) {
            spawnRingFx(p.level, 'ELECTRIC_SPARK', p.x, Number(p.y) + 1.2, p.z, isMechTc ? 4.2 : 2.8, 18, 0.07);
            playFxSound(p.level, p.x, p.y, p.z, 'minecraft:entity.lightning_bolt.impact', 0.45, 1.8);
            enchProcMsg(p, `§b[${isMechTc ? 'MECH TESLA LOCK' : 'Tesla Coil'} ${tcLvl}] Zapped ${zapped} Marked Target(s)!`, 30);
          }
        }
      }
    }

    // --- D. Every 100 Ticks (5s): Living Steel & Kinetic Overclock Repair + Cleanup ---
    _livingSteelCounter++;
    if (_livingSteelCounter < 100) return;
    _livingSteelCounter = 0;
    _enchPruneCycle++;
    if (_enchPruneCycle >= 12) {
      _enchPruneCycle = 0;
      if (Object.keys(_pvpBurstWindow).length > 100) _pvpBurstWindow = {};
      if (Object.keys(_pvpProcBurstWindow).length > 100) _pvpProcBurstWindow = {};
      if (Object.keys(_enchSkirmishUntil).length > 100) _enchSkirmishUntil = {};
      if (Object.keys(_enchRightClickTick).length > 100) _enchRightClickTick = {};
      if (Object.keys(_teslaMarkedTargets).length > 100) _teslaMarkedTargets = {};
      if (Object.keys(_enchGestureState).length > 100) _enchGestureState = {};
      if (Object.keys(_enchThrusterShieldUntil).length > 100) _enchThrusterShieldUntil = {};
      if (Object.keys(_enchThrusterSafeFallUntil).length > 100) _enchThrusterSafeFallUntil = {};
      if (Object.keys(_enchOrbitalHitCount).length > 100) _enchOrbitalHitCount = {};
      if (Object.keys(_enchOrbitalHitTick).length > 100) _enchOrbitalHitTick = {};
      if (Object.keys(_enchGaleDashReady).length > 100) _enchGaleDashReady = {};
      if (Object.keys(_enchFeatherSafeFallUntil).length > 100) _enchFeatherSafeFallUntil = {};
      if (Object.keys(_enchUnyieldingCd).length > 100) _enchUnyieldingCd = {};
      if (Object.keys(_bossBurstWindow07).length > 100) _bossBurstWindow07 = {};
      if (Object.keys(_enchArmorDuraWindow).length > 200) _enchArmorDuraWindow = {};
      if (Object.keys(_enchShieldDuraWindow).length > 100) _enchShieldDuraWindow = {};
      if (Object.keys(_enchHudCd).length > 100) _enchHudCd = {};
      if (Object.keys(_enchRailSpawnTick).length > 100) _enchRailSpawnTick = {};
      if (Object.keys(_seekerScopeLocks).length > 100) _seekerScopeLocks = {};
      if (Object.keys(_hitscanShotCd).length > 100) _hitscanShotCd = {};
      if (Object.keys(_bowScopeLocks).length > 100) _bowScopeLocks = {};
      if (Object.keys(_empJammedUntil).length > 100) _empJammedUntil = {};
      if (Object.keys(_empDomeUntil).length > 100) _empDomeUntil = {};
      if (Object.keys(_empDomeStrongUntil).length > 100) _empDomeStrongUntil = {};
      if (Object.keys(_hexSilencedUntil).length > 100) _hexSilencedUntil = {};
      if (Object.keys(_enchDuelistRhythm).length > 100) _enchDuelistRhythm = {};
      if (Object.keys(_enchGhillieState).length > 100) _enchGhillieState = {};
      if (Object.keys(_enchQuickdrawState).length > 100) _enchQuickdrawState = {};
      if (Object.keys(_sniperLastPos).length > 100) _sniperLastPos = {};
      if (Object.keys(_enchOverheatState).length > 100) _enchOverheatState = {};
      if (Object.keys(_enchSuppressState).length > 100) _enchSuppressState = {};
      if (Object.keys(_enchOutlawRollReady).length > 100) _enchOutlawRollReady = {};
      if (Object.keys(_enchHawksEye).length > 100) _enchHawksEye = {};
      if (Object.keys(_enchEarthAirY).length > 100) _enchEarthAirY = {};
      if (Object.keys(_enchIronbloodReady).length > 100) _enchIronbloodReady = {};
      if (Object.keys(_enchBloodlustState).length > 100) _enchBloodlustState = {};
      if (Object.keys(_enchObliterationState).length > 100) _enchObliterationState = {};
      if (RpgBridge.lastRawBowDmg && Object.keys(RpgBridge.lastRawBowDmg).length > 100) RpgBridge.lastRawBowDmg = {};
      if (RpgBridge.lastRawGunDmg && Object.keys(RpgBridge.lastRawGunDmg).length > 100) RpgBridge.lastRawGunDmg = {};
      if (_activeProjCount > 120) { _activeProjectiles = {}; _activeProjCount = 0; }
    }
    let players = event.server.players;
    for (let i = 0; i < players.size(); i++) {
      let p = players.get(i);
      if (p == null || !p.isAlive() || p.level == null) continue;
      let uid = String(p.uuid), now = enchGameTick(p.level);
      let inCombat = _enchLastHurtTick[uid] && (now - _enchLastHurtTick[uid]) < 60;
      let koLvl = getArmorSlotEnch(p, 'chest', 'rpg_pack:kinetic_overclock');
      let stacks = [
        getSlotItemSafe(p, 'mainhand'),
        getSlotItemSafe(p, 'offhand'),
        getSlotItemSafe(p, 'head'),
        getSlotItemSafe(p, 'chest'),
        getSlotItemSafe(p, 'legs'),
        getSlotItemSafe(p, 'feet')
      ];
      for (let s = 0; s < stacks.length; s++) {
        let st = stacks[s];
        if (st == null || st.isEmpty() || !st.isDamaged()) continue;
        let rep = 0;
        if (!inCombat) rep += getStackEnchLevel(st, 'rpg_pack:living_steel', p.level);
        if (s <= 1 && koLvl > 0 && (inCombat || p.vehicle != null)) rep += koLvl * 3;
        if (rep > 0) {
          let cur = 0;
          try { cur = typeof st.getDamageValue === 'function' ? (Number(st.getDamageValue()) || 0) : (Number(st.damageValue) || 0); } catch (e) {}
          if (cur > 0) {
            let nextDmg = Math.max(0, cur - rep);
            try { if (typeof st.setDamageValue === 'function') st.setDamageValue(nextDmg); else st.damageValue = nextDmg; } catch (e) {}
          }
        }
      }
    }
  } catch (e) {}
});

// ============================================================================
// 7. /packcheck HEALTH DIAGNOSTIC COMMAND
// ============================================================================
ServerEvents.commandRegistry(event => {
  const { commands: Commands } = event;
  event.register(Commands.literal('packcheck').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    p.tell(Text.darkRed('============= RPG Pack v24.28 Performance Optimized (126 Enchants / 85 Oath-Bound Relics + Smooth Dash + Active Chest GLMs) Check ============='));
    let foundEnch = 0, missing = [];
    try {
      let reg = p.level.registryAccess().registryOrThrow(EnchRegistries.ENCHANTMENT);
      for (let i = 0; i < EXPECTED_CUSTOM_ENCHANTS.length; i++) {
        let eid = EXPECTED_CUSTOM_ENCHANTS[i], rl = EnchResourceLocation.tryParse(eid);
        if (rl != null && reg.containsKey(rl)) foundEnch++; else missing.push(eid);
      }
    } catch (e) { p.tell(Text.red('• Enchantment registry check error: ' + e)); }
    p.tell(Text.white('• Custom Enchantments Loaded: ').append(foundEnch === EXPECTED_CUSTOM_ENCHANTS.length ? Text.green(`${foundEnch}/${EXPECTED_CUSTOM_ENCHANTS.length} OK!`) : Text.red(`${foundEnch}/${EXPECTED_CUSTOM_ENCHANTS.length} (Missing: ${missing.join(', ')})`)));
    p.tell(Text.white('• Boss Relics Across All 7 Classes: ').append(Text.green('85 Oath-Bound Craftable Boss Relics (11+ per Class + 18 Gunslinger + Universal!)')));
    p.tell(Text.white('• Boss Economy & Hard Recipes: ').append(Text.green('5-TIER ANTI-SKIP + PERSONAL INV LOOT (Crimson, Dread, Abyssal, Eclipse, Sovereign!)')));
    p.tell(Text.white('• Sniper & Ranged Tech: ').append(Text.green('Thermal Scope Glow, Manual Railgun Hitscan (No Auto-Aim), 18-Block Wallbang')));
    p.tell(Text.white('• Anonymous Assassin Masks: ').append(Text.green('Phantom Mask, Blood Moon Mask, Iron Visage (6 Custom Textures Included)')));
    p.tell(Text.white('• Anti-Farm & Anti-EXP Cheese: ').append(Text.green('ACTIVE (FinalizeSpawnEvent Spawner Lock, Boss-Exempt Anti-AFK, Kill-Trade Lock)')));
    p.tell(Text.white('• Commands: ').append(Text.gold('/slayer, /pathcheck, /enchdebug, /testaim, /testfx, /raidstats, /respec, /combatdebug')));
    p.tell(Text.darkRed('========================================================================='));
    return 1;
  }));

  event.register(Commands.literal('enchdebug').executes(ctx => {
    let p = ctx.source.player;
    if (p == null) return 0;
    ensureEnchHolderCache(p.level);
    let found = [], lockedOffClass = [];
    for (let i = 0; i < EXPECTED_CUSTOM_ENCHANTS.length; i++) {
      let id = EXPECTED_CUSTOM_ENCHANTS[i];
      let rawLvl = Math.max(
        getHeldMaxEnch(p, id, true),
        getArmorSlotEnch(p, 'head', id, true) + getArmorSlotEnch(p, 'chest', id, true) +
        getArmorSlotEnch(p, 'legs', id, true) + getArmorSlotEnch(p, 'feet', id, true)
      );
      if (rawLvl > 0) {
        if (canPlayerUseEnch(p, id)) {
          found.push(id.replace('rpg_pack:', '') + ' Lv.' + rawLvl);
        } else {
          let req = RELIC_REQUIRED_OATH[id];
          let reqName = Array.isArray(req) ? req.map(r => OATH_DISPLAY_NAMES[r] || r).join('/') : (OATH_DISPLAY_NAMES[req] || req);
          lockedOffClass.push(id.replace('rpg_pack:', '') + ' (Needs Oath: ' + reqName + ')');
        }
      }
    }
    p.tell(Text.darkPurple('=========== [EnchDebug v24.28 Live Diagnostics] ==========='));
    p.tell(Text.white('• Event Bus: ').append(Text.aqua(_enchDiagStats.regMode))
      .append(Text.gray(` | Incoming=${_enchDiagStats.incomingCalls}, Post=${_enchDiagStats.postCalls}, Block=${_enchDiagStats.blockCalls}, Procs=${_enchDiagStats.procsFired}`)));
    p.tell(Text.white('• Projectiles: ').append(Text.aqua(`Spawned=${_enchDiagStats.spawnCalls}, ScopeLocks=${_enchDiagStats.seekerLocks}, AutoHits=${_enchDiagStats.seekerHits}, WallsPhased=${_enchDiagStats.wallsPhased}`))
      .append(Text.gray(` (Last: ${_enchDiagStats.lastProjType})`)));
    p.tell(Text.white('• Holder Cache Warmed: ').append(Text.green(Object.keys(_enchHolderCache).length + '/' + EXPECTED_CUSTOM_ENCHANTS.length)));
    p.tell(Text.gold('• Active Custom Enchants/Relics: ').append(found.length ? Text.green(found.join(', ')) : Text.red('NONE')));
    if (lockedOffClass.length) p.tell(Text.red('• Off-Class Relics (Inactive): ').append(Text.gray(lockedOffClass.join(', '))));
    let slotNames = ['mainhand', 'offhand', 'head', 'chest', 'legs', 'feet'];
    for (let s = 0; s < slotNames.length; s++) {
      let sn = slotNames[s];
      let st = getSlotItemSafe(p, sn);
      if (st != null && !st.isEmpty()) {
        let rawStr = '';
        try { let c = st.get(EnchDataComponents.ENCHANTMENTS); if (c != null) rawStr = String(c); } catch (e) {}
        p.tell(Text.gray(`  [${sn}] ${st.id} -> ${rawStr || 'no enchants'}`));
      }
    }
    p.tell(Text.darkPurple('=========================================================='));
    return 1;
  }));

  event.register(Commands.literal('testfx').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    spawnStarburstFx(p.level, 'END_ROD', 'TRIAL_SPAWNER_DETECTION_OMINOUS', p.x, Number(p.y) + 1.4, p.z, 3.6);
    spawnExpandingShockwaveFx(p.level, 'ELECTRIC_SPARK', 'SOUL_FIRE_FLAME', p.x, Number(p.y) + 0.4, p.z, 5.0, true);
    spawnHelixFx(p.level, 'DRAGON_BREATH', 'END_ROD', p.x, Number(p.y) + 0.2, p.z, 1.9, 4.2, 24);
    spawnSlashArcFx(p.level, 'SWEEP_ATTACK', 'CRIT', getPlayerLookRay(p), 2.6, 2.4);
    spawnBeaconFx(p.level, 'FIREWORK', 'END_ROD', p.x, Number(p.y) + 0.2, p.z, 3.2, 12.0);
    playFxSound(p.level, p.x, p.y, p.z, 'minecraft:entity.warden.sonic_boom', 0.55, 0.85);
    playFxSound(p.level, p.x, p.y, p.z, 'minecraft:block.amethyst_block.chime', 0.9, 1.2);
    playFxSound(p.level, p.x, p.y, p.z, 'minecraft:entity.firework_rocket.blast', 0.70, 1.3);
    p.tell(Text.gold('[TestFX v24.28] ').append(Text.green('Fired 1.21 FLASH + Breeze Gust + Expanding Shockwave + 3D Starburst + Twin Helix + Sky Beacon + Bass SFX!')));
    return 1;
  }));

  event.register(Commands.literal('testaim').executes(ctx => {
    let p = ctx.source.player;
    if (p == null || p.level == null) return 0;
    let ray = getPlayerLookRay(p);
    let sLvl = getHeldMaxEnch(p, 'rpg_pack:seeker_rounds');
    let pLvl = Math.max(getHeldMaxEnch(p, 'rpg_pack:phase_rounds'), getHeldMaxEnch(p, 'rpg_pack:phantom_arrow'));
    let lock = findManualHitscanTarget(p, 256.0, Math.max(pLvl, 3), 14.0, false);
    let wp = findWallPierceTarget(p, 180.0, Math.max(pLvl, 3), false);
    p.tell(Text.aqua('=========== [TestAim v24.28 Manual Crosshair 256m / 18-Block All-Block Ray] ==========='));
    p.tell(Text.white(`• Look Vec: (${ray.lx.toFixed(2)}, ${ray.ly.toFixed(2)}, ${ray.lz.toFixed(2)}) | Hooks: Join=${EnchEntityJoinLevelEvent != null}, SCGunsFire=${EnchScgunsFirePostEvent != null}`));
    p.tell(Text.white(`• Held: Railgun Sight Lv.${sLvl}, Phase/Phantom Lv.${pLvl}`));
    if (lock != null) {
      let tn = lock.ent.name && lock.ent.name.string ? String(lock.ent.name.string) : String(lock.ent.type);
      p.tell(Text.green(`• Crosshair Hitscan Target: ${tn} (${lock.dist.toFixed(1)}m, walls=${lock.trace.wallCount})`));
      drawHitscanBeamFx(p.level, ray.ox + ray.lx, ray.oy - 0.1, ray.oz + ray.lz, lock.ent.x, Number(lock.ent.y) + 1.0, lock.ent.z, 'ELECTRIC_SPARK', 'END_ROD');
    } else {
      p.tell(Text.yellow('• Crosshair Target: NONE directly under crosshair (auto-aim is OFF; aim directly at a mob >=14m)'));
    }
    if (wp != null) {
      let tn2 = wp.ent.name && wp.ent.name.string ? String(wp.ent.name.string) : String(wp.ent.type);
      p.tell(Text.green(`• Wall-Pierce Target Found: ${tn2} behind ${wp.trace.wallCount} solid block(s) (${wp.dist.toFixed(1)}m)`));
    } else {
      p.tell(Text.gray('• Wall-Pierce Target: NONE behind a wall right now'));
    }
    p.tell(Text.aqua('====================================================='));
    return 1;
  }));
});
