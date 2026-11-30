// Pixel-art character identity profiles. Shapes stay small and readable; gameplay data is untouched.
export const HERO_VISUALS = Object.freeze({
  adventurer: { body: "knight_m", tint: { m: "#8ea17b", s: "#293d2d" }, style: "adventurer", head: "hood", headColor: "#3d5638", acc: [["scarf", "#a64c3d"]] },
  sword: { body: "knight_m", tint: { m: "#91a9d1", s: "#182b4b" }, style: "sword", acc: [["cape", "#31568a"]] },
  fist: { body: "knight_m", tint: { m: "#b65a42", s: "#401a1a" }, style: "boxer", head: "band", headColor: "#b83c31" },
  archer: { body: "elf_m", tint: { m: "#91aa5b", s: "#263c20" }, style: "archer", head: "hood", headColor: "#425b2e" },
  rogue: { body: "elf_f", tint: { m: "#5d536e", s: "#171421" }, style: "rogue", head: "hood", headColor: "#332a42", acc: [["cape", "#292334"]] },
  mage: { body: "wizzard_m", tint: { m: "#8b76be", s: "#241c46" }, style: "mage", head: "hat", headColor: "#43306f" },
  priest: { body: "wizzard_f", tint: { m: "#e9dfc1", s: "#71603d" }, style: "priest", head: "mitre", headColor: "#f1e7ca", acc: [["halo", "#f6d77a"]] },
  smith: { body: "knight_f", tint: { m: "#aa8058", s: "#34271d" }, style: "smith", head: "band", headColor: "#6f5138" },
});
export const CLASS2_VISUALS = Object.freeze({
  darkknight: { body: "knight_m", tint: { m: "#59505c", s: "#100b17" }, style: "darkknight", acc: [["cape", "#471724"], ["horns", "#34202b"]] },
  swordmaster: { body: "knight_m", tint: { m: "#aabbd0", s: "#303f58" }, style: "swordmaster", acc: [["cape", "#31568a"], ["plume", "#d7e6f6"]] },
  vajra: { body: "ogre", tint: { m: "#b78b5a", s: "#47301f" }, style: "vajra", acc: [["beads", "#d1a94f"]] },
  striker: { body: "knight_m", tint: { m: "#c47742", s: "#55271a" }, style: "striker", acc: [["scarf", "#bd3d2d"]] },
  archmage: { body: "wizzard_m", tint: { m: "#8caed0", s: "#293b62" }, style: "archmage", acc: [["orbs", null]] },
  warlock: { body: "necromancer", tint: { m: "#69527e", s: "#180f27" }, style: "warlock", acc: [["shadow", "#5a397c"]] },
  arcanearcher: { body: "elf_m", tint: { m: "#8c83b8", s: "#29213f" }, style: "arcanearcher", acc: [["scarf", "#6b56a0"], ["runes", "#b2a2e7"]] },
  windwalker: { body: "elf_f", tint: { m: "#9ac9bd", s: "#294c49" }, style: "windwalker", acc: [["scarf", "#5caa9a"], ["wind", "#a8ded1"]] },
  sentinel: { body: "elf_m", tint: { m: "#879b60", s: "#25361f" }, style: "sentinel", acc: [["cape", "#425832"], ["glint", "#e8d28a"]] },
  nightblade: { body: "necromancer", tint: { m: "#695c91", s: "#160e2a" }, style: "nightblade", acc: [["shadow", "#46336e"], ["eyes", "#a98de8"]] },
  assassin: { body: "elf_f", tint: { m: "#4d4858", s: "#100e18" }, style: "assassin", acc: [["cape", "#211c2a"], ["eyes", "#b44b5b"]] },
  trickster: { body: "elf_m", tint: { m: "#8b9db0", s: "#2d3548" }, style: "trickster", acc: [["cards", "#e7d9ac"]] },
  inquisitor: { body: "wizzard_f", tint: { m: "#eee3c8", s: "#71603d" }, style: "inquisitor", acc: [["halo", "#f5d77a"]] },
  heretic: { body: "necromancer", tint: { m: "#804c5f", s: "#260e1b" }, style: "heretic", acc: [["shadow", "#772b4a"], ["eyes", "#d46a75"]] },
  volcano: { body: "orc_warrior", tint: { m: "#bd6635", s: "#4e1e12" }, style: "volcano", acc: [["embers", "#df642e"]] },
  mechanic: { body: "wogol", tint: { m: "#929b9f", s: "#25333c" }, style: "mechanic", acc: [["gear", "#a5b4bc"], ["sparks", "#81d5dc"]] },
  king: { body: "knight_m", tint: { m: "#bd9a51", s: "#432a20" }, style: "king", acc: [["cape", "#812a35"], ["crown", "#e6bd54"]] },
});
export const PIXEL_OUTFITS = Object.freeze({
  adventurer: { coat: "#40583d", trim: "#9cad75", belt: "#785638", dark: "#293b2d", head: "hood", headColor: "#3b5738", scarf: "#a64b3c", pack: "#6c5037" },
  sword: { coat: "#31588b", trim: "#c2d2e6", belt: "#4c4d59", dark: "#1e365b", shoulder: "#aebed2", emblem: "#e6cf80" },
  boxer: { coat: "#a73d34", trim: "#e8b078", belt: "#4c3028", dark: "#431d1c", head: "band", headColor: "#c33b31", gloves: "#c43a32" },
  archer: { coat: "#526e37", trim: "#a7bb75", belt: "#795735", dark: "#293e24", head: "hood", headColor: "#3d5b30", quiver: "#765233", gloves: "#75593a" },
  rogue: { coat: "#463d55", trim: "#8f82a4", belt: "#3d3045", dark: "#201a2a", head: "hood", headColor: "#30263b", mask: "#51475e", gloves: "#342c3c" },
  mage: { coat: "#55417f", trim: "#c9a85d", belt: "#4b345c", dark: "#2b2048", head: "hat", headColor: "#45316f", emblem: "#e5c46a" },
  priest: { coat: "#e9e0c7", trim: "#d4b35d", belt: "#a18143", dark: "#6b5b3d", head: "mitre", headColor: "#f0e8d4", emblem: "#d2a842", cross: "#e2c15e" },
  smith: { coat: "#78573a", trim: "#ba8a58", belt: "#493528", dark: "#34271d", head: "band", headColor: "#745236", apron: "#5a4736", gloves: "#61432f", metal: "#858b91" },
  darkknight: { coat: "#29252f", trim: "#985064", belt: "#3d202b", dark: "#100e17", head: "darkhelm", headColor: "#332b38", shoulder: "#51404c", mask: "#241a28", eyes: "#e45b67", cape: "#451c2b", horns: "#4a3445" },
  swordmaster: { coat: "#637b99", trim: "#d5e2ee", belt: "#544b3e", dark: "#293b55", shoulder: "#bccbd9", emblem: "#e6c56f", beard: "#76513b", plume: "#c6d9ec" },
  vajra: { coat: "#9b7044", trim: "#e0c184", belt: "#503a29", dark: "#46301f", head: "bare", beads: "#d4b05e", gloves: "#755034", emblem: "#d2a957" },
  striker: { coat: "#b45a34", trim: "#f0bd69", belt: "#523126", dark: "#4a2118", head: "spiky", headColor: "#9b4f34", gloves: "#bf3830", scarf: "#e65c39" },
  archmage: { coat: "#526d99", trim: "#d8c16d", belt: "#53416c", dark: "#263957", head: "hat", headColor: "#4c5280", beard: "#ded9c7", emblem: "#e6c46a" },
  warlock: { coat: "#3d2c58", trim: "#9270bd", belt: "#31233f", dark: "#160f24", head: "hood", headColor: "#2b203d", mask: "#1d142b", eyes: "#bd8cf1", horns: "#624878" },
  arcanearcher: { coat: "#514b80", trim: "#b6a3de", belt: "#49374f", dark: "#27223f", head: "hood", headColor: "#403665", quiver: "#5a466a", emblem: "#a9c7ec" },
  windwalker: { coat: "#4d877b", trim: "#b4e1d3", belt: "#645b43", dark: "#254a47", head: "feather", headColor: "#7ec9bc", scarf: "#83c9b8", gloves: "#54776b" },
  sentinel: { coat: "#52673f", trim: "#c1b27b", belt: "#6a5131", dark: "#253422", head: "hood", headColor: "#3c532e", quiver: "#644b2e", mask: "#6d8551", emblem: "#d5c07b" },
  nightblade: { coat: "#433657", trim: "#9576c1", belt: "#392b4e", dark: "#171122", head: "hood", headColor: "#302341", mask: "#251a35", eyes: "#a98bdc", shoulder: "#63517b" },
  assassin: { coat: "#3f3a4a", trim: "#927c99", belt: "#302733", dark: "#17141d", head: "hood", headColor: "#28222f", mask: "#1e1b28", eyes: "#bf5661", gloves: "#312a38" },
  trickster: { coat: "#3e4e77", trim: "#d3ad65", belt: "#4e3b40", dark: "#1d2c4c", head: "cap", headColor: "#354b76", hair: "#b76f45", mask: "#30334b", emblem: "#d8bb73" },
  inquisitor: { coat: "#e7dfc9", trim: "#dbbc67", belt: "#927748", dark: "#6b5d44", head: "mitre", headColor: "#f4ead5", emblem: "#c7a34f", cross: "#d3ad53" },
  heretic: { coat: "#542d43", trim: "#b66b83", belt: "#402331", dark: "#1d121c", head: "hood", headColor: "#39202e", mask: "#21151f", eyes: "#d76f7b", emblem: "#a34c69" },
  volcano: { coat: "#7a321e", trim: "#e1813d", belt: "#39221a", dark: "#260e0a", head: "darkhelm", headColor: "#462016", shoulder: "#9d4424", eyes: "#ffb04a", lava: "#ef7734" },
  mechanic: { coat: "#56636c", trim: "#9db4bc", belt: "#554938", dark: "#26333a", head: "goggles", headColor: "#6f858b", shoulder: "#798d91", emblem: "#7ad4dc", gloves: "#555d61" },
  king: { coat: "#8a3038", trim: "#e4c36c", belt: "#60422a", dark: "#3b1c23", head: "crown", headColor: "#d5a744", beard: "#985638", cape: "#6e2734", emblem: "#e8c86e" },

  // NPC attire: same pixel language, but softer and less combat-focused.
  npc_guard: { coat: "#3b5b83", trim: "#c4cbd8", belt: "#554b3e", dark: "#223b5a", head: "helm", headColor: "#aebdcd", shoulder: "#9eafc5", emblem: "#d9c06a" },
  npc_merchant: { coat: "#61764b", trim: "#d9c99d", belt: "#79583a", dark: "#34472d", head: "cap", headColor: "#586f41", pack: "#806342" },
  npc_smith: { coat: "#79583b", trim: "#c08a52", belt: "#493426", dark: "#34251b", head: "band", headColor: "#5d402b", apron: "#574433", gloves: "#694b35", metal: "#90969b" },
  npc_trainer: { coat: "#6c3430", trim: "#d6b47b", belt: "#51392e", dark: "#361c1b", head: "band", headColor: "#963e34", gloves: "#594237" },
  npc_classmaster: { coat: "#4d3d78", trim: "#e2cb82", belt: "#7b603d", dark: "#292040", head: "hat", headColor: "#493a71", emblem: "#e3c96c" },
  npc_enchanter: { coat: "#66518c", trim: "#c9b8df", belt: "#574669", dark: "#2e2347", head: "hat", headColor: "#514076", emblem: "#bca9e0" },
  npc_arena: { coat: "#71404a", trim: "#e4c46c", belt: "#4e3930", dark: "#36232b", head: "cap", headColor: "#8d5a54", shoulder: "#a77b69", emblem: "#d8b45e" },
  npc_boatman: { coat: "#456a73", trim: "#b8d0c8", belt: "#69553b", dark: "#243e48", head: "cap", headColor: "#486b72", scarf: "#8f9d87" },
  npc_scholar: { coat: "#4d567c", trim: "#d6c78e", belt: "#5c4b44", dark: "#252c4a", head: "hat", headColor: "#3e486e", beard: "#d8d2c4", emblem: "#d5bd70" },
  npc_altar: { coat: "#e1dcc4", trim: "#d8c06d", belt: "#927849", dark: "#64583f", head: "mitre", headColor: "#eee4cc", emblem: "#d4b35d", cross: "#d5b65e" },
  npc_vault: { coat: "#4b526d", trim: "#b7a5d5", belt: "#4a3b55", dark: "#242238", head: "hood", headColor: "#343047", eyes: "#bca1e8" },
  npc_quest: { coat: "#6e664c", trim: "#d8d0a6", belt: "#594631", dark: "#3d3526", head: "cap", headColor: "#6c654b", pack: "#725a3d" },
});
// Every registered monster receives a small, low-detail pixel identity layer.
const MONSTER_IDS = ["slime","bat","skeleton","skel_archer","goblin","goblin_spear","goblin_shaman","wolf","toad","bog_slime","cultist","snake","imp","ember_knight","magma_slime","forge_brute","wraith","frost_knight","ice_archer","snow_wisp","storm_wisp","storm_guard","tempest_mage","jelly","fallen_paladin","zealot","halo_wisp","fallen_blade","automaton","turret_bot","saw_bot","bomb_bot","eyeball","skull","shade","void_caller","royal_guard","royal_archer","chaos_mage","chaos_hound","rift_guard","blood_wisp","crimson_hunter","shard_mimic","null_automaton","paradox_marksman","chrono_sentinel","hex_oracle","void_stalker","eclipse_cultist","star_eater","abyss_mirror","resonance_tracker","shard_golem","abyss_sorcerer","rift_wraith","poison_spore","v_rust_warden","v_ash_hound","v_rot_slinger","v_blight_ooze","v_scrap_brute","v_frost_reaver","v_white_wisp","v_rime_caster","v_snow_stalker","v_glacier_shell","v_orrery_guard","v_star_scribe","v_comet_mote","v_lens_sniper","v_seal_eye","v_drowned_sailor","v_reef_jelly","v_tide_harpooner","v_abyss_angler","v_ruin_sentinel","v_glass_scorpion","v_mirage_dancer","v_prism_caster","v_sand_shard","v_glass_colossus","v_thorn_beast","v_root_shaman","v_spore_mother","v_grove_ranger","v_elder_treant","v_storm_lancer","v_volt_wisp","v_thunder_priest","v_gale_blade","v_spire_golem","v_gear_knight","v_tick_bomb","v_rewind_seer","v_pendulum","v_clock_turret","v_starless_wraith","v_void_ripper","v_dark_choir","v_null_star","v_abyss_priestess","v_heart_guard","v_vein_crawler","v_pulse_caster","v_core_archer","v_heart_colossus","t_sarco_guard","t_tomb_mummy","t_scarab","t_seal_keeper","t_canopic","t_memory_echo","t_court_judge","t_duelist","t_scribe_eye","t_court_bailiff","t_inverse_knight","t_gravity_orb","t_mirror_mage","t_crown_hound","t_throne_guard"];
function monsterKind(id) {
  if (/slime|ooze|mimic|spore/.test(id)) return "slime";
  if (/bat/.test(id)) return "bat";
  if (/skeleton|skel_archer|skull|tomb_mummy|sarco|canopic|court_judge|bailiff/.test(id)) return "skeleton";
  if (/frost|ice|snow|glacier|rime|white/.test(id)) return "frost";
  if (/automaton|turret|machine|gear|clock|pendulum|chrono|paradox|engine|mechanic|tick_bomb|saw_bot|bomb_bot/.test(id)) return "automaton";
  if (/golem|colossus|brute|shell|ruin_sentinel|throne_guard/.test(id)) return "golem";
  if (/storm|volt|thunder|gale|lightning/.test(id)) return "storm";
  if (/glass|prism|sand|mirage/.test(id)) return "glass";
  if (/drowned|reef|tide|harpoon|sea|angler/.test(id)) return "sea";
  if (/root|grove|elder|treant|thorn/.test(id)) return "nature";
  if (/toad|frog|matron/.test(id)) return "toad";
  if (/wolf|hound|beast|scorpion|crawler|serpent|snake|scarab|harpy|boar|crown_hound/.test(id)) return "beast";
  if (/goblin|orc/.test(id)) return "goblin";
  if (/imp|ember|magma|fire|forge|volcano|heart|lava/.test(id)) return "fire";
  if (/wisp|wraith|ghost|jelly|eyeball|seal_eye|star_eater|halo|eye|mote|spirit|orb|void|abyss|rift|shade|eclipse|dark|null|night|starless|mirror|echo/.test(id)) return "wisp";
  if (/tomb|inverse|crown/.test(id)) return "tomb";
  return "humanoid";
}
export const MONSTER_DESIGNS = Object.freeze(Object.fromEntries(MONSTER_IDS.map((id) => [id, monsterKind(id)])));
// Boss silhouettes use a second, larger detail pass while retaining their original body and hitboxes.
const BOSS_IDS = ["giant_slime","skeleton_lord","goblin_chief","ogre_king","rot_matron","rot_queen","magma_golem","furnace_giant","frost_witch","frost_lord","storm_harpy","thunder_apostle","fallen_inquisitor","fallen_archangel","clock_warden","machine_colossus","abyss_maw","abyss_eye","chaos_knight","dungeon_king","rift_harbinger","scarlet_regent","null_archivist","paradox_engine","eclipse_warden","void_emperor","abyss_watcher","vb_rust_hunter","vb_erosion_lord","vb_snow_widow","vb_oblivion_queen","vb_orrery_keeper","vb_sealed_astrologer","vb_tide_caller","vb_drowned_king","vb_mirage_twin","vb_glass_sovereign","vb_root_witch","vb_slumber_titan","vb_storm_herald","vb_spire_tyrant","vb_clock_mender","vb_twisted_chronarch","vb_starless_shepherd","vb_night_devourer","vb_heart_warden","vb_island_heart","tb_sarco_warden","tb_tomb_keeper","tb_memory_copier","tb_oblivion_judge","tb_inverse_captain","tb_memory_king","ab_aries","ab_taurus","ab_gemini","ab_cancer","ab_leo","ab_virgo","ab_libra","ab_scorpio","ab_sagittarius","ab_capricorn","ab_aquarius","ab_pisces","ab_ophiuchus"];
function bossKind(id) {
  const constellationKinds = {
    ab_aries: "beast", ab_taurus: "golem", ab_gemini: "humanoid", ab_cancer: "sea",
    ab_leo: "beast", ab_virgo: "holy", ab_libra: "glass", ab_scorpio: "beast",
    ab_sagittarius: "humanoid", ab_capricorn: "beast", ab_aquarius: "sea",
    ab_pisces: "sea", ab_ophiuchus: "wisp",
  };
  if (constellationKinds[id]) return constellationKinds[id];
  if (id.startsWith("tb_")) return "tomb";
  if (/root|slumber|elder/.test(id)) return "nature";
  if (/slime|ooze/.test(id)) return "slime";
  if (/skeleton|lich|tomb|sarco|memory_copier|oblivion_judge/.test(id)) return "skeleton";
  if (/magma|furnace|heart|volcano|fire|demon|chaos/.test(id)) return "fire";
  if (/frost|snow|ice|skadi/.test(id)) return "frost";
  if (/storm|thunder|spire|volt/.test(id)) return "storm";
  if (/clock|machine|paradox|null|chron|engine|mender/.test(id)) return "automaton";
  if (/tide|drowned|sea/.test(id)) return "sea";
  if (/glass|mirage|prism/.test(id)) return "glass";
  if (/angel|holy|inquisitor/.test(id)) return "holy";
  if (/star|void|abyss|eclipse|night|dark|rift|ophiuchus|scorpio/.test(id)) return "wisp";
  if (/goblin|ogre|rot_|witch|queen|regent|king|captain|erosion|hunter|widow|twin|sovereign/.test(id)) return "beast";
  return "golem";
}
export const BOSS_DESIGNS = Object.freeze(Object.fromEntries(BOSS_IDS.map((id) => [id, bossKind(id)])));
export const NPC_VISUALS = Object.freeze({
  "전직소 관리인": "npc_classmaster", "던전 관문지기": "npc_guard", "심연의 관문지기": "npc_guard",
  "심연 보관고": "npc_vault", "잡화 상인 미라": "npc_merchant", "대장장이 브론": "npc_smith",
  "훈련 교관": "npc_trainer", "마법부여사 엘라": "npc_enchanter", "결투장 관리인 카일": "npc_arena",
  "뱃사공 노아": "npc_boatman", "베르단 관문지기": "npc_guard", "왕릉 문지기": "npc_guard",
  "2차 전직관 아르테아": "npc_classmaster", "베르단 공방장 하겐": "npc_smith", "잡화 상인 세나": "npc_merchant",
  "대장장이 그론": "npc_smith", "마법부여사 리엔": "npc_enchanter", "결투장 관리인 세이라": "npc_arena",
  "뱃사공 마레": "npc_boatman", "별자리 기록관 엘시": "npc_scholar", "제단지기 세레스": "npc_altar",
  "잡화 상인 루나": "npc_merchant", "대장장이 오리온": "npc_smith", "마법부여사 베가": "npc_enchanter",
  "결투장 관리인 노바": "npc_arena", "뱃사공 시리우스": "npc_boatman",
});
