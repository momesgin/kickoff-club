/** Where the encrypted copies are kept. It can add and list copies, and never removes one. */
export interface CopyStore {
  /** Uploads a file under a new name. Fails if that name is taken. */
  save(file: string, name: string): Promise<void>;
  /** The names of every stored copy, in any order. */
  names(): Promise<string[]>;
}
