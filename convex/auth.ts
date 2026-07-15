import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { defaultAvatarUrl } from "./lib/avatars";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        const email = params.email as string;
        const displayName = ((params.displayName as string) ?? "").trim();
        if (params.flow === "signUp" && displayName.length === 0) {
          throw new Error("InvalidDisplayName");
        }
        return {
          email,
          displayName,
          avatarUrl: (params.avatarUrl as string | undefined) || defaultAvatarUrl(email),
        };
      },
    }),
  ],
});
