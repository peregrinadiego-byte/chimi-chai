/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Home,
  Calculator,
  Layers,
  FileSpreadsheet,
  FolderKanban,
  SlidersHorizontal,
  Box,
  Download,
  FileText,
  TrendingUp,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  ChevronRight,
  Cloud,
  User,
} from 'lucide-react';
import { Project, WorkspaceMode } from '../types/apu';
import { getWorkspaceConfig } from '../config/workspaces';
import { SyncStatus } from '../utils/cloudSync';

export type ActiveTab =
  | 'inicio'
  | 'honorarios'
  | 'wbs'
  | 'apu'
  | 'generators'
  | 'resources'
  | 'explosion'
  | 'schedule'
  | 'estimates'
  | 'operations'
  | 'earned';

interface TopNavbarProps {
  project: Project;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isCatalogOpen: boolean;
  onToggleCatalog: () => void;
  onOpenMarkupModal: () => void;
  onOpenProjectsModal: () => void;
  onOpenTemplatesModal?: () => void;
  onExportExcel: () => void;
  onExportCSV: () => void;
  hasSelectedConcept: boolean;
  workspaceMode: WorkspaceMode;
  onToggleWorkspaceMode: () => void;
  cloudUserEmail?: string | null;
  syncStatus?: SyncStatus;
  onOpenAccountModal?: () => void;
}

interface NavItem {
  id: ActiveTab;
  phase: string;
  defaultLabel: string;
  icon: React.ReactNode;
  requiresConcept?: boolean;
}

