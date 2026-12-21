// 그로롱 AI 대본: 화면 없이 도는 순수 함수예요. 실제 AI를 부르지 않아요.
// 데이터를 고르면 노션 아이디어 데이터베이스의 [데이터 불러오기] 페이지에 정한 방식(METHODS)부터 권해요:
//   file  : 파일·사진·캡처를 넣어 기기 안에서 읽기(기존 불러오기 시트를 열어요)
//   ask   : 내가 이미 쓰는 AI(ChatGPT·Claude·Gemini)에 질문을 보내고, 답을 대화창에 붙여 넣기
//   quiz  : 그로롱이 묻는 말에 버튼으로 답하기(후보는 예시예요 — 시뮬레이션)
//   greet(filled)        → 첫 질문 "어떤 앱의 데이터부터 모을까요?" + 추천 답변 버튼
//   reply(state, input)  → 다음 말·버튼·결과 카드·저장할 것
// 나중에 실제 AI API를 붙일 때는 이 두 함수만 같은 모양으로 바꿔 끼우면 돼요(ai-chat.js 는 그대로).
//   input : { chip: "pick:music" } 또는 { text: "노래부터 할래" }
//   돌려주는 값 : { state, messages[], chips[{label, value}], card, save, action, thinking }
//     card   : { key, emoji, title, candidates[], sim }         결과 카드(sim 이 true 면 후보는 예시예요)
//     prompt : { title, text }                                  내 AI에 보낼 질문 카드(복사·열기 버튼은 화면이 붙여요)
//     save   : { key, text, meta }                              내 데이터에 저장할 것
//     action : "aiFile" | "home" | { file: key } | null         화면이 대신 해 줄 일
import { REELS_PER_DAY, MIN_PHOTOS, hasSongs } from "./video-input.js";

