import { Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text } from "react-email";
import { INVITE_SUBJECT, firstName } from "./invite-text";

type InviteEmailProps = {
    name: string;
    email: string;
    invitedBy: string;
    // absolute base url of the hub, e.g. https://unioncc.app; emails can't use relative links
    appUrl: string;
};

// subject and body live together so the sender only needs { to, ...inviteEmail(...) }
export function inviteEmail(props: InviteEmailProps) {
    return {
        subject: INVITE_SUBJECT,
        body: <InviteEmail {...props} />,
    };
};

export default function InviteEmail({ name, email, invitedBy, appUrl }: InviteEmailProps) {
    return (
        <Html lang="en">
            <Head />
            <Preview>{invitedBy} added you to the UCC Hub</Preview>
            <Body style={body}>
                <Container style={container}>
                    {/* the whole brand header is one image: Gmail's dark mode on phones flips the
                        colors of backgrounds and text, but never touches images */}
                    <Img
                        src={`${appUrl}/email/banner.png`}
                        width="560"
                        alt="Union Consulting Collaborative"
                        style={banner}
                    />

                    <Section style={card}>
                        <Text style={invitedLine}>{invitedBy} invited you</Text>
                        <Heading style={headline}>Welcome to the UCC Hub.</Heading>
                        <Text style={text}>Hi {firstName(name)},</Text>
                        <Text style={text}>
                            You now have a spot in the UCC Hub, the member workspace of Union Consulting
                            Collaborative. Your projects, tasks and check-ins all live there.
                        </Text>
                        <Section style={buttonRow}>
                            <Button href={`${appUrl}/login`} style={button}>Sign in to the hub</Button>
                        </Section>
                        <Text style={note}>
                            Sign in with the Google account for <strong style={{ color: ink }}>{email}</strong>.
                            Other accounts won&apos;t be let in.
                        </Text>
                    </Section>

                    <Text style={footer}>
                        Questions? Just reply to this email.
                        <br />
                        Union Consulting Collaborative · Built around our people. Focused on our work.
                    </Text>
                </Container>
            </Body>
        </Html>
    );
};

// what `pnpm email` shows; not used when sending
InviteEmail.PreviewProps = {
    name: "Ada Lovelace",
    email: "ada@example.com",
    invitedBy: "Grace Hopper",
    appUrl: "http://localhost:3000",
} satisfies InviteEmailProps;

// email clients ignore stylesheets, so every style is inline
const maroon = "#7d1b32";
const gold = "#a9823c";
const ink = "#1a1a1a";
const serif = "'Source Serif 4', Georgia, 'Times New Roman', serif";
const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

const body = {
    backgroundColor: "#f4f1ec",
    fontFamily: sans,
    margin: 0,
    padding: "40px 12px",
};
const container = {
    maxWidth: "560px",
    margin: "0 auto",
};
const banner = {
    borderRadius: "16px 16px 0 0",
    display: "block",
    height: "auto",
    width: "100%",
};
const invitedLine = {
    color: gold,
    fontSize: "15px",
    fontWeight: 500,
    lineHeight: "22px",
    margin: 0,
};
const headline = {
    color: ink,
    fontFamily: serif,
    fontSize: "34px",
    fontWeight: 600,
    letterSpacing: "-0.01em",
    lineHeight: "40px",
    margin: "8px 0 24px",
};
const card = {
    backgroundColor: "#ffffff",
    borderRadius: "0 0 16px 16px",
    padding: "36px 40px 32px",
};
const text = {
    color: "#3a3a3a",
    fontSize: "15px",
    lineHeight: "24px",
    margin: "0 0 16px",
};
const buttonRow = {
    margin: "12px 0 28px",
};
const button = {
    backgroundColor: maroon,
    borderRadius: "10px",
    color: "#ffffff",
    fontSize: "15px",
    fontWeight: 600,
    padding: "13px 22px",
    textDecoration: "none",
};
const note = {
    color: "#6b6b6b",
    fontSize: "13px",
    lineHeight: "20px",
    margin: 0,
};
const footer = {
    color: "#8a8580",
    fontSize: "12px",
    lineHeight: "18px",
    margin: "24px 0 0",
    textAlign: "center" as const,
};
