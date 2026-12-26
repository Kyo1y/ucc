import "server-only";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { render } from "@react-email/render";
import type { WriteRes } from "@/db/tools/types/writeRes";

export type SendEmailInput = {
    to: string;
    subject: string;
    body: ReactElement;
    idempotencyKey?: string;
};

export async function sendEmail({ to, subject, body, idempotencyKey }: SendEmailInput): Promise<WriteRes> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) {
        console.error("sendEmail: RESEND_API_KEY or EMAIL_FROM is not set");
        return { ok: false, res: { message: "Email is not configured" } };
    };

    const [html, text] = await Promise.all([
        render(body),
        render(body, { plainText: true }),
    ]);

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send(
        { from, to, subject, html, text, replyTo: process.env.EMAIL_REPLY_TO },
        { idempotencyKey },
    );

    if (error) {
        console.error("sendEmail failed", error);
        return { ok: false, res: { message: error.message, status: error.name } };
    };
    return { ok: true, res: { id: data.id } };
};
