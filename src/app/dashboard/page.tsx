import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ownerAllowed } from "@/lib/owner";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getAdminSummary } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams?: Promise<{ businessId?: string }> }) {
  if (process.env.CLIENT_CONFIG && !ownerAllowed(await headers())) notFound();
  const params = await searchParams;
  const summary = await getAdminSummary(params?.businessId);

  return <DashboardShell key={summary.business.id} clientMode={Boolean(process.env.CLIENT_CONFIG)} initialData={summary} />;
}
