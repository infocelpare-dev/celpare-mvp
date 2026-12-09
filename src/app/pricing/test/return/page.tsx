import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment result | Celpare",
  description: "SifaloPay staging payment result.",
};

export default async function SifaloReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ sid?: string; order_id?: string }>;
}) {
  const params = await searchParams;
  const sid = params.sid ?? "";

  if (!sid) {
    return <ResultCard title="Payment not verified" body="SifaloPay did not return a payment session ID." />;
  }

  const response = await fetch("https://spay-api.sifalo.net/gateway/verify.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sid }),
    cache: "no-store",
  });
  const result = await response.json().catch(() => null) as { status?: string; code?: number; payment_type?: string; amount?: string; currency?: string } | null;
  const paid = response.ok && result?.status === "success" && Number(result.code) === 601;

  return (
    <main className="min-h-screen bg-background px-4 py-16 text-foreground">
      <div className="mx-auto max-w-lg">
        <ResultCard
          title={paid ? "Payment verified" : "Payment not completed"}
          body={paid ? `SifaloPay confirmed the ${result?.currency ?? "USD"} ${result?.amount ?? ""} card payment.` : "SifaloPay did not confirm a successful card payment."}
          detail={params.order_id ? `Order: ${params.order_id}` : undefined}
        />
      </div>
    </main>
  );
}

function ResultCard({ title, body, detail }: { title: string; body: string; detail?: string }) {
  return (
    <section className="rounded-3xl border border-border bg-elevated p-7 shadow-xl shadow-black/5">
      <p className="text-sm text-muted">SifaloPay staging</p>
      <h1 className="mt-2 text-3xl font-medium tracking-[-0.035em]">{title}</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">{body}</p>
      {detail ? <p className="mt-4 text-xs text-muted">{detail}</p> : null}
      <a href="/pricing/test" className="mt-7 inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-on-primary">Back to pricing</a>
    </section>
  );
}
