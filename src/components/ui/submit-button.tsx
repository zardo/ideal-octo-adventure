"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { useProgress } from "./progress-bar";

export function SubmitButton({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  const progress = useProgress();

  // Drive the top progress bar from the form's pending state so it also covers
  // server actions that revalidate the same route (no URL change to detect).
  React.useEffect(() => {
    if (!progress) return;
    if (pending) progress.start();
    else progress.done();
  }, [pending, progress]);

  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending && <LoaderCircle className="animate-spin" />}
      {children}
    </Button>
  );
}
