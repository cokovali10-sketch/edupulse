import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { rolePermissions } from "@/lib/rbac";
import { get } from "@/lib/db";
import { unreadCount } from "@/lib/notifications";
import { AppShell, type ShellUser } from "@/components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const permissions = [...rolePermissions(user.role)];
  const org = user.orgId ? get<{ name: string }>("SELECT name FROM organizations WHERE id = ?", user.orgId) : undefined;
  const student = get<{ id: number; slug: string | null }>(
    "SELECT s.id, p.slug FROM students s LEFT JOIN portfolios p ON p.student_id = s.id WHERE s.user_id = ?",
    user.id,
  );
  const shellUser: ShellUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarColor: user.avatarColor,
    isDemo: user.isDemo,
    orgName: org?.name ?? null,
    portfolioSlug: student?.slug ?? null,
    studentId: student?.id ?? null,
  };
  let unread = 0;
  try {
    unread = unreadCount(user.id);
  } catch {
    unread = 0;
  }
  return (
    <AppShell user={shellUser} permissions={permissions} unread={unread}>
      {children}
    </AppShell>
  );
}
