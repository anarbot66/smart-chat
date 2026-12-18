import type { InputHTMLAttributes } from "react";
import "./Checkbox.scss";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export function Checkbox({ className = "", ...props }: CheckboxProps) {
  return (
    <span className={`custom-checkbox ${className}`}>
      <input {...props} type="checkbox" />
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="m3.5 8 3 3 6-6" />
      </svg>
    </span>
  );
}
