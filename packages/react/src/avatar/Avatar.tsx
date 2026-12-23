import "./avatar.css";

import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { mergeRefs } from "../internal/merge-refs";
import type { NamedGroupProps } from "../internal/named-group-props";

type LoadingState = "loading" | "loaded" | "error";

/**
 * "none" = 전환 없음(캐시 완료·오류·motion="none"), "start" = 시작 프레임(opacity 0),
 * "run" = 최종 opacity로 전환 중. 캐시 경로는 start를 거치지 않아 깜빡임이 없다.
 */
type FadeState = "none" | "start" | "run";

interface AvatarContextValue {
  imageRef: React.RefObject<HTMLImageElement | null>;
  loadingState: LoadingState;
  setLoadingState: React.Dispatch<React.SetStateAction<LoadingState>>;
  motion: "auto" | "none";
  fade: FadeState;
  setFade: React.Dispatch<React.SetStateAction<FadeState>>;
}

const AvatarContext = React.createContext<AvatarContextValue | null>(null);

/** 서버에는 레이아웃이 없다 — Collapsible과 같은 방식으로 SSR 경고를 피한다. */
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

function useAvatarContext(component: string) {
  const context = React.useContext(AvatarContext);
  if (!context) {
    throw new Error(`${component} must be used within Avatar.Root.`);
  }
  return context;
}

const root = cva("dds-avatar", {
  variants: {
    size: {
      xsmall: "dds-avatar--size_xsmall",
      small: "dds-avatar--size_small",
      medium: "dds-avatar--size_medium",
      large: "dds-avatar--size_large",
      xlarge: "dds-avatar--size_xlarge",
    },
  },
  defaultVariants: { size: "medium" },
});

export interface AvatarRootProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof root> {
  /** 기본값 "none" — 대량 목록에서 아바타가 우수수 나타나지 않도록 등장 효과가 없다.
   * "auto"를 고른 프로필 영역에서만 네트워크로 새로 받은 이미지가 150ms 페이드인한다
   * (캐시 완료·오류 복귀·최초 렌더는 언제나 즉시). */
  motion?: "auto" | "none";
}

const Root = React.forwardRef<HTMLDivElement, AvatarRootProps>(
  ({ className, size, motion = "none", ...props }, ref) => {
    // `loading` is deliberately the initial server and client value. Image completion
    // is evaluated by Image only after hydration, avoiding markup disagreement.
    const [loadingState, setLoadingState] = React.useState<LoadingState>("loading");
    const [fade, setFade] = React.useState<FadeState>("none");
    const imageRef = React.useRef<HTMLImageElement>(null);
    const context = React.useMemo(
      () => ({ imageRef, loadingState, setLoadingState, motion, fade, setFade }),
      [loadingState, motion, fade],
    );

    return (
      <AvatarContext.Provider value={context}>
        <div
          ref={ref}
          className={clsx(root({ size }), className)}
          {...props}
          // 역할 없는 div의 aria-label은 이름으로 쓰이지 않는다. 라벨이 있을 때만 그림 하나로 읽힌다.
          role={props.role ?? (props["aria-label"] || props["aria-labelledby"] ? "img" : undefined)}
          data-loading-state={loadingState}
        />
      </AvatarContext.Provider>
    );
  },
);
Root.displayName = "Avatar.Root";

export interface AvatarImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {}

