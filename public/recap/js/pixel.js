// 엔딩 크레딧의 픽셀 그림. 모두 여기서 코드로 직접 그려요(그림 파일 없음).
// 등장인물은 그로잇 캐릭터(픽셀 그로롱, 성격 그로롱 16, 친구 다섯)예요. 방 사람마다 고른 캐릭터로 나와요.
// 장면 하나는 가로 72 × 세로 52칸짜리 작은 그림이고, 화면에서는 한 칸이 8픽셀로 커져요.
export const PW = 72, PH = 52;

const K = "#2b2233"; // 진한 선·소품
export const CONFETTI = ["#7ccf00", "#4aa3ff", "#ff8a5b", "#c58bff", "#ffd84d", "#ff7eb6", "#45d6c0", "#f06a6a"];

// 그로잇 캐릭터 다섯: 더듬이 두 개, 둥근 머리, 작은 몸. 사용자가 준 캐릭터 그림을 픽셀로 옮겼어요.
// 14 × 17칸. t 더듬이 끝 · n 더듬이 줄기 · h 머리 · H 머리 그늘 · g 얼굴 · p 눈 둘레 · E 눈 · b 볼 · m 입 · d 몸 · D 몸 그늘 · r 팔 · f 발
const HEAD = [
  ".tt........tt.",
  ".tt........tt.",
  "...n......n...",
  "....hhhhhh....",
  "..hhhhhhhhhH..",
  ".hhhhhhhhhhhH.",
  ".hpEpggggpEpH.",
  ".hpEpggggpEpH.",
  ".hbgggmmgggbH.",
  ".hhggggggggHH.",
  "..hhhhhhhHHH..",
];
const BODY = ["....dddddD....", "..rdddddddDr..", "..rdddddddDr..", "....dddddD...."];
const LEGS = [["....dd..dD....", "....ff..ff...."], ["...dd....dD...", "...ff....ff..."]];
const EYE = "#1c1c22";
// 이름은 생김새로 붙인 임시 이름이에요 🟠
export const BUDDIES = [
  { key: "mint", name: "민트", ink: { t: "#bdf2b4", n: "#a2dd9a", h: "#bdf2b4", H: "#a2dd9a", g: "#bdf2b4", p: "#bdf2b4", E: EYE, b: "#ff9fb0", m: "#e0607a", d: "#bdf2b4", D: "#a2dd9a", r: "#bdf2b4", f: "#a2dd9a" } },
  { key: "flower", name: "꽃잎", ink: { t: "#bdf2b4", n: "#a2dd9a", h: "#bdf2b4", H: "#a8e3a0", g: "#bdf2b4", p: "#bdf2b4", E: EYE, b: "#ff9fb0", m: "#e0607a", d: "#bdf2b4", D: "#a2dd9a", r: "#bdf2b4", f: "#a2dd9a" },
    // 얼굴 둘레의 꽃잎 다섯 장(초록 셋, 살구색 둘)
    pre(P) { P(4, 0, 6, 4, "#cdf7c4"); P(-2, 3, 5, 5, "#cdf7c4"); P(11, 3, 5, 5, "#ffdcc6"); P(-1, 7, 5, 4, "#cdf7c4"); P(10, 7, 5, 4, "#ffdcc6"); } },
  { key: "flame", name: "불꽃", ink: { t: "#ffc24a", n: "#ff7a5c", h: "#ff8a66", H: "#f46a4e", g: "#ffc79a", p: "#ffc79a", E: EYE, b: "#ff7a90", m: "#c9304a", d: "#ff9a6b", D: "#f47a52", r: "#ff9a6b", f: "#f47a52" },
    // 머리 위로 솟은 불꽃 끝, 배의 불꽃 무늬
    pre(P) { P(6, 0, 2, 3, "#ff8a66"); P(5, 2, 5, 1, "#ff8a66"); P(9, 1, 1, 2, "#ff8a66"); P(1, -1, 1, 1, "#ff7a5c"); P(12, -1, 1, 1, "#ff7a5c"); },
    post(P, dy) { P(6, 12, 2, 2, "#ffc79a"); P(6, 11, 1, 1, "#ffc79a"); } },
  { key: "latte", name: "라떼", ink: { t: "#f6e3b4", n: "#ead29a", h: "#f6e3b4", H: "#ead29a", g: "#f6e3b4", p: "#f6e3b4", E: "#f6e3b4", b: "#ffb0b0", m: "#3a2a1a", d: "#f6e3b4", D: "#ead29a", r: "#f6e3b4", f: "#8a5a3a" },
    // 머리 위 라떼 아트, 감은 눈, 두 손에 든 잔
    post(P, dy) {
      P(4, 3 + dy, 6, 1, "#d9a86c"); P(3, 4 + dy, 8, 1, "#d9a86c"); P(6, 3 + dy, 2, 1, "#ffffff"); P(5, 4 + dy, 4, 1, "#ffffff");
      P(2, 7 + dy, 3, 1, "#3a2a1a"); P(9, 7 + dy, 3, 1, "#3a2a1a");
      P(5, 11, 4, 3, "#ffffff"); P(6, 11, 2, 1, "#9a6a3c"); P(9, 12, 1, 1, "#ffffff"); P(3, 12, 2, 1, "#f6e3b4"); P(9, 13, 2, 1, "#f6e3b4");
    } },
  { key: "sloth", name: "늘보", ink: { t: "#b98552", n: "#a4713f", h: "#b98552", H: "#a4713f", g: "#f3dfb8", p: "#a87848", E: "#2a1a10", b: "#ff9f9f", m: "#5a3a22", d: "#b98552", D: "#a4713f", r: "#b98552", f: "#a4713f" },
    post(P, dy) { P(6, 7 + dy, 2, 1, "#5a3a22"); P(2, 13, 1, 1, "#f3dfb8"); P(11, 13, 1, 1, "#f3dfb8"); } },
  // 그로롱(그로잇 대표 캐릭터)을 같은 틀로 옮긴 픽셀 그로롱: 민트빛 초록 몸, 반짝이는 검은 눈, 크게 웃는 입
  { key: "grorong", name: "그로롱", ink: { t: "#6fe38c", n: "#45c86a", h: "#6fe38c", H: "#45c86a", g: "#6fe38c", p: "#6fe38c", E: "#0f2a20", b: "#6fe38c", m: "#14382a", d: "#6fe38c", D: "#45c86a", r: "#6fe38c", f: "#45c86a" },
    post(P, dy) {
      P(4, 3 + dy, 3, 1, "#a9f5bb"); P(3, 4 + dy, 2, 1, "#a9f5bb"); // 머리 윗빛
      P(3, 6 + dy, 1, 1, "#ffffff"); P(10, 6 + dy, 1, 1, "#ffffff"); // 눈 반짝임
      P(5, 8 + dy, 4, 1, "#14382a"); P(6, 9 + dy, 2, 1, "#ff8f9e"); // 웃는 입과 혀
    } },
];
/* ---------- 성격 그로롱 16 (MBTI 네 글자처럼) ----------
   모두 그로롱 가족이고, 글자마다 생김새로 드러나요.
   E 팔을 번쩍 들고 크게 웃어요 · I 눈을 반쯤 감고 차분해요
   S 튼튼한 장화 · N 더듬이 끝이 별처럼 반짝여요
   T 작은 안경 · F 분홍 볼
   J 단정한 나비넥타이 · P 삐죽 솟은 머리카락
   몸 색은 가운데 두 글자(S/N + T/F)로, 손에 든 소품은 성격마다 달라요. 이름과 소개는 그로잇이 붙인 거예요. */
