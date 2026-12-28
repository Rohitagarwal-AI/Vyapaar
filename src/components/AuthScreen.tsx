import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  UserRound,
} from 'lucide-react';
import { demoCredentials } from '../lib/accounts';
import type { NewAccountInput } from '../types';
import { Button } from './ui';

type AuthMode = 'signin' | 'create';

export default function AuthScreen({
  onSignIn,
  onCreateAccount,
}: {
  onSignIn: (identifier: string, password: string) => string | null;
  onCreateAccount: (input: NewAccountInput) => string | null;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const submitSignIn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const message = onSignIn(String(data.get('identifier') ?? ''), String(data.get('password') ?? ''));
    setError(message ?? '');
  };

  const submitCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    if (password.length < 6) {
      setError('Use at least 6 characters for your password.');
      return;
    }
    if (password !== String(data.get('confirmPassword') ?? '')) {
      setError('Passwords do not match. Please check them once.');
      return;
    }
    const message = onCreateAccount({
      fullName: String(data.get('fullName') ?? ''),
      shopName: String(data.get('shopName') ?? ''),
      email: String(data.get('email') ?? ''),
      phone: String(data.get('phone') ?? ''),
      password,
      businessType: String(data.get('businessType') ?? ''),
    });
    setError(message ?? '');
  };

  const openDemo = () => {
    const message = onSignIn(demoCredentials.email, demoCredentials.password);
    setError(message ?? '');
  };

  return (
    <div className="auth-page">
      <section className="auth-showcase">
        <div className="auth-showcase-grid" />
        <div className="auth-brand">
          <div className="auth-brand-mark"><Building2 size={22} /></div>
          <div><strong>iLikeData</strong><span>Business Suite</span></div>
        </div>

        <div className="auth-pitch">
          <p><Sparkles size={14} /> Built for growing local businesses</p>
          <h1>Your entire business,<br /><em>clear and under control.</em></h1>
          <span>Manage inventory, sales, credit, deliveries and daily decisions from one calm workspace.</span>
        </div>

        <div className="auth-proof-card">
          <div className="auth-proof-top">
            <span>Today at a glance</span>
            <b>Live workspace</b>
          </div>
          <div className="auth-proof-stats">
            <div><strong>₹1.07L</strong><span>Sales tracked</span></div>
            <div><strong>3</strong><span>Stock alerts</span></div>
            <div><strong>4</strong><span>Deliveries planned</span></div>
          </div>
          <div className="auth-proof-bars">
            {[44, 58, 50, 72, 65, 84, 91].map((height, index) => <i style={{ height: `${height}%` }} key={`${height}-${index}`} />)}
          </div>
        </div>

        <div className="auth-feature-list">
          <span><Boxes size={15} /> Smart inventory</span>
          <span><BarChart3 size={15} /> Business insights</span>
          <span><Truck size={15} /> Delivery planning</span>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-mobile-brand">
          <div className="auth-brand-mark"><Building2 size={20} /></div>
          <div><strong>iLikeData</strong><span>Business Suite</span></div>
        </div>

        <div className="auth-form-wrap">
          <div className="auth-form-heading">
            <span>{mode === 'signin' ? 'Welcome back' : 'Start your workspace'}</span>
            <h2>{mode === 'signin' ? 'Sign in to iLikeData' : 'Create your business account'}</h2>
            <p>{mode === 'signin' ? 'Continue managing your shop with your saved business records.' : 'Set up a secure workspace for your shop in a few details.'}</p>
          </div>

          {error && <div className="auth-error">{error}</div>}

          {mode === 'signin' ? (
            <form className="auth-form" onSubmit={submitSignIn}>
              <label><span>Email or phone</span><div><Mail size={16} /><input required name="identifier" placeholder="owner@business.com" autoComplete="username" /></div></label>
              <label><span>Password</span><div><LockKeyhole size={16} /><input required name="password" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button></div></label>
              <div className="auth-form-options"><label><input type="checkbox" defaultChecked />Keep me signed in</label><button type="button" onClick={() => setError('Password recovery will be connected when your backend email service is enabled. For now, use the demo workspace or create a new account.')}>Forgot password?</button></div>
              <Button className="auth-submit" type="submit">Sign in securely <ArrowRight size={16} /></Button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={submitCreate}>
              <div className="auth-form-grid">
                <label><span>Owner name</span><div><UserRound size={16} /><input required name="fullName" placeholder="Your full name" /></div></label>
                <label><span>Shop name</span><div><Store size={16} /><input required name="shopName" placeholder="Business name" /></div></label>
              </div>
              <div className="auth-form-grid">
                <label><span>Email address</span><div><Mail size={16} /><input required name="email" type="email" placeholder="owner@business.com" /></div></label>
                <label><span>Phone number</span><div><UserRound size={16} /><input required name="phone" placeholder="+91 98765 43210" /></div></label>
              </div>
              <label><span>Business type</span><div><Store size={16} /><select name="businessType" defaultValue="Plywood & Hardware Retail"><option>Plywood & Hardware Retail</option><option>Furniture Raw Materials</option><option>General Retail Store</option><option>Wholesale Business</option><option>Other Business</option></select></div></label>
              <div className="auth-form-grid">
                <label><span>Password</span><div><LockKeyhole size={16} /><input required name="password" type={showPassword ? 'text' : 'password'} placeholder="Minimum 6 characters" autoComplete="new-password" /></div></label>
                <label><span>Confirm password</span><div><ShieldCheck size={16} /><input required name="confirmPassword" type={showPassword ? 'text' : 'password'} placeholder="Repeat password" autoComplete="new-password" /></div></label>
              </div>
              <Button className="auth-submit" type="submit">Create my workspace <ArrowRight size={16} /></Button>
            </form>
          )}

          <div className="auth-switch">
            <span>{mode === 'signin' ? 'New to iLikeData?' : 'Already have an account?'}</span>
            <button onClick={() => { setMode(mode === 'signin' ? 'create' : 'signin'); setError(''); }}>
              {mode === 'signin' ? 'Create an account' : 'Sign in instead'}
            </button>
          </div>

          {mode === 'signin' && <>
            <div className="auth-divider"><span>or explore instantly</span></div>
            <button className="auth-demo" onClick={openDemo}><CheckCircle2 size={16} /><div><strong>Open demo workspace</strong><span>Preview a ready-to-use plywood and hardware shop</span></div><ArrowRight size={16} /></button>
          </>}
        </div>

        <footer className="auth-footer"><ShieldCheck size={14} />Your business workspace stays separate for each account.</footer>
      </section>
    </div>
  );
}
