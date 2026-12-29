"use client";

import Link from "next/link";
import { stashQuestion } from "@/lib/onboarding/questions";

/* A link to Ask Celpare that brings its question along (lib/onboarding/questions.ts). */
export function AskLink({ question, onClick, ...props }: Omit<React.ComponentProps<typeof Link>, "href"> & { question: string }) {
  return (
    <Link
      prefetch={false}
      {...props}
      href="/ask"
      onClick={(e) => {
        stashQuestion(question);
        onClick?.(e);
      }}
    />
  );
}