const GROUP = {
  NF: { color: "#6fe38c", label: "마음파" },  // 그로롱 초록
  NT: { color: "#8ec5ff", label: "생각파" },  // 하늘
  SJ: { color: "#ffc866", label: "차곡파" },  // 귤
  SP: { color: "#ff9fc3", label: "모험파" },  // 분홍
};
const groupOf = (t) => (t[1] === "N" ? (t[2] === "F" ? "NF" : "NT") : (t[3] === "J" ? "SJ" : "SP"));
function lighter(hex, k = 0.45) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, "0");
  return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
}
// 소품: 오른손 쪽(가로 11~13칸)에 들어요
const PROPS = {
  notebook(P) { P(11, 11, 3, 4, "#f6f1e4"); P(11, 11, 1, 4, "#4aa3ff"); P(12, 12, 2, 1, "#c9c2b0"); },
  scarf(P) { P(3, 11, 8, 1, "#ff8fa3"); P(9, 12, 2, 2, "#ff8fa3"); },
  candle(P) { P(12, 12, 1, 3, "#fff3c4"); P(12, 11, 1, 1, "#ffb84d"); P(12, 10, 1, 1, "#ffd84d"); },
  map(P) { P(11, 12, 3, 3, "#f3dfb8"); P(12, 13, 1, 1, "#e8604c"); P(11, 14, 1, 1, "#c9a878"); },
  wrench(P) { P(12, 11, 1, 4, "#9aa3ad"); P(11, 11, 3, 1, "#9aa3ad"); },
  palette(P) { P(11, 12, 3, 2, "#f3dfb8"); P(11, 12, 1, 1, "#e8604c"); P(13, 12, 1, 1, "#4aa3ff"); P(12, 13, 1, 1, "#ffd84d"); },
  diary(P) { P(11, 11, 3, 4, "#c58bff"); P(12, 12, 1, 1, "#ffffff"); P(12, 13, 1, 1, "#ff7eb6"); },
  magnifier(P) { P(11, 11, 2, 2, "#bfe5ff"); P(13, 13, 1, 2, "#8a5a3a"); },
  board(P) { P(2, 16, 10, 1, "#e8604c"); P(3, 16, 1, 1, "#2b2233"); P(10, 16, 1, 1, "#2b2233"); },
  partyhat(P) { P(6, 0, 2, 1, "#ffd84d"); P(5, 1, 4, 1, "#ff7eb6"); P(4, 2, 6, 1, "#ff7eb6"); P(6, 1, 1, 1, "#ffffff"); },
  star(P) { P(12, 10, 1, 3, "#ffd84d"); P(11, 11, 3, 1, "#ffd84d"); },
  bulb(P) { P(11, 10, 3, 3, "#fff4a8"); P(12, 13, 1, 1, "#9aa3ad"); },
  clipboard(P) { P(11, 11, 3, 4, "#a8683a"); P(11, 12, 3, 2, "#f6f1e4"); P(12, 11, 1, 1, "#9aa3ad"); },
  cake(P) { P(11, 13, 3, 2, "#ffd0dc"); P(11, 12, 3, 1, "#ffffff"); P(12, 11, 1, 1, "#e8604c"); },
  megaphone(P) { P(11, 12, 1, 2, "#e8604c"); P(12, 11, 2, 4, "#ffd84d"); },
  flag(P) { P(12, 7, 1, 8, "#8a5a3a"); P(13, 7, 1, 3, "#e8604c"); },
};
export const PERSONALITIES = [
  ["ISTJ", "기록장", "notebook", "올해 일을 날짜별로 다 적어 둔 꼼꼼이"],
  ["ISFJ", "담요", "scarf", "친구 생일을 다 기억하는 다정한 담요"],
  ["INFJ", "촛불", "candle", "조용히 한 해의 의미를 찾는 촛불"],
  ["INTJ", "지도", "map", "내년 계획까지 이미 그려 둔 지도"],
  ["ISTP", "공구", "wrench", "말보다 손이 먼저, 뭐든 고쳐 보는 공구"],
  ["ISFP", "물감", "palette", "올해를 색으로 기억하는 물감"],
  ["INFP", "일기장", "diary", "마음속 장면을 일기로 남기는 몽글이"],
  ["INTP", "돋보기", "magnifier", "궁금한 건 끝까지 파고든 돋보기"],
  ["ESTP", "보드", "board", "일단 해 보고 생각하는 스케이트보드"],
  ["ESFP", "폭죽", "partyhat", "모임마다 분위기를 터뜨리는 폭죽"],
  ["ENFP", "별사탕", "star", "새로운 걸 보면 반짝이는 별사탕"],
  ["ENTP", "전구", "bulb", "아이디어가 하루에 열 번 켜지는 전구"],
  ["ESTJ", "클립보드", "clipboard", "모임 일정을 척척 정리하는 클립보드"],
  ["ESFJ", "케이크", "cake", "다 같이 모이면 케이크부터 챙기는 다정이"],
  ["ENFJ", "확성기", "megaphone", "친구들의 한 해를 응원하는 확성기"],
  ["ENTJ", "깃발", "flag", "올해 목표에 깃발을 꽂은 대장"],
];
for (const [type, name, prop, about] of PERSONALITIES) {
  const grp = groupOf(type), c = GROUP[grp].color, shade = darker(c, 0.82), lite = lighter(c);
  const [e, s, t, j] = type;
  BUDDIES.push({
    key: "p-" + type.toLowerCase(), name, type, group: grp, groupLabel: GROUP[grp].label, about,
    ink: { t: s === "N" ? "#fff3b0" : c, n: shade, h: c, H: shade, g: c, p: c, E: "#0f2a20", b: t === "F" ? "#ff9fb0" : c, m: "#14382a", d: c, D: shade, r: c, f: s === "S" ? "#8a5a3a" : shade },
    pre(P) { if (j === "P") { P(6, 2, 1, 1, c); P(7, 1, 1, 2, c); P(8, 2, 1, 1, shade); } },
    post(P, dy) {
      P(4, 3 + dy, 3, 1, lite); // 머리 윗빛
      if (e === "E") { P(5, 8 + dy, 4, 1, "#14382a"); P(6, 9 + dy, 2, 1, "#ff8f9e"); P(1, 9, 1, 3, c); P(12, 9, 1, 3, c); } // 크게 웃고 팔을 들어요
      else { P(3, 6 + dy, 1, 1, c); P(10, 6 + dy, 1, 1, c); } // 반쯤 감은 눈
      if (s === "N") { P(1, 0, 1, 1, "#ffffff"); P(12, 0, 1, 1, "#ffffff"); } // 별 반짝임
      if (t === "T") { P(2, 5 + dy, 3, 1, "#2b2233"); P(9, 5 + dy, 3, 1, "#2b2233"); P(5, 6 + dy, 4, 1, "#2b2233"); } // 안경
      if (j === "J") { P(5, 11, 1, 1, "#e8604c"); P(8, 11, 1, 1, "#e8604c"); P(6, 11, 2, 1, "#c9304a"); } // 나비넥타이
      PROPS[prop](P);
    },
  });
}
/* ---------- 그로롱 가족 10 (2026-12 새 캐릭터, 고르기 창에는 이 10개만 나와요) ----------
   그림은 public/img/grorong/family/<key>.jpg(배경 있는 정사각형). 방을 돌아다닐 배경 없는 그림은 아직 없어서,
   방 안에서는 그 몸 색(color)으로 코드 그로롱을 그려요. 이름 · 소개는 임시예요 🟠
   예전 캐릭터(0~21)는 친구들 방에 남아 있을 수 있어서 지우지 않고 뒤에 이어 붙여요(번호가 바뀌면 안 돼요). */
