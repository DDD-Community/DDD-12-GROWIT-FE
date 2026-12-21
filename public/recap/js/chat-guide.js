// 그로롱 AI 대화에 넣는 그림 안내와 사진 확인(데모데이 피드백 #65 · #67)
//   · ytGuide: 유튜브 뮤직에서 리캡 링크를 복사하는 길을 그림 세 장으로 보여 줘요(실제 앱 화면을 본뜬 그림이에요. 캡처가 아니에요)
//   · oddPhoto: 찍은 날짜가 없거나(캡처 · 메신저로 받은 사진) 올해가 아닌 사진을 골라내요. 빼는 건 사용자가 해요
import { h, icon } from "./dom.js";

const YEAR = 2026;
export const oddPhoto = (p) => !p || !p.taken || Number(String(p.taken).slice(0, 4)) !== YEAR;
export const oddCount = (item) => {
  const ps = item && item.meta && Array.isArray(item.meta.photos) ? item.meta.photos : [];
  return ps.filter(oddPhoto).length;
};

// 유튜브 뮤직에서 리캡 링크를 복사하는 길을 그림 세 장으로 보여 줘요. 실제 앱 화면을 본뜬 그림이에요(캡처가 아니에요)
export function ytGuide() {
  const phone = (label, ...kids) => h("div", { class: "yg-phone", "aria-hidden": "true" }, h("div", { class: "yg-bar" }, h("i", { class: "yg-logo" }), h("span", {}, label)), ...kids);
  const ring = (el) => { el.classList.add("yg-hot"); return el; };
  const step = (n, art, title, desc) => h("li", { class: "yg-step" }, art, h("div", { class: "yg-cap" }, h("b", {}, h("span", { class: "yg-n" }, String(n)), title), h("small", {}, desc)));
  return h("ol", { class: "yg-guide", "aria-label": "유튜브 뮤직에서 리캡 링크 복사하는 방법" },
    step(1, phone("Music",
      h("div", { class: "yg-chips" }, h("i"), h("i"), h("i")),
      ring(h("div", { class: "yg-recap" }, h("span", { class: "yg-cover" }), h("span", { class: "yg-lines" }, h("b", {}, "2026 Recap"), h("i"))))),
      "유튜브 뮤직 앱에서 2026 Recap 열기", "홈 위쪽 카드에 있어요. 안 보이면 보관함 → 재생목록에서 찾아요."),
    step(2, phone("2026 Recap",
      h("div", { class: "yg-head" }, h("span", { class: "yg-cover lg" })),
      h("div", { class: "yg-actions" }, h("i", { class: "yg-ic" }, icon.download(14)), ring(h("i", { class: "yg-ic" }, icon.share(14))), h("i", { class: "yg-ic dots" }, "⋮"))),
      "공유 아이콘 누르기", "재생목록 제목 아래의 화살표 모양이에요. 글자 없이 아이콘만 있어요."),
    step(3, phone("공유",
      h("div", { class: "yg-sheet" }, h("i"), ring(h("div", { class: "yg-row" }, icon.copy(14), h("span", {}, "링크 복사"))), h("i"))),
      "링크 복사 누르기", "여기로 돌아와 「복사한 링크 붙여 넣기」를 눌러요."),
  );
}
