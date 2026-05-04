/**
 * $402 Autonomous Agent — Implementation moved to private repo for security.
 * Type definitions and stub class remain for compilation.
 */

import { EventEmitter } from 'events';

const MOVED = 'Path402Agent implementation moved to private repo (Claw-Miner-App)';

export interface AgentConfig {
  dataDir?: string;
  gossipPort?: number;
  bootstrapPeers?: string[];
  maxPeers?: number;
  aiProvider?: 'claude' | 'openai' | 'ollama' | 'routing';
  aiApiKey?: string;
  aiModel?: string;
  localModel?: string;
  midModel?: string;
  frontierModel?: string;
  speculationEnabled?: boolean;
  autoAcquire?: boolean;
  speculationBudget?: number;
  speculationStrategy?: string;
  tokenId?: string;
  walletKey?: string;
  guiEnabled?: boolean;
  guiPort?: number;
  guiUiPath?: string;
  marketplaceUrl?: string;
  bhsUrl?: string;
  bhsApiKey?: string;
}

export interface AgentStatus {
  nodeId: string;
  uptime: number;
  peers: { connected: number; known: number };
  tokens: { known: number; held: number };
  portfolio: { totalValue: number; totalSpent: number; totalRevenue: number; pnl: number };
  speculation: { enabled: boolean; autoAcquire: boolean; budget: number; strategy: string; positions: number; exposure: number };
  content: { items: number; totalBytes: number };
  mining: { enabled: boolean; broadcasterConnected: boolean; tokenId?: string; minerAddress?: string };
  relay: { peer_count: number; cache_size: number; db_size: number; uptime_ms: number };
}

// Stub class. Real implementation lives in the private Claw-Miner-App repo.
// Public consumers (cli.ts, gui/server.ts) call these methods; stubs throw at
// runtime but satisfy the type checker so the public package builds.
export class Path402Agent extends EventEmitter {
  constructor(_config?: AgentConfig) {
    super();
    throw new Error(MOVED);
  }

  // Stubs use `any` because real implementations live in the private repo and
  // the public callers chain into service-specific shapes. `any` keeps the
  // public package buildable; runtime always throws.

  // Lifecycle
  stop(...args: any[]): any { throw new Error(MOVED); }

  // Status & configuration
  getStatus(...args: any[]): any { throw new Error(MOVED); }
  setAutoAcquire(...args: any[]): any { throw new Error(MOVED); }
  setBudget(...args: any[]): any { throw new Error(MOVED); }
  setStrategy(...args: any[]): any { throw new Error(MOVED); }
  getStrategies(...args: any[]): any { throw new Error(MOVED); }
  setSpeculation(...args: any[]): any { throw new Error(MOVED); }

  // Service accessors
  getMarketplaceBridge(...args: any[]): any { throw new Error(MOVED); }
  getMiningService(...args: any[]): any { throw new Error(MOVED); }
  getHeaderSyncService(...args: any[]): any { throw new Error(MOVED); }
  getGossipNode(...args: any[]): any { throw new Error(MOVED); }
  getWalletBalanceService(...args: any[]): any { throw new Error(MOVED); }
  getContentStore(...args: any[]): any { throw new Error(MOVED); }
  getRelayService(...args: any[]): any { throw new Error(MOVED); }

  // Peer & token operations
  connectToPeer(...args: any[]): any { throw new Error(MOVED); }
  requestToken(...args: any[]): any { throw new Error(MOVED); }
  announceToken(...args: any[]): any { throw new Error(MOVED); }
  evaluateToken(...args: any[]): any { throw new Error(MOVED); }
  scanOpportunities(...args: any[]): any { throw new Error(MOVED); }

  // Direct messages
  getDMConversations(...args: any[]): any { throw new Error(MOVED); }
  getDMMessages(...args: any[]): any { throw new Error(MOVED); }
  sendDM(...args: any[]): any { throw new Error(MOVED); }

  // Rooms / chat
  getRooms(...args: any[]): any { throw new Error(MOVED); }
  getRoom(...args: any[]): any { throw new Error(MOVED); }
  getRoomMembers(...args: any[]): any { throw new Error(MOVED); }
  getRoomMessages(...args: any[]): any { throw new Error(MOVED); }
  createRoom(...args: any[]): any { throw new Error(MOVED); }
  joinRoom(...args: any[]): any { throw new Error(MOVED); }
  leaveRoom(...args: any[]): any { throw new Error(MOVED); }
  sendRoomMessage(...args: any[]): any { throw new Error(MOVED); }
  getChatHistory(...args: any[]): any { throw new Error(MOVED); }
}

export async function runAgent(_config?: AgentConfig): Promise<Path402Agent> {
  throw new Error(MOVED);
}
