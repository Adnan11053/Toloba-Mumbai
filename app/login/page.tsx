import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import LoginForm from './LoginForm';

export default async function LoginPage() {
  if (await currentUser()) redirect('/');
  return (
    <div className="auth">
      <div className="auth-box">
        <div className="auth-head">
          <div className="brand-mark">T</div>
          <h1>Toloba Mumbai</h1>
          <p>Sign in with your ITS to manage lawazam records.</p>
        </div>
        <LoginForm />
        <p className="auth-foot">Forgot your password? Ask your admin to reset it.</p>
      </div>
    </div>
  );
}
