import { OngoingMock } from "./ongoing";

export const metadata = { title: "Ongoing project (mock)" };

// Mock of the ongoing-project view on fake data; nothing here reads or writes the db
export default function OngoingMockPage() {
    return <OngoingMock />;
}
