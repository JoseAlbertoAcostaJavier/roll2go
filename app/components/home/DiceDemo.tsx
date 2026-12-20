import DiceRoller from "@/app/components/ui/DiceRoller";

/* «Prueba una tirada»: el lanzador de dados de siempre, en un bloque compacto (funciona sin cuenta). Una sola tarjeta: el
   lanzador va sin la suya (auditoría UI/UX 30-11, HOME-06). */
export default function DiceDemo() {
  return (
    <section aria-labelledby="dice-title" className="mx-auto max-w-app px-5 pt-16 sm:pt-20">
      <div className="grid items-center gap-8 rounded-xl border border-line bg-panel p-5 sm:p-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
        <div>
          <h2 id="dice-title" className="font-heading text-2xl font-bold sm:text-3xl">Prueba una tirada</h2>
          <p className="mt-2 max-w-[42ch] text-muted">
            Lanza un d20 o escribe tu propia tirada con modificador, como <span className="font-mono text-fg">2d6+3</span>.
            Sin cuenta y al momento.
          </p>
        </div>
        <DiceRoller bare />
      </div>
    </section>
  );
}
