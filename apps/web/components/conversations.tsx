'use client';
import { useEffect, useRef, useState } from 'react';
import { Bot, Plus, Send, UserRound, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useData } from '@/hooks/use-data';
import { date, post, shortId, type Row } from '@/lib/api';
import { useSession } from '@/providers/session';
import { Badge, Button, Empty, ErrorNotice, Field, Loading, Modal, PageHeader } from './ui';

export function Conversations() {
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [create, setCreate] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [search, setSearch] = useState('');
  const request = useRef<{ id: string; message: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const { active } = useSession();
  const customer = active?.role === 'customer';
  const conversations = useData<Row[]>('/conversations', 5000);
  const messages = useData<Row[]>(selected ? `/conversations/${selected}/messages` : null, 3000);
  const customers = useData<Row[]>(!customer ? '/customers' : null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) setSelected(id);
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  }, [messages.data?.length]);
  async function start() {
    setBusy(true);
    setError('');
    try {
      const conversation = await post<Row>('/conversations', {
        customerId: customer ? undefined : customerId,
      });
      setSelected(String(conversation.id));
      setCreate(false);
      await conversations.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start a conversation.');
    } finally {
      setBusy(false);
    }
  }
  async function send(text: string) {
    if (!selected || !text.trim()) return;
    setBusy(true);
    setError('');
    if (request.current?.message !== text)
      request.current = { id: crypto.randomUUID(), message: text };
    try {
      await post(`/conversations/${selected}/messages`, {
        message: text,
        requestId: request.current.id,
      });
      request.current = null;
      setDraft('');
      await messages.refresh();
      await conversations.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Message could not be saved.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="CONNECTED CUSTOMER SUPPORT"
        title={customer ? 'A clear path to help.' : 'Conversations'}
        description="Customer requests, real evidence, and recorded outcomes in one place."
        actions={
          <Button
            onClick={() => {
              setError('');
              setCreate(true);
            }}
          >
            <Plus size={17} />
            New conversation
          </Button>
        }
      />
      <div className="conversation-workspace">
        <aside className="conversation-list">
          <div className="conversation-list-header">
            <h2>
              Inbox <span>{conversations.data?.length ?? 0}</span>
            </h2>
            <input
              aria-label="Search conversations"
              placeholder="Search conversation ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {conversations.error && <ErrorNotice message={conversations.error} />}
          {conversations.loading ? (
            <Loading />
          ) : conversations.data?.length ? (
            conversations.data
              .filter((c) => String(c.id).includes(search))
              .map((c) => {
                const name = customer
                  ? 'Support conversation'
                  : String(
                      customers.data?.find((v) => v.id === c.customer_id)?.name ??
                        'Customer request',
                    );
                return (
                  <button
                    className={`conversation-item ${selected === c.id ? 'current' : ''}`}
                    key={String(c.id)}
                    onClick={() => setSelected(String(c.id))}
                  >
                    <div>
                      <span className="person-avatar">{customer ? 'AH' : name.slice(0, 1)}</span>
                      <strong>{name}</strong>
                    </div>
                    <span>
                      #{shortId(c.id)} <span>{date(c.updated_at)}</span>
                    </span>
                    <Badge>{String(c.status)}</Badge>
                  </button>
                );
              })
          ) : (
            <Empty
              title="Your inbox is clear"
              description="Start a conversation to create a recorded support request."
            />
          )}
        </aside>
        <section className="chat-panel">
          {!selected ? (
            <Empty
              title="Every resolution starts with a conversation."
              description="Choose a conversation or start a new one. Order details come from verified backend records."
              action={
                <Button variant="secondary" onClick={() => setCreate(true)}>
                  Start a conversation
                </Button>
              }
            />
          ) : (
            <>
              <header className="chat-header">
                <div>
                  <div>
                    <h2>Support · {shortId(selected)}</h2>
                    <small>
                      <Badge>
                        {String(
                          conversations.data?.find((c) => c.id === selected)?.status ?? 'active',
                        )}
                      </Badge>
                    </small>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void send('Please escalate my request to a human support agent.')}
                >
                  Ask for a human
                  <ArrowUpRight size={15} />
                </Button>
              </header>
              <div className="chat-messages" aria-live="polite">
                {messages.error && <ErrorNotice message={messages.error} />}
                {messages.loading ? (
                  <Loading />
                ) : messages.data?.length ? (
                  messages.data.map((m) => (
                    <ChatMessage key={String(m.id)} message={m} customer={customer} />
                  ))
                ) : (
                  <div className="chat-welcome">
                    <Bot size={30} />
                    <h3>How can we help?</h3>
                    <p>
                      Include an order number, such as AH-1042, so the agent can check the right
                      record.
                    </p>
                    <div>
                      {[
                        'Where is my order?',
                        'I need help with a damaged item.',
                        'I want to speak to a human.',
                      ].map((text) => (
                        <button key={text} onClick={() => setDraft(text)}>
                          {text}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div ref={end} />
              </div>
              <form
                className="chat-compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(draft);
                }}
              >
                {error && <ErrorNotice message={error} />}
                <label className="sr-only" htmlFor="chat-message">
                  Your message
                </label>
                <textarea
                  id="chat-message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Tell us what you need. Include an order number…"
                  maxLength={6000}
                  required
                  rows={2}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !busy) {
                      e.preventDefault();
                      void send(draft);
                    }
                  }}
                />
                <div>
                  <small>
                    ◇ Operations are policy checked. Payment transactions are simulated.
                  </small>
                  <Button
                    type="submit"
                    busy={busy}
                    disabled={!draft.trim()}
                    aria-label="Send message"
                  >
                    <Send size={17} />
                    <span>Send</span>
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
      {create && (
        <Modal title="Start a support conversation" onClose={() => setCreate(false)}>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void start();
            }}
          >
            {!customer && (
              <Field label="Customer">
                <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                  <option value="">Choose customer</option>
                  {customers.data?.map((c) => (
                    <option key={String(c.id)} value={String(c.id)}>
                      {String(c.name)} · {String(c.email)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <p>
              A conversation keeps messages and workflow outcomes together. The agent can only
              inspect this customer’s orders.
            </p>
            {error && <ErrorNotice message={error} />}
            <Button busy={busy}>Start conversation</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function ChatMessage({ message: m, customer }: { message: Row; customer: boolean }) {
  const runId = (m.metadata as Row | undefined)?.runId;
  return (
    <article
      className={`chat-message ${m.sender_type === 'agent' ? 'from-agent' : 'from-customer'}`}
    >
      <span className="message-avatar">
        {m.sender_type === 'agent' ? <Bot size={18} /> : <UserRound size={18} />}
      </span>
      <div>
        <div className="message-meta">
          <strong>{m.sender_type === 'agent' ? 'ActionHarbor' : 'Customer request'}</strong>
          <time>{date(m.created_at)}</time>
        </div>
        <p>{String(m.message)}</p>
        {m.sender_type === 'agent' && !customer && Boolean(runId) && (
          <Link href={`/agent/traces?id=${runId}`}>
            Inspect execution
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>
    </article>
  );
}
