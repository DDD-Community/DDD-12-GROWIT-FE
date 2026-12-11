// 회고 방 거실 분위기. 방 주소(id)로 정해져서 같은 방 친구들은 늘 같은 방을 봐요.
// 그림은 xmas-room.js 가 이 값으로 그려요. light: 벽이 밝아서 방 위 상단 바 글자를 어둡게 써요
// 그림체(12/10): 외곽선 없이 칠한 평면 그림(크레파스처럼 살짝 거친 가장자리는 트리에만). 단색 벽 + 단색 바닥,
//   트리에 빨간 반짝이 줄 · 흰 점 전구 · 촛불. 모든 방이 빨간 벽 + 초록 바닥이고, 방마다 창과 벽난로 자리만 좌우로 바뀌어요
const BASE = {
  light: false, ink: null,                     // ink: 외곽선 색(없으면 외곽선 없이 칠만)
  line: "rgba(40, 14, 8, .35)",                // 꼭 필요한 가는 선(봉투 접힘 같은)
  sky: { top: "#243156", moon: "#f3d77a", fx: "snow" },
  tree: { leaves: ["#1f5b34", "#174a2a", "#2e7445"], pot: "#7a4424", trunk: "#5e341b", tinsel: "#c42f3d" },
  gold: "#f3cf4a", red: "#c42f3d", leaf: "#2f7a46", teal: "#2f9fa0", cream: "#f3ead8",
};
const BERRY = { ...BASE, name: "크리스마스 파티 방",
  wall: ["#a52b36", "#a52b36"], floor: { c: "#245a38", c2: "#1c4a2d" }, rug: "#1c4a2d", // 빨간 벽 + 초록 바닥
  frame: "#5e2a1a",
  fire: { brick: "#e6d3b1", mouth: "#4a1f1c", mantel: "#5e2a1a", socks: ["#f3ead8", "#2f7a46", "#f3ead8"] } };
export const MOODS = [
  { ...BERRY, key: "berry", flip: false },
  { ...BERRY, key: "berry-r", flip: true },
];

// 방 주소 → 분위기 하나. 같은 주소는 늘 같은 분위기, 주소가 없으면 기본 크리스마스 거실
export function moodOf(roomId) {
  const s = String(roomId || "");
  if (!s) return MOODS[0];
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return MOODS[(h >>> 0) % MOODS.length];
}
