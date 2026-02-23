import {
  GameState, GameAction, GameConfig, Player, PlayerAction,
  BettingRound, GamePhase, SidePot, Card, ClientGameState,
  PublicPlayer, HandEvaluation, DEFAULT_GAME_CONFIG,
} from './types';
import { Deck } from './deck';
import { evaluateHand, compareHands } from './hand-evaluator';

export interface GameResult {
  winners: { playerId: string; amount: number; hand?: HandEvaluation }[];
  showdown: { playerId: string; cards: Card[]; hand: HandEvaluation }[];
}

export class GameEngine {
  private state: GameState;
  private deck: Deck;
  /** Tracks which players have acted in the current betting round */
  private actedThisRound = new Set<string>();
  /** Unix timestamp (ms) when the current turn expires */
  private turnDeadline: number | null = null;

  constructor(config: Partial<GameConfig> = {}) {
    this.deck = new Deck();
    this.state = {
      phase: 'waiting',
      bettingRound: 'preflop',
      players: [],
      communityCards: [],
      pots: [{ amount: 0, eligiblePlayerIds: [] }],
      currentPlayerIndex: -1,
      dealerIndex: -1,
      minRaise: config.bigBlind ?? DEFAULT_GAME_CONFIG.bigBlind,
      currentBet: 0,
      config: { ...DEFAULT_GAME_CONFIG, ...config },
      roundHistory: [],
    };
  }

  getState(): GameState {
    return this.state;
  }

  getClientState(playerId: string): ClientGameState {
    const me = this.state.players.find(p => p.id === playerId);
    return {
      phase: this.state.phase,
      bettingRound: this.state.bettingRound,
      players: this.state.players.map(p => this.toPublicPlayer(p)),
      myCards: me?.holeCards ?? [],
      myPlayerId: playerId,
      communityCards: this.state.communityCards,
      pots: this.state.pots,
      currentPlayerIndex: this.state.currentPlayerIndex,
      dealerIndex: this.state.dealerIndex,
      minRaise: this.state.minRaise,
      currentBet: this.state.currentBet,
      config: this.state.config,
      availableActions: me ? this.getAvailableActions(me) : [],
      roundHistory: this.state.roundHistory,
      turnDeadline: this.turnDeadline,
    };
  }

  setTurnDeadline(deadline: number | null): void {
    this.turnDeadline = deadline;
  }

  private toPublicPlayer(player: Player): PublicPlayer {
    return {
      id: player.id,
      nickname: player.nickname,
      chips: player.chips,
      seatIndex: player.seatIndex,
      status: player.status,
      hasCards: player.holeCards.length > 0,
      currentBet: player.currentBet,
      isDealer: player.isDealer,
      isSmallBlind: player.isSmallBlind,
      isBigBlind: player.isBigBlind,
      lastAction: player.lastAction,
    };
  }

  // ============ Player Management ============

  addPlayer(id: string, nickname: string, seatIndex: number): boolean {
    if (this.state.players.length >= this.state.config.maxPlayers) return false;
    if (this.state.players.some(p => p.seatIndex === seatIndex)) return false;
    if (this.state.players.some(p => p.id === id)) return false;

    this.state.players.push({
      id, nickname, seatIndex,
      chips: this.state.config.initialChips,
      status: 'waiting',
      holeCards: [],
      currentBet: 0,
      isDealer: false,
      isSmallBlind: false,
      isBigBlind: false,
    });
    return true;
  }

  removePlayer(id: string): boolean {
    const idx = this.state.players.findIndex(p => p.id === id);
    if (idx === -1) return false;
    this.state.players.splice(idx, 1);
    return true;
  }

  getNextAvailableSeat(): number {
    const taken = new Set(this.state.players.map(p => p.seatIndex));
    for (let i = 0; i < this.state.config.maxPlayers; i++) {
      if (!taken.has(i)) return i;
    }
    return -1;
  }

  // ============ Game Flow ============

  canStart(): boolean {
    const seatedPlayers = this.state.players.filter(p => p.status !== 'disconnected');
    return this.state.phase === 'waiting' && seatedPlayers.length >= 2;
  }

