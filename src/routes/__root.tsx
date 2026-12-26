import { useEffect } from "react";
import type { ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  ClientOnly,
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/providers/AuthProvider";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import LiveChatPopup from "@/components/chat/LiveChatPopup";
import ScrollToTop from "@/components/ScrollToTop";
import NotFound from "@/pages/NotFound";
import { usePageViewTracking } from "@/hooks/usePageViewTracking";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import appCss from "../styles.css?url";

const TITLE = "SwapsCircle — Trade & Swap Items Locally";

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "SwapsCircle",
  url: "https://swapscircle.com",
  logo: "https://swapscircle.com/favicon.png",
  description:
    "Trade and swap items with friends and your local community. Discover matches, suggest trades, and exchange items you want for items you have.",
  email: "support@swapscircle.com",
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "Customer Support",
    email: "support@swapscircle.com",
    availableLanguage: ["English"],
  },
  sameAs: [],
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "SwapsCircle",
  url: "https://swapscircle.com",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://swapscircle.com/search?q={search_term_string}",
    },
    "query-input": "required name=search_term_string",
  },
};

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0, viewport-fit=cover" },
      { title: TITLE },
      {
        name: "description",
        content:
          "Trade and swap items with friends and your local community on SwapsCircle. Discover matches, suggest trades, and exchange items you want for items you have.",
      },
      { name: "author", content: "SwapsCircle" },
      { property: "og:title", content: TITLE },
      {
        property: "og:description",
        content:
          "Trade and swap items with friends and your local community. Discover matches and exchange items you want for items you have.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swapscircle.com/" },
      { property: "og:site_name", content: "SwapsCircle" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      {
        name: "twitter:description",
        content: "Trade and swap items with friends and your local community.",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png?v=8", type: "image/png" },
      { rel: "canonical", href: "https://swapscircle.com/" },
    ],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(organizationJsonLd) },
      { type: "application/ld+json", children: JSON.stringify(websiteJsonLd) },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const HIDE_FOOTER_PATHS = [
  "/auth",
  "/messages",
  "/settings",
  "/search",
  "/matches",
  "/post-item",
  "/profile",
  "/other-person-profile",
  "/demo-profile",
  "/admin",
];

function AppContent() {
  usePageViewTracking();

  const { pathname } = useLocation();
  // Editing an item is a step inside the profile, so it shows only its own back arrow.
  const isEditItem = pathname.startsWith("/edit-item/");
  const hideFooter = isEditItem || HIDE_FOOTER_PATHS.includes(pathname) || pathname.startsWith("/u/");

  return (
    <div className="min-h-screen flex flex-col">
      {!isEditItem && <Header />}
      <main className="flex-1">
        <Outlet />
      </main>
      {!hideFooter && <Footer />}
      <LiveChatPopup />
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            {/* The app reads browser storage and sign-in state while rendering, exactly as it
                did before the upgrade, so its pages render in the browser only. */}
            <ClientOnly fallback={null}>
              <ScrollToTop />
              <AppContent />
            </ClientOnly>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-foreground">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try again or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}
