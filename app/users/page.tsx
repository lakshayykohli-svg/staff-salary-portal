import { requireMasterPageAuth } from "@/lib/auth";
import { decryptPasswordForAdminView } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import type { ManagedUserItem } from "@/lib/types";
import { UsersClient } from "@/components/UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const currentUser = await requireMasterPageAuth();

  const [outlets, users] = await Promise.all([
    prisma.outlet.findMany({
      select: { id: true, name: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        username: true,
        encryptedPassword: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        outlets: {
          select: {
            outlet: { select: { id: true, name: true } },
          },
          orderBy: { outlet: { createdAt: "asc" } },
        },
        _count: { select: { uploadedSlips: true } },
      },
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const initialUsers: ManagedUserItem[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    username: u.username,
    viewablePassword: decryptPasswordForAdminView(u.encryptedPassword),
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
    outlets: u.outlets.map((o) => o.outlet),
    uploadedSlipsCount: u._count.uploadedSlips,
  }));

  return (
    <UsersClient
      currentUser={{
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username,
        role: currentUser.role,
        outletIds: currentUser.outletIds,
        outlets: currentUser.outlets,
      }}
      outlets={outlets}
      initialUsers={initialUsers}
    />
  );
}