  startNewHand(): void {
    if (!this.canStart() && this.state.phase !== 'finished') return;

    // Remove players with 0 chips
    this.state.players = this.state.players.filter(p => p.chips > 0 || p.status === 'disconnected');

    const seatedPlayers = this.state.players.filter(p => p.status !== 'disconnected');
    if (seatedPlayers.length < 2) return;

    // Reset deck
    this.deck.reset();
    this.deck.shuffle();

    // Reset state
    this.state.communityCards = [];
    this.state.pots = [{ amount: 0, eligiblePlayerIds: [] }];
    this.state.currentBet = 0;
    this.state.minRaise = this.state.config.bigBlind;
    this.state.roundHistory = [];
    this.state.bettingRound = 'preflop';
    this.state.phase = 'dealing';

    // Reset players
    for (const player of this.state.players) {
      player.holeCards = [];
      player.currentBet = 0;
      player.isDealer = false;
      player.isSmallBlind = false;
      player.isBigBlind = false;
      player.lastAction = undefined;
      if (player.status !== 'disconnected') {
        player.status = 'active';
      }
    }

    // Move dealer button
    this.advanceDealer();

    // Post blinds
    this.postBlinds();

    // Deal hole cards
    this.dealHoleCards();

    // Reset action tracking — nobody has acted yet (blinds are forced, not voluntary)
    this.actedThisRound.clear();

    // Set first player to act (after big blind)
    this.state.phase = 'betting';
    const dealerPlayerIdx = this.findPlayerIndexBySeat(this.state.dealerIndex);
    if (this.getSeatedActivePlayers().length === 2) {
      // Heads-up: dealer (small blind) acts first preflop
      this.state.currentPlayerIndex = dealerPlayerIdx;
    } else {
      // Normal: player after big blind acts first (UTG)
      this.state.currentPlayerIndex = this.nextActivePlayerIndex(this.getBigBlindIndex());
    }
  }

  private advanceDealer(): void {
    const seated = this.getSeatedActivePlayers();
    if (this.state.dealerIndex === -1) {
      this.state.dealerIndex = seated[0].seatIndex;
    } else {
      const currentDealerSeatIdx = seated.findIndex(p => p.seatIndex === this.state.dealerIndex);
      const nextIdx = (currentDealerSeatIdx + 1) % seated.length;
      this.state.dealerIndex = seated[nextIdx].seatIndex;
    }

    const dealer = this.state.players.find(p => p.seatIndex === this.state.dealerIndex);
    if (dealer) dealer.isDealer = true;
  }

  private getSeatedActivePlayers(): Player[] {
    return this.state.players
      .filter(p => p.status !== 'disconnected' && p.chips > 0)
      .sort((a, b) => a.seatIndex - b.seatIndex);
  }

  private postBlinds(): void {
    const seated = this.getSeatedActivePlayers();
    const dealerIdx = seated.findIndex(p => p.seatIndex === this.state.dealerIndex);

    let sbIdx: number, bbIdx: number;
    if (seated.length === 2) {
      // Heads-up: dealer is small blind
      sbIdx = dealerIdx;
      bbIdx = (dealerIdx + 1) % seated.length;
    } else {
      sbIdx = (dealerIdx + 1) % seated.length;
      bbIdx = (dealerIdx + 2) % seated.length;
    }

    const sbPlayer = seated[sbIdx];
    const bbPlayer = seated[bbIdx];

    sbPlayer.isSmallBlind = true;
    bbPlayer.isBigBlind = true;

    this.postBlind(sbPlayer, this.state.config.smallBlind);
    this.postBlind(bbPlayer, this.state.config.bigBlind);

    this.state.currentBet = this.state.config.bigBlind;
  }

  private postBlind(player: Player, amount: number): void {
    const actual = Math.min(amount, player.chips);
    player.chips -= actual;
    player.currentBet = actual;
    this.state.pots[0].amount += actual;
    if (player.chips === 0) {
      player.status = 'all-in';
    }
  }

  private getBigBlindIndex(): number {
    const bb = this.state.players.find(p => p.isBigBlind);
    return bb ? this.state.players.indexOf(bb) : -1;
  }

  /** Convert a seat index to the corresponding player array index */
  private findPlayerIndexBySeat(seatIndex: number): number {
    return this.state.players.findIndex(p => p.seatIndex === seatIndex);
  }

  private dealHoleCards(): void {
    for (const player of this.state.players) {
      if (player.status === 'active' || player.status === 'all-in') {
        player.holeCards = this.deck.deal(2);
      }
    }
  }

  // ============ Actions ============

