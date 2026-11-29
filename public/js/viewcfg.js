// 3D 시점 설정: 시점(숄더뷰/탑다운), 마우스 감도, 상하 반전, 시야각, 조준 보정.
// 2D 모드에는 영향이 없다 (기존 조작 그대로).
const STORE = "abyss.view3d";

function load() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(STORE) ?? "{}") ?? {}; } catch {}
  return {
    mode: o.mode === "topdown" ? "topdown" : "shoulder",
    sens: Number.isFinite(o.sens) ? Math.max(0.2, Math.min(3, o.sens)) : 1,
    invertY: !!o.invertY,
    fov: Number.isFinite(o.fov) ? Math.max(60, Math.min(70, o.fov)) : 66,
    aimAssist: o.aimAssist !== false,
  };
}
export const VIEW = load();
export function saveView() {
  try { localStorage.setItem(STORE, JSON.stringify(VIEW)); } catch {}
}
/** 시점만 바꾸기 (V키·설정 공용) */
export function toggleViewMode() {
  VIEW.mode = VIEW.mode === "topdown" ? "shoulder" : "topdown";
  saveView();
  return VIEW.mode;
}
