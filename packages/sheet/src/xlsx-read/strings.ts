import type { Workbook } from "../model/types";
import { addString } from "../model/workbook";
import { decodeUtf8, decodeXString, readText } from "../xml/decode";
import { textElement } from "../xml/encode";
import { CLOSE, OPEN, TEXT, type XmlScanner, type XmlToken } from "../xml/scan";
import type { ZipEntry } from "../zip/zip-read";
import { type Source, corrupt, scanPart, tooLarge } from "./package";

/** 우리가 쓰는 파일에는 원본의 접두사 선언이 없다. 남기면 받은 파일이 깨진다. */
function withoutPrefix(raw: string): string {
  if (!raw.includes(":")) return raw;
  return raw
    .replace(/^(<\/?)[^\s/>:]+:/, "$1")
    .replace(/\s(?!xml:)[^\s=:"']+:[^\s=:"']+\s*=\s*(?:"[^"]*"|'[^']*')/g, "");
}

/** `<si>`나 `<is>` 하나의 안쪽을 모은다. */
export class StringItem {
  private text = "";
  /** 리치 텍스트의 안쪽 원문. 평문이면 null. */
  private raw: string | null = null;
  private inText = false;
  /** 발음 표기(`<rPh>`)의 깊이. 밖이면 0. 발음은 화면 글자가 아니다. */
  private phonetic = 0;

  /** `depth`는 바로 안쪽 요소의 깊이다. 더 깊은 `<r>`은 리치 텍스트가 아니다. */
  constructor(private readonly depth: number) {}

  /** 안쪽 토큰을 차례로 넣는다. */
  token(x: XmlScanner, token: XmlToken): void {
    if (token === OPEN) {
      // `<t>`에는 글자만 든다. 받아 주면 글자를 잃거나 짝이 맞지 않는 원문이 남는다.
      if (this.inText) throw corrupt("string-item");
      if (x.is("rPh")) this.phonetic = x.depth;
      else if (x.is("t")) this.inText = !this.phonetic;
      else if (x.is("r") && x.depth === this.depth) this.raw ??= this.text && textElement(decodeXString(this.text));
    }
    if (this.raw !== null) {
      const raw = decodeUtf8(x.buf.subarray(x.rawStart, x.rawEnd));
      this.raw += token === TEXT ? raw : withoutPrefix(raw);
    }
    if (token === TEXT) {
      if (this.inText) this.text += readText(x);
    } else if (token === CLOSE) {
      this.inText = false;
      if (x.depth === this.phonetic) this.phonetic = 0;
    }
  }

  /** 모은 것을 문자열 표에 덧붙이고 번호를 준다. 다음 것을 받을 준비도 한다. */
  store(workbook: Workbook): number {
    // 글자는 칸보다 많을 수 없다. 작은 파일이 빈 글자 수천만 개로 메모리를 채우지 못하게.
    if (workbook.strings.length >= workbook.limits.maxCells) throw tooLarge("cells");
    const id = addString(workbook, decodeXString(this.text));
    if (this.raw !== null) workbook.richStrings.set(id, this.raw);
    this.text = "";
    this.raw = null;
    return id;
  }
}

/** sharedStrings.xml → 문자열 표. 칸이 가리키는 번호는 파일의 차례 그대로다. */
export async function readStrings(source: Source, entry: ZipEntry, workbook: Workbook): Promise<void> {
  const item = new StringItem(3);
  let inside = false;
  await scanPart(source, entry, "sst", (x, token) => {
    if (x.depth > 2) {
      if (inside) item.token(x, token);
    } else if (x.depth === 2 && token === OPEN) inside = x.is("si");
    else if (x.depth === 2 && token === CLOSE && inside) item.store(workbook);
  });
}
