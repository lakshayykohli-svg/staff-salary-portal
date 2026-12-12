import { requirePageAuth } from "@/lib/auth";
import { queryEmployeeSummaries } from "@/lib/employeeQueries";
import { EmployeeDirectoryClient } from "@/components/EmployeeDirectoryClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const [user, params] = await Promise.all([requirePageAuth(), searchParams]);

  const initialEmployees = await queryEmployeeSummaries({
    allowedOutletIds: user.role === "MASTER" ? null : user.outletIds,
  });

  return (
    <EmployeeDirectoryClient
      user={{
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        outletIds: user.outletIds,
        outlets: user.outlets,
      }}
      outlets={user.outlets}
      initialEmployees={initialEmployees}
      openAddInitially={params.add === "1"}
    />
  );
}
