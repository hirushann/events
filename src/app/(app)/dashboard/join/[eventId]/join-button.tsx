"use client";

import { useState, useTransition } from "react";
import { useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";

export function JoinButton({ action, label }: { action: () => Promise<Result>; label: string }) {
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid justify-items-center gap-2">
      <Button
        size="lg"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await action(); // redirects to the event on success
            if (!res.ok) setError(errorText(res.error));
          })
        }
      >
        {label}
      </Button>
      {error && <p role="alert" className="text-base text-destructive">{error}</p>}
    </div>
  );
}
