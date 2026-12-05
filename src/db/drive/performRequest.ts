import { createHmac } from "node:crypto";
import { WriteRes } from "../types/writeRes";

const url = process.env.GAS_URL!;
const secret = process.env.UCC_WEBHOOK_SECRET!;

export async function performRequest(parsedInput: any): Promise<WriteRes> {
    const payload = JSON.stringify(parsedInput.data);
    const signature = createHmac('sha256', secret).update(payload, 'utf-8').digest('hex');
    const body = JSON.stringify({ payload, signature });

    const response = await fetch(
        url,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body
        }
    );
    const data: WriteRes = await response.json();
    if (!data.ok) {
        console.error(`${parsedInput.action} Failed`, data.res);
    };
    return data;
};