export const TOTAL = 7;
// key 는 mydata.js SOURCES 와 같아요
export const TOPICS = {
  music: { emoji: "🎵", label: "많이 들은 노래", pick: "올해 많이 들은 노래", src: "음악 앱", apps: "유튜브 뮤직 · 멜론 · 스포티파이",
    qs: [{ q: "좋아요! 올해 어떤 앱으로 주로 들었어요?", chips: ["멜론", "스포티파이", "유튜브 뮤직", "애플 뮤직"] },
         { q: "올해는 어떤 분위기를 많이 들었어요?", chips: ["잔잔한 발라드", "신나는 댄스", "인디·밴드", "힙합·알앤비", "OST·연주곡"] }],
    find: "재생 기록을 살펴보는 중",
    cands: ([app, mood]) => [`${mood}를 가장 많이 들었어요 · ${app}`, `${app} 재생 1위는 ${mood} 플레이리스트`, `출퇴근길마다 ${mood} · ${app}에서 312번`, `밤마다 틀어 둔 ${mood} · ${app}`, `${app} 연말결산 1위 장르: ${mood}`, `올해 내 배경 음악은 ${mood}`] },
  photo: { emoji: "📷", label: "올해 사진", pick: "올해 사진 불러오기", src: "사진첩", apps: "갤러리 · 아이클라우드 · 구글 포토",
    qs: [{ q: "올해 어떤 순간의 사진이 가장 먼저 떠올라요?", chips: ["여행 가서 찍은 사진", "친구들과 찍은 사진", "가족과 찍은 사진", "혼자만의 순간", "맛있게 먹은 날"] },
         { q: "그 사진은 언제쯤 찍었어요?", chips: ["봄", "여름", "가을", "겨울"] }],
    find: "사진첩을 넘겨 보는 중",
    cands: ([what, when]) => [`${when}에 ${what}`, `${when}의 한 장 · ${what}`, `올해 가장 많이 다시 본 ${what} (${when})`, `${when}, 웃고 있는 ${what}`, `배경 화면으로 쓴 ${what} · ${when}`, `${what} · ${when}의 기억`] },
  kakao: { emoji: "🗨️", label: "누구와 어떤 이야기", pick: "누구와 어떤 이야기", src: "카카오톡", apps: "대화방 내보내기 파일",
    qs: [{ q: "올해 누구와 가장 많이 이야기했어요?", chips: ["오래된 친구", "가족", "연인", "회사·학교 동료", "단톡방 친구들"] },
         { q: "주로 어떤 이야기를 나눴어요?", chips: ["일상 수다", "고민 상담", "약속 잡기", "웃긴 짤 주고받기", "일·공부 이야기"] }],
    find: "대화방을 세어 보는 중",
    cands: ([who, what]) => [`${who} · 주로 ${what}`, `${who}와(과) 거의 매일 ${what}`, `올해 가장 긴 대화: ${who}와(과) ${what}`, `새벽까지 ${who}와(과) ${what}`, `${what}는(은) 늘 ${who}에게`, `${who} · 2026년 메시지 3,200개쯤`] },
  calendar: { emoji: "🗓️", label: "기다렸던 날", pick: "가장 기다렸던 날", src: "캘린더", apps: "구글 · 네이버 · 아이폰 캘린더",
    qs: [{ q: "올해 가장 기다린 날은 어떤 날이었어요?", chips: ["여행 떠나는 날", "공연·페스티벌", "생일·기념일", "시험·발표 끝나는 날", "친구들과의 약속"] },
         { q: "그날은 언제쯤이었어요?", chips: ["1~3월", "4~6월", "7~9월", "10~12월"] }],
    find: "캘린더를 넘겨 보는 중",
    cands: ([what, when]) => [`${when} · ${what}`, `${when}에 손꼽아 기다린 ${what}`, `디데이를 세던 ${what} (${when})`, `${what} · ${when}의 하이라이트`, `달력에 별표 친 ${what} · ${when}`, `${when}, 드디어 ${what}`] },
  health: { emoji: "👟", label: "내 몸이 한 일", pick: "올해 내 몸이 한 일", src: "건강·운동 앱", apps: "건강 앱 · 삼성 헬스 · 나이키 런",
    qs: [{ q: "올해 몸을 어떻게 움직였어요?", chips: ["걷기", "러닝", "헬스", "요가·필라테스", "등산", "거의 못 했어요"] },
         { q: "얼마나 자주 했어요?", chips: ["거의 매일", "일주일에 2~3번", "가끔 생각날 때", "연초에만 반짝"] }],
    find: "걸음 수를 더해 보는 중",
    cands: ([what, often]) => what === "거의 못 했어요"
      ? ["올해는 쉬어 간 해 · 내년엔 걷기부터", "하루 평균 4,200보 · 출퇴근이 운동", "몸은 쉬었지만 마음은 바빴던 해", "계단 오르기가 유일한 운동", "내년 목표: 일주일에 한 번 걷기", "운동 앱은 깔아만 뒀어요"]
      : [`${what} · ${often}`, `${often} ${what} · 올해 86번쯤`, `${what}로(으로) 보낸 한 해 · ${often}`, `하루 평균 6,800보 + ${what}`, `${what} 최고 기록을 세운 해`, `${often} 이어 간 ${what}`] },
  ai: { emoji: "🤖", label: "AI에게 물어본 것", pick: "AI에게 물어본 것", src: "AI 대화", apps: "ChatGPT · Claude · Gemini",
    qs: [{ q: "올해 어떤 AI를 주로 썼어요?", chips: ["ChatGPT", "Claude", "Gemini", "여러 개 섞어서", "거의 안 썼어요"] },
         { q: "무엇을 가장 많이 물어봤어요?", chips: ["일·과제 도움", "글쓰기·번역", "고민 상담", "공부·정리", "코딩", "그림·아이디어"] }],
    find: "대화 주제를 묶어 보는 중",
    cands: ([app, what]) => [`${what} · ${app}`, `${app}에게 가장 많이 물은 건 ${what}`, `새벽마다 ${app}와(과) ${what}`, `${what}는(은) 이제 ${app} 먼저`, `올해 ${app} 대화의 절반은 ${what}`, `${app}와(과) 함께한 ${what}`] },
  watch: { emoji: "▶️", label: "빠져 있던 것", pick: "올해 빠져 있던 것", src: "인스타그램·유튜브 영상", apps: "내 게시물 · 시청 기록",
    // 같은 칸("빠져 있던 것")을 채우지만 앱이 달라서 버튼도 방식도 따로예요. 유튜브 '영상'은 유튜브 뮤직(음악 앱)과 다른 데이터예요
    vars: { insta: { emoji: "📷", src: "인스타그램", apps: "내 게시물 · 저장한 릴스", where: "인스타그램" },
            ytv: { emoji: "▶️", src: "유튜브 영상", apps: "시청 기록 · 구독 채널", where: "유튜브" } },
    qs: [{ q: "올해 어디에 푹 빠져 있었어요?", chips: ["유튜브", "인스타그램", "넷플릭스·드라마", "웹툰·웹소설", "게임"] },
         { q: "어떤 종류였어요?", chips: ["먹방·요리", "여행·브이로그", "예능·코미디", "음악·공연", "공부·자기계발", "동물"] }],
    find: "시청 기록을 훑어보는 중",
    cands: ([where, what]) => [`${where}에서 ${what}`, `자기 전엔 늘 ${where} ${what}`, `${where} 알고리즘이 ${what}로(으로) 가득`, `주말을 다 쓴 ${where} ${what}`, `${what} 정주행 · ${where}`, `올해 내 최애는 ${where}의 ${what}`] },
};
// 불러오는 방식: 노션 [데이터 불러오기] 페이지의 방식을, 정한 우선순위대로 늘어놓아요.
//   ① login 로그인으로 계정 연결  ② link 미리 모아진 링크(리캡 등) 읽기  ③ file 기기의 사진·파일 접근 허용하고 고르기  ④ ask·quiz 직접 붙여 넣기·고르기
//   soon: true 는 아직 못 하는 방식이에요(이유를 말해 주고 다음 방식을 권해요). 웹·웹앱 모두 다른 앱을 알아서 읽을 수는 없어요.
//   ask.q 는 내 AI에 보낼 질문이에요. 답은 한 줄에 하나씩 받도록 부탁해서, 붙여 넣으면 그대로 후보가 돼요.
const LINES = "설명 없이, 한 줄에 하나씩 3개만 써 줘.";
export const METHODS = {
  photo: [
    { how: "login", soon: true, label: "🔑 구글 포토 계정 연결 (준비 중)", steps: ["구글 포토는 계정을 연결해도 사진 전체를 읽을 수 없고, 내가 고른 사진만 받을 수 있어요(Picker). 구글 앱 등록이 필요해서 아직 준비 중이에요.", "지금은 사진첩에서 바로 고를 수 있어요."] },
    { how: "file", label: "🖼️ 사진첩 열어서 고르기", steps: ["사진첩에서 올해 사진을 최대 10장 고르면, 찍은 날짜·시간·장소를 읽어 월별로 정리해 드려요.", "사진과 위치는 서버로 보내지 않고 이 기기 안에서만 읽고 줄여요. 폰·브라우저에 따라 위치는 빠져 있을 수 있어요."] },
  ],
  music: [
    { how: "login", soon: true, label: "🔑 음악 앱 계정 연결 (준비 중)", steps: ["스포티파이·유튜브 계정 연결은 앱 등록과 검수가 필요해서 아직 준비 중이에요. 멜론·애플 뮤직은 연결할 방법이 없어요.", "유튜브 뮤직을 쓴다면 리캡 링크가 가장 빨라요."] },
    { how: "link", label: "🔗 유튜브 뮤직 리캡 링크 붙여 넣기", steps: ["유튜브 뮤직 → 리캡(2026 Recap) 재생목록 → 공유 → 링크 복사를 해요.", "복사한 링크를 아래 입력창에 붙여 넣으면 제가 읽어 올게요."] },
    { how: "file", label: "📸 연말결산 화면 캡처 넣기", steps: ["멜론 마이레코드 · 스포티파이 Wrapped · 애플 뮤직 리플레이 화면을 캡처해서 넣어요.", "결산 화면이 없으면 최근 재생·보관함 화면도 좋아요."] },
    { how: "ask", label: "🤖 내 AI에 캡처 보여 주기", steps: ["음악 앱 연말결산 캡처를 내 AI에 올리고 아래 질문을 보내요.", "받은 답을 여기 입력창에 붙여 넣으면 끝이에요."],
      q: `첨부한 음악 앱 화면(연말결산·최근 재생)을 보고, 2026년에 내가 가장 많이 들은 노래를 "노래 제목 · 가수" 형식으로 알려 줘. ${LINES}` },
  ],
  kakao: [
    { how: "file", label: "📁 카톡 내보내기 파일 넣기", steps: ["카카오는 대화를 읽는 계정 연결이 없어요. 카톡 목록 맨 위 2~3개 방에서 메뉴 → 설정 → 대화 내용 내보내기(텍스트만)를 해요.", "받은 파일을 여러 개 한 번에 넣으면, 2026년에 가장 활발했던 방 순으로 세어 드려요.", "대화 원문은 이 기기 밖으로 나가지 않아요."] },
    { how: "ask", label: "🤖 내 AI에 요약 맡기기", steps: ["원문을 넣기 싫으면, 내보내기 파일을 내 AI에 올리고 아래 질문을 보내요.", "요약만 받아서 여기에 붙여 넣어요."],
      q: `첨부한 카카오톡 대화 내보내기 파일에서 2026년 대화만 보고 정리해 줘. 한 줄에 하나씩, 설명 없이 4줄만 써 줘.\n1줄: 누구와 · 주로 어떤 테마(맛집, 여행, 일, 덕질 같은 큰 갈래)로 이야기했는지\n2줄: 자주 나온 주제나 사건 2~3개\n3줄: 대화 분위기(웃음이 많았는지, 고민을 나눴는지 등)와 가장 많이 이야기한 달\n4줄: 그 사람과의 올해를 한 문장으로\n대화 원문은 옮기지 마. 연애·건강 같은 민감한 내용은 빼 줘.` },
  ],
  calendar: [
    { how: "login", soon: true, label: "🔑 구글 캘린더 계정 연결 (준비 중)", steps: ["구글 캘린더 일정 읽기는 구글의 앱 검수가 필요해서 아직 준비 중이에요. 네이버·아이폰 캘린더는 연결할 방법이 없어요.", "지금은 캘린더 파일이나 내 AI의 캘린더 연결로 받을 수 있어요."] },
    { how: "file", label: "📁 캘린더 파일(.ics) 넣기", steps: ["컴퓨터의 구글 캘린더 → 설정 → 가져오기/내보내기 → 내보내기로 받은 .ics 파일을 넣어요.", "아이폰·네이버 캘린더는 웹에서 읽을 수 없어서, 파일이 없으면 그날이 보이는 화면 캡처로 넣어요."] },
    { how: "ask", label: "🤖 내 AI의 캘린더 연결로 받기", steps: ["ChatGPT·Claude·Gemini에 구글 캘린더를 연결해 뒀다면 아래 질문만 보내면 돼요.", "받은 답을 여기에 붙여 넣으면, 고를 수 있게 나눠 드려요."],
      q: `내 구글 캘린더에서 2026년 일정을 보고, 내가 가장 기다렸을 것 같은 날을 "몇 월 며칠 · 무슨 일" 형식으로 알려 줘. 반복 일정과 공휴일은 빼 줘. ${LINES}` },
  ],
  health: [
    { how: "linksoon", soon: true, label: "🔗 러닝 앱 기록 링크 (준비 중)", steps: ["나이키 런 클럽·스트라바의 연간 기록 공유 링크 읽기는 아직 준비 중이에요.", "웹·웹앱은 건강 앱을 직접 읽을 수 없어서, 지금은 올해 합계 화면 캡처가 가장 빨라요."] },
    { how: "file", label: "📸 올해 걸음 수 화면 캡처 넣기", steps: ["아이폰 건강 앱: 걸음 → 위에서 '년' · 삼성 헬스: 걸음 수 → '연' · 나이키 런 클럽: 올해 합계 화면을 캡처해서 넣어요."] },
    { how: "ask", label: "🤖 내 AI에 캡처 보여 주기", steps: ["건강·운동 앱의 올해 합계 화면 캡처를 내 AI에 올리고 아래 질문을 보내요.", "받은 답을 여기에 붙여 넣어요."],
      q: `첨부한 건강·운동 앱 화면을 보고, 2026년에 내 몸이 한 일을 숫자와 함께 한 줄로 정리해 줘(예: 하루 평균 6,800보 · 러닝 42번). ${LINES}` },
  ],
  ai: [
    { how: "file", label: "📁 내보내기 파일 넣기", steps: ["ChatGPT·Claude는 대화를 읽는 계정 연결이 없어요. 설정 → 데이터 내보내기로 받은 파일을 넣으면 제목과 날짜만 읽어 주제를 묶어 드려요.", "대화 원문은 이 기기 밖으로 나가지 않아요."] },
    { how: "ask", label: "🤖 내 AI에 물어보고 붙여 넣기", steps: ["평소 쓰는 AI에 아래 질문을 보내요. 지난 대화를 기억하는 AI일수록 정확해요.", "받은 답을 여기에 붙여 넣으면 끝이에요. 앱 이동은 한 번이에요."],
      q: `2026년에 내가 너와 나눈 대화를 돌아보고, 내가 가장 많이 물어본 주제를 알려 줘. ${LINES}` },
  ],
  watch: [
    { app: "insta", how: "linksoon", soon: true, label: "🔗 인스타 연말 기록 링크 (준비 중)", steps: ["인스타그램 연말 기록 링크 읽기는 아직 준비 중이에요. 개인 계정 연결은 웹·웹앱 모두 할 수 없어요.", "지금은 내 프로필 화면 캡처나 '내 정보 다운로드' 파일로 받을 수 있어요."] },
    { app: "insta", how: "file", label: "📸 내 프로필 화면 캡처 넣기", steps: ["인스타그램 내 프로필에서 올해 올린 게시물이 보이는 화면, 또는 저장한 릴스 화면을 캡처해서 넣어요."] },
    { app: "insta", how: "ask", label: "🤖 내 AI에 '내 정보 다운로드' 파일 맡기기", steps: ["인스타그램 → 설정 → 계정 센터 → 내 정보 및 권한 → '내 정보 다운로드'로 받은 파일을 내 AI에 올리고 아래 질문을 보내요.", "파일을 받는 데 시간이 걸릴 수 있어요. 받은 답을 여기에 붙여 넣어요."],
      q: `첨부한 인스타그램 '내 정보' 파일에서 2026년 기록만 보고, 내가 가장 빠져 있던 것(자주 올린 주제, 많이 저장하거나 좋아요 한 것)을 알려 줘. ${LINES}` },
    { app: "ytv", how: "login", soon: true, label: "🔑 구글 계정 연결 (준비 중)", steps: ["구글 계정을 연결하면 구독 채널과 좋아요 한 영상은 읽을 수 있어요. 다만 유튜브는 계정을 연결해도 시청 기록은 다른 앱에 주지 않아요.", "유튜브 읽기 권한은 구글의 앱 검수가 필요해서 아직 준비 중이에요. 지금은 시청 기록 캡처나 테이크아웃 파일로 받을 수 있어요."] },
    { app: "ytv", how: "file", label: "📸 시청 기록·구독 탭 캡처 넣기", steps: ["유튜브 → 내 페이지 → 기록, 또는 구독 탭 화면을 캡처해서 넣어요.", "시청 기록 자동 읽기는 웹·웹앱 모두 할 수 없어요."] },
    { app: "ytv", how: "ask", label: "🤖 내 AI에 시청 기록 파일 맡기기", steps: ["구글 테이크아웃(takeout.google.com)에서 유튜브 '시청 기록'만 골라 받은 파일을 내 AI에 올리고 아래 질문을 보내요.", "파일을 받는 데 시간이 걸릴 수 있어요. 받은 답을 여기에 붙여 넣어요."],
      q: `첨부한 유튜브 시청 기록 파일에서 2026년 기록만 보고, 내가 가장 빠져 있던 채널이나 주제를 알려 줘. ${LINES}` },
  ],
};
// 내 AI에 앱이 연결돼 있지 않은 사람을 위한 연결 방법(메뉴 이름은 앱 버전·요금제에 따라 조금 다를 수 있어요)
export const CONNECT = {
  calendar: { what: "구글 캘린더", apps: {
    chatgpt: { label: "ChatGPT", steps: ["ChatGPT → 왼쪽 아래 내 프로필 → 설정 → '앱 및 커넥터'(또는 '커넥터')를 열어요.", "목록에서 Google Calendar를 골라 '연결'을 누르고, 구글 계정으로 로그인해 일정 읽기를 허용해요.", "새 대화에서 질문을 보내면 돼요. 커넥터가 안 보이면 요금제에서 지원하지 않는 것일 수 있어요."] },
    claude: { label: "Claude", steps: ["Claude → 왼쪽 아래 내 이름 → 설정 → '커넥터'를 열어요.", "Google Calendar 옆의 '연결'을 누르고, 구글 계정으로 로그인해 허용해요.", "새 대화에서 입력창의 도구 버튼에 Google Calendar가 켜져 있는지 확인하고 질문을 보내요."] },
    gemini: { label: "Gemini", steps: ["Gemini는 같은 구글 계정의 캘린더를 바로 볼 수 있어요. 설정 → '앱'(또는 '확장 프로그램')을 열어요.", "Google Workspace를 켜요. 캘린더·메일·문서가 함께 연결돼요.", "새 대화에서 질문을 보내면 돼요."] },
  } },
};
const QUIZ = { how: "quiz", label: "💬 질문에 버튼으로 답하기" };
// 사진은 진짜 사진이 있어야 영상을 만들 수 있어서 「질문에 버튼으로 답하기」를 빼요(답하면 불러온 사진이 글 한 줄로 바뀌어 버렸어요)
// 아직 못 하는 방법(soon)은 화면에 띄우지 않아요(12/19 다원님: "준비중인건 표출하지마")
export const methodsOf = (key, app) => [...(METHODS[key] || []).filter((m) => !m.soon && (!app || !m.app || m.app === app)), ...(key === "photo" ? [] : [QUIZ])];

