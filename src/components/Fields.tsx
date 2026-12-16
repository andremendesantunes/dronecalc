import { useId, useState, type ReactNode } from 'react';
import type { Source } from '../engine/types';

interface NumProps {
  label: string;
  unit?: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  digits?: number;
  hint?: string;
}

/** Number field that lets you type freely and commits only valid numbers. */
export function Num({ label, unit, value, onChange, step = 1, min, max, digits = 3, hint }: NumProps) {
  const id = useId();
  const fmt = (v: number) => String(+v.toFixed(digits));
  const [text, setText] = useState(fmt(value));
  const [shown, setShown] = useState(value);
  // When the value changes from outside (preset, undo), show it; otherwise keep what is being typed.
  if (shown !== value) {
    setShown(value);
    if (parseFloat(text) !== value) setText(fmt(value));
  }
  return (
    <label className="num" htmlFor={id} title={hint}>
      <span>{label}</span>
      <span className="box">
        <input
          id={id}
          inputMode="decimal"
          type="number"
          step={step}
          min={min}
          max={max}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseFloat(e.target.value);
            if (Number.isFinite(v) && (min === undefined || v >= min) && (max === undefined || v <= max)) onChange(v);
          }}
          onBlur={() => setText(fmt(value))}
        />
        {unit && <em>{unit}</em>}
      </span>
    </label>
  );
}

interface PickProps<T extends { id: string; name: string; brand: string }> {
  label: string;
  items: T[];
  value: T;
  onPick: (item: T) => void;
  describe?: (item: T) => string;
}

/** Library picker grouped by brand. A part edited by hand shows as "Custom". */
export function Pick<T extends { id: string; name: string; brand: string }>({ label, items, value, onPick, describe }: PickProps<T>) {
  const id = useId();
  const brands = [...new Set(items.map((i) => i.brand))];
  const known = items.some((i) => i.id === value.id);
  return (
    <label className="pick" htmlFor={id}>
      <span>{label}</span>
      <select
        id={id}
        value={known ? value.id : 'custom'}
        onChange={(e) => {
          const it = items.find((i) => i.id === e.target.value);
          if (it) onPick(structuredClone(it));
        }}
      >
        {!known && <option value="custom">Custom: {value.name}</option>}
        {brands.map((b) => (
          <optgroup key={b} label={b}>
            {items.filter((i) => i.brand === b).map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}{describe ? ` · ${describe(i)}` : ''}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function SourceNote({ src }: { src: Source }) {
  return (
    <p className={`src ${src.verified ? 'ok' : 'est'}`}>
      <b>{src.verified ? 'Datasheet' : 'Estimated'}</b> {src.note}{' '}
      {src.url && <a href={src.url} target="_blank" rel="noreferrer">Source</a>}
    </p>
  );
}

export function Group({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <fieldset className="group">
      <legend>{title}</legend>
      <div className="fields">{children}</div>
      {aside}
    </fieldset>
  );
}
