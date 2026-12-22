// Class years a member can pick: the class graduating at the end of this academic year
// and the four after it. The academic year turns over in July, after June commencement
export function classYearOptions(today: Date): number[] {
    const first = today.getUTCMonth() >= 6 ? today.getUTCFullYear() + 1 : today.getUTCFullYear();
    return Array.from({ length: 5 }, (_, i) => first + i);
}

// what the action accepts: anything from the options, or any earlier year, so alumni
// and anyone whose year has passed can keep theirs
export function isClassYear(year: number, today: Date): boolean {
    const options = classYearOptions(today);
    return Number.isInteger(year) && year >= 1950 && year <= options[options.length - 1];
}