  getAvailableActions(player: Player): PlayerAction[] {
    if (this.state.phase !== 'betting') return [];
    if (this.state.players[this.state.currentPlayerIndex]?.id !== player.id) return [];
    if (player.status !== 'active') return [];

    const actions: PlayerAction[] = ['fold'];

    if (player.currentBet === this.state.currentBet) {
      actions.push('check');
    }

    const callAmount = this.state.currentBet - player.currentBet;
    if (callAmount > 0 && callAmount < player.chips) {
      actions.push('call');
    }

    if (this.canRaise(player)) {
      actions.push('raise');
    }

    actions.push('all-in');

    return actions;
  }

  private canRaise(player: Player): boolean {
    const callAmount = this.state.currentBet - player.currentBet;
    const minRaiseTotal = this.state.currentBet + this.state.minRaise;

    if (this.state.config.mode === 'fixed-limit') {
      const betSize = this.state.bettingRound === 'preflop' || this.state.bettingRound === 'flop'
        ? this.state.config.bigBlind
        : this.state.config.bigBlind * 2;
      return player.chips > callAmount + betSize;
    }

    return player.chips > minRaiseTotal - player.currentBet;
  }

  processAction(action: GameAction): { valid: boolean; error?: string; result?: GameResult } {
    const player = this.state.players.find(p => p.id === action.playerId);
    if (!player) return { valid: false, error: 'Player not found' };
    if (this.state.phase !== 'betting') return { valid: false, error: 'Not in betting phase' };
    if (this.state.players[this.state.currentPlayerIndex]?.id !== action.playerId) {
      return { valid: false, error: 'Not your turn' };
    }

    const available = this.getAvailableActions(player);
    if (!available.includes(action.type)) {
      return { valid: false, error: `Action ${action.type} not available` };
    }

    player.lastAction = action.type;
    this.state.roundHistory.push(action);
    // Mark this player as having acted
    this.actedThisRound.add(player.id);

    switch (action.type) {
      case 'fold':
        player.status = 'folded';
        player.holeCards = [];
        break;

      case 'check':
        break;

      case 'call': {
        const callAmount = Math.min(this.state.currentBet - player.currentBet, player.chips);
        player.chips -= callAmount;
        player.currentBet += callAmount;
        this.state.pots[0].amount += callAmount;
        if (player.chips === 0) player.status = 'all-in';
        break;
      }

      case 'raise': {
        const raiseAmount = action.amount ?? 0;
        let totalBet: number;

        if (this.state.config.mode === 'fixed-limit') {
          const betSize = this.state.bettingRound === 'preflop' || this.state.bettingRound === 'flop'
            ? this.state.config.bigBlind
            : this.state.config.bigBlind * 2;
          totalBet = this.state.currentBet + betSize;
        } else {
          totalBet = raiseAmount;
          if (totalBet < this.state.currentBet + this.state.minRaise) {
            totalBet = this.state.currentBet + this.state.minRaise;
          }
        }

        const cost = totalBet - player.currentBet;
        if (cost > player.chips) {
          return { valid: false, error: 'Not enough chips' };
        }

        this.state.minRaise = totalBet - this.state.currentBet;
        this.state.currentBet = totalBet;
        player.chips -= cost;
        player.currentBet = totalBet;
        this.state.pots[0].amount += cost;
        if (player.chips === 0) player.status = 'all-in';

        // Raise re-opens action: only raiser has acted
        this.actedThisRound.clear();
        this.actedThisRound.add(player.id);
        break;
      }

      case 'all-in': {
        const allInAmount = player.chips;
        const prevBet = this.state.currentBet;
        player.currentBet += allInAmount;
        this.state.pots[0].amount += allInAmount;
        player.chips = 0;
        player.status = 'all-in';

        if (player.currentBet > prevBet) {
          // All-in is a raise — re-opens action
          this.state.minRaise = Math.max(this.state.minRaise, player.currentBet - prevBet);
          this.state.currentBet = player.currentBet;
          this.actedThisRound.clear();
          this.actedThisRound.add(player.id);
        }
        break;
      }
    }

    // Check if only one player remaining
    const remaining = this.activePlayers().filter(p => p.status !== 'folded');
    if (remaining.length === 1) {
      return { valid: true, result: this.finishHand() };
    }

    // Check if betting round is complete
    if (this.isBettingRoundComplete()) {
      this.calculateSidePots();
      const result = this.advanceBettingRound();
      if (result) return { valid: true, result };
    } else {
      this.state.currentPlayerIndex = this.nextActivePlayerIndex(this.state.currentPlayerIndex);
    }

    return { valid: true };
  }

