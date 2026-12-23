import * as React from "react";
import { IconBase, type IconProps } from "./icon-base";

export const ImageIcon = React.forwardRef<SVGSVGElement, IconProps>((props, ref) => (
  <IconBase ref={ref} {...props}>
    <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 3-3 5.8 5.8" />
  </IconBase>
));

ImageIcon.displayName = "ImageIcon";