export const FAMILY = [
  ["chorong", "초롱", "#ffe2a8", "조용히 한 해를 밝혀 준 초롱"],
  ["bulssi", "불씨", "#ff8f6b", "신나면 폴짝 뛰는 열정 불씨"],
  ["bangul", "방울", "#bfdcff", "생각이 맑게 고이는 물방울"],
  ["kkotbong", "꽃봉", "#cdeec0", "천천히 피어나는 꽃봉오리"],
  ["pado", "파도", "#6fb8ff", "기분 따라 출렁이는 파도"],
  ["namu", "나무", "#d9a066", "한 해씩 나이테를 새기는 나무"],
  ["chalheuk", "찰흙", "#e8977a", "뭐든 빚어 보는 말랑 찰흙"],
  ["morae", "모래", "#e9c088", "하루하루 차곡차곡 쌓인 모래"],
  ["sujeong", "수정", "#d9c8f5", "반짝 생각이 많은 수정"],
  ["gangcheol", "강철", "#c4c9d1", "어떤 날도 단단히 버틴 강철"],
];
for (const [key, name, c, about] of FAMILY) {
  const shade = darker(c, 0.82), lite = lighter(c);
  BUDDIES.push({ key: "f-" + key, name, about, family: true, color: c, img: `/recap/img/grorong/family/${key}.jpg`,
    ink: { t: c, n: shade, h: c, H: shade, g: c, p: c, E: "#0f2a20", b: "#ff9fb0", m: "#14382a", d: c, D: shade, r: c, f: shade },
    post(P, dy) { P(4, 3 + dy, 3, 1, lite); P(3, 6 + dy, 1, 1, "#ffffff"); P(10, 6 + dy, 1, 1, "#ffffff"); P(5, 8 + dy, 4, 1, "#14382a"); } });
}
export const FAMILY_LOOKS = BUDDIES.map((b, i) => (b.family ? i : -1)).filter((i) => i >= 0);
export const isFamily = (look) => !!(BUDDIES[look] && BUDDIES[look].family);
export const isPersonality = (look) => !!(BUDDIES[look] && BUDDIES[look].type);
export const lookOfType = (type) => BUDDIES.findIndex((b) => b.type === type);

