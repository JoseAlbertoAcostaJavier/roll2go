import type { ReactNode } from "react";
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
export default function Bbcode({ source, className = "" }: { source: string; className?: string }) {
  return <div className={`whitespace-pre-wrap break-words font-prose leading-relaxed ${className}`}>{render(parseBbcode(source))}</div>;
}