  private isBettingRoundComplete(): boolean {
    const activePlayers = this.state.players.filter(
      p => p.status === 'active'
    );

    if (activePlayers.length === 0) return true;

    // Every active player must have acted AND matched the current bet
    return activePlayers.every(
      p => this.actedThisRound.has(p.id) && p.currentBet === this.state.currentBet
    );
  }

  private advanceBettingRound(): GameResult | undefined {
    // Reset current bets for next round
    for (const player of this.state.players) {
      player.currentBet = 0;
      player.lastAction = undefined;
    }
    this.state.currentBet = 0;
    this.state.minRaise = this.state.config.bigBlind;
    this.actedThisRound.clear();

    const activeNonFolded = this.state.players.filter(
      p => p.status === 'active' || p.status === 'all-in'
    ).filter(p => p.status !== 'folded');

    const canAct = activeNonFolded.filter(p => p.status === 'active');

    switch (this.state.bettingRound) {
      case 'preflop':
        this.state.bettingRound = 'flop';
        this.state.communityCards.push(...this.deck.deal(3));
        break;
      case 'flop':
        this.state.bettingRound = 'turn';
        this.state.communityCards.push(...this.deck.deal(1));
        break;
      case 'turn':
        this.state.bettingRound = 'river';
        this.state.communityCards.push(...this.deck.deal(1));
        break;
      case 'river':
        return this.finishHand();
    }

    // If only 0 or 1 player can still act, deal remaining community cards
    if (canAct.length <= 1) {
      while (this.state.communityCards.length < 5) {
        const needed = this.state.bettingRound === 'flop' ? 3 : 1;
        this.state.communityCards.push(...this.deck.deal(
          Math.min(needed, 5 - this.state.communityCards.length)
        ));
        if (this.state.bettingRound === 'flop') this.state.bettingRound = 'turn';
        else if (this.state.bettingRound === 'turn') this.state.bettingRound = 'river';
        else break;
      }
      return this.finishHand();
    }

    // Set first player to act (left of dealer)
    const dealerPlayerIdx = this.findPlayerIndexBySeat(this.state.dealerIndex);
    this.state.currentPlayerIndex = this.nextActivePlayerIndex(dealerPlayerIdx);

    return undefined;
  }

  private finishHand(): GameResult {
    this.state.phase = 'showdown';
    this.calculateSidePots();

    const result: GameResult = { winners: [], showdown: [] };
    const nonFolded = this.state.players.filter(
      p => p.status !== 'folded' && p.status !== 'waiting' && p.status !== 'disconnected'
    );

    // If only one player left, they win everything
    if (nonFolded.length === 1) {
      const winner = nonFolded[0];
      const totalPot = this.state.pots.reduce((sum, p) => sum + p.amount, 0);
      winner.chips += totalPot;
      result.winners.push({ playerId: winner.id, amount: totalPot });
      this.state.phase = 'finished';
      return result;
    }

    // Evaluate hands
    const evaluations = new Map<string, HandEvaluation>();
    for (const player of nonFolded) {
      const allCards = [...player.holeCards, ...this.state.communityCards];
      const evaluation = evaluateHand(allCards);
      evaluations.set(player.id, evaluation);
      result.showdown.push({ playerId: player.id, cards: player.holeCards, hand: evaluation });
    }

    // Distribute pots
    for (const pot of this.state.pots) {
      const eligible = nonFolded.filter(p => pot.eligiblePlayerIds.includes(p.id));
      if (eligible.length === 0) continue;

      // Find the best hand among eligible players
      let bestPlayers: Player[] = [eligible[0]];
      for (let i = 1; i < eligible.length; i++) {
        const cmp = compareHands(evaluations.get(eligible[i].id)!, evaluations.get(bestPlayers[0].id)!);
        if (cmp > 0) {
          bestPlayers = [eligible[i]];
        } else if (cmp === 0) {
          bestPlayers.push(eligible[i]);
        }
      }

      // Split pot among winners
      const share = Math.floor(pot.amount / bestPlayers.length);
      const remainder = pot.amount - share * bestPlayers.length;
      for (let i = 0; i < bestPlayers.length; i++) {
        const amount = share + (i === 0 ? remainder : 0);
        bestPlayers[i].chips += amount;
        const existing = result.winners.find(w => w.playerId === bestPlayers[i].id);
        if (existing) {
          existing.amount += amount;
        } else {
          result.winners.push({
            playerId: bestPlayers[i].id,
            amount,
            hand: evaluations.get(bestPlayers[i].id),
          });
        }
      }
    }

    this.state.phase = 'finished';
    return result;
  }

