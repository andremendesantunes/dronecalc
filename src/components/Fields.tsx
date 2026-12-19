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
      <span className="lbl">{label}</span>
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

/** Library picker grouped by brand. A part edited by hand shows under its edited name. */
export function Pick<T extends { id: string; name: string; brand: string }>({ label, items, value, onPick, describe }: PickProps<T>) {
  const id = useId();
  const brands = [...new Set(items.map((i) => i.brand))];
  const known = items.some((i) => i.id === value.id);
  return (
    <label className="pick" htmlFor={id}>
      <span className="lbl">{label}</span>
      <select
        id={id}
        value={known ? value.id : 'custom'}
        onChange={(e) => {
          const it = items.find((i) => i.id === e.target.value);
          if (it) onPick(structuredClone(it));
        }}
      >
        {!known && <option value="custom">{value.name}</option>}
        {brands.map((b) => (
          <optgroup key={b} label={b}>
            {items.filter((i) => i.brand === b).map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}{describe ? `, ${describe(i)}` : ''}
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
      <b>{src.verified ? 'From the datasheet.' : 'Estimated values.'}</b> {src.note}{' '}
      {src.url && <a href={src.url} target="_blank" rel="noreferrer">Open source</a>}
    </p>
  );
}

interface RowProps {
  qty?: string;
  kind: string;
  name: string;
  spec: string;
  flag?: 'est' | 'edit';
  open?: boolean;
  children: ReactNode;
}

/** One line of the build sheet: quantity, part and key specs. Opens to edit. */
export function PartRow({ qty, kind, name, spec, flag, open, children }: RowProps) {
  return (
    <details className="part" open={open}>
      <summary>
        <span className="qty">{qty ?? ''}</span>
        <span className="what">
          <span className="kind">{kind}</span>
          <span className="name">{name}</span>
          <span className="spec">{spec}</span>
        </span>
        {flag && <span className={`flag ${flag}`}>{flag === 'est' ? 'Estimated' : 'Edited'}</span>}
        <span className="chev" aria-hidden="true" />
      </summary>
      <div className="edit">{children}</div>
    </details>
  );
}
