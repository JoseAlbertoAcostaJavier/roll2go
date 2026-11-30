import "server-only";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { AssistantFeedback } from "@/lib/models/AssistantFeedback";

export type FeedbackInput = { key: unknown; question: unknown; answer: unknown; rating: unknown; reason?: unknown };
export type FeedbackResult = { ok: true } | { ok: false; status: number; error: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Guarda (o sustituye) la valoración de una respuesta. Solo valida forma: no hace falta autorizar la conversación,
    porque se guarda lo que el usuario vio y siempre bajo su id. */
export async function saveFeedback(userId: string, input: FeedbackInput): Promise<FeedbackResult> {
  if (!mongoose.isValidObjectId(userId)) return { ok: false, status: 401, error: "Inicia sesión." };
  const rating = input.rating === "up" || input.rating === "down" ? input.rating : null;
  const key = text(input.key, 120);
  const answer = text(input.answer, 6000);
  if (!rating || !key || !answer) return { ok: false, status: 400, error: "Valoración no válida." };
  const question = text(input.question, 1000);
  const hash = createHash("sha256").update(`${key}\n${question}\n${answer}`).digest("hex");
  await connectDB();
  await AssistantFeedback.updateOne(
    { user: new mongoose.Types.ObjectId(userId), hash },
    { $set: { rating, reason: text(input.reason, 300), key, question, answer } },
    { upsert: true },
  );
  return { ok: true };
}

/** Borra las valoraciones de un usuario (al borrar la cuenta). */
export async function deleteAllFeedback(userId: string): Promise<void> {
  if (!mongoose.isValidObjectId(userId)) return;
  await connectDB();
  await AssistantFeedback.deleteMany({ user: new mongoose.Types.ObjectId(userId) });
}
