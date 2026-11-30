// 관리자 페이지: 서버 현황, 플레이어 검색·상세·수정·지급·킥·밴·채금·이동, 공지, 감사 기록, 보안 로그
import { h, $, tipOn } from "./ui/dom.js";
import { TITLE_DESIGNS } from "/shared/titles.js";
import { itemTip } from "./ui/windows.js";
import { itemIcon } from "./ui/icons.js";
import { CLASS_INFO, STATS } from "/shared/classes.js";
import { MATERIALS, RARITIES, SLOT_NAME, SLOTS, WEAPON_TYPES, OFFHAND_TYPES, ARMOR_NAMES, VARIANT_TRAITS, RARITY_OPTS, OPTIONS, MYTHIC_EFFECTS, MYTHIC_TITLE_LIST, ENCHANTS, MAX_ENH, makeItem, optionMax, VMATS, SIGIL_NAMES } from "/shared/items.js";
import { UNIQUES, UNIQUE_BOSS_LOCATIONS } from "/shared/uniques.js";
import { PATHS } from "/shared/classes2.js";
import { ASTRA, CONSTELLATIONS } from "/shared/astra.js";
import { ITEMS, TITLE_COLORS, INVENTORY_SLOTS } from "/shared/constants.js";

const main = $("#gm-main");
const fmtT = (ms) => (ms ? new Date(ms).toLocaleString("ko-KR") : "-");
const fmtDur = (s) => `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`;

async function api(path, body) {
  const r = await fetch(path, { method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `오류 ${r.status}`);
  return j;
}
function flash(el, ok, text) { el.className = ok ? "ok-msg" : "err-msg"; el.textContent = text; }

let tab = "overview", timer = null;
const TABS = {
  async overview() {
    const s = await api("/api/gm/overview");
    return [
      h("div", { class: "cards" },
        ...[["접속 중", s.online], ["열린 방", s.rooms.length], ["틱 처리 시간", s.tickMs + "ms"], ["가동 시간", fmtDur(s.uptime)], ["메모리", s.mem + "MB"]].map(([k, v]) => h("div", { class: "card" }, h("div", { class: "v", text: v }), h("div", { class: "k", text: k })))),
      s.announcement ? h("div", { class: "box", text: "📢 고정 공지: " + s.announcement.text }) : null,
      h("h3", { text: "진행 중인 방" }),
      ...s.rooms.map((r) => h("div", { class: "room" },
        h("b", { text: r.kind === "town" ? "마을" : r.kind === "safe" ? `${r.floor}층 안전 구역` : `${r.floor}층 던전` }),
        h("span", { class: "mono", text: `  #${r.id} · 몬스터 ${r.monsters} · ${r.age}초 전 생성${r.boss ? " · 보스: " + r.boss : ""}` }),
        h("div", {}, ...r.players.map((p) => h("span", { class: "badge", text: `${p.name} Lv.${p.lv} ${CLASS_INFO[p.cls]?.name ?? ""} ${p.dead ? "💀" : `${p.hp}/${p.mh}`}` }))))),
    ];
  },
  async players() {
    const q = h("input", { placeholder: "닉네임 검색", value: lastQ });
    const island = h("select", {}, ...[["all", "전체"], ["verdan", "베르단 입도"], ["erden", "에르덴만"]].map(([v, t]) => h("option", { value: v, selected: islandFilter === v }, t)));
    const list = await api(`/api/gm/players?q=${encodeURIComponent(lastQ)}`);
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { lastQ = q.value.trim(); render(); } });
    island.addEventListener("change", () => { islandFilter = island.value; render(); });
    const rows = list.list.filter((p) => islandFilter === "all" || (islandFilter === "verdan" ? !!p.verdan_pass : !p.verdan_pass));
    const dungeonName = { 1: "에르덴 제1", 2: "에르덴 제2", 3: "베르단 제1", 4: "기억왕의 지하왕릉", 5: "성좌의 시련" };
    return [
      h("div", { class: "toolbar" }, q, h("button", { class: "btn small", onclick: () => { lastQ = q.value.trim(); render(); } }, "검색"), island,
        h("span", { class: "note", text: `목록 ${rows.length}명 · 베르단 진행도 포함` })),
      h("table", { class: "tbl" },
        h("tr", {}, ...["", "닉네임", "1차 직업", "2차 전직", "Lv", "에르덴1", "에르덴2", "베르단1", "지하왕릉", "섬", "현재 위치", "가입", "최근 접속", "상태"].map((t) => h("th", { text: t }))),
        ...rows.map((p) => h("tr", { class: "click", onclick: () => openPlayer(p.id) },
          h("td", {}, h("span", { class: "on-dot" + (p.online ? " y" : "") })),
          h("td", { text: p.username }),
          h("td", { text: CLASS_INFO[p.cls]?.name ?? "-" }),
          h("td", { text: PATHS[p.cls2]?.name ?? "-" }),
          h("td", { text: p.level ?? "-" }),
          h("td", { text: p.best_floor ?? 0 }),
          h("td", { text: `${p.best2 ?? 0}/30 · CP${p.checkpoint2 ?? 1}${p.cleared2 ? " ✓" : ""}` }),
          h("td", { text: `${p.best3 ?? 0}/100 · CP${p.checkpoint3 ?? 1}${p.cleared3 ? " ✓" : ""}` }),
          h("td", { text: `${p.best4 ?? 0}/30 · CP${p.checkpoint4 ?? 1}${p.cleared4 ? " ✓" : ""}` }),
          h("td", { text: p.verdan_pass ? "베르단" : "에르덴" }),
          h("td", { text: p.online ? (p.room === "town" ? (p.island === "astra" ? "아스트라엘" : p.island === "verdan" ? "베르단 마을" : "에르덴 마을") : `${dungeonName[p.dungeon] ?? "던전"} ${p.floor}층`) : "-" }),
          h("td", { text: fmtT(p.created_at) }),
          h("td", { text: fmtT(p.last_login) }),
          h("td", {}, p.banned_until > Date.now() ? h("span", { class: "badge ban", text: "차단" }) : null, p.muted_until > Date.now() ? h("span", { class: "badge mute", text: "채금" }) : null)))),
    ];
  },
  async notice() {
    const ta = h("textarea", { rows: 3, cols: 60, maxlength: 200, placeholder: "공지 내용 (최대 200자)" });
    const m1 = h("span"), m2 = h("span");
    const bc = h("input", { class: "txt", maxlength: 200, placeholder: "전체 채팅으로 한 번 보낼 메시지" });
    return [
      h("div", { class: "box" }, h("h3", { text: "고정 공지 (화면 위에 계속 표시)" }), ta, h("div", { class: "flexrow" },
        h("button", { class: "btn small primary", onclick: async () => { try { await api("/api/gm/announce", { text: ta.value }); flash(m1, true, "공지를 걸었어요."); } catch (e) { flash(m1, false, e.message); } } }, "공지 걸기"),
        h("button", { class: "btn small", onclick: async () => { await api("/api/gm/announce", { text: "" }); flash(m1, true, "공지를 내렸어요."); } }, "공지 내리기"), m1)),
      h("div", { class: "box" }, h("h3", { text: "전체 메시지" }), h("div", { class: "flexrow" }, bc,
        h("button", { class: "btn small primary", onclick: async () => { try { await api("/api/gm/broadcast", { text: bc.value }); bc.value = ""; flash(m2, true, "보냈어요."); } catch (e) { flash(m2, false, e.message); } } }, "보내기"), m2)),
    ];
  },
  async audit() {
    const { list } = await api("/api/gm/audit");
    return [h("table", { class: "tbl" }, h("tr", {}, ...["시간", "누가", "작업", "대상", "내용"].map((t) => h("th", { text: t }))),
      ...list.map((a) => h("tr", {}, h("td", { text: fmtT(a.at) }), h("td", { text: a.gm_name }), h("td", { text: a.action }), h("td", { text: a.target_name ?? "-" }), h("td", { class: "mono", text: a.detail ?? "" }))))];
  },
  async security() {
    const { list } = await api("/api/gm/security");
    const KIND = { admin_login: "관리자 로그인", admin_key_fail: "관리자 비밀번호 틀림", admin_setup: "관리자 비밀번호 설정", admin_password: "관리자 비밀번호 변경", login_fail: "로그인 실패", login_banned: "차단 계정 로그인", register: "가입", csrf_block: "다른 출처 요청 차단", ws_reject: "웹소켓 거부", ws_flood: "메시지 폭주", ws_bad_frame: "비정상 프레임", ws_bad_json: "잘못된 JSON", ws_bad_msg: "잘못된 메시지", ws_bad_schema: "형식 위반 메시지", ws_kick_abuse: "악용으로 연결 차단", gm_denied: "관리자 아닌 접근", password_change: "비밀번호 변경" };
    return [h("table", { class: "tbl" }, h("tr", {}, ...["시간", "종류", "계정", "IP", "내용"].map((t) => h("th", { text: t }))),
      ...list.map((a) => h("tr", {}, h("td", { text: fmtT(a.at) }), h("td", { text: KIND[a.kind] ?? a.kind }), h("td", { text: a.username ?? "-" }), h("td", { class: "mono", text: a.ip ?? "" }), h("td", { class: "mono", text: a.detail ?? "" }))))];
  },
};
let lastQ = "", islandFilter = "all";

