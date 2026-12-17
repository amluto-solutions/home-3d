// "An AI agent prepared a plan" (#696): one quiet line over the editor's plan with Review and Dismiss. The element also
// watches the waiting draft for the import dialog, which shows it live: it tells the editor what the server has
// (`agent-state`). A lazy chunk of its own (lazy.ts), loaded only with a server that knows AI agents.

import { css, html, LitElement, nothing } from "lit";
import { clearAgentDraft, fetchAgent, subscribeAgent, type AgentState } from "../../agent-api.ts";
import { defineElement } from "../../define.ts";
import type { HomeAssistant } from "../../types.ts";

export class AgentLine extends LitElement {
  static properties = {
    hass: { attribute: false },
    home: { attribute: false },
    t: { attribute: false },
    ask: { attribute: false },
    quiet: { type: Boolean },
    _state: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  /** The home being edited: the draft is one per home and user. */
  declare home: string | null | undefined;
  declare t: (key: string) => string;
  /** Asks the person to confirm (the editor's own dialog). */
  declare ask: (text: string, ok: string) => Promise<boolean>;
  /** The import dialog is open: no line, only the watch. */
  declare quiet: boolean;
  declare _state: AgentState | null;
  /** What is watched now; another home, or the line drawn anew, starts over. */
  private watching: { home: string | null | undefined; end: () => void } | null = null;

  constructor() {
    super();
    this.hass = undefined;
    this.home = null;
    this.t = (k) => k;
    this.ask = async () => false;
    this.quiet = false;
    this._state = null;
  }

  static styles = css`
    div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      padding: 6px 8px 6px 14px;
      border: 1px solid var(--fp3d-line);
      border-radius: 12px;
      background: var(--fp3d-chrome-solid);
      box-shadow: var(--fp3d-shadow);
      font: 14px/1.35 var(--fp3d-font);
      color: var(--fp3d-text);
    }
    span {
      margin-inline-end: 6px;
    }
    @media (max-width: 600px) {
      span {
        flex: 1 0 100%;
      }
    }
    button {
      min-height: 36px;
      padding: 4px 12px;
      border: 1px solid var(--fp3d-line);
      border-radius: 9px;
      background: none;
      color: var(--fp3d-text);
      font: inherit;
      cursor: pointer;
    }
    button:hover {
      background: color-mix(in srgb, var(--fp3d-accent) 18%, transparent);
    }
    button:focus-visible {
      outline: 2px solid var(--fp3d-accent);
      outline-offset: 2px;
    }
    .review {
      border-color: var(--fp3d-accent);
      font-weight: 600;
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.watch();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.watching?.end();
  }

  protected willUpdate(): void {
    if (this.hass && (!this.watching || this.watching.home !== this.home)) this.watch();
  }

  private tell(state: AgentState | null): void {
    this._state = state;
    this.dispatchEvent(new CustomEvent("agent-state", { detail: state }));
  }

  /** Follows the draft of this home; a watch that runs already ends first. */
  watch(): void {
    this.watching?.end();
    const { hass, home } = this;
    if (!hass) return;
    let ended = false;
    let stop: (() => Promise<void>) | null = null;
    this.watching = {
      home,
      end: () => {
        ended = true;
        this.watching = null;
        void stop?.().catch(() => undefined);
      },
    };
    let asked = 0;
    // an event only says that something changed; of two answers under way the later one counts
    const read = () => {
      const turn = ++asked;
      void fetchAgent(hass, home).then(
        (state) => {
          if (!ended && turn === asked) this.tell(state);
        },
        () => undefined,
      );
    };
    read();
    void subscribeAgent(hass, read, home).then(
      (off) => {
        if (ended) void off().catch(() => undefined);
        else stop = off;
      },
      () => undefined,
    );
  }

  async dismiss(): Promise<void> {
    if (await this.ask(this.t("agent_dismiss_confirm"), this.t("agent_dismiss"))) await this.clear();
  }

  /** Takes the draft away: the revision seen last, or the one that was imported. A newer one stays and shows again. */
  async clear(revision = this._state?.draft?.revision): Promise<void> {
    const { hass, home, _state } = this;
    if (!hass || !_state?.draft || revision === undefined) return;
    this.tell({ ..._state, draft: null });
    try {
      await clearAgentDraft(hass, revision, home);
    } catch {
      // changed meanwhile, or gone already: what the server has now is shown
      this.watch();
    }
  }

  protected render() {
    const draft = this._state?.draft;
    if (!draft || this.quiet) return nothing;
    return html`<div role="status">
      <span>${this.t(draft.submitted ? "agent_line" : "agent_line_working")}</span>
      <button class="review" @click=${() => this.dispatchEvent(new CustomEvent("agent-review"))}>${this.t("agent_review")}</button>
      <button @click=${() => void this.dismiss()}>${this.t("agent_dismiss")}</button>
    </div>`;
  }
}

defineElement("fp3d-agent-line", AgentLine);
