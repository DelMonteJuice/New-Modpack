// ============================================================================
// 05_skill_refund.js — Survival Skill Point Refund System (NeoForge 1.21.1) [v17.0]
// - Blocks survival /respec <focus> on locked Focus Trees (no wasted Amethyst!)
// ============================================================================

const RefundBuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
const FOCUS_KEYS = ['warrior', 'tank', 'mage', 'archer', 'gunslinger', 'engineer', 'cook'];

const RESPEC_TREES = {
  core: { cat: 'rpg_pack:core_stats', label: 'Blood Moon Roots (Core)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: [] },
  class: { cat: 'rpg_pack:class_mastery', label: 'Class Mastery (Switch Exclusive Class & Re-Lock Focus Trees)', item: 'minecraft:diamond', count: 1, itemName: '1x Diamond', tagPrefixes: ['cm_', 'oath_', 'gun_rank_', 'gun_keystone_', 'eng_rank_', 'eng_keystone_', 'cook_rank_', 'cook_keystone_', 'fw_', 'ft_', 'fm_', 'fa_', 'fg_', 'fe_', 'fc_'] },
  warrior: { cat: 'rpg_pack:focus_warrior', label: 'Warrior Arsenal (5 Weapon Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fw_'] },
  tank: { cat: 'rpg_pack:focus_tank', label: 'Vanguard Oath (4 Bastion Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['ft_'] },
  mage: { cat: 'rpg_pack:focus_mage', label: 'Wizard School (10 Magic Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fm_'] },
  archer: { cat: 'rpg_pack:focus_archer', label: 'Ranger Mastery (4 Bow Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fa_'] },
  gunslinger: { cat: 'rpg_pack:focus_gunslinger', label: 'Gunslinger Armory (5 Firearm Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fg_'] },
  engineer: { cat: 'rpg_pack:focus_engineer', label: 'Artificer Workshop (4 Siege & Aero Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fe_'] },
  cook: { cat: 'rpg_pack:focus_cook', label: 'Culinarian Kitchen (4 Feast & Brew Paths)', item: 'minecraft:amethyst_shard', count: 4, itemName: '4x Amethyst Shards', tagPrefixes: ['fc_'] }
};