export const ORDER = ["photo", "music", "kakao", "calendar", "health", "ai", "watch"];
// 12/3 회의: 데이터 불러오기는 "사진"과 "다른 앱에서 만든 리캡 링크" 두 가지로 좁혔어요.
// 이 두 개(필수)를 먼저 모으고, 둘 다 모으면 나머지는 원할 때만 더 모아요(선택).
export const REQUIRED = ["photo", "music"];
const REQ = {
  photo: { label: "📷 올해 사진 넣기", sub: "사진첩에서 3~10장", how: "file", name: "올해 사진",
    lead: "사진첩에서 올해 기억에 남는 사진을 최대 10장 골라 주세요. 언제·몇 시쯤·어디서 찍었는지 제가 정리해 드릴게요." },
  music: { label: "🔗 리캡 링크 넣기", sub: "유튜브 뮤직 2026 Recap · 넣으면 올해의 노래를 골라요", how: "link", name: "리캡 링크",
    lead: "유튜브 뮤직에서 만든 2026 Recap 링크를 붙여 넣어 주세요." },
};
const reqLeft = (filled) => REQUIRED.filter((k) => !filled.includes(k));
// 모은 데이터(내 데이터 items) → 모은 곳 목록. 필수 두 개는 Recap(영상)을 만들 수 있을 때만 모은 걸로 쳐요
//   사진: 3장 이상 + 영상용 큰 사진 묶음(bigId) · 리캡 링크: 링크 주소. 홈의 「나의 Recap」 확인(app.js recapReady)과 같은 기준이에요
export { MIN_PHOTOS };
export function photoState(item) {
  const m = item && item.meta, n = m && Array.isArray(m.photos) ? m.photos.length : 0;
  return { n, ok: n >= MIN_PHOTOS && !!m.bigId, big: !!(m && m.bigId) };
}
export function filledOf(items = {}) {
  return Object.keys(items).filter((k) => TOPICS[k] && (k === "photo" ? photoState(items[k]).ok : k === "music" ? hasSongs(items[k] && items[k].meta && items[k].meta.link) : true));
}
const reqChip = (k) => ({ label: REQ[k].label, sub: REQ[k].sub, value: `req:${k}` });
const OPTIONAL = ORDER.filter((k) => !REQUIRED.includes(k));
const homeChip = { label: "🏠 내 방 보러 가기", value: "home" };
// 필수(사진 · 리캡 링크)를 다 모으면 내 방 대신 나의 Recap 보기를 먼저 권해요
const recapChip = { label: "🎬 나의 Recap 보기", value: "recap" };
const makeChip = { label: "🎬 Recap 만들기", sub: "5개 질문을 안 했으면 질문부터 이어서 해요", value: "recap" };
// 올해의 노래는 저장한 뒤에도 다시 고를 수 있어요(데모데이 피드백 #65). 저장해 둔 링크의 곡 목록은 화면이 꺼내 와요
export const songChip = { label: "🎵 올해의 노래 바꾸기", value: "song" };
const moreChip = { label: "다른 데이터도 더 모으기", value: "more-data", quiet: true };
const doneChips = [makeChip, songChip, moreChip];
// Recap 에 들어가는 세 가지(홈 「나의 recap 보기」 팝업 · app.js recapReady 와 같은 기준): 올해 사진 · 리캡 링크(올해의 노래) · 5개 질문 답.
//   12/19 다원님: 첫 화면에서 무엇을 넣어야 하는지 위쪽 표시 대신 그로롱이 말로 알려 주기. 리캡 링크와 올해의 노래는 한 단계로
export const RECAP_NEEDS = [
  { key: "photo", title: "올해 사진 3~10장", desc: "사진첩에서 기억에 남는 순간을 골라요. Recap 영상의 장면이 돼요." },
  { key: "music", title: "유튜브 뮤직 리캡 링크", desc: "유튜브 뮤직 앱의 '2026 Recap' 재생목록 링크예요. 넣으면 많이 들은 곡 중에서 올해의 노래를 골라요." },
  { key: "qna", title: "5개 질문 답", desc: "올해의 한 단어, 좋았던 경험처럼 올해를 돌아보는 질문이에요." },
];
const qnaChip = { label: "💬 5개 질문 답하기", sub: "올해를 돌아보는 질문 5개", value: "qna" };
// 아직 안 넣은 것(사진 → 리캡 링크 → 5개 질문 순서). qna 는 화면이 알려 줘요(false 면 아직 안 함)
const needsOf = (state) => [...reqLeft(state.filled), ...(state.qna === false ? ["qna"] : [])];
const nextChips = (state) => { const n = needsOf(state); return n[0] === "qna" ? [qnaChip] : pickChips(state.filled); };
// 다 넣었을 때: 5개 질문이 남았으면 그것부터, 아니면 Recap 만들기
const doneMsgs = (state) => state.qna === false ? ["사진과 리캡 링크를 다 넣었어요.", "이제 5개 질문만 답하면 Recap을 만들 수 있어요."] : ["사진과 리캡 링크를 다 넣었어요. 이제 Recap을 만들 수 있어요!"];
const doneChipsOf = (state) => state.qna === false ? [qnaChip, songChip, moreChip] : doneChips;
const nextLine = (need) => need[0] === "qna" ? "이제 5개 질문만 답하면 Recap을 만들 수 있어요." : need[0] === "photo" ? "먼저 올해 사진부터 넣어 볼까요?" : "올해 사진은 다 넣었어요. 다음은 리캡 링크예요. 링크를 넣으면 올해 많이 들은 곡 중에서 올해의 노래를 바로 골라요.";
export const RECAP_NOTE = ["이제 나의 Recap을 확인할 수 있어요.", `Recap은 하루 ${REELS_PER_DAY}개까지 만들 수 있어요. 다른 데이터를 더 불러오면 내 Recap 내용이 달라져요.`];
export const EASY = ["music", "watch", "health", "photo", "calendar", "ai", "kakao"]; // 버튼 두 번이면 끝나는 순서

