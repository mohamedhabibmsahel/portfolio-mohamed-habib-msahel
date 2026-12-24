import type { Metadata } from "next";
import Visits from "@/components/Visits";
import "./globals.css";

const SITE = "https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel";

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
  title: "Mohamed Habib Msahel — Freelance Flutter & Node.js Developer",
  description:
    "Freelance mobile developer in Tunis. Flutter apps for iOS and Android, with the Node.js APIs behind them. Five apps live on the App Store.",
  keywords: [
    "Mohamed Habib Msahel", "Flutter developer", "freelance Flutter developer", "développeur Flutter freelance", "mobile engineer", "Dart",
    "Node.js", "React", "Next.js", "cross-platform", "Tunisia", "portfolio",
  ],
  authors: [{ name: "Mohamed Habib Msahel" }],
  openGraph: {
    title: "Mohamed Habib Msahel — Freelance Flutter & Node.js Developer",
    description:
      "Flutter apps for iOS and Android, with the Node.js APIs behind them. Five apps live on the App Store. Available for freelance projects.",
    url: "https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel/",
    siteName: "Mohamed Habib Msahel",
    images: [
      {
        // 1200x627 landscape — the ratio LinkedIn/Twitter render as a large card.
        // A square image is downscaled into a small thumbnail instead.
        url: "/portfolio-mohamed-habib-msahel/assets/og-card.png",
        width: 1200,
        height: 627,
        alt: "Mohamed Habib Msahel — freelance Flutter and Node.js developer",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mohamed Habib Msahel — Freelance Flutter & Node.js Developer",
    description:
      "Flutter apps for iOS and Android, with the Node.js APIs behind them. Five apps live on the App Store.",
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
        {/* Identity in machine-readable form. Ties these pages to a
            person for search engines, which matters when someone searches the name. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON_JSONLD) }}
        />
        {children}
        <Visits />
      </body>
    </html>
  );
}