async function openPlayer(id) {
  tab = "player";
  clearInterval(timer);
  for (const b of document.querySelectorAll("nav button")) b.classList.remove("on");
  const d = await api(`/api/gm/player/${id}`);
  const u = d.user, c = d.char;
  const msg = h("div");
  const act = (path, body, after) => async () => { try { const r = await api(`/api/gm/player/${id}/${path}`, body()); flash(msg, true, r.tempPassword ? `임시 비밀번호: ${r.tempPassword}  (플레이어에게 알려 주세요)` : r.count != null ? `심연 풀세트 ${r.count}개를 지급했어요. (+99 · Lv.250)` : "완료했어요." + (r.item ? ` (${r.item.name})` : "")); if (r.tempPassword) return; after?.(); setTimeout(() => openPlayer(id), 400); } catch (e) { flash(msg, false, e.message); } };
  const field = (lbl, el) => [h("span", { text: lbl }), el];
  const lv = h("input", { type: "number", min: 1, max: 250, value: c?.level ?? 1 });
  const gold = h("input", { type: "number", min: 0, step: 1, value: c?.gold ?? 0 });
  const pts = h("input", { type: "number", min: 0, step: 1, value: c?.unspent ?? 0 });
  const cp = h("select", {}, ...[1, 11, 21, 31, 41, 51, 61, 71, 81, 91].map((f) => h("option", { value: f, selected: c?.checkpoint === f }, `${f}층`)));
  const cls = h("select", {}, ...Object.entries(CLASS_INFO).map(([k, v]) => h("option", { value: k, selected: c?.cls === k }, v.name)));
  const statInputs = {};
  const statForm = h("div", { class: "form" });
  const drawStatForm = () => {
    for (const key of Object.keys(statInputs)) delete statInputs[key];
    const keys = CLASS_INFO[cls.value]?.stats ?? [];
    statForm.replaceChildren(...keys.flatMap((key) => {
      const input = h("input", { type: "number", min: 0, max: 1000000, step: 1, value: cls.value === c?.cls ? (c?.stats?.[key] ?? 0) : 0 });
      statInputs[key] = input;
      return field(STATS[key].name, input);
    }));
  };
  drawStatForm();
  cls.addEventListener("change", drawStatForm);
  const cons = Object.fromEntries(Object.keys(ITEMS).map((k) => [k, h("input", { type: "number", min: 0, max: ITEMS[k].max, value: c?.cons?.[k] ?? 0 })]));
  const rar = h("select", {}, ...RARITIES.map((r) => h("option", { value: r }, r)));
  const titleT = h("input", { type: "text", maxlength: 16, placeholder: "예: 던전의 정복자" });
  const titleD = h("select", { onchange: () => { if (titleD.value) titleT.value = titleD.value; } }, h("option", { value: "" }, "디자인 없음(글자)"), ...Object.keys(TITLE_DESIGNS).map((k) => h("option", { value: k }, `🎨 ${k}`)));
  const titleC = { v: TITLE_COLORS[0] };
  const ilvl = h("input", { type: "number", min: 1, max: 250, value: Math.max(1, c?.best || 1) });
  const slot = h("select", {}, h("option", { value: "" }, "무작위"), ...Object.entries(SLOT_NAME).map(([k, v]) => h("option", { value: k }, v)));
  const banH = h("input", { type: "number", min: 0, value: 24 });
  const banR = h("input", { maxlength: 200, placeholder: "사유" });
  const muteM = h("input", { type: "number", min: 0, value: 30 });
  const warpF = h("input", { type: "number", min: 1, max: 100, value: c?.checkpoint ?? 1 });
  const warpD = h("select", {}, h("option", { value: 1 }, "에르덴 제1 던전"), h("option", { value: 2 }, "에르덴 제2 던전 (1~30)"), h("option", { value: 3 }, "베르단 제1 던전 (1~100)"), h("option", { value: 4 }, "기억왕의 지하왕릉 (1~30)"), h("option", { value: 5 }, "성좌의 시련 (1~65, 5층=별자리 1개)"));
  const mkSelect = (value, options) => h("select", {}, ...options.map(([v, t]) => h("option", { value: String(v), selected: String(value) === String(v) }, t)));
  const cpOptions = (max) => [1, ...Array.from({ length: Math.floor((max - 1) / 10) }, (_, i) => (i + 1) * 10 + 1)].filter((n) => n <= max).map((n) => [n, `${n}층`]);
  const best2 = h("input", { type: "number", min: 0, max: 30, value: c?.best2 ?? 0 });
  const cp2 = mkSelect(c?.checkpoint2 ?? 1, cpOptions(30));
  const clear2 = mkSelect(String(!!c?.cleared2), [["false", "미정복"], ["true", "정복 완료"]]);
  const best3 = h("input", { type: "number", min: 0, max: 100, value: c?.best3 ?? 0 });
  const cp3 = mkSelect(c?.checkpoint3 ?? 1, cpOptions(100));
  const clear3 = mkSelect(String(!!c?.cleared3), [["false", "미정복"], ["true", "정복 완료"]]);
  const best4 = h("input", { type: "number", min: 0, max: 30, value: c?.best4 ?? 0 });
  const cp4 = mkSelect(c?.checkpoint4 ?? 1, cpOptions(30));
  const clear4 = mkSelect(String(!!c?.cleared4), [["false", "미정복"], ["true", "정복 완료"]]);
  const pass = mkSelect(String(!!c?.verdanPass), [["false", "미입도"], ["true", "입도 완료"]]);
  const island = mkSelect(c?.island ?? "erden", [["erden", "에르덴 섬"], ["verdan", "베르단 섬"], ["astra", "아스트라엘"]]);
  pass.addEventListener("change", () => { island.value = pass.value === "true" ? "verdan" : "erden"; });
  const cls2 = mkSelect(c?.cls2 ?? "", [["", "2차 전직 없음"], ...Object.entries(PATHS).filter(([, p]) => p.base === c?.cls).map(([k, p]) => [k, p.name])]);
  const progressBox = h("div", { class: "box" }, h("h3", { text: "던전·베르단 진행도 관리" }),
    h("div", { class: "form" },
      ...field("에르덴 제2 최고 층", best2), ...field("에르덴 제2 체크포인트", cp2), ...field("에르덴 제2 상태", clear2),
      ...field("베르단 제1 최고 층", best3), ...field("베르단 제1 체크포인트", cp3), ...field("베르단 제1 상태", clear3),
      ...field("지하왕릉 최고 층", best4), ...field("지하왕릉 체크포인트", cp4), ...field("지하왕릉 상태", clear4),
      ...field("베르단 입도", pass), ...field("현재 섬", island), ...field("2차 전직", cls2)),
    h("div", { class: "note", text: "GM 전용 진행도 조정입니다. 베르단 입도를 완료로 바꾸면 베르단 섬을 이용할 수 있고, 2차 전직은 해당 1차 직업 및 Lv.170 이상이어야 설정할 수 있어요." }),
    h("button", { class: "btn small primary", onclick: act("progress", () => ({ best2: +best2.value, checkpoint2: +cp2.value, cleared2: clear2.value === "true", best3: +best3.value, checkpoint3: +cp3.value, cleared3: clear3.value === "true", best4: +best4.value, checkpoint4: +cp4.value, cleared4: clear4.value === "true", verdanPass: pass.value === "true", island: island.value, cls2: cls2.value })) }, "진행도 저장"));
  // 3차: 아스트라엘 진행도 (입도 · 별 13개 · 축복 단계·장착 · 별가루 · 시련 최고 층)
  const A = c?.astra ?? { pass: false, stars: {}, bless: {}, equip: [], dust: 0, clears: {} };
  const aPass = mkSelect(String(!!A.pass), [["false", "미입도"], ["true", "입도 완료"]]);
  const aDust = h("input", { type: "number", min: 0, max: 999999, value: A.dust ?? 0 });
  const aBest = h("input", { type: "number", min: 0, max: 65, value: c?.best5 ?? 0 });
  const aRows = CONSTELLATIONS.map((k) => {
    const star = h("input", { type: "checkbox", checked: !!A.stars?.[k.key] });
    const lvl = k.bless ? h("input", { type: "number", min: 1, max: ASTRA.blessMax, value: A.bless?.[k.key] ?? 1, style: { width: "52px" } }) : null;
    const eq = k.bless ? h("input", { type: "checkbox", checked: !!A.equip?.includes(k.key) }) : null;
    return { k, star, lvl, eq };
  });
  const aAllOn = (on) => () => { for (const r of aRows) if (!r.k.hidden || on) r.star.checked = on; };
  const astraBox = h("div", { class: "box" }, h("h3", { text: "아스트라엘 진행도 관리 (3차)" }),
    h("div", { class: "form" }, ...field("아스트라엘 입도", aPass), ...field("별가루", aDust), ...field("성좌의 시련 최고 층 (0~65)", aBest)),
    h("table", { class: "gm-astra-table" },
      h("tr", {}, h("th", { text: "별자리" }), h("th", { text: "별 밝힘" }), h("th", { text: `축복 단계 (1~${ASTRA.blessMax})` }), h("th", { text: "축복 장착" }), h("th", { text: "클리어" })),
      ...aRows.map((r) => h("tr", {}, h("td", { text: `${r.k.sign} ${r.k.name}${r.k.hidden ? " (숨겨진 13번째)" : ""}` }), h("td", {}, r.star), h("td", {}, r.lvl ?? h("span", { class: "note", text: "축복 없음 · 칭호" })), h("td", {}, r.eq ?? ""), h("td", { text: `${A.clears?.[r.k.key] ?? 0}회` })))),
    h("div", { class: "row" },
      h("button", { class: "btn small", onclick: aAllOn(true) }, "13개 모두 밝힘"),
      h("button", { class: "btn small", onclick: aAllOn(false) }, "모두 끔")),
    h("div", { class: "note", text: `입도를 완료로 바꾸면 아스트라엘에 갈 수 있어요(레벨 ${ASTRA.needLevel}·베르단 50층 조건 무시). 축복 장착은 최대 ${ASTRA.blessSlots}개(열세 번째 별을 밝히면 ${ASTRA.blessSlotsMax}개)이고, 밝히지 않은 별의 축복은 자동으로 빠져요. 열세 번째 별을 밝히면 칭호 「${ASTRA.title.text}」도 지급돼요.` }),
    h("button", { class: "btn small primary", onclick: act("astra", () => ({
      pass: aPass.value === "true", dust: +aDust.value, best5: +aBest.value,
      stars: aRows.filter((r) => r.star.checked).map((r) => r.k.key),
      bless: Object.fromEntries(aRows.filter((r) => r.lvl && r.star.checked).map((r) => [r.k.key, Math.max(1, Math.min(ASTRA.blessMax, Math.round(+r.lvl.value) || 1))])),
      equip: aRows.filter((r) => r.eq?.checked && r.star.checked).map((r) => r.k.key),
    })) }, "아스트라엘 진행도 저장"));
  const matAdds = Object.fromEntries(VMATS.map((m) => [m.id, h("input", { type: "number", min: 0, max: 999999, value: 0 })]));
  const sigilAdds = Object.fromEntries(SIGIL_NAMES.map((name, i) => [String(i + 1), h("input", { type: "number", min: 0, max: 9999, value: 0 })]));
  const heartAdd = h("input", { type: "number", min: 0, max: 9999, value: 0 });
  const resourceBox = h("div", { class: "box" }, h("h3", { text: "베르단 재료·각인 지급" }),
    h("div", { class: "form" },
      ...VMATS.flatMap((m) => field(m.name + " 추가", matAdds[m.id])),
      ...SIGIL_NAMES.flatMap((name, i) => field(`지역 각인 ${i + 1} · ${name}`, sigilAdds[String(i + 1)])),
      ...field("섬 심장핵 추가", heartAdd)),
    h("div", { class: "note", text: "입력한 수량만큼 기존 보유량에 더합니다. 0은 그대로 유지돼요." }),
    h("button", { class: "btn small primary", onclick: act("resources", () => ({ mats: Object.fromEntries(Object.entries(matAdds).map(([k, el]) => [k, +el.value])), sigils: Object.fromEntries(Object.entries(sigilAdds).map(([k, el]) => [k, +el.value])), hearts: +heartAdd.value })) }, "베르단 재화 지급"));
  const itemCell = (it, where) => {
    const cv = document.createElement("canvas"); cv.width = 32; cv.height = 32; cv.getContext("2d").drawImage(itemIcon(it), 0, 0);
    const el = h("div", { class: "cell r-" + it.rarity }, cv, it.enh ? h("span", { class: "enh", text: "+" + it.enh }) : null);
    tipOn(el, () => [...itemTip(it), h("div", { class: "tt-sub", text: `uid ${it.uid} · ${where} · 클릭하면 회수` })]);
    el.addEventListener("click", act("remove-item", () => ({ uid: it.uid })));
    return el;
  };
  main.replaceChildren(
    h("div", { class: "toolbar" }, h("button", { class: "btn small", onclick: () => { tab = "players"; render(); } }, "← 목록"),
      h("b", { text: u.username }), h("span", { class: "on-dot" + (d.online ? " y" : "") }),
      d.online ? h("span", { text: `${d.room.kind === "town" ? "마을" : `${d.room.floor}층`} · HP ${d.room.hp}/${d.room.mh}` }) : h("span", { class: "note", text: "오프라인" }),
      u.banned_until > Date.now() ? h("span", { class: "badge ban", text: `차단 ~${fmtT(u.banned_until)} (${u.ban_reason ?? ""})` }) : null,
      u.muted_until > Date.now() ? h("span", { class: "badge mute", text: `채금 ~${fmtT(u.muted_until)}` }) : null),
    msg,
    h("div", { class: "split" },
      h("div", {},
        h("div", { class: "box" }, h("h3", { text: "캐릭터 수정" }),
          h("div", { class: "form" }, ...field("레벨", lv), ...field("골드", gold), ...field("스탯 포인트", pts), ...field("체크포인트", cp), ...field("직업", cls),
            ...Object.entries(cons).flatMap(([k, el]) => field(ITEMS[k].name, el))),
          h("h4", { text: "능력치 직접 배분" }),
          statForm,
          h("div", { class: "note", text: "각 능력치의 최종 투자 수치를 직접 지정해요. 선택한 직업의 전용 능력치만 입력할 수 있으며, 직업 변경 시 새 직업의 능력치 항목이 표시돼요." }),
          h("button", { class: "btn small primary", onclick: act("edit", () => ({
            level: +lv.value, gold: +gold.value,
            ...(cls.value === c?.cls ? { unspent: +pts.value } : {}),
            checkpoint: +cp.value, cls: cls.value,
            stats: Object.fromEntries(Object.entries(statInputs).map(([k, el]) => [k, Number(el.value)])),
            cons: Object.fromEntries(Object.entries(cons).map(([k, el]) => [k, +el.value])),
          })) }, "캐릭터·스탯 저장")),
        exactGiveBox(c, act),
        h("div", { class: "box" }, h("h3", { text: "GM 빠른 조치" }),
          h("div", { class: "flexrow" },
            h("button", { class: "btn small", onclick: act("restore", () => ({})) }, "즉시 부활·HP/MP 회복"),
            h("button", { class: "btn small", onclick: act("repair-all", () => ({})) }, "가방·장착 장비 전체 수리"),
            ...(u.username === "GM_윤성" ? [h("button", { class: "btn small primary", onclick: () => { if (confirm("GM_윤성 계정에 전체 심연 장비 38개를 지급할까요?\n모든 무기·보조장비·방어구 변형·고유 유물·8개 직업 전용 무기를 포함합니다.\n모두 Lv.250 · +99 · 최대 옵션 5개 · 최대 내구도 · 잠금 상태이며, 기존 장비는 유지됩니다.")) act("give-abyss-max-bundle", () => ({}))(); } }, c?.gmAbyssMaxSetV1 ? "심연 풀세트 지급 완료" : "GM_윤성 심연 풀세트(+99) 지급")] : []),
            h("button", { class: "btn small", onclick: () => { if (confirm("레벨 250 직업 전용 심연 무기를 지급할까요?")) act("give-class-relic", () => ({}))(); } }, "직업 전용 심연 무기 지급"))),
        resourceBox,
        h("details", { class: "box" }, h("summary", { text: "무작위 아이템 지급" }), h("div", { class: "form" }, ...field("등급", rar), ...field("아이템 레벨", ilvl), ...field("부위", slot)),
          h("button", { class: "btn small primary", onclick: act("give", () => ({ rarity: rar.value, ilvl: +ilvl.value, slot: slot.value || undefined })) }, "무작위로 지급")),
        h("div", { class: "box" }, h("h3", { text: "칭호 (관리자만 줄 수 있음)" }),
          h("div", { class: "form" }, ...field("디자인", titleD), ...field("칭호", titleT), ...field("색", h("div", { class: "flexrow" }, ...TITLE_COLORS.map((col) => { const b = h("button", { class: "btn small swatch" + (titleC.v === col ? " on" : ""), style: { background: col, width: "22px", height: "18px", padding: 0 }, title: col, onclick: () => { titleC.v = col; for (const x of b.parentNode.children) x.classList.toggle("on", x === b); } }); return b; })))),
          h("button", { class: "btn small primary", onclick: act("give-title", () => ({ text: titleT.value, color: titleC.v })) }, "칭호 주기"),
          h("div", { class: "note" }, ...((c?.titles ?? []).length ? c.titles.map((t) => h("span", { class: "gm-title", style: { color: t.color } }, `「${t.text}」${c.title === t.id ? "(장착)" : ""} `, h("button", { class: "btn small danger", onclick: act("remove-title", () => ({ tid: t.id })) }, "회수"))) : ["가진 칭호 없음"]))),
        accountBox(u, act, msg),
        h("div", { class: "box" }, h("h3", { text: "제재 · 이동" }),
          h("div", { class: "form" },
            ...field("차단(시간)", h("div", { class: "flexrow" }, banH, banR, h("button", { class: "btn small danger", onclick: act("ban", () => ({ hours: +banH.value, reason: banR.value })) }, "차단"), h("button", { class: "btn small", onclick: act("ban", () => ({ hours: 0 })) }, "해제"))),
            ...field("채팅 금지(분)", h("div", { class: "flexrow" }, muteM, h("button", { class: "btn small danger", onclick: act("mute", () => ({ minutes: +muteM.value })) }, "채금"), h("button", { class: "btn small", onclick: act("mute", () => ({ minutes: 0 })) }, "해제"))),
            ...field("연결 끊기", h("button", { class: "btn small danger", onclick: act("kick", () => ({ reason: "관리자에 의해 연결이 끊겼어요." })) }, "킥")),
            ...field("비밀번호", h("button", { class: "btn small", onclick: act("reset-password", () => ({})) }, "임시 비밀번호 발급")),
            ...field("마을로", h("button", { class: "btn small", onclick: act("town", () => ({})) }, "마을로 이동")),
            ...field("층 이동", h("div", { class: "flexrow" }, warpD, warpF, h("button", { class: "btn small", onclick: act("warp", () => ({ floor: +warpF.value, dungeon: +warpD.value })) }, "이동"))),
          )),
      ),
      h("div", {},
        c ? h("div", { class: "box" }, h("h3", { text: `${c.name} · Lv.${c.level} ${CLASS_INFO[c.cls]?.name}` }),
          h("div", { class: "note", text: `경험치 ${c.xp} · 골드 ${c.gold.toLocaleString()} · 제1 던전 최고 ${c.best ?? 0}층 · 제2 던전 최고 ${c.best2 ?? 0}층 · 베르단 ${c.best3 ?? 0}층 · 지하왕릉 ${c.best4 ?? 0}층${c.astra?.pass ? ` · 🌌 아스트라엘 별 ${Object.keys(c.astra.stars ?? {}).length}/13 · 별가루 ${c.astra.dust ?? 0}` : ""}${c.cls2 ? " · 2차 " + PATHS[c.cls2]?.name : ""}${c.verdanPass ? " · ⛵입도" : ""} · 체크포인트 ${c.checkpoint}층 · 처치 ${c.kills} · 쓰러짐 ${c.deaths} · 플레이 ${fmtDur(c.playtime)}${c.cleared ? " · 🏆 정복" : ""}` }),
          h("div", { class: "note", text: "스탯: " + JSON.stringify(c.stats) + ` · 남은 ${c.unspent}` }),
          h("div", { class: "note", text: "스킬: " + c.skills.filter(Boolean).join(", ") }),
          h("h4", { text: "장착" }), h("div", { class: "items" }, ...Object.values(c.equip).filter(Boolean).map((it) => itemCell(it, "장착"))),
          h("h4", { text: `가방 ${c.inv.length}/${INVENTORY_SLOTS}` }), h("div", { class: "items" }, ...c.inv.map((it) => itemCell(it, "가방")))) : h("div", { class: "box", text: "캐릭터 없음" }),
        c ? (() => {
          const dungeonProgress = (name, best, max, checkpoint, cleared, locked = false) => {
            const floor = Math.max(0, Math.min(max, Number(best) || 0));
            const pct = cleared ? 100 : Math.floor(floor / max * 100);
            const state = locked ? "입장 잠김" : cleared ? "정복 완료" : floor > 0 ? "진행 중" : "미도전";
            return h("div", { class: "gm-progress-row" },
              h("div", { class: "gm-progress-head" },
                h("b", { text: name }),
                h("span", { class: "gm-progress-state" + (cleared ? " done" : locked ? " locked" : ""), text: state })),
              h("div", { class: "gm-progress-track" },
                h("div", { class: "gm-progress-fill" + (cleared ? " done" : ""), style: { width: pct + "%" } })),
              h("div", { class: "gm-progress-meta", text: `${floor}/${max}층 (${pct}%) · 체크포인트 ${checkpoint ?? 1}층` }));
          };
          return h("div", { class: "box gm-island-box" },
            h("h3", { text: "베르단 섬 진행 현황" }),
            h("div", { class: "gm-island-flags" },
              h("span", { class: "gm-island-flag" + (c.verdanPass ? " active" : ""), text: c.verdanPass ? "⛵ 베르단 입도 완료" : "⛵ 베르단 입도 전" }),
              h("span", { class: "gm-island-flag" + (c.island === "verdan" ? " active" : ""), text: `현재 섬: ${c.island === "astra" ? "아스트라엘" : c.island === "verdan" ? "베르단" : "에르덴"}` }),
              h("span", { class: "gm-island-flag" + (c.cls2 ? " active" : ""), text: `2차 전직: ${PATHS[c.cls2]?.name ?? "미전직"}` })),
            h("div", { class: "gm-progress-list" },
              dungeonProgress("베르단 제1 던전", c.best3, 100, c.checkpoint3, !!c.cleared3),
              dungeonProgress("기억왕의 지하왕릉", c.best4, 30, c.checkpoint4, !!c.cleared4, !c.cleared3),
              dungeonProgress("에르덴 제2 던전", c.best2, 30, c.checkpoint2, !!c.cleared2)),
            h("div", { class: "gm-unlock-note", text: c.cleared3 ? "기억왕의 지하왕릉 입장 조건을 달성했어요." : "기억왕의 지하왕릉은 베르단 제1 던전 100층 정복 후 입장할 수 있어요." }),
            h("div", { class: "gm-resource-lines" },
              h("div", { class: "note", text: "베르단 재료: " + VMATS.map((m) => `${m.name} ${c.mats?.[m.id] ?? 0}`).join(" · ") }),
              h("div", { class: "note", text: "지역 각인: " + SIGIL_NAMES.map((name, i) => `${i + 1}.${c.sigils?.[i + 1] ?? 0}`).join(" · ") + ` · 섬 심장핵 ${c.hearts ?? 0}개` })));
        })() : null,
        c ? progressBox : null,
        c ? astraBox : null,
        h("div", { class: "box" }, h("h3", { text: "계정" }), h("div", { class: "mono", text: `가입 ${fmtT(u.created_at)} · 최근 접속 ${fmtT(u.last_login)} · IP ${u.last_ip ?? "-"}` })),
        h("div", { class: "box" }, h("h3", { text: "아이템·강화 기록" }), h("table", { class: "tbl" }, ...d.items.map((x) => h("tr", {}, h("td", { text: fmtT(x.at) }), h("td", { text: x.kind }), h("td", { class: "mono", text: x.detail }))))),
        h("div", { class: "box" }, h("h3", { text: "보안 기록" }), h("table", { class: "tbl" }, ...d.security.map((x) => h("tr", {}, h("td", { text: fmtT(x.at) }), h("td", { text: x.kind }), h("td", { class: "mono", text: x.detail ?? "" }))))),
      )));
}

