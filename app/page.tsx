export const dynamic = "force-dynamic";
import { Nav } from "@/components/Nav";
import { filterButtonClass } from "@/components/filterStyles";
import Link from "next/link";

export default function HomePage() {
  const appName = process.env.NEXT_PUBLIC_APP_NAME || "MTG Inventory";
  return (
    <main className="min-w-0 space-y-4 p-4 sm:p-8">
      <Nav />
      <section className="app-panel space-y-5 p-5 sm:p-8">
        <h1 className="collection-heading">{appName}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/inventory" className="inventory-add-action">My collection</Link>
          <Link href="/public/inventory" className={filterButtonClass}>Browse public cards</Link>
        </div>
      </section>
    </main>
  );
}
