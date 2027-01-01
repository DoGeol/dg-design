import { describe, expect, it } from "vitest";

import { hasBatchim, josa, pickJosa, type JosaPair } from "./josa";

describe("josa", () => {
  it.each<[string, JosaPair, string]>([
    ["회원", "을/를", "회원을"],
    ["문의", "을/를", "문의를"],
    ["파일", "이/가", "파일이"],
    ["주문", "은/는", "주문은"],
    ["사과", "과/와", "사과와"],
    ["책", "이나/나", "책이나"],
    ["의자", "이란/란", "의자란"],
    ["길동", "아/야", "길동아"],
    ["민수", "이랑/랑", "민수랑"],
    ["학생", "이에요/예요", "학생이에요"],
    ["의사", "이에요/예요", "의사예요"],
    ["", "을/를", "를"],
  ])("%s + %s", (word, pair, expected) => expect(josa(word, pair)).toBe(expected));

  it("으로/로는 ㄹ 받침 뒤에서 로다", () => {
    expect(["서울", "골드", "플래티넘", "부엌"].map((word) => pickJosa(word, "으로/로"))).toEqual(["로", "로", "으로", "으로"]);
    expect(pickJosa("서울", "으로부터/로부터")).toBe("로부터");
    expect(pickJosa("서울", "을/를")).toBe("을");
  });

  it("숫자는 읽는 소리로 정한다", () => {
    // 영 일 이 삼 사 오 육 칠 팔 구
    expect([..."0123456789"].map((digit) => pickJosa(digit, "을/를")).join("")).toBe("을을를을를를을을을를");
    expect([..."0123456789"].map((digit) => pickJosa(digit, "으로/로")).join(" ")).toBe("으로 로 로 으로 로 로 으로 로 로 로");
    // 십 백 천 만 억 조 경 해
    expect([1, 2, 3, 4, 8, 12, 16, 20].map((zeros) => pickJosa(`1${"0".repeat(zeros)}`, "을/를")).join("")).toBe("을을을을을를을를");
    expect(josa("1,000", "으로/로")).toBe("1,000으로");
    expect(josa("1.0", "으로/로")).toBe("1.0으로");
    expect(josa("3.1", "으로/로")).toBe("3.1로");
  });

  it("소괄호 안은 건너뛰고 그 앞의 말에 맞춘다", () => {
    expect(josa("사과(국산)", "을/를")).toBe("사과(국산)를");
    expect(josa("귤 (제주)", "을/를")).toBe("귤 (제주)을");
    expect(josa("“귤(제주)”", "을/를")).toBe("“귤(제주)”을");
    expect(josa("(주)", "은/는")).toBe("(주)는");
  });

  it("닫는 따옴표와 괄호, 문장 부호는 건너뛴다", () => {
    expect(['"사과"', "'귤'", "‘귤’", "『토지』", "《광장》", "[공지]", "정말?", "귤 "].map((word) => pickJosa(word, "을/를")).join("")).toBe(
      "를을을를을를을을",
    );
  });

  it("영어는 읽는 소리를 어림한다", () => {
    const closed = "button item email file table Google phone game Chrome online click Slack app chat internet commit GitHub.com LG전자팀 URL HTML CRM VPN VR x1 n";
    const open = "user note list report task cloud blog React Figma Notion2 iOS API PDF FAQ PC USB Next.js me 100%";
    expect(closed.split(" ").filter((word) => !hasBatchim(word))).toEqual([]);
    expect(open.split(" ").filter((word) => hasBatchim(word))).toEqual([]);
    expect(["email", "URL", "VR", "button"].map((word) => josa(word, "으로/로"))).toEqual(["email로", "URL로", "VR로", "button으로"]);
  });

  it("낱자는 이름으로, 읽는 법을 모르는 글자는 받침 없이", () => {
    expect(["ㄱ", "ㄹ", "ㅏ", "漢", "★", "👍"].map((word) => pickJosa(word, "으로/로"))).toEqual(["으로", "로", "로", "로", "로", "로"]);
    expect(josa("귤".normalize("NFD"), "을/를")).toBe(`${"귤".normalize("NFD")}을`);
  });
});

it("hasBatchim은 모든 글자에서 유니코드의 받침과 같다", () => {
  for (let code = 0xac00; code <= 0xd7a3; code++) {
    const char = String.fromCharCode(code);
    if (hasBatchim(char) !== (char.normalize("NFD").length === 3)) throw new Error(char);
  }
});
