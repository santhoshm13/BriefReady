import { FileCheck2 } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 px-8 py-28 text-slate-100">
      <section className="mx-auto max-w-xl">
        <FileCheck2 className="mb-6 text-teal-300" size={42} />
        <h1 className="text-5xl font-semibold tracking-tight">BriefReady</h1>
        <p className="mt-4 text-lg text-slate-300">Development workspace for Team ARISTOS</p>
        <p className="mt-10 border-t border-slate-700 pt-6 text-slate-400">
          Start with the shared types in <code>lib/contracts.ts</code> and the example
          data in <code>tests/fixtures/bakery.ts</code>.
        </p>
      </section>
    </main>
  );
}
