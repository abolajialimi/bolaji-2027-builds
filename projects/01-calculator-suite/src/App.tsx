import { useEffect, useState } from 'react';

type Tool = 'basic' | 'percent' | 'split' | 'convert';
type PercentMode = 'of' | 'discount' | 'tax';

const tools: { id: Tool; label: string }[] = [
  { id: 'basic', label: 'Calculator' },
  { id: 'percent', label: 'Percentages' },
  { id: 'split', label: 'Split a bill' },
  { id: 'convert', label: 'Conversions' },
];

function money(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function App() {
  const [tool, setTool] = useState<Tool>('basic');
  const [percentMode, setPercentMode] = useState<PercentMode>('of');
  const [conversionMode, setConversionMode] = useState<'temperature' | 'distance'>('temperature');
  const [distanceDirection, setDistanceDirection] = useState<'km-mi' | 'mi-km'>('km-mi');
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [operation, setOperation] = useState<string | null>(null);
  const [replaceDisplay, setReplaceDisplay] = useState(false);
  const [first, setFirst] = useState('84');
  const [second, setSecond] = useState('18');
  const [people, setPeople] = useState('3');
  const [temperature, setTemperature] = useState('22');
  const [distance, setDistance] = useState('10');
  const [history, setHistory] = useState<string[]>([]);

  const number = Number(display);
  const result = operation && stored !== null
    ? operation === '+' ? stored + number
      : operation === '-' ? stored - number
        : operation === '×' ? stored * number
          : number === 0 ? NaN : stored / number
    : null;

  function enter(value: string) {
    setDisplay((current) => replaceDisplay || current === '0' ? value : current + value);
    setReplaceDisplay(false);
  }

  function chooseOperation(next: string) {
    setStored(Number(display));
    setOperation(next);
    setReplaceDisplay(true);
  }

  function calculate() {
    if (result === null || !Number.isFinite(result)) {
      setDisplay('Error');
      setStored(null);
      setOperation(null);
      setReplaceDisplay(true);
      return;
    }
    const expression = `${stored} ${operation} ${display}`;
    const answer = Number(result.toFixed(8)).toString();
    setHistory((items) => [`${expression} = ${answer}`, ...items].slice(0, 4));
    setDisplay(answer);
    setStored(null);
    setOperation(null);
    setReplaceDisplay(true);
  }

  function clear() {
    setDisplay('0');
    setStored(null);
    setOperation(null);
    setReplaceDisplay(false);
  }

  const percentAmount = Number(first || 0) * Number(second || 0) / 100;
  const splitAmount = Number(first || 0) * (1 + Number(second || 0) / 100) / Math.max(1, Number(people) || 1);
  const fahrenheit = Number(temperature || 0) * 9 / 5 + 32;
  const distanceResult = distanceDirection === 'km-mi' ? Number(distance || 0) * 0.621371 : Number(distance || 0) / 0.621371;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
      if (event.target instanceof HTMLElement && event.target.closest('button') && ['Enter', ' ', 'Spacebar'].includes(event.key)) return;
      if (!/^[0-9.]$/.test(event.key) && !['+', '-', '*', '/', 'Enter', '=', 'Backspace', 'Escape'].includes(event.key)) return;
      event.preventDefault();
      if (/^[0-9]$/.test(event.key)) enter(event.key);
      else if (event.key === '.' && !display.includes('.')) enter('.');
      else if (event.key === '+') chooseOperation('+');
      else if (event.key === '-') chooseOperation('-');
      else if (event.key === '*') chooseOperation('×');
      else if (event.key === '/') chooseOperation('/');
      else if (event.key === 'Enter' || event.key === '=') calculate();
      else if (event.key === 'Backspace') setDisplay((current) => current.length <= 1 ? '0' : current.slice(0, -1));
      else if (event.key === 'Escape') clear();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [display, operation, replaceDisplay, result, stored]);

  return (
    <main className="calc-app">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Common ground home"><span className="brand-mark">+</span> COMMON<span>GROUND</span></a>
        <span className="top-note">Small tools for everyday decisions</span>
        <span className="top-index">01 / 04</span>
      </header>

      <section className="calc-layout">
        <div className="intro-block">
          <p className="eyebrow">A little more certain</p>
          <h1>Make the<br /><em>numbers</em> work.</h1>
          <p className="intro-copy">Thoughtful, no-fuss calculators for the choices that add up.</p>
          <div className="intro-foot"><span className="status-dot" /> Free to use. No account needed.</div>
        </div>

        <section className="tool-panel" aria-label="Calculator tools">
          <div className="tool-tabs" role="tablist" aria-label="Choose a calculator">
            {tools.map((item) => <button key={item.id} role="tab" aria-selected={tool === item.id} className={tool === item.id ? 'active' : ''} onClick={() => setTool(item.id)}>{item.label}</button>)}
          </div>

          {tool === 'basic' && <div className="basic-tool">
            <div className="calc-display" aria-live="polite"><span>{operation && stored !== null ? `${stored} ${operation}` : 'Ready when you are'}</span><strong>{display}</strong></div>
            <div className="keypad">
              {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '⌫', '+'].map((key) => <button key={key} className={['÷', '×', '−', '+'].includes(key) ? 'operator' : ''} onClick={() => {
                if (key === '⌫') { setDisplay((current) => current.length <= 1 ? '0' : current.slice(0, -1)); return; }
                if (key === '.') { if (!display.includes('.')) enter('.'); return; }
                if (key === '−') { chooseOperation('-'); return; }
                if (['÷', '×', '+'].includes(key)) { chooseOperation(key === '÷' ? '/' : key === '×' ? '×' : '+'); return; }
                enter(key);
              }}>{key}</button>)}
              <button className="clear-key" onClick={clear}>Clear</button>
              <button className="equals-key" onClick={calculate}>=</button>
            </div>
            <div className="calc-history"><span>RECENT</span>{history.length ? history.map((item) => <p key={item}>{item}</p>) : <p>Your calculations will show here.</p>}</div>
          </div>}

          {tool === 'percent' && <div className="form-tool">
            <div className="tool-heading"><span>01 — QUICK MATH</span><h2>{percentMode === 'of' ? 'Find a percentage' : percentMode === 'discount' ? 'Take a discount' : 'Add tax'}</h2><p>{percentMode === 'of' ? 'What is a percentage of an amount?' : percentMode === 'discount' ? 'See the price after a percentage off.' : 'Estimate tax on a subtotal.'}</p></div>
            <div className="mode-switch" role="group" aria-label="Percentage calculation mode">{([['of', 'Percent of'], ['discount', 'Discount'], ['tax', 'Tax']] as [PercentMode, string][]).map(([id, label]) => <button key={id} className={percentMode === id ? 'selected' : ''} aria-pressed={percentMode === id} onClick={() => setPercentMode(id)}>{label}</button>)}</div>
            <label>{percentMode === 'discount' ? 'Discount' : 'Rate'} <div className="input-unit"><input value={second} onChange={(event) => setSecond(event.target.value)} inputMode="decimal" /><span>%</span></div></label>
            <label>{percentMode === 'discount' ? 'Original price' : percentMode === 'tax' ? 'Subtotal' : 'Of amount'} <div className="input-unit"><span>$</span><input value={first} onChange={(event) => setFirst(event.target.value)} inputMode="decimal" /></div></label>
            <div className="answer-box"><span>{percentMode === 'of' ? 'THE ANSWER' : percentMode === 'discount' ? 'PRICE AFTER DISCOUNT' : 'ESTIMATED TOTAL'}</span><strong>{money(percentMode === 'of' ? percentAmount : percentMode === 'discount' ? Number(first || 0) - percentAmount : Number(first || 0) + percentAmount)}</strong><small>{percentMode === 'of' ? `${second || 0}% of ${money(Number(first || 0))}` : `${money(percentAmount)} ${percentMode === 'discount' ? 'off' : 'estimated tax'}`}</small></div>
          </div>}

          {tool === 'split' && <div className="form-tool">
            <div className="tool-heading"><span>02 — OUT TOGETHER</span><h2>Split the bill</h2><p>Tip included, divided evenly.</p></div>
            <label>Bill total <div className="input-unit"><span>$</span><input value={first} onChange={(event) => setFirst(event.target.value)} inputMode="decimal" /></div></label>
            <div className="two-inputs"><label>Tip <div className="input-unit"><input value={second} onChange={(event) => setSecond(event.target.value)} inputMode="decimal" /><span>%</span></div></label><label>People <div className="input-unit"><input type="number" min="1" value={people} onChange={(event) => setPeople(event.target.value)} /></div></label></div>
            <div className="answer-box"><span>EACH PERSON PAYS</span><strong>{money(splitAmount)}</strong><small>{money(Number(first || 0) * Number(second || 0) / 100)} tip included</small></div>
          </div>}

          {tool === 'convert' && <div className="form-tool">
            <div className="tool-heading"><span>03 — EVERYDAY CONVERSIONS</span><h2>{conversionMode === 'temperature' ? 'Temperature' : 'Distance'}</h2><p>Simple conversions, with the factor shown.</p></div>
            <div className="mode-switch" role="group" aria-label="Choose conversion">{(['temperature', 'distance'] as const).map((item) => <button key={item} className={conversionMode === item ? 'selected' : ''} aria-pressed={conversionMode === item} onClick={() => setConversionMode(item)}>{item === 'temperature' ? 'Temperature' : 'Distance'}</button>)}</div>
            {conversionMode === 'temperature' ? <><label>Temperature <div className="input-unit"><input value={temperature} onChange={(event) => setTemperature(event.target.value)} inputMode="decimal" /><span>°C</span></div></label><div className="conversion-arrow">°C <span>→</span> °F</div><div className="answer-box"><span>CONVERTED</span><strong>{Number.isFinite(fahrenheit) ? `${Number(fahrenheit.toFixed(1))}°F` : '—'}</strong><small>°C × 9 ÷ 5 + 32</small></div></> : <><label>Direction<select className="conversion-select" value={distanceDirection} onChange={(event) => setDistanceDirection(event.target.value as 'km-mi' | 'mi-km')}><option value="km-mi">Kilometers to miles</option><option value="mi-km">Miles to kilometers</option></select></label><label>{distanceDirection === 'km-mi' ? 'Kilometers' : 'Miles'}<div className="input-unit"><input value={distance} onChange={(event) => setDistance(event.target.value)} inputMode="decimal" /><span>{distanceDirection === 'km-mi' ? 'km' : 'mi'}</span></div></label><div className="answer-box"><span>CONVERTED</span><strong>{Number.isFinite(distanceResult) ? `${Number(distanceResult.toFixed(3))} ${distanceDirection === 'km-mi' ? 'mi' : 'km'}` : '—'}</strong><small>{distanceDirection === 'km-mi' ? 'km × 0.621371' : 'mi ÷ 0.621371'}</small></div></>}
          </div>}
          <footer className="panel-footer"><span>COMMON GROUND · CALCULATOR SUITE</span><span>Made for clarity <b>✳</b></span></footer>
        </section>
      </section>
      <div className="calc-bottom"><span>01</span><span>Clarity, in every calculation.</span><span>Q1 · 2027</span></div>
    </main>
  );
}

export default App;