// 시작 화면 커버 그래픽: "2026"을 가운데 두고, 한 해의 사진·폴더·말풍선이 흩어져 있는 포스터.
// 그로잇 리마인더 설문(growit-survey-app/public/poster.js)의 시작 화면 그림을 그대로 가져왔어요.
// 사진은 모두 SVG로 직접 그린 일러스트예요(외부 이미지 없음).
export const recapPoster = (function () {
  const photos = {
    // 취업: 책상 위 노트북, 사원증, 커피
    job: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect width="120" height="160" fill="#e8eef5"/>
      <rect x="14" y="14" width="40" height="34" rx="3" fill="#cfe3f3"/><line x1="34" y1="14" x2="34" y2="48" stroke="#ffffff" stroke-width="2"/><line x1="14" y1="31" x2="54" y2="31" stroke="#ffffff" stroke-width="2"/>
      <rect y="104" width="120" height="56" fill="#cda67f"/><rect y="104" width="120" height="4" fill="#b98f69"/>
      <rect x="30" y="66" width="56" height="38" rx="3" fill="#2f3542"/><rect x="33" y="69" width="50" height="32" rx="1.5" style="fill:var(--poster-screen,#9ccbf0)"/>
      <path d="M26 104 H90 L94 109 H22 Z" fill="#b8c0cc"/>
      <path d="M96 84 h14 v18 a4 4 0 0 1 -4 4 h-6 a4 4 0 0 1 -4 -4 Z" fill="#ffffff"/><path d="M110 88 q6 0 6 6 t-6 6" stroke="#ffffff" stroke-width="2.5" fill="none"/><rect x="96" y="84" width="14" height="4" fill="#8b5e3c"/>
      <path d="M8 112 Q24 92 40 116" style="stroke:var(--poster-accent,#3182f6)" stroke-width="2.5" fill="none"/>
      <g transform="rotate(-8 38 132)"><rect x="24" y="116" width="30" height="38" rx="3" fill="#ffffff"/><rect x="24" y="116" width="30" height="9" rx="3" style="fill:var(--poster-accent,#3182f6)"/><circle cx="39" cy="134" r="5.5" fill="#f2c9a6"/><path d="M31 148 q8 -9 16 0" fill="#7aa7d8"/></g>
      <g fill="#7fb77e"><ellipse cx="104" cy="66" rx="5" ry="9" transform="rotate(-20 104 66)"/><ellipse cx="112" cy="68" rx="5" ry="9" transform="rotate(20 112 68)"/></g><rect x="102" y="74" width="12" height="10" rx="2" fill="#e9d7c3"/>
    </svg>`,
    // 결혼: 반지 두 개와 꽃
    wedding: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect width="120" height="160" fill="#fbecee"/>
      <g fill="#ffffff" opacity=".9"><circle cx="16" cy="140" r="9"/><circle cx="30" cy="148" r="8"/><circle cx="104" cy="138" r="9"/><circle cx="92" cy="150" r="7"/></g>
      <g fill="#f3c6cf"><circle cx="16" cy="140" r="3"/><circle cx="30" cy="148" r="3"/><circle cx="104" cy="138" r="3"/><circle cx="92" cy="150" r="2.5"/></g>
      <g fill="#a9cf9a"><ellipse cx="44" cy="148" rx="7" ry="3" transform="rotate(-25 44 148)"/><ellipse cx="80" cy="148" rx="7" ry="3" transform="rotate(25 80 148)"/></g>
      <g transform="translate(61 82) scale(1.35) translate(-61 -82)">
      <circle cx="50" cy="84" r="17" fill="none" stroke="#e2b04a" stroke-width="6"/>
      <circle cx="72" cy="88" r="15" fill="none" stroke="#efc566" stroke-width="5"/>
      <path d="M44 62 L50 56 L56 62 L50 70 Z" fill="#d8efff" stroke="#9fcbea" stroke-width="1"/>
      </g>
      <g stroke="#e2b04a" stroke-width="1.6" stroke-linecap="round"><line x1="88" y1="56" x2="88" y2="64"/><line x1="84" y1="60" x2="92" y2="60"/><line x1="28" y1="44" x2="28" y2="50"/><line x1="25" y1="47" x2="31" y2="47"/></g>
      <path d="M60 30 c-4 -6 -12 -2 -8 4 l8 8 l8 -8 c4 -6 -4 -10 -8 -4 Z" fill="#f29ab0"/>
    </svg>`,
    // 봄: 하늘, 벚꽃 나무, 잔디
    spring: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <defs><linearGradient id="pSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0f6"/><stop offset="1" stop-color="#eef6fc"/></linearGradient></defs>
      <rect width="120" height="160" fill="url(#pSky)"/>
      <rect y="118" width="120" height="42" fill="#b8d89a"/><rect y="118" width="120" height="6" fill="#a6cc86"/>
      <path d="M58 160 L60 96 Q52 84 40 80 M60 100 Q70 86 84 82 M60 110 Q50 104 38 106" stroke="#7a5640" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g fill="#f6b3c6"><circle cx="40" cy="70" r="20"/><circle cx="62" cy="58" r="24"/><circle cx="86" cy="72" r="20"/><circle cx="30" cy="92" r="13"/><circle cx="94" cy="92" r="12"/></g>
      <g fill="#fbd2de"><circle cx="50" cy="62" r="11"/><circle cx="74" cy="54" r="10"/><circle cx="84" cy="80" r="8"/><circle cx="36" cy="84" r="7"/></g>
      <g fill="#f08aa8"><circle cx="58" cy="76" r="3"/><circle cx="70" cy="68" r="2.5"/><circle cx="44" cy="58" r="2.5"/><circle cx="90" cy="66" r="2"/></g>
      <g fill="#f6b3c6"><ellipse cx="20" cy="130" rx="3" ry="1.6"/><ellipse cx="96" cy="140" rx="3" ry="1.6"/><ellipse cx="78" cy="128" rx="2.4" ry="1.3"/><ellipse cx="104" cy="112" rx="2.4" ry="1.3"/></g>
    </svg>`,
    // 여름: 해, 바다, 모래, 파라솔
    summer: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect width="120" height="160" fill="#a9daf2"/>
      <circle cx="90" cy="30" r="13" fill="#ffd36b"/>
      <rect y="70" width="120" height="44" fill="#3a9bd5"/>
      <path d="M0 82 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 M0 96 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#ffffff" stroke-opacity=".7" stroke-width="2" fill="none"/>
      <path d="M0 112 Q60 100 120 112 L120 160 L0 160 Z" fill="#f4dfb2"/>
      <line x1="44" y1="150" x2="58" y2="104" stroke="#6b5444" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M30 108 Q58 78 86 102 Z" fill="#ef6b5b"/><path d="M44 104 Q58 82 62 103 Z" fill="#ffffff" opacity=".9"/><path d="M72 103 Q70 86 86 102 Z" fill="#ffffff" opacity=".9"/>
      <rect x="66" y="136" width="26" height="8" rx="3" fill="#ffffff"/><rect x="66" y="136" width="26" height="3" rx="1.5" fill="#7cc4e8"/>
    </svg>`,
    // 생일: 케이크와 촛불
    birthday: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect width="120" height="160" fill="#f7e9dc"/>
      <rect y="116" width="120" height="44" fill="#d8b28c"/>
      <g fill="#f4a3b6"><circle cx="18" cy="24" r="2.5"/><circle cx="100" cy="18" r="2.5"/><circle cx="104" cy="58" r="2"/><circle cx="14" cy="70" r="2"/></g>
      <g fill="#8fc6ef"><rect x="30" y="16" width="5" height="3" rx="1" transform="rotate(30 32 17)"/><rect x="84" y="40" width="5" height="3" rx="1" transform="rotate(-20 86 41)"/></g>
      <ellipse cx="60" cy="122" rx="44" ry="7" fill="#ffffff"/>
      <rect x="24" y="88" width="72" height="32" rx="6" fill="#fff6ec"/>
      <path d="M24 94 q6 8 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V88 H24 Z" fill="#f29ab0"/>
      <rect x="32" y="64" width="56" height="26" rx="5" fill="#fffaf3"/>
      <path d="M32 70 q7 7 14 0 t14 0 t14 0 t14 0 V64 H32 Z" fill="#f6b8c8"/>
      <g fill="#8fc6ef"><rect x="44" y="48" width="4" height="17" rx="1.5"/><rect x="58" y="44" width="4" height="21" rx="1.5"/><rect x="72" y="48" width="4" height="17" rx="1.5"/></g>
      <g fill="#ffbf3f"><path d="M46 46 q-3 -5 0 -9 q3 4 0 9 Z"/><path d="M60 42 q-3 -5 0 -9 q3 4 0 9 Z"/><path d="M74 46 q-3 -5 0 -9 q3 4 0 9 Z"/></g>
    </svg>`,
    // 연말 모임: 따뜻한 불빛과 건배
    party: `<svg viewBox="0 0 120 160" aria-hidden="true">
      <rect width="120" height="160" fill="#3b2c25"/>
      <g fill="#ffcf73"><circle cx="18" cy="22" r="9" opacity=".25"/><circle cx="60" cy="14" r="12" opacity=".2"/><circle cx="102" cy="28" r="10" opacity=".25"/><circle cx="36" cy="46" r="6" opacity=".3"/><circle cx="90" cy="54" r="7" opacity=".22"/></g>
      <path d="M0 10 Q30 30 60 12 T120 14" stroke="#7a6152" stroke-width="1" fill="none"/>
      <g fill="#ffe29a"><circle cx="14" cy="17" r="2"/><circle cx="32" cy="22" r="2"/><circle cx="50" cy="16" r="2"/><circle cx="72" cy="12" r="2"/><circle cx="92" cy="14" r="2"/><circle cx="110" cy="13" r="2"/></g>
      <rect y="122" width="120" height="38" fill="#6b4a3a"/>
      <g transform="rotate(-12 46 96)"><path d="M34 62 H58 Q58 90 46 92 Q34 90 34 62 Z" fill="#ffffff" opacity=".85"/><path d="M36 74 H56 Q55 89 46 90 Q37 89 36 74 Z" fill="#b83a4b"/><rect x="45" y="92" width="2.4" height="24" fill="#ffffff" opacity=".85"/><ellipse cx="46" cy="117" rx="9" ry="2.4" fill="#ffffff" opacity=".85"/></g>
      <g transform="rotate(12 76 96)"><path d="M64 62 H88 Q88 90 76 92 Q64 90 64 62 Z" fill="#ffffff" opacity=".85"/><path d="M66 72 H86 Q85 89 76 90 Q67 89 66 72 Z" fill="#f2c14e"/><rect x="75" y="92" width="2.4" height="24" fill="#ffffff" opacity=".85"/><ellipse cx="76" cy="117" rx="9" ry="2.4" fill="#ffffff" opacity=".85"/></g>
      <g stroke="#ffe29a" stroke-width="1.6" stroke-linecap="round"><line x1="61" y1="50" x2="61" y2="42"/><line x1="54" y1="52" x2="49" y2="46"/><line x1="68" y1="52" x2="73" y2="46"/></g>
    </svg>`,
  };

  const folder = `<svg viewBox="0 0 100 80" aria-hidden="true">
    <defs><linearGradient id="pFold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--poster-folder-top,#a9d6f7)"/><stop offset="1" style="stop-color:var(--poster-folder,#7fbdec)"/></linearGradient></defs>
    <path d="M6 10 Q6 4 12 4 H36 Q40 4 43 8 L46 12 H88 Q94 12 94 18 V30 H6 Z" style="fill:var(--poster-folder-back,#6fb0e6)"/>
    <rect x="6" y="18" width="88" height="58" rx="5" fill="url(#pFold)"/>
    <rect x="6" y="18" width="88" height="3" rx="1.5" fill="#ffffff" opacity=".7"/>
  </svg>`;

  const item = (cls, inner, label) =>
    `<figure class="pz ${cls}">${inner}${label ? `<figcaption>${label}</figcaption>` : ""}</figure>`;

  return function recapPoster() {
    const wrap = document.createElement("div");
    wrap.className = "poster";
    wrap.setAttribute("role", "img");
    wrap.setAttribute("aria-label", "2026이라는 글자 주위로 첫 출근, 여름 바다, 결혼, 연말 모임 사진과 이직 준비·결혼 준비 폴더, 말풍선이 흩어져 있는 한 해 돌아보기 그림");
    wrap.innerHTML = `
      <div class="poster-in">
        ${item("pz-photo p-spring", photos.job, "첫 출근.jpg")}
        ${item("pz-folder f-jan", folder, "이직 준비")}
        ${item("pz-photo p-summer", photos.summer, "여름 바다.jpg")}
        <span class="pz pz-emoji e-1">🙋‍♀️</span>
        <span class="pz-bubble b-1">올해 뭐 했지?</span>
        <span class="pz-bubble b-2 alt">생각보다 많이 했네!</span>
        ${item("pz-folder f-sum", folder, "결혼 준비")}
        ${item("pz-photo p-party", photos.party, "연말 모임.jpg")}
        ${item("pz-photo p-bday", photos.wedding, "우리 결혼.jpg")}
        <span class="pz-bubble b-3 left">최종 합격했어요!</span>
        <span class="pz pz-emoji e-2">🎉</span>
        <strong class="poster-year"><span>2026</span></strong>
      </div>`;
    // 등장 순서: 2026 먼저, 그다음 사진·폴더·말풍선이 하나씩
    wrap.querySelector(".poster-year").style.setProperty("--i", 0);
    wrap.querySelectorAll(".pz, .pz-bubble").forEach((n, i) => n.style.setProperty("--i", i + 1));
    return wrap;
  };
})();
