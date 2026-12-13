'use client';
import { Button } from '@/components/ui';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="setup-screen">
      <h1>This view could not be opened.</h1>
      <p>Your saved records remain in your workspace. Try loading the view again.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
