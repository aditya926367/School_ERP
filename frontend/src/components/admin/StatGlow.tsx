import { accent } from "./statCardStyles";

// Soft corner glow and coloured bottom strip
export function StatGlow({ tone }: { tone: string }) {
  const a = accent(tone);
  return (
    <>
      <span aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-8 -z-10 h-28 w-28 rounded-full bg-gradient-to-br opacity-20 blur-xl transition duration-300 group-hover:opacity-35 ${a.glow}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r ${a.bar}`} />
    </>
  );
}
