type Draft = { to: string; subject: string; body: string };

// links that open a new, filled-in email; the person checks it and presses Send.
// encodeURIComponent, not URLSearchParams: that writes spaces as "+", which mail apps
// leave as "+" in a mailto body
export function composeLinks({ to, subject, body }: Draft) {
    const enc = encodeURIComponent;
    return {
        // opens Gmail's compose window in the browser, in the first signed-in Google account
        gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`,
        // the device's default mail app
        mailto: `mailto:${to}?subject=${enc(subject)}&body=${enc(body)}`,
    };
}
