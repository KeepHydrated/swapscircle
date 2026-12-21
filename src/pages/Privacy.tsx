import MainLayout from "@/components/layout/MainLayout";
import { Link } from "@/lib/router-compat";

const UPDATED = "December 18, 2026";

// What the SwapsCircle website and phone app collect, written from what they actually do.
const sections: { title: string; body: (string | string[])[] }[] = [
  {
    title: "What we collect",
    body: [
      "When you create an account or use SwapsCircle, on the website or in the phone app, we collect:",
      [
        "Your email address and password, or your Google account's email and name if you sign in with Google on the website.",
        "Your profile: username, bio, ZIP code and profile photo.",
        "Your listings: photos, names, descriptions and what you want in return.",
        "Your trades and the messages and photos you send in trade chats and to SwapsCircle Support.",
        "Your likes, the people you follow, reviews, the items you hide, the people you block and the reports you send.",
        "Your approximate city, region and country, estimated from your internet connection when you use the website or app. Only SwapsCircle staff can see it; we do not keep your IP address for this.",
      ],
      "The phone app opens your photo library only when you choose a photo to add. It does not use your camera, microphone, contacts or precise location.",
    ],
  },
  {
    title: "How we use it",
    body: [
      "We use this information to run SwapsCircle: to show your listings and profile to other members, match and arrange trades, deliver your messages, keep the community safe, and answer support requests. We do not sell your information.",
    ],
  },
  {
    title: "What other people can see",
    body: [
      "Your username, profile photo, bio, listings and reviews are visible to other people. Your email address is not shown on your public profile. Messages are visible to you, the person you are trading with, and SwapsCircle admins when reviewing a report or a support request.",
    ],
  },
  {
    title: "Who receives your information",
    body: [
      [
        "Supabase stores our database, files and sign-in accounts.",
        "Google handles sign-in when you choose \"Continue with Google\" on the website.",
        "Google Cloud Vision receives the photos you add to a listing on the website, to check that they are your own pictures.",
        "Lovable hosts the website and collects visitor statistics for us, as described below.",
      ],
    ],
  },
  {
    title: "Website statistics",
    body: [
      "We use Lovable's analytics on the website. It uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors. Lovable collects this data for us.",
      "It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.",
      "We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.",
      "Separately, the website keeps its own record of each page opened, with the browser type and the page you came from. When you click a sponsored listing, we record the click with a scrambled form of your IP address to prevent fraud.",
    ],
  },
  {
    title: "Cookies and storage on your device",
    body: [
      "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.",
      "The website keeps your sign-in and a few display preferences in your browser's storage. The phone app keeps your sign-in in your phone's secure storage.",
    ],
  },
  {
    title: "Deleting your account",
    body: [
      "You can delete your account at any time in Settings, on the website or in the phone app. This removes your account and your SwapsCircle data. You can also edit your profile and listings whenever you like.",
    ],
  },
  {
    title: "Contact",
    body: ["Questions about this policy or your information: support@swapscircle.com."],
  },
];

const Privacy = () => (
  <MainLayout>
    <article className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold text-foreground">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated {UPDATED}</p>
      <div className="mt-6 divide-y divide-border">
        {sections.map((section) => (
          <section key={section.title} className="space-y-3 py-6">
            <h2 className="text-xl font-semibold text-foreground">{section.title}</h2>
            {section.body.map((part, index) =>
              typeof part === "string" ? (
                <p key={index} className="text-sm leading-6 text-muted-foreground">
                  {part}
                </p>
              ) : (
                <ul key={index} className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                  {part.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
        <section className="py-6">
          <p className="text-sm leading-6 text-muted-foreground">
            <Link to="/delete-account" className="underline">
              How to delete your account
            </Link>
          </p>
        </section>
        <section className="py-6">
          <p className="text-sm leading-6 text-muted-foreground">
            <a className="underline" href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">
              Lovable's privacy policy
            </a>{" "}
            explains how it handles the visitor statistics it collects for us.
          </p>
        </section>
      </div>
    </article>
  </MainLayout>
);

export default Privacy;
