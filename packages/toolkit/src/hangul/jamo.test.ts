import { describe, expect, it } from "vitest";

import { assemble, disassemble, getChoseong, hangulToQwerty, join, qwertyToHangul, split } from "./jamo";

const SYLLABLES = Array.from({ length: 11172 }, (_, index) => String.fromCharCode(0xac00 + index));

describe("완성형 한글 11,172자", () => {
  it("나눴다 합치면 그대로다", () => {
    expect(SYLLABLES.filter((char) => join(split(char)) !== char)).toEqual([]);
    expect(SYLLABLES.filter((char) => assemble(disassemble(char)) !== char)).toEqual([]);
  });

  it("글쇠로 바꿨다 되돌리면 그대로다", () => {
    expect(SYLLABLES.filter((char) => !/^[a-zQWERTOP]{2,5}$/.test(hangulToQwerty(char)))).toEqual([]);
    expect(SYLLABLES.filter((char) => qwertyToHangul(hangulToQwerty(char)) !== char)).toEqual([]);
  });

  it("다른 글자와 이어져 있어도 그대로다", () => {
    // 7,919는 11,172와 서로소라 모든 글자가 세 자리에 한 번씩 온다
    const words = SYLLABLES.map((char, i) => char + SYLLABLES[(i * 7919) % 11172]! + SYLLABLES[(i * 7919 * 7919) % 11172]!);
    expect(words.filter((word) => assemble(disassemble(word)) !== word)).toEqual([]);
    expect(words.filter((word) => qwertyToHangul(hangulToQwerty(word)) !== word)).toEqual([]);
  });

  it("유니코드가 나눈 것과 첫소리, 가운뎃소리, 받침의 순서가 같다", () => {
    const wrong = SYLLABLES.filter((char) => {
      const [lead = "", vowel = "", tail = ""] = char.normalize("NFD");
      const index = (lead.charCodeAt(0) - 0x1100) * 588 + (vowel.charCodeAt(0) - 0x1161) * 28 + (tail ? tail.charCodeAt(0) - 0x11a7 : 0);
      return join(split(char)) !== String.fromCharCode(0xac00 + index);
    });
    expect(wrong).toEqual([]);
  });
});

it("getChoseong은 첫소리만 남긴다", () => {
  expect(getChoseong("홍길동")).toBe("ㅎㄱㄷ");
  expect(getChoseong("꿀 Button 1개")).toBe("ㄲ Button 1ㄱ");
  expect(getChoseong("홍길동".normalize("NFD"))).toBe("ㅎㄱㄷ");
});

it("disassemble은 겹받침과 겹모음도 나눈다", () => {
  expect(disassemble("값 과외")).toBe("ㄱㅏㅂㅅ ㄱㅗㅏㅇㅗㅣ");
  expect(disassemble("꿨 ㄳ ㅘ a")).toBe("ㄲㅜㅓㅆ ㄱㅅ ㅗㅏ a");
});

describe("assemble", () => {
  it("입력기처럼 모은다", () => {
    expect(assemble("ㅎㅗㅇㄱㅣㄹㄷㅗㅇ")).toBe("홍길동");
    expect(assemble("ㄷㅏㄹㄱㅇㅣ")).toBe("닭이");
    expect(assemble("ㄷㅏㄹㄱㅣ")).toBe("달기");
    expect(assemble("ㄱㅏㄲㅏ ㄱㅏㄱㄱㅏ")).toBe("가까 각가");
    expect(assemble("ㅂㅜㅔㄹㄱ")).toBe("뷁");
  });
  it("겹낱자로 주어도 된다", () => {
    expect(assemble("ㄱㅘㄴ ㄷㅏㄺ")).toBe("관 닭");
    expect(assemble("ㄷㅏㄺㅏ")).toBe("달가");
  });
  it("모을 수 없는 낱자와 완성된 글자는 그대로 둔다", () => {
    expect(assemble("ㅋㅋㅋ ㅠㅠ 홍길ㄷ")).toBe("ㅋㅋㅋ ㅠㅠ 홍길ㄷ");
    expect(assemble("ㄱㅏㄸ ㄱㅏㅏ")).toBe("가ㄸ 가ㅏ");
    expect(assemble("")).toBe("");
  });
});

it("한/영을 잘못 놓고 친 글을 바꾼다", () => {
  expect(qwertyToHangul("dkssud")).toBe("안녕");
  expect(qwertyToHangul("Rnfeks")).toBe("꿀단");
  // 시프트를 눌러도 같은 글자가 나오는 글쇠
  expect(qwertyToHangul("Ghdrlfehd 2")).toBe("홍길동 2");
  expect(hangulToQwerty("안녕")).toBe("dkssud");
  expect(hangulToQwerty("ㅗ디ㅣㅐ")).toBe("hello");
  expect(hangulToQwerty("값 ㄳ 1")).toBe("rkqt rt 1");
});
