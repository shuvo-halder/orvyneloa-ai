import { createAuthClient } from "better-auth/react";

/** Browser auth client. Never import server modules from here. */
export const authClient = createAuthClient();

export const { signIn, signOut, useSession } = authClient;
