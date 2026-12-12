"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const templates = {
  repair: { tag: "HEATING SERVICE", title: "Let's get your heat back.", description: "Tell us a little about what's going on, so we can find the right next step.", questions: [["What's happening at home?", ["The heat isn't working", "Some rooms feel colder", "Something sounds unusual", "Another issue"]], ["How old is your system?", ["Less than 5 years", "5–10 years", "More than 10 years", "I'm not sure"]], ["When do you need help?", ["As soon as possible", "Sometime this week", "Just exploring options"]]] },
  opinion: { tag: "SECOND OPINION", title: "Make your next decision with confidence.", description: "Before committing to a major expense, let's understand the recommendation.", questions: [["What was recommended?", ["A repair", "A full replacement", "I'm not sure"]], ["Do you have an estimate?", ["Yes, in writing", "Not yet"]], ["When do you need to decide?", ["This week", "This month", "Still researching"]]] },
  heatpump: { tag: "HEAT PUMP OPTIONS", title: "Explore a more comfortable home.", description: "A few quick questions will help shape your next conversation.", questions: [["How is your home heated today?", ["Oil", "Gas", "Electric", "Other"]], ["What matters most to you?", ["Year-round comfort", "Energy efficiency", "Replacing old equipment"]], ["When are you considering an upgrade?", ["Soon", "Within six months", "Just researching"]]] }
} as const;
type Kind = keyof typeof templates;

export default function Demo() {
  const [business, setBusiness] = useState("");
  const [area, setArea] = useState("");
  const [kind, setKind] = useState<Kind>("repair");
  const [color, setColor] = useState("#183d35");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    setBusiness((params.get("business") || "").slice(0, 200));
    setArea((params.get("area") || "").slice(0, 200));
    const k = params.get("kind");
    if (k === "repair" || k === "opinion" || k === "heatpump") setKind(k);
    const c = params.get("color");
    if (c && /^#[0-9a-f]{6}$/i.test(c)) setColor(c);
  }, []);
  const template = templates[kind];
  const question = template.questions[step];
  function choose(answer: string) {
    setAnswers(current => {
      const next = current.slice(0, step);
      next[step] = answer;
      return next;
    });
  }
  return <div className="demo-shell" style={{ "--demo-accent": color } as React.CSSProperties}>
    <header className="demo-header"><Link href="/" className="wordmark">FIRST<span>DOLLAR</span><i>.</i></Link><span>LIVE INTERACTIVE PREVIEW</span><Link href="/" className="demo-exit">Exit preview <span aria-hidden="true">↗</span></Link></header>
    <main className="demo-main">
      <div className="demo-aside"><span className="section-label"><span className="small-line"/> A BETTER CUSTOMER EXPERIENCE</span><h1>Less friction.<br/><em>More clarity.</em></h1><p>Here's what a focused intake flow can feel like. Select an answer and move through a real working concept.</p><div className="demo-note"><span className="status-dot"/> This is a demo. No request is submitted or saved.</div></div>
      <section className="demo-device" aria-label="Interactive service request preview">
        <div className="device-header"><span className="device-mark">{business ? business.slice(0, 1).toUpperCase() : "H"}</span><div><strong>{business || "Your local heating team"}</strong><small>{area || "Helpful, local service"}</small></div><span className="device-verified">SERVICE PREVIEW</span></div>
        <div className="device-content"><span className="device-kicker">{template.tag}</span><h2>{template.title}</h2><p className="device-description">{template.description}</p><div className="device-track"><div className="track-header"><span>{question ? `QUESTION ${step + 1} OF ${template.questions.length}` : "COMPLETE"}</span><span>{Math.round(Math.min(step, template.questions.length) / template.questions.length * 100)}%</span></div><div className="track-line"><span style={{ width: `${question ? (step + 1) / template.questions.length * 100 : 100}%` }}/></div></div>
        {question ? <><h3 className="device-question">{question[0]}</h3><div className="device-options">{question[1].map((answer) => <button key={answer} className={answers[step] === answer ? "device-option chosen" : "device-option"} aria-pressed={answers[step] === answer} onClick={() => choose(answer)}><span className="option-bullet">{answers[step] === answer ? "✓" : ""}</span><span>{answer}</span><span className="option-arrow" aria-hidden="true">↗</span></button>)}</div><div className="device-actions"><button type="button" className="back-action" disabled={!step} onClick={() => setStep(s => s - 1)}>← Back</button><button type="button" className="next-action" disabled={!answers[step]} onClick={() => setStep(s => s + 1)}>Continue <span aria-hidden="true">→</span></button></div></> : <div className="demo-complete"><div className="complete-check">✓</div><h3>That's everything.</h3><p>In a real funnel, the visitor would review the request and choose whether to send it. Nothing in this demo is transmitted or stored.</p><button className="next-action" onClick={() => { setStep(0); setAnswers([]); }}>Try it again ↻</button></div>}
        </div><div className="device-footer">In a gas or carbon monoxide emergency, leave the building and contact emergency services from a safe location.</div>
      </section>
    </main>
    <footer className="demo-bottom"><span>Designed by FIRST DOLLAR.</span><a href="mailto:bferrell514@gmail.com?subject=I'd%20like%20a%20customer%20intake%20demo">Want something like this for your business? <strong>Let's talk ↗</strong></a></footer>
  </div>;
}
