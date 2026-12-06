import { getTranslations } from "next-intl/server";
import { signOut } from "@/auth";
import { buttonClass } from "@/components/ui/controls";

/**
 * Sign out. A real <form> POST to an inline server action, so it works with
 * JavaScript disabled and cannot be triggered by a stray GET (a link would let
 * any page or prefetcher log the owner out).
 *
 * No `requireAdmin()` here: the action only clears a cookie. Calling it without
 * a session is a no-op, and refusing it would be the one case where being
 * strict is worse - the owner must always be able to log out.
 */
export async function SignOutButton() {
  const t = await getTranslations("admin.nav");

  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/admin/login" });
      }}
    >
      <button
        type="submit"
        className={buttonClass("secondary")}
      >
        {t("signOut")}
      </button>
    </form>
  );
}
