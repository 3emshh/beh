/**
 * Generate the three Web Push (VAPID) environment variables.
 *
 *   npm run push:keys
 *   npm run push:keys -- --subject=mailto:contact@boutique.dz
 *
 * It PRINTS the three lines to paste into .env.local and nothing else: like
 * `npm run admin:password`, it never writes to .env.local, never appends to any
 * file, and never keeps the private key anywhere. A script that edits .env.local
 * would sooner or later overwrite DATABASE_URL.
 *
 * WHAT THESE KEYS ARE. A VAPID pair identifies THIS server to the push services
 * (Google, Mozilla, Apple) - it is not an account, there is nothing to sign up
 * for, and no personal data ever reaches those services: the notification body
 * is encrypted end to end with keys the owner's browser generated, and the push
 * service only ever sees an opaque blob. That is why Web Push is allowed here
 * while every other third-party runtime call is not.
 *
 * ROTATION IS DESTRUCTIVE, and this is the one thing to know before re-running
 * it: every subscription in `push_subscription` was made against the OLD public
 * key and stops working the moment the pair changes. After a rotation the owner
 * must open /admin and tap "Activer les notifications" again on each device.
 * Generate once, keep the pair, and back it up with the database.
 *
 * Console output is deliberately accent-free ASCII: Windows terminals still
 * default to a codepage that mangles "e accent aigu" in a copy-paste.
 */
import webpush from "web-push";

/** Accepted by the VAPID spec (and by web-push's own validation). */
const DEFAULT_SUBJECT = "mailto:contact@example.com";

function parseArgs(argv: string[]): { subject: string } {
  let subject = DEFAULT_SUBJECT;

  for (const arg of argv) {
    if (arg.startsWith("--subject=")) {
      subject = arg.slice("--subject=".length).trim();
    } else {
      throw new Error(`Option inconnue : ${arg}`);
    }
  }

  // The same rule web-push enforces at send time, checked here so a typo is
  // caught while the line is being generated and not on the first order.
  if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) {
    throw new Error(
      `VAPID_SUBJECT invalide : ${subject}. Attendu "mailto:adresse@exemple.dz" ou "https://boutique.exemple.dz".`,
    );
  }

  return { subject };
}

function main(): void {
  const { subject } = parseArgs(process.argv.slice(2));
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();

  const out = console.log;

  out("");
  out("A coller dans .env.local (fichier jamais commite), sans guillemets :");
  out("");
  out(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}`);
  out(`VAPID_PRIVATE_KEY=${privateKey}`);
  out(`VAPID_SUBJECT=${subject}`);
  out("");
  out("Puis redemarrez le serveur et ouvrez /admin pour activer les notifications");
  out("sur le telephone de la gerante.");
  out("");
  out("Gardez la paire : en la regenerant, tous les appareils deja abonnes");
  out("cessent de recevoir les notifications et doivent etre reactives un par un.");
  out("");
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
