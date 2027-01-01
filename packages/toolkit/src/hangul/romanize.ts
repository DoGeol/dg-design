import { LEADS, VOWELS } from "./jamo";
import { speak } from "./pronounce";

/** 국어의 로마자 표기법 제2장. 낱자 표와 순서가 같다. */
const LEAD_LETTERS = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const VOWEL_LETTERS = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const TAIL_LETTERS: Record<string, string> = { "": "", ㄱ: "k", ㄴ: "n", ㄷ: "t", ㄹ: "l", ㅁ: "m", ㅂ: "p", ㅇ: "ng" };

/**
 * 국어의 로마자 표기법에 따라 적는다. `독립문` → `dongnimmun`
 * 고유 명사인지 알 수 없어 늘 소문자로 적는다.
 */
export const romanize = (text: string): string =>
  text.normalize("NFC").replace(/[가-힣]+/g, (word) =>
    speak(word, true)
      .map(([lead, vowel, tail]) => LEAD_LETTERS[LEADS.indexOf(lead)]! + VOWEL_LETTERS[VOWELS.indexOf(vowel)]! + TAIL_LETTERS[tail]!)
      .join("")
      .replaceAll("lr", "ll"),
  );
