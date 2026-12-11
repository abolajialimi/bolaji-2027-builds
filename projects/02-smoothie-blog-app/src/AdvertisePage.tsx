import { useEffect, useState, type FormEvent } from 'react';
import { site } from './siteConfig';

const OPTIONS = ['Sponsored recipe', 'Product feature in a recipe', 'Nearby map listing', 'Newsletter mention', 'Something else'];

const offers = [
  { title: 'Sponsored recipes', text: 'A recipe written in the SJT story-first format around your ingredient, drink or kitchen tool. Always labelled as sponsored.' },
  { title: 'Product features', text: 'Your blender, produce, tea or container used and named in an upcoming recipe, where it genuinely fits.' },
  { title: 'Nearby listings', text: 'Juice bars, smoothie shops and tea rooms can ask about a featured place on the SJT nearby map once it launches in your area.' },
];

export function AdvertisePage() {
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = 'Advertise with SJT';
    return () => { document.title = previous; };
  }, []);

  function openEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!site.advertEmail) return;
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) || '').trim();
    const subject = `Advertising enquiry — ${field('brand')}`;
    const body = [
      `Brand or business: ${field('brand')}`,
      `Contact name: ${field('name')}`,
      `Reply to: ${field('email')}`,
      `Interested in: ${field('interest')}`,
      `Budget: ${field('budget') || 'Not given'}`,
      `Timing: ${field('timing') || 'Not given'}`,
      '',
      field('message'),
    ].join('\n');
    window.location.href = `mailto:${site.advertEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return <section className="advertise-page">
    <div className="advertise-intro">
      <p className="section-kicker">SJT · WORK WITH US</p>
      <h1>Advertise with <em>SJT.</em></h1>
      <p>SJT is a recipe journal for smoothies, fresh juice and tea, written for people building small, steady habits. If your brand belongs in that glass, we’d like to hear from you.</p>
    </div>

    <div className="advertise-offers">
      {offers.map((offer) => <article key={offer.title}><h2>{offer.title}</h2><p>{offer.text}</p></article>)}
    </div>

    <div className="advertise-standards">
      <h2>How we work</h2>
      <ul>
        <li>We only feature products we would use ourselves, and we may say no.</li>
        <li>Paid content is always clearly marked as sponsored or advertising.</li>
        <li>No health claims: nothing we publish says a food cures, treats or prevents a condition.</li>
        <li>Recipes keep the SJT format: the story, honest calories, a gentle caution.</li>
      </ul>
    </div>

    <div className="advertise-enquiry" id="enquiry">
      <h2>Send an enquiry</h2>
      {site.advertEmail ? <>
        <p>Fill this in and we’ll open an email to us with your details, ready to send from your own email app. Prefer to write yourself? Email <a href={`mailto:${site.advertEmail}?subject=${encodeURIComponent('Advertising enquiry')}`}>{site.advertEmail}</a>.</p>
        <form onSubmit={openEmail}>
          <label>Brand or business<input name="brand" required autoComplete="organization" /></label>
          <label>Your name<input name="name" required autoComplete="name" /></label>
          <label>Your email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Interested in<select name="interest" defaultValue={OPTIONS[0]}>{OPTIONS.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label><span>Budget <small>(optional)</small></span><input name="budget" placeholder="e.g. $300–500" /></label>
          <label><span>Timing <small>(optional)</small></span><input name="timing" placeholder="e.g. March 2027" /></label>
          <label className="advertise-message">Tell us about it<textarea name="message" rows={5} required placeholder="What would you like to promote, and why does it fit SJT?" /></label>
          <button type="submit">Open email</button>
          <p className="advertise-status" role="status">{sent ? `If no email window opened, send your details to ${site.advertEmail}.` : ''}</p>
        </form>
      </> : <p>Advertising enquiries open soon.</p>}
    </div>
  </section>;
}
