import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Minus, Plus, Star, X } from 'lucide-react';

export function Loading() {
  return (
    <div className="page" role="status" aria-label="Loading">
      <div className="skeleton" style={{ height: 48, maxWidth: 360 }} />
      <div className="skeleton" style={{ height: 280, marginTop: 32 }} />
    </div>
  );
}

export function ErrorNote({ error, retry }) {
  return (
    <div className="error-note" role="alert">
      <p>{error.message}</p>
      {retry && <button className="btn ghost small" onClick={retry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Field({ label, hint, as: Tag = 'input', className = '', children, ...props }) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>{children}</Tag>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function PasswordField({ label, hint, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input id={id} type={shown ? 'text' : 'password'} spellCheck="false" autoCapitalize="none" aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
        <button type="button" className="icon-btn" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)}>{shown ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function FormError({ children }) {
  return children ? <p className="form-error" role="alert">{children}</p> : null;
}

export function Rating({ value, count }) {
  if (!value) return null;
  return (
    <span className="rating" role="img" aria-label={`Rated ${value} out of 5${count ? ` from ${count} reviews` : ''}`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} fill={n <= Math.round(value) ? 'currentColor' : 'none'} />)}
      {count > 0 && <span className="muted">{value} ({count})</span>}
    </span>
  );
}

export function Stepper({ value, onChange, max = 10, label }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label="Decrease quantity"><Minus size={14} /></button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity"><Plus size={14} /></button>
    </div>
  );
}

export function Pager({ page, pages, onPage }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={20} /></button>
      <span>Page {page} of {pages}</span>
      <button className="icon-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={20} /></button>
    </nav>
  );
}

// Native dialog: focus trap, Escape and inert background come from the browser.
export function Dialog({ open, onClose, title, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (open) ref.current.showModal();
    else ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`dialog ${className}`} aria-label={title} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <div className="dialog-body">
          <header className="dialog-head">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
