# Security

Aidos is a prototype. Do not rely on it alone to protect sensitive data yet.

## Reporting a problem

If you find a way for personal data to get past Aidos, or for someone other than the user to answer its questions, please don't open a public issue. Report it privately on GitHub: open the repository's **Security** tab and choose **Report a vulnerability**, with the steps to reproduce it. You'll get an answer within a week.

## What Aidos promises

- A tool call goes out only after it has been checked; if the check fails, it does not go out.
- A question nobody answers is a "no".
- The page answers only requests that carry the secret token.
- The history stores masked values only.

## What it does not promise

- It sees only what passes through it, not what a recipient does afterwards.
- Word lists can miss personal data written in unexpected ways.
