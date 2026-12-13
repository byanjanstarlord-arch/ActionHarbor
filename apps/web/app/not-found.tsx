import Link from 'next/link';
import { Brand } from '@/components/brand';
export default function NotFound() {
  return (
    <main className="setup-screen">
      <Brand />
      <div className="eyebrow">404 · OFF COURSE</div>
      <h1>Let’s find your way back.</h1>
      <p>This page doesn’t exist.</p>
      <Link href="/dashboard" className="button primary">
        Open workspace
      </Link>
    </main>
  );
}
