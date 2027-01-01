import { getChoseong, hangulToQwerty } from "./jamo";

/** 영문 앞에 표시를 달아, 글쇠로 바꾼 한글과 원래 영문이 서로 걸리지 않게 한다. */
const apart = (text: string) => hangulToQwerty(text.replace(/[a-z]/g, "\0$&"));

/**
 * `text`에 `query`가 들어 있는지 본다. 초성, 덜 친 글자, 한/영을 잘못 놓고 친 말도 찾는다.
 * 빈 검색어는 모두에 걸린다.
 */
export function matches(text: string, query: string): boolean {
  const target = text.normalize("NFC").toLowerCase();
  const typed = query.trim().normalize("NFC");
  const searched = /^[ㄱ-ㅎ\s]+$/.test(typed) ? getChoseong(target) : target;
  if (apart(searched).includes(apart(typed.toLowerCase()))) return true;

  // 여기부터는 한/영이 바뀐 경우다. 짧으면 엉뚱한 말이 걸려서("해"와 "go"는 글쇠가 같다) 글쇠 네 개부터 본다.
  // 시프트를 눌러도 글자가 같은 글쇠는 소문자로 맞춘다. 휴대폰이 첫 글자를 대문자로 바꾸는 일이 잦다.
  const keys = hangulToQwerty(typed).replace(/[^QWERTOP]/g, (key) => key.toLowerCase());
  return keys.length >= 4 && (hangulToQwerty(target).includes(keys) || target.includes(keys.toLowerCase()));
}
