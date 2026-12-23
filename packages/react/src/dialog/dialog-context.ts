import * as React from "react";

import type { ModalRoot } from "../internal/use-modal-root";

export type DialogContextValue = ModalRoot;

export const DialogContext = React.createContext<DialogContextValue | undefined>(undefined);

export function useDialogContext(component: string): DialogContextValue {
  const context = React.useContext(DialogContext);
  if (!context) throw new Error(`${component}은 Dialog.Root 안에서만 쓸 수 있다.`);
  return context;
}