async function render() {
  clearInterval(timer);
  for (const b of document.querySelectorAll("nav button")) b.classList.toggle("on", b.dataset.tab === tab);
  try { main.replaceChildren(...(await TABS[tab]()).filter((x) => x != null)); } catch (e) { main.replaceChildren(h("div", { class: "err-msg", text: e.message })); }
  if (tab === "overview") timer = setInterval(async () => { if (tab === "overview") main.replaceChildren(...(await TABS.overview()).filter((x) => x != null)); }, 3000);
}

async function boot() {
  const post = async (path, body) => {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    return r.ok ? null : j.error ?? "실패했어요.";
  };
  // 내 컴퓨터 서버 창의 주소(#key=...)로 들어오면 자동 로그인, 주소창에서 키는 바로 지움
  const m = location.hash.match(/key=([A-Za-z0-9_-]+)/);
  if (m) { history.replaceState(null, "", "/gm"); await post("/api/admin/login", { key: m[1] }); }
  const st = await fetch("/api/admin/me", { credentials: "same-origin" }).then((r) => r.json()).catch(() => ({}));
  if (!st.admin) {
    $("#gm-login").classList.remove("hidden");
    if (st.setup) {
      $("#gm-note").textContent = "처음이에요! 이 서버의 관리자 비밀번호를 정해 주세요. (8자 이상, 영문+숫자) 이 비밀번호를 아는 사람만 관리자 페이지에 들어올 수 있어요.";
      $("#gm-key").placeholder = "새 관리자 비밀번호";
      $("#gm-key").autocomplete = "new-password";
      $("#gm-key2").classList.remove("hidden");
      $("#gm-key2").required = true;
      $("#gm-go").textContent = "관리자 비밀번호 정하기";
    }
    $("#gm-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = $("#gm-key").value;
      if (st.setup && pw !== $("#gm-key2").value) { $("#gm-msg").textContent = "두 비밀번호가 달라요."; return; }
      const err = st.setup ? await post("/api/admin/setup", { password: pw }) : await post("/api/admin/login", { key: pw });
      if (err) $("#gm-msg").textContent = err; else location.reload();
    });
    return;
  }
  $("#gm-who").textContent = "관리자";
  $("#gm-out").addEventListener("click", async () => { await post("/api/admin/logout", {}); location.reload(); });
  $("#gm-pw").addEventListener("click", async () => {
    const next = prompt("새 관리자 비밀번호 (8자 이상, 영문+숫자)");
    if (!next) return;
    const err = await post("/api/admin/password", { next });
    alert(err ?? "관리자 비밀번호를 바꿨어요.");
  });
  for (const b of document.querySelectorAll("nav button")) b.addEventListener("click", () => { tab = b.dataset.tab; render(); });
  render();
}
window.addEventListener("hashchange", () => { if (/key=/.test(location.hash)) location.reload(); });
boot();

