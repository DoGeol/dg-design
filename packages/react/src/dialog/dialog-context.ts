import * as React from "react";

import type { ModalRoot } from "../internal/use-modal-root";

export interface DialogContextValue extends ModalRoot {
  /** 화면 아래에 붙는 Sheet로 그린다. */
  sheet?: boolean;
  closeOnOverlayClick?: boolean | undefined;
}

export const DialogContext = React.createContext<DialogContextValue | undefined>(undefined);

export function useDialogContext(component: string): DialogContextValue {
  const context = React.useContext(DialogContext);
  if (!context) throw new Error(`${component}은 Dialog.Root 안에서만 쓸 수 있다.`);
  return context;
}
