declare global {
  namespace Express {
    interface Request {
      user?: { id: number; phone: string; name: string };
      roles?: { role: string; scope_type: string; scope_id: number | null }[];
      assignments?: import('../modules/roles/roles.constants').Assignment[];
    }
  }
}

export {};
