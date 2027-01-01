import { join, loosen, split, type Syllable } from "./jamo";

/**
 * 표준 발음법을 글자 사이마다 적용한다. 낱말의 뜻이나 품사를 알아야 하는 것은 사전이 없어 하지 않는다.
 * 주석의 번호는 표준 발음법의 조항이다.
 */

/** 제8~11항. 자음 앞이나 말끝에서 나는 일곱 소리. */
const CLOSED: Record<string, string> = {
  "": "", ㄱ: "ㄱ", ㄲ: "ㄱ", ㅋ: "ㄱ", ㄳ: "ㄱ", ㄺ: "ㄱ", ㄴ: "ㄴ", ㄵ: "ㄴ", ㄶ: "ㄴ",
  ㄷ: "ㄷ", ㅌ: "ㄷ", ㅅ: "ㄷ", ㅆ: "ㄷ", ㅈ: "ㄷ", ㅊ: "ㄷ", ㅎ: "ㄷ", ㄹ: "ㄹ", ㄼ: "ㄹ", ㄽ: "ㄹ", ㄾ: "ㄹ", ㅀ: "ㄹ",
  ㅁ: "ㅁ", ㄻ: "ㅁ", ㅂ: "ㅂ", ㅍ: "ㅂ", ㅄ: "ㅂ", ㄿ: "ㅂ", ㅇ: "ㅇ",
};
const TENSE: Record<string, string> = { ㄱ: "ㄲ", ㄷ: "ㄸ", ㅂ: "ㅃ", ㅅ: "ㅆ", ㅈ: "ㅉ" };
const ASPIRATED: Record<string, string> = { ㄱ: "ㅋ", ㄷ: "ㅌ", ㅂ: "ㅍ", ㅈ: "ㅊ" };
const NASAL: Record<string, string> = { ㄱ: "ㅇ", ㄷ: "ㄴ", ㅂ: "ㅁ" };

/** 제16항. 자모 이름의 받침은 적힌 것과 다르게 난다. */
const LETTER_NAMES: Record<string, string> = { 디귿: "디긋", 지읒: "지읏", 치읓: "치읏", 키읔: "키윽", 티읕: "티읏", 피읖: "피읍", 히읗: "히읏" };

/** 제15항. 조사나 어미일 수 없어서, 받침 뒤에 오면 낱말의 경계가 분명한 말. */
const WORD_AFTER = /^(없|옷|앞|웃|아래|어른)/;
/** 제29항. 위와 같되 이·야·여·요·유로 시작해 ㄴ이 덧나는 말. */
const N_BEFORE = /^(잎|윷|엿|여섯|여덟|여름|여우|여울|연필|열차|이불|입술)/;
/** 앞가지나 사이시옷에만 나오는 글자(뒷일, 깻잎, 첫인상). 조사가 붙지 않으니 이것도 경계다. */
const PREFIXES = "첫헛홑뒷윗랫옛깻뭇갯훗삿욋";

/** 제20항 다만. 규정에 실린 말과, 로마자 표기법에 실린 신문로. */
const KEEP_N = "의견란 임진란 생산량 결단력 공권력 동원령 상견례 횡단로 이원론 입원료 구근류 신문로";

