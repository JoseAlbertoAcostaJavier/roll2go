import { Fragment } from "react";
import { parseChatText, type Inline } from "@/lib/shared/chatText";
import { splitReferences, type ChatRef } from "@/lib/shared/references";
import ChatRefLink from "./ChatRefLink";

// Referencias al compendio validadas por el servidor (fase 4) y la campaña del contexto (para la vista previa)
type Refs = { refs?: ChatRef[]; campaignId?: string };

// Respuesta del Asistente de Rol: párrafos con aire entre ellos, listas con viñetas y **negrita**. Todo son elementos
// de React a partir del texto: nada de HTML del modelo llega a la página.
export default function ChatText({ text, refs, campaignId }: { text: string } & Refs) {
  const r: Refs = { refs, campaignId };
  return (
    <div className="space-y-2.5">
      {parseChatText(text).map((b, i) =>
        b.type === "p" ? (
          <p key={i}>
            {b.lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <InlineText parts={line} {...r} />
              </Fragment>
            ))}
          </p>
        ) : (
          <List key={i} ordered={b.type === "ol"} items={b.items} {...r} />
        ),
      )}
    </div>
  );
}

function List({ ordered, items, ...r }: { ordered: boolean; items: Inline[][] } & Refs) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-brand-soft`}>
      {items.map((item, i) => (
        <li key={i} className="pl-0.5">
          <InlineText parts={item} {...r} />
        </li>
      ))}
    </Tag>
  );
}

function InlineText({ parts, ...r }: { parts: Inline[] } & Refs) {
  return parts.map((p, i) =>
    p.bold ? (
      <strong key={i} className="font-semibold text-fg/95"><WithRefs text={p.text} {...r} /></strong>
    ) : (
      <WithRefs key={i} text={p.text} {...r} />
    ),
  );
}

// Las marcas `[[ref:N|texto]]` del servidor: enlace o vista previa si N es una referencia válida; si no, solo el texto
function WithRefs({ text, refs = [], campaignId }: { text: string } & Refs) {
  return splitReferences(text, refs.length).map((part, i) =>
    part.ref === undefined ? (
      <Fragment key={i}>{part.text}</Fragment>
    ) : (
      <ChatRefLink key={i} text={part.text} refInfo={refs[part.ref]} campaignId={campaignId} />
    ),
  );
}
