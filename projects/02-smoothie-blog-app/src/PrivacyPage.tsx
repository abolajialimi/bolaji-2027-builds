import type { ReactNode } from 'react';
import { newsletter, site, type NewsletterProvider } from './siteConfig';

// Plain-language privacy notice. Keep it in step with what the site really does:
// if you add analytics, ads, cookies, accounts or a new service, update this page.
const LAST_UPDATED = 'December 2026';

const PROVIDERS: Record<NewsletterProvider, { name: string; privacyUrl: string }> = {
  kit: { name: 'Kit', privacyUrl: 'https://kit.com/privacy' },
  buttondown: { name: 'Buttondown', privacyUrl: 'https://buttondown.com/legal/privacy' },
  mailchimp: { name: 'Mailchimp (Intuit)', privacyUrl: 'https://www.intuit.com/privacy/statement/' },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export function PrivacyPage() {
  const provider = newsletter ? PROVIDERS[newsletter.provider] : undefined;
  const contact = site.contactEmail;

  return <article className="privacy-page">
    <p className="section-kicker">SJT · PRIVACY</p>
    <h1>Your privacy, in plain words.</h1>
    <p className="privacy-lede">You can read every recipe on SJT without an account, without signing up and without telling us anything about yourself. This page explains the few things that do involve your information. SJT is run by Apinke Studio, which is responsible for the information described here. Last updated {LAST_UPDATED}.</p>

    <Section title="The short version">
      <ul>
        <li>SJT doesn’t use ads, tracking cookies or outside analytics services. We count visits on our own server, without cookies and without keeping your internet address.</li>
        <li>If you join the email list, your email address is held by our email service so we can send you recipes. You can unsubscribe at any time.</li>
        <li>Saved recipes stay in your own browser. We never see them.</li>
        <li>Designs and photos you make in the shop’s design studio stay on your device. Nothing is uploaded.</li>
        <li>The nearby map starts from your approximate area and only uses your exact location if you allow it. We don’t keep either. You can search by town or postcode instead.</li>
        <li>We don’t sell your information to anyone.</li>
      </ul>
    </Section>

    <Section title="The email list">
      <p>Joining is optional. When you sign up, the address you type goes straight to {provider ? <a href={provider.privacyUrl} target="_blank" rel="noopener noreferrer">{provider.name}</a> : 'our email service'}, which stores it and sends the emails for us. We use it only to send SJT recipes and occasional news about SJT, such as a new guide. We don’t share it with advertisers.</p>
      <p>You’ll get an email asking you to confirm before anything else is sent. Every email has an unsubscribe link, and unsubscribing stops all emails straight away. We rely on your consent for this, and you can withdraw it at any time.</p>
    </Section>

    <Section title="Counting visits">
      <p>To know which recipes people read and how they found SJT, our server counts each page view: the page, the website you came from (for example a search engine or Pinterest), any campaign tag in the link, the kind of device (phone, tablet or computer) and your country. It also notes how long the visit lasted.</p>
      <p>To tell one visitor from another without cookies, the server mixes your internet address and browser name with a secret code that changes every day, and keeps only the scrambled result. Your internet address itself is never saved, and the scrambled result can’t be turned back into it or linked to you on another day. Nothing is stored on your device and nothing is sent to another company. These counts are kept for about 13 months.</p>
    </Section>

    <Section title="The design studio">
      <p>When you design a product in the shop, your design (pattern, colours, text and stickers) is saved in your browser’s local storage so it’s still there next time. Photos or artwork you add are opened only inside your browser tab: they aren’t uploaded to SJT or anyone else, and they’re gone when you close the tab. Clearing your browser data removes saved designs.</p>
      <p>The shop isn’t taking orders yet. When it does, this page will explain what happens to a design you choose to order, before you order it.</p>
    </Section>

    {import.meta.env.VITE_SJT_COMMERCE_PREVIEW === 'true' && <>
      {/* Shop preview only: shown once accounts, orders and support go live. Review before launch. */}
      <Section title="Orders and your account">
        <p>When you order, we keep your name, email, delivery address, phone number if you give one, and what you ordered, so we can make and deliver it and help if something goes wrong. Payments are handled by Stripe: card details go straight to Stripe and we never see them. Order details are shared with our print partner only to make and ship your order.</p>
        <p>You can check an order with its number and your email, or sign in to see all your orders. Signing in works with a one-time link sent to your email; there’s no password. Signing in sets one cookie, which only keeps you signed in on that device for up to 30 days. Your bag is kept in your browser until you order.</p>
      </Section>
      <Section title="Messages and feedback">
        <p>When you contact customer support, start a return or send feedback, we keep what you send (your name, email, order number and message) so we can reply. We don’t use it for marketing.</p>
      </Section>
      <Section title="Counting page views">
        <p>We count how many times each page is viewed, and which website a visitor came from (for example pinterest.com), so we know what people read. We don’t use cookies for this and don’t record anything about who you are: no IP address, device or location.</p>
      </Section>
    </>}

    <Section title="Saved recipes and your shopping list">
      <p>When you star a recipe, the list of saved recipes is kept in your browser’s local storage on your own device. It is never sent to us. Clearing your browser data removes it. The shopping list is kept only while the page is open.</p>
    </Section>

    <Section title="Nearby spots and your location">
      <p>When you open the Nearby page, it first shows places around your approximate area. Mapbox works that out from your internet address, as map services do when they load, and it’s usually accurate to a town or city. The page also asks your browser for your exact location, and your browser asks your permission first. Nothing is shared unless you agree, and if you’ve said no before, the page doesn’t ask again. If you agree, your approximate position is sent to <a href="https://www.mapbox.com/legal/privacy" target="_blank" rel="noopener noreferrer">Mapbox</a> to find smoothie, juice and tea places near you, to name your area and country (so distances show in miles or kilometres), and to draw the map. We don’t store your location or the results.</p>
      <p>You can also skip sharing your location and type a town, city or postcode instead. What you type is sent to Mapbox to find that place, and it isn’t stored by SJT either.</p>
      <p>When the map is shown, Mapbox’s map software may also keep a small anonymous identifier in your browser and send Mapbox basic counts of map loads. This happens only on the Nearby page.</p>
      <p>If you choose to open Google Maps or Apple Maps from the list, your search and position are passed to that service, and their own privacy policies apply.</p>
    </Section>

    <Section title="Sharing, links and other services">
      <ul>
        <li>The Share buttons open WhatsApp, Facebook, X or Telegram with a link to the recipe. Nothing is sent until you press one, and then that service’s policy applies.</li>
        <li>Recipe photos are loaded from Unsplash, so their servers see a normal web request from your browser, like any website you visit.</li>
        <li>The advertising enquiry form doesn’t send anything itself. It opens an email in your own email app, and you choose whether to send it.</li>
        <li>Links to our social media pages take you to those platforms, where their policies apply.</li>
      </ul>
    </Section>

    <Section title="Your rights">
      <p>You can ask what information we hold about you, ask us to correct it, or ask us to delete it. For the email list, unsubscribing removes you from mailings, and we can delete your address completely if you ask. Depending on where you live (for example the UK or EU), you can also complain to your local data protection authority.</p>
    </Section>

    <Section title="Children">
      <p>SJT is written for adults. We don’t knowingly collect information from children under 16. If you think a child has joined the email list, contact us and we’ll remove them.</p>
    </Section>

    <Section title="Contact">
      {contact
        ? <p>Questions or requests about your information: <a href={`mailto:${contact}?subject=${encodeURIComponent('Privacy question')}`}>{contact}</a>.</p>
        : <p>A contact address for privacy questions will be added here shortly. In the meantime, use the unsubscribe link in any SJT email.</p>}
      <p>If we change how SJT uses information, we’ll update this page and the date at the top.</p>
    </Section>
  </article>;
}
