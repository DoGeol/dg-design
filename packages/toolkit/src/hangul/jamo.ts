/** 글자와 낱자 사이를 오간다. 다른 파일이 모두 이 파일의 표를 쓴다. */

export const LEADS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
export const VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
/** 맨 앞 칸은 받침이 없다는 뜻이다. */
const TAILS = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";

/** 네 글자에 하나씩, 겹낱자와 그것을 이루는 두 낱자. */
const DOUBLES = "ㄳㄱㅅ ㄵㄴㅈ ㄶㄴㅎ ㄺㄹㄱ ㄻㄹㅁ ㄼㄹㅂ ㄽㄹㅅ ㄾㄹㅌ ㄿㄹㅍ ㅀㄹㅎ ㅄㅂㅅ ㅘㅗㅏ ㅙㅗㅐ ㅚㅗㅣ ㅝㅜㅓ ㅞㅜㅔ ㅟㅜㅣ ㅢㅡㅣ";

/** 두벌식 자판에서 한 번에 치는 낱자와 그 글쇠. 두 줄의 순서가 같다. */
const LETTERS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ";
const KEYS = "rRseEfaqQtTdwWczxvgkoiOjpuPhynbml";

/** 첫소리, 가운뎃소리, 받침. 받침이 없으면 빈 글이다. */
export type Syllable = [lead: string, vowel: string, tail: string];

/** 완성형 한글 한 글자를 나눈다. */
export function split(char: string): Syllable {
  const index = char.charCodeAt(0) - 0xac00;
  return [LEADS[Math.floor(index / 588)]!, VOWELS[Math.floor(index / 28) % 21]!, TAILS[index % 28]!.trim()];
}

export const join = ([lead, vowel, tail]: Syllable) =>
  String.fromCharCode(0xac00 + LEADS.indexOf(lead) * 588 + VOWELS.indexOf(vowel) * 28 + TAILS.indexOf(tail || " "));

/** 겹낱자면 두 낱자로, 아니면 그대로. */
export function loosen(letter: string): string {
  const index = DOUBLES.indexOf(letter);
  return index >= 0 && index % 4 === 0 ? DOUBLES.slice(index + 1, index + 3) : letter;
}

const fuse = (letters: string) => (letters.length === 2 ? DOUBLES[DOUBLES.indexOf(letters) - 1]! : letters);

/** 글자마다 첫소리만 남긴다. 한글이 아닌 글자는 그대로 둔다. */
export const getChoseong = (text: string): string => text.normalize("NFC").replace(/[가-힣]/g, (char) => split(char)[0]);

/** 자판에서 치는 차례대로 낱자를 늘어놓는다. 겹받침과 겹모음도 둘로 나눈다. */
export const disassemble = (text: string): string =>
  text
    .normalize("NFC")
    .replace(/[가-힣]/g, (char) => split(char).join(""))
    .replace(/[ㄱ-ㅣ]/g, loosen);

/**
 * 낱자를 입력기처럼 글자로 모은다. 모음이 뒤따르는 자음은 다음 글자의 첫소리가 된다.
 * 이미 완성된 글자는 건드리지 않고, 짝이 없는 낱자는 그대로 남는다.
 */
export const assemble = (jamo: string): string =>
  jamo
    .replace(/[ㄱ-ㅎ](?=[ㅏ-ㅣ])/g, loosen)
    .replace(
      /([ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ])(ㅗ[ㅏㅐㅣ]|ㅜ[ㅓㅔㅣ]|ㅡㅣ|[ㅏ-ㅣ])((?:ㄱㅅ|ㄴ[ㅈㅎ]|ㄹ[ㄱㅁㅂㅅㅌㅍㅎ]|ㅂㅅ|[ㄱ-ㄷㄹ-ㅂㅄ-ㅈㅊ-ㅎ])(?![ㅏ-ㅣ]))?/g,
      (_, lead: string, vowel: string, tail = "") => join([lead, fuse(vowel), fuse(tail)]),
    );

/** 한글을 두벌식 자판의 글쇠로 바꾼다. `안녕` → `dkssud` */
export const hangulToQwerty = (text: string): string =>
  disassemble(text).replace(/[ㄱ-ㅣ]/g, (letter) => KEYS[LETTERS.indexOf(letter)] ?? letter);

/** 영문 자판으로 잘못 친 글을 한글로 바꾼다. `dkssud` → `안녕` */
export const qwertyToHangul = (text: string): string =>
  assemble(text.replace(/[a-z]/gi, (key) => LETTERS[KEYS.indexOf(key)] ?? LETTERS[KEYS.indexOf(key.toLowerCase())]!));