function refundPlayerName(player) {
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

function purgeTreeTags(player, prefixes) {
  if (player == null || !prefixes || prefixes.length === 0) return;
  try {
    let toRemove = [];
    let it = player.tags.iterator();
    while (it.hasNext()) {
      let t = String(it.next());
      for (let i = 0; i < prefixes.length; i++) {
        if (t.startsWith(prefixes[i])) { toRemove.push(t); break; }
      }
    }
    for (let i = 0; i < toRemove.length; i++) player.tags.remove(toRemove[i]);
  } catch (e) {}
}

function resetAndLockAllFocus(player, uname) {
  for (let i = 0; i < FOCUS_KEYS.length; i++) {
    let fcfg = RESPEC_TREES[FOCUS_KEYS[i]];
    try { player.server.runCommandSilent(`puffish_skills skills reset ${uname} ${fcfg.cat}`); } catch (e) {}
    try { player.server.runCommandSilent(`puffish_skills category lock ${uname} ${fcfg.cat}`); } catch (e) {}
    purgeTreeTags(player, fcfg.tagPrefixes);
  }
}

function getStackIdSafe(st) {
  if (st == null || st.isEmpty()) return '';
  try { if (st.id != null) return String(st.id); } catch (e) {}
  try {
    let key = RefundBuiltInRegistries.ITEM.getKey(st.getItem());
    if (key != null) return String(key);
  } catch (e) {}
  return '';
}

function getStackCountSafe(st) {
  if (st == null || st.isEmpty()) return 0;
  try { if (typeof st.getCount === 'function') return Number(st.getCount()) || 0; } catch (e) {}
  try { return Number(st.count) || 0; } catch (e) {}
  return 0;
}

function countItemInInv(player, itemId) {
  let total = 0;
  try {
    let inv = player.inventory;
    let size = inv.getContainerSize();
    for (let i = 0; i < size; i++) {
      let st = inv.getItem(i);
      if (getStackIdSafe(st) === itemId) total += getStackCountSafe(st);
    }
  } catch (e) {}
  return total;
}

function consumeItemFromInv(player, itemId, needed) {
  let left = needed;
  try {
    let inv = player.inventory;
    let size = inv.getContainerSize();
    for (let i = 0; i < size && left > 0; i++) {
      let st = inv.getItem(i);
      if (getStackIdSafe(st) === itemId) {
        let take = Math.min(left, getStackCountSafe(st));
        st.shrink(take);
        left -= take;
      }
    }
    inv.setChanged();
    try { if (player.inventoryMenu != null && typeof player.inventoryMenu.broadcastChanges === 'function') player.inventoryMenu.broadcastChanges(); } catch (es) {}
  } catch (e) {}
  return left === 0;
}

function runRespec(player, key, isFree) {
  if (player == null || player.server == null) return 0;
  let uname = refundPlayerName(player);
  if (!uname) return 0;
  let creative = false;
  try { creative = player.isCreative(); } catch (e) {}

  if (key === 'all') {
    if (!isFree && !creative) {
      if (countItemInInv(player, 'minecraft:diamond') < 2) {
        player.tell(Text.red('[Skill Refund] ').append(Text.gray('Requires 2x Diamonds in your inventory to refund ALL 9 trees.')));
        return 0;
      }
      if (!consumeItemFromInv(player, 'minecraft:diamond', 2)) {
        player.tell(Text.red('[Skill Refund] ').append(Text.gray('Could not consume 2x Diamonds from inventory.')));
        return 0;
      }
    }
    let keys = Object.keys(RESPEC_TREES);
    for (let i = 0; i < keys.length; i++) {
      let cfg = RESPEC_TREES[keys[i]];
      player.server.runCommandSilent(`puffish_skills skills reset ${uname} ${cfg.cat}`);
      purgeTreeTags(player, cfg.tagPrefixes);
    }
    resetAndLockAllFocus(player, uname);
    player.tell(Text.darkRed('[Skill Refund] ').append(Text.gold('Refunded 100% of spent points across ALL trees! Pick a Class Oath in [K] to unlock its Focus Tree.')));
    return 1;
  }

  let cfg = RESPEC_TREES[key];
  if (!cfg) return 0;

  if (!isFree && !creative && FOCUS_KEYS.indexOf(key) !== -1) {
    let hasOath = false;
    try { hasOath = player.tags.contains('oath_' + key); } catch (e) {}
    if (!hasOath) {
      let activeKey = 'none';
      for (let i = 0; i < FOCUS_KEYS.length; i++) {
        try { if (player.tags.contains('oath_' + FOCUS_KEYS[i])) { activeKey = FOCUS_KEYS[i]; break; } } catch (e) {}
      }
      player.tell(
        Text.red('[Skill Refund] ')
          .append(Text.gray('That Focus Tree is locked! Your active Focus Tree is: '))
          .append(Text.gold(activeKey))
          .append(Text.gray(activeKey !== 'none' ? ` (use /respec ${activeKey} or /respec class).` : ' (pick a Class Oath in [K] first).'))
      );
      return 0;
    }
  }

  if (!isFree && !creative) {
    if (countItemInInv(player, cfg.item) < cfg.count) {
      player.tell(Text.red('[Skill Refund] ').append(Text.gray(`Requires ${cfg.itemName} in your inventory to refund ${cfg.label}.`)));
      return 0;
    }
    if (!consumeItemFromInv(player, cfg.item, cfg.count)) {
      player.tell(Text.red('[Skill Refund] ').append(Text.gray(`Could not consume ${cfg.itemName} from inventory.`)));
      return 0;
    }
  }

  player.server.runCommandSilent(`puffish_skills skills reset ${uname} ${cfg.cat}`);
  purgeTreeTags(player, cfg.tagPrefixes);
  if (key === 'class') resetAndLockAllFocus(player, uname);
  player.tell(Text.darkRed('[Skill Refund] ').append(Text.gold(`Refunded 100% of spent points in ${cfg.label}! `)).append(Text.white('Press [K] to re-spend your points.')));
  return 1;
}

function showRespecHelp(player) {
  player.tell(Text.darkRed('============= Skill Point Refund (/respec) [v17.0] ============='));
  player.tell(Text.gold('/respec core ').append(Text.gray('- Refund Core Roots (4 Amethyst Shards)')));
  player.tell(Text.gold('/respec class ').append(Text.gray('- Switch Exclusive Class + Re-Lock Focus Trees (1 Diamond)')));
  player.tell(Text.gold('/respec warrior | tank | mage | archer | gunslinger | engineer | cook ').append(Text.gray('- Refund active Focus Tree (4 Amethyst Shards)')));
  player.tell(Text.gold('/respec all ').append(Text.gray('- Refund ALL 9 Skill Trees (2 Diamonds)')));
  player.tell(Text.darkRed('================================================================'));
}

ServerEvents.commandRegistry(event => {
  const { commands: Commands, arguments: Arguments } = event;
  let root = Commands.literal('respec').executes(ctx => { let p = ctx.source.player; if (p != null) showRespecHelp(p); return 1; });
  let allKeys = Object.keys(RESPEC_TREES).concat(['all']);
  for (let i = 0; i < allKeys.length; i++) {
    let k = allKeys[i];
    root = root.then(Commands.literal(k).executes(ctx => runRespec(ctx.source.player, k, false)));
  }
  let freeNode = Commands.literal('free').requires(src => src.hasPermission(2));
  for (let i = 0; i < allKeys.length; i++) {
    let k = allKeys[i];
    freeNode = freeNode.then(Commands.literal(k).executes(ctx => runRespec(ctx.source.player, k, true)));
  }
  root = root.then(freeNode);
  let resetNode = Commands.literal('reset').requires(src => src.hasPermission(2));
  for (let i = 0; i < allKeys.length; i++) {
    let k = allKeys[i];
    resetNode = resetNode.then(Commands.literal(k).then(Commands.argument('target', Arguments.PLAYER.create(event)).executes(ctx => runRespec(Arguments.PLAYER.getResult(ctx, 'target'), k, true))));
  }
  root = root.then(resetNode);
  root = root.then(Commands.literal('resetall').requires(src => src.hasPermission(2)).then(Commands.argument('target', Arguments.PLAYER.create(event)).executes(ctx => runRespec(Arguments.PLAYER.getResult(ctx, 'target'), 'all', true))));
  event.register(root);
});
