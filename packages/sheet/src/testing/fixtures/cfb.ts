/** OLE 묶음(CFB)의 최소 꼴: 머리글, FAT 구역, 디렉터리 구역. 스트림은 모두 비어 있다. */
export function cfbFixture(streams: string[]): Uint8Array<ArrayBuffer> {
  const [FREE, END, FAT] = [0xffffffff, 0xfffffffe, 0xfffffffd];
  const buf = Buffer.alloc(512 * 3);
  buf.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  [0x3e, 3, 0xfffe, 9, 6].forEach((n, i) => buf.writeUInt16LE(n, 24 + i * 2));
  // FAT 구역 수, 첫 디렉터리 구역, 거래 번호, 작은 스트림 기준, 작은 FAT 시작·수, DIFAT 시작·수, DIFAT[0]
  [1, 1, 0, 4096, END, 0, END, 0, 0].forEach((n, i) => buf.writeUInt32LE(n, 44 + i * 4));
  buf.fill(0xff, 80, 512);
  [FAT, END].forEach((n, i) => buf.writeUInt32LE(n, 512 + i * 4));
  buf.fill(0xff, 520, 1024);
  ["Root Entry", ...streams].forEach((name, i) => {
    const at = 1024 + i * 128;
    buf.write(name, at, "utf16le");
    buf.writeUInt16LE(name.length * 2 + 2, at + 64);
    buf[at + 66] = i ? 2 : 5;
    buf[at + 67] = 1;
    // 형제(왼쪽·오른쪽)와 자식. 뿌리 아래에 오른쪽으로 한 줄로 잇는다.
    [FREE, i && i < streams.length ? i + 1 : FREE, i ? FREE : 1].forEach((n, k) => buf.writeUInt32LE(n, at + 68 + k * 4));
    buf.writeUInt32LE(END, at + 116);
  });
  return new Uint8Array(buf);
}
