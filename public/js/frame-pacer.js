/**
 * requestAnimationFrame 프레임 제한기.
 * 화면 주사율이 60Hz보다 높아도 목표 FPS에 맞춰 안정적으로 프레임을 건너뛴다.
 * 긴 프레임 정체 뒤에는 누적된 프레임을 연속 실행하지 않고 다음 구간부터 재개한다.
 */
export function createFramePacer(toleranceMs = 0.75) {
  let nextAt = null;
  return {
    shouldRender(timestamp, fps = 60) {
      if (!Number.isFinite(timestamp) || !Number.isFinite(fps) || fps <= 0) return false;
      const step = 1000 / fps;
      if (nextAt == null) {
        nextAt = timestamp + step;
        return true;
      }
      if (timestamp + toleranceMs < nextAt) return false;
      const late = timestamp - nextAt;
      nextAt = late > step * 1.5 ? timestamp + step : nextAt + step;
      return true;
    },
    reset() { nextAt = null; },
  };
}
