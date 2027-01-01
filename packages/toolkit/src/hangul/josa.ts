import { split } from "./jamo";

/** 앞이 받침 있는 말에 붙는 꼴, 뒤가 받침 없는 말에 붙는 꼴이다. */
export type JosaPair =
  | "을/를"
  | "이/가"
  | "은/는"
  | "과/와"
  | "으로/로"
  | "으로서/로서"
  | "으로써/로써"
  | "으로부터/로부터"
  | "이나/나"
  | "이란/란"
  | "이랑/랑"
  | "이라/라"
  | "이라고/라고"
  | "이라는/라는"
  | "이라도/라도"
  | "이라면/라면"
  | "이며/며"
  | "이면/면"
  | "이고/고"
  | "이든/든"
  | "이든지/든지"
  | "이야/야"
  | "이야말로/야말로"
  | "이여/여"
  | "이에요/예요"
  | "아/야";

/** 숫자 0~9를 읽었을 때의 받침. 영 일 이 삼 사 오 육 칠 팔 구. */
const DIGIT_TAILS = ["ㅇ", "ㄹ", "", "ㅁ", "", "", "ㄱ", "ㄹ", "ㄹ", ""];

/** 말끝에서 읽지 않고 넘기는 글자. 닫는 괄호와 따옴표, 문장 부호, 빈칸. */
const SILENT = /[\s\p{Pe}\p{Pf}"'.,!?…~*]/u;

/** 말끝을 읽었을 때의 받침. 읽는 법을 모르는 글자는 받침이 없다고 본다. */
function lastTail(word: string): string {
  // 소괄호 안은 덧붙인 말이라 그 앞의 말에 맞춘다
  let spoken = word.normalize("NFC").replace(/(\S)\s*[(（][^()（）]*[)）](?=[^\p{L}\p{N}]*$)/u, "$1");
  let end = spoken.length;
  while (end > 0 && SILENT.test(spoken[end - 1]!)) end--;
  spoken = spoken.slice(0, end);
  const last = spoken.at(-1) ?? "";

  if (/[가-힣]/.test(last)) return split(last)[2];
  // 낱자의 이름은 자음이면 모두 받침으로 끝난다(기역, 니은, 리을)
  if (/[ㄱ-ㅎ]/.test(last)) return last === "ㄹ" ? "ㄹ" : "ㅇ";

  if (/\d/.test(last)) {
    const [number, decimals] = /\d+(\.\d+)?$/.exec(spoken.replaceAll(",", ""))!;
    const zeros = decimals ? 0 : /0*$/.exec(number)![0].length;
    if (!zeros || zeros === number.length) return DIGIT_TAILS[Number(last)]!;
    // 십 백 천 만 억 경은 받침이 있고 조와 해만 없다
    return [3, 5].includes(Math.floor(zeros / 4)) ? "" : "ㅇ";
  }

  const english = /[a-z]+$/i.exec(spoken)?.[0] ?? "";
  // 약어는 글자 이름으로 읽는다. L 엘, R 알, M 엠, N 엔만 받침이 있다
  if (english.length === 1 || english === english.toUpperCase()) return /[LR]$/i.test(english) ? "ㄹ" : /[MN]$/i.test(english) ? "ㅁ" : "";
  if (/le?$/i.test(english)) return "ㄹ";
  // 외래어 표기법: 콧소리와, 짧은 모음 뒤의 p·t·k는 받침으로 적는다(button 버튼, app 앱, slack 슬랙)
  return /([mn]|ng|[aeiouy][mn]e|ck|(^|[^aeiou])[aeiou](pp?|t|k|c))$/i.test(english) ? "ㅁ" : "";
}

/** 읽었을 때 받침으로 끝나는지 본다. 숫자와 영어도 읽는 소리로 정한다. */
export const hasBatchim = (word: string): boolean => lastTail(word) !== "";

/** 낱말에 맞는 조사만 돌려준다. 낱말만 굵게 쓰는 것처럼 둘을 따로 그릴 때 쓴다. */
export function pickJosa(word: string, pair: JosaPair): string {
  const [closed, open] = pair.split("/") as [string, string];
  const tail = lastTail(word);
  // "으로"는 ㄹ 받침 뒤에서도 "로"다(서울로)
  return tail === "" || (tail === "ㄹ" && closed.startsWith("으로")) ? open : closed;
}

/** 낱말 뒤에 받침에 맞는 조사를 붙인다. `josa("사과", "을/를")` → `사과를` */
export const josa = (word: string, pair: JosaPair): string => word + pickJosa(word, pair);
