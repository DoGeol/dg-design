/** 깨졌거나 받지 않는 XML. 파일 읽기는 이것을 `corrupt`로 바꾼다. */
export class XmlError extends Error {
  override name = "XmlError";
}

export const OPEN = 1;
export const CLOSE = 2;
export const TEXT = 3;
/** 0은 "조각을 더 넣어라"다. */
export type XmlToken = 0 | typeof OPEN | typeof CLOSE | typeof TEXT;

// 끊긴 토큰은 조각이 올 때마다 처음부터 다시 훑는다. 끝나지 않는 토큰이 시간과 메모리를 먹지 못하게 막는다.
// shortcut: 글자 하나가 1MB를 넘으면 깨진 파일로 본다. 칸 글자 32,767자를 모두 `&#x…;`로 적어도 300KB쯤이다.
// 더 긴 글자를 읽을 일이 생기면 훑던 자리를 기억하게 바꾼다.
const MAX_TOKEN = 1 << 20;

// 닫지 않은 태그만 이어지면 깊이마다 자리를 쓴다. 진짜 파일은 수십 겹이다.
const MAX_DEPTH = 256;

const CDATA = "<![CDATA[";

const isSpace = (c: number | undefined) => c === 32 || c === 10 || c === 13 || c === 9;

function same(b: Uint8Array, start: number, end: number, name: string): boolean {
  if (end - start !== name.length) return false;
  for (let i = 0; i < name.length; i++) if (b[start + i] !== name.charCodeAt(i)) return false;
  return true;
}

/**
 * XML 바이트 훑개.
 *
 *     for (조각) { x.push(조각); for (let t; (t = x.next()); ) { … } }
 *     x.finish();
 *
 * - 이름은 접두사를 뗀 것이다. `<a/>`는 OPEN 다음에 CLOSE로 온다.
 * - 글자는 다음 태그까지 한 번에 온다. 주석이나 CDATA가 끼면 나뉘므로 받는 쪽이 CLOSE까지 이어 붙인다.
 * - 구간은 `buf`의 바이트 자리이고 다음 `push`까지만 맞다.
 */
export class XmlScanner {
  buf: Uint8Array<ArrayBuffer> = new Uint8Array(1);
  /** 태그면 이름, 글자면 내용 */
  start = 0;
  end = 0;
  /** 토큰의 원문. `<a/>`의 CLOSE는 빈 구간이다 */
  rawStart = 0;
  rawEnd = 0;
  /** `seekAttr`가 찾은 속성 값 */
  valueStart = 0;
  valueEnd = 0;
  /** 요소의 깊이. 뿌리가 1이고 OPEN과 그 CLOSE가 같다. 글자는 품은 요소의 깊이다 */
  depth = 0;
  /** 글자가 CDATA다(엔티티를 풀지 않는다) */
  cdata = false;

  private pos = 0;
  private len = 0;
  private attrs: number[] = []; // 속성마다 이름 시작·끝, 값 시작·끝. 넷씩 다시 쓴다
  private attrsLen = 0;
  private names: number[] = []; // 깊이마다 여는 태그 이름의 해시. 닫는 태그와 짝을 맞춘다
  private selfClosing = false;
  private leaving = false; // 앞 토큰이 CLOSE였다. 깊이는 다음 토큰에서 줄인다
  private rootSeen = false;

  /** 조각을 복사해 둔다. `next()`가 0을 준 뒤에만 부른다. */
  push(chunk: Uint8Array): void {
    const rest = this.len - this.pos;
    const len = rest + chunk.length;
    if (len < this.buf.length) this.buf.copyWithin(0, this.pos, this.len);
    else {
      const grown = new Uint8Array(len + 4096);
      grown.set(this.buf.subarray(this.pos, this.len));
      this.buf = grown;
    }
    this.buf.set(chunk, rest);
    this.buf[len] = 0; // 끝 표시. XML에는 0이 없어 안쪽 루프가 길이를 따로 보지 않아도 된다
    this.pos = 0;
    this.len = len;
  }

  next(): XmlToken {
    if (this.leaving) {
      this.leaving = false;
      this.depth--;
    }
    if (this.selfClosing) {
      this.selfClosing = false;
      this.leaving = true;
      this.rawStart = this.rawEnd;
      return CLOSE;
    }
    const b = this.buf;
    for (;;) {
      let i = this.pos;
      if (this.depth === 0) {
        // 뿌리 밖에는 빈칸과 BOM(EF BB BF)만 온다
        while (isSpace(b[i]) || b[i] === 0xef || b[i] === 0xbb || b[i] === 0xbf) i++;
        this.pos = i;
        if (b[i] !== 60) return this.more(i);
      }
      if (b[i] !== 60) {
        while (b[i] !== 60 && b[i] !== 0) i++;
        return b[i] === 0 ? this.more(i) : this.text(this.pos, i, i, false);
      }
      const c = b[i + 1];
      if (c !== 33 && c !== 63) return this.tag(i + 1);

      if (c === 33 && b[i + 2] !== 45) {
        // <!DOCTYPE도 여기서 끊긴다. 엔티티를 정의할 길이 없으니 엔티티 폭탄도 없다
        for (let k = 2; k < CDATA.length; k++) if (b[i + k] !== CDATA.charCodeAt(k)) return this.more(i + k);
        if (this.depth === 0) throw new XmlError("CDATA outside the root element");
        const gt = this.find(i + CDATA.length, 93, 2);
        return gt < 0 ? this.more(this.len) : this.text(i + CDATA.length, gt - 2, gt + 1, true);
      }
      if (c === 33 && b[i + 3] !== 45) return this.more(i + 3);
      const gt = c === 33 ? this.find(i + 4, 45, 2) : this.find(i + 2, 63, 1);
      if (gt < 0) return this.more(this.len);
      this.take(gt + 1);
    }
  }

