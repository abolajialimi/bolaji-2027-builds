import { ChangeEvent, useEffect, useState } from 'react';

type ResumeData = {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  experience: string;
  education: string;
  skills: string;
};

const sample: ResumeData = {
  name: 'Jordan Lee',
  title: 'Product Designer',
  email: 'jordan.lee@email.com',
  phone: '+1 555 014 2200',
  location: 'Brooklyn, NY',
  summary: 'Designer focused on making complex tools feel clear and human. I bring research, systems thinking, and a steady hand to products used every day.',
  experience: 'Senior Product Designer · Northstar Studio\n2022 — Present\nLed discovery and interaction design for a team collaboration product used by 18,000 people. Partnered with engineering to build and maintain a shared component library.\n\nProduct Designer · Fieldwork\n2019 — 2022\nDesigned onboarding and self-service experiences across web and mobile. Introduced a lightweight research rhythm that brought customer feedback into weekly planning.',
  education: 'BFA, Communication Design · Pratt Institute\n2015 — 2019',
  skills: 'Product strategy, Interaction design, Prototyping, Design systems, User research, Figma',
};

function loadDraft(): ResumeData {
  try {
    const saved = localStorage.getItem('folio-resume-draft');
    return saved ? { ...sample, ...JSON.parse(saved) as Partial<ResumeData> } : sample;
  } catch { return sample; }
}

function App() {
  const [resume, setResume] = useState<ResumeData>(loadDraft);
  const [template, setTemplate] = useState<'modern' | 'classic'>('modern');
  const [savedMessage, setSavedMessage] = useState('Saved on this device');

  useEffect(() => {
    localStorage.setItem('folio-resume-draft', JSON.stringify(resume));
    setSavedMessage('Saved on this device');
  }, [resume]);

  function update(field: keyof ResumeData, event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setResume((current) => ({ ...current, [field]: event.target.value }));
    setSavedMessage('Saving…');
  }

  function clearDraft() {
    localStorage.removeItem('folio-resume-draft');
    setResume({ ...sample, name: '', title: '', email: '', phone: '', location: '', summary: '', experience: '', education: '', skills: '' });
  }

  const name = resume.name || 'Your name';
  const title = resume.title || 'Your role or specialty';

  return <main className="folio-app">
    <header className="folio-header"><a className="folio-brand" href="#top"><span>f</span> folio</a><div className="folio-header-center"><span className="template-indicator">RESUME BUILDER</span><span className="save-status"><i />{savedMessage}</span></div><button className="export-pdf" onClick={() => window.print()}>Export PDF <span>↗</span></button></header>
    <section className="folio-workspace" id="top">
      <aside className="editor-sidebar">
        <div className="sidebar-title"><p className="folio-kicker">YOUR STORY, WELL TOLD</p><h1>Make it<br /><em>feel like you.</em></h1><p>A clear resume starts with the things only you can say.</p></div>
        <div className="progress-row"><span>YOUR DETAILS</span><span>01 — 04</span></div>
        <form className="resume-form" onSubmit={(event) => event.preventDefault()}>
          <fieldset><legend><span>01</span> The introduction</legend><label>Full name<input value={resume.name} onChange={(event) => update('name', event)} placeholder="Your name" /></label><label>Role or specialty<input value={resume.title} onChange={(event) => update('title', event)} placeholder="Product designer" /></label><label>Short introduction<textarea value={resume.summary} onChange={(event) => update('summary', event)} rows={4} placeholder="A few lines about your work and what you bring." /></label></fieldset>
          <fieldset><legend><span>02</span> Reach you</legend><label>Email<input type="email" value={resume.email} onChange={(event) => update('email', event)} placeholder="you@example.com" /></label><div className="field-pair"><label>Phone<input value={resume.phone} onChange={(event) => update('phone', event)} placeholder="+1 555 000 0000" /></label><label>Location<input value={resume.location} onChange={(event) => update('location', event)} placeholder="City, region" /></label></div></fieldset>
          <fieldset><legend><span>03</span> Experience</legend><label>Roles, dates & impact<textarea className="long-field" value={resume.experience} onChange={(event) => update('experience', event)} rows={8} placeholder={'Role · Company\nDates\nWhat changed because of your work?'} /></label><small className="field-hint">Separate roles with a blank line. Put each role and date on its own line.</small></fieldset>
          <fieldset><legend><span>04</span> Education & skills</legend><label>Education<textarea value={resume.education} onChange={(event) => update('education', event)} rows={3} placeholder="Degree · School · Years" /></label><label>Skills <span className="inline-hint">Separate with commas</span><textarea value={resume.skills} onChange={(event) => update('skills', event)} rows={3} placeholder="Research, prototyping, writing" /></label></fieldset>
          <button type="button" className="clear-draft" onClick={clearDraft}>Clear draft and start fresh</button>
        </form>
      </aside>

      <section className="preview-area" aria-label="Live resume preview">
        <div className="preview-toolbar"><div><span className="folio-kicker">LIVE PREVIEW</span><span className="preview-page">A4 · PRINT PREVIEW</span></div><div className="template-toggle" role="group" aria-label="Choose resume style"><button className={template === 'modern' ? 'selected' : ''} onClick={() => setTemplate('modern')}>Editorial</button><button className={template === 'classic' ? 'selected' : ''} onClick={() => setTemplate('classic')}>Classic</button></div></div>
        <article className={`resume-paper ${template}`}>
          <header className="resume-person"><p className="resume-overline">CURRICULUM VITAE</p><h2>{name}</h2><p className="resume-role">{title}</p><div className="resume-contact"><span>{resume.email || 'email@example.com'}</span><span>{resume.phone || 'Phone number'}</span><span>{resume.location || 'City, region'}</span></div></header>
          <section className="resume-section"><h3>Profile</h3><p>{resume.summary || 'A concise introduction to the work you do and the perspective you bring.'}</p></section>
          <section className="resume-section"><h3>Experience</h3>{resume.experience.trim() ? resume.experience.split(/\n\s*\n/).map((entry, index) => {
            const lines = entry.split('\n');
            return <div className="resume-entry" key={`${lines[0]}-${index}`}><div className="entry-heading"><strong>{lines[0]}</strong><span>{lines[1]}</span></div><p>{lines.slice(2).join(' ')}</p></div>;
          }) : <p className="placeholder-copy">Add a role, dates, and a sentence about your impact.</p>}</section>
          <section className="resume-section"><h3>Education</h3>{resume.education.trim() ? resume.education.split('\n').map((line, index) => <p className="education-line" key={`${line}-${index}`}>{line}</p>) : <p className="placeholder-copy">Add a degree, school, or other relevant learning.</p>}</section>
          <section className="resume-section"><h3>Selected skills</h3><div className="skill-list">{resume.skills.split(',').map((skill) => skill.trim()).filter(Boolean).map((skill) => <span key={skill}>{skill}</span>)}{!resume.skills.trim() && <span className="placeholder-copy">Add a few strengths</span>}</div></section>
          <footer className="resume-paper-foot"><span>{name.toUpperCase()}</span><span>01</span></footer>
        </article>
        <div className="preview-note"><span>YOUR DRAFT STAYS IN THIS BROWSER</span><span>When printing, choose “Save as PDF”.</span></div>
      </section>
    </section>
  </main>;
}

export default App;