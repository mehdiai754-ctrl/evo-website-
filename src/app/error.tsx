"use client";

import { Button, ButtonLink } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center gap-6 px-gutter py-section text-center">
      <p className="eyebrow text-accent">Error</p>
      <h1 className="display text-6xl sm:text-8xl">Something broke</h1>
      <p className="max-w-sm text-sm text-ink/70">Please try again. If it keeps happening, contact us and we will sort it out.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="outline">
          Home
        </ButtonLink>
      </div>
    </main>
  );
}
