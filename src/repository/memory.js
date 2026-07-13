export class MemoryEvaluationRepository {
  constructor(seed = []) {
    this.items = new Map(seed.map((item) => [item.id, structuredClone(item)]));
  }

  async init() {}

  async list() {
    return [...this.items.values()]
      .map((item) => structuredClone(item))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id) {
    const item = this.items.get(id);
    return item ? structuredClone(item) : null;
  }

  async save(evaluation) {
    const saved = { ...structuredClone(evaluation), updatedAt: new Date().toISOString() };
    this.items.set(saved.id, saved);
    return structuredClone(saved);
  }

  async close() {}
}
