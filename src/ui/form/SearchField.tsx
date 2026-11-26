import { useId } from "react";
import type { ReactNode } from "react";

import styles from "@/ui/form/Field.module.css";

interface SearchFieldProps {
  label: ReactNode;
  placeholder?: string | undefined;
  value: string;
  onValueChange: (value: string) => void;
}

/** Search box above a list it filters as one types. It belongs to no form: its text is a filter, sent nowhere. */
export function SearchField({ label, placeholder, value, onValueChange }: SearchFieldProps) {
  const id = useId();
  return (
    <div className={styles["field"]}>
      <label htmlFor={id} className={styles["label"]}>
        {label}
      </label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        placeholder={placeholder}
        className={styles["control"]}
        value={value}
        onChange={(event) => {
          onValueChange(event.currentTarget.value);
        }}
      />
    </div>
  );
}
