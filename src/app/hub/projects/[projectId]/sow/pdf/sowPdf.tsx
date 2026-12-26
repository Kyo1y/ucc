import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Contact, Meeting, SowDocument } from "./sowDocument";

// The SOW laid out like the paper template ("Statement Of Work (1).pdf").
// react-pdf has its own primitives instead of HTML: View is a box (flexbox,
// column by default), Text is text, and styles are plain objects in points
// (72pt = 1 inch). Only the built-in fonts are used (Times, Helvetica), so
// nothing has to be loaded. Content flows onto new pages by itself

const s = StyleSheet.create({
    page: { padding: 72, fontFamily: "Times-Roman", fontSize: 11, lineHeight: 1.3 },
    // title block
    title: { fontFamily: "Times-Bold", fontSize: 12, textAlign: "center" },
    org: { marginTop: 12, textAlign: "center", textDecoration: "underline" },
    // two columns of contacts: client on the left, UCC on the right
    contacts: { marginTop: 28, flexDirection: "row", gap: 24 },
    column: { flex: 1, gap: 14 },
    bold: { fontFamily: "Times-Bold" },
    // sections
    heading: { marginTop: 28, marginBottom: 12, fontFamily: "Times-Bold" },
    subheading: { marginLeft: 40, marginBottom: 6, fontFamily: "Helvetica-Bold", fontSize: 10 },
    list: { marginLeft: 40, marginBottom: 16, gap: 3 },
    bulletRow: { flexDirection: "row" },
    bullet: { width: 14 },
    bulletText: { flex: 1 },
    // 2. structure: centered, in Helvetica like the template
    role: { marginBottom: 12, fontFamily: "Helvetica", fontSize: 10, textAlign: "center" },
    // 3. timeline table. Each row draws its own full box and slides up 1pt onto
    // the row above, so lines stay single and a table split across pages is
    // closed on both pages (no edge drawn by an outer box that spans the break)
    row: { flexDirection: "row", borderWidth: 1, marginTop: -1 },
    cell: { padding: 6 },
    milestoneCol: { width: "32%", fontFamily: "Times-Bold", borderRightWidth: 1 },
    descriptionCol: { width: "48%", borderRightWidth: 1 },
    dateCol: { width: "20%" },
    headerCell: { fontFamily: "Times-Bold", textAlign: "center" },
    // 4. chain of command, in Helvetica like the template
    chain: { fontFamily: "Helvetica", fontSize: 10, gap: 12 },
    chainBold: { fontFamily: "Helvetica-Bold" },
    // 6. deliverables
    deliverables: { gap: 3 },
    // 7. signatures
    signer: { marginBottom: 20 },
    signRow: { flexDirection: "row", alignItems: "flex-end" },
    signLabel: { width: 58 },
    signLine: { width: 190, borderBottomWidth: 0.75 },
});

// empty fields print as a line to fill in by hand, like the paper form
const blank = (v: string) => v || "____________";

