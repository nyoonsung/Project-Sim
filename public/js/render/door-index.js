// 맵 생성 시 한 번만 실행하는 정적 문 타일 색인.
export function indexDoorCells(tiles, doorTile) {
  const cells = [];
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === doorTile) cells.push(i);
  return cells;
}
