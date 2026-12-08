import { redirect } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { currentUser } from '@/lib/auth';
import LoginForm from './LoginForm';

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">T</span>
      <span className="brand-text"><b>Toloba Mumbai</b><span>Lawazam records</span></span>
    </div>
  );
}

export default async function LoginPage() {
  if (await currentUser()) redirect('/');
  return (
    <div className="auth">
      <aside className="auth-art">
        <Brand />
        <div>
          <h2>Every mohalla&apos;s lawazam, <span>recorded and verified in one place.</span></h2>
          <div className="auth-points">
            <div><CheckCircle2 />Incharges mark each member as paid or not paid, with the payment screenshot.</div>
            <div><CheckCircle2 />Entries reach the admin instantly for approval.</div>
            <div><CheckCircle2 />Export any mohalla, or all of them, to Excel.</div>
          </div>
        </div>
        <small>&copy; {new Date().getFullYear()} Toloba Mumbai</small>
      </aside>
      <main className="auth-form">
        <div className="auth-box">
          <Brand />
          <h1>Sign in</h1>
          <p className="sub">Use your ITS number and password.</p>
          <LoginForm />
          <p className="auth-foot">Forgot your password? Ask your admin to reset it.</p>
        </div>
      </main>
    </div>
  );
}
