import * as React from "react";
import { createPortal } from "react-dom";

import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";


/**
 * 닫힌 목록의 옵션을 문서에 붙이지 않은 조각에 그린다. 컴포넌트로 감싼 옵션은 그려 봐야 이름을 알 수 있어,
 * 고른 값의 이름을 모르는 동안만 쓴다. 등록되면 이름을 알게 되어 스스로 사라진다.
 */
export function OptionProbe({ children }: { children: React.ReactNode }) {
  // 조각은 서버에 없다. 첫 렌더부터 만들면 hydration이 어긋난다.
  const [host, setHost] = React.useState<DocumentFragment | null>(null);
  useIsomorphicLayoutEffect(() => setHost(document.createDocumentFragment()), []);
  return host ? createPortal(children, host) : null;
}
