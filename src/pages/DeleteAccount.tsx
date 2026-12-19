import MainLayout from "@/components/layout/MainLayout";
import { Link } from "@/lib/router-compat";

// Public page (no sign-in) that Google Play links to: how to delete a SwapsCircle account.
const sections: { title: string; intro?: string; steps?: string[]; list?: string[]; outro?: string }[] = [
  {
    title: "In the phone app",
    steps: ["Open your profile and tap the gear to open Settings.", "Tap Delete account.", "Confirm."],
  },
  {
    title: "On the website",
    steps: ["Log in at swapscircle.com and open Settings.", "Open the Account section.", "Choose Delete Account and confirm."],
  },
  {
    title: "If you can't sign in",
    intro:
      "Email support@swapscircle.com from the email address on your account and ask us to delete it. We will delete it within 30 days.",
  },
  {
    title: "What is deleted",
    intro: "Deleting your account is permanent and takes effect right away. It removes:",
    list: [
      "Your sign-in: your email address and password.",
      "Your profile: username, bio, ZIP code and profile photo.",
      "Your listings.",
      "Your trades and the messages you sent.",
      "Your likes, notifications, and the reviews you wrote and received.",
    ],
  },
  {
    title: "What we keep",
    intro:
      "Reports you sent to SwapsCircle, and reports about your account, may be kept so we can keep the community safe.",
  },
];

const DeleteAccount = () => (
  <MainLayout>
    <article className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold text-foreground">Delete your SwapsCircle account</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        You can delete your SwapsCircle account and its data yourself at any time, in the phone app or on the website.
      </p>
      <div className="mt-6 divide-y divide-border">
        {sections.map((section) => (
          <section key={section.title} className="space-y-3 py-6">
            <h2 className="text-xl font-semibold text-foreground">{section.title}</h2>
            {section.intro ? <p className="text-sm leading-6 text-muted-foreground">{section.intro}</p> : null}
            {section.steps ? (
              <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                {section.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : null}
            {section.list ? (
              <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                {section.list.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <section className="py-6">
          <p className="text-sm leading-6 text-muted-foreground">
            See our{" "}
            <Link to="/privacy" className="underline">
              Privacy Policy
            </Link>{" "}
            for everything SwapsCircle collects.
          </p>
        </section>
      </div>
    </article>
  </MainLayout>
);

export default DeleteAccount;
