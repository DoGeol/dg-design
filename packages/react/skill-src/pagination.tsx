/**
 * @title Pagination
 * @summary 페이지 이동 링크 묶음. 현재 쪽 표시와 이전/다음/생략 부품만 제공하고 계산은 앱이 한다.
 *
 * ## 언제 쓰나
 *
 * - 결과가 쪽으로 나뉜 목록·표 아래의 페이지 이동(URL이 바뀌는 이동).
 * - 라우터를 쓰면 `Pagination.Link`·`Previous`·`Next`의 `asChild`로 라우터 Link에 모양만 입힌다.
 * - URL 없이 상태로 쪽을 바꾸면 `asChild`에 `<button type="button">`을 넣는다. `href` 없이 `onClick`만 주면 키보드로 누를 수 없다.
 *
 * ## 쓰지 말 때
 *
 * - 쪽 번호가 없는 "더 보기"/무한 스크롤은 `Button`.
 * - 상위 경로 안내는 `Breadcrumb`, 화면 내 전환은 `Tabs`.
 * - 쪽 수 계산, 생략(...) 위치 결정은 컴포넌트가 하지 않는다 — Item을 몇 개 나열할지는 앱이 정한다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Pagination.Root` | `nav` 속성 · `size`(`xsmall` · `small` · `medium` 기본) | `aria-label="페이지네이션"` 기본. `size`는 Button 같은 이름 크기(28·36·40), 모바일 밀도에서는 모두 44 이상 |
 * | `Pagination.List` · `Pagination.Item` | `ul` · `li` | |
 * | `Pagination.Link` | `isActive` · `asChild` · `href` | `isActive`면 `aria-current="page"`와 활성 외관 |
 * | `Pagination.Previous` · `Pagination.Next` | `label`(기본 "이전 페이지"/"다음 페이지") · `disabled` · `asChild` | `disabled`면 `href`가 빠지고 `aria-disabled`가 붙는다. `asChild`면 자식의 `href`는 남고 누름만 막는다. 자식이 비어 있으면 기본 화살표가 들어간다 |
 * | `Pagination.Ellipsis` | `label`(기본 "더 많은 페이지") | 생략 표시. 스크린 리더용 텍스트 |
 *
 * ## 좁은 화면
 *
 * - 모바일에서는 칸마다 44px라 390px 화면 한 줄에 7칸까지 들어간다. 넘치면 목록이 두 줄로 접힌다.
 * - 한 줄로 두려면 앱이 칸을 줄인다 — 이전 · 1 · … · 현재 · … · 마지막 · 다음(7칸), 또는 이전 · 현재/전체 · 다음.
 *
 * ## 접근성
 *
 * - 현재 쪽 링크에 `isActive`로 `aria-current="page"`를 준다.
 * - 첫/마지막 쪽에서는 Previous/Next를 `disabled`로 두고 숨기지 않는다 — 위치가 흔들리지 않는다.
 * - 앱 언어가 한국어가 아니면 `label`을 교체하고, 한 화면에 Pagination이 둘이면 Root의 `aria-label`로 구분한다.
 */
import { Pagination } from "@dg-design/react/pagination";
import * as React from "react";

/** 처음 쪽 — Previous는 disabled */
export function FirstPage() {
  return (
    <Pagination.Root>
      <Pagination.List>
        <Pagination.Item>
          <Pagination.Previous disabled />
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href="?page=1" isActive>
            1
          </Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href="?page=2">2</Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href="?page=3">3</Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Next href="?page=2" />
        </Pagination.Item>
      </Pagination.List>
    </Pagination.Root>
  );
}

/** 가운데 쪽 — 생략 표시를 앱이 계산해 넣는다 */
export function WithEllipsis({ page = 5, last = 12 }: { page?: number; last?: number }) {
  const href = (n: number) => `?page=${n}`;
  return (
    <Pagination.Root aria-label="문서 목록 페이지네이션">
      <Pagination.List>
        <Pagination.Item>
          <Pagination.Previous href={href(page - 1)} />
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href={href(1)}>1</Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Ellipsis />
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href={href(page)} isActive>
            {page}
          </Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Ellipsis />
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link href={href(last)}>{last}</Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Next href={href(page + 1)} />
        </Pagination.Item>
      </Pagination.List>
    </Pagination.Root>
  );
}

/** 라우터 Link에 모양만 입히기 — 여기서는 <a>로 대신 보인다 */
export function WithAsChild() {
  return (
    <Pagination.Root>
      <Pagination.List>
        <Pagination.Item>
          <Pagination.Previous asChild disabled>
            <a href="/docs?page=1" />
          </Pagination.Previous>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link asChild isActive>
            <a href="/docs?page=1">1</a>
          </Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Link asChild>
            <a href="/docs?page=2">2</a>
          </Pagination.Link>
        </Pagination.Item>
        <Pagination.Item>
          <Pagination.Next asChild>
            <a href="/docs?page=2" />
          </Pagination.Next>
        </Pagination.Item>
      </Pagination.List>
    </Pagination.Root>
  );
}

/** URL 없이 상태로 쪽 바꾸기 — button을 끼워 키보드로도 눌린다 */
export function WithButtons({ last = 3 }: { last?: number }) {
  const [page, setPage] = React.useState(1);
  return (
    <Pagination.Root aria-label="검색 결과 페이지네이션">
      <Pagination.List>
        <Pagination.Item>
          <Pagination.Previous asChild disabled={page === 1}>
            <button type="button" onClick={() => setPage(page - 1)} />
          </Pagination.Previous>
        </Pagination.Item>
        {Array.from({ length: last }, (_, index) => index + 1).map((n) => (
          <Pagination.Item key={n}>
            <Pagination.Link asChild isActive={n === page}>
              <button type="button" onClick={() => setPage(n)}>
                {n}
              </button>
            </Pagination.Link>
          </Pagination.Item>
        ))}
        <Pagination.Item>
          <Pagination.Next asChild disabled={page === last}>
            <button type="button" onClick={() => setPage(page + 1)} />
          </Pagination.Next>
        </Pagination.Item>
      </Pagination.List>
    </Pagination.Root>
  );
}
