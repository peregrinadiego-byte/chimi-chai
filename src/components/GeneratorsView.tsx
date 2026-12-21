/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Minus,
  Trash2,
  Download,
  Printer,
  Link,
  CheckCircle2,
  Building,
  User,
  MapPin,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { Project, GeneratorSheet, GeneratorRow, MatrixConcept, WorkspaceMode } from '../types/apu';
import { escapeCsvCell } from '../utils/generatorCalculations';
import {
  GENERATOR_TEMPLATES,
  GeneratorTemplate,
  computeTemplateRowSubtotal,
  getGeneratorTemplateById,
  suggestTemplateForConcept,
} from '../data/generatorTemplates';
import { getWorkspaceConfig } from '../config/workspaces';

interface GeneratorsViewProps {
  project: Project;
  onUpdateProject: (project: Project) => void;
  selectedConceptId?: string;
  onSelectConcept?: (conceptId: string) => void;
  workspaceMode?: WorkspaceMode;
}

function findChapterName(nodes: any[], conceptId: string, chapter = ''): string {
  for (const n of nodes || []) {
    const current = n.type === 'chapter' ? n.name : chapter;
    if (n.conceptId === conceptId) return current;
    if (n.children) {
      const found = findChapterName(n.children, conceptId, current);
      if (found) return found;
    }
  }
  return '';
}

function calcTotalVolume(rows: GeneratorRow[]): number {
  const sum = rows.reduce((acc, r) => {
    const val = Number(r.subtotal) || 0;
    return acc + (r.sign === 'resta' ? -val : val);
  }, 0);
  return Number(Math.max(0, sum).toFixed(3));
}

