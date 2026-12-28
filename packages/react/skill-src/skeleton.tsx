/**
 * @title Skeleton
 * @summary 콘텐츠가 올 자리를 같은 모양으로 미리 잡아 두는 로딩 자리표시자. 글자에 맞춘 줄, 금방 끝나면 보이지 않는 묶음까지.
 *
 * ## 언제 쓰나
 *
 * - 불러올 콘텐츠의 모양(목록 행, 카드, 프로필)을 알고 있어서 같은 크기로 자리를 잡을 때.
 * - 레이아웃이 흔들리지 않게 하고 싶을 때.
 *
 * ## 쓰지 말 때
 *
 * - 결과 모양을 모르는 짧은 대기 — `Spinner`.
 * - 진행률을 숫자로 알 때(업로드 등) — `Progress`.
 * - 영역 전체의 로딩 안내 문구가 필요하면 `StatePanel.Loading`.
 * - 표와 차트 — `DataTable`과 `@dg-design/chart`의 `loading`이 제 모양으로 자리를 그린다.
 *
 * ## 고르기
 *
 * | 부품 | 맡는 일 |
 * | --- | --- |
 * | `SkeletonGroup` | 불러오는 영역 하나. **보통 이것부터 쓴다.** 언제 보이고 어떻게 바뀔지를 정하고 화면 낭독기에 알린다 |
 * | `SkeletonText` | 글이 올 자리. 놓인 곳의 글자 크기와 줄 높이를 그대로 따른다 |
 * | `Skeleton` | 그 밖의 칸(사진, 아바타, 버튼). 크기는 `style`로 준다 |
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `SkeletonGroup` `loading` | `boolean` | 0.2초 안에 끝나면 자리를 보이지 않고, 한 번 보이면 적어도 0.4초는 있다 |
 * | `SkeletonGroup` `fallback` | `ReactNode` | 자리. 내용과 같은 배치에 `Skeleton`·`SkeletonText`를 넣는다 |
 * | `SkeletonGroup` `label` | `string`(필수) | 자리가 보일 때 화면 낭독기가 읽는 말 |
 * | `SkeletonGroup` `animation` | `wave`(기본) · `pulse` · `shimmer` | 묶음을 지나는 한 줄기 빛 · 함께 숨쉬기 · 칸마다 지나는 빛 |
 * | `SkeletonText` `lines` | `number`, 기본 1 | 둘 이상이면 마지막 줄이 짧다. 폭은 `style`의 `width` |
 * | `Skeleton` `radius` | `none` · `small` · `medium`(기본) · `full` | 아바타 자리는 `full` |
 *
 * - `SkeletonText`는 제목이나 문단 **안에** 넣는다. `<h3><SkeletonText /></h3>`이면 글이 와도 아래가 밀리지 않는다.
 * - 앱 전체의 움직임은 `<html data-dds-skeleton="pulse">`처럼 바깥 요소에 적는다. 표와 차트도 따른다. 안쪽에 적은 것이 이긴다.
 * - flex 줄에서 긴 내용 옆에 두는 원형 자리는 `flexShrink: 0`을 함께 줘야 타원으로 눌리지 않는다.
 *
 * ## 접근성
 *
 * - `SkeletonGroup`은 자리가 보일 때만 `label`을 읽는다. 금방 끝난 로딩은 읽지 않는다.
 * - 자리가 보이는 동안 `children`은 화면에 없다. 다시 불러올 때 안쪽의 입력값이나 포커스를 지켜야 하면 `loading`을 켜지 말고 내용을 그대로 둔다.
 * - 묶음 없이 `Skeleton`만 쓰면 `aria-hidden`이라 로딩을 알리지 못한다. 감싸는 영역에 `aria-busy="true"`와 안내 문구를 둔다.
 */
import { Skeleton, SkeletonGroup, SkeletonText } from "@dg-design/react/skeleton";

const row = { display: "flex", alignItems: "center", gap: "var(--dds-dimension-x3)" } as const;
const list = { display: "flex", flexDirection: "column", gap: "var(--dds-dimension-x3)" } as const;

/** 목록: 자리를 내용과 같은 배치로 만든다 */
export function MemberList({ members }: { members?: { id: number; name: string; team: string }[] }) {
  return (
    <SkeletonGroup
      loading={!members}
      label="구성원을 불러오는 중입니다"
      fallback={
        <div style={list}>
          {[1, 2, 3].map((id) => (
            <div key={id} style={row}>
              <Skeleton radius="full" style={{ width: 40, height: 40, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <strong><SkeletonText style={{ width: "30%" }} /></strong>
                <div><SkeletonText style={{ width: "50%" }} /></div>
              </div>
            </div>
          ))}
        </div>
      }
    >
      <div style={list}>
        {members?.map((member) => (
          <div key={member.id} style={row}>
            <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--dds-color-bg-brand-weak)" }} />
            <div style={{ flex: 1 }}>
              <strong>{member.name}</strong>
              <div>{member.team}</div>
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

/** 글: 제목과 문단 안에 넣으면 글자 크기를 따라간다 */
export function ArticlePlaceholder() {
  return (
    <div aria-busy="true">
      <Skeleton style={{ width: "100%", height: 120 }} />
      <h3><SkeletonText style={{ width: "60%" }} /></h3>
      <p><SkeletonText lines={3} /></p>
    </div>
  );
}
