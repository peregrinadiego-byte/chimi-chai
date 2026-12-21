import { Discipline } from '../types/apu';

export interface WorkspaceConfig {
  id: Discipline;
  name: string;
  shortName: string;
  description: string;
  accentBadge: string;
  accentBorder: string;
  vocab: {
    chapterLabel: string;
    conceptLabel: string;
    locationColumnLabel: string;
  };
  tabLabels: Record<string, string>;
  hiddenByDefaultInGuided: string[];
  recommendedTemplateHint: string;
}

export const WORKSPACES: Record<Discipline, WorkspaceConfig> = {
  arquitectura: {
    id: 'arquitectura',
    name: 'Arquitectura y Edificación',
    shortName: 'Arquitectura',
    description: 'Vivienda, edificios, naves industriales y equipamiento arquitectónico.',
    accentBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    accentBorder: 'border-blue-500',
    vocab: {
      chapterLabel: 'Partida',
      conceptLabel: 'Concepto',
      locationColumnLabel: 'Eje / Tramo',
    },
    tabLabels: {
      wbs: 'Presupuesto (WBS)',
      generators: 'Generadores',
      resources: 'Insumos',
      apu: 'Matriz APU',
      explosion: 'Explosión',
      schedule: 'Programa CPM',
      estimates: 'Estimaciones',
      operations: 'Operación',
      earned: 'Valor Ganado',
      honorarios: 'Honorarios',
    },
    hiddenByDefaultInGuided: [],
    recommendedTemplateHint: 'Edificación, vivienda, estructura, albañilería y acabados.',
  },
  urbano: {
    id: 'urbano',
    name: 'Diseño Urbano y Espacio Público',
    shortName: 'Diseño Urbano',
    description: 'Vialidades, parques, plazas, redes urbanas, pavimentos y alumbrado público.',
    accentBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentBorder: 'border-emerald-500',
    vocab: {
      chapterLabel: 'Frente / Tramo',
      conceptLabel: 'Concepto Urbano',
      locationColumnLabel: 'Estación / Tramo',
    },
    tabLabels: {
      wbs: 'Catálogo por Tramos',
      generators: 'Generadores Urbanos',
      resources: 'Insumos',
      apu: 'Matriz APU',
      explosion: 'Explosión',
      schedule: 'Programa por Frentes',
      estimates: 'Estimaciones',
      operations: 'Operación',
      earned: 'Valor Ganado',
      honorarios: 'Honorarios',
    },
    hiddenByDefaultInGuided: [],
    recommendedTemplateHint: 'Terracerías, pavimentos por estación, guarniciones y luminarias.',
  },
  interiores: {
    id: 'interiores',
    name: 'Diseño de Interiores',
    shortName: 'Interiores',
    description: 'Remodelación, acabados por local, carpintería, plafones, iluminación y mobiliario.',
    accentBadge: 'bg-amber-50 text-amber-800 border-amber-200',
    accentBorder: 'border-amber-500',
    vocab: {
      chapterLabel: 'Local / Espacio',
      conceptLabel: 'Elemento / Pieza',
      locationColumnLabel: 'Local / Zona',
    },
    tabLabels: {
      wbs: 'Presupuesto por Locales',
      generators: 'Cuantificación por Local',
      resources: 'Insumos y Proveedores',
      apu: 'Matriz APU',
      explosion: 'Lista de Compras',
      schedule: 'Programa',
      estimates: 'Estimaciones',
      operations: 'Pedidos',
      earned: 'Valor Ganado',
      honorarios: 'Honorarios',
    },
    hiddenByDefaultInGuided: ['schedule', 'operations', 'earned'],
    recommendedTemplateHint: 'Acabados por local, zoclo, plafones, iluminación interior y mobiliario.',
  },
};

export function getWorkspaceConfig(discipline?: Discipline): WorkspaceConfig {
  if (discipline && WORKSPACES[discipline]) return WORKSPACES[discipline];
  return WORKSPACES.arquitectura;
}
