import React from 'react';
import {
  Building2,
  Map,
  Armchair,
  CheckCircle2,
  Circle,
  ArrowRight,
  Layers,
  FolderKanban,
  Calculator,
  Sparkles,
} from 'lucide-react';
import { Discipline, Project, Resource, WorkspaceMode } from '../types/apu';
import { WORKSPACES, getWorkspaceConfig } from '../config/workspaces';
import { ActiveTab } from './TopNavbar';
import { formatCurrency, getBudgetTotals } from '../utils/calculations';

interface HomeWizardViewProps {
  project: Project;
  resources: Resource[];
  workspaceMode: WorkspaceMode;
  onSelectDiscipline: (discipline: Discipline) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenProjectsModal: () => void;
  onOpenTemplatesModal: () => void;
  onToggleWorkspaceMode: () => void;
}

const DISCIPLINE_ICONS: Record<Discipline, React.ReactNode> = {
  arquitectura: <Building2 className="w-5 h-5 text-blue-600" />,
  urbano: <Map className="w-5 h-5 text-emerald-600" />,
  interiores: <Armchair className="w-5 h-5 text-amber-600" />,
};

export const HomeWizardView: React.FC<HomeWizardViewProps> = ({
  project,
  resources,
  workspaceMode,
  onSelectDiscipline,
  onSelectTab,
  onOpenProjectsModal,
  onOpenTemplatesModal,
  onToggleWorkspaceMode,
}) => {
  const activeDiscipline: Discipline = project.discipline || 'arquitectura';
  const workspace = getWorkspaceConfig(activeDiscipline);
  const concepts = Object.values(project.concepts || {});
  const totalConcepts = concepts.length;
  const conceptsWithQty = concepts.filter((c) => (c.quantity || 0) > 0).length;
  const conceptsWithPrice = concepts.filter((c) => (c.unitPrice || 0) > 0).length;
  const linkedGenerators = Object.values(project.generators || {}).filter((g) => g.rows.length > 0).length;
  const scheduleCount = (project.schedule || []).length;
  const estimatesCount = (project.estimates || []).length;
  const totals = getBudgetTotals(project);

  const phases = [
    {
      step: '1',
      title: `Definir ${workspace.tabLabels.wbs}`,
      detail:
        totalConcepts > 0
          ? `${totalConcepts} ${workspace.vocab.conceptLabel.toLowerCase()}s registrados`
          : 'Aún no hay conceptos. Carga una plantilla o crea tu catálogo.',
      done: totalConcepts > 0,
      actionLabel: 'Ir a Presupuesto',
      tab: 'wbs' as ActiveTab,
    },
    {
      step: '2',
      title: `Cuantificar (${workspace.tabLabels.generators})`,
      detail:
        totalConcepts === 0
          ? 'Define primero tus conceptos.'
          : `${conceptsWithQty} de ${totalConcepts} con cantidad (${linkedGenerators} fichas generadoras)`,
      done: totalConcepts > 0 && conceptsWithQty === totalConcepts,
      actionLabel: 'Abrir Generadores',
      tab: 'generators' as ActiveTab,
    },
    {
      step: '3',
      title: 'Costear (Insumos y Matrices APU)',
      detail:
        totalConcepts === 0
          ? `${resources.length} insumos disponibles en catálogo.`
          : `${conceptsWithPrice} de ${totalConcepts} con precio unitario · ${resources.length} insumos`,
      done: totalConcepts > 0 && conceptsWithPrice === totalConcepts,
      actionLabel: 'Revisar Insumos',
      tab: 'resources' as ActiveTab,
    },
    {
      step: '4',
      title: `Planear (${workspace.tabLabels.schedule})`,
      detail: scheduleCount > 0 ? `${scheduleCount} actividades programadas` : 'Opcional antes de ejecutar obra.',
      done: scheduleCount > 0,
      actionLabel: 'Ver Programa',
      tab: 'schedule' as ActiveTab,
    },
    {
      step: '5',
      title: 'Ejecutar (Estimaciones y Control)',
      detail: estimatesCount > 0 ? `${estimatesCount} estimaciones registradas` : 'Actívalo cuando inicie la obra.',
      done: estimatesCount > 0,
      actionLabel: 'Ir a Estimaciones',
      tab: 'estimates' as ActiveTab,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Hero */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${workspace.accentBadge}`}>
                Espacio: {workspace.name}
              </span>
              <button
                type="button"
                onClick={onToggleWorkspaceMode}
                className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                Modo: {workspaceMode === 'guided' ? 'Guiado' : 'Experto'}
              </button>
            </div>
            <h1 className="text-xl font-bold text-slate-900">{project.name}</h1>
            <p className="text-xs text-slate-500">
              Cliente: <strong className="text-slate-700">{project.client || 'Sin definir'}</strong> · Ubicación:{' '}
              <strong className="text-slate-700">{project.location || 'Sin definir'}</strong> · Total estimado:{' '}
              <strong className="text-slate-900 font-mono">{formatCurrency(totals.grandTotal, project.currency)}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={onOpenProjectsModal}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg"
            >
              <FolderKanban className="w-3.5 h-3.5 text-blue-600" />
              <span>Carátula / Nuevo</span>
            </button>
            <button
              onClick={onOpenTemplatesModal}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Cargar Plantilla Base</span>
            </button>
          </div>
        </div>

        {/* Specialty Selector */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Elige tu especialidad (espacio de trabajo personalizado)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(Object.keys(WORKSPACES) as Discipline[]).map((key) => {
              const ws = WORKSPACES[key];
              const isSelected = key === activeDiscipline;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectDiscipline(key)}
                  className={`text-left p-4 rounded-xl border-2 transition-all bg-white ${
                    isSelected
                      ? `${ws.accentBorder} shadow-sm ring-1 ring-slate-200`
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    {DISCIPLINE_ICONS[key]}
                    {isSelected && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-900 text-white">
                        Activo
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-2.5">{ws.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ws.description}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Vocabulario: <strong className="text-slate-600">{ws.vocab.chapterLabel}</strong> ·{' '}
                    <strong className="text-slate-600">{ws.vocab.locationColumnLabel}</strong>
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Logical Process Checklist */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">2. Flujo lógico del proyecto</h2>
              <p className="text-xs text-slate-500">
                Sigue el orden recomendado: define conceptos, cuantifica con generadores, costea y luego planea.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('honorarios')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Calcular Honorarios</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {phases.map((p) => (
              <div key={p.step} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  {p.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Fase {p.step}: {p.title}
                    </div>
                    <div className="text-xs text-slate-500">{p.detail}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab(p.tab)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0"
                >
                  <span>{p.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>Sugerencia para {workspace.shortName}: {workspace.recommendedTemplateHint}</span>
          </div>
        </section>
      </div>
    </div>
  );
};