  private calculateSidePots(): void {
    const bettors = this.state.players
      .filter(p => p.currentBet > 0 || p.status === 'all-in')
      .filter(p => p.status !== 'folded');

    // Collect all bets into main pot for simplicity if no all-ins
    const allInPlayers = this.state.players.filter(p => p.status === 'all-in');
    if (allInPlayers.length === 0) {
      // Simple case - just one pot
      const eligible = this.state.players
        .filter(p => p.status !== 'folded' && p.status !== 'waiting' && p.status !== 'disconnected')
        .map(p => p.id);
      this.state.pots = [{ amount: this.state.pots.reduce((s, p) => s + p.amount, 0), eligiblePlayerIds: eligible }];
      return;
    }

    // Complex side pot calculation
    const allBets = this.state.players
      .filter(p => p.status !== 'waiting' && p.status !== 'disconnected')
      .map(p => ({ id: p.id, totalBet: p.currentBet, folded: p.status === 'folded' }));

    const totalPotAmount = this.state.pots.reduce((s, p) => s + p.amount, 0);
    const allInAmounts = [...new Set(allInPlayers.map(p => p.currentBet))].sort((a, b) => a - b);

    const pots: SidePot[] = [];
    let processedUpTo = 0;

    for (const threshold of allInAmounts) {
      if (threshold <= processedUpTo) continue;
      const level = threshold - processedUpTo;
      let potAmount = 0;
      const eligible: string[] = [];

      for (const bet of allBets) {
        const contribution = Math.min(Math.max(bet.totalBet - processedUpTo, 0), level);
        potAmount += contribution;
        if (!bet.folded && bet.totalBet >= threshold) {
          eligible.push(bet.id);
        }
      }

      if (potAmount > 0) {
        pots.push({ amount: potAmount, eligiblePlayerIds: eligible });
      }
      processedUpTo = threshold;
    }

    // Remaining pot for players who bet more than any all-in
    const maxBet = Math.max(...allBets.map(b => b.totalBet));
    if (maxBet > processedUpTo) {
      const level = maxBet - processedUpTo;
      let potAmount = 0;
      const eligible: string[] = [];

      for (const bet of allBets) {
        const contribution = Math.min(Math.max(bet.totalBet - processedUpTo, 0), level);
        potAmount += contribution;
        if (!bet.folded && bet.totalBet > processedUpTo) {
          eligible.push(bet.id);
        }
      }

      if (potAmount > 0) {
        pots.push({ amount: potAmount, eligiblePlayerIds: eligible });
      }
    }

    // Adjust pots to match total
    const calcTotal = pots.reduce((s, p) => s + p.amount, 0);
    if (pots.length > 0 && calcTotal !== totalPotAmount) {
      pots[0].amount += totalPotAmount - calcTotal;
    }

    if (pots.length > 0) {
      this.state.pots = pots;
    }
  }

  // ============ Helpers ============

  private activePlayers(): Player[] {
    return this.state.players.filter(
      p => p.status !== 'waiting' && p.status !== 'disconnected'
    );
  }

  private nextActivePlayerIndex(fromIndex: number): number {
    const len = this.state.players.length;
    let idx = (fromIndex + 1) % len;
    let attempts = 0;
    while (attempts < len) {
      if (this.state.players[idx].status === 'active') {
        return idx;
      }
      idx = (idx + 1) % len;
      attempts++;
    }
    return fromIndex;
  }

  /** Auto-fold for disconnected/timed-out player */
  autoFold(playerId: string): GameResult | undefined {
    const result = this.processAction({ type: 'fold', playerId });
    return result.result;
  }

  /** Rebuy: add chips to a player (only allowed when not in an active hand) */
  rebuy(playerId: string, amount: number): { success: boolean; error?: string } {
    const player = this.state.players.find(p => p.id === playerId);
    if (!player) return { success: false, error: '玩家不存在' };
    if (this.state.phase === 'betting' || this.state.phase === 'dealing') {
      if (player.status !== 'folded' && player.status !== 'waiting') {
        return { success: false, error: '游戏进行中无法补充筹码' };
      }
    }
    if (amount <= 0) return { success: false, error: '金额无效' };
    player.chips += amount;
    return { success: true };
  }
}
