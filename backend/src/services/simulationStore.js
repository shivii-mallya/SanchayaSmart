import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STORE_PATH = path.resolve(__dirname, '../../data/simulations.json');

export class SimulationStore {
  constructor(filePath = DEFAULT_STORE_PATH) {
    this.filePath = filePath;
    this.memoryCache = null;
  }

  async _load() {
    if (this.memoryCache !== null) {
      return this.memoryCache;
    }
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      this.memoryCache = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.memoryCache = [];
    }
    return this.memoryCache;
  }

  async _persist(items) {
    this.memoryCache = items;
    try {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      await fs.writeFile(this.filePath, JSON.stringify(items, null, 2), 'utf-8');
    } catch {
      // Keep working in memory if filesystem write fails
    }
  }

  async list() {
    const items = await this._load();
    return [...items].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async save(record) {
    const items = await this._load();
    const entry = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...record,
    };
    const updated = [entry, ...items].slice(0, 25);
    await this._persist(updated);
    return entry;
  }

  async remove(id) {
    const items = await this._load();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) {
      return false;
    }
    await this._persist(next);
    return true;
  }

  async clear() {
    await this._persist([]);
  }
}

export const defaultSimulationStore = new SimulationStore();
