import { GameConfig } from '../data/types';
import {
  createInitialCityNeeds,
  createInitialCompletedExpeditions,
  createInitialRefinedGoods,
} from './AnnoEconomy';
import { GameEngine } from './GameEngine';

const PROGRESS_KEY = 'het_verbond_campaign_progress_v1';
const SAVE_KEY = 'het_verbond_quicksave_v1';

export interface CampaignProgress {
  completed: Record<string, string>; // missionId -> highest difficulty completed
}

export interface SavedGameSnapshot {
  savedAt: string;
  config: GameConfig;
  elapsed: number;
  isNight: boolean;
  players: GameEngine['players'];
  units: GameEngine['units'];
  buildings: GameEngine['buildings'];
  nodes: GameEngine['nodes'];
  waterPoints: GameEngine['waterPoints'];
  objectives: GameEngine['objectives'];
  missionData: GameEngine['missionData'];
}

export function loadCampaignProgress(): CampaignProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return { completed: {} };
}

export function markMissionCompleted(missionId: string, difficulty: string): void {
  const prog = loadCampaignProgress();
  const rank: Record<string, number> = { vredig: 1, verhaal: 2, normaal: 3, moeilijk: 4 };
  const prev = prog.completed[missionId];
  if (!prev || (rank[difficulty] || 0) >= (rank[prev] || 0)) {
    prog.completed[missionId] = difficulty;
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
    } catch {
      // ignore
    }
  }
}

export function saveGameSnapshot(engine: GameEngine): boolean {
  try {
    const snap: SavedGameSnapshot = {
      savedAt: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
      config: engine.config,
      elapsed: engine.elapsed,
      isNight: engine.isNight,
      players: engine.players,
      units: engine.units,
      buildings: engine.buildings,
      nodes: engine.nodes,
      waterPoints: engine.waterPoints,
      objectives: engine.objectives,
      missionData: engine.missionData,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
    return true;
  } catch {
    return false;
  }
}

export function loadGameSnapshot(): SavedGameSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedGameSnapshot;
  } catch {
    return null;
  }
}

export function restoreEngineFromSnapshot(engine: GameEngine, snap: SavedGameSnapshot): void {
  engine.elapsed = snap.elapsed;
  engine.isNight = snap.isNight;
  engine.players = snap.players.map((p) => ({
    ...p,
    refinedGoods: p.refinedGoods || createInitialRefinedGoods(),
    expeditions: p.expeditions || [],
    completedExpeditions: p.completedExpeditions || createInitialCompletedExpeditions(),
    cityNeeds: p.cityNeeds || createInitialCityNeeds(),
  }));
  engine.units = snap.units;
  engine.buildings = snap.buildings;
  engine.nodes = snap.nodes;
  engine.waterPoints = snap.waterPoints;
  engine.objectives = snap.objectives;
  engine.missionData = snap.missionData || {};
  engine.notify(`Opgeslagen spel van ${snap.savedAt} geladen!`, 'good');
}