export const GeneratorsView: React.FC<GeneratorsViewProps> = ({
  project,
  onUpdateProject,
  selectedConceptId,
  onSelectConcept,
  workspaceMode = 'guided',
}) => {
  const workspace = getWorkspaceConfig(project.discipline);
  const conceptsList = useMemo(() => Object.values(project.concepts || {}), [project.concepts]);

  const [activeConceptId, setActiveConceptId] = useState<string>(() => {
    if (selectedConceptId && project.concepts[selectedConceptId]) return selectedConceptId;
    return conceptsList.length > 0 ? conceptsList[0].id : '';
  });

  useEffect(() => {
    if (selectedConceptId && project.concepts[selectedConceptId]) {
      setActiveConceptId(selectedConceptId);
    }
  }, [selectedConceptId]);

  useEffect(() => {
    if (activeConceptId && project.concepts[activeConceptId]) return;
    if (conceptsList.length > 0) {
      setActiveConceptId(conceptsList[0].id);
    }
  }, [activeConceptId, project.id, conceptsList.length]);

  const activeConcept = project.concepts[activeConceptId] || conceptsList[0];

  const [statusMessage, setStatusMessage] = useState('');
  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(''), 4000);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  // Resolver plantilla activa (explícita, legacy si ya tenía filas, o sugerida por concepto/especialidad)
  const activeTemplate: GeneratorTemplate = useMemo(() => {
    if (!activeConcept) return GENERATOR_TEMPLATES[0];
    const saved = project.generators?.[activeConcept.id];
    if (saved?.templateId) {
      const byId = getGeneratorTemplateById(saved.templateId);
      if (byId) return byId;
    }
    if (saved && saved.rows.length > 0) {
      return getGeneratorTemplateById('generica-legacy') || GENERATOR_TEMPLATES[0];
    }
    return suggestTemplateForConcept(activeConcept, project.discipline || 'arquitectura');
  }, [activeConcept, project.generators, project.discipline]);

  const recommendedTemplates = useMemo(
    () => GENERATOR_TEMPLATES.filter((t) => t.disciplines.includes(project.discipline || 'arquitectura')),
    [project.discipline]
  );
  const otherTemplates = useMemo(
    () => GENERATOR_TEMPLATES.filter((t) => !t.disciplines.includes(project.discipline || 'arquitectura')),
    [project.discipline]
  );

  // Ficha actual (vacía por defecto para conceptos sin generador guardado)
  const currentSheet: GeneratorSheet = useMemo(() => {
    if (!activeConcept) {
      return {
        id: 'gen_empty',
        conceptId: '',
        conceptCode: '',
        conceptDescription: '',
        unit: 'M2',
        partida: 'GENERAL',
        contratista: '',
        direccion: project.location || '',
        obraNombre: project.name || '',
        clienteNombre: project.client || '',
        fecha: project.date || new Date().toISOString().slice(0, 10),
        rows: [],
        totalVolume: 0,
        responsableEmpresa: '',
        responsableContratante: '',
        templateName: 'GENERADOR',
        templateId: activeTemplate.id,
      };
    }

    const saved = project.generators?.[activeConcept.id];
    if (saved) {
      return {
        ...saved,
        conceptId: activeConcept.id,
        conceptCode: activeConcept.code,
        conceptDescription: activeConcept.description,
        unit: activeConcept.unit,
        obraNombre: project.name || saved.obraNombre,
        clienteNombre: project.client || saved.clienteNombre,
        direccion: project.location || saved.direccion,
        templateId: saved.templateId || activeTemplate.id,
      };
    }

    return {
      id: `gen_${activeConcept.id}`,
      conceptId: activeConcept.id,
      conceptCode: activeConcept.code,
      conceptDescription: activeConcept.description,
      unit: activeConcept.unit,
      partida: findChapterName(project.wbs, activeConcept.id) || 'GENERAL',
      contratista: '',
      direccion: project.location || '',
      obraNombre: project.name || '',
      clienteNombre: project.client || '',
      fecha: project.date || new Date().toISOString().slice(0, 10),
      rows: [],
      totalVolume: 0,
      responsableEmpresa: '',
      responsableContratante: '',
      templateName: activeTemplate.name,
      templateId: activeTemplate.id,
    };
  }, [activeConcept, activeTemplate, project.generators, project.name, project.client, project.location, project.date, project.wbs]);

  const handleUpdateSheet = (updatedSheet: GeneratorSheet) => {
    const finalSheet: GeneratorSheet = {
      ...updatedSheet,
      totalVolume: calcTotalVolume(updatedSheet.rows),
    };
    onUpdateProject({
      ...project,
      generators: {
        ...(project.generators || {}),
        [finalSheet.conceptId]: finalSheet,
      },
    });
  };

  const handleChangeTemplate = (newTemplateId: string) => {
    const tpl = getGeneratorTemplateById(newTemplateId);
    if (!tpl || !activeConcept) return;
    const recomputedRows = currentSheet.rows.map((row) => {
      const { value } = computeTemplateRowSubtotal(tpl, row, currentSheet.unit);
      return { ...row, subtotal: value };
    });
    handleUpdateSheet({
      ...currentSheet,
      templateId: tpl.id,
      templateName: tpl.name,
      rows: recomputedRows,
    });
    setStatusMessage(`Plantilla cambiada a "${tpl.name}".`);
  };

  const createRowFromTemplate = (sign: 'suma' | 'resta' = 'suma', useExample = false): GeneratorRow => {
    const values: Record<string, number | string> = {};
    for (const col of activeTemplate.columns) {
      values[col.key] = useExample
        ? activeTemplate.exampleValues[col.key] ?? col.defaultValue ?? (col.type === 'number' ? 0 : '')
        : col.defaultValue ?? (col.type === 'number' ? 0 : '');
    }
    const baseRow: GeneratorRow = {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eje: String(values.eje || values.tramo || values.local || values.espacio || ''),
      tramoDesde: '',
      tramoHasta: '',
      largo: Number(values.largo) || 0,
      ancho: Number(values.ancho) || 0,
      alto: Number(values.alto) || 0,
      piezas: Number(values.piezas ?? values.cantidad ?? 1) || 1,
      subtotal: 0,
      observaciones: sign === 'resta' ? 'Descuento (vano / hueco)' : useExample ? 'Ejemplo orientativo (edítalo)' : '',
      values,
      sign,
    };
    const { value } = computeTemplateRowSubtotal(activeTemplate, baseRow, currentSheet.unit);
    baseRow.subtotal = value;
    return baseRow;
  };

  const handleAddRow = (sign: 'suma' | 'resta' = 'suma', useExample = false) => {
    const newRow = createRowFromTemplate(sign, useExample);
    handleUpdateSheet({
      ...currentSheet,
      templateId: activeTemplate.id,
      rows: [...currentSheet.rows, newRow],
    });
  };

  const handleUpdateCell = (rowId: string, colKey: string, val: string | number) => {
    const updatedRows = currentSheet.rows.map((row) => {
      if (row.id !== rowId) return row;
      const nextValues = { ...(row.values || {}), [colKey]: val };
      const updated: GeneratorRow = {
        ...row,
        values: nextValues,
        ...(colKey === 'eje' || colKey === 'tramo' || colKey === 'local' || colKey === 'espacio'
          ? { eje: String(val) }
          : {}),
        ...(colKey === 'largo' ? { largo: Number(val) || 0 } : {}),
        ...(colKey === 'ancho' ? { ancho: Number(val) || 0 } : {}),
        ...(colKey === 'alto' ? { alto: Number(val) || 0 } : {}),
        ...(colKey === 'piezas' ? { piezas: Number(val) || 0 } : {}),
      };
      const { value } = computeTemplateRowSubtotal(activeTemplate, updated, currentSheet.unit);
      updated.subtotal = value;
      return updated;
    });

    handleUpdateSheet({
      ...currentSheet,
      templateId: activeTemplate.id,
      rows: updatedRows,
    });
  };

  const handleUpdateRowMeta = (rowId: string, field: 'observaciones' | 'customFormula' | 'sign', val: any) => {
    const updatedRows = currentSheet.rows.map((row) => {
      if (row.id !== rowId) return row;
      const updated: GeneratorRow = { ...row, [field]: val };
      if (field === 'customFormula') {
        const { value } = computeTemplateRowSubtotal(activeTemplate, updated, currentSheet.unit);
        updated.subtotal = value;
      }
      return updated;
    });
    handleUpdateSheet({ ...currentSheet, rows: updatedRows });
  };

  const handleDeleteRow = (rowId: string) => {
    handleUpdateSheet({
      ...currentSheet,
      rows: currentSheet.rows.filter((r) => r.id !== rowId),
    });
  };

  const handleLinkVolumeToBudget = () => {
    if (!activeConcept) return;
    if (currentSheet.rows.length === 0 || currentSheet.totalVolume <= 0) {
      setStatusMessage('Captura al menos una fila con medidas antes de vincular al presupuesto.');
      return;
    }

    const roundedVolume = Number(currentSheet.totalVolume.toFixed(3));
    const updatedConcept: MatrixConcept = {
      ...activeConcept,
      quantity: roundedVolume,
      totalPrice: Number((roundedVolume * activeConcept.unitPrice).toFixed(2)),
    };

    function updateWBSQty(nodes: any[]): any[] {
      return nodes.map((n) => {
        if (n.conceptId === activeConcept.id) {
          return {
            ...n,
            quantity: roundedVolume,
            totalPrice: Number((roundedVolume * (n.unitPrice || 0)).toFixed(2)),
          };
        }
        if (n.children) return { ...n, children: updateWBSQty(n.children) };
        return n;
      });
    }

    onUpdateProject({
      ...project,
      concepts: {
        ...project.concepts,
        [activeConcept.id]: updatedConcept,
      },
      wbs: updateWBSQty(project.wbs),
      generators: {
        ...(project.generators || {}),
        [activeConcept.id]: { ...currentSheet, templateId: activeTemplate.id },
      },
    });

    setStatusMessage(`Volumen vinculado: ${activeConcept.code} = ${roundedVolume} ${activeConcept.unit}.`);
  };

  const handleExportCSV = () => {
    const c = escapeCsvCell;
    const headers = [
      'Signo',
      ...activeTemplate.columns.map((col) => (col.unit ? `${col.label} (${col.unit})` : col.label)),
      `Subtotal (${currentSheet.unit})`,
      'Observaciones',
    ];
    const lines = [
      c('NÚMEROS GENERADORES DE OBRA'),
      [c('Obra:'), c(project.name), c('Plantilla:'), c(activeTemplate.name)].join(','),
      [c('Cliente:'), c(project.client), c('Ubicación:'), c(currentSheet.direccion)].join(','),
      [c('Fecha:'), c(currentSheet.fecha), c('Clave Concepto:'), c(activeConcept?.code || '')].join(','),
      [c('Concepto:'), c(activeConcept?.description || '')].join(','),
      [c('Unidad:'), c(currentSheet.unit), c('Fórmula:'), c(activeTemplate.rowFormula || 'Por unidad')].join(','),
      '',
      headers.map(c).join(','),
      ...currentSheet.rows.map((r) => {
        const signStr = r.sign === 'resta' ? '-' : '+';
        const colVals = activeTemplate.columns.map((col) => r.values?.[col.key] ?? (r as any)[col.key] ?? '');
        const signedSubtotal = r.sign === 'resta' ? -r.subtotal : r.subtotal;
        return [signStr, ...colVals, signedSubtotal, r.observaciones || ''].map(c).join(',');
      }),
      '',
      [c('TOTAL VOLUMEN GENERADO:'), c(currentSheet.totalVolume), c(currentSheet.unit)].join(','),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeProject = (project.code || 'OBRA').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeConcept = (activeConcept?.code || 'CONCEPTO').replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.download = `Generador_${safeProject}_${safeConcept}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
      {statusMessage && (
        <div role="status" className="bg-emerald-50 border-b border-emerald-200 px-6 py-2 text-xs text-emerald-800">
          {statusMessage}
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-200">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {workspace.tabLabels.generators || 'Números Generadores'}
                </h1>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${workspace.accentBadge}`}>
                  {workspace.shortName}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Selecciona una plantilla funcional por tipo de concepto y vincula el volumen al presupuesto.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleLinkVolumeToBudget}
              disabled={currentSheet.rows.length === 0 || currentSheet.totalVolume <= 0}
              title="Actualizar la cantidad del concepto en el presupuesto con el total generado"
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg shadow-xs transition-colors"
            >
              <Link className="w-3.5 h-3.5" />
              <span>Vincular Volumen a Presupuesto</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Concept Selector */}
        <aside className="w-72 bg-white border-r border-slate-200 flex flex-col overflow-hidden shrink-0">
          <div className="p-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {workspace.vocab.conceptLabel}s ({conceptsList.length})
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {conceptsList.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">No hay conceptos en la obra.</div>
            ) : (
              conceptsList.map((c) => {
                const isSelected = c.id === activeConceptId;
                const gen = project.generators?.[c.id];
                const hasGen = Boolean(gen && gen.rows.length > 0);
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setActiveConceptId(c.id);
                      onSelectConcept?.(c.id);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                      isSelected
                        ? 'bg-blue-50 border-blue-300 text-blue-900 shadow-2xs font-medium'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-bold text-[11px]">{c.code}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                        {c.unit}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2 mt-1">{c.description}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">Presup: {c.quantity}</span>
                      {hasGen && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> {gen!.totalVolume}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Generator Sheet */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
            {/* Template Picker Strip */}
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Plantilla funcional del generador</span>
                </div>
                <p className="text-[11px] text-indigo-800">{activeTemplate.shortDesc}</p>
                {activeTemplate.rowFormula && (
                  <p className="text-[11px] font-mono text-indigo-700">
                    Fórmula: <span className="bg-white px-1.5 py-0.5 rounded border border-indigo-200">{activeTemplate.rowFormula}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Seleccionar plantilla de generador"
                  value={activeTemplate.id}
                  onChange={(e) => handleChangeTemplate(e.target.value)}
                  className="text-xs font-medium bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <optgroup label={`Recomendadas para ${workspace.shortName}`}>
                    {recommendedTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.unit})
                      </option>
                    ))}
                  </optgroup>
                  {otherTemplates.length > 0 && (
                    <optgroup label="Otras especialidades">
                      {otherTemplates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.unit})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Sheet Header Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Obra:</span>
                <strong className="text-slate-900 truncate">{currentSheet.obraNombre || '—'}</strong>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Cliente:</span>
                <strong className="text-slate-900 truncate">{currentSheet.clienteNombre || '—'}</strong>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">Ubicación:</span>
                <span className="text-slate-800 truncate">{currentSheet.direccion || '—'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500">{workspace.vocab.chapterLabel}:</span>
                <span className="text-slate-800 font-medium truncate">{currentSheet.partida}</span>
              </div>
            </div>

            {/* Concept Strip */}
            <div className="bg-slate-50 border border-slate-200 p-3 rounded text-xs space-y-1">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-slate-900 bg-white px-2 py-0.5 border border-slate-300 rounded">
                    CLAVE: {activeConcept?.code || '—'}
                  </span>
                  <span className="font-semibold text-slate-700">UNIDAD: {activeConcept?.unit || 'M2'}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Cantidad actual en presupuesto:{' '}
                  <strong className="font-mono text-slate-900">
                    {activeConcept?.quantity ?? 0} {activeConcept?.unit}
                  </strong>
                </div>
              </div>
              <div className="text-slate-800 font-medium text-[11px] pt-1 leading-snug">
                {activeConcept?.description}
              </div>
            </div>

            {/* Dynamic Calculations Table */}
            <div className="border border-slate-300 rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold uppercase text-[10px] tracking-wider text-center">
                    <th className="py-2 px-2 border-r border-slate-800 w-10">±</th>
                    {activeTemplate.columns.map((col) => (
                      <th key={col.key} className="py-2 px-2 border-r border-slate-800">
                        {col.label}
                        {col.unit ? ` (${col.unit})` : ''}
                      </th>
                    ))}
                    {workspaceMode === 'expert' && (
                      <th className="py-2 px-2 border-r border-slate-800 w-36">Fórmula libre</th>
                    )}
                    <th className="py-2 px-3 border-r border-slate-800 w-28 text-right bg-blue-900">
                      Subtotal ({currentSheet.unit})
                    </th>
                    <th className="py-2 px-3">Observaciones</th>
                    <th className="py-2 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                  {currentSheet.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activeTemplate.columns.length + (workspaceMode === 'expert' ? 5 : 4)}
                        className="py-8 text-center font-sans text-xs text-slate-400"
                      >
                        Esta ficha aún no tiene mediciones. Agrega una fila o carga un ejemplo orientativo.
                      </td>
                    </tr>
                  ) : (
                    currentSheet.rows.map((row) => {
                      const isDeduction = row.sign === 'resta';
                      return (
                        <tr
                          key={row.id}
                          className={isDeduction ? 'bg-rose-50/70 hover:bg-rose-50' : 'hover:bg-slate-50'}
                        >
                          <td className="p-1 border-r border-slate-200 text-center">
                            <button
                              type="button"
                              onClick={() => handleUpdateRowMeta(row.id, 'sign', isDeduction ? 'suma' : 'resta')}
                              title={isDeduction ? 'Descuento (clic para sumar)' : 'Suma (clic para descuento)'}
                              className={`w-6 h-6 rounded text-xs font-bold ${
                                isDeduction
                                  ? 'bg-rose-100 text-rose-700 border border-rose-300'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {isDeduction ? '−' : '+'}
                            </button>
                          </td>
                          {activeTemplate.columns.map((col) => {
                            const val =
                              row.values?.[col.key] ??
                              (row as any)[col.key] ??
                              col.defaultValue ??
                              (col.type === 'number' ? 0 : '');
                            return (
                              <td key={col.key} className="p-1 border-r border-slate-200">
                                <input
                                  type={col.type === 'number' ? 'number' : 'text'}
                                  step={col.type === 'number' ? '0.01' : undefined}
                                  value={val}
                                  onChange={(e) =>
                                    handleUpdateCell(
                                      row.id,
                                      col.key,
                                      col.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value
                                    )
                                  }
                                  className={`w-full bg-transparent focus:bg-white focus:outline-none px-1 ${
                                    col.type === 'number' ? 'text-center text-slate-900' : 'text-left font-sans text-slate-800'
                                  }`}
                                />
                              </td>
                            );
                          })}
                          {workspaceMode === 'expert' && (
                            <td className="p-1 border-r border-slate-200">
                              <input
                                type="text"
                                value={row.customFormula || ''}
                                onChange={(e) => handleUpdateRowMeta(row.id, 'customFormula', e.target.value)}
                                placeholder={activeTemplate.rowFormula || 'Fórmula...'}
                                className="w-full text-[10px] font-mono text-indigo-800 bg-transparent focus:bg-white focus:outline-none px-1"
                              />
                            </td>
                          )}
                          <td
                            className={`p-1 border-r border-slate-200 text-right pr-3 font-bold ${
                              isDeduction ? 'text-rose-700 bg-rose-100/40' : 'text-slate-900 bg-blue-50/40'
                            }`}
                          >
                            {isDeduction ? `-${row.subtotal.toFixed(3)}` : row.subtotal.toFixed(3)}
                          </td>
                          <td className="p-1 font-sans text-xs">
                            <input
                              type="text"
                              value={row.observaciones || ''}
                              onChange={(e) => handleUpdateRowMeta(row.id, 'observaciones', e.target.value)}
                              placeholder="Notas o referencia..."
                              className="w-full text-slate-600 bg-transparent focus:bg-white focus:outline-none px-1"
                            />
                          </td>
                          <td className="p-1 text-center">
                            <button
                              onClick={() => handleDeleteRow(row.id)}
                              className="p-1 text-slate-300 hover:text-rose-600 transition-colors"
                              title="Eliminar fila"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-800 font-mono text-xs">
                    <td
                      colSpan={activeTemplate.columns.length + (workspaceMode === 'expert' ? 2 : 1)}
                      className="py-2 px-3 text-right font-bold text-slate-700 font-sans uppercase"
                    >
                      TOTAL VOLUMEN GENERADO:
                    </td>
                    <td className="py-2 px-3 text-right font-extrabold text-blue-900 text-sm bg-blue-100/60 border-r border-slate-300">
                      {currentSheet.totalVolume.toFixed(3)}
                    </td>
                    <td colSpan={2} className="py-2 px-3 font-sans font-bold text-slate-800">
                      {currentSheet.unit}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handleAddRow('suma', false)}
                    className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded transition-colors shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar fila</span>
                  </button>
                  {activeTemplate.supportsDeductions && (
                    <button
                      onClick={() => handleAddRow('resta', false)}
                      className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded transition-colors shadow-2xs"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>Descuento (vano/hueco)</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleAddRow('suma', true)}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded transition-colors"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Insertar ejemplo</span>
                  </button>
                </div>

                <div className="text-[11px] text-slate-500">
                  Filas computadas: <strong>{currentSheet.rows.length}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
