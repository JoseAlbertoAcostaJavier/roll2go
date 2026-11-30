"use client";

import { Fragment, type ReactNode } from "react";
import { useDistanceUnit } from "@/app/components/ui/DistanceUnit";
import { localizeDistances } from "@/lib/utils/distance";
import { splitInlineTables } from "@/lib/utils/inlineTables";
import VideoFrame from "@/app/components/ui/VideoFrame";
import { parseBbcode, plainText, safeUrl, videoEmbedUrl, type BbNode } from "@/lib/utils/bbcode";

// Quita los saltos de línea del principio y del final de un elemento de lista
function trimItem(nodes: BbNode[]): BbNode[] {
  const out = [...nodes];
  const first = out[0];
  if (first?.type === "text") out[0] = { type: "text", text: first.text.replace(/^\s+/, "") };
  const last = out[out.length - 1];
  if (last?.type === "text") out[out.length - 1] = { type: "text", text: last.text.replace(/\s+$/, "") };
  return out;
}

const linkClass = "text-brand-soft underline hover:text-fg";

const isHeading = (n: BbNode | undefined) => n?.type === "el" && n.tag === "h";

function render(nodes: BbNode[]): ReactNode[] {
  return nodes.map((n, i) => {
    // Un título ya separa por sí mismo: se quitan los saltos de línea que lo rodean para no duplicar el espacio
    if (n.type === "text") {
      let text = n.text;
      if (isHeading(nodes[i - 1])) text = text.replace(/^[ \t]*\n/, "");
      if (isHeading(nodes[i + 1])) text = text.replace(/\n\s*$/, "");
      return text;
    }
    if (n.type === "ref")
      return <span key={i} className="font-semibold text-brand-soft">{render(n.children)}</span>;

    switch (n.tag) {
      case "b":
        return <strong key={i}>{render(n.children)}</strong>;
      case "i":
        return <em key={i}>{render(n.children)}</em>;
      // Título de sección: Plus Jakarta Sans en mayúsculas con el trazo rojo de la marca (24 × 2 px) debajo
      case "h":
        return (
          <h2
            key={i}
            className="mb-3 mt-8 font-heading text-xl font-extrabold uppercase leading-snug tracking-wide text-fg after:mt-2 after:block after:h-0.5 after:w-6 after:bg-brand"
          >
            {plainText(n.children).trim()}
          </h2>
        );

      case "url": {
        const label = plainText(n.children);
        const href = safeUrl(n.arg ?? label, ["http:", "https:", "mailto:"]);
        if (!href) return <span key={i}>{render(n.children)}</span>;
        return (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={linkClass}>
            {n.arg ? render(n.children) : label}
          </a>
        );
      }

      case "img": {
        const src = safeUrl(plainText(n.children));
        if (!src) return null;
        // [img=descripción]url[/img] da el texto alternativo; sin él, al menos se anuncia que hay una imagen
        // eslint-disable-next-line @next/next/no-img-element
        return <img key={i} src={src} alt={n.arg?.trim() || "Imagen adjunta"} loading="lazy" referrerPolicy="no-referrer" className="my-2 max-h-[32rem] max-w-full rounded-md" />;
      }

      case "video": {
        const raw = plainText(n.children);
        const embed = videoEmbedUrl(raw);
        if (embed) return <VideoFrame key={i} src={embed} />;
        const href = safeUrl(raw);
        return href ? (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={linkClass}>
            {href}
          </a>
        ) : null;
      }

      case "list": {
        const items = n.children.filter((c) => c.type === "el" && c.tag === "*");
        const Tag = n.arg === "1" ? "ol" : "ul";
        return (
          <Tag key={i} className={`my-2 pl-6 ${n.arg === "1" ? "list-decimal" : "list-disc"}`}>
            {render(items)}
          </Tag>
        );
      }
      case "*":
        return <li key={i}>{render(trimItem(n.children))}</li>;

      default:
        return null;
    }
  });
}

// Texto de reglas, foro y diario: en Literata (la voz de lectura del pergamino, DESIGN.md)
/* Las tablas escritas en línea (cabecera en negrita con columnas separadas por « · » y una fila por línea, como los linajes
   de las especies) se pintan como tablas de verdad; antes se leían como texto corrido (auditoría UI/UX 30-11, COMP-03). */
export default function Bbcode({ source, className = "", variant = "rules" }: {
  source: string;
  className?: string;
  /** «rules» (por defecto): texto de reglas y descripciones del compendio, en Literata y con las distancias en la unidad
      elegida. «user»: lo que escriben los usuarios (foro, diario, campaña, noticias, historia), en la letra de la
      interfaz y tal cual (auditoría UI/UX 30-11, CAMP-07 y COMP-10). */
  variant?: "rules" | "user";
}) {
  const unit = useDistanceUnit();
  const rules = variant === "rules";
  const parts = splitInlineTables(rules ? localizeDistances(source, unit) : source);
  return (
    <div className={`whitespace-pre-wrap break-words leading-relaxed ${rules ? "font-prose" : "font-body"} ${className}`}>
      {parts.map((p, i) =>
        p.type === "text" ? (
          <Fragment key={i}>{render(parseBbcode(p.text))}</Fragment>
        ) : (
          <div key={i} className="my-3 overflow-x-auto whitespace-normal rounded-lg border border-line font-body">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-panel-raised text-xs text-muted">
                <tr>{p.table.head.map((h, j) => <th key={j} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {p.table.rows.map((row, r) => (
                  <tr key={r} className="align-top">
                    {row.map((c, j) => j === 0
                      ? <th key={j} scope="row" className="px-3 py-2 font-semibold text-fg">{c}</th>
                      : <td key={j} className="px-3 py-2 text-fg/90">{render(parseBbcode(c))}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </div>
  );
}