const KEYWORDS = [
  ["ai", /ai|gpt|챗|클로드|claude|제미나이|gemini/i],
  ["music", /노래|음악|멜론|스포티|플레이리스트|가수/],
  ["photo", /사진|한 장|찍은|앨범/],
  ["calendar", /캘린더|일정|기다|기념일|여행|달력/],
  ["health", /운동|건강|걸음|러닝|헬스|요가|등산|몸/],
  ["watch", /유튜브|인스타|넷플|드라마|영상|게임|웹툰|빠져/],
  ["kakao", /카톡|카카오|친구|대화|이야기|사람/],
];
export function guessTopic(text) {
  const t = String(text || "");
  const hit = KEYWORDS.find(([, re]) => re.test(t));
  return hit ? hit[0] : null;
}

const left = (filled, order = ORDER) => order.filter((k) => !filled.includes(k));
// 데이터 고르기 버튼: 어떤 앱의 데이터인지가 먼저 보이게 해요(큰 글자 = 앱 종류, 작은 글자 = 앱 이름들)
const pickChip = (k) => ({ label: `${TOPICS[k].emoji} ${TOPICS[k].src}`, sub: TOPICS[k].apps, value: `pick:${k}` });
// 앱이 여럿인 데이터(빠져 있던 것)는 앱마다 버튼을 따로 만들어요
const pickChipsOf = (k) => TOPICS[k].vars ? Object.entries(TOPICS[k].vars).map(([id, v]) => ({ label: `${v.emoji} ${v.src}`, sub: v.apps, value: `pick:${k}:${id}` })) : [pickChip(k)];
// 지금 다루는 앱의 이름·아이콘(앱을 골랐으면 그 앱, 아니면 데이터 전체)
const face = (key, app) => ({ ...TOPICS[key], ...((TOPICS[key].vars && TOPICS[key].vars[app]) || {}) });
// 받침에 맞는 조사: "노래"를 / "한 장"을
const ieyo = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이에요" : "예요"; };
// "로"/"으로": 받침이 없거나 ㄹ 받침이면 "로"
const josaRo = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); if (c < 0xac00 || c > 0xd7a3) return "(으)로"; const j = (c - 0xac00) % 28; return !j || j === 8 ? "로" : "으로"; };
const eul = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "을" : "를"; };
// 무엇부터 모을지: 필수(사진·리캡 링크)가 남았으면 그것만. 다 모았으면 내 방 + 선택 데이터(최대 4개) + 한 번에
function pickChips(filled) {
  const need = reqLeft(filled);
  if (need.length) return [reqChip(need[0])]; // 데모데이 피드백 #66: 한 번에 하나씩, 사진 → 리캡 링크 → 올해의 노래 순서로
  const rest = left(filled, OPTIONAL);
  if (!rest.length) return [recapChip];
  return [recapChip, ...rest.slice(0, 4).flatMap(pickChipsOf), { label: "📄 내 AI가 만든 파일로 한 번에", value: "all" }]; // 필수를 다 모았으니 나의 Recap 보기가 먼저, 나머지는 선택
}
const out = (state, o = {}) => ({ state, messages: [], chips: [], card: null, prompt: null, save: null, action: null, thinking: null, ...o });

