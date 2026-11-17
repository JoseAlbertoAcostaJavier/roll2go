import Link from "next/link";
import NextSessionCard from "@/app/components/campaigns/NextSessionCard";
import DraftCard from "@/app/components/characters/DraftCard";
import HomeNews from "@/app/components/home/HomeNews";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";

const HOUR = 60 * 60 * 1000;

/* Datos de ejemplo de las maquetas: inventados, nunca de usuarios reales. Las fechas se calculan al pintar la página
   para que la sesión de ejemplo siempre sea «la próxima». */
function exampleData(now: number) {
  const nextSaturday = new Date(now);
  nextSaturday.setUTCDate(nextSaturday.getUTCDate() + ((6 - nextSaturday.getUTCDay() + 7) % 7 || 7));
  nextSaturday.setUTCHours(17, 0, 0, 0);
  const ago = (h: number) => new Date(now - h * HOUR).toISOString();
  return {
    draft: {
      id: "ejemplo",
      href: "/sign_up",
      systemId: "dnd-2024",
      systemName: "D&D 5.5 (2024)",
      campaign: { id: "ejemplo", name: "La mina perdida", available: true },
      name: "Lyra Vientoalto",
      line: "Elfa · Maga 1",
      classIcon: "wizard",
      stepsDone: 5,
      stepsTotal: 7,
      updatedAt: ago(2),
    },
    session: { at: nextSaturday.toISOString(), place: "Casa de Ana", note: "Traed las fichas subidas a nivel 4.", rsvp: [
      { userId: "ana", answer: "yes" as const },
      { userId: "leo", answer: "maybe" as const },
    ] },
    people: [
      { id: "dm", displayName: "Marta" },
      { id: "ana", displayName: "Ana" },
      { id: "leo", displayName: "Leo" },
      { id: "tu", displayName: "Tú" },
    ],
    news: [
      { id: "n1", type: "example", read: false, createdAt: ago(0.2), text: "Ana te ha enviado una solicitud de amistad.", href: "/sign_up", actor: null },
      { id: "n2", type: "example", read: false, createdAt: ago(3), text: "Leo ha escrito en el foro de La mina perdida.", href: "/sign_up", actor: null },
      { id: "n3", type: "example", read: true, createdAt: ago(26), text: "Marta ha fijado la próxima sesión de La mina perdida.", href: "/sign_up", actor: null },
    ],
  };
}

/* Maqueta: el componente real, sin interacción (inert) y oculto a los lectores de pantalla, que leen el texto de al
   lado. Se rotula como ejemplo para que no se confunda con datos de nadie. */
function Mockup({ children }: { children: React.ReactNode }) {
  return (
    <figure>
      <div inert aria-hidden="true" className="select-none">
        {children}
      </div>
      <figcaption className="mt-2 text-meta text-muted">Datos de ejemplo</figcaption>
    </figure>
  );
}

/* Portada sin sesión: qué hace Roll2Go en tres bloques, cada uno con una maqueta hecha con los componentes de la app,
   y una llamada final a crear la cuenta. Breve a propósito. */
export default function LandingFeatures() {
  // eslint-disable-next-line react-hooks/purity -- página dinámica: la fecha de ejemplo se calcula en cada visita
  const ex = exampleData(Date.now());
  const block = "flex flex-col gap-4";
  const title = "font-heading text-lg font-bold text-fg";
  const text = "text-sm text-muted";
  return (
    <>
      <section aria-labelledby="features-title" className="pb-16">
        <h2 id="features-title" className="mb-6 font-heading text-2xl font-bold">Todo lo de tu mesa, en un sitio</h2>
        <div className="grid gap-10 lg:grid-cols-3 lg:gap-8">
          <div className={block}>
            <div>
              <h3 className={title}>Crea personajes paso a paso</h3>
              <p className={`${text} mt-1`}>El creador te guía con las reglas de D&D 5.5: especie, clase, trasfondo y conjuros. Si lo dejas a medias, se guarda como borrador.</p>
            </div>
            <Mockup>
              <DraftCard draft={ex.draft} />
            </Mockup>
          </div>
          <div className={block}>
            <div>
              <h3 className={title}>Organiza tus campañas</h3>
              <p className={`${text} mt-1`}>Fija la próxima sesión, mira quién asiste y lleva el grupo y las notas de la campaña.</p>
            </div>
            <Mockup>
              <NextSessionCard
                campaignId="ejemplo"
                campaign={{ id: "ejemplo", name: "La mina perdida" }}
                session={ex.session}
                isDm={false}
                dmId="dm"
                userId="tu"
                people={ex.people}
                hadSession={false}
              />
            </Mockup>
          </div>
          <div className={block}>
            <div>
              <h3 className={title}>Comparte aventuras con tu grupo</h3>
              <p className={`${text} mt-1`}>Añade a tus amigos, escribíos mensajes y enseña tus personajes en tu perfil.</p>
            </div>
            <Mockup>
              <div className="rounded-xl border border-line bg-surface p-4">
                <HomeNews items={ex.news} />
              </div>
            </Mockup>
          </div>
        </div>
      </section>

      <section aria-labelledby="cta-title" className="mb-16 flex flex-wrap items-center justify-between gap-6 rounded-xl border border-line bg-panel p-6 sm:p-8">
        <div className="min-w-0">
          <h2 id="cta-title" className="font-heading text-2xl font-bold">Tu próxima partida empieza aquí</h2>
          <p className="mt-1 text-sm text-muted">Crea tu cuenta, haz tu primer personaje y únete a la mesa de tu grupo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/sign_up" className={primaryButton}>Empieza a crear</Link>
          <Link href="/sign_in" className={secondaryButton}>Iniciar sesión</Link>
        </div>
      </section>
    </>
  );
}
