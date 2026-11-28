"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

const CloseContext = createContext<(() => void) | null>(null);

/** Cierra la ventana que contiene al componente; no hace nada fuera de una ventana. */
export const useModalClose = () => useContext(CloseContext) ?? (() => {});

/**
 * Cierra la ventana cuando `when` pasa a ser verdadero. Se deja un instante para que se vea
 * la confirmación ("Guardado") antes de cerrar.
 */
export function CloseOnSuccess({
  when,
  delay = 650,
}: {
  when: boolean;
  delay?: number;
}) {
  const close = useRef(useModalClose());
  close.current = useModalClose();
  useEffect(() => {
    if (!when) return;
    const t = setTimeout(() => close.current(), delay);
    return () => clearTimeout(t);
  }, [when, delay]);
  return null;
}

export function WorkModal({
  title,
  label,
  children,
  description,
  primary = false,
  wide = false,
  defaultOpen = false,
  onDismiss,
  doneLabel,
  trigger,
}: {
  title: string;
  label?: string;
  children: ReactNode;
  description?: string;
  primary?: boolean;
  wide?: boolean;
  defaultOpen?: boolean;
  onDismiss?: () => void;
  doneLabel?: string;
  trigger?: ReactElement;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const close = () => (onDismiss ? onDismiss() : setOpen(false));
  return (
    <Dialog.Root
      open={onDismiss ? true : open}
      onOpenChange={(next) => {
        if (onDismiss) {
          if (!next) onDismiss();
        } else setOpen(next);
      }}
    >
      {!onDismiss && (
        <Dialog.Trigger asChild>
          {trigger ?? (
            <button type="button" className={primary ? "primary" : undefined}>
              {label ?? title}
            </button>
          )}
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="work-modal-overlay" />
        <Dialog.Content
          className={"work-modal" + (wide ? " work-modal-wide" : "")}
          {...(!description ? { "aria-describedby": undefined } : {})}
          onOpenAutoFocus={(e) => {
            // Focus the heading so long forms always open at the start.
            if (heading.current) {
              e.preventDefault();
              heading.current.focus();
            }
          }}
        >
          <div className="work-modal-head">
            <div>
              <Dialog.Title ref={heading} tabIndex={-1}>
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description>{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Cerrar ventana">
                <X size={19} />
              </button>
            </Dialog.Close>
          </div>
          <CloseContext.Provider value={close}>
            <div className="work-modal-body">{children}</div>
          </CloseContext.Provider>
          {doneLabel && (
            <div className="work-modal-footer">
              <Dialog.Close asChild>
                <button type="button" className="primary">
                  {doneLabel}
                </button>
              </Dialog.Close>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
