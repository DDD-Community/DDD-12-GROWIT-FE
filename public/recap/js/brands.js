// 잘 산 물건 문항: 사람이 쓴 브랜드 이름으로 유명 브랜드 로고를 찾아요.
//   1) 아래 표에서 한글 · 영문 이름을 찾아요(띄어쓰기 · 대소문자 · 기호는 무시).
//   2) Simple Icons(CC0 브랜드 아이콘)에 있으면 그 SVG, 없으면 공식 사이트의 파비콘(Google 파비콘 서비스)을 써요.
//   3) 표에 없는 영문 이름은 Simple Icons에 같은 이름이 있는지 한 번 시도하고, 못 불러오면 첫 글자로 보여 줘요.
// 브랜드 이름만 바깥(이미지 주소)으로 나가요. 상품 이름 · 캡처는 보내지 않아요.
const B = [
  // 전자기기
  ["Apple", ["애플", "apple", "아이폰", "에어팟", "맥북", "아이패드"], "apple", "apple.com"],
  ["Samsung", ["삼성", "삼성전자", "samsung", "갤럭시"], "samsung", "samsung.com"],
  ["LG", ["엘지", "lg", "lg전자"], "lg", "lg.com"],
  ["Sony", ["소니", "sony"], "sony", "sony.com"],
  ["Dyson", ["다이슨", "dyson"], "", "dyson.com"],
  ["Bose", ["보스", "bose"], "bose", "bose.com"],
  ["Xiaomi", ["샤오미", "xiaomi"], "xiaomi", "mi.com"],
  ["Nintendo", ["닌텐도", "nintendo", "스위치"], "", "nintendo.com"],
  ["PlayStation", ["플레이스테이션", "플스", "playstation", "ps5"], "playstation", "playstation.com"],
  ["Logitech", ["로지텍", "logitech"], "", "logitech.com"],
  ["Microsoft", ["마이크로소프트", "microsoft", "엑스박스", "xbox"], "", "microsoft.com"],
  ["Google", ["구글", "google", "픽셀"], "google", "google.com"],
  ["Garmin", ["가민", "가르민", "garmin"], "garmin", "garmin.com"],
  ["Canon", ["캐논", "canon"], "", "canon.com"],
  ["Nikon", ["니콘", "nikon"], "nikon", "nikon.com"],
  ["Fujifilm", ["후지필름", "후지", "fujifilm", "인스탁스", "instax"], "fujifilm", "fujifilm.com"],
  ["DJI", ["디제이아이", "dji"], "dji", "dji.com"],
  ["GoPro", ["고프로", "gopro"], "", "gopro.com"],
  ["Kindle", ["킨들", "kindle", "아마존", "amazon"], "", "amazon.com"],
  ["Lenovo", ["레노버", "lenovo"], "lenovo", "lenovo.com"],
  ["ASUS", ["에이수스", "아수스", "asus"], "asus", "asus.com"],
  ["Dell", ["델", "dell"], "dell", "dell.com"],
  ["HP", ["에이치피", "hp"], "hp", "hp.com"],
  ["Razer", ["레이저", "razer"], "razer", "razer.com"],
  ["Marshall", ["마샬", "marshall"], "", "marshall.com"],
  ["JBL", ["제이비엘", "jbl"], "jbl", "jbl.com"],
  ["Beats", ["비츠", "beats"], "beats", "beatsbydre.com"],
  ["Sennheiser", ["젠하이저", "sennheiser"], "sennheiser", "sennheiser.com"],
  ["Bang & Olufsen", ["뱅앤올룹슨", "b&o", "bangolufsen", "bangandolufsen"], "", "bang-olufsen.com"],
  ["Leica", ["라이카", "leica"], "leica", "leica-camera.com"],
  ["Polaroid", ["폴라로이드", "polaroid"], "", "polaroid.com"],
  ["Fitbit", ["핏빗", "fitbit"], "fitbit", "fitbit.com"],
  ["Oura", ["오우라", "oura"], "", "ouraring.com"],
  // 옷 · 신발
  ["Nike", ["나이키", "nike"], "nike", "nike.com"],
  ["adidas", ["아디다스", "adidas"], "adidas", "adidas.com"],
  ["New Balance", ["뉴발란스", "뉴발", "newbalance", "nb"], "newbalance", "newbalance.com"],
  ["PUMA", ["퓨마", "puma"], "puma", "puma.com"],
  ["Converse", ["컨버스", "converse"], "", "converse.com"],
  ["Vans", ["반스", "vans"], "", "vans.com"],
  ["ASICS", ["아식스", "asics"], "", "asics.com"],
  ["HOKA", ["호카", "호카오네오네", "hoka"], "", "hoka.com"],
  ["Salomon", ["살로몬", "salomon"], "", "salomon.com"],
  ["The North Face", ["노스페이스", "노페", "thenorthface", "northface"], "thenorthface", "thenorthface.com"],
  ["Patagonia", ["파타고니아", "patagonia"], "", "patagonia.com"],
  ["UNIQLO", ["유니클로", "uniqlo"], "uniqlo", "uniqlo.com"],
  ["ZARA", ["자라", "zara"], "zara", "zara.com"],
  ["H&M", ["에이치앤엠", "h&m", "hm", "handm"], "handm", "hm.com"],
  ["Arc'teryx", ["아크테릭스", "arcteryx"], "", "arcteryx.com"],
  ["MUSINSA", ["무신사", "무신사스탠다드", "musinsa"], "", "musinsa.com"],
  ["Crocs", ["크록스", "crocs"], "", "crocs.com"],
  ["Dr. Martens", ["닥터마틴", "drmartens"], "", "drmartens.com"],
  ["Levi's", ["리바이스", "levis"], "", "levi.com"],
  ["Lululemon", ["룰루레몬", "lululemon"], "", "lululemon.com"],
  ["Under Armour", ["언더아머", "underarmour"], "underarmour", "underarmour.com"],
  ["Mizuno", ["미즈노", "mizuno"], "", "mizuno.com"],
  ["FILA", ["휠라", "필라", "fila"], "fila", "fila.com"],
  ["Reebok", ["리복", "reebok"], "reebok", "reebok.com"],
  ["Skechers", ["스케쳐스", "skechers"], "", "skechers.com"],
  ["Hermès", ["에르메스", "hermes"], "hermes", "hermes.com"],
  ["GUCCI", ["구찌", "gucci"], "", "gucci.com"],
  ["PRADA", ["프라다", "prada"], "", "prada.com"],
  ["Louis Vuitton", ["루이비통", "louisvuitton", "lv"], "", "louisvuitton.com"],
  ["CHANEL", ["샤넬", "chanel"], "", "chanel.com"],
  // 생활 · 인테리어 · 취미
  ["IKEA", ["이케아", "ikea"], "ikea", "ikea.com"],
  ["Roborock", ["로보락", "roborock"], "", "roborock.com"],
  ["Philips", ["필립스", "philips"], "", "philips.com"],
  ["MUJI", ["무인양품", "무지", "muji"], "", "muji.com"],
  ["Coway", ["코웨이", "coway"], "", "coway.com"],
  ["BALMUDA", ["발뮤다", "balmuda"], "", "balmuda.com"],
  ["SMEG", ["스메그", "smeg"], "", "smeg.com"],
  ["Nespresso", ["네스프레소", "nespresso"], "", "nespresso.com"],
  ["LEGO", ["레고", "lego"], "", "lego.com"],
  ["Peloton", ["펠로톤", "peloton"], "peloton", "onepeloton.com"],
  ["Tesla", ["테슬라", "tesla"], "tesla", "tesla.com"],
  ["Hyundai", ["현대", "현대자동차", "hyundai"], "hyundai", "hyundai.com"],
  ["Kia", ["기아", "kia"], "kia", "kia.com"],
  ["BMW", ["비엠더블유", "bmw"], "bmw", "bmw.com"],
];

export const normBrand = (s) => String(s || "").toLowerCase().replace(/[\s.'’`\-_·]/g, "");
const INDEX = new Map();
for (const [name, aliases, slug, domain] of B) for (const a of [name, ...aliases]) INDEX.set(normBrand(a), { name, slug, domain });

/** 브랜드 이름 → { name, src, known } 또는 null. known=false면 표에 없어서 이름으로 한 번 시도해 보는 주소예요 */
export function brandLogo(input) {
  const k = normBrand(input);
  if (!k) return null;
  const hit = INDEX.get(k);
  if (hit) return { name: hit.name, known: true, src: hit.slug ? `https://cdn.simpleicons.org/${hit.slug}` : `https://www.google.com/s2/favicons?domain=${hit.domain}&sz=128` };
  // 표에 없는 영문 이름(예: "Kodak")은 Simple Icons에 같은 이름이 있으면 보여 줘요
  if (/^[a-z0-9&+]{2,30}$/.test(k)) return { name: String(input).trim(), known: false, src: `https://cdn.simpleicons.org/${encodeURIComponent(k.replace(/&/g, "and").replace(/\+/g, "plus"))}` };
  return null;
}