const Image = React.forwardRef<HTMLImageElement, AvatarImageProps>(
  ({ className, src, onLoad, onError, onTransitionEnd, ...props }, ref) => {
    const { imageRef, loadingState, setLoadingState, motion, fade, setFade } =
      useAvatarContext("Avatar.Image");

    // 이 src의 결과를 이미 정했는지. 캐시로 즉시 확정한 뒤 뒤늦게 도착하는 load 이벤트가
    // 페이드를 다시 켜지 않게 한다(캐시는 언제나 즉시 표시).
    const settledRef = React.useRef(false);
    const frameRef = React.useRef<number | null>(null);
    const cancelFade = React.useCallback(() => {
      if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frameRef.current);
      }
      frameRef.current = null;
    }, []);

    // 커밋 직후(그림 그리기 전, 그리고 브라우저가 load 이벤트를 던지기 전)에 판정한다 —
    // 이미 받아 둔 이미지는 src를 걸자마자 complete가 true라, 이 순서여야 캐시가 항상
    // "즉시 표시"로 갈린다. 첫 렌더 값은 서버·클라이언트 모두 loading이라 hydration은 그대로다.
    useIsomorphicLayoutEffect(() => {
      const image = imageRef.current;
      if (image?.complete) {
        settledRef.current = true;
        setLoadingState(image.naturalWidth > 0 && image.naturalHeight > 0 ? "loaded" : "error");
      }
      // src가 바뀌거나 Image만 빠지면 처음 상태로 되돌린다 — 이전 이미지의 잔상도, 접힌 채 남는
      // fallback도 없게. passive 정리는 key로 갈아끼운 새 Image의 판정보다 늦게 돌아 그 결과를 지운다.
      return () => {
        settledRef.current = false;
        cancelFade();
        setFade("none");
        setLoadingState("loading");
      };
    }, [src, imageRef, setLoadingState, setFade, cancelFade]);

    // 시작 프레임이 DOM에 실제로 올라간 뒤에만 목표값으로 넘어간다. 두 가지가 다 필요하다:
    // 커밋 직후(layout effect)에 opacity 0을 강제로 계산시켜야 "바뀐 값"이 생기고,
    // 다음 프레임(단발 rAF)에 바꿔야 그 프레임이 화면에 남는다. 둘 중 하나만으로는
    // 두 변경이 한 번에 합쳐져 전환이 통째로 사라진다.
    useIsomorphicLayoutEffect(() => {
      if (fade !== "start" || motion !== "auto") return;
      const image = imageRef.current;
      if (!image || typeof requestAnimationFrame !== "function") return;
      void getComputedStyle(image).opacity;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        setFade("run");
      });
      return cancelFade;
    }, [fade, motion, imageRef, setFade, cancelFade]);

    const handleLoad = React.useCallback(
      (event: React.SyntheticEvent<HTMLImageElement>) => {
        // 지금 걸려 있는 src의 이벤트만 상태로 받는다. 소비자 콜백은 그대로 넘긴다.
        const current = event.currentTarget.getAttribute("src") === src;
        if (current && !settledRef.current) {
          settledRef.current = true;
          setLoadingState("loaded");
          // 시작 프레임(opacity 0)을 거쳐 최종값으로 전환한다 — 실제 예약은 아래 layout effect에서.
          if (motion === "auto") setFade("start");
        }
        onLoad?.(event);
      },
      [onLoad, setLoadingState, setFade, motion, src],
    );
    const handleError = React.useCallback(
      (event: React.SyntheticEvent<HTMLImageElement>) => {
        if (event.currentTarget.getAttribute("src") === src) {
          settledRef.current = true;
          cancelFade();
          setFade("none");
          setLoadingState("error");
        }
        onError?.(event);
      },
      [onError, setLoadingState, setFade, cancelFade, src],
    );

    const setRef = React.useMemo(() => mergeRefs(imageRef, ref), [imageRef, ref]);
    // motion을 도중에 꺼도 남은 상태가 이미지를 투명하게 붙잡지 않는다.
    const activeFade = motion === "auto" ? fade : "none";

    return (
      <img
        ref={setRef}
        className={clsx("dds-avatar__image", className)}
        {...props}
        src={src}
        onLoad={handleLoad}
        onError={handleError}
        // 페이드가 끝나야 fallback을 접는다 — 그전까지는 이미지 뒤에 그대로 남는다.
        onTransitionEnd={(event) => {
          onTransitionEnd?.(event);
          setFade("none");
        }}
        data-loading-state={loadingState}
        data-fade={activeFade === "none" ? undefined : activeFade}
        // 상자가 없는(display: none) 이미지는 화면 교차 판정이 안 돼 lazy 요청이 시작되지 않는다.
        // 로드 전 lazy만 자리를 남기고 CSS가 visibility로 감춘다.
        hidden={loadingState === "error" || (loadingState === "loading" && props.loading !== "lazy")}
      />
    );
  },
);
Image.displayName = "Avatar.Image";

export interface AvatarFallbackProps extends React.HTMLAttributes<HTMLDivElement> {}

const Fallback = React.forwardRef<HTMLDivElement, AvatarFallbackProps>(
  ({ className, ...props }, ref) => {
    const { loadingState, motion, fade } = useAvatarContext("Avatar.Fallback");
    // 페이드 중에는 이미지 뒤에 그대로 남아 빈 자리가 보이지 않게 하되, 접근성 트리에서는
    // 빼서 이미지 alt와 중복으로 읽히지 않게 한다. 전환이 끝나면 평소대로 hidden으로 접는다.
    const fading = motion === "auto" && fade !== "none";
    return (
      <div
        ref={ref}
        className={clsx("dds-avatar__fallback", className)}
        {...props}
        data-loading-state={loadingState}
        aria-hidden={fading ? "true" : props["aria-hidden"]}
        hidden={loadingState === "loaded" && !fading}
      />
    );
  },
);
Fallback.displayName = "Avatar.Fallback";

export interface AvatarBadgeProps extends React.HTMLAttributes<HTMLDivElement> {}

const Badge = React.forwardRef<HTMLDivElement, AvatarBadgeProps>(({ className, ...props }, ref) => {
  useAvatarContext("Avatar.Badge");
  return <div ref={ref} className={clsx("dds-avatar__badge", className)} {...props} />;
});
Badge.displayName = "Avatar.Badge";

/** 묶음 이름에는 전체 인원을 적는다("참여자 15명"). */
export type AvatarGroupProps = NamedGroupProps;

/** 겹쳐 놓은 아바타 묶음. 직계 자식만 겹치고, 뒤에 오는 원이 위에 놓인다. */
const Group = React.forwardRef<HTMLDivElement, AvatarGroupProps>(({ className, ...props }, ref) => (
  <div ref={ref} role="group" className={clsx("dds-avatar-group", className)} {...props} />
));
Group.displayName = "Avatar.Group";

export interface AvatarCountProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof root> {}

/** 보이지 않는 나머지 인원(`+12`). Avatar.Group의 마지막에 두고 크기는 옆 Avatar.Root와 맞춘다. */
const Count = React.forwardRef<HTMLDivElement, AvatarCountProps>(
  ({ className, size, children, ...props }, ref) => (
    <div
      ref={ref}
      className={clsx(root({ size }), "dds-avatar--count", className)}
      {...props}
      role={props.role ?? (props["aria-label"] || props["aria-labelledby"] ? "img" : undefined)}
    >
      {/* bdi가 없으면 RTL에서 "12+"로 뒤집힌다. */}
      <bdi className="dds-avatar__count">{children}</bdi>
    </div>
  ),
);
Count.displayName = "Avatar.Count";

export const Avatar = { Root, Image, Fallback, Badge, Group, Count };

export {
  Root as AvatarRoot,
  Image as AvatarImage,
  Fallback as AvatarFallback,
  Badge as AvatarBadge,
  Group as AvatarGroup,
  Count as AvatarCount,
};
