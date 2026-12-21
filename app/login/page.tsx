export const dynamic = "force-dynamic";
import { filterInputClass } from "@/components/filterStyles";
import { getCurrentUser, login } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SubmitButton } from "@/components/feedback/SubmitButton";
import { safeLocalReturnPath } from "@/lib/local-return-path";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  const next = safeLocalReturnPath(params.next || params.returnTo);
  if (user) {
    const target = /^\/login\/?(?:[?#]|$)/.test(next) ? "/dashboard" : next;
    redirect(user.forcePasswordChange ? `/change-password?next=${encodeURIComponent(target)}` : target);
  }
  async function doLogin(formData: FormData) {
    "use server";
    const returnTo = safeLocalReturnPath(formData.get("returnTo"));
    const result = await login(
      String(formData.get("identifier") || ""),
      String(formData.get("password") || ""),
    );
    if (result.ok)
      redirect(result.forcePasswordChange ? `/change-password?next=${encodeURIComponent(returnTo)}` : returnTo);
    redirect(`/login?error=1&next=${encodeURIComponent(returnTo)}`);
  }

  return (
    <main className="mx-auto max-w-lg p-8">
      <Nav />
      <div className="account-form space-y-4">
      <h1 className="collection-heading">Log in</h1>
      {params.error ? (
        <p id="login-error" role="alert" className="account-error">
          Unable to log in. Check your username or email and password.
        </p>
      ) : null}
      <form
        action={doLogin}
        className="app-panel space-y-4 p-5"
      >
        <input
          type="hidden"
          name="returnTo"
          value={next}
        />
        <label className="block text-sm">
          Username or email
          <input
            name="identifier"
            autoComplete="username"
            autoFocus={Boolean(params.error)}
            aria-describedby={params.error ? "login-error" : undefined}
            required
            className={`${filterInputClass} mt-1 w-full`}
          />
        </label>
        <label className="block text-sm">
          Password
          <input
            name="password"
            autoComplete="current-password"
            type="password"
            required
            className={`${filterInputClass} mt-1 w-full`}
          />
        </label>
        <SubmitButton
          pendingLabel="Signing in…"
          className="inventory-add-action w-full"
        >
          Log in
        </SubmitButton>
      </form>
      <Link href="/public/inventory" className="inline-block underline">Browse public cards</Link>
      </div>
    </main>
  );
}
