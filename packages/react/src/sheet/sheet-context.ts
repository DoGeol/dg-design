import * as React from "react";

import type { ModalRoot } from "../internal/use-modal-root";

export type SheetSide = "left" | "right" | "top" | "bottom";

export interface SheetContextValue extends ModalRoot {
  side: SheetSide;
}

export const SheetContext = React.createContext<SheetContextValue | undefined>(undefined);

export function useSheetContext(component: string): SheetContextValue {
  const context = React.useContext(SheetContext);
  if (!context) throw new Error(`${component}은 Sheet.Root 안에서만 쓸 수 있다.`);
  return context;
}
