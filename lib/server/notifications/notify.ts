import "server-only";
import { after } from "next/server";
import { connectDB } from "@/lib/models/mongodb";
import { Notification } from "@/lib/models/Notification";
import { User } from "@/lib/models/User";
import { Campaign } from "@/lib/models/Campaign";
import {
  describeNotification,
  emailPrefFor,
  wantsEmail,
  wantsMessagePreview,
  type NotificationType,
} from "@/lib/shared/notificationText";
import { sendNotificationEmail } from "@/lib/server/notifications/notifyMail";
import { isBlockedEither } from "@/lib/server/social/blocks";

type Input = {
  user: string;
  type: NotificationType;
  actor?: string;
  campaign?: string;
  post?: string;
  character?: string;
  text?: string;
  quote?: string; // solo para el correo: el texto del mensaje recibido (no se guarda en la notificación)
};

export async function countUnread(userId: string) {
  await connectDB();
  return Notification.countDocuments({ user: userId, read: false });
}

/* Mientras no se lean, estos avisos se agrupan en uno solo con contador (y se envía un único correo):
   los mensajes de la misma persona, las notas o mensajes de foro nuevos de una misma campaña y las
   respuestas a un mismo hilo del foro. */
function groupFilter(input: Input) {
  if (input.type === "message" && input.actor)
    return { type: "message", actor: input.actor };
  if (
    (input.type === "campaign_note" || input.type === "campaign_post") &&
    input.campaign
  ) {
    return { type: input.type, campaign: input.campaign };
  }
  if (input.type === "forum_reply" && input.post)
    return { type: "forum_reply", post: input.post };
  return null;
}

export async function notify(input: Input) {
  await connectDB();

  // Si hay un bloqueo entre las dos personas, no se avisa
  if (
    input.actor &&
    input.actor !== input.user &&
    (await isBlockedEither(input.user, input.actor))
  )
    return;

  const group = groupFilter(input);
  if (group) {
    const existing = await Notification.findOne({
      user: input.user,
      read: false,
      ...group,
    }).select("_id");
    if (existing) {
      await Notification.updateOne(
        { _id: existing._id },
        {
          $inc: { count: 1 },
          $set: {
            createdAt: new Date(),
            ...(input.actor ? { actor: input.actor } : {}),
          },
        },
      );
      return;
    }
  }

  await Notification.create({
    user: input.user,
    type: input.type,
    actor: input.actor,
    campaign: input.campaign,
    post: input.post,
    character: input.character,
    text: input.text,
  });

  // Correo, si el tipo lo admite y el usuario lo ha activado
  const pref = emailPrefFor(input.type);
  if (!pref) return;
  const recipient = await User.findById(input.user)
    .select("email emailPrefs")
    .lean();
  if (!recipient) return;
  if (!wantsEmail(recipient.emailPrefs, pref)) return;

  const [actor, campaign] = await Promise.all([
    input.actor
      ? User.findById(input.actor).select("username displayName").lean()
      : null,
    input.campaign
      ? Campaign.findById(input.campaign).select("name").lean()
      : null,
  ]);
  const { text, href } = describeNotification(
    { type: input.type, text: input.text, post: input.post, character: input.character },
    actor
      ? {
          username: actor.username,
          displayName: actor.displayName || actor.username,
        }
      : null,
    campaign ? { id: String(campaign._id), name: campaign.name } : null,
  );
  // El correo se envía DESPUÉS de responder, para no retrasar la acción del usuario
  after(async () => {
    try {
      // El texto del mensaje solo va en el correo si el usuario no lo ha desactivado
      const quote = pref === "messages" && !wantsMessagePreview(recipient.emailPrefs) ? undefined : input.quote;
      await sendNotificationEmail(recipient.email, text, href, quote);
    } catch (err) {
      console.error("No se pudo enviar el correo de notificación:", err);
    }
  });
}