// ── 아이템 직접 만들어 지급: 부위 → 종류 → 등급·레벨·강화 → 옵션(종류·값) → 신화 효과·이름 → 인챈트, 오른쪽에 미리보기
const isPct = (k) => OPTIONS[k].fmt(0.1).includes("%");
function exactGiveBox(c, act) {
  const field = (lbl, el) => [h("span", { text: lbl }), el];
  const st = { slot: "weapon", type: "sword", variant: 0, rarity: "전설", ilvl: Math.max(1, c?.level || 1), enh: 0, opts: [], mythic: Object.keys(MYTHIC_EFFECTS)[0], title: MYTHIC_TITLE_LIST[0], ench: "", mat: "", unique: "", uDepth: 100 };
  const form = h("div", { class: "form" }), preview = h("div", { class: "gm-preview" });
  const sel = (val, list, on) => { const e = h("select", { onchange: () => on(e.value) }, ...list.map(([v, t]) => h("option", { value: v, ...(String(v) === String(val) ? { selected: true } : {}) }, t))); return e; };
  const num = (val, min, max, on, step = 1) => h("input", { type: "number", min, max, step, value: val, oninput: (e) => on(e.target.value) });
  const ri = () => RARITIES.indexOf(st.rarity);
  const defVal = (k) => { const m = optionMax(k, st.ilvl, ri()); return isPct(k) ? +(m * 100).toFixed(1) : m; };
  const fitOpts = () => {
    const n = RARITY_OPTS[ri()], keys = Object.keys(OPTIONS);
    st.opts = st.opts.slice(0, n);
    while (st.opts.length < n) { const k = keys.find((x) => !st.opts.some((o) => o.k === x)); st.opts.push({ k, v: defVal(k) }); }
  };
  const spec = () => ({ ...st, opts: st.opts.map((o) => ({ k: o.k, v: isPct(o.k) ? Number(o.v) / 100 : Number(o.v) })), ench: st.ench || null, mat: st.mat === "" ? null : +st.mat });
  const draw = () => {
    fitOpts();
    const types = st.slot === "weapon" ? Object.entries(WEAPON_TYPES).map(([k, v]) => [k, `${v.name} (${v.cls.filter((x) => x !== "adventurer").map((x) => CLASS_INFO[x]?.name ?? x).join("·") || "모험가"})`])
      : st.slot === "offhand" ? Object.entries(OFFHAND_TYPES).map(([k, v]) => [k, v.name])
      : ARMOR_NAMES[st.slot].map((nm, i) => [i, `${nm} — ${VARIANT_TRAITS[st.slot][i].desc}`]);
    if (st.slot === "weapon" && !WEAPON_TYPES[st.type]) st.type = "sword";
    if (st.slot === "offhand" && !OFFHAND_TYPES[st.type]) st.type = "shield";
    const rows = [
      ["부위", sel(st.slot, SLOTS.map((k) => [k, SLOT_NAME[k]]), (v) => { st.slot = v; draw(); })],
      ["종류", st.slot === "weapon" || st.slot === "offhand" ? sel(st.type, types, (v) => { st.type = v; draw(); }) : sel(st.variant, types, (v) => { st.variant = +v; draw(); })],
      ["재료(이름)", sel(st.mat, [["", "레벨에 맞춤 (자동)"], ...MATERIALS.map((m, i) => [i, `${m} (${i * 10 + 1}~${i * 10 + 10}층 재료)`])], (v) => { st.mat = v; upd(); })],
      ["등급", sel(st.rarity, RARITIES.map((r) => [r, r]), (v) => { st.rarity = v; for (const o of st.opts) o.v = defVal(o.k); draw(); })],
      ["아이템 레벨", h("input", { type: "number", min: 1, max: 250, value: st.ilvl, onchange: (e) => { st.ilvl = Math.max(1, Math.min(250, +e.target.value || 1)); for (const o of st.opts) o.v = defVal(o.k); draw(); } })],
      ["강화", num(st.enh, 0, MAX_ENH, (v) => { st.enh = +v || 0; upd(); })],
      ...st.opts.map((o, i) => [`옵션 ${i + 1}`, h("div", { class: "flexrow" },
        sel(o.k, Object.entries(OPTIONS).filter(([k]) => k === o.k || !st.opts.some((x) => x.k === k)).map(([k, v]) => [k, v.name + (isPct(k) ? " (%)" : "")]), (v) => { o.k = v; o.v = defVal(v); draw(); }),
        num(o.v, 0, 9999, (v) => { o.v = v; upd(); }, isPct(o.k) ? 0.1 : 0.1))]),
      ...(st.rarity === "신화" ? [
        ["신화 효과", sel(st.mythic, Object.entries(MYTHIC_EFFECTS).map(([k, v]) => [k, `${v.name} — ${v.desc}`]), (v) => { st.mythic = v; upd(); })],
        ["이름 앞말", sel(st.title, MYTHIC_TITLE_LIST.map((t) => [t, t]), (v) => { st.title = v; upd(); })]] : []),
      ...(st.rarity === "유니크" ? (() => {
        // 보스별 실제 등장 층과 누적 깊이를 아이템 이름 옆에 표시한다.
        const list = Object.values(UNIQUES).filter((d) => d.slot === st.slot);
        if (!list.some((d) => d.id === st.unique)) {
          st.unique = list[0]?.id ?? "";
          st.uDepth = UNIQUE_BOSS_LOCATIONS[st.unique]?.depth ?? st.uDepth;
        }
        const locationText = (id) => {
          const loc = UNIQUE_BOSS_LOCATIONS[id];
          return loc ? `${loc.dungeonName} ${loc.floor}층 · 누적 깊이 ${loc.depth}층` : "출현 위치 미등록";
        };
        const locationInfo = h("div", { class: "gm-unique-location", text: locationText(st.unique) });
        const depthInput = num(st.uDepth, 1, 325, (v) => { st.uDepth = Math.max(1, Math.min(325, +v || 1)); upd(); });
        return [
          ["보스 유니크", sel(st.unique, list.map((d) => [d.id, `${d.name} · ${locationText(d.id)}`]), (v) => {
            st.unique = v;
            const loc = UNIQUE_BOSS_LOCATIONS[v];
            locationInfo.textContent = locationText(v);
            if (loc) { st.uDepth = loc.depth; depthInput.value = loc.depth; }
            upd();
          })],
          ["획득 가능 깊이", locationInfo],
          ["능력치 적용 깊이", depthInput],
        ];
      })() : []),
      ["인챈트", sel(st.ench, [["", "없음"], ...Object.entries(ENCHANTS).map(([k, v]) => [k, `${v.name} — ${v.desc}`])], (v) => { st.ench = v; upd(); })],
    ];
    form.replaceChildren(...rows.flatMap(([k, el]) => field(k, el)));
    upd();
  };
  const upd = () => { const it = makeItem(spec()); preview.replaceChildren(...(it ? itemTip(it) : [h("div", { text: "-" })])); };
  draw();
  return h("div", { class: "box" }, h("h3", { text: "아이템 직접 만들어 지급" }),
    h("div", { class: "gm-give" }, form, preview),
    h("div", { class: "note", text: "옵션 값은 기본으로 그 레벨·등급의 일반 최대치가 들어가요. (최대 3배까지 입력 가능, % 옵션은 % 숫자로) 신화는 받는 사람 레벨에 맞춰 아이템 레벨이 자동으로 바뀌어요." }),
    h("button", { class: "btn small primary", onclick: act("give-exact", () => ({ spec: spec() })) }, "이 아이템 지급"));
}

