// Admin's launch board: every task and blocker between here and launch, in four columns.
// Drag a card to another column, or open it to change anything. Admins and team members
// (SJT_TEAM_EMAILS, for interns) can use it; team members see nothing else in admin.

import { useEffect, useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { MILESTONES, OWNER_SUGGESTIONS, TASK_STATUSES, type MilestoneId, type Task, type TaskStatus } from '../../content/launch-plan';
import { api } from '../serverApi';

const STATUS_NAME = Object.fromEntries(TASK_STATUSES) as Record<TaskStatus, string>;
const MILESTONE_NAME = Object.fromEntries(MILESTONES.map((item) => [item.id, item.name])) as Record<MilestoneId, string>;
const shortMilestone = (id: MilestoneId) => MILESTONE_NAME[id].replace(/ · .*/, '');
const DONE_SHOWN = 6;

type Draft = Partial<Task> & { title: string };

export function LaunchBoard({ head }: { head: (title: string, children?: ReactNode) => ReactNode }) {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState('');
  const [milestone, setMilestone] = useState<MilestoneId | 'all'>('all');
  const [owner, setOwner] = useState('all');
  const [blockersOnly, setBlockersOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [showAllDone, setShowAllDone] = useState(false);

  const load = () => api<{ tasks: Task[] }>('/api/admin/tasks').then((result) => {
    if (result.ok) { setTasks(result.data.tasks); setError(''); } else setError(result.error);
  });
  useEffect(() => { void load(); }, []);

  const owners = useMemo(() => [...new Set([...OWNER_SUGGESTIONS, ...(tasks || []).map((task) => task.owner)])], [tasks]);
  if (!tasks) return <>{head('Launch board')}{error ? <p className="checkout-error" role="alert">{error}</p> : <p className="admin-muted">Loading…</p>}</>;

  const words = search.trim().toLowerCase();
  const shown = tasks.filter((task) => (milestone === 'all' || task.milestone === milestone) && (owner === 'all' || task.owner === owner) && (!blockersOnly || task.launchBlocker)
    && (!words || `${task.title} ${task.notes || ''} ${task.waitingOn || ''} ${task.owner}`.toLowerCase().includes(words)));
  const column = (status: TaskStatus) => shown.filter((task) => task.status === status).sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high') || Number(b.launchBlocker) - Number(a.launchBlocker) || a.order - b.order);

  const openBlockers = tasks.filter((task) => task.launchBlocker && task.status !== 'done');
  const blockedNow = tasks.filter((task) => task.status === 'blocked');
  // The next milestone: the first one with work left.
  const upNext = MILESTONES.find((item) => tasks.some((task) => task.milestone === item.id && task.status !== 'done'));

  async function save(id: string, patch: Partial<Task>) {
    const before = tasks;
    setTasks((list) => list!.map((task) => task.id === id ? { ...task, ...patch } : task));
    const result = await api<{ task: Task }>(`/api/admin/tasks/${id}`, { method: 'PATCH', body: patch });
    if (!result.ok) { setTasks(before); setError(result.error); return false; }
    setTasks((list) => list!.map((task) => task.id === id ? result.data.task : task));
    setError('');
    return true;
  }

  async function saveEditing() {
    if (!editing) return;
    const { id, createdAt: _c, updatedAt: _u, updatedBy: _b, order: _o, ...fields } = editing as Task;
    if (!id) {
      const result = await api<{ task: Task }>('/api/admin/tasks', { method: 'POST', body: fields });
      if (!result.ok) { setError(result.error); return; }
      setTasks((list) => [...list!, result.data.task]);
      setEditing(null);
      return;
    }
    if (await save(id, fields)) setEditing(null);
  }

  async function remove(task: Task) {
    if (!confirm(`Delete “${task.title}”? This can’t be undone.`)) return;
    const result = await api(`/api/admin/tasks/${task.id}`, { method: 'DELETE', body: {} });
    if (!result.ok) { setError(result.error); return; }
    setTasks((list) => list!.filter((item) => item.id !== task.id));
    setEditing(null);
  }

  function drop(event: DragEvent, status: TaskStatus) {
    event.preventDefault();
    setOver(null);
    const id = event.dataTransfer.getData('text/plain') || dragging;
    setDragging(null);
    const task = tasks!.find((item) => item.id === id);
    if (!task || task.status === status) return;
    if (status === 'blocked') { setEditing({ ...task, status: 'blocked' }); return; } // ask what it's waiting on
    void save(task.id, { status, order: Date.now() });
  }

  const card = (task: Task) => <li key={task.id}
    className={`board-card status-${task.status} ${task.priority === 'high' ? 'high' : ''} ${task.launchBlocker && task.status !== 'done' ? 'blocker' : ''} ${dragging === task.id ? 'dragging' : ''}`}
    draggable onDragStart={(event) => { event.dataTransfer.setData('text/plain', task.id); event.dataTransfer.effectAllowed = 'move'; setDragging(task.id); }} onDragEnd={() => { setDragging(null); setOver(null); }}>
    <button type="button" className="board-card-open" onClick={() => setEditing({ ...task })} aria-label={`${task.title}. ${STATUS_NAME[task.status]}. Open to edit.`}>
      <span className="board-card-tags">
        <span className={`board-chip m-${task.milestone}`}>{shortMilestone(task.milestone)}</span>
        {task.launchBlocker && task.status !== 'done' && <span className="board-chip blocker">Launch blocker</span>}
        {task.priority === 'high' && task.status !== 'done' && <span className="board-chip high">High</span>}
      </span>
      <strong>{task.title}</strong>
      {task.status === 'blocked' && task.waitingOn && <span className="board-waiting">⛔ Waiting on: {task.waitingOn}</span>}
      <span className="board-card-foot"><span className="board-owner">{task.owner}</span>{task.notes && <span title={task.notes}>📝</span>}</span>
    </button>
    <select className="board-move" value={task.status} aria-label={`Move “${task.title}”`} onChange={(event) => {
      const status = event.target.value as TaskStatus;
      if (status === 'blocked') setEditing({ ...task, status }); else void save(task.id, { status, order: Date.now() });
    }}>{TASK_STATUSES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
  </li>;

  return <>
    {head('Launch board', <button type="button" className="admin-primary" onClick={() => setEditing({ title: '', milestone: upNext?.id || 'p3', status: 'todo', owner: 'Unassigned', priority: 'normal', launchBlocker: false })}>Add task</button>)}
    <p className="admin-muted">Everything left between here and launch. Drag a card to another column, or use its menu. Open a card to change who owns it, add notes, or say what it’s waiting on.</p>

    <div className="board-summary">
      <div className={`board-stat ${openBlockers.length ? 'warn' : 'ok'}`}><strong>{openBlockers.length}</strong><span>launch blocker{openBlockers.length === 1 ? '' : 's'} left</span></div>
      <div className={`board-stat ${blockedNow.length ? 'bad' : 'ok'}`}><strong>{blockedNow.length}</strong><span>blocked</span></div>
      <div className="board-stat"><strong>{tasks.filter((task) => task.status === 'doing').length}</strong><span>in progress</span></div>
      <div className="board-stat"><strong>{Math.round((tasks.filter((task) => task.status === 'done').length / Math.max(1, tasks.length)) * 100)}%</strong><span>done overall</span></div>
    </div>

    <ol className="board-milestones" aria-label="Milestones">
      {MILESTONES.map((item) => {
        const mine = tasks.filter((task) => task.milestone === item.id);
        const done = mine.filter((task) => task.status === 'done').length;
        const blocked = mine.filter((task) => task.status === 'blocked').length;
        const complete = mine.length > 0 && done === mine.length;
        return <li key={item.id}>
          <button type="button" className={`board-milestone ${milestone === item.id ? 'active' : ''} ${complete ? 'complete' : ''} ${upNext?.id === item.id ? 'next' : ''}`} aria-pressed={milestone === item.id} onClick={() => setMilestone(milestone === item.id ? 'all' : item.id)} title={item.goal}>
            <span className="board-milestone-name">{complete ? '✓ ' : ''}{item.name}{upNext?.id === item.id && <em>Up next</em>}</span>
            <span className="board-bar"><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} /></span>
            <span className="board-milestone-count">{done}/{mine.length} done{blocked ? <b> · {blocked} blocked</b> : ''}</span>
          </button>
        </li>;
      })}
    </ol>

    <div className="admin-filters board-filters">
      <input type="search" placeholder="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search tasks" />
      <select value={owner} onChange={(event) => setOwner(event.target.value)} aria-label="Owner"><option value="all">Everyone</option>{owners.map((name) => <option key={name}>{name}</option>)}</select>
      <label className="board-check"><input type="checkbox" checked={blockersOnly} onChange={(event) => setBlockersOnly(event.target.checked)} /> Launch blockers only</label>
      {(milestone !== 'all' || owner !== 'all' || blockersOnly || words) && <button type="button" className="account-text-button" onClick={() => { setMilestone('all'); setOwner('all'); setBlockersOnly(false); setSearch(''); }}>Clear filters</button>}
    </div>
    {error && <p className="checkout-error" role="alert">{error}</p>}

    <div className="board-columns">
      {TASK_STATUSES.map(([status, label]) => {
        const list = column(status);
        const visible = status === 'done' && !showAllDone ? list.slice(0, DONE_SHOWN) : list;
        return <section key={status} className={`board-column col-${status} ${over === status ? 'over' : ''}`} aria-label={`${label}, ${list.length}`}
          onDragOver={(event) => { event.preventDefault(); setOver(status); }} onDragLeave={() => setOver((current) => current === status ? null : current)} onDrop={(event) => drop(event, status)}>
          <h2><span className="board-dot" />{label}<span className="board-count">{list.length}</span></h2>
          <ul>{visible.map(card)}</ul>
          {!list.length && <p className="board-empty">{status === 'blocked' ? 'Nothing blocked.' : 'Nothing here.'}</p>}
          {status === 'done' && list.length > DONE_SHOWN && <button type="button" className="account-text-button" onClick={() => setShowAllDone(!showAllDone)}>{showAllDone ? 'Show fewer' : `Show all ${list.length}`}</button>}
        </section>;
      })}
    </div>

    {editing && <div className="board-dialog-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
      <div className="board-dialog" role="dialog" aria-modal="true" aria-label={editing.id ? 'Edit task' : 'New task'} onKeyDown={(event) => { if (event.key === 'Escape') setEditing(null); }}>
        <h2>{editing.id ? 'Edit task' : 'New task'}</h2>
        <label className="admin-field"><span>Task</span><input autoFocus value={editing.title} maxLength={140} onChange={(event) => setEditing({ ...editing, title: event.target.value })} placeholder="What needs doing" /></label>
        <div className="board-dialog-row">
          <label className="admin-field"><span>Status</span><select value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value as TaskStatus })}>{TASK_STATUSES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="admin-field"><span>Milestone</span><select value={editing.milestone} onChange={(event) => setEditing({ ...editing, milestone: event.target.value as MilestoneId })}>{MILESTONES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        {editing.status === 'blocked' && <label className="admin-field"><span>Waiting on</span><input value={editing.waitingOn || ''} maxLength={200} onChange={(event) => setEditing({ ...editing, waitingOn: event.target.value })} placeholder="e.g. Stripe test keys, a reply from the print partner" /></label>}
        <div className="board-dialog-row">
          <label className="admin-field"><span>Owner</span><input list="board-owners" value={editing.owner || ''} maxLength={40} onChange={(event) => setEditing({ ...editing, owner: event.target.value })} /></label>
          <datalist id="board-owners">{owners.map((name) => <option key={name} value={name} />)}</datalist>
          <label className="admin-field"><span>Priority</span><select value={editing.priority} onChange={(event) => setEditing({ ...editing, priority: event.target.value as Task['priority'] })}><option value="normal">Normal</option><option value="high">High</option></select></label>
        </div>
        <label className="board-check"><input type="checkbox" checked={Boolean(editing.launchBlocker)} onChange={(event) => setEditing({ ...editing, launchBlocker: event.target.checked })} /> Launch blocker: the site can’t go live until this is done</label>
        <label className="admin-field"><span>Notes</span><textarea rows={4} maxLength={2000} value={editing.notes || ''} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} placeholder="Steps, links, what was decided" /></label>
        {editing.updatedAt && <p className="admin-muted small">Last changed {new Date(editing.updatedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} by {editing.updatedBy}</p>}
        <div className="board-dialog-actions">
          <button type="button" className="admin-primary" disabled={!editing.title.trim()} onClick={() => void saveEditing()}>{editing.id ? 'Save' : 'Add task'}</button>
          <button type="button" className="admin-secondary" onClick={() => setEditing(null)}>Cancel</button>
          {editing.id && <button type="button" className="account-text-button danger" onClick={() => void remove(editing as Task)}>Delete</button>}
        </div>
      </div>
    </div>}
  </>;
}
