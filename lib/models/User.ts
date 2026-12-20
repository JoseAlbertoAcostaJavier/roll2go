import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true },
    usernameLower: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    email: { type: String, required: true, unique: true, lowercase: true },
    // select: false -> no se devuelve en las consultas salvo que se pida con .select("+passwordHash")
    passwordHash: { type: String, required: true, select: false },
    verified: { type: Boolean, default: false },
    // Verificación del correo: se guarda el HASH del token (nunca el token) y cuándo caduca
    verifyTokenHash: { type: String, select: false, index: true, sparse: true },
    verifyTokenExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false, index: true, sparse: true },
    resetTokenExpires: { type: Date, select: false },
    // Libros de reglas que el usuario posee (ids de `Book`). Se editarán desde el perfil.
    ownedBooks: { type: [String], default: [] },

    // Perfil público
    displayName: { type: String, trim: true, maxlength: 40, default: "" },
    pronouns: { type: String, trim: true, maxlength: 30, default: "" },
    location: { type: String, trim: true, maxlength: 60, default: "" },
    bio: { type: String, maxlength: 500, default: "" },
    avatarId: { type: mongoose.Schema.Types.ObjectId, ref: "CampaignImage" },
    // Preferencias de jugador, todas opcionales: si busca grupo, sus sistemas favoritos (ids de lib/utils/systems.ts)
    // y desde qué año juega
    lookingForGroup: { type: Boolean, default: false },
    favoriteSystems: { type: [String], default: [] },
    playingSince: { type: Number, default: null },
    // Portada del perfil (lib/shared/profile.ts): "rotate" (un retrato de sus personajes al azar en cada visita), "none"
    // o el id de uno de sus personajes con retrato
    banner: { type: String, default: "rotate" },
    // Portada propia (banner = "custom"): imagen subida por el usuario, que puede ser un GIF animado
    bannerImageId: { type: mongoose.Schema.Types.ObjectId, ref: "CampaignImage" },
    bannerAnimated: { type: Boolean, default: false },
    // Encuadre de la portada (`BannerFocus`): punto visible en % y zoom; se aplica con CSS, no recorta la imagen
    // Personajes destacados del perfil (hasta MAX_FEATURED, en el orden elegido): se ven en grande en su resumen
    featuredCharacters: { type: [mongoose.Schema.Types.ObjectId], ref: "Character", default: [] },
    bannerFocus: {
      type: new mongoose.Schema({ x: Number, y: Number, zoom: Number }, { _id: false }),
      default: undefined,
    },
    // Quién ve cada apartado del perfil (lib/shared/profile.ts): todos, solo amigos o solo uno mismo
    privacy: {
      characters: { type: String, enum: ["everyone", "friends", "nobody"], default: "friends" },
      friends: { type: String, enum: ["everyone", "friends", "nobody"], default: "friends" },
      location: { type: String, enum: ["everyone", "friends", "nobody"], default: "everyone" },
    },
    // Cambio de correo pendiente de confirmar (reutiliza verifyTokenHash y verifyTokenExpires)
    pendingEmail: { type: String, select: false, lowercase: true },
    // Si, además de en Roll2Go, la notificación llega por correo
    emailPrefs: {
      campaigns: { type: Boolean, default: true },
      messages: { type: Boolean, default: false },
      // Si el correo de un mensaje directo incluye lo que te han escrito (sin valor = sí)
      messagePreview: Boolean,
      social: { type: Boolean, default: true },
      // Por tipo de aviso de campaña. Sin valor = se usa "campaigns"
      campaignTypes: {
        notes: Boolean,
        forum: Boolean,
        invites: Boolean,
        removals: Boolean,
        dm: Boolean,
      },
    },
    // Búsqueda por prefijo del nombre visible (copia en minúsculas; se rellena al guardar el perfil)
    displayNameLower: { type: String, default: "", index: true },
    // Si el usuario es administrador o no (para poder acceder al panel de administración)
    role: { type: String, enum: ["user", "admin"], default: "user" },
    // Moderación: historial de advertencias y baneo permanente (con bannedAt la cuenta no puede entrar)
    warnings: {
      type: [
        {
          reason: { type: String, required: true, maxlength: 500 },
          by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    bannedAt: { type: Date, default: null },
    // Las sesiones abiertas antes de esta fecha dejan de valer (se pone al cambiar la contraseña)
    sessionsValidFrom: { type: Date, default: null },
    banReason: { type: String, maxlength: 500, default: "" },
    bannedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true, // Esto crea automáticamente createdAt y updatedAt
  },
);

// Borra las cuentas SIN verificar pasadas 24 horas (no toca las que ya están verificadas)
UserSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24, partialFilterExpression: { verified: false } },
);
// En Next.js, los modelos pueden compilarse varias veces.
// Esta línea comprueba si ya existe antes de crearlo.
// En desarrollo, si el modelo ya compilado tiene un esquema distinto (se añadieron campos con `next dev` arrancado), se
// descarta y se compila de nuevo: si no, Mongoose quita en silencio los campos nuevos al guardar (pasó con las
// preferencias de jugador y la privacidad del perfil). Solo cuando difiere: Next carga este archivo una vez por cada
// parte del servidor, y borrar siempre el modelo dejaba el de otra parte sin conexión («buffering timed out»).
// (el compilado añade `_id`, `__v` y las fechas: se mira solo si le falta alguno de los campos de este esquema)
const stale = !!mongoose.models.User && Object.keys(UserSchema.paths).some((p) => !mongoose.models.User.schema.path(p));
if (process.env.NODE_ENV !== "production" && stale) mongoose.deleteModel("User");
export const User = mongoose.models.User || mongoose.model("User", UserSchema);