/** 앞 글자의 받침과 뒷글자의 첫소리가 만나 나는 소리. `i`는 앞 글자의 자리다. */
function meet(word: string, i: number, written: Syllable, next: Syllable, roman: boolean): [tail: string, lead: string] {
  const char = word[i]!;
  const rest = word.slice(i + 1);
  const [, vowel, nextTail] = next;
  let [, , tail] = written;
  let lead = next[0];
  if (!tail) return [tail, lead];
  /** 붙여, 닫혀, 닫혔다처럼 "이"나 "히"에 "어"가 합쳐진 꼴까지 */
  const isSuffix = vowel === "ㅣ" || (vowel === "ㅕ" && (nextTail === "" || nextTail === "ㅆ"));

  const addsN = N_BEFORE.test(rest) || (PREFIXES.includes(char) && char !== "첫" && "ㅣㅑㅕㅛㅠ".includes(vowel));
  if (lead === "ㅇ" && addsN) lead = "ㄴ";
  else if (lead === "ㅇ" && (WORD_AFTER.test(rest) || PREFIXES.includes(char) || (char === "값" && /^(어치|있)/.test(rest)))) tail = CLOSED[tail]!;
  /** 겹받침이면 남는 소리와 뒤로 넘어갈 소리. 아니면 넘어갈 소리만 있다. */
  const stay = loosen(tail).slice(0, -1);
  const move = loosen(tail).at(-1)!;

  if (lead === "ㅇ") {
    if (tail === "ㅇ") return [tail, lead];
    if (move === "ㅎ") return ["", stay || "ㅇ"]; // 제12항 4
    if (isSuffix && (move === "ㄷ" || move === "ㅌ")) return [stay, move === "ㄷ" ? "ㅈ" : "ㅊ"]; // 제17항
    return [stay, stay && move === "ㅅ" && !roman ? "ㅆ" : move]; // 제13·14항
  }

  if (lead === "ㅎ") {
    // 제12항 붙임 1, 제17항 붙임. 접미사 "히" 앞에서는 겹받침이 줄지 않는다
    if (isSuffix && (ASPIRATED[move] || tail === "ㄾ")) return [stay, "ㄷㅌ".includes(move) ? "ㅊ" : ASPIRATED[move]!];
    const closed = CLOSED[tail]!;
    // 로마자 표기법 제3장 제1항 다만. 체언인지 알 수 없어 접미사 "히"가 아니면 체언으로 본다
    if (!ASPIRATED[closed] || (roman && !isSuffix && "ㄱㄷㅂ".includes(tail))) return [closed, lead];
    return ["", ASPIRATED[closed]!];
  }

  // 제12항 1·2
  if (move === "ㅎ" && "ㄱㄷㅈ".includes(lead)) return [stay, ASPIRATED[lead]!];
  if (move === "ㅎ" && lead === "ㅅ") return [stay, roman ? lead : "ㅆ"];
  // 제11항 다만. 용언의 ㄺ은 ㄱ 앞에서 ㄹ로 난다. ㄺ으로 끝나는 체언은 이 글자들뿐이다
  if (tail === "ㄺ" && lead === "ㄱ" && !"닭흙칡슭탉삵".includes(char)) return ["ㄹ", roman ? lead : "ㄲ"];

  // 제10항 다만
  const closed = char === "밟" || (char === "넓" && /^[죽둥적]/.test(rest)) ? "ㅂ" : CLOSED[tail]!;
  if (!roman && TENSE[lead] && isTensed(char, tail, closed, lead, rest)) return [closed, TENSE[lead]!];
  // 제18항
  if ("ㄴㅁ".includes(lead) && NASAL[closed]) return [NASAL[closed]!, lead];
  // 제19항
  if (lead === "ㄹ" && !"ㄴㄹ".includes(closed)) return [NASAL[closed] ?? closed, "ㄴ"];
  // 제20항
  if (lead === "ㄹ" && closed === "ㄴ") return i > 0 && KEEP_N.includes(word.slice(i - 1, i + 2)) ? ["ㄴ", "ㄴ"] : ["ㄹ", "ㄹ"];
  if (lead === "ㄴ" && closed === "ㄹ") return ["ㄹ", "ㄹ"];
  return [closed, lead];
}

/** 제23~27항의 된소리 가운데 글자만 보고 알 수 있는 것. */
function isTensed(char: string, tail: string, closed: string, lead: string, rest: string): boolean {
  if (NASAL[closed]) return true;
  if (lead === "ㅂ") return false;
  // ㄵ, ㄼ, ㄾ은 거의 용언의 어간이다
  if (tail === "ㄵ" || tail === "ㄾ" || (tail === "ㄼ" && char !== "덟")) return true;
  // 굶기다·옮기다는 접미사, 삶과·앎도는 체언이다
  if (tail === "ㄻ") return !(/[굶옮곪]/.test(char) && rest[0] === "기") && !(/[삶앎]/.test(char) && /^[과도들]/.test(rest));
  if (tail === "ㄴ" || tail === "ㅁ") return /^습니[다까]/.test(rest) || (tail === "ㅁ" && rest === "다");
  return tail === "ㄹ" && /^(수록|지라도|지언정|진대|세라|걸요?$)/.test(rest);
}

/** 한글이 이어진 한 마디를 소리 나는 음절로 바꾼다. `roman`이면 로마자 표기법이 적지 않는 변화를 뺀다. */
export function speak(word: string, roman = false): Syllable[] {
  const named = word.replace(/디귿|지읒|치읓|키읔|티읕|피읖|히읗/g, (name) => LETTER_NAMES[name]!);
  const written = [...named].map(split);
  const spoken = written.map((syllable): Syllable => [...syllable]);
  written.forEach((syllable, i) => {
    const next = written[i + 1];
    if (next) [spoken[i]![2], spoken[i + 1]![0]] = meet(named, i, syllable, next, roman);
    else spoken[i]![2] = CLOSED[syllable[2]]!;
  });
  return spoken.map(([lead, vowel, tail], i) => {
    // 제5항 다만 1·3
    if (vowel === "ㅕ" && "ㅈㅉㅊ".includes(lead)) return [lead, "ㅓ", tail];
    if (vowel === "ㅢ" && written[i]![0] !== "ㅇ" && !roman) return [lead, "ㅣ", tail];
    return [lead, vowel, tail];
  });
}

/**
 * 표준 발음법에 따라 소리 나는 대로 적는다. `독립문` → `동님문`
 * 띄어 쓴 말은 끊어 읽는다고 보고, 긴소리는 표시하지 않는다.
 */
export const pronounce = (text: string): string =>
  text.normalize("NFC").replace(/[가-힣]+/g, (word) => speak(word).map(join).join(""));