// 이제 캐릭터는 그로롱 가족 10종만 써요. 처음 온 사람(알을 아직 안 깨운 사람)의 기본은 초롱이고,
// 예전 캐릭터 번호(0–21: 친구 · 픽셀 그로롱 · 성격 그로롱)로 저장된 사람도 10종 중 하나로 바꿔서 보여 줘요(같은 번호는 늘 같은 캐릭터).
export const DEFAULT_LOOK = FAMILY_LOOKS[0];
export const toFamily = (look) => {
  const n = Number(look);
  if (isFamily(n)) return n;
  return FAMILY_LOOKS[(Number.isInteger(n) && n >= 0 ? n : 0) % FAMILY_LOOKS.length];
};
export const PICK_ORDER = [DEFAULT_LOOK, ...BUDDIES.map((_, i) => i).filter((i) => i !== DEFAULT_LOOK)];
export const kindOf = (look) => BUDDIES[((Number(look) || 0) % BUDDIES.length + BUDDIES.length) % BUDDIES.length];

export function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
function rows(g, list, x, y, ink, flip) {
  for (let r = 0; r < list.length; r++) for (let c = 0; c < 14; c++) {
    const ch = list[r][flip ? 13 - c : c];
    if (ch !== ".") px(g, x + c, y + r, 1, 1, ink[ch]);
  }
}
function darker(hex, k = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * k).toString(16).padStart(2, "0");
  return "#" + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
}

// 캐릭터 한 명. (x, y)는 왼쪽 위(14×17칸). look: 캐릭터 번호, f: 0 또는 1 (움직임 한 칸), walk: 걷는 다리
// gear: 내 데이터에 따라 다는 소품 { music: 헤드폰, health: 머리띠, photo: 목에 건 카메라 }
export function buddy(g, x, y, { look = 0, f = 0, flip = false, walk = false, gear = null } = {}) {
  const kind = kindOf(look), dy = walk ? 0 : f; // 서 있을 때는 숨 쉬듯 머리가 한 칸 내려와요
  const P = (cx, cy, w, h, c) => px(g, x + (flip ? 14 - cx - w : cx), y + cy, w, h, c);
  if (kind.pre) kind.pre((cx, cy, w, h, c) => P(cx, cy + dy, w, h, c));
  rows(g, BODY, x, y + 11, kind.ink, flip);
  rows(g, LEGS[walk ? f : 0], x, y + 15, kind.ink, flip);
  rows(g, HEAD, x, y + dy, kind.ink, flip);
  if (kind.post) kind.post(P, dy);
  if (!gear) return;
  if (gear.health) { P(2, 4 + dy, 10, 1, "#ff4d6d"); P(1, 5 + dy, 1, 1, "#ff4d6d"); P(12, 5 + dy, 1, 1, "#ff4d6d"); }
  if (gear.music) { P(3, 3 + dy, 8, 1, K); P(2, 4 + dy, 1, 2, K); P(11, 4 + dy, 1, 2, K); P(0, 6 + dy, 2, 3, "#4aa3ff"); P(12, 6 + dy, 2, 3, "#4aa3ff"); }
  if (gear.photo) { P(4, 11, 1, 1, K); P(9, 11, 1, 1, K); P(5, 12, 4, 3, K); P(6, 13, 2, 1, "#9ad0ff"); }
}