const ORDERED_NAV_ITEMS: NavItem[] = [
  { id: 'inicio', phase: '0. Inicio', defaultLabel: 'Inicio y Guía', icon: <Home className="w-3.5 h-3.5 text-slate-700" /> },
  { id: 'wbs', phase: '1. Definir', defaultLabel: 'Presupuesto', icon: <Layers className="w-3.5 h-3.5 text-blue-600" /> },
  { id: 'generators', phase: '2. Cuantificar', defaultLabel: 'Generadores', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" /> },
  { id: 'resources', phase: '3. Costear', defaultLabel: 'Insumos', icon: <Box className="w-3.5 h-3.5 text-cyan-600" /> },
  { id: 'apu', phase: '3. Costear', defaultLabel: 'Matriz APU', icon: <Calculator className="w-3.5 h-3.5 text-emerald-600" />, requiresConcept: true },
  { id: 'explosion', phase: '3. Costear', defaultLabel: 'Explosión', icon: <FileSpreadsheet className="w-3.5 h-3.5 text-purple-600" /> },
  { id: 'schedule', phase: '4. Planear', defaultLabel: 'Programa CPM', icon: <FileText className="w-3.5 h-3.5 text-orange-600" /> },
  { id: 'estimates', phase: '5. Ejecutar', defaultLabel: 'Estimaciones', icon: <FileText className="w-3.5 h-3.5 text-emerald-600" /> },
  { id: 'operations', phase: '5. Ejecutar', defaultLabel: 'Operación', icon: <Box className="w-3.5 h-3.5 text-amber-600" /> },
  { id: 'earned', phase: '5. Ejecutar', defaultLabel: 'Valor Ganado', icon: <TrendingUp className="w-3.5 h-3.5 text-violet-600" /> },
  { id: 'honorarios', phase: 'Independiente', defaultLabel: 'Honorarios', icon: <Calculator className="w-3.5 h-3.5 text-indigo-600" /> },
];

export const TopNavbar: React.FC<TopNavbarProps> = ({
  project,
  activeTab,
  onSelectTab,
  isCatalogOpen,
  onToggleCatalog,
  onOpenMarkupModal,
  onOpenProjectsModal,
  onOpenTemplatesModal,
  onExportExcel,
  hasSelectedConcept,
  workspaceMode,
  onToggleWorkspaceMode,
  cloudUserEmail,
  syncStatus = 'local',
  onOpenAccountModal,
}) => {
  const [isModulesCollapsed, setIsModulesCollapsed] = useState(false);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const workspace = getWorkspaceConfig(project.discipline);

  const hiddenSet = new Set(workspaceMode === 'guided' ? workspace.hiddenByDefaultInGuided : []);
  const primaryItems = ORDERED_NAV_ITEMS.filter((item) => !hiddenSet.has(item.id));
  const extraItems = ORDERED_NAV_ITEMS.filter((item) => hiddenSet.has(item.id));

  const renderNavButton = (item: NavItem) => {
    const disabled = Boolean(item.requiresConcept && !hasSelectedConcept);
    const label = workspace.tabLabels[item.id] || item.defaultLabel;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => onSelectTab(item.id)}
        disabled={disabled}
        title={label}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 text-left ${
          isActive
            ? 'bg-white text-slate-900 font-bold shadow-2xs'
            : disabled
            ? 'text-slate-300 cursor-not-allowed'
            : 'hover:text-slate-900 hover:bg-white/60'
        }`}
      >
        {item.icon}
        {!isModulesCollapsed && <span className="truncate">{label}</span>}
      </button>
    );
  };

  let lastPhase = '';

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="w-full px-4 lg:px-6 h-14 flex items-center justify-between gap-4">
        {/* Left Side: Brand, Active Project & Specialty Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className="flex items-center gap-2 hover:opacity-90"
            title="Ir a Inicio y Guía"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              EZ
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              EZ-APU
            </span>
          </button>

          <span className="text-slate-300">/</span>

          <button
            onClick={onOpenProjectsModal}
            title="Gestionar o cambiar proyecto"
            className="group flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors max-w-[200px] truncate border border-slate-200/60"
          >
            <FolderKanban className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="font-semibold truncate">{project.name}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            title="Cambiar espacio de trabajo por especialidad"
            className={`hidden sm:inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full border ${workspace.accentBadge}`}
          >
            {workspace.shortName}
          </button>
        </div>

        {/* Right Side: Modules Sidebar & Action Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar justify-end flex-1">
          {/* Phase-Ordered Sidebar */}
          <div
            className={`fixed left-3 top-[4.5rem] z-40 flex flex-col gap-1 text-xs font-medium text-slate-600 bg-white/95 backdrop-blur p-1.5 rounded-xl border border-slate-200 shadow-lg max-h-[calc(100vh-5.5rem)] overflow-y-auto ${
              isModulesCollapsed ? 'w-12' : 'w-52'
            }`}
          >
            <div className="flex items-center justify-between gap-1 px-1 py-1 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setIsModulesCollapsed((current) => !current)}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded-lg text-slate-600 hover:bg-slate-100"
                title={isModulesCollapsed ? 'Mostrar módulos' : 'Contraer módulos'}
                aria-label={isModulesCollapsed ? 'Mostrar módulos' : 'Contraer módulos'}
              >
                {isModulesCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
                {!isModulesCollapsed && <span className="font-semibold">Flujo</span>}
              </button>
              {!isModulesCollapsed && (
                <button
                  type="button"
                  onClick={onToggleWorkspaceMode}
                  title="Alternar entre Modo Guiado y Modo Experto"
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  {workspaceMode === 'guided' ? 'Guiado' : 'Experto'}
                </button>
              )}
            </div>

            <nav className="flex flex-col gap-0.5 text-xs font-medium bg-slate-100/80 p-1 rounded-lg border border-slate-200/80">
              {primaryItems.map((item) => {
                const showPhaseHeader = !isModulesCollapsed && item.phase !== lastPhase;
                lastPhase = item.phase;
                return (
                  <React.Fragment key={item.id}>
                    {showPhaseHeader && (
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 px-2 pt-2 pb-0.5">
                        {item.phase}
                      </div>
                    )}
                    {renderNavButton(item)}
                  </React.Fragment>
                );
              })}

              {extraItems.length > 0 && (
                <div className="pt-1 mt-1 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowMoreTools((v) => !v)}
                    className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-semibold text-slate-500 hover:text-slate-800"
                  >
                    {!isModulesCollapsed && <span>Más herramientas ({extraItems.length})</span>}
                    {showMoreTools ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                  {showMoreTools && <div className="flex flex-col gap-0.5 mt-0.5">{extraItems.map(renderNavButton)}</div>}
                </div>
              )}
            </nav>
          </div>

          {/* Action Tools on the Far Right */}
          <div className="flex items-center gap-1.5 shrink-0 pl-1">
            {onOpenTemplatesModal && (
              <button
                onClick={onOpenTemplatesModal}
                title="Cargar obra modelo desde Catálogo"
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Plantillas Base</span>
              </button>
            )}

            <button
              onClick={onOpenMarkupModal}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md border border-slate-200 transition-colors whitespace-nowrap"
              title="Configurar Indirectos, Financiamiento, Utilidad y FSR"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <span>FSR ({project.fsrConfig.calculatedFSR})</span>
            </button>

            <button
              onClick={onExportExcel}
              title="Descargar Presupuesto formateado en Excel"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-md border border-emerald-200 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>

            {onOpenAccountModal && (
              <button
                onClick={onOpenAccountModal}
                title={cloudUserEmail ? `Sesión: ${cloudUserEmail} (${syncStatus})` : 'Cuenta y sincronización en la nube'}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  cloudUserEmail
                    ? syncStatus === 'conflict'
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cloudUserEmail ? <Cloud className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                <span className="max-w-[110px] truncate">
                  {cloudUserEmail ? cloudUserEmail.split('@')[0] : 'Cuenta'}
                </span>
              </button>
            )}

            <button
              onClick={onToggleCatalog}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shadow-xs ${
                isCatalogOpen
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Catálogo</span>
              <kbd className="text-[10px] bg-black/20 px-1 py-0.2 rounded font-mono">Alt+C</kbd>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
