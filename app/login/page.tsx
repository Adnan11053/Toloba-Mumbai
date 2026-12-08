import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import LoginForm from './LoginForm';

export default async function LoginPage() {
  if (await currentUser()) redirect('/');
  return (
    <div className="login-wrap">
      <h1>Toloba Mumbai</h1>
      <p className="muted">Lawazam records - sign in with your ITS</p>
      <LoginForm />
      <p className="small muted">Forgot your password? Ask the admin to reset it.</p>
    </div>
  );
}
