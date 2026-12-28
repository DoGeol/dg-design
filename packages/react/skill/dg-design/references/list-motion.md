<!-- 생성 파일 — packages/react/skill-src/list-motion.tsx에서 만든다. 직접 고치지 않는다. -->

# useListMotion

직접 만든 목록이나 칩 묶음에서 항목이 늘고 줄 때 움직임을 주는 훅. 지운 것은 옅어지고 나머지는 새 자리로 옮긴다.

## 언제 쓰나

- 사용자가 항목 하나를 지우거나 더하는 목록: 할 일, 첨부 파일, 고른 칩, 담은 상품.
- `List`와 `Sortable`은 훅 대신 `Root`에 `motion="auto"`를 준다. `MultiSelect`의 칩은 저절로 움직인다.

## 쓰지 말 때

- 치는 동안 바뀌는 검색 결과, 필터, 정렬. 계속 움직이면 읽을 수 없다.
- `DataTable`과 `Table`의 행. 읽고 있는 표는 움직이지 않는다.
- 다섯 개보다 많이 바뀌면 다른 목록이 온 것으로 보고 움직이지 않는다. 앱이 따로 막을 필요가 없다.

## 핵심 API

`useListMotion<요소 타입>()`은 ref를 돌려준다. 항목을 **직접** 담은 요소에 단다. 인자는 없다.

- 항목은 React `key`를 id로 준다. 순번을 주면 엉뚱한 항목이 사라진다.
- 상자는 비었을 때도 그려 둔다. 항목이 없을 때 상자까지 없애면 첫 항목이 움직이지 않는다.
- 이 요소에 다른 ref도 달려면 두 ref를 부르는 함수를 `useCallback`으로 고정한다. 렌더마다 새 함수를 주면 움직이지 않는다.
- 지운 항목의 복제본이 150ms 동안 상자 안에 남는다. 화면 낭독기와 포커스에서는 빠져 있다. 상자의 `:last-child`나 자식 수에 기대는 CSS와 코드는 그동안 어긋난다.
- 포커스는 옮기지 않는다. `Chip`은 다음 칩으로 옮기고, 직접 만든 항목은 앱이 옮긴다.
- 움직임 줄이기를 켠 사람에게는 옅어지는 것만 보인다.

## 예제

```tsx
import { Button } from "@dg-design/react/button";
import { Chip } from "@dg-design/react/chip";
import { useListMotion } from "@dg-design/react/list-motion";
import * as React from "react";

/** 칩 묶음 — 가운데를 빼면 뒤의 칩이 앞줄로 옮겨 간다 */
export function RemovableTags() {
  const [tags, setTags] = React.useState(["디자인", "개발", "기획", "마케팅"]);
  const motionRef = useListMotion<HTMLDivElement>();
  return (
    <div style={{ display: "grid", gap: "var(--dds-dimension-x3)", justifyItems: "start" }}>
      <div ref={motionRef} style={{ display: "flex", flexWrap: "wrap", gap: "var(--dds-dimension-x2)" }}>
        {tags.map((tag) => (
          <Chip key={tag} removeLabel={`${tag} 빼기`} onRemove={() => setTags(tags.filter((item) => item !== tag))}>
            {tag}
          </Chip>
        ))}
      </div>
      <Button size="small" intent="neutral" variant="weak" onClick={() => setTags(["디자인", "개발", "기획", "마케팅"])}>
        처음으로
      </Button>
    </div>
  );
}
```
