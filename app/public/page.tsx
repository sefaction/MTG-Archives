import { filterButtonClass } from "@/components/filterStyles";
import Link from "next/link";
import { PublicNav } from "@/components/PublicNav";

export const dynamic = "force-dynamic";

export default function PublicHomePage() {
  return (
    <main className="min-w-0 space-y-4 p-4 sm:p-8">
      <PublicNav active="home" />
      <section className="app-panel p-5 sm:p-8 space-y-5">
        <h1 className="collection-heading">Public collections</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/public/inventory" className="inventory-add-action">
            Browse cards
          </Link>
          <Link href="/public/decks" className={filterButtonClass}>
            Browse decks
          </Link>
        </div>
      </section>
    </main>
  );
}
