import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { WelcomeFlow } from "@/components/onboarding/welcome-flow";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getOnboarding } from "@/lib/onboarding/server";
import { returnPath } from "@/lib/auth/return-to";

export const metadata: Metadata = {
  title: "Welcome",
  description: "Tell Celpare whether you use AI or build it, and ask your first question.",
  robots: { index: false },
};

/*
  One question after sign up, then a first question to ask (phase ONB, D279). /app sends a new account here once;
  anybody already done, or signed out, is sent on rather than shown it again.
*/
export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  /* The page they were on before signing up (lib/auth/return-to.ts). */
  const finishTo = returnPath((await searchParams)?.next) ?? "/ask";
  if (!isSupabaseConfigured()) redirect("/community");
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");

  const state = await getOnboarding(db);
  if (!state || state.onboardedAt) redirect(finishTo);

  return (
    <>
      <header className="border-b border-border">
        <Container className="flex h-[68px] items-center justify-between">
          <Logo />
          <ThemeToggle />
        </Container>
      </header>
      <main className="flex flex-1 justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[640px]">
          <WelcomeFlow finishTo={finishTo} />
        </div>
      </main>
    </>
  );
}
