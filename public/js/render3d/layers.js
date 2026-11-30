// 3D 지면 위 '겹치는 면'의 높이 규칙을 한 곳에서 관리한다.
//
//  지면에 얇게 겹치는 것은 네 종류다.
//    지면(바닥 타일) → 마을 잔디·길 덧칠 → 소품 바닥 데칼 → 예고/장판(base) → 스킬 발광(glow)
//  각자 높이를 여기저기 숫자로 적어 두면, 하나를 올릴 때 다른 것이 아래로 묻힌다.
//  (실제로 덧칠 면이 0.012인데 예고가 0.016이라 마을에서 예고가 묻혔다.)
//  그래서 순서가 뒤집히지 않도록 아래 한 표만 고치면 되게 한다.
//
//  값은 타일 단위다 (1타일 = 1유닛). 0.001 = 32px 화면에서 약 0.03px 높이.
//  깊이 버퍼 정밀도를 넘지 않도록 간격은 최소 0.004 이상 유지한다.

/** 바닥 타일 자체 */
export const FLOOR_Y = 0;
/** 마을 잔디·길 덧칠 (얇게 덮는 색면) */
export const OVERLAY_Y = 0.012;
/** 소품 바닥 장식(눕힌 데칼) */
export const DECAL_Y = 0.025;
/** 소품 그림자 */
export const SHADOW_Y = 0.04;
/** 바닥 예고·장판 층 */
export const BASE_Y = 0.06;
/** 스킬 발광 층 */
export const GLOW_Y = 0.064;

// 순서 검사: 위에서 아래로 갈수록 높아야 한다. 어기면 콘솔에 한 번만 경고한다.
const ORDER = [
  ["FLOOR_Y", FLOOR_Y], ["OVERLAY_Y", OVERLAY_Y], ["DECAL_Y", DECAL_Y],
  ["SHADOW_Y", SHADOW_Y], ["BASE_Y", BASE_Y], ["GLOW_Y", GLOW_Y],
];
let warned = false;
export function checkLayers() {
  if (warned) return;
  for (let i = 1; i < ORDER.length; i++) {
    if (!(ORDER[i][1] > ORDER[i - 1][1])) {
      warned = true;
      console.warn(`[ground] 층 높이 순서가 뒤집혔습니다: ${ORDER[i - 1][0]}=${ORDER[i - 1][1]} ≥ ${ORDER[i][0]}=${ORDER[i][1]}`);
    }
  }
}
checkLayers();