// 넣어 둔 사진은 있는데 영상용 사진이 없을 때(redo = 그 사진 장수) 그로롱이 다시 고르라고 알려 줘요
export const redoLine = (n) => `넣어 둔 사진 ${n}장은 영상용 사진이 저장되지 않아서 Recap을 만들 수 없어요. 사진첩에서 같은 사진을 한 번 더 골라 주세요.`;
const REDO_HOW = "사진첩이 열리면 「다른 사진으로 다시 고르기」로 사진을 고르고, 아래 「저장하기」를 눌러 주세요.";
export function greet(filled = [], { redo = 0, qna = true } = {}) {
  const f = filled.filter((k) => TOPICS[k]);
  const state = { step: "pick", key: null, qi: 0, answers: [], filled: f, more: 0, pasted: null, redo: f.includes("photo") ? 0 : redo | 0, qna: !!qna };
  if (state.redo) return out(state, { messages: [redoLine(state.redo), "어떤 것부터 할까요?"], chips: pickChips(f) });
  if (f.length >= TOTAL) return out(state, { messages: ["벌써 7곳을 다 모았어요! 고치고 싶은 데이터가 있으면 골라 주세요."], chips: [recapChip, ...ORDER.slice(0, 4).map(pickChip)] });
  const need = needsOf(state);
  const needs = RECAP_NEEDS.map((n) => ({ ...n, done: !need.includes(n.key) }));
  if (reqLeft(f).length) {
    const left = need.length;
    const hello = reqLeft(f).length === REQUIRED.length ? "안녕하세요, 그로롱 AI예요! Recap을 만들려면 이 세 가지가 필요해요."
      : `다시 왔네요! Recap에 필요한 세 가지 중 ${RECAP_NEEDS.length - left}가지를 넣었어요.`;
    return out(state, { messages: [hello, nextLine(need)], needs, chips: nextChips(state), lead: true });
  }
  return out(state, { messages: state.qna === false ? [doneMsgs(state).join(" ")] : doneMsgs(state), chips: doneChipsOf(state), lead: true });
}

