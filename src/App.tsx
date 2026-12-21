/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ActiveTab,
  TopNavbar
} from './components/TopNavbar';
import { CatalogDrawer } from './components/CatalogDrawer';
import { WBSTreeView } from './components/WBSTreeView';
import { APUInspector } from './components/APUInspector';
import { MarkupModal } from './components/MarkupModal';
import { ResourceExplosionModal } from './components/ResourceExplosionModal';
import { ProjectManagerModal } from './components/ProjectManagerModal';
import { Discipline, FSRConfig, MarkupConfig, MatrixConcept, MatrixItem, Project, Resource, WBSNode, WorkspaceMode, ScheduleTask } from './types/apu';
import { INITIAL_PROJECT, MASTER_RESOURCES } from './data/seedData';
import { recalculateProject } from './utils/calculations';
import { exportBudgetToCSV, exportBudgetToExcelHTML, exportEstimatesToCSV, exportOperationsToCSV, exportScheduleToCSV } from './utils/exportUtils';
import { ScheduleCPMView } from './components/ScheduleCPMView';
import { EstimatesView } from './components/EstimatesView';
import { OperationsView } from './components/OperationsView';
import { EarnedValueView } from './components/EarnedValueView';
import { ResourcesView } from './components/ResourcesView';
import { HonorariosView } from './components/HonorariosView';
import { TemplateSelectorModal } from './components/TemplateSelectorModal';
import { GeneratorsView } from './components/GeneratorsView';
import { HomeWizardView } from './components/HomeWizardView';
import { AccountModal } from './components/AccountModal';
import { loadPersistedProject, loadPersistedResources, saveProject, saveResources } from './utils/persistence';
import { validateAndNormalizeProject } from './utils/projectValidation';
import { authClient, isHttpEnvironment } from './lib/authClient';
import {
  SyncStatus,
  checkCloudStatus,
  getStoredCloudVersion,
  hasPendingSync,
  saveCloudProject,
} from './utils/cloudSync';

