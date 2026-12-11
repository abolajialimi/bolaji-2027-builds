import { useId, useState } from 'react';
import { newsletter } from './siteConfig';

// Optional email signup. Reading the blog never needs it: no popup, no gate.
// The form posts straight to the email service (Kit, Buttondown or Mailchimp) into a
// hidden frame, so the reader stays on the page. The service then sends its own
// confirmation email; SJT never stores the address.
export function NewsletterSignup({ variant = 'band' }: { variant?: 'band' | 'inline' }) {
  const [sent, setSent] = useState(false);
  const id = useId();
  if (!newsletter) return null;
  // The thank-you message replaces the form only after the browser has sent it;
  // removing the form during the submit event would cancel the submission.
  const frameName = `newsletter-frame-${id.replace(/:/g, '')}`;

  return <section className={`newsletter newsletter-${variant}`} aria-labelledby={`${id}-heading`}>
    <div className="newsletter-copy">
      <p className="section-kicker">THE SJT LETTER · OPTIONAL</p>
      <h2 id={`${id}-heading`}>One good recipe a week, in your inbox.</h2>
      <p>The story, the ingredients and a gentle note. No spam, and you can unsubscribe any time. You don’t need to sign up to read anything here. <a href="/privacy">How we handle your email</a>.</p>
    </div>
    {sent
      ? <p className="newsletter-thanks" role="status">Thank you. Check your inbox for a confirmation email to finish signing up (it may land in spam).</p>
      : <form className="newsletter-form" action={newsletter.formUrl} method="post" target={frameName} onSubmit={() => { window.setTimeout(() => setSent(true), 0); }}>
          <label htmlFor={`${id}-email`} className="visually-hidden">Email address</label>
          <input id={`${id}-email`} name={newsletter.emailField} type="email" required autoComplete="email" placeholder="you@example.com" />
          {newsletter.provider === 'buttondown' && <input type="hidden" name="embed" value="1" />}
          <button type="submit">Sign up</button>
        </form>}
    <iframe name={frameName} title="Email signup" hidden />
  </section>;
}
