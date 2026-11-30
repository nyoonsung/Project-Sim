// 3D 청크와 본 게임 코드 사이의 다리.
//  3D 코드는 지연 로딩되는 별도 파일로 묶이므로, game.js의 G 같은 상태를 새로 만들면 안 된다.
//  main.js가 ./render3d/index.js를 불러오기 직전에 globalThis.__ABYSS_APP을 채워 두고,
//  이 파일이 그 값을 그대로 내보낸다 → 같은 게임 상태·같은 함수·같은 캐시를 공유한다.
const A = globalThis.__ABYSS_APP ?? {};

export const G = A.G;
export const localStep = A.localStep;
export const moveDir = A.moveDir;
export const netClock = A.netClock;
export const isAllyFx = A.isAllyFx;
export const isFoeEnt = A.isFoeEnt;
export const tickQuality = A.tickQuality ?? (() => {});
export const preset = A.preset ?? (() => ({ weather: true }));
export const tickFeel = A.tickFeel ?? (() => {});
export const dtLookFor = A.dtLookFor ?? (() => null);
export const drawDT = A.drawDT ?? (() => {});
export const dtReady = A.dtReady ?? (() => false);
export const ANIM_TIME = A.ANIM_TIME ?? {};
export const baked_ = A.baked_ ?? (() => null);
export const bakedFrame = A.bakedFrame ?? (() => null);
export const titleDesign = A.titleDesign ?? (() => null);
export const itemIcon = A.itemIcon ?? (() => null);
export const dtFrame = A.dtFrame ?? (() => null);
export const shakeEnabled = A.shakeEnabled ?? (() => true);
export const drawSkillFx = A.drawSkillFx ?? (() => {});
export const skillFxBounds = A.skillFxBounds ?? null;
export const tickSkillFx = A.tickSkillFx ?? (() => {});
// 시점 설정(시점·감도·상하 반전·시야각·조준 보정): 본 게임 번들이 만든 같은 객체를 쓴다
export const VIEW = A.VIEW ?? { mode: "shoulder", sens: 1, invertY: false, fov: 66, aimAssist: true };
export const saveView = A.saveView ?? (() => {});
export const toggleViewMode = A.toggleViewMode ?? (() => VIEW.mode);
export const SKILLS = A.SKILLS ?? {};
export const skillReach = A.skillReach ?? (() => 150);
export const uiToast = A.uiToast ?? (() => {});