// 데이터를 고르면 먼저 "어떻게 불러올지"를 물어요(노션에서 정한 방식 순서 + 버튼으로 답하기)
function startTopic(state, key, lead, app) {
  const t = TOPICS[key];
  const again = state.filled.includes(key) ? "이미 모은 데이터지만 다시 모아 볼게요. " : "";
  const s = { ...state, step: "how", key, app: (t.vars && t.vars[app]) ? app : null, qi: 0, answers: [], more: 0, pasted: null, via: null, link: null };
  // 앱이 여럿이면 어느 앱에서 가져올지부터 물어요
  if (t.vars && !s.app) return out(s, { messages: [...(lead ? [lead] : []), `${again}"${t.label}"${eul(t.label)} 어느 앱에서 가져올까요?`], chips: [...pickChipsOf(key), { label: "다른 데이터 고르기", value: "back", quiet: true }] });
  const v = face(key, s.app);
  return out(s, { messages: [...(lead ? [lead] : []), `${again}${v.emoji} ${v.src}에서 "${t.label}"${eul(t.label)} 가져올게요. 어떻게 불러올까요?`],
    chips: [...methodsOf(key, s.app).map((m) => ({ label: m.label, value: `how:${m.how}` })), { label: "다른 데이터 고르기", value: "back", quiet: true }] });
}
function startQuiz(state) {
  const t = TOPICS[state.key];
  const v = t.vars && t.vars[state.app]; // 앱을 이미 골랐으면 "어디에 빠져 있었어요?"는 건너뛰어요
  const qi = v ? 1 : 0;
  return out({ ...state, step: "ask", qi, answers: v ? [v.where] : [], more: 0 }, { messages: [t.qs[qi].q], chips: t.qs[qi].chips.map((c) => ({ label: c, value: `ans:${c}` })) });
}
// 하던 일을 그만두는 버튼은 추천 답변이 아니에요: quiet 로 표시해서 화면이 작은 글자 줄로 따로 보여 줘요(눌러서 이탈하지 않게)
const otherWays = [{ label: "다른 방법으로", value: "ways", quiet: true }, { label: "다른 데이터 고르기", value: "back", quiet: true }];
// 붙여 넣기를 기다리는 단계의 추천 답변: 하던 일을 이어 가게 돕는 버튼만 둬요. clip 은 화면이 클립보드를 읽어 대신 붙여 넣어요
const linkChips = [{ label: "📋 복사한 링크 붙여 넣기", value: "clip" }, { label: "링크는 어디서 복사해요?", value: "linkhelp" }, { label: "링크 없이 기본 음악으로", value: "nolink", quiet: true }, ...otherWays];
const pasteChip = { label: "📋 복사한 답 붙여 넣기", value: "clip" };
function startMethod(state, how) {
  const m = methodsOf(state.key, state.app).find((x) => x.how === how);
  if (!m || how === "quiz") return startQuiz(state);
  if (m.soon) return out({ ...state, step: "how" }, { messages: m.steps, chips: [...methodsOf(state.key, state.app).filter((x) => !x.soon).map((x) => ({ label: x.label, value: `how:${x.how}` })), { label: "다른 데이터 고르기", value: "back" }] });
  if (how === "link") return out({ ...state, step: "link" }, { messages: m.steps, chips: linkChips });
  if (how === "file") return out({ ...state, step: "how" }, { messages: state.key === "photo" && state.redo ? [redoLine(state.redo), REDO_HOW] : m.steps, action: { file: state.key }, chips: [{ label: "📎 다시 열기", value: "how:file" }, ...otherWays] });
  const conn = CONNECT[state.key] ? [{ label: `🔌 ${CONNECT[state.key].what} 연결이 안 돼 있어요`, value: "conn" }] : [];
  return out({ ...state, step: "paste" }, { messages: m.steps, prompt: { title: `${TOPICS[state.key].emoji} 내 AI에 보낼 질문`, text: m.q }, chips: [pasteChip, ...conn, ...otherWays] });
}
// 붙여 넣은 링크: 유튜브(뮤직) 재생목록이면 화면이 서버(/api/link)에 읽어 달라고 해요. 다른 링크는 아직 못 읽어요
export const findUrl = (text) => (String(text || "").match(/https?:\/\/[^\s<>"']+/) || [null])[0];
const isRecapLink = (url) => /^https?:\/\/(music\.|www\.|m\.)?youtube\.com\/.*[?&]list=[\w-]{10,}/.test(url);
function gotLink(state, url) {
  if (!isRecapLink(url)) return out(state, { messages: ["유튜브 뮤직 2026 Recap 재생목록 링크를 붙여 넣어 주세요. 다른 링크는 읽을 수 없어요."], chips: TOPICS[state.key] ? otherWays : pickChips(state.filled) });
  return out({ ...state, step: "link", key: "music", answers: [], pasted: null, linkUrl: url.slice(0, 500) }, { action: { link: url } });
}
// 서버가 읽어 온 리캡: 앞쪽 곡(많이 들은 순)과 가장 많이 나온 가수를 후보로 보여 줘요
export function linkResult(state, data, again) {
  const s = { ...state, key: "music", step: "link" };
  if (!data || data.error || !data.tracks || !data.tracks.length) return out(s, { messages: [(data && data.error) || "링크를 읽지 못했어요. 다시 붙여 넣어 주세요."], chips: linkChips });
  const safe = (u) => (/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/.test(String(u || "")) ? u : ""); // 표지는 유튜브 그림 주소만 받아요
  // 상위 10곡을 모두 후보로 보여 줘요(저장도 10곡까지). 많이 들은 순서 그대로예요
  const top10 = data.tracks.slice(0, 10);
  const songs = top10.map((t) => (t.artist ? `${t.title} · ${t.artist}` : t.title).slice(0, 120));
  const covers = Object.fromEntries(songs.map((c, i) => [c, safe(top10[i].cover)]));
  // 가장 많이 들은 가수: 그 가수의 곡 중 순위가 가장 높은 곡을 대표곡으로 같이 보여 줘요
  const top = data.artists && data.artists[0];
  const rep = top ? data.tracks.find((t) => t.artist === top.name) : null;
  const topLine = top && top.n >= 2 ? `가장 많이 들은 가수 ${top.name}${rep ? ` · 대표곡 「${rep.title}」` : ""} (${data.total}곡 중 ${top.n}곡)`.slice(0, 120) : "";
  if (topLine) covers[topLine] = safe((rep || {}).cover);
  const pasted = topLine ? [topLine, ...songs] : songs;
  const link = { ...(state.linkUrl ? { url: state.linkUrl } : {}), title: data.title || "", total: data.total, tracks: data.tracks.slice(0, 10).map((t) => ({ ...t, cover: safe(t.cover) })), artists: (data.artists || []).slice(0, 5).map((a) => ({ name: String(a.name || "").slice(0, 40), n: a.n | 0, rep: a.rep && a.rep.title ? { title: String(a.rep.title).slice(0, 80), artist: String(a.rep.artist || "").slice(0, 40), cover: safe(a.rep.cover) } : null })) };
  const lead = again ? "올해의 노래를 다시 골라 주세요. 많이 들은 순서예요." : `"${data.title || "리캡"}"에서 ${data.total}곡을 읽었어요! 이 중에서 올해의 노래를 골라 주세요. 맨 위가 가장 많이 들은 곡이에요.`;
  return showResult({ ...s, pasted, covers, via: "chat-link", link }, lead, "링크에서 읽은 내 리캡이에요. 고른 한 줄과 상위 10곡만 이 기기에 저장해요.");
}
// 붙여 넣은 AI의 답: 줄마다 나눠 후보로 보여 줘요(번호·글머리표는 떼요). 한 줄이면 바로 저장해요
export function splitAnswer(text) {
  return String(text || "").split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)]|[①-⑩])\s*/, "").replace(/\*\*/g, "").trim()).filter((l) => l.length >= 2 && l.length <= 120).slice(0, 5);
}
function showResult(state, lead, note) {
  const t = TOPICS[state.key];
  if (state.pasted) return out({ ...state, step: "result" }, {
    messages: [lead || "내 AI가 정리한 답이에요. 가장 맞는 걸 골라 주세요."],
    card: { key: state.key, emoji: t.emoji, title: t.label, candidates: state.pasted, covers: state.covers || null, sim: false, note: note || "" }, chips: otherWays });
  const all = t.cands(state.answers);
  const candidates = [0, 1, 2].map((i) => all[(state.more * 3 + i) % all.length]);
  return out({ ...state, step: "result" }, {
    thinking: state.more ? null : t.find,
    messages: [lead || "찾아봤어요! 마음에 드는 걸 고르거나, 내 말로 직접 써도 돼요."],
    card: { key: state.key, emoji: t.emoji, title: t.label, candidates, sim: true },
    chips: [{ label: "🔄 다른 후보 보기", value: "more" }, ...otherWays],
  });
}
function saved(state, text, sim) {
  const key = state.key;
  // 필수(리캡 링크)는 링크로 읽었을 때만 모은 걸로 쳐요. 버튼·글로 고른 노래만으로는 Recap 영상을 못 만들어요
  const counts = !REQUIRED.includes(key) || !!(state.link && state.link.url);
  const filled = !counts ? state.filled.filter((k) => k !== key) : state.filled.includes(key) ? state.filled : [...state.filled, key];
  const s = { step: "pick", key: null, app: null, qi: 0, answers: [], filled, more: 0, pasted: null, via: null, link: null, covers: null };
  const save = { key, text, meta: { via: state.via || (state.pasted || state.step === "paste" ? "chat-ai" : "chat"), sim, answers: state.answers, ...(state.link ? { link: state.link } : {}), ...(state.covers && state.covers[text] ? { cover: state.covers[text] } : {}) } };
  const need = reqLeft(filled);
  if (!counts) return out(s, { save, messages: ["저장했어요!", `다만 Recap 영상을 만들려면 ${REQ[key].name}${eul(REQ[key].name)} 꼭 넣어 주세요.`],
    chips: [reqChip(key), ...need.filter((k) => k !== key).map(reqChip), { label: "오늘은 여기까지", value: "stop", quiet: true }] });
  s.qna = state.qna;
  if (need.length) return out(s, { save, messages: ["저장했어요!", nextLine(need)], lead: true,
    chips: [reqChip(need[0]), { label: "오늘은 여기까지", value: "stop", quiet: true }] });
  if (REQUIRED.includes(key)) // 방금 필수를 다 모았거나(처음) 올해의 노래를 다시 골랐어요: 어느 쪽이든 Recap 만들기를 권해요
    return out(s, { save, lead: true, chips: doneChipsOf(s), messages: state.filled.includes(key)
      ? [`올해의 노래를 「${text}」${josaRo(text)} 바꿨어요.`, ...doneMsgs(s)]
      : s.qna === false ? ["올해의 노래까지 골랐어요 🎉", "이제 5개 질문만 답하면 Recap을 만들 수 있어요. 노래는 나중에도 바꿀 수 있어요."]
        : ["올해의 노래까지 골랐어요 🎉 이제 Recap을 만들 수 있어요.", "노래는 나중에도 바꿀 수 있어요."] });
  const rest = left(filled);
  if (!rest.length) return out({ ...s, step: "done" }, { save, messages: [`저장했어요! ${TOTAL}곳을 모두 모았어요 🎉`, ...RECAP_NOTE], chips: [recapChip, homeChip] });
  const next = left(filled, EASY)[0];
  // 다음에 모을 데이터: 무엇을 채우는지("○○" 카드)와 어느 앱에서 가져오는지를 나눠 말해요
  const nv = TOPICS[next].vars ? Object.values(TOPICS[next].vars)[0] : TOPICS[next];
  return out(s, { save, messages: [`저장했어요! ${TOTAL}곳 중 ${filled.length}곳을 모았어요.`, `다음은 "${TOPICS[next].label}" 카드를 채워 볼까요? ${nv.emoji} ${nv.src}에서 가져올 수 있어요.`],
    chips: [...pickChipsOf(next), ...rest.filter((k) => k !== next).slice(0, 2).map(pickChip), { label: "오늘은 여기까지", value: "stop", quiet: true }] });
}

