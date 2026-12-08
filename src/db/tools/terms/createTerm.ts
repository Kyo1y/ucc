import { db } from '@/db';
import { terms } from '../../schema';
import { WriteRes } from '../types/writeRes';

type CreateTermInput = Pick<
    typeof terms.$inferInsert,
    "id"
>;

export function getTermName(termId: string): string {
    if (!/^(FA|WI|SP|SU)[0-9]{2}$/.test(termId)) {
        throw new Error(`Invalid term ID: ${termId}`);
    }

    const year = `20${termId.slice(2)}`;
    switch (termId.slice(0, 2)) {
        case "FA": return `Fall ${year}`;
        case "WI": return `Winter ${year}`;
        case "SP": return `Spring ${year}`;
        case "SU": return `Summer ${year}`;
        default: throw new Error(`Invalid term ID: ${termId}`);
    }
}

export function getTermDates(termId: string): { startsOn: Date; endsOn: Date } {
    const match = /^(FA|WI|SP|SU)([0-9]{2})$/.exec(termId);
    if (!match) {
        throw new Error(`Invalid term ID: ${termId}`);
    }

    const year = 2000 + Number(match[2]);
    let startMonth: number;
    let startDay: number;
    let endMonth: number;
    let endDay: number;

    switch (match[1]) {
        case "FA":
            [startMonth, startDay, endMonth, endDay] = [9, 4, 11, 20];
            break;
        case "WI":
            [startMonth, startDay, endMonth, endDay] = [1, 3, 3, 15];
            break;
        case "SP":
            [startMonth, startDay, endMonth, endDay] = [3, 29, 6, 7];
            break;
        case "SU":
            [startMonth, startDay, endMonth, endDay] = [6, 15, 8, 20];
            break;
        default:
            throw new Error(`Invalid term ID: ${termId}`);
    }

    return {
        startsOn: new Date(Date.UTC(year, startMonth - 1, startDay)),
        endsOn: new Date(Date.UTC(year, endMonth - 1, endDay)),
    };
}

export async function createTerm(input: CreateTermInput): Promise<WriteRes> {
    const termDates = getTermDates(input.id);
    const termName = getTermName(input.id);
    try {
        const [inserted] = await db.insert(terms).values({ 
            id: input.id, 
            name: termName, 
            startsOn: termDates.startsOn.toISOString().slice(0, 10), 
            endsOn: termDates.endsOn .toISOString().slice(0, 10)
        }).onConflictDoNothing().returning();
        return { ok: true as const, res: inserted };
    } catch (e) {
        console.error("Adding Term Failed", { cause: e });
        throw(e);
    }
}
