import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Server-side guard: only authenticated administrators can render anything under /admin. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") {
    return (
      <div className="temple-glow flex min-h-[calc(100svh-4rem)] items-center justify-center px-5 py-16">
        <div className="panel max-w-lg p-8 text-center">
          <p className="text-4xl">🔒</p>
          <h1 className="gold-text mt-4 text-3xl font-bold">Access restricted</h1>
          <p className="mt-4 text-amber-100/75">
            The owner dashboard is only for authorised administrators. Your account does not have that permission.
          </p>
          <Link href="/" className="btn-ghost mt-6">
            Return home
          </Link>
        </div>
      </div>
    );
  }
  return <div className="temple-glow min-h-[calc(100svh-4rem)]">{children}</div>;
}
