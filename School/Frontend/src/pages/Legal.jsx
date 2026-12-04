import React from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { PAYMENTS_OPEN } from "../config/launch";
import { SITE_URL } from "../utils/seo";
import { Eyebrow, Accent } from "../components/ui/Brandmarks";

// Plain-language policy pages. Every statement describes what the product
// does today (see PRODUCT.md and the backend models); nothing here invents a
// commercial term. Have them reviewed before relying on them legally.
const UPDATED = "29 September 2026";
const PRIVACY_UPDATED = "1 December 2026";

const DOCS = {
  terms: {
    title: "Terms of Use",
    intro:
      "These terms describe how Kanthast works and what we expect from people who use it. By creating an account you agree to them.",
    sections: [
      {
        heading: "What Kanthast is",
        body: [
          "Kanthast School is an online study platform with short animated video lessons for school students, following the new NCERT books for Classes VIII to X, with Classes I to VII planned.",
          "The lessons are scripted and the animated videos are being produced and released subject by subject. The library shows every planned lesson; a lesson can be watched once its video is published.",
        ],
      },
      {
        heading: "Your account",
        body: [
          "You need an account to watch lectures. Keep your password private. Signing in on a new device ends your other active sessions.",
          "You can change your details, sign out other sessions and delete your account from Settings.",
        ],
      },
      {
        heading: "Using the content",
        body: [
          "Lectures, images and summaries are for your personal study. Do not copy, re-upload, resell or share access to them.",
        ],
      },
      {
        heading: "The assistant",
        body: [
          "The Kanthast Assistant uses AI models to answer questions. Its answers can be wrong. It is a study aid and does not replace your textbook or your teacher.",
        ],
      },
      {
        heading: "Plans and payments",
        body: [
          "Plan prices are shown on the Pricing section of the homepage. See the Refund Policy for how payments are handled today.",
        ],
      },
      {
        heading: "Changes",
        body: ["If these terms change, the date at the top of this page changes with them."],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    updated: PRIVACY_UPDATED,
    intro: "This page lists the information Kanthast stores, why, and who else processes it.",
    sections: [
      {
        heading: "Information you give us",
        body: [
          "Account details: your name, email address and password (stored only as a one-way hash), and your class.",
          "Profile details you choose to add: gender, date of birth, a short bio and a contact number.",
          "Your settings, such as appearance, playback speed and email preferences.",
          "Study activity: the lessons you play, your practice answers and your doubt replies. It makes your activity chart, streak and points. If a parent has approved and you choose to join the class leaderboard, students in your class see your first name, points, streak and activity totals. You can leave at any time.",
          "Messages you send to the assistant and files you upload to it, and messages sent through the contact form.",
        ],
      },
      {
        heading: "Information collected when you sign in",
        body: [
          "For each signed-in session: device, browser and operating system, IP address, and the time the session was last active. This lets you see and sign out your sessions from Settings.",
          "If you allow it in your browser, the approximate or precise location of the device for that session.",
        ],
      },
      {
        heading: "Viewing records",
        body: [
          "Each time you start a lesson we record your account, the lesson, when and for how long it played, your IP address and your browser. We use this to limit bulk downloading and to trace leaked recordings. Each record is deleted after one year.",
        ],
      },
      {
        heading: "Information kept on your device",
        body: [
          "Your sign-in token, settings, watch progress and resume positions are stored in your browser. Watch progress is not currently synced between devices.",
        ],
      },
      {
        heading: "Who processes it",
        body: [
          "The website and server are hosted on Vercel. Data is stored in MongoDB Atlas.",
          "Emails (one-time codes, password resets and contact replies) are sent through Brevo.",
          "Assistant messages are processed by Google Gemini, with OpenAI as a fallback. Uploaded files are stored on Cloudinary.",
          "First names, doubts and replies are checked by Google Gemini before classmates see them.",
          "When you buy a plan, Razorpay handles your card, bank or UPI details; we never see them. We keep the order and payment IDs, the plan and the amount, also after an account is deleted.",
        ],
      },
      {
        heading: "Your choices",
        body: [
          "You can edit your profile, sign out other sessions, and delete your account from Settings. Deleting your account removes your account, profile, sign-in sessions and assistant history from our database. The text of your doubts and replies is removed. Viewing records are kept until they are one year old.",
          "For any other request about your data, use the Contact page.",
        ],
      },
    ],
  },
  refunds: {
    title: "Refund Policy",
    intro: PAYMENTS_OPEN
      ? "How payments and refunds work on Kanthast."
      : "How payments and refunds work on Kanthast today.",
    // DRAFT TERMS: the owner must read and approve these before REFUND_POLICY_PUBLISHED=true is set on the server.
    sections: PAYMENTS_OPEN
      ? [
          {
            heading: "What you buy",
            body: [
              "A paid plan is a one-time payment for access for the period shown at checkout. Nothing renews automatically, and we never charge you again unless you buy again.",
              "Card, UPI and bank details are handled by Razorpay. We never see them.",
            ],
          },
          {
            heading: "Refunds",
            body: [
              "Ask within 7 days of paying and we refund the full amount, whatever the reason. Send the request from the Contact page with the email you signed up with.",
              "After 7 days we refund only a payment that was charged twice or that was taken without the plan being activated.",
              "Refunds go back to the original payment method. Banks usually take 5 to 7 working days to show them.",
            ],
          },
          {
            heading: "Problems with a payment",
            body: ["If you were charged and the plan did not start, write to us from the Contact page with the payment ID. We will fix it or refund you."],
          },
        ]
      : [
          {
            heading: "Payments today",
            body: ["Payments are not open yet, so nothing can be charged."],
          },
          {
            heading: "Before paid plans start charging",
            body: [
              "The refund policy will be published on this page before any real payment is taken.",
              "Questions in the meantime can be sent through the Contact page.",
            ],
          },
        ],
  },
};

export default function Legal({ doc }) {
  const page = DOCS[doc];

  return (
    <div className="min-h-screen text-ink">
      <Helmet>
        <title>{`${page.title} | Kanthast School`}</title>
        <link rel="canonical" href={`${SITE_URL}/${doc}`} />
      </Helmet>
      <article className="mx-auto my-10 max-w-3xl rounded-sheet border border-[#edf1fa] dark:border-line bg-surface px-6 py-10 shadow-e3 md:my-14 md:px-12 md:py-14">
        <Eyebrow>Legal</Eyebrow>
        <h1 className="kx-title mt-4 text-4xl md:text-5xl">{page.title}</h1>
        <p className="mt-3 text-sm text-ink-subtle">Last updated {page.updated || UPDATED}</p>
        <p className="mt-6 text-lg leading-relaxed text-ink-muted">{page.intro}</p>

        {page.sections.map((section) => (
          <section key={section.heading} className="mt-12">
            <h2 className="text-2xl font-bold tracking-tight">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-4 leading-relaxed text-ink-muted">
                {paragraph}
              </p>
            ))}
          </section>
        ))}

        <nav aria-label="Policies" className="mt-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-sm">
          <Link to="/terms" className="font-semibold text-brand underline-offset-4 hover:underline">Terms of Use</Link>
          <Link to="/privacy" className="font-semibold text-brand underline-offset-4 hover:underline">Privacy Policy</Link>
          <Link to="/refunds" className="font-semibold text-brand underline-offset-4 hover:underline">Refund Policy</Link>
          <Link to="/contact" className="font-semibold text-brand underline-offset-4 hover:underline">Contact</Link>
        </nav>
      </article>
    </div>
  );
}