/* ---------- 작은 소품 ---------- */
export function disc(g, cx, cy, r, c) {
  for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); px(g, cx - w, cy + y, w * 2 + 1, 1, c); }
}
function heart(g, x, y, c = "#ff5d73") { px(g, x, y, 2, 1, c); px(g, x + 3, y, 2, 1, c); px(g, x, y + 1, 5, 2, c); px(g, x + 1, y + 3, 3, 1, c); px(g, x + 2, y + 4, 1, 1, c); }
function note(g, x, y, c) { px(g, x, y + 4, 2, 2, c); px(g, x + 2, y, 1, 5, c); px(g, x + 3, y, 2, 1, c); px(g, x + 4, y + 1, 1, 1, c); }
function star(g, x, y, c = "#fff7c2") { px(g, x, y - 1, 1, 3, c); px(g, x - 1, y, 3, 1, c); }
function bubble(g, x, y, w, h, tailLeft) {
  px(g, x + 1, y, w - 2, h, "#ffffff"); px(g, x, y + 1, w, h - 2, "#ffffff");
  px(g, tailLeft ? x + 2 : x + w - 4, y + h, 2, 1, "#ffffff"); px(g, tailLeft ? x + 2 : x + w - 3, y + h + 1, 1, 1, "#ffffff");
}
function cloud(g, x, y, c = "#ffffff") { px(g, x + 2, y, 6, 1, c); px(g, x, y + 1, 11, 2, c); px(g, x + 1, y + 3, 8, 1, c); }
function tree(g, x, y) { px(g, x + 3, y + 8, 2, 6, "#7a4b2a"); disc(g, x + 4, y + 4, 4, "#4f9d2d"); px(g, x + 2, y + 2, 2, 2, "#7cc94a"); }
function grass(g, y, c1 = "#7ccf00", c2 = "#5fae32") { px(g, 0, y, PW, PH - y, c1); for (let x = 2; x < PW; x += 7) px(g, x, y, 2, 1, c2); }
function bands(g, colors, y0 = 0, y1 = PH) { const h = (y1 - y0) / colors.length; colors.forEach((c, i) => px(g, 0, y0 + Math.floor(i * h), PW, Math.ceil(h) + 1, c)); }
function stars(g, t, n = 9, maxY = 24) { for (let i = 0; i < n; i++) { const x = (i * 37 + 5) % PW, y = (i * 23 + 3) % maxY; if (Math.floor(t * 1.5 + i) % 4) px(g, x, y, 1, 1, "#fff7c2"); } }

const GY = 44;          // 땅이 시작하는 줄
const SY = GY - 17;     // 서 있는 캐릭터의 y

