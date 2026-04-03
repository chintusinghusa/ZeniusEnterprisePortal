import NextAuth from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

import { env } from "@/config/env";

const providerConfigured =
  env.AUTH_MICROSOFT_ENTRA_ID_ID &&
  env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
  env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID;

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt"
  },
  providers: providerConfigured
    ? [
        MicrosoftEntraID({
          clientId: env.AUTH_MICROSOFT_ENTRA_ID_ID,
          clientSecret: env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
          issuer: `https://login.microsoftonline.com/${env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID}/v2.0`,
          authorization: {
            params: {
              scope: "openid profile email offline_access User.Read Mail.Read Mail.Send Calendars.Read"
            }
          }
        })
      ]
    : [],
  callbacks: {
    async jwt({ token, account }) {
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }

      if (account?.expires_at) {
        token.accessTokenExpiresAt = account.expires_at;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.accessToken = typeof token.accessToken === "string" ? token.accessToken : undefined;
        session.accessTokenExpiresAt =
          typeof token.accessTokenExpiresAt === "number" ? token.accessTokenExpiresAt : undefined;
      }

      return session;
    }
  },
  pages: {
    signIn: "/login"
  }
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
    accessToken?: string;
    accessTokenExpiresAt?: number;
  }
}