// ── 닉네임 강제 변경 · 계정 삭제
function accountBox(u, act, msg) {
  const nameIn = h("input", { maxlength: 12, placeholder: "새 닉네임 (2~12자)", value: "" });
  const delIn = h("input", { maxlength: 12, placeholder: `확인: ${u.username} 입력` });
  const del = async () => {
    if (delIn.value !== u.username) return flash(msg, false, `삭제하려면 아래 칸에 닉네임 '${u.username}'을(를) 그대로 입력하세요.`);
    if (!confirm(`정말 ${u.username} 계정을 삭제할까요?\n캐릭터·아이템·골드가 모두 사라지고 되돌릴 수 없어요.`)) return;
    try {
      await api(`/api/gm/player/${u.id}/delete-account`, { confirm: delIn.value });
      flash(msg, true, `${u.username} 계정을 삭제했어요.`);
      setTimeout(() => { tab = "players"; render(); }, 900);
    } catch (e) { flash(msg, false, e.message); }
  };
  return h("div", { class: "box" }, h("h3", { text: "닉네임 · 계정" }),
    h("div", { class: "form" },
      h("span", { text: "닉네임 변경" }), h("div", { class: "flexrow" }, nameIn, h("button", { class: "btn small primary", onclick: act("rename", () => ({ name: nameIn.value })) }, "강제 변경")),
      h("span", { text: "계정 삭제" }), h("div", { class: "flexrow" }, delIn, h("button", { class: "btn small danger", onclick: del }, "계정 삭제"))),
    h("div", { class: "note", text: "닉네임 변경은 1시간 제한 없이 바로 바뀌고, 플레이어는 새 닉네임으로 로그인해야 해요. 계정 삭제는 캐릭터까지 완전히 지우며 되돌릴 수 없어요(기록은 감사 로그에 남아요)." }));
}
