import { requireUser } from "@/lib/access";
import { listTenants } from "@/lib/tenants";
import { AppShell } from "@/components/app-shell";
import { shellProps } from "@/lib/shell";
import { Suspense } from "react";
import { TenantsView } from "@/components/tenants/tenants-view";
import { PageHeader, TenantsError, TenantsSkeleton } from "@/components/tenants/tenant-states";

async function TenantsData() {
  let tenants;
  try {
    tenants = await listTenants();
  } catch (e) {
    console.error("[tenants] list failed", e);
    const message = e instanceof Error ? e.message : "unknown error";
    return (
      <>
        <PageHeader count={null} subtitle="Companies whose uploads the edge Worker signs." />
        <TenantsError
          status={503}
          reason={message.slice(0, 80)}
          requestId={crypto.randomUUID().slice(0, 8)}
          at={new Date().toISOString().slice(11, 19) + " UTC"}
        />
      </>
    );
  }
  return <TenantsView tenants={tenants} />;
}

export default async function Page() {
  const user = await requireUser();
  return (
    <AppShell {...(await shellProps(user))}>
      <div className="mx-auto max-w-6xl px-4 pb-6 md:px-8 md:py-10">
        <Suspense
          fallback={
            <>
              <PageHeader count={null} subtitle="Loading tenants…" />
              <TenantsSkeleton />
            </>
          }
        >
          <TenantsData />
        </Suspense>
      </div>
    </AppShell>
  );
}
