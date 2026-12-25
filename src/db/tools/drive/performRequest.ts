import { createHmac } from "node:crypto";
import { DriveAction, DriveResponse, DriveResultMap } from "./types/driveResponse";

const url = process.env.GAS_URL!;
const secret = process.env.UCC_WEBHOOK_SECRET!;


function signPayload(secret: string, payload: string) {
    return createHmac('sha256', secret).update(payload, 'utf-8').digest('hex');
};

export async function performRequest<A extends DriveAction>
    (action: A, input: object): 
    Promise<DriveResponse<DriveResultMap[A]>> {
        const payload = JSON.stringify({ ...input, action, issuedAt: Date.now() });
        const signature = signPayload(secret, payload);
        const body = JSON.stringify({ payload, signature });

        const response = await fetch(
            url,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body
            }
        );
        const data: DriveResponse<DriveResultMap[A]> = await response.json();
        if (!data.ok) {
            console.error(`${action} Failed`, data.res);
        };
        return data;
};
