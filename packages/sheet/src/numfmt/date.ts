export interface SerialDate {
  year: number;
  /** 1~12 */
  month: number;
  day: number;
  /** 0 = 일요일 */
  weekday: number;
  hour: number;
  minute: number;
  second: number;
  /** 초의 소수 부분. secondDigits = 2이고 0.25초이면 25 */
  fraction: number;
  /** 경과 시간([h] [m] [s])에 쓰는 초 전체 */
  totalSeconds: number;
}

const DAY_MS = 86_400_000;

/** 일련번호를 달력으로 푼다. 초(소수 secondDigits자리)에서 반올림한다. 음수이거나 9999년을 넘으면 null. */
export function serialToDate(serial: number, date1904: boolean, secondDigits = 0): SerialDate | null {
  const scale = 10 ** secondDigits;
  const ticks = Math.round(serial * 86_400 * scale);
  const totalSeconds = Math.floor(ticks / scale);
  const days = Math.floor(totalSeconds / 86_400);
  if (!(serial >= 0) || days > (date1904 ? 2_957_003 : 2_958_465)) return null;

  const date = new Date(
    date1904 ? Date.UTC(1904, 0, 1 + days) : Date.UTC(1899, 11, (days < 60 ? 31 : 30) + days),
  );
  let [year, month, day] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
  // Excel은 1900년을 윤년으로 센다. 60은 달력에 없는 2월 29일이고, 0은 1월 0일로 보인다.
  if (!date1904 && days === 60) [month, day] = [2, 29];
  if (!date1904 && days === 0) [year, month, day] = [1900, 1, 0];

  return {
    year,
    month,
    day,
    // 1900년 2월까지의 요일은 실제 달력과 하루 어긋난다. 이것도 Excel과 같다.
    weekday: (days + (date1904 ? 5 : 6)) % 7,
    hour: Math.floor(totalSeconds / 3600) % 24,
    minute: Math.floor(totalSeconds / 60) % 60,
    second: totalSeconds % 60,
    fraction: ticks % scale,
    totalSeconds,
  };
}

/** 달력의 날을 일련번호로 바꾼다. 없는 날(2월 30일)이나 나타낼 수 없는 해이면 null. */
export function dateToSerial(year: number, month: number, day: number, date1904: boolean): number | null {
  const days = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / DAY_MS);
  let serial = date1904 ? days - 1462 : days;
  // 1900년 3월 1일(61)보다 앞은 없는 2월 29일만큼 하나씩 당겨진다. 2월 29일을 넣으면 days가 61이다.
  if (!date1904 && (days < 61 || (year === 1900 && month === 2))) serial -= 1;
  const back = serialToDate(serial, date1904);
  return back?.year === year && back.month === month && back.day === day ? serial : null;
}
