import { useParams, Link } from "react-router-dom";

const content: Record<string, { title: string; updated: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: "Privacy Policy", updated: "1 December 2026", sections: [
      { heading: "What we collect", body: "We collect the account details needed to operate your membership: your name, email address, encrypted password credential, profile preferences, watch history, device information and billing identifiers supplied by our payment processor." },
      { heading: "How we use it", body: "Your data is used to authenticate your account, deliver the content entitled to your membership, synchronise playback progress, provide customer support and protect the service against abuse. We do not sell personal information." },
      { heading: "Storage and security", body: "Passwords are hashed with bcrypt and are never stored in plain text. Sessions use signed, http-only cookies. Playback URLs are short-lived and access is checked by the server. Media and avatar assets are stored in cloud object storage rather than the database." },
      { heading: "Your choices", body: "You can update your account details and delete household profiles from Account Settings. To request an export or deletion of your account data, contact support. Some transaction records may be retained where required by law." },
    ],
  },
  terms: {
    title: "Terms of Use", updated: "1 December 2026", sections: [
      { heading: "Your membership", body: "A membership is personal to the account holder. Simultaneous streams are limited by your selected plan. You are responsible for keeping your sign-in credentials secure." },
      { heading: "Content licence", body: "All titles are licensed only for personal, non-commercial streaming within the territories where Playbeat has distribution rights. Downloading, capturing, rebroadcasting or redistributing content is prohibited." },
      { heading: "Availability", body: "Catalogue availability can change when licensing agreements change. Live events may be delayed, interrupted or unavailable due to rights restrictions or technical conditions outside our control." },
      { heading: "Acceptable use", body: "You must not attempt to bypass plan entitlements, interfere with the platform, automate access without permission or use the service to infringe another person's rights. We may suspend accounts that breach these terms." },
    ],
  },
  refund: {
    title: "Refund & Cancellation Policy", updated: "1 December 2026", sections: [
      { heading: "Cancellation", body: "You can cancel from Membership & Billing at any time. Your access continues until the end of the current paid period and the membership will not renew unless you resume it." },
      { heading: "Refunds", body: "Refunds are available within seven days of a first purchase when the membership has not been materially used, except where local consumer law provides a stronger right. Contact support with your invoice reference." },
      { heading: "Promotional pricing", body: "Any promotional rate is honoured for the period stated at purchase. When that period ends, the standard price shown in your billing history applies unless you cancel before renewal." },
      { heading: "Payment disputes", body: "Please contact support before raising a payment dispute so we can investigate. Paid invoices are available from your account and are issued by our payment processor." },
    ],
  },
};

export default function LegalPage() {
  const { slug } = useParams();
  const page = content[slug ?? ""] ?? content.privacy;
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-28 md:pt-32">
      <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-electric-blue">Playbeat legal</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-white md:text-4xl">{page.title}</h1>
      <p className="mt-2 text-[11px] text-silver-dim">Last updated {page.updated}</p>
      <div className="mt-7 space-y-3">
        {page.sections.map((section) => <section key={section.heading} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5 md:p-6"><h2 className="text-sm font-bold text-white">{section.heading}</h2><p className="mt-3 text-xs leading-6 text-silver">{section.body}</p></section>)}
      </div>
      <div className="mt-6 flex flex-wrap gap-4 text-[10px]"><Link to="/legal/privacy" className="text-silver-dim hover:text-white">Privacy</Link><Link to="/legal/terms" className="text-silver-dim hover:text-white">Terms</Link><Link to="/legal/refund" className="text-silver-dim hover:text-white">Refunds</Link><Link to="/support" className="text-electric-blue hover:underline">Contact support</Link></div>
    </div>
  );
}
