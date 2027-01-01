import { describe, expect, it } from "vitest";

import { romanize } from "./romanize";

/** `낱말 표기`를 쉼표로 이은 글. 예는 모두 국어의 로마자 표기법에 실린 것이고, 고유 명사의 첫 글자도 소문자로 적었다. */
const check = (examples: string) => {
  const pairs = examples.split(",").map((pair) => pair.trim().split(" ") as [string, string]);
  expect(pairs.map(([word]) => `${word} ${romanize(word)}`)).toEqual(pairs.map((pair) => pair.join(" ")));
};

describe("로마자 표기법 제2장 표기 일람", () => {
  it("제1항: 모음", () => {
    expect([..."아어오우으이애에외위"].map(romanize)).toEqual(["a", "eo", "o", "u", "eu", "i", "ae", "e", "oe", "wi"]);
    expect([..."야여요유얘예와왜워웨의"].map(romanize)).toEqual(["ya", "yeo", "yo", "yu", "yae", "ye", "wa", "wae", "wo", "we", "ui"]);
  });
  it("제1항 붙임 1: ㅢ는 ㅣ로 소리 나도 ui로 적는다", () => check("광희문 gwanghuimun"));
  it("제2항: 자음", () =>
    expect([..."가까카다따타바빠파자짜차사싸하나마라"].map(romanize).join(" ")).toBe(
      "ga kka ka da tta ta ba ppa pa ja jja cha sa ssa ha na ma ra",
    ));
  it("제2항 붙임 1: ㄱ ㄷ ㅂ", () =>
    check("구미 gumi, 영동 yeongdong, 백암 baegam, 옥천 okcheon, 합덕 hapdeok, 호법 hobeop, 월곶 wolgot, 벚꽃 beotkkot, 한밭 hanbat"));
  it("제2항 붙임 2: ㄹ", () => check("구리 guri, 설악 seorak, 칠곡 chilgok, 임실 imsil, 울릉 ulleung, 대관령 daegwallyeong"));
});

describe("로마자 표기법 제3장 표기상의 유의점", () => {
  it("제1항 1: 자음 사이의 동화", () =>
    check("백마 baengma, 신문로 sinmunno, 종로 jongno, 왕십리 wangsimni, 별내 byeollae, 신라 silla"));
  it("제1항 2: ㄴ이 덧나는 경우", () => check("학여울 hangnyeoul"));
  it("제1항 3: 구개음화", () => check("해돋이 haedoji, 같이 gachi, 굳히다 guchida"));
  it("제1항 4: ㅎ과 합한 거센소리", () => check("좋고 joko, 놓다 nota, 잡혀 japyeo, 낳지 nachi"));
  it("제1항 4 다만: 체언의 ㄱ ㄷ ㅂ 뒤에서는 ㅎ을 밝혀 적는다", () => check("묵호 mukho, 집현전 jiphyeonjeon"));
  it("제1항 붙임: 된소리되기는 적지 않는다", () =>
    check("압구정 apgujeong, 낙동강 nakdonggang, 죽변 jukbyeon, 낙성대 nakseongdae, 합정 hapjeong, 팔당 paldang, 샛별 saetbyeol, 울산 ulsan"));
  it("제3항: 첫 글자를 대문자로 적는 일은 부르는 쪽이 한다", () => check("부산 busan, 세종 sejong"));
  it("제4항 (1): 이름은 글자마다 따로 적으면 음운 변화가 들어가지 않는다", () => {
    expect([..."복남"].map(romanize).join("")).toBe("boknam");
    expect([..."빛나"].map(romanize).join("-")).toBe("bit-na");
    expect(romanize("용하")).toBe("yongha");
  });
  it("제6항: 자연 지물명, 문화재명, 인공 축조물명", () =>
    check(
      `남산 namsan, 속리산 songnisan, 금강 geumgang, 독도 dokdo, 경복궁 gyeongbokgung, 무량수전 muryangsujeon, 연화교 yeonhwagyo,
       극락전 geungnakjeon, 안압지 anapji, 남한산성 namhansanseong, 화랑대 hwarangdae, 불국사 bulguksa, 현충사 hyeonchungsa,
       독립문 dongnimmun, 오죽헌 ojukheon, 촉석루 chokseongnu, 종묘 jongmyo, 다보탑 dabotap`.replace(/\n/g, ""),
    ));
});

describe("규정 밖의 성질", () => {
  it("된소리로 나는 ㅅ도 s로 적고, 용언의 변화는 소리대로 적는다", () =>
    check("값이 gapsi, 없어 eopseo, 많소 manso, 먹히다 meokida, 밝히다 balkida, 못하다 motada, 좋아 joa, 가져 gajeo"));
  it("한글이 아닌 글자와 띄어쓰기는 그대로 둔다", () => {
    expect(romanize("서울 라면 2호점 Lr")).toBe("seoul ramyeon 2hojeom Lr");
    expect(romanize("")).toBe("");
  });
  it("소리 나는 대로 적은 한글을 주면 그대로 옮긴다", () => check("알략 allyak, 항녀울 hangnyeoul"));
  it("모든 글자가 로마자로만 나온다", () => {
    for (let code = 0xac00; code <= 0xd7a3; code++) {
      const char = String.fromCharCode(code);
      const letters = romanize(`${char}한${char}이${char}`);
      if (!/^[a-z]+$/.test(letters)) throw new Error(`${char} ${letters}`);
    }
  });
});
