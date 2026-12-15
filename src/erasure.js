// erasure.js: one click from the history to a ready request to delete what a recipient got.
// The law depends on where the recipient is: the GDPR in the EU, the CCPA in California.
// The user reads the request and sends it themselves. Aidos never sends it on its own.
// Note: templates, not legal advice. They should be reviewed by a lawyer or a digital rights group.

const DAY = 24 * 60 * 60 * 1000;
const d = (x) => new Date(x).toISOString().slice(0, 10);

export function erasureRequest({ recipient, entries, user }) {
  const sent = entries.filter((e) => e.recipient === recipient && e.sent);
  if (!sent.length) return null;
  const facts = {
    recipient,
    contact: sent[0].contact,
    since: d(sent.map((e) => e.at).sort()[0]),
    categories: [...new Set(sent.map((e) => e.label))],
    user,
  };
  const jurisdiction = (sent.at(-1).jurisdiction || "").toUpperCase();
  return jurisdiction.startsWith("US-CA") ? ccpa(facts) : gdpr(facts);
}

const list = (categories) => categories.map((c) => `  - ${c}`).join("\n");
const signature = (user) => `Kind regards,\n${user?.name || "[your name]"}\n${user?.email || "[your email]"}\n`;

// EU: GDPR Articles 17 (erasure), 19 (tell the other recipients), 12(3) (one month).
function gdpr({ recipient, contact, since, categories, user }) {
  const deadline = d(Date.now() + 30 * DAY);
  const text = `To: ${contact || "[the recipient's privacy contact]"}
Subject: Request for erasure of personal data (GDPR Article 17)

Dear ${recipient},

Since ${since}, your service has received the following personal data about me, through an AI agent acting on my behalf:

${list(categories)}

Under Article 17 of the General Data Protection Regulation (GDPR), I ask you to erase all personal data you hold about me, unless a legal obligation requires you to keep part of it. In that case, please tell me which data you keep, and why.

Under Article 19, please also inform every recipient to whom you have disclosed this data of my request.

Under Article 12(3), please reply without undue delay and at the latest within one month of receiving this request, that is by ${deadline}.

${signature(user)}`;
  return { law: "GDPR", recipient, contact, deadline, text };
}

// California: CCPA, Civil Code § 1798.105 (deletion); 11 CCR § 7021 (10 business days to confirm, 45 days to respond).
function ccpa({ recipient, contact, since, categories, user }) {
  const deadline = d(Date.now() + 45 * DAY);
  const text = `To: ${contact || "[the recipient's privacy contact]"}
Subject: Request to delete personal information (California Consumer Privacy Act)

Dear ${recipient},

Since ${since}, your business has collected the following personal information from me, through an AI agent acting on my behalf:

${list(categories)}

Under the California Consumer Privacy Act (Cal. Civ. Code § 1798.105), I request that you delete this personal information and direct your service providers and contractors to do the same. If an exception applies to part of it, please tell me which one.

Please confirm receipt within 10 business days, and respond within 45 calendar days of receiving this request (Cal. Code Regs. tit. 11, § 7021), that is by ${deadline}.

If your business is not subject to the CCPA, I still ask you to delete this information.

${signature(user)}`;
  return { law: "CCPA", recipient, contact, deadline, text };
}
