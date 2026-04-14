/**
 * LocalStorageService — generic CRUD for browser-local data
 * Used for Units and Equipment (no backend endpoints yet).
 */
export class LocalStorageService<T extends { id: string }> {
  constructor(private readonly key: string) {}

  getAll(): T[] {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
      return [];
    }
  }

  getById(id: string): T | undefined {
    return this.getAll().find((item) => item.id === id);
  }

  create(item: Omit<T, 'id'>): T {
    const all = this.getAll();
    const newItem = { ...item, id: crypto.randomUUID() } as T;
    localStorage.setItem(this.key, JSON.stringify([...all, newItem]));
    return newItem;
  }

  update(id: string, data: Partial<T>): T {
    const all = this.getAll();
    const idx = all.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error(`Không tìm thấy mục có id ${id}`);
    all[idx] = { ...all[idx], ...data };
    localStorage.setItem(this.key, JSON.stringify(all));
    return all[idx];
  }

  remove(id: string): void {
    const all = this.getAll().filter((item) => item.id !== id);
    localStorage.setItem(this.key, JSON.stringify(all));
  }

  setAll(items: T[]): void {
    localStorage.setItem(this.key, JSON.stringify(items));
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }
}
