import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { selectMember } from "./db/tools/members/selectMember";
import { updateMember } from "./db/tools/members/updateMember";

export const { handlers, auth, signIn, signOut } = NextAuth({
    providers: [Google({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET
    })],
    pages: {
        signIn: "/login",
        error: "/auth/error",
    },
    callbacks: {
        async signIn({ account, profile }) {
            if (account?.provider !== 'google' || !profile?.email) return false;
            const member = await selectMember({ email: profile.email, googleSub: profile?.sub });
            if (!member.ok) {
                return `/auth/denied?reason=not_found`;
            };
            if (member.res.status === "disabled") {
                return `/auth/denied?reason=disabled`
            };
            if (member.res.status !== "active") {
                await updateMember({ id: member.res.id, status: "active"});
            }
            return true;
        },
        async jwt({ token, account, profile }) {
            if (account?.provider === "google" && profile?.email) {
                const member = await selectMember({ email: profile.email, googleSub: profile.sub });
                if (!member.ok) return null;
                token.memberId = member.res.id;
            }
            return token;
        },
        session({ session, token }) {
            if (typeof token.memberId == 'string') {
                session.user.memberId = token.memberId;
            }
            return session;
        }
    },
});