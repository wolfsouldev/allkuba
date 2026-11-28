"use client";
import {
  Children,
  isValidElement,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
type Props = {
  children: ReactNode;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
  onChange?: (e: { target: { value: string } }) => void;
};
export function FormSelect(p: Props) {
  const options = Children.toArray(p.children).flatMap((o) => {
      if (!isValidElement<{ value?: string | number; children: ReactNode }>(o))
        return [];
      const text = Children.toArray(o.props.children).join("");
      return [{ value: String(o.props.value ?? text), text }];
    }),
    initial = String(p.defaultValue ?? options[0]?.value ?? ""),
    [local, set] = useState(initial),
    value = String(p.value ?? local),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const form = trigger.current?.form;
    const reset = () => set(initial);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initial]);
  return (
    <>
      {p.name && (
        <input
          type="hidden"
          name={p.name}
          disabled={p.disabled}
          value={value}
        />
      )}
      <Select
        disabled={p.disabled}
        required={p.required}
        value={value || "__empty"}
        onValueChange={(v) => {
          const s = v === "__empty" ? "" : v;
          set(s);
          p.onChange?.({ target: { value: s } });
        }}
      >
        <SelectTrigger
          ref={trigger}
          aria-label={p["aria-label"]}
          className="work-select"
        >
          <SelectValue>
            {options.find((option) => option.value === value)?.text ??
              "Seleccionar"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="work-options">
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value || "__empty"}>
              {o.text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
