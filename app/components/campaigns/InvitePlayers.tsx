"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import Dialog from "@/app/components/ui/Dialog";
import { primaryButton } from "@/app/components/ui/formStyles";
import InviteLink from "@/app/components/campaigns/InviteLink";
import InviteFriends, { type FriendOption } from "@/app/components/campaigns/InviteFriends";

/* «Invitar jugadores»: las dos vías (enlace y amigos) en una ventana, para que la lista del grupo sea lo primero que
   se ve en Participantes. */
export default function InvitePlayers({
  campaignId,
  campaignName,
  invite,
  friends,
}: {
  campaignId: string;
  campaignName: string;
  invite: { code: string | null; expiresAt: string | null };
  friends: FriendOption[];
}) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);

  return (
    <>
      <button type="button" onClick={(e) => setOpener(e.currentTarget)} aria-haspopup="dialog" className={primaryButton}>
        <UserPlus size={16} aria-hidden="true" /> Invitar jugadores
      </button>
      {opener && (
        <Dialog title="Invitar jugadores" opener={opener} onClose={() => setOpener(null)}>
          <section aria-labelledby="inv-link" className="mb-6">
            <h4 id="inv-link" className="mb-2 font-heading font-bold">Con un enlace</h4>
            <InviteLink
              campaignId={campaignId}
              campaignName={campaignName}
              initialCode={invite.code}
              initialExpiresAt={invite.expiresAt}
            />
          </section>
          <section aria-labelledby="inv-friends" className="border-t border-line pt-5">
            <h4 id="inv-friends" className="mb-2 font-heading font-bold">A tus amigos de Roll2Go</h4>
            <InviteFriends campaignId={campaignId} friends={friends} />
          </section>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              data-autofocus
              onClick={() => setOpener(null)}
              className="min-h-10 rounded-md border border-line-strong px-4 py-2 text-sm font-semibold text-fg transition-colors hover:border-fg"
            >
              Cerrar
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
