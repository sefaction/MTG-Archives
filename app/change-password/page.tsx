export const dynamic = "force-dynamic";
import { AccountSettingsNav } from "@/components/AccountSettingsNav";
import { safeLocalReturnPath } from "@/lib/local-return-path";
import { filterInputClass } from "@/components/filterStyles";
import bcrypt from "bcryptjs";
import { Nav } from "@/components/Nav";
import {
  getCurrentUser,
  hashPassword,
  updatePasswordAndSession,
} from "@/lib/auth";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/feedback/SubmitButton";

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  async function changePassword(fd: FormData) {
    "use server";
    const currentUser = await getCurrentUser();
    if (!currentUser) redirect("/login");
    const returnTo = safeLocalReturnPath(fd.get("returnTo"));
    const retry = (reason: string) => `/change-password?error=${reason}&next=${encodeURIComponent(returnTo)}`;
    const current = String(fd.get("currentPassword") || "");
    const next = String(fd.get("newPassword") || "");
    const confirm = String(fd.get("confirmPassword") || "");
    if (next !== confirm) redirect(retry("mismatch"));
    const ok = await bcrypt.compare(current, currentUser.passwordHash);
    if (!ok) redirect(retry("current"));
    if (next.length < 8) redirect(retry("length"));
    const passwordHash = await hashPassword(next);
    await updatePasswordAndSession(currentUser, passwordHash);
    redirect(returnTo);
  }
  return (
    <main className="task-workspace mx-auto max-w-lg p-8">
      <Nav />
      {!user.forcePasswordChange && <AccountSettingsNav current="/change-password" />}
      <div className="account-form">
        <h1 className="collection-heading mb-4">Change Password</h1>
        {user.forcePasswordChange ? (
          <p className="mb-3 rounded border border-amber-800 bg-amber-950/40 p-3">
            You must change your temporary password before continuing.
          </p>
        ) : null}
        {params.error ? (
          <p role="alert" id="password-error" className="account-error mb-3">
            {params.error === "current" ? "Check your current password." : params.error === "length" ? "Use at least eight characters." : "Enter the same new password in both fields."}
          </p>
        ) : null}
        <form
          action={changePassword}
          className="app-panel space-y-4 p-5"
        >
          <input type="hidden" name="returnTo" value={safeLocalReturnPath(params.next || (user.forcePasswordChange ? "/dashboard" : "/settings"))} />
          <label className="block text-sm">
            Current password
            <input
              name="currentPassword"
              autoComplete="current-password"
              autoFocus={params.error === "current"}
              aria-invalid={params.error === "current"}
              aria-describedby={params.error === "current" ? "password-error" : undefined}
              type="password"
              required
              className={`${filterInputClass} mt-1 w-full`}
            />
          </label>
          <label className="block text-sm">
            New password
            <input
              name="newPassword"
              autoComplete="new-password"
              autoFocus={params.error === "length"}
              aria-invalid={params.error === "length"}
              aria-describedby={params.error === "length" ? "password-error" : undefined}
              type="password"
              minLength={8}
              required
              className={`${filterInputClass} mt-1 w-full`}
            />
          </label>
          <label className="block text-sm">
            Confirm new password
            <input
              name="confirmPassword"
              autoComplete="new-password"
              autoFocus={params.error === "mismatch"}
              aria-invalid={params.error === "mismatch"}
              aria-describedby={params.error === "mismatch" ? "password-error" : undefined}
              type="password"
              minLength={8}
              required
              className={`${filterInputClass} mt-1 w-full`}
            />
          </label>
          <SubmitButton
            pendingLabel="Changing password…"
            className="inventory-add-action w-full"
          >
            Change password
          </SubmitButton>
        </form>
      </div>
    </main>
  );
}