  /** 다 넣고 다 꺼낸 뒤에 부른다. 도중에 끊긴 문서면 던진다. */
  finish(): void {
    if (this.pos < this.len || this.depth > 0 || !this.rootSeen) throw new XmlError("Unexpected end of XML");
  }

  /** 태그 이름이 같은가 */
  is(name: string): boolean {
    return same(this.buf, this.start, this.end, name);
  }

  /** OPEN의 속성을 찾아 `valueStart`·`valueEnd`에 둔다. 접두사는 떼고 찾는다(`r:id` → `id`). `xmlns:r`만 그대로다. */
  seekAttr(name: string): boolean {
    const a = this.attrs;
    for (let i = 0; i < this.attrsLen; i += 4) {
      if (!same(this.buf, a[i]!, a[i + 1]!, name)) continue;
      this.valueStart = a[i + 2]!;
      this.valueEnd = a[i + 3]!;
      return true;
    }
    return false;
  }

  /** OPEN의 속성을 차례로 본다. */
  eachAttr(visit: (nameStart: number, nameEnd: number, valueStart: number, valueEnd: number) => void): void {
    const a = this.attrs;
    for (let i = 0; i < this.attrsLen; i += 4) visit(a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!);
  }

  private tag(at: number): XmlToken {
    const b = this.buf;
    let i = at;
    const closing = b[i] === 47;
    if (closing) i++;

    let name = i;
    let hash = 0;
    let c = b[i]!;
    for (; c > 32 && c !== 62 && c !== 47; c = b[++i]!) {
      hash = (hash * 31 + c) | 0;
      if (c === 58) name = i + 1;
    }
    if (i === name) return this.more(i);
    const nameEnd = i;

    const a = this.attrs;
    let n = 0;
    let slash = false;
    for (;;) {
      while (isSpace(c)) c = b[++i]!;
      if (c === 62) break;
      if (c === 47 && !closing) {
        if (b[++i] !== 62) return this.more(i);
        slash = true;
        break;
      }
      const first = i;
      let attr = i;
      for (; c > 32 && c !== 61 && c !== 62 && c !== 47; c = b[++i]!) if (c === 58) attr = i + 1;
      // 떼면 `xmlns:r`과 `r`을 가리지 못한다
      if (attr > first && same(b, first, attr, "xmlns:")) attr = first;
      const attrEnd = i;
      while (isSpace(c)) c = b[++i]!;
      if (c !== 61 || attr === attrEnd) return this.more(i);
      do c = b[++i]!;
      while (isSpace(c));
      if (c !== 34 && c !== 39) return this.more(i);
      const quote = c;
      const value = ++i;
      for (c = b[i]!; c !== quote; c = b[++i]!) if (c === 0 || c === 60) return this.more(i);
      a[n++] = attr;
      a[n++] = attrEnd;
      a[n++] = value;
      a[n++] = i;
      c = b[++i]!;
    }

    this.take(i + 1);
    this.start = name;
    this.end = nameEnd;
    this.attrsLen = n;
    if (closing) {
      if (this.depth === 0 || this.names[this.depth] !== hash) throw new XmlError("Mismatched closing tag");
      this.leaving = true;
      return CLOSE;
    }
    if (this.depth === 0) {
      if (this.rootSeen) throw new XmlError("More than one root element");
      this.rootSeen = true;
    }
    if (this.depth === MAX_DEPTH) throw new XmlError("XML is nested too deeply");
    this.names[++this.depth] = hash;
    this.selfClosing = slash;
    return OPEN;
  }

  private text(start: number, end: number, next: number, cdata: boolean): XmlToken {
    this.take(next);
    this.start = start;
    this.end = end;
    this.cdata = cdata;
    return TEXT;
  }

  /** `mark`가 `count`번 앞선 `>`의 자리. 없으면 -1 */
  private find(from: number, mark: number, count: number): number {
    const b = this.buf;
    for (let i = b.indexOf(62, from); i >= 0 && i < this.len; i = b.indexOf(62, i + 1)) {
      if (i - count >= from && b[i - 1] === mark && b[i - count] === mark) return i;
    }
    return -1;
  }

  private take(next: number): void {
    if (next - this.pos > MAX_TOKEN) throw new XmlError("XML token is too long");
    this.rawStart = this.pos;
    this.rawEnd = this.pos = next;
  }

  /** `at`은 더 읽지 못한 자리다. 조각의 끝이면 기다리고, 아니면 형식이 틀린 것이다. */
  private more(at: number): 0 {
    if (at < this.len) throw new XmlError("Malformed XML");
    if (at - this.pos > MAX_TOKEN) throw new XmlError("XML token is too long");
    return 0;
  }
}
