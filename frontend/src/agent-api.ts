// The AI agent part of the editor (#696): the plan an agent left through the integration's MCP server, waiting to be
// looked at. The server keeps one draft per home and user; the panel only reads and clears it. Only for a backend that
// speaks protocol 7 (BuildingController.speaks).

import type { HomeAssistant } from "./types.ts";

/** The first protocol with the `home_3d/agent/…` commands. */
export const AGENT_PROTOCOL = 7;

export interface AgentDraft {
  /** The plan in the import format, as the agent wrote it: nothing in it is trusted. */
  plan: unknown;
  revision: number;
  /** When it last changed (ISO time). */
  updated: string;
  /** The agent says it is ready; else it is still at work. */
  submitted: boolean;
  user_name?: string | null;
}

export interface AgentState {
  /** Agents may connect (the integration's Configure). */
  enabled: boolean;
  /** They may read the names of devices and areas. */
  devices: boolean;
  /** The path of the MCP server on this Home Assistant. */
  url_path: string;
  draft: AgentDraft | null;
}

const at = (home?: string | null): { home_id?: string } => (home ? { home_id: home } : {});

export function fetchAgent(hass: HomeAssistant, home?: string | null): Promise<AgentState> {
  return hass.callWS<AgentState>({ type: "home_3d/agent/get", ...at(home) });
}

/** Throws the waiting draft away, if it is still the one the person saw. */
export function clearAgentDraft(hass: HomeAssistant, revision: number, home?: string | null): Promise<unknown> {
  return hass.callWS({ type: "home_3d/agent/clear", revision, ...at(home) });
}

/** Tells when the draft or the settings change; what they are is asked for with `fetchAgent`. */
export function subscribeAgent(hass: HomeAssistant, callback: () => void, home?: string | null): Promise<() => Promise<void>> {
  return hass.connection.subscribeMessage<unknown>(() => callback(), { type: "home_3d/agent/subscribe", ...at(home) });
}