export function reply(state, input = {}) {
  const chip = input.chip || "";
  const text = String(input.text || "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (chip === "home") return out(state, { action: "home" });
  if (chip === "recap") return out(state, { action: "recap" });
  if (chip === "qna") return out(state, { action: "qna" });
  const url = !chip && findUrl(input.text);
  if (url) return gotLink(state, url); // 어느 단계에서든 링크를 붙여 넣으면 읽어 봐요
  if (state.step === "link" && chip === "linkhelp") return out(state, { guide: "yt", messages: ["유튜브 뮤직에서 이렇게 복사해요. 초록 테두리를 차례로 눌러요."], chips: linkChips });
  if (chip === "nolink") return out({ ...state, step: "pick", key: null }, { messages: ["좋아요, 리캡 링크 없이 기본 음악으로 만들게요. 링크는 나중에 넣어도 돼요."], chips: [makeChip, { label: "🔗 리캡 링크 넣기", value: "req:music" }], lead: true });
  if (chip === "more-data") return out({ ...state, step: "pick", key: null }, { messages: ["더 모으면 내 Recap 내용이 풍성해져요. 어떤 데이터를 더 모을까요?"], chips: pickChips(state.filled).filter((c) => c.value !== "recap") });
  if (chip === "clip") return out(state, { messages: ["입력창을 길게 눌러 붙여 넣어 주세요."], chips: state.step === "link" ? linkChips : [pasteChip, ...otherWays] }); // 화면이 클립보드를 못 읽었을 때만 여기로 와요
  if (state.step === "link" && !chip) return out(state, { messages: ["리캡 재생목록의 링크(https://…)를 붙여 넣어 주세요."], chips: linkChips });
  if (chip === "all") return out(state, { messages: ["내 AI에게 한 번에 물어보는 방법을 열어 드릴게요."], action: "aiFile", chips: pickChips(state.filled) });
  if (chip === "stop") return out({ ...state, step: "pick" }, { messages: ["좋아요, 오늘은 여기까지! 언제든 다시 불러 주세요롱."], chips: [{ label: "🏠 내 방 보러 가기", value: "home" }, { label: "조금 더 모을래요", value: "resume" }] });
  if (chip === "resume" || chip === "back") {
    const need = reqLeft(state.filled);
    // 올해 사진이 아닐 수 있는 사진(찍은 날짜 없음 · 다른 해)이 섞였으면 알려 주고 다시 고를 수 있게 해요(데모데이 피드백 #67)
    const odd = state.odd ? [`넣은 사진 중 ${state.odd}장은 찍은 날짜가 없거나 올해 사진이 아니에요. 캡처나 받은 이미지라면 빼고 다시 골라 주세요.`] : [];
    const again = state.odd ? [{ label: "📷 사진 다시 고르기", value: "req:photo" }] : [];
    const st = { ...state, step: "pick", key: null, odd: 0 };
    if (need.length) return out(st, { messages: [...odd, nextLine(need)], chips: [...pickChips(state.filled), ...again], lead: true });
    if (chip === "resume" && !state.filled.some((k) => !REQUIRED.includes(k))) return out(st, { messages: [...odd, ...doneMsgs(state)], chips: [...doneChipsOf(state).slice(0, 2), ...again, moreChip], lead: true });
    return out(st, { messages: [...odd, "어떤 앱의 데이터부터 모을까요?"], chips: [...pickChips(state.filled), ...again] });
  }
  if (chip.startsWith("req:") && REQ[chip.slice(4)]) { // 필수 데이터: 방식을 묻지 않고 바로 정한 방법(사진첩 · 리캡 링크)으로 가요
    const k = chip.slice(4), r = startMethod(startTopic(state, k).state, REQ[k].how);
    return { ...r, messages: [REQ[k].lead, ...r.messages.filter((m) => k !== "music" || !/^유튜브 뮤직 → 리캡/.test(m))] };
  }
  if (chip.startsWith("pick:")) { const [pk, pa] = chip.slice(5).split(":"); if (TOPICS[pk]) return startTopic(state, pk, null, pa); }
  if (chip === "auto" || chip === "easy") {
    const k = reqLeft(state.filled)[0] || left(state.filled, chip === "easy" ? EASY : ORDER)[0] || ORDER[0];
    return startTopic(state, k, chip === "easy" ? `그럼 가장 쉬운 ${TOPICS[k].emoji} ${TOPICS[k].src}부터 해요.` : `제가 골라 볼게요. ${TOPICS[k].emoji} ${TOPICS[k].src}부터 어때요?`);
  }

  // 내 AI에 앱이 연결돼 있지 않을 때: 어떤 AI를 쓰는지 묻고 연결 방법을 알려 줘요
  const cn = CONNECT[state.key];
  if (chip === "conn" && cn) return out({ ...state, step: "paste" }, { messages: [`괜찮아요, 연결은 한 번만 하면 돼요. 어떤 AI에 ${cn.what}를 연결할까요?`],
    chips: [...Object.entries(cn.apps).map(([id, a]) => ({ label: a.label, value: `conn:${id}` })), ...otherWays] });
  if (chip.startsWith("conn:") && cn && cn.apps[chip.slice(5)]) { const a = cn.apps[chip.slice(5)];
    return out({ ...state, step: "paste" }, { messages: [...a.steps, "메뉴 이름은 앱 버전에 따라 조금 다를 수 있어요. 연결이 어렵다면 다른 방법으로도 불러올 수 있어요."],
      chips: [{ label: "✅ 연결했어요, 질문 보여 줘", value: "how:ask" }, { label: "다른 AI로 연결할래요", value: "conn" }, ...otherWays] }); }
  if (chip === "ways" && TOPICS[state.key]) return startTopic(state, state.key, null, state.app);
  if (chip.startsWith("how:") && TOPICS[state.key]) return startMethod({ ...state, pasted: null, via: null, link: null, covers: null }, chip.slice(4));
  // 내 AI의 답을 붙여 넣었어요: 여러 줄이면 고르게, 한 줄이면 바로 저장
  if (state.step === "paste" && TOPICS[state.key]) {
    const lines = splitAnswer(input.text);
    if (!lines.length) return out(state, { messages: ["내 AI가 준 답을 입력창에 붙여 넣어 주세요. 아직 못 받았다면 다른 방법도 있어요."], chips: [pasteChip, ...otherWays] });
    if (lines.length === 1) return saved(state, lines[0], false);
    return showResult({ ...state, pasted: lines });
  }
  if (state.step === "ask" && TOPICS[state.key]) {
    const ans = chip.startsWith("ans:") ? chip.slice(4) : text;
    if (!ans) return startQuiz(state);
    const t = TOPICS[state.key];
    const s = { ...state, answers: [...state.answers, ans], qi: state.qi + 1 };
    if (s.qi < t.qs.length) return out(s, { messages: [t.qs[s.qi].q], chips: t.qs[s.qi].chips.map((c) => ({ label: c, value: `ans:${c}` })) });
    return showResult(s);
  }
  if (state.step === "result" && TOPICS[state.key]) {
    if (chip === "more") return showResult({ ...state, more: state.more + 1 }, "다른 후보도 가져왔어요.");
    if (chip.startsWith("cand:")) return saved(state, chip.slice(5), !state.pasted);
    if (text) return saved(state, text, false); // 직접 쓴 답은 예시가 아니라 내 답이에요
    return showResult(state);
  }
  // 무엇부터 모을지 고르는 중: 직접 쓴 말에서 데이터 종류를 맞춰 봐요
  const k = guessTopic(text);
  const need = reqLeft(state.filled);
  if (k && need.length && !REQUIRED.includes(k)) // 필수 두 개를 모으기 전에는 다른 데이터를 미뤄요
    return out({ ...state, step: "pick" }, { messages: [`${TOPICS[k].label}도 좋아요! 먼저 ${need.map((x) => REQ[x].name).join("과 ")}부터 모으고, 그다음에 더 모을 수 있어요.`], chips: pickChips(state.filled) });
  if (k) return startTopic(state, k, `${TOPICS[k].emoji} ${TOPICS[k].label} 이야기군요!`, /인스타/.test(text) ? "insta" : /유튜브|영상/.test(text) ? "ytv" : null);
  return out({ ...state, step: "pick" }, { messages: [text ? "아직은 올해 데이터 모으기만 도울 수 있어요. 아래에서 골라 볼까요?" : "어떤 앱의 데이터부터 모을까요?"], chips: pickChips(state.filled) });
}
