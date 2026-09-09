/**
 * Generate the three admin environment variables.
 *
 *   npm run admin:password                          -> invents a strong password
 *   npm run admin:password -- "mon mot de passe"    -> hashes the one you chose
 *   npm run admin:password -- "mon mot de passe" --username=patronne
 *   npm run admin:password -- "court" --force        -> accepts a short one anyway
 *
 * It PRINTS the lines to paste into .env.local and nothing else: it never writes
 * to .env.local, never appends to any file and never stores the clear password
 * anywhere. That is deliberate - a script that edits .env.local would sooner or
 * later overwrite DATABASE_URL, and a password written to disk by a tool is a
 * password nobody ever rotates.
 */
import { hashPassword, generateSecret } from "../src/lib/admin/password";

/**
 * Minimum length for a password the owner chose herself. This is a REFUSAL, not
 * a warning: /admin is reachable from the whole internet, the login throttle is
 * a speed bump and not a lock, so the password is the actual defence. `--force`
 * exists for the case she insists.
 */
const MIN_LENGTH = 12;
const DEFAULT_USERNAME = "patronne";

function parseArgs(argv: string[]): {
  password: string | null;
  username: string;
  force: boolean;
} {
  let username = DEFAULT_USERNAME;
  let force = false;
  const positional: string[] = [];

  for (const arg of argv) {
    if (arg.startsWith("--username=")) {
      username = arg.slice("--username=".length).trim();
    } else if (arg === "--force") {
      force = true;
    } else if (arg.startsWith("--")) {
      throw new Error(`Option inconnue : ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length > 1) {
    throw new Error(
      'Un seul mot de passe attendu. Mettez-le entre guillemets s\'il contient des espaces.',
    );
  }
  if (!username) throw new Error("--username= ne peut pas etre vide.");

  return { password: positional[0] ?? null, username, force };
}

async function main() {
  const { password: given, username, force } = parseArgs(process.argv.slice(2));

  if (given !== null && given.length < MIN_LENGTH && !force) {
    throw new Error(
      `Mot de passe trop court : ${given.length} caracteres, ${MIN_LENGTH} au minimum. ` +
        "Lancez la commande sans mot de passe pour en generer un solide, " +
        "ou ajoutez --force pour utiliser celui-la quand meme.",
    );
  }

  // 18 random bytes -> 24 base64url characters. Long enough that the scrypt
  // cost never has to be the only defence, short enough to be retyped once.
  const generated = given === null;
  const password = given ?? generateSecret(18);

  const hash = await hashPassword(password);
  const secret = generateSecret(32);

  const out = console.log;

  if (generated) {
    out("");
    out("Mot de passe genere (notez-le maintenant, il ne sera plus affiche) :");
    out("");
    out(`    ${password}`);
  } else if (password.length < MIN_LENGTH) {
    out("");
    out(
      `Attention : ${password.length} caracteres seulement (--force). ${MIN_LENGTH} au minimum est conseille.`,
    );
  }

  out("");
  out("A coller dans .env.local (fichier jamais commite), sans guillemets :");
  out("");
  out(`AUTH_SECRET=${secret}`);
  out(`ADMIN_USERNAME=${username}`);
  out(`ADMIN_PASSWORD_HASH=${hash}`);
  out("");
  out("Puis redemarrez le serveur. Remplacer AUTH_SECRET deconnecte la session en cours.");
  out("");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
