import AskLayout from "@/app/ask/layout";

/*
  The bar and the sections around the prebuilt signed out Ask page. The page
  is a copy of /ask under another path, so it does not get /ask's layout by
  itself: from the day it was prebuilt until 2026-12-29, visitors who skipped
  sign up saw the chat with no way to the rest of Celpare.
*/
export const dynamic = "force-static";
export const revalidate = false;

export default function CachedAskLayout({ children }: { children: React.ReactNode }) {
  return <AskLayout>{children}</AskLayout>;
}
