import Link from "next/link";
import { cn, filterButtonClass, filterPrimaryButtonClass, filterSelectedClass } from "./filterStyles";

const destinations = [
  ["/settings", "Preferences"],
  ["/change-password", "Password"],
  ["/settings/email", "Email delivery"],
  ["/settings/webhooks", "Webhooks"],
  ["/settings/pricing-alerts", "Price alerts"],
  ["/settings/connections", "Connected accounts"],
] as const;

export function AccountSettingsNav({ current }: { current: (typeof destinations)[number][0] }) {
  return (
    <nav aria-label="Account and settings" className="flex flex-wrap items-center gap-2">
      {destinations.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
          className={cn(filterButtonClass, current === href && filterSelectedClass)}>{label}</Link>
      ))}
    </nav>
  );
}