/* ---------- 장면들: (g, t(초), o) → 72×52 그림. o = { me: 내 캐릭터 번호, friends: [친구 캐릭터 번호…], f } ---------- */
export const SCENES = {
  // 제목: 달밤 들판으로 걸어 들어와요
  title(g, t, o) {
    bands(g, ["#191736", "#211d45", "#2a2556"]); stars(g, t, 12, 30);
    disc(g, 56, 12, 6, "#fff3c4"); disc(g, 58, 10, 5, "#211d45");
    px(g, 0, 36, PW, 10, "#1f2a52"); disc(g, 14, 44, 12, "#263565"); disc(g, 58, 46, 14, "#263565");
    grass(g, GY, "#1f4a2c", "#2f6a3c");
    const x = Math.min(30, -12 + t * 13);
    buddy(g, x, SY, { look: o.me, f: o.f, walk: x < 30 });
  },
  // 사진: 들판에서 찰칵
  camera(g, t, o) {
    bands(g, ["#9fd8ff", "#b7e3ff", "#d2eeff"], 0, GY); cloud(g, (8 + t * 2) % 90 - 12, 6); cloud(g, (50 + t * 1.2) % 90 - 12, 13);
    disc(g, 60, 10, 5, "#ffe27a"); grass(g, GY);
    for (let i = 0; i < 5; i++) { px(g, 6 + i * 15, GY + 3, 1, 1, "#ffffff"); px(g, 12 + i * 15, GY + 5, 1, 1, "#ffd84d"); }
    buddy(g, 30, SY, { look: o.me, f: o.f });
    px(g, 34, SY + 12, 6, 3, K); px(g, 36, SY + 12, 2, 2, "#9ad0ff"); px(g, 35, SY + 11, 2, 1, K);
    if (Math.floor(t * 0.8) % 2 === 1 && (t * 0.8) % 1 < 0.25) { star(g, 37, SY + 10, "#ffffff"); px(g, 31, SY + 9, 12, 1, "#ffffff"); px(g, 37, SY + 4, 1, 11, "#ffffff"); }
  },
  // 음악: 방에서 헤드폰
  music(g, t, o) {
    px(g, 0, 0, PW, GY, "#f6c98b"); px(g, 0, GY, PW, PH - GY, "#b9774a"); px(g, 0, GY, PW, 1, "#8f5a36");
    px(g, 6, 8, 18, 16, "#7a4b2a"); px(g, 8, 10, 14, 12, "#20305a"); px(g, 14, 10, 1, 12, "#7a4b2a"); stars({ fillRect: (x, y, w, h) => { if (x >= 8 && x < 22 && y >= 10 && y < 22) g.fillRect(x, y, w, h); }, set fillStyle(v) { g.fillStyle = v; } }, t, 8, 22);
    px(g, 54, 26, 12, 18, "#3a2a3f"); disc(g, 60, 31, 2, "#6b5a70"); disc(g, 60, 38, 3, "#6b5a70");
    px(g, 22, GY + 2, 28, 4, "#e2725b"); px(g, 24, GY + 3, 24, 1, "#f2a48f");
    const y = SY, b = o.f;
    buddy(g, 30, y, { look: o.me, f: o.f });
    px(g, 29, y + 6 + b, 2, 3, "#ff5d73"); px(g, 43, y + 6 + b, 2, 3, "#ff5d73"); px(g, 30, y + 4 + b, 1, 2, K); px(g, 43, y + 4 + b, 1, 2, K);
    ["#ff5d73", "#4aa3ff", "#7ccf00"].forEach((c, n) => { const ph = (t * 0.45 + n / 3) % 1; note(g, 47 + n * 6 + Math.round(Math.sin(t * 2 + n) * 1.5), 30 - ph * 24, c); });
  },
  // 이야기: 둘이 마주 보고 말풍선
  talk(g, t, o) {
    bands(g, ["#ffd9b0", "#ffcc9a", "#ffc08a"], 0, GY);
    px(g, 4, 18, 10, 26, "#f2b27c"); px(g, 18, 24, 8, 20, "#eda86f"); px(g, 46, 20, 9, 24, "#eda86f"); px(g, 58, 14, 10, 30, "#f2b27c");
    for (let i = 0; i < 4; i++) { px(g, 6, 21 + i * 5, 2, 2, "#fff0d0"); px(g, 60, 17 + i * 5, 2, 2, "#fff0d0"); }
    px(g, 0, GY, PW, PH - GY, "#e8d9b5"); px(g, 0, GY, PW, 1, "#cdbb92");
    const friend = o.friends.length ? o.friends[0] : (o.me + 2) % BUDDIES.length;
    buddy(g, 14, SY, { look: o.me, f: o.f });
    buddy(g, 44, SY, { look: friend, f: 1 - o.f, flip: true });
    const turn = Math.floor(t / 1.3) % 2;
    if (turn === 0) { bubble(g, 20, 12, 14, 9, true); for (let i = 0; i < 3; i++) if ((t * 4) % 4 > i) px(g, 23 + i * 3, 16, 2, 2, K); }
    else { bubble(g, 38, 12, 13, 9, false); heart(g, 42, 14); }
  },
  // 기다렸던 날: 달력 앞에서 폴짝
  calendar(g, t, o) {
    px(g, 0, 0, PW, GY, "#cfe8ff"); px(g, 0, GY, PW, PH - GY, "#9ec2e6"); px(g, 0, GY, PW, 1, "#7fa6cf");
    px(g, 38, 5, 28, 30, "#8fa9c7"); px(g, 37, 4, 28, 30, "#ffffff"); px(g, 37, 4, 28, 6, "#ff6b6b"); px(g, 42, 2, 2, 4, K); px(g, 58, 2, 2, 4, K);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) px(g, 40 + c * 5, 13 + r * 5, 3, 3, "#dfe6ee");
    px(g, 50, 23, 3, 3, "#7ccf00"); if (Math.floor(t * 2) % 2) star(g, 51, 24, "#ffffff");
    const jump = Math.round(Math.abs(Math.sin(t * 3.2)) * 6);
    buddy(g, 12, SY - jump, { look: o.me, f: 0 });
    for (let i = 0; i < 8; i++) { const yy = ((t * 14 + i * 9) % 40); px(g, 4 + i * 8 + Math.round(Math.sin(t + i) * 2), yy, 1, 1, CONFETTI[i % CONFETTI.length]); }
  },
  // 몸이 한 일: 공원을 달려요
  run(g, t, o) {
    bands(g, ["#8fd0ff", "#a6dcff", "#c2e8ff"], 0, GY); disc(g, 10, 9, 5, "#ffe27a");
    cloud(g, 90 - ((t * 5) % 104), 6); cloud(g, 90 - ((t * 3 + 50) % 104), 15);
    disc(g, 20, 46, 12, "#8ed486"); disc(g, 56, 48, 16, "#7cc47a");
    tree(g, 90 - ((t * 18) % 110), 28); tree(g, 90 - ((t * 18 + 55) % 110), 28);
    px(g, 0, GY - 2, PW, 2, "#7ccf00"); px(g, 0, GY, PW, PH - GY, "#d9c08a");
    for (let i = 0; i < 6; i++) px(g, (i * 14 - (t * 26) % 14 + 14) % PW, GY + 3, 4, 1, "#c2a871");
    const f = Math.floor(t * 6) % 2;
    buddy(g, 28, SY - f, { look: o.me, f, walk: true });
    px(g, 25 - f, SY + 6, 1, 2, "#7fd0ff"); px(g, 22, SY + 12 + f, 3, 1, "#ffffff"); px(g, 20, SY + 14 - f, 2, 1, "#ffffff");
  },
  // AI: 밤의 책상, 노트북과 작은 로봇 친구
  ai(g, t, o) {
    px(g, 0, 0, PW, GY, "#1d2440"); px(g, 0, GY, PW, PH - GY, "#151a30");
    px(g, 50, 6, 14, 12, "#2c3560"); stars({ fillRect: (x, y, w, h) => { if (x >= 51 && x < 63 && y >= 7 && y < 17) g.fillRect(x, y, w, h); }, set fillStyle(v) { g.fillStyle = v; } }, t, 10, 18);
    buddy(g, 10, SY, { look: o.me, f: o.f });
    px(g, 24, 36, 40, 2, "#8a5f48"); px(g, 26, 38, 2, 6, "#6b4a3a"); px(g, 60, 38, 2, 6, "#6b4a3a");
    px(g, 28, 34, 16, 2, "#9aa3b5"); px(g, 30, 24, 12, 10, "#3a4160"); px(g, 31, 25, 10, 8, "#0d1020");
    const typed = Math.floor(t * 5) % 9;
    px(g, 32, 27, Math.min(8, typed), 1, "#bbf451"); px(g, 32, 29, Math.max(0, Math.min(6, typed - 2)), 1, "#7fd0ff"); if (Math.floor(t * 2) % 2) px(g, 32, 31, 1, 1, "#ffffff");
    px(g, 29, 22, 14, 1, "rgba(187,244,81,.25)");
    const hop = Math.floor(t * 2) % 2;
    px(g, 51, 27 - hop, 8, 7, "#cfd6e6"); px(g, 52, 34 - hop, 2, 2, "#9aa3b5"); px(g, 56, 34 - hop, 2, 2, "#9aa3b5"); px(g, 54, 24 - hop, 2, 3, "#9aa3b5"); px(g, 54, 23 - hop, 2, 1, "#ff5d73");
    px(g, 52, 29 - hop, 2, 2, Math.floor(t * 0.7) % 5 ? "#3fb950" : "#cfd6e6"); px(g, 56, 29 - hop, 2, 2, Math.floor(t * 0.7) % 5 ? "#3fb950" : "#cfd6e6"); px(g, 53, 32 - hop, 4, 1, "#6b7388");
    if (Math.floor(t * 3) % 3 === 0) star(g, 63, 22, "#bbf451"); if (Math.floor(t * 3) % 3 === 1) star(g, 47, 20, "#fff7c2");
  },
  // 빠져 있던 것: 큰 화면 앞 소파
  watch(g, t, o) {
    px(g, 0, 0, PW, GY, "#2a1f45"); px(g, 0, GY, PW, PH - GY, "#1c1430");
    const flick = ["#4aa3ff", "#ff8a5b", "#c58bff", "#45d6c0"][Math.floor(t * 1.4) % 4];
    px(g, 30, 6, 38, 26, "#0f0c1c"); px(g, 32, 8, 34, 22, flick); px(g, 32, 24, 34, 6, darker(flick, 0.7)); disc(g, 60, 13, 3, "#fff3c4");
    for (let i = 0; i < 4; i++) px(g, 45 + i, 15 + i, 1, 9 - i * 2, "#ffffff");
    px(g, 46, 32, 6, 4, "#0f0c1c"); px(g, 40, 36, 18, 1, "#0f0c1c");
    px(g, 26, 10, 46, 30, "rgba(255,255,255,.04)");
    px(g, 2, 30, 26, 14, "#c75b7a"); px(g, 2, 26, 4, 8, "#a8456a"); px(g, 24, 26, 4, 8, "#a8456a"); px(g, 4, 36, 22, 2, "#de7d98");
    buddy(g, 8, 21, { look: o.me, f: o.f, flip: false });
    px(g, 19, 31, 5, 6, "#ffffff"); px(g, 19, 31, 1, 6, "#ff5d73"); px(g, 21, 31, 1, 6, "#ff5d73"); px(g, 23, 31, 1, 6, "#ff5d73"); px(g, 19, 29, 2, 2, "#fff3c4"); px(g, 22, 30, 2, 1, "#fff3c4");
  },
  // 달라진 점: 작은 싹과 다 자란 꽃
  grow(g, t, o) {
    bands(g, ["#c9efff", "#d8f3d5", "#e6f7c9"], 0, GY); disc(g, 62, 9, 5, "#ffe27a"); cloud(g, 6 + (t * 1.5) % 10, 7);
    px(g, 0, GY, PW, PH - GY, "#a9744f"); px(g, 0, GY, PW, 1, "#8a5a3a");
    px(g, 6, 39, 10, 5, "#c96f4a"); px(g, 5, 38, 12, 2, "#de8a63"); px(g, 10, 35, 1, 3, "#5fae32"); px(g, 11, 34, 2, 1, "#a6e85a");
    for (let i = 0; i < 3; i++) if (Math.floor(t * 3) % 4 > i) px(g, 20 + i * 3, 37, 2, 1, "#8a5a3a");
    const grow = Math.min(20, 5 + t * 3.2);
    px(g, 52, 39, 12, 5, "#c96f4a"); px(g, 51, 38, 14, 2, "#de8a63"); px(g, 57, 38 - grow, 2, grow, "#5fae32");
    for (let k = 0; k < Math.floor(grow / 5); k++) { const yy = 34 - k * 5; if (k % 2) px(g, 59, yy, 4, 2, "#a6e85a"); else px(g, 53, yy, 4, 2, "#a6e85a"); }
    if (grow >= 18) { disc(g, 58, 38 - grow - 2, 3, "#ffffff"); disc(g, 58, 38 - grow - 2, 1, "#ffd84d"); if (Math.floor(t * 2) % 2) star(g, 65, 12, "#fff7c2"); }
    buddy(g, 30, SY, { look: o.me, f: o.f });
  },
  // 내년의 나에게: 언덕에서 보는 해돋이
  letter(g, t, o) {
    bands(g, ["#2d2a5a", "#5a3f7d", "#b05f7a", "#ee8a63", "#ffc36b"], 0, 36);
    const rise = Math.min(12, t * 2.2);
    disc(g, 22, 38 - rise, 7, "#fff0b8"); disc(g, 22, 38 - rise, 5, "#ffe27a");
    px(g, 0, 36, PW, PH - 36, "#24305a"); for (let i = 0; i < 5; i++) px(g, 14 + i * 3 + Math.round(Math.sin(t * 2 + i)), 38 + i * 2, 16 - i * 3, 1, "#ffc36b");
    disc(g, 54, 54, 22, "#1a2a3f"); px(g, 36, 44, 36, 8, "#1a2a3f");
    buddy(g, 46, 16, { look: o.me, f: o.f, flip: true });
    const up = Math.round(Math.sin(t * 1.6) * 1.5);
    px(g, 38, 20 + up, 7, 5, "#ffffff"); px(g, 38, 20 + up, 7, 1, "#e6e6e6"); px(g, 41, 22 + up, 1, 1, "#7ccf00"); px(g, 40, 21 + up, 3, 1, "#e6e6e6");
  },
  // 친구들이 남긴 한마디: 노을 들판의 친구들
  friends(g, t, o) {
    bands(g, ["#ffb38a", "#ffc79a", "#ffdcb0"], 0, GY); disc(g, 58, 12, 6, "#fff0b8"); grass(g, GY, "#6fbf3a", "#4f9d2d");
    const list = (o.friends.length ? o.friends : [(o.me + 1) % BUDDIES.length, (o.me + 2) % BUDDIES.length]).slice(0, 4);
    const gap = Math.min(17, Math.floor((PW - 16) / list.length)), x0 = Math.round((PW - (gap * (list.length - 1) + 14)) / 2);
    list.forEach((c, i) => {
      buddy(g, x0 + i * gap, SY, { look: c, f: (o.f + i) % 2, flip: i >= list.length / 2 });
      const ph = (t * 0.5 + i / list.length) % 1; heart(g, x0 + i * gap + 5, SY - 4 - ph * 14, ph > 0.8 ? "#ffc0c8" : "#ff5d73");
    });
  },
  // 함께한 사람들: 모두 나란히
  cast(g, t, o) {
    bands(g, ["#191736", "#221e48", "#2a2556"], 0, GY); stars(g, t, 10, 14);
    for (let x = 0; x < PW; x += 6) { const sag = Math.round(Math.sin((x / PW) * Math.PI) * 4); px(g, x, 8 + sag, 6, 1, "#4a4470"); px(g, x + 2, 9 + sag, 2, 2, Math.floor(t * 2 + x) % 3 ? CONFETTI[(x / 6) % CONFETTI.length | 0] : "#fff7c2"); }
    grass(g, GY, "#1f4a2c", "#2f6a3c");
    const list = [o.me, ...o.friends].slice(0, 6);
    const gap = list.length > 1 ? Math.min(15, Math.floor((PW - 16) / (list.length - 1))) : 0, x0 = Math.round((PW - (gap * (list.length - 1) + 14)) / 2);
    list.forEach((c, i) => { const hop = Math.round(Math.abs(Math.sin(t * 2.4 + i * 0.9)) * 3); buddy(g, x0 + i * gap, SY - hop, { look: c, f: 0 }); });
  },
  // 그 밖의 카드
  meadow(g, t, o) {
    bands(g, ["#9fd8ff", "#b7e3ff", "#d2eeff"], 0, GY); cloud(g, (20 + t * 2) % 90 - 12, 8); disc(g, 60, 10, 5, "#ffe27a"); tree(g, 54, 30); grass(g, GY);
    buddy(g, 26, SY, { look: o.me, f: o.f });
    const bx = 44 + Math.round(Math.sin(t * 1.3) * 8), by = 22 + Math.round(Math.cos(t * 2.1) * 4), w = Math.floor(t * 6) % 2;
    px(g, bx, by, 1, 2, K); px(g, bx - 2 + w, by, 2, 2, "#ff7eb6"); px(g, bx + 1, by, 2 - w, 2, "#ff7eb6");
  },
};

// 사진 바깥 배경: 장면마다 어울리는 하늘 색 [위, 아래]
export const OUTER = {
  title: ["#14122b", "#1f2a52"], camera: ["#1c3a57", "#27506b"], music: ["#3b2418", "#59361f"], talk: ["#4a2c1c", "#6b3f25"],
  calendar: ["#1b3050", "#2a4670"], run: ["#18364f", "#24523f"], ai: ["#10142a", "#1a2040"], watch: ["#1a1230", "#2a1f45"],
  grow: ["#1f3a2a", "#2c5237"], letter: ["#241f48", "#5a3350"], friends: ["#4a2a20", "#6b3a2a"], cast: ["#14122b", "#221e48"], meadow: ["#1c3a57", "#27506b"],
};
