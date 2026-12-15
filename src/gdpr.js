// gdpr.js: one click from the history to a ready erasure request (GDPR Art. 17 + 19).
// The user reads it and sends it themselves. Aidos never sends it on its own.
// Note: a template, not legal advice. It should be reviewed by a lawyer or a digital rights group.

const DAY = 24 * 60 * 60 * 1000;

export function erasureRequest({ recipient, entries, user }) {
  const sent = entries.filter((e) => e.recipient === recipient && e.sent);
  if (!sent.length) return null;
  const contact = sent[0].contact;
  const first = sent.map((e) => e.at).sort()[0];
  const categories = [...new Set(sent.map((e) => e.label))];
  const today = new Date();
  const deadline = new Date(today.getTime() + 30 * DAY);
  const d = (x) => new Date(x).toISOString().slice(0, 10);

  const text = `To: ${contact || "[the recipient's privacy contact]"}
Subject: Request for erasure of personal data (GDPR Article 17)

Dear ${recipient},

Since ${d(first)}, your service has received the following personal data about me, through an AI agent acting on my behalf:

${categories.map((c) => `  - ${c}`).join("\n")}

Under Article 17 of the General Data Protection Regulation (GDPR), I ask you to erase all personal data you hold about me, unless a legal obligation requires you to keep part of it. In that case, please tell me which data you keep, and why.

Under Article 19, please also inform every recipient to whom you have disclosed this data of my request.

Under Article 12(3), please reply without undue delay and at the latest within one month of receiving this request, that is by ${d(deadline)}.

Kind regards,
${user?.name || "[your name]"}
${user?.email || "[your email]"}
`;
  return { recipient, contact, deadline: d(deadline), text };
}
