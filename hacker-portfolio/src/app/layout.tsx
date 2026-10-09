import type { Metadata } from "next";
import "./globals.css";
import { CASE_STUDIES } from "@/data/case-studies";

const BASE = "/portfolio-mohamed-habib-msahel";
const SITE = "https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel";

const CASE_STUDY_LINKS = CASE_STUDIES.map((c) => ({ slug: c.slug, title: c.title }));

const PERSON_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Mohamed Habib Msahel",
  url: `${SITE}/`,
  jobTitle: "Mobile Engineer",
  description:
    "Mobile engineer specialising in Flutter and Dart, with the Node.js APIs behind the apps.",
  worksFor: { "@type": "Organization", name: "Microzed Tunisie" },
  alumniOf: {
    "@type": "CollegeOrUniversity",
    name: "ESPRIT — Ecole Superieure Privee d'Ingenierie et de Technologies",
  },
  address: { "@type": "PostalAddress", addressLocality: "Tunis", addressCountry: "TN" },
  knowsAbout: ["Flutter", "Dart", "Node.js", "Express", "MySQL", "Firebase", "iOS", "Android"],
  sameAs: [
    "https://github.com/mohamedhabibmsahel",
    "https://www.linkedin.com/in/mohamed-habib-msahel/",
  ],
};

// Required for relative image paths below to resolve to absolute URLs.
// Without it Next falls back to http://localhost:3000 and every social
// preview (LinkedIn, WhatsApp, Slack) renders with a broken image.
export const metadata: Metadata = {
  metadataBase: new URL("https://mohamedhabibmsahel.github.io"),
  title: "Mohamed Habib Msahel — Mobile Engineer | Flutter & Node.js",
  description:
    "Mobile engineer specializing in Flutter & Dart. Production iOS/Android apps backed by Node.js APIs. Tunis, Tunisia 🇹🇳 | Available for opportunities.",
  keywords: [
    "Mohamed Habib Msahel", "Flutter developer", "mobile engineer", "Dart",
    "Node.js", "React", "Next.js", "cross-platform", "Tunisia", "portfolio",
  ],
  authors: [{ name: "Mohamed Habib Msahel" }],
  openGraph: {
    title: "Mohamed Habib Msahel — Mobile Engineer | Flutter & Node.js",
    description:
      "Mobile engineer specializing in Flutter & Dart. Production iOS/Android apps backed by Node.js APIs. Based in Tunis, Tunisia — open to opportunities.",
    url: "https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel/",
    siteName: "HabibOS",
    images: [
      {
        // 1200x627 landscape — the ratio LinkedIn/Twitter render as a large card.
        // A square image is downscaled into a small thumbnail instead.
        url: "/portfolio-mohamed-habib-msahel/assets/og-card.png",
        width: 1200,
        height: 627,
        alt: "Mohamed Habib Msahel — Mobile Engineer | Flutter & Dart",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mohamed Habib Msahel — Mobile Engineer | Flutter & Node.js",
    description:
      "Mobile engineer specializing in Flutter & Dart. Production iOS/Android apps backed by Node.js APIs.",
    images: ["/portfolio-mohamed-habib-msahel/assets/og-card.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#020b02" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,100..800;1,100..800;1,100..800&family=Share+Tech+Mono&family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        {/* Identity in machine-readable form. The terminal is client-rendered,
            so without this a crawler has nothing to tie this page to a person —
            which is most of what matters when someone searches the name. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON_JSONLD) }}
        />
        {children}
        {/* Real content for anyone — human or crawler — without JavaScript.
            Not hidden from users with JS: noscript only renders when it is the
            truth, so this is a fallback rather than a second, cloaked page. */}
        <noscript>
          <div style={{ maxWidth: 720, margin: '0 auto', padding: 24, fontFamily: 'Inter, system-ui, sans-serif', color: '#c9c0ad', background: '#2b2622', minHeight: '100vh' }}>
            <h1 style={{ color: '#f7f5f0' }}>Mohamed Habib Msahel</h1>
            <p>
              Mobile Engineer — Flutter &amp; Dart, Node.js APIs. Head of the mobile
              department at Microzed Tunisie, in Tunis.
            </p>
            <p>
              Five Flutter applications and four Node.js backends for the Le Bosphore
              group, four of them published on the App Store.
            </p>
            <h2 style={{ color: '#f7f5f0' }}>Case studies</h2>
            <ul>
              {CASE_STUDY_LINKS.map((c) => (
                <li key={c.slug}>
                  <a style={{ color: '#00ff00' }} href={`${BASE}/projects/${c.slug}/`}>{c.title}</a>
                </li>
              ))}
            </ul>
            <p>
              <a style={{ color: '#00ff00' }} href={`${BASE}/projects/`}>All projects</a>
              {' · '}
              <a style={{ color: '#00ff00' }} href="mailto:msahel.medhabib@gmail.com">msahel.medhabib@gmail.com</a>
            </p>
          </div>
        </noscript>
      </body>
    </html>
  );
}