export function SowPdf({ doc }: { doc: SowDocument }) {
    // one row per milestone, then the two recurring meetings (so never empty)
    const timeline: RowProps[] = [
        ...doc.milestones.map((m) => ({ milestone: m.title, description: m.description, date: m.dates })),
        meetingRow("Scheduled Meeting with Client", doc.clientMeeting),
        meetingRow("Scheduled Internal Meeting", doc.teamMeeting),
    ];

    return (
        <Document title={`Statement of Work – ${doc.clientName}`} author="The Union Consulting Collaborative">
            <Page size="LETTER" style={s.page}>
                <Text style={s.title}>Statement of Work (SOW)</Text>
                <Text style={s.org}>The Union Consulting Collaborative</Text>

                <View style={s.contacts}>
                    <View style={s.column}>
                        <ContactBlock label="Client Primary Contact" person={doc.clientPrimary} />
                        {doc.clientSecondary && (
                            <ContactBlock label="Client Secondary Contact" person={doc.clientSecondary} />
                        )}
                    </View>
                    <View style={s.column}>
                        <ContactBlock label="Project Manager" person={doc.projectManager} />
                        <ContactBlock label="Executive Manager" person={doc.execManager} />
                    </View>
                </View>

                <Heading>1. Goals of the Project:</Heading>
                <Text style={s.subheading}>Client Goals/Major Deliverables:</Text>
                <Bullets items={doc.clientGoals} />
                <Text style={s.subheading}>Student Project Goals:</Text>
                <Bullets items={doc.studentGoals} />

                {/* the responsibilities are the template's own wording */}
                <Heading>2. Student Structure and Responsibilities Within the Project</Heading>
                <Role
                    title="Executive Manager"
                    names={doc.execManager.name}
                    duties="Quality checking and deliverables deadline accountability"
                />
                <Role
                    title="Project Manager"
                    names={doc.projectManager.name}
                    duties="Running (team and client) meetings, keeping clients informed throughout the project, assigning tasks to analysts, quality checking, deliverables deadline accountability, and sending deliverables."
                />
                <Role
                    title="Analysts"
                    names={doc.analysts.join(", ")}
                    duties="Deliverable Execution, quality checking on those deliverables, and communicating with PM when things are not totally on track."
                />

                {/* heading, header row and first row stay together, so the header is never
                    left alone at the bottom of a page; the other rows flow on, one row never split */}
                <View wrap={false}>
                    <Text style={s.heading}>3. Timeline & Milestones</Text>
                    <Row header milestone="Milestone" description="Description" date="Target Date" />
                    <Row {...timeline[0]} />
                </View>
                {timeline.slice(1).map((r, i) => (
                    <Row key={i} {...r} />
                ))}

                <Heading>4. Chain of Command</Heading>
                <View style={s.chain}>
                    <Text>If client is having trouble, for any reason, there is a chain of command that the client can reach out to:</Text>
                    <Text>Bottom to Top</Text>
                    <Text><Text style={s.chainBold}>Analysts</Text> (mentioned previously)</Text>
                    <Text><Text style={s.chainBold}>Project manager</Text> (mentioned previously)</Text>
                    <Text><Text style={s.chainBold}>Executive Manager</Text> (mentioned previously)</Text>
                    <ChainPerson title="The Director of General and Administrative" person={doc.directorGa} />
                    <ChainPerson title="The Executive Director" person={doc.execDirector} />
                    {/* the advisor is free text, a name only */}
                    {doc.advisor && (
                        <View wrap={false}>
                            <Text style={s.chainBold}>Kenney Center/Staff Advisor</Text>
                            <Text>Name: {doc.advisor}</Text>
                        </View>
                    )}
                </View>

                <Heading>5. Client Access & Responsibilities</Heading>
                <Text style={{ marginBottom: 8 }}>The Client agrees to:</Text>
                <Bullets items={doc.clientResponsibilities} />

                <Heading>6. Deliverables</Heading>
                <View style={s.deliverables}>
                    {doc.deliverables.map((d, i) => (
                        <Text key={i}>{d.label}: <Text style={s.bold}>{d.title}</Text> – {d.description}</Text>
                    ))}
                </View>

                {/* signatures stay together, on a new page if they don't fit */}
                <View wrap={false}>
                    <Heading>7. Signatures</Heading>
                    <View style={s.signer}>
                        <Text style={s.bold}>UCC Project Manager</Text>
                        <SignLine label="Signature" tall />
                        <SignLine label="Name" value={doc.projectManager.name} />
                        <SignLine label="Title" value="Project Manager" />
                        <SignLine label="Date" />
                    </View>
                    <View style={s.signer}>
                        <Text style={s.bold}>{doc.clientName}</Text>
                        <SignLine label="Signature" tall />
                        <SignLine label="Name" />
                        <SignLine label="Title" />
                        <SignLine label="Date" />
                    </View>
                </View>
            </Page>
        </Document>
    );
}

// minPresenceAhead: if less than this much room is left under the heading,
// it moves to the next page instead of sitting alone at the bottom
function Heading({ children }: { children: string }) {
    return <Text style={s.heading} minPresenceAhead={60}>{children}</Text>;
}

// "Label: name" then Email and Phone, each on its own line
function ContactBlock({ label, person }: { label: string; person: Contact }) {
    return (
        // wrap={false}: never split one person's lines across two pages
        <View wrap={false}>
            <Text><Text style={s.bold}>{label}: </Text>{blank(person.name)}</Text>
            <Text><Text style={s.bold}>Email: </Text>{blank(person.email)}</Text>
            <Text><Text style={s.bold}>Phone: </Text>{blank(person.phone)}</Text>
        </View>
    );
}

function Bullets({ items }: { items: string[] }) {
    return (
        <View style={s.list}>
            {items.map((item, i) => (
                <View key={i} style={s.bulletRow} wrap={false}>
                    <Text style={s.bullet}>•</Text>
                    <Text style={s.bulletText}>{item}</Text>
                </View>
            ))}
        </View>
    );
}

function Role({ title, names, duties }: { title: string; names: string; duties: string }) {
    return (
        <View style={s.role} wrap={false}>
            <Text>{title}: {blank(names)}</Text>
            <Text>Responsibilities - {duties}</Text>
        </View>
    );
}

type RowProps = { milestone: string; description: string; date: string; header?: boolean };

// one table row; a row never splits across pages
function Row({ milestone, description, date, header }: RowProps) {
    return (
        <View style={s.row} wrap={false}>
            <Text style={[s.cell, s.milestoneCol, header ? s.headerCell : {}]}>{milestone}</Text>
            <Text style={[s.cell, s.descriptionCol, header ? s.headerCell : {}]}>{description}</Text>
            <Text style={[s.cell, s.dateCol, header ? s.headerCell : {}]}>{date}</Text>
        </View>
    );
}

function meetingRow(title: string, meeting: Meeting): RowProps {
    return { milestone: title, description: meeting.description, date: meeting.when };
}

// an e-board member in the chain: title, then Name and Email
function ChainPerson({ title, person }: { title: string; person: Contact }) {
    return (
        <View wrap={false}>
            <Text style={s.chainBold}>{title}</Text>
            <Text>Name: {blank(person.name)}</Text>
            <Text>Email: {blank(person.email)}</Text>
        </View>
    );
}

// "Label: ________", with the value (if any) written on the line
function SignLine({ label, value = "", tall }: { label: string; value?: string; tall?: boolean }) {
    return (
        <View style={[s.signRow, { marginTop: tall ? 18 : 4 }]}>
            <Text style={s.signLabel}>{label}:</Text>
            <View style={s.signLine}><Text>{value}</Text></View>
        </View>
    );
}
