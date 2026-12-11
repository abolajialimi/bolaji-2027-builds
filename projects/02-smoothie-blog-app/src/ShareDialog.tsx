import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { recipePath, type Recipe } from '../content/recipe-schema';
import { icons } from './icons';

type Props = { recipe: Recipe; onClose: () => void };


export function ShareDialog({ recipe, onClose }: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState('');
  const url = `${window.location.origin}${recipePath(recipe.id)}`;
  const text = `${recipe.title} — ${recipe.deck}`;
  const canShareNatively = typeof navigator.share === 'function';

  const targets = [
    { name: 'WhatsApp', icon: icons.whatsapp, href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { name: 'Facebook', icon: icons.facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
    { name: 'X', icon: icons.x, href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
    { name: 'Telegram', icon: icons.telegram, href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}` },
  ];

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('Link copied');
      return;
    } catch {
      // Some browsers and in-app webviews block the Clipboard API; try the older way.
    }
    const field = document.createElement('textarea');
    field.value = url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand('copy');
    field.remove();
    closeButton.current?.focus();
    setCopied(ok ? 'Link copied' : `Copy this link: ${url}`);
  }

  async function shareNatively() {
    try {
      await navigator.share({ title: recipe.title, text, url });
      onClose();
    } catch {
      // Cancelled by the reader; keep the dialog open.
    }
  }

  // Rendered at the end of <body> so page animations and layout can't clip it.
  return createPortal(<div className="share-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-heading">
      <button ref={closeButton} className="share-close" onClick={onClose} aria-label="Close share options">×</button>
      <h2 id="share-heading">Share recipe</h2>
      <div className="share-preview">
        <img src={recipe.image} alt="" />
        <p>{recipe.title}<span>{recipe.deck}</span></p>
      </div>
      <div className="share-options">
        {targets.map((target) => <a key={target.name} className="share-option" href={target.href} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${target.name} (opens in a new tab)`}>{target.icon}<span>{target.name}</span></a>)}
        <button className="share-option share-option-quiet" onClick={copyLink}>{icons.link}<span>Copy link</span></button>
        {canShareNatively && <button className="share-option share-option-quiet" onClick={shareNatively}>{icons.more}<span>More</span></button>}
      </div>
      <p className="share-status" role="status">{copied}</p>
    </section>
  </div>, document.body);
}
