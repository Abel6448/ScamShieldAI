const IDEAS = [
  { title: "Scam awareness website", note: "Static content only — doesn't help with a specific message someone just received." },
  { title: "Browser extension", note: "Useful long-term, but needs browser store distribution and can't be demoed as a standalone prototype easily." },
  { title: "Chatbot", note: "Conversational, but less suited to showing a structured, explainable risk breakdown at a glance." },
  { title: "Scam reporting platform", note: "Valuable for collective defense, but reactive — it doesn't help in the moment someone is deciding whether to act." },
  { title: "AI Scam Analyzer", note: "Selected: gives an immediate, explainable risk assessment for the exact content a person is worried about, in the moment they need it." },
];

const ITERATIONS = [
  { version: "V1", title: "Basic keyword-based detection", note: "Simple presence checks for obvious scam words." },
  { version: "V2", title: "Weighted risk scoring", note: "Moved from binary keyword hits to a saturating, weighted score so multiple weak signals compound realistically." },
  { version: "V3", title: "Multiple scam categories", note: "Added classification across phishing, job scams, payment fraud, impersonation, and reward scams." },
  { version: "V4", title: "URL structural analysis", note: "Added a dedicated analyzer for protocol, shorteners, IP-based hosts, suspicious TLDs, and misleading domains." },
  { version: "V5", title: "Explanation + recommendations", note: "Added human-readable reasoning and a specific, actionable recommendation per result." },
  { version: "V6", title: "Feedback-driven refinement", note: "Added a feedback module so future iterations can be prioritized by what users actually found unhelpful." },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 className="text-lg font-semibold text-text">{title}</h2>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}

export default function DesignThinking() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Design thinking journey</h1>
      <p className="mt-2 text-sm text-muted">
        How ScamShield AI was framed and built, following the Design Thinking process for this CIA III project.
      </p>

      <Section id="empathy" title="Empathy">
        <p>
          <span className="font-medium text-text">Target users considered:</span> students, elderly users, job
          seekers, digital payment users, and general internet users — groups frequently targeted by phishing,
          fake job, and payment scams in India and similar digital-payment-heavy markets.
        </p>
        <p>
          <span className="font-medium text-text">Methods (research plan):</span> informal interviews, direct
          observation of how people react to suspicious messages, a short survey/questionnaire, and analysis of
          publicly known common scam patterns.
        </p>
        <p className="rounded-md border border-line-soft bg-panel-2 px-3 py-2 text-xs text-faint">
          Prototype research assumption: no formal interviews or surveys have been conducted for this prototype yet.
          The user groups and pain points above are a research plan, not reported findings.
        </p>
      </Section>

      <Section id="problem" title="Problem definition">
        <blockquote className="border-l-2 border-brand/40 pl-4 text-text/90">
          "Digital users need a simple way to understand whether suspicious messages, offers, payment requests, and
          links are potentially fraudulent, because scam indicators are often difficult to recognize."
        </blockquote>
      </Section>

      <Section id="ideation" title="Ideation">
        <p>Five directions were considered before settling on the final concept:</p>
        <div className="space-y-2.5">
          {IDEAS.map((idea, i) => (
            <div key={idea.title} className="rounded-lg border border-line bg-panel p-3.5">
              <p className="text-sm font-medium text-text">
                {i + 1}. {idea.title}
              </p>
              <p className="mt-1 text-xs text-muted">{idea.note}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="prototype" title="Prototype">
        <p>
          ScamShield AI addresses the problem directly: a person pastes the exact content they're unsure about, and
          within seconds receives a risk score, the specific indicators that drove it, a plain-language
          explanation, and a concrete recommendation — rather than a generic list of "tips to avoid scams."
        </p>
      </Section>

      <Section id="testing" title="Testing">
        <p>
          The <span className="font-medium text-text">Testing</span> page runs six predefined test cases covering a
          lottery scam, a fake job offer, a UPI payment scam, a bank phishing message, a normal legitimate message,
          and a suspicious URL — checking that each produces the expected risk level and category.
        </p>
      </Section>

      <Section id="refinement" title="Refinement / iteration">
        <p>The prototype was developed across the following iterations:</p>
        <div className="space-y-2.5">
          {ITERATIONS.map((it) => (
            <div key={it.version} className="flex gap-3 rounded-lg border border-line bg-panel p-3.5">
              <span className="shrink-0 font-mono text-xs font-semibold text-brand">{it.version}</span>
              <div>
                <p className="text-sm font-medium text-text">{it.title}</p>
                <p className="mt-0.5 text-xs text-muted">{it.note}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="rounded-md border border-line-soft bg-panel-2 px-3 py-2 text-xs text-faint">
          These are prototype development iterations planned and built during this project, not changes driven by
          real end-user feedback — the in-app Feedback module exists to collect that feedback going forward.
        </p>
      </Section>
    </div>
  );
}
