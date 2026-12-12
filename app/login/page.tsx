import { redirect } from "next/navigation";
import { getSessionStatus } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ revoked?: string }>;
}) {
  const session = await getSessionStatus();
  if (session.status === "authenticated") {
    redirect("/");
  }

  const params = await searchParams;
  const initialError =
    params.revoked === "1" || session.status === "revoked"
      ? "Your access has been revoked. Contact Admin."
      : undefined;

  return <LoginForm initialError={initialError} />;
}
