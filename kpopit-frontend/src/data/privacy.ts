// The privacy policy, statement by statement. Every line must match how the app handles data;
// change the policy here and UPDATED together.
export const UPDATED = "Dec 29, 2026";

export interface PrivacyLink {
    label: string;
    href: string;
}

export interface PrivacySection {
    id: string;
    title: string;
    short: string;
    body: string;
    list?: (string | PrivacyLink)[];
}

export const PRIVACY_INTRO = "KpopIt is a fan project made by one person. It keeps only what the game needs to work, and never sells your data.";

export const PRIVACY: PrivacySection[] = [
    {
        id: "collect",
        title: "What I collect",
        short: "Your games, and an account only if you make one.",
        body: "The first time you play, KpopIt gives your browser a random player ID. It's stored in your browser and only ever sent to KpopIt over HTTPS. With it the server saves each daily game: your guesses in order, whether you won, how many tries it took, when you started and finished, and your streaks and collection cards. In InkIt it also saves your drawing, so you can pick it up again; a finished game's drawing is deleted a few days later. If you create an account, I also keep:",
        list: [
            "Your username, display name and, if you add one, your email (used to log in, verify your address and reset your password)",
            "Your password, stored only as a secure hash, never in plain text",
            "Your avatar (a photo you upload or an idol picture) and your bias idol and group",
            "Your Idol XP picks and your privacy switches",
        ],
    },
    {
        id: "use",
        title: "How I use it",
        short: "To run the game and keep it fair.",
        body: "Your data powers your stats, history, profile, calendar, collection and Idol XP. Visits and page speed are measured in aggregate by Vercel (Web Analytics and Speed Insights) and Cloudflare (pages viewed, country, device type, where the visit came from), never tied to your player ID or account. KpopIt's own database doesn't store your country, device or IP address.",
        list: [
            "Save your progress and restore today's game on another device",
            "Show your stats, history and profile",
            "Keep the game fair and limit abuse (your IP address is used for short-lived rate limits)",
            "Send you account emails, like verification and password reset",
            "Let you move your progress to another device with a transfer code",
        ],
    },
    {
        id: "never",
        title: "What I never do",
        short: "No selling your data, no sharing your games with advertisers.",
        body: "Your account and game data stay inside KpopIt and the services that run it (below).",
        list: [
            "Sell your data",
            "Give advertisers your account, email, games or drawings",
            "Use your KpopIt account or games to choose ads",
        ],
    },
    {
        id: "ads",
        title: "Ads",
        short: "KpopIt may show Google ads to pay for its servers.",
        body: "KpopIt may show ads served by Google AdSense. When it does, third-party vendors, including Google, use cookies to serve ads based on your earlier visits to KpopIt or other websites. Google's advertising cookies let Google and its partners show you ads based on those visits. To do this they may also receive your IP address and details about your browser and device. Where the law requires it, you are asked for consent first. You can turn off personalized ads at any time:",
        list: [
            { label: "Google Ads Settings", href: "https://www.google.com/settings/ads" },
            { label: "Opt out of other vendors' personalized ads", href: "https://www.aboutads.info/choices/" },
            { label: "How Google uses data from sites that use its services", href: "https://policies.google.com/technologies/partner-sites" },
        ],
    },
    {
        id: "see",
        title: "Who can see it",
        short: "Only what you make public.",
        body: "With an account you get a public profile page, controlled by three switches in your settings: Public profile (whether anyone else can open it at all), Match history (whether visitors see your past games) and Activity (whether visitors see your activity calendar). New accounts start with the profile public; accounts made before these switches start private. If your avatar is a photo you uploaded, your profile stays private whatever the switch says; only profiles with a KpopIt idol photo, or no photo, can be public. In a public match history, a visitor only sees a day's answer if they finished that same day themselves; other days stay locked, so your history never spoils a puzzle. Guests have no public profile. When you change your username, your old one stays reserved for 15 days and redirects to your new profile.",
    },
    {
        id: "cookies",
        title: "Cookies and storage",
        short: "What keeps you logged in and your game in place, plus ad cookies if ads are on.",
        body: "KpopIt uses your browser's local storage for your player ID, today's game, your theme and similar settings (like which notices you closed), and one cookie to keep you logged in (it can only be read by the KpopIt server and expires after 30 days at most). KpopIt itself sets no advertising cookies. If ads are shown, Google and its partners may set their own, as explained in Ads.",
    },
    {
        id: "store",
        title: "Where it's stored",
        short: "On the KpopIt servers and on your device.",
        body: "Game and account data live in KpopIt's database, hosted on Railway. The website is served by Vercel, images, uploaded avatars and private database backups are stored on Cloudflare, account emails are sent through Resend, and the Korean font loads from Google Fonts. Each of them only handles the data needed for its part. Like any website, they see your IP address when your browser connects to them. Your data is kept until you delete your account or ask me to remove it.",
    },
    {
        id: "rights",
        title: "Your rights and deleting",
        short: "Ask for your data, or delete your account anytime.",
        body: "You can ask for a copy of your data or ask me to remove it by writing to contact@kpopit.net. With an account you can delete it yourself in settings, with your password. Nothing is erased for 15 days, and logging in during that time cancels the deletion. After 15 days your account, every game and stat, your collection, your Idol XP, your profile and your uploaded avatar are deleted from KpopIt. Private backups made before that can still hold a copy; they are only used to recover KpopIt if something breaks.",
    },
    {
        id: "changes",
        title: "Changes and contact",
        short: "This page grows with the game.",
        body: "When KpopIt changes how data is used, this page is updated and the date at the top changes. Questions about your privacy? Write to contact@kpopit.net or use the contact page.",
    },
];
