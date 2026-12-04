export const roles = ['ADMIN_TI', 'COORDINADOR', 'INSPECTOR', 'PRESTADOR'] as const;
export type Rol = typeof roles[number];
export type Usuario = { id: string; email: string; nombre: string; rol: Rol; activo: boolean; prestador_id: string | null; revision: number };
