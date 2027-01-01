import { cva } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { ImageIcon } from "../icon/image-icon";
import { mergeRefs } from "../internal/merge-refs";
import { Skeleton } from "../skeleton/Skeleton";
import { useIsomorphicLayoutEffect } from "../internal/use-isomorphic-layout-effect";

import "./image.css";

const image = cva("dds-image", {
  variants: { fit: { cover: "dds-image--fit_cover", contain: "dds-image--fit_contain" } },
  defaultVariants: { fit: "cover" },
});

export interface ImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "alt" | "width" | "height"> {
  /** 그림을 대신하는 말. 꾸밈이면 빈 문자열을 준다. */
  alt: string;
  /** 자리의 가로세로 비율. `16 / 9`처럼 준다. 없으면 `width`와 `height`의 비율을 쓴다. */
  ratio?: number;
  /** 폭(px). 놓인 곳보다 넓어지지 않는다. 주지 않으면 놓인 곳을 채운다. */
  width?: number;
  height?: number;
  /** 비율이 다른 그림을 자리에 맞추는 법. `cover`(기본)는 채우고 넘치는 곳을 자른다. `contain`은 모두 보인다. */
  fit?: "cover" | "contain";
  /** 받지 못했을 때 보일 것. 기본은 그림 아이콘과 `alt`. 버튼은 넣지 않는다. */
  fallback?: React.ReactNode;
}

/** 자리를 먼저 잡고, 받는 동안과 받지 못했을 때를 맡는 그림. `ref`는 img, `className`과 `style`은 바깥 상자로 간다. */
export const Image = React.forwardRef<HTMLImageElement, ImageProps>(
  ({ alt, src, srcSet, ratio, width, height, fit, fallback, className, style, onLoad, onError, ...props }, ref) => {
    // idle은 서버가 그린 모습이다. 스크립트가 늦거나 없어도 그림이 보이게 감추지 않는다.
    const [progress, setProgress] = React.useState<"idle" | "loading" | "loaded" | "error">("idle");
    const isMissing = !src && !srcSet;
    const state = isMissing ? "error" : progress;
    const innerRef = React.useRef<HTMLImageElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, innerRef), [ref]);

    // 이미 받아 둔 그림은 load가 오지 않거나 이 코드보다 먼저 온다.
    useIsomorphicLayoutEffect(() => {
      const img = innerRef.current;
      if (!img || isMissing) return;
      if (!img.complete) {
        setProgress("loading");
        return;
      }
      if (img.naturalWidth > 0) {
        setProgress("loaded");
        return;
      }
      // Firefox는 크기를 적지 않은 SVG도 0이라, 0만으로는 깨진 그림인지 모른다.
      let isCurrent = true;
      img.decode().then(
        () => isCurrent && setProgress("loaded"),
        () => isCurrent && setProgress("error"),
      );
      return () => {
        isCurrent = false;
      };
    }, [src, srcSet, isMissing]);

    return (
      <span
        className={clsx(image({ fit }), className)}
        data-state={state}
        style={{ width, aspectRatio: ratio ?? (width && height ? width / height : undefined), ...style }}
      >
        {state === "idle" || state === "loading" ? <Skeleton radius="none" className="dds-image__skeleton" /> : null}
        <img
          {...props}
          ref={setRef}
          alt={alt}
          src={src}
          srcSet={srcSet}
          width={width}
          height={height}
          className="dds-image__img"
          onLoad={(event) => {
            setProgress("loaded");
            onLoad?.(event);
          }}
          onError={(event) => {
            setProgress("error");
            onError?.(event);
          }}
        />
        {state === "error" ? (
          <span className="dds-image__fallback" {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}>
            {fallback ?? (
              <>
                <ImageIcon size={20} />
                {alt ? <span className="dds-image__alt">{alt}</span> : null}
              </>
            )}
          </span>
        ) : null}
      </span>
    );
  },
);
Image.displayName = "Image";