export default function App() {
  // Load Project from localStorage or default seed
  const [project, setProject] = useState<Project>(() => {
    try {
      const saved = localStorage.getItem('ezapu_active_project');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Could not parse saved project:', e);
    }
    return INITIAL_PROJECT;
  });

  // Load Catalog Resources from localStorage or master seed
  const [resources, setResources] = useState<Resource[]>(() => {
    try {
      const saved = localStorage.getItem('ezapu_master_resources');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Could not parse saved resources:', e);
    }
    return MASTER_RESOURCES;
  });

  // UI state
  const [activeTab, setActiveTab] = useState<ActiveTab>('inicio');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() => {
    try {
      const saved = localStorage.getItem('ezapu_workspace_mode');
      return saved === 'expert' ? 'expert' : 'guided';
    } catch {
      return 'guided';
    }
  });
  const handleToggleWorkspaceMode = () => {
    setWorkspaceMode((prev) => {
      const next: WorkspaceMode = prev === 'guided' ? 'expert' : 'guided';
      try {
        localStorage.setItem('ezapu_workspace_mode', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const handleSelectDiscipline = (discipline: Discipline) => {
    handleUpdateProject({
      ...project,
      discipline,
      lastModified: new Date().toISOString(),
    });
  };
  const [selectedConceptId, setSelectedConceptId] = useState<string>('con_trazo');
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isCatalogPinned, setIsCatalogPinned] = useState(false);

  // Modals state
  const [showMarkupModal, setShowMarkupModal] = useState(false);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);

  // Cloud auth & local-first sync state
  const [cloudConfigured, setCloudConfigured] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const sessionHook = isHttpEnvironment() ? authClient.useSession() : { data: null };
  const cloudUser = sessionHook?.data?.user || null;

  useEffect(() => {
    void checkCloudStatus().then((res) => setCloudConfigured(res.cloudConfigured));
  }, []);

  useEffect(() => {
    if (!cloudUser) {
      setSyncStatus('local');
    } else if (syncStatus === 'local') {
      setSyncStatus('synced');
    }
  }, [cloudUser?.id]);

  // Memoized map of resources for fast lookups
  const resourcesMap = useMemo(() => {
    const map: Record<string, Resource> = {};
    for (const r of resources) {
      map[r.id] = r;
    }
    return map;
  }, [resources]);

  const hasUserEditedRef = useRef(false);
  const hydratedRef = useRef(false);
  const resourcesMapRef = useRef(resourcesMap);
  resourcesMapRef.current = resourcesMap;

  // Recalculate project whenever markup / items change
  const handleUpdateProject = useCallback((updated: Project) => {
    hasUserEditedRef.current = true;
    const recalculated = recalculateProject(updated, resourcesMapRef.current);
    setProject(recalculated);
    saveProject(recalculated).catch((e) => console.warn('Failed to save project:', e));
  }, []);

  // Hidratación inicial desde IndexedDB (insumos + proyecto) sin pisar ediciones.
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadPersistedProject(), loadPersistedResources()])
      .then(([persistedProject, persistedResources]) => {
        if (cancelled || hasUserEditedRef.current) return;
        let map = resourcesMapRef.current;
        if (persistedResources && persistedResources.length > 0) {
          setResources(persistedResources);
          map = {};
          for (const r of persistedResources) map[r.id] = r;
        }
        const validated = persistedProject ? validateAndNormalizeProject(persistedProject) : null;
        const base = validated && validated.ok ? validated.project : project;
        setProject(recalculateProject(base, map));
      })
      .catch((e) => console.warn('Hydration failed:', e))
      .finally(() => {
        hydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persistencia con debounce (local + sincronización en la nube si hay sesión activa).
  useEffect(() => {
    if (!hydratedRef.current || !hasUserEditedRef.current) return;
    const t = window.setTimeout(() => {
      saveProject(project).catch((e) => console.warn('Failed to save project:', e));
      if (cloudConfigured && cloudUser) {
        setSyncStatus('syncing');
        const expected = getStoredCloudVersion(project.id);
        void saveCloudProject(project, resources, expected, false).then((res) => {
          if (res.ok) setSyncStatus('synced');
          else if (res.conflict) setSyncStatus('conflict');
          else setSyncStatus('pending');
        });
      }
    }, 800);
    return () => window.clearTimeout(t);
  }, [project, cloudConfigured, cloudUser?.id]);

  // Reintentar sincronización pendiente al volver la conexión
  useEffect(() => {
    const onOnline = () => {
      if (cloudConfigured && cloudUser && hasPendingSync()) {
        const expected = getStoredCloudVersion(project.id);
        void saveCloudProject(project, resources, expected, false).then((res) => {
          if (res.ok) setSyncStatus('synced');
        });
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [cloudConfigured, cloudUser?.id, project, resources]);

  // ScheduleCPMView emits normalized activities without coupling the view to the app state.
  useEffect(() => {
    const handleScheduleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ schedule: ScheduleTask[]; startDate?: string; calendarMode?: 'natural' | 'working' }>).detail;
      const schedule = Array.isArray(detail) ? detail : detail?.schedule;
      if (!Array.isArray(schedule)) return;
      hasUserEditedRef.current = true;
      setProject((current) => {
        const updated = {
          ...current,
          schedule,
          scheduleStartDate: Array.isArray(detail) ? current.scheduleStartDate : detail.startDate,
          scheduleCalendarMode: Array.isArray(detail) ? current.scheduleCalendarMode : detail.calendarMode,
          lastModified: new Date().toISOString(),
        };
        return updated;
      });
    };
    window.addEventListener('ezapu:schedule-updated', handleScheduleUpdate);
    return () => window.removeEventListener('ezapu:schedule-updated', handleScheduleUpdate);
  }, []);

  // Keyboard shortcut: Alt+C to toggle catalog
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && (e.key === 'c' || e.key === 'C')) || (e.ctrlKey && e.key === 'b')) {
        e.preventDefault();
        setIsCatalogOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Persistir insumos en IndexedDB + localStorage
  const handleUpdateResources = (updatedResources: Resource[]) => {
    hasUserEditedRef.current = true;
    const nextMap: Record<string, Resource> = {};
    for (const r of updatedResources) nextMap[r.id] = r;
    resourcesMapRef.current = nextMap;
    setResources(updatedResources);
    saveResources(updatedResources).catch((e) => console.warn('Failed to save resources:', e));
  };

  const handleAddNewResource = (newRes: Resource) => {
    handleUpdateResources([newRes, ...resources]);
  };

  // Fusiona insumos importados por id/code
  const handleImportResources = (imported: Resource[]) => {
    const ids = new Set(resources.map((r) => r.id));
    const codes = new Set(resources.map((r) => r.code));
    const fresh = imported.filter((r) => !ids.has(r.id) && !codes.has(r.code));
    if (fresh.length === 0) return;
    const combined = [...resources, ...fresh];
    handleUpdateResources(combined);
    const map: Record<string, Resource> = {};
    for (const r of combined) map[r.id] = r;
    resourcesMapRef.current = map;
  };

  // Load template base project
  const handleSelectProjectTemplate = (templateProject: Project, newResources: Resource[]) => {
    if (newResources.length > 0) {
      const existingCodes = new Set(resources.map((r) => r.code));
      const filtered = newResources.filter((r) => !existingCodes.has(r.code));
      const combined = [...resources, ...filtered];
      handleUpdateResources(combined);
    }
    handleUpdateProject(templateProject);
    if (templateProject.wbs.length > 0) {
      const firstChapter = templateProject.wbs[0];
      if (firstChapter.children && firstChapter.children.length > 0) {
        setSelectedConceptId(firstChapter.children[0].conceptId || '');
      }
    }
    setActiveTab('wbs');
  };

  // Transfer from honorarios to create or adapt project
  const handleTransferFromHonorarios = (data: {
    client: string;
    projectName: string;
    surfaceArea: number;
    estimatedCost: number;
    genreName: string;
    honorarium?: number;
    regionalFactor?: number;
    scopePercent?: number;
    serviceType?: 'arquitectura' | 'urbanismo' | 'dro';
    professionalName?: string;
    professionalLicense?: string;
  }) => {
    const newProj: Project = {
      ...project,
      name: data.projectName,
      client: data.client,
      location: 'México',
      professionalFees: {
        professionalName: data.professionalName,
        professionalLicense: data.professionalLicense,
        serviceType: data.serviceType || 'arquitectura',
        genreName: data.genreName,
        surfaceArea: data.surfaceArea,
        baseConstructionCost: data.estimatedCost,
        regionalFactor: data.regionalFactor || 0,
        honorarium: data.honorarium || 0,
        scopePercent: data.scopePercent || 0,
        createdAt: new Date().toISOString(),
      },
      lastModified: new Date().toISOString(),
    };
    handleUpdateProject(newProj);
    setActiveTab('wbs');
  };

  // Open specific concept in APU inspector
  const handleSelectConcept = (conceptId: string) => {
    setSelectedConceptId(conceptId);
    setActiveTab('apu');
  };

  // Update a single concept matrix
  const handleUpdateConcept = (updatedConcept: MatrixConcept) => {
    const updatedConcepts = {
      ...project.concepts,
      [updatedConcept.id]: updatedConcept,
    };
    handleUpdateProject({
      ...project,
      concepts: updatedConcepts,
    });
  };

  // Add concept directly into a chapter
  const handleAddConceptToChapter = (chapterId: string, resourceOrConcept?: Resource) => {
    const newConceptId = `con_${Date.now()}`;
    const codeNum = Object.keys(project.concepts).length + 1;
    const newCode = resourceOrConcept ? `${resourceOrConcept.code}-APU` : `CON-${codeNum.toString().padStart(2, '0')}`;
    const newDesc = resourceOrConcept
      ? `Suministro y colocación de ${resourceOrConcept.description}`
      : 'Nuevo concepto de obra y matriz de precios unitarios';
    const newUnit = resourceOrConcept ? resourceOrConcept.unit : 'm2';

    // Initial items in this concept
    const initialItems: MatrixItem[] = resourceOrConcept
      ? [
          {
            id: `item_${Date.now()}`,
            resourceId: resourceOrConcept.id,
            code: resourceOrConcept.code,
            description: resourceOrConcept.description,
            unit: resourceOrConcept.unit,
            type: resourceOrConcept.type,
            quantity: 1.0,
            unitCost: resourceOrConcept.baseCost,
            totalCost: resourceOrConcept.baseCost,
          },
        ]
      : [];

    const newConcept: MatrixConcept = {
      id: newConceptId,
      code: newCode,
      description: newDesc,
      unit: newUnit,
      quantity: 10.0,
      directCost: 0,
      indirectPercent: project.markupConfig.indirectOffice + project.markupConfig.indirectField,
      financingPercent: project.markupConfig.financing,
      profitPercent: project.markupConfig.profit,
      extraChargesPercent: project.markupConfig.extraCharges,
      unitPrice: 0,
      totalPrice: 0,
      minorToolsPercent: 3.0,
      safetyEquipmentPercent: 2.0,
      items: initialItems,
    };

    const newWBSNode: WBSNode = {
      id: `wbs_${Date.now()}`,
      code: `${codeNum.toString().padStart(2, '0')}`,
      name: newDesc,
      type: 'concept',
      conceptId: newConceptId,
      unit: newUnit,
      quantity: 10.0,
    };

    function appendToChapter(nodes: WBSNode[]): WBSNode[] {
      return nodes.map((node) => {
        if (node.id === chapterId) {
          return {
            ...node,
            isExpanded: true,
            children: [...(node.children || []), newWBSNode],
          };
        }
        if (node.children) {
          return { ...node, children: appendToChapter(node.children) };
        }
        return node;
      });
    }

    const updatedWBS = appendToChapter(project.wbs);
    handleUpdateProject({
      ...project,
      concepts: { ...project.concepts, [newConceptId]: newConcept },
      wbs: updatedWBS,
    });

    setSelectedConceptId(newConceptId);
    setActiveTab('apu');
  };

  // Insert resource from catalog
  const handleInsertResourceFromCatalog = (res: Resource, qty: number) => {
    // If we have an active concept in APU view or selected
    if (selectedConceptId && project.concepts[selectedConceptId]) {
      const activeConcept = project.concepts[selectedConceptId];
      const newItem: MatrixItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        resourceId: res.id,
        code: res.code,
        description: res.description,
        unit: res.unit,
        type: res.type,
        quantity: qty,
        unitCost: res.baseCost,
        totalCost: Number((qty * res.baseCost).toFixed(2)),
      };

      handleUpdateConcept({
        ...activeConcept,
        items: [...activeConcept.items, newItem],
      });
    } else {
      // If no concept selected, append as a concept to the first chapter
      if (project.wbs.length > 0) {
        handleAddConceptToChapter(project.wbs[0].id, res);
      }
    }
  };

  // Active concept name for the catalog drawer header
  const activeConcept = project.concepts[selectedConceptId];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Navbar */}
      <TopNavbar
        project={project}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isCatalogOpen={isCatalogOpen}
        onToggleCatalog={() => setIsCatalogOpen((prev) => !prev)}
        onOpenMarkupModal={() => setShowMarkupModal(true)}
        onOpenProjectsModal={() => setShowProjectsModal(true)}
        onOpenTemplatesModal={() => setShowTemplatesModal(true)}
        onExportExcel={() => exportBudgetToExcelHTML(project)}
        onExportCSV={() => exportBudgetToCSV(project)}
        hasSelectedConcept={Boolean(selectedConceptId && project.concepts[selectedConceptId])}
        workspaceMode={workspaceMode}
        onToggleWorkspaceMode={handleToggleWorkspaceMode}
        cloudUserEmail={cloudUser?.email || null}
        syncStatus={syncStatus}
        onOpenAccountModal={() => setShowAccountModal(true)}
      />

      {/* Main Content Area */}
      <main
        className={`flex-1 transition-all duration-200 ease-out ${
          isCatalogOpen && isCatalogPinned ? 'mr-96' : 'mr-0'
        } lg:pl-56`}
      >
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
          {activeTab === 'inicio' && (
            <HomeWizardView
              project={project}
              resources={resources}
              workspaceMode={workspaceMode}
              onSelectDiscipline={handleSelectDiscipline}
              onSelectTab={setActiveTab}
              onOpenProjectsModal={() => setShowProjectsModal(true)}
              onOpenTemplatesModal={() => setShowTemplatesModal(true)}
              onToggleWorkspaceMode={handleToggleWorkspaceMode}
            />
          )}

          {activeTab === 'honorarios' && (
            <HonorariosView onTransferToProject={handleTransferFromHonorarios} />
          )}

          {activeTab === 'wbs' && (
            <WBSTreeView
              project={project}
              onSelectConcept={handleSelectConcept}
              selectedConceptId={selectedConceptId}
              onUpdateProject={handleUpdateProject}
              onAddConceptToChapter={handleAddConceptToChapter}
              currency={project.currency}
              onNavigateToConceptTab={(conceptId, tab) => {
                setSelectedConceptId(conceptId);
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'apu' && (
            <APUInspector
              conceptId={selectedConceptId}
              project={project}
              resourcesMap={resourcesMap}
              onUpdateConcept={handleUpdateConcept}
              onBackToWBS={() => setActiveTab('wbs')}
              onOpenCatalog={() => setIsCatalogOpen(true)}
              currency={project.currency}
            />
          )}

          {activeTab === 'generators' && (
            <GeneratorsView
              project={project}
              onUpdateProject={handleUpdateProject}
              selectedConceptId={selectedConceptId}
              onSelectConcept={setSelectedConceptId}
              workspaceMode={workspaceMode}
            />
          )}

          {activeTab === 'resources' && (
            <ResourcesView
              resources={resources}
              currency={project.currency}
              project={project}
              onUpdateResources={handleUpdateResources}
              onAddNewResource={handleAddNewResource}
            />
          )}

          {activeTab === 'explosion' && (
            <ResourceExplosionModal
              project={project}
              resourcesMap={resourcesMap}
              currency={project.currency}
              onBackToWBS={() => setActiveTab('wbs')}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleCPMView project={project} />
          )}

          {activeTab === 'estimates' && (
            <EstimatesView project={project} onUpdateProject={handleUpdateProject} onExport={() => exportEstimatesToCSV(project)} />
          )}

          {activeTab === 'operations' && (
            <OperationsView project={project} resources={resources} onUpdateProject={handleUpdateProject} onExport={() => exportOperationsToCSV(project, resources)} />
          )}

          {activeTab === 'earned' && <EarnedValueView project={project} />}
        </div>
      </main>

      {/* Always-Accessible Catalog Drawer */}
      <CatalogDrawer
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        isPinned={isCatalogPinned}
        onTogglePin={() => setIsCatalogPinned((prev) => !prev)}
        resources={resources}
        currency={project.currency}
        onInsertResource={handleInsertResourceFromCatalog}
        onAddNewResource={handleAddNewResource}
        activeConceptName={activeConcept ? `${activeConcept.code} - ${activeConcept.description}` : undefined}
      />

      {/* Modals */}
      <MarkupModal
        isOpen={showMarkupModal}
        onClose={() => setShowMarkupModal(false)}
        project={project}
        onSave={(newMarkup, newFSR) => {
          handleUpdateProject({
            ...project,
            markupConfig: newMarkup,
            fsrConfig: newFSR,
          });
        }}
      />

      <ProjectManagerModal
        isOpen={showProjectsModal}
        onClose={() => setShowProjectsModal(false)}
        currentProject={project}
        onUpdateProject={handleUpdateProject}
        resources={resources}
        onImportResources={handleImportResources}
      />

      <TemplateSelectorModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        resources={resources}
        onSelectProjectTemplate={handleSelectProjectTemplate}
      />

      <AccountModal
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        cloudConfigured={cloudConfigured}
        user={cloudUser}
        syncStatus={syncStatus}
        onSyncStatusChange={setSyncStatus}
        currentProject={project}
        resources={resources}
        onLoadCloudProject={(cloudProj, cloudRes) => {
          if (cloudRes.length > 0) handleImportResources(cloudRes);
          handleUpdateProject(cloudProj);
        }}
      />
    </div>
  );
}
