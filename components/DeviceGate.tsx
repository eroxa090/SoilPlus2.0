import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLang } from "@/lib/i18n/server";
import { DASHBOARD } from "@/lib/i18n/pages/dashboard";
import PageHeader from "@/components/PageHeader";

/**
 * Server component that only renders its children when the current session
 * user is a device-owner. Anonymous users are redirected to /login;
 * authenticated users without a device see a friendly upsell.
 */
export default async function DeviceGate({
  children,
  pathname,
}: {
  children: React.ReactNode;
  /** Current pathname so /login can return the user here after signing in. */
  pathname: string;
}) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(pathname)}`);
  if (!user.deviceOwner) return <UpsellLockout />;
  return <>{children}</>;
}

async function UpsellLockout() {
  const t = DASHBOARD[await getLang()].gate;
  return (
    <main className="wrap pb-20">
      <PageHeader
        place="dashboard"
        title={t.title}
        lead={t.body}
        aside={
          <div className="flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-felt">{t.buy}</Link>
            <Link href="/diagnose" className="btn btn-line">{t.tryDiagnose}</Link>
          </div>
        }
      />
      <dl className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {t.features.map(([title, desc]) => (
          <div key={title} className="border-t border-ink-900/20 pt-4">
            <dt className="text-2xl font-extrabold">{title}</dt>
            <dd className="mt-1 text-ink-500">{desc}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-10 text-ink-500">{t.free}</p>
    </main>
  );
}
