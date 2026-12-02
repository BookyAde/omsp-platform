"use client";

import Link from "next/link";
import PageHero from "@/components/public/PageHero";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { useState } from "react";
import type { ContactInput } from "@/lib/validations";

type Status = "idle" | "loading" | "success" | "error";

export default function ContactPage() {
  const [form, setForm]     = useState<ContactInput>({ name: "", email: "", subject: "", message: "" });
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [consent, setConsent]  = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!consent) {
      setStatus("error");
      setErrorMsg("Please confirm that you have read the Privacy Policy before sending.");
      return;
    }

    setStatus("loading");
    setErrorMsg("");
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, consent: true }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to send message.");
      }
      setStatus("success");
      setForm({ name: "", email: "", subject: "", message: "" });
      setConsent(false);
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div>
      <PageHero
        eyebrow="Get in touch"
        title="Contact OMSP"
        lede="Questions, partnership ideas or something to share? Write to us and the right person will reply."
      />

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
          <Reveal variant="from-left" className="lg:col-span-4">
            <span className="section-eyebrow !text-ink-soft">Write to us</span>

            <h2 className="mt-4 font-display text-3xl leading-tight">
              Contact details
            </h2>

            <ul className="mt-8 border-t-2 border-ink">
              {[
                { label: "General support", email: "support@omspglobal.org" },
                { label: "Team", email: "team@omspglobal.org" },
                { label: "Partnerships", email: "admin@omspglobal.org" },
              ].map(({ label, email }) => (
                <li key={email} className="border-b-2 border-ink py-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft">
                    {label}
                  </p>

                  <a
                    href={`mailto:${email}`}
                    className="mt-1.5 inline-block break-all font-display text-xl underline decoration-sand-500 decoration-2 underline-offset-4 hover:decoration-4"
                  >
                    {email}
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal variant="from-right" className="lg:col-span-8">
            {status === "success" ? (
              <div className="border-2 border-ink bg-ocean-900 p-10 text-center shadow-[8px_8px_0_0_#e8c48a] md:p-14">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center bg-sand-300 text-ink">
                  <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                </div>

                <h3 className="font-display text-3xl text-white">Message sent</h3>

                <p className="mt-3 text-slate-200/90">
                  Thank you for reaching out. We will be in touch soon.
                </p>

                <button onClick={() => setStatus("idle")} className="btn-line mt-8">
                  Send another
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="space-y-5 border-2 border-ink bg-ocean-900 p-7 shadow-[8px_8px_0_0_#e8c48a] md:p-10"
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="form-label" htmlFor="name">Full name</label>
                    <input id="name" name="name" type="text" required className="form-input"
                      placeholder="Your name" value={form.name} onChange={handleChange} />
                  </div>

                  <div>
                    <label className="form-label" htmlFor="email">Email address</label>
                    <input id="email" name="email" type="email" required className="form-input"
                      placeholder="your@email.com" value={form.email} onChange={handleChange} />
                  </div>
                </div>

                <div>
                  <label className="form-label" htmlFor="subject">Subject</label>
                  <input id="subject" name="subject" type="text" required className="form-input"
                    placeholder="What is this about?" value={form.subject} onChange={handleChange} />
                </div>

                <div>
                  <label className="form-label" htmlFor="message">Message</label>
                  <textarea id="message" name="message" required rows={6} className="form-input resize-none"
                    placeholder="Tell us more..." value={form.message} onChange={handleChange} />
                </div>

                <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-300">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 accent-sand-300"
                    required
                  />
                  <span>
                    I have read the{" "}
                    <Link href="/privacy" target="_blank" className="text-sand-300 underline underline-offset-2">
                      Privacy Policy
                    </Link>{" "}
                    and I consent to OMSP using my details to respond to this message.
                  </span>
                </label>

                {status === "error" && (
                  <p className="text-sm text-red-300">{errorMsg}</p>
                )}

                <button type="submit" disabled={status === "loading"} className="btn-sand w-full">
                  {status === "loading" ? "Sending..." : "Send message"}
                </button>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </div>
  );
}
