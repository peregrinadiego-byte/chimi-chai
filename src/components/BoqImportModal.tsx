import React, { useMemo, useState } from 'react';
import { Upload, X, FileSpreadsheet, Check } from 'lucide-react';
import { Project } from '../types/apu';
import {
  ColumnMapping,
  autoDetectMapping,
  buildImportedBoq,
  mergeImportedBoqIntoProject,
  parseDelimitedTable,
} from '../utils/boqImport';

interface BoqImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  onUpdateProject: (updated: Project) => void;
}

const FIELDS: { key: keyof ColumnMapping; label: string }[] = [
  { key: 'chapter', label: 'Capítulo / Categoría BIM' },
  { key: 'code', label: 'Clave' },
  { key: 'description', label: 'Descripción / Tipo' },
  { key: 'unit', label: 'Unidad' },
  { key: 'quantity', label: 'Cantidad / Volumen' },
  { key: 'unitPrice', label: 'Precio Unitario (opcional)' },
];

export const BoqImportModal: React.FC<BoqImportModalProps> = ({
  isOpen,
  onClose,
  project,
  onUpdateProject,
}) => {
  const [rawText, setRawText] = useState('');
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [groupByKey, setGroupByKey] = useState(true);

  const parsed = useMemo(() => parseDelimitedTable(rawText), [rawText]);

  const handleLoadText = (text: string) => {
    setRawText(text);
    const p = parseDelimitedTable(text);
    setMapping(autoDetectMapping(p.headers));
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => handleLoadText(String(ev.target?.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const previewChapters = useMemo(
    () => buildImportedBoq(parsed.rows, mapping, { groupByKey }),
    [parsed.rows, mapping, groupByKey]
  );

  const totalPreviewConcepts = previewChapters.reduce((sum, ch) => sum + ch.concepts.length, 0);

  if (!isOpen) return null;

  const handleImport = () => {
    if (totalPreviewConcepts === 0) return;
    const updated = mergeImportedBoqIntoProject(project, previewChapters);
    onUpdateProject(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-3xl w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Importar Cuantificación (CSV / Excel / BIM-IFC)</h2>
              <p className="text-[11px] text-slate-500">
                Compatible con tablas exportadas de OpenConstructionERP, Revit, AutoCAD o Excel.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* File upload or paste */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-lg border border-blue-200 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Subir archivo .csv / .tsv</span>
              <input type="file" accept=".csv,.tsv,.txt" onChange={handleFile} className="hidden" />
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={groupByKey}
                onChange={(e) => setGroupByKey(e.target.checked)}
                className="rounded"
              />
              <span>Agrupar elementos repetidos sumando cantidades (modo BIM)</span>
            </label>
          </div>

          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => handleLoadText(e.target.value)}
            placeholder="O pega aquí una tabla desde Excel / CSV (primera fila con encabezados: Capitulo, Clave, Descripcion, Unidad, Cantidad, Precio)..."
            className="w-full p-2.5 border border-slate-200 rounded-lg font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>

        {/* Column mapping */}
        {parsed.headers.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                  <select
                    value={mapping[f.key] ?? ''}
                    onChange={(e) =>
                      setMapping((prev) => ({
                        ...prev,
                        [f.key]: e.target.value === '' ? undefined : Number(e.target.value),
                      }))
                    }
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-md bg-white text-xs"
                  >
                    <option value="">— No asignar —</option>
                    {parsed.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Columna ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Preview */}
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                Vista previa: {previewChapters.length} capítulo(s) · {totalPreviewConcepts} concepto(s)
              </div>
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="p-2">Capítulo</th>
                    <th className="p-2">Clave</th>
                    <th className="p-2">Descripción</th>
                    <th className="p-2">Ud</th>
                    <th className="p-2 text-right">Cantidad</th>
                    <th className="p-2 text-right">P.U.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewChapters
                    .flatMap((ch) => ch.concepts.map((c) => ({ chapter: ch.name, ...c })))
                    .slice(0, 6)
                    .map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2 text-slate-500">{row.chapter}</td>
                        <td className="p-2 font-mono font-bold">{row.code}</td>
                        <td className="p-2 text-slate-800">{row.description}</td>
                        <td className="p-2 font-mono">{row.unit}</td>
                        <td className="p-2 text-right font-mono">{row.quantity}</td>
                        <td className="p-2 text-right font-mono">{row.unitPrice}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
          <button onClick={onClose} className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-md">
            Cancelar
          </button>
          <button
            onClick={handleImport}
            disabled={totalPreviewConcepts === 0}
            className="flex items-center gap-1.5 px-4 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 rounded-md"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Importar {totalPreviewConcepts} concepto(s)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
