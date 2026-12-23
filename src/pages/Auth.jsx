import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { Field, FormError, PasswordField } from '../components/ui';
import { api, useSubmit, useTitle } from '../lib';
import { useStore } from '../store';

function Shell({ title, children }) {
  useTitle(title);
  return (
    <div className="auth">
      <img src="/images/site/wrist.jpg" alt="" />
      <div className="auth-body">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

const newPassword = { label: 'Password', name: 'password', autoComplete: 'new-password', minLength: 8, hint: 'At least 8 characters.', required: true };

function useNext() {
  const [params] = useSearchParams();
  const next = params.get('next') ?? '';
  // Same-site paths only, so a crafted link cannot send people elsewhere after sign-in.
  return { next: /^\/(?![/\\])/.test(next) ? next : null, query: next ? `?next=${encodeURIComponent(next)}` : '' };
}

export function Login() {
  const { user, setUser } = useStore();
  const { next, query } = useNext();
  const { onSubmit, busy, error } = useSubmit(async (f) => setUser((await api('/auth/login', { method: 'POST', body: f })).user));
  if (user) return <Navigate to={next ?? (user.role === 'customer' ? '/account' : '/admin')} replace />;
  return (
    <Shell title="Sign in">
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <PasswordField label="Password" name="password" autoComplete="current-password" required />
        <FormError>{error}</FormError>
        <button className="btn wide" disabled={busy}>Sign in</button>
      </form>
      <p><Link className="link" to="/forgot">Forgot your password?</Link></p>
      <p className="muted">New here? <Link className="link" to={`/register${query}`}>Create an account</Link></p>
    </Shell>
  );
}

export function Register() {
  const { user, setUser } = useStore();
  const { next, query } = useNext();
  const { onSubmit, busy, error } = useSubmit(async (f) => setUser((await api('/auth/register', { method: 'POST', body: f })).user));
  if (user) return <Navigate to={next ?? '/account'} replace />;
  return (
    <Shell title="Create an account">
      <form className="stack" onSubmit={onSubmit}>
        <Field label="Name" name="name" autoComplete="name" maxLength={100} required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <PasswordField {...newPassword} />
        <FormError>{error}</FormError>
        <button className="btn wide" disabled={busy}>Create account</button>
      </form>
      <p className="muted">Already have one? <Link className="link" to={`/login${query}`}>Sign in</Link></p>
    </Shell>
  );
}

export function Forgot() {
  const [sent, setSent] = useState(false);
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    await api('/auth/forgot', { method: 'POST', body: f });
    setSent(true);
  });
  return (
    <Shell title="Reset your password">
      {sent ? <p role="status" className="notice">If that email has an account, a reset link is on its way. It works for one hour.</p> : (
        <form className="stack" onSubmit={onSubmit}>
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <FormError>{error}</FormError>
          <button className="btn wide" disabled={busy}>Send reset link</button>
        </form>
      )}
    </Shell>
  );
}

export function Reset() {
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const { onSubmit, busy, error } = useSubmit(async (f) => {
    await api('/auth/reset', { method: 'POST', body: { ...f, token: params.get('token') } });
    setDone(true);
  });
  return (
    <Shell title="Choose a new password">
      {done ? <p role="status">Password changed. <Link className="link" to="/login">Sign in</Link></p> : (
        <form className="stack" onSubmit={onSubmit}>
          <PasswordField {...newPassword} />
          <FormError>{error}</FormError>
          <button className="btn wide" disabled={busy}>Save password</button>
        </form>
      )}
    </Shell>
  );
}
