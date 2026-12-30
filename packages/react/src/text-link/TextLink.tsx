import "./text-link.css";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { ChevronLeftIcon } from "../icon/chevron-left-icon";
import { ChevronRightIcon } from "../icon/chevron-right-icon";

const textLink = cva("dds-text-link", {
  variants: {
    variant: {
      /** 글 속의 링크. 색만으로 가르지 않게 늘 밑줄이 있다. */
      inline: "dds-text-link--variant_inline",
      /** 홀로 선 링크("모두 보기"·돌아가기). 밑줄은 마우스를 올리면 생긴다. */
      standalone: "dds-text-link--variant_standalone",
    },
    intent: {
      brand: "dds-text-link--intent_brand",
      neutral: "dds-text-link--intent_neutral",
    },
  },
  defaultVariants: { intent: "brand" },
});

export interface TextLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement>, VariantProps<typeof textLink> {
  /** 화살표. `back`은 앞에, `forward`는 뒤에 붙는다. 주면 `variant`의 기본값이 `standalone`이 된다. */
  arrow?: "back" | "forward";
  /** 자식 요소에 링크 모양을 입힌다 — 라우터 Link나, 주소 없이 창을 여는 button. */
  asChild?: boolean;
}

export const TextLink = React.forwardRef<HTMLAnchorElement, TextLinkProps>(
  ({ arrow, variant = arrow ? "standalone" : "inline", intent, asChild, className, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "a";
    return (
      <Comp ref={ref} className={clsx(textLink({ variant, intent }), className)} {...props}>
        {arrow === "back" && <ChevronLeftIcon size={16} className="dds-text-link__arrow" />}
        <Slottable>{children}</Slottable>
        {arrow === "forward" && <ChevronRightIcon size={16} className="dds-text-link__arrow" />}
      </Comp>
    );
  },
);
TextLink.displayName = "TextLink";
