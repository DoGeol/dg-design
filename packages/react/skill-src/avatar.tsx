/**
 * @title Avatar
 * @summary 사람·프로젝트를 나타내는 원형 이미지. 이미지가 없거나 실패하면 Fallback이 대신 보인다.
 *
 * ## 언제 쓰나
 *
 * - 사용자·작성자·프로젝트를 이미지로 구분할 때(목록 행, 댓글, 헤더).
 * - 이미지가 없을 수 있으면 `Avatar.Fallback`에 이니셜을 둔다.
 * - 온라인 표시 등 작은 상태 점은 `Avatar.Badge`.
 * - 참여자 여럿을 겹쳐 보일 때는 `Avatar.Group` + `Avatar.Count`.
 *
 * ## 쓰지 말 때
 *
 * - 상태·분류 라벨 — `Badge`.
 * - 개수·읽지 않음 표시 — `NotificationBadge`(Avatar 위에 겹칠 수 있다).
 * - 일반 이미지·썸네일 — `<img>`를 직접 쓴다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Avatar.Root` | `size`(`xsmall` 20·`small`·`medium` 기본·`large`·`xlarge`) · `motion`(`none` 기본·`auto`) | `auto`면 새로 받은 이미지가 150ms 페이드인. 대량 목록은 기본값 유지 |
 * | `Avatar.Image` | `src` · `alt` | `<img>` 속성(`loading="lazy"` 포함). 로드되기 전과 실패 시 숨겨진다 |
 * | `Avatar.Fallback` | children | 이미지가 로드되면 숨겨진다. 이니셜·아이콘. 이니셜은 `xsmall`·`small`이면 한 글자, 그 이상은 두 글자까지(넘치면 양옆이 잘린다) |
 * | `Avatar.Badge` | children | 상태 점. 중심이 원의 오른쪽 아래 45도 지점에 온다. 모양·색·분리선은 직접 주고, 위치를 바꾸려면 `right`·`bottom`·`transform`을 덮어쓴다 |
 * | `Avatar.Group` | `aria-label` 또는 `aria-labelledby`(필수) | 직계 자식을 지름의 1/4씩 겹친다. 줄바꿈하지 않으므로 보일 수는 앱이 정한다 |
 * | `Avatar.Count` | `size` · children | `+12`처럼 앱이 만든 나머지 수. `size`는 옆 `Avatar.Root`와 같게 준다. 길면 알약으로 늘어난다 |
 *
 * `Image`·`Fallback`·`Badge`는 `Avatar.Root` 안에서만 쓴다(밖이면 에러).
 *
 * ## 묶음(Avatar.Group)
 *
 * - 한 묶음에는 한 크기만 쓴다. `div`나 링크로 감싼 아바타는 겹치지 않는다.
 * - 이니셜은 **한 글자만** 쓴다. 두 글자는 모든 크기에서 다음 원에 끝이 가려진다. `xsmall`·`small`은 한 글자도 끝이 조금 가려지므로 사진 위주일 때 쓴다.
 * - 묶음 안에서는 `Avatar.Badge`를 쓰지 않는다. 다음 원에 가려진다.
 * - 0명이면 묶음을 렌더하지 않는다. 명단 보기는 옆에 `Button`을 둔다.
 *
 * ## 접근성
 *
 * - 이름이 옆에 텍스트로 있으면 `alt=""`, 아바타만 단독이면 `alt`에 이름을 준다.
 * - Fallback 이니셜이 유일한 단서라면 Root에 `aria-label`(또는 `aria-labelledby`)을 준다. 그러면 Root가 `role="img"`가 되어
 *   전체가 이름 하나로 읽히고 안쪽의 `alt`·Badge 라벨은 읽히지 않는다. 상태도 이름에 넣는다(예: "이서준, 온라인").
 * - Group 이름에는 전체 인원을("참여자 15명"), Count에는 `aria-label="외 12명"`을 준다. 이름이 옆에 글로 다 있으면 Group에 `aria-hidden`을 준다.
 * - Badge의 의미(예: 온라인)는 색만으로 전달하지 말고 Root의 `aria-label`이나 인접 텍스트에 함께 둔다.
 */
import { Avatar } from "@dg-design/react/avatar";

/** 이미지 + 이니셜 fallback — 이미지가 없거나 실패해도 자리가 비지 않는다 */
export function WithFallback() {
  return (
    <Avatar.Root size="large" aria-label="김지원">
      <Avatar.Image src="/avatars/jiwon.png" alt="" />
      <Avatar.Fallback>김</Avatar.Fallback>
    </Avatar.Root>
  );
}

/** 크기 변형 */
export function Sizes() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--dds-dimension-x2)" }}>
      {(["xsmall", "small", "medium", "large", "xlarge"] as const).map((size) => (
        <Avatar.Root key={size} size={size}>
          <Avatar.Fallback>김</Avatar.Fallback>
        </Avatar.Root>
      ))}
    </div>
  );
}

/** 상태 점 — 분리선은 Avatar가 놓인 면의 색으로 준다 */
export function WithStatusBadge() {
  return (
    <Avatar.Root size="large" aria-label="이서준, 온라인">
      <Avatar.Fallback>이</Avatar.Fallback>
      <Avatar.Badge
        style={{
          width: 10,
          height: 10,
          borderRadius: "var(--dds-radius-r-full)",
          backgroundColor: "var(--dds-color-bg-positive-solid)",
          boxShadow: "0 0 0 2px var(--dds-color-bg-layer-default)",
        }}
      />
    </Avatar.Root>
  );
}

/** 겹친 묶음 — 보일 사람 수와 나머지 수는 앱이 계산한다 */
export function ParticipantGroup() {
  const people = [
    { id: "1", name: "김하늘" },
    { id: "2", name: "이서준" },
    { id: "3", name: "박지민" },
  ];
  const total = 15;
  const rest = total - people.length;
  return (
    <Avatar.Group aria-label={`참여자 ${total}명`}>
      {people.map((person) => (
        <Avatar.Root key={person.id} aria-label={person.name}>
          <Avatar.Fallback>{person.name[0]}</Avatar.Fallback>
        </Avatar.Root>
      ))}
      {rest > 0 ? <Avatar.Count aria-label={`외 ${rest}명`}>+{rest}</Avatar.Count> : null}
    </Avatar.Group>
  );
}
