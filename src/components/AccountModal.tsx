import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, Trash2, UploadCloud, FolderOpen, AlertTriangle, X } from 'lucide-react';
import { Project, Resource } from '../types/apu';
import { authClient } from '../lib/authClient';
import {
  CloudProjectSummary,
  SyncStatus,
  deleteCloudProject,
  fetchCloudProject,
  getStoredCloudVersion,
  listCloudProjects,
  saveCloudProject,
  setStoredCloudVersion,
} from '../utils/cloudSync';
import { validateAndNormalizeProject } from '../utils/projectValidation';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  cloudConfigured: boolean;
  user: { id: string; email: string; name?: string | null } | null;
  syncStatus: SyncStatus;
  onSyncStatusChange: (status: SyncStatus) => void;
  currentProject: Project;
  resources: Resource[];
  onLoadCloudProject: (project: Project, resources: Resource[]) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  cloudConfigured,
  user,
  syncStatus,
  onSyncStatusChange,
  currentProject,
  resources,
  onLoadCloudProject,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cloudProjects, setCloudProjects] = useState<CloudProjectSummary[]>([]);

  const refreshProjects = async () => {
    if (!user || !cloudConfigured) return;
    try {
      const list = await listCloudProjects();
      setCloudProjects(list);
    } catch {
      setMessage('No se pudo obtener la lista de proyectos en la nube.');
    }
  };

  useEffect(() => {
    if (isOpen && user && cloudConfigured) {
      void refreshProjects();
    }
  }, [isOpen, user?.id, cloudConfigured]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (mode === 'register') {
        const res = await authClient.signUp.email({
          email,
          password,
          name: name || email.split('@')[0],
        });
        if (res.error) {
          setMessage(res.error.message || 'No se pudo crear la cuenta.');
        } else {
          setMessage('Cuenta creada e iniciada.');
        }
      } else {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) {
          setMessage(res.error.message || 'Correo o contraseña incorrectos.');
        } else {
          setMessage('Sesión iniciada.');
        }
      }
    } catch {
      setMessage('Error de conexión con el servidor de autenticación.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await authClient.signOut();
      setCloudProjects([]);
      onSyncStatusChange('local');
      setMessage('Sesión cerrada. Tus datos locales siguen intactos.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadCurrent = async (force = false) => {
    setBusy(true);
    setMessage('');
    onSyncStatusChange('syncing');
    const expected = getStoredCloudVersion(currentProject.id);
    const res = await saveCloudProject(currentProject, resources, expected, force);
    if (res.ok) {
      onSyncStatusChange('synced');
      setMessage(`Proyecto sincronizado en la nube (v${res.version}).`);
      await refreshProjects();
    } else if (res.conflict) {
      onSyncStatusChange('conflict');
      setMessage(
        `Conflicto de versión: la nube tiene la versión ${res.serverVersion}. Puedes sobrescribirla o abrir la versión de la nube.`
      );
    } else {
      onSyncStatusChange('pending');
      setMessage(`No se pudo sincronizar (${res.error}). Queda guardado localmente.`);
    }
    setBusy(false);
  };

  const handleOpenCloud = async (id: string) => {
    setBusy(true);
    setMessage('');
    try {
      const data = await fetchCloudProject(id);
      const validated = validateAndNormalizeProject({
        version: 2,
        project: data.project,
        resources: data.resources,
      });
      if (!validated.ok) {
        setMessage(validated.error);
      } else {
        setStoredCloudVersion(validated.project.id, data.version);
        onLoadCloudProject(validated.project, validated.resources || []);
        onSyncStatusChange('synced');
        onClose();
      }
    } catch {
      setMessage('No se pudo descargar el proyecto desde la nube.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCloud = async (id: string) => {
    setBusy(true);
    try {
      await deleteCloudProject(id);
      await refreshProjects();
    } catch {
      setMessage('No se pudo eliminar el proyecto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            {cloudConfigured ? (
              <Cloud className="w-5 h-5 text-blue-600" />
            ) : (
              <CloudOff className="w-5 h-5 text-slate-400" />
            )}
            <h2 className="text-sm font-bold text-slate-900">Cuenta y Sincronización en la Nube</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>

        {message && (
          <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-800">
            {message}
          </div>
        )}

        {!cloudConfigured ? (
          <div className="space-y-3 text-xs text-slate-600">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-semibold text-slate-800">Modo Local Activo (IndexedDB)</p>
              <p>
                Todos tus proyectos y catálogos se guardan automáticamente en este dispositivo sin necesidad de cuenta.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
              <p className="font-semibold">¿Cómo activar sesiones persistentes en Vercel?</p>
              <ol className="list-decimal list-inside space-y-0.5 text-[11px]">
                <li>En tu proyecto de Vercel, agrega <strong>Neon Postgres</strong> desde Marketplace (crea <code>DATABASE_URL</code>).</li>
                <li>Agrega la variable de entorno <code>BETTER_AUTH_SECRET</code> (32+ caracteres).</li>
                <li>Ejecuta el SQL en <code>docs/sql/001_init_cloud.sql</code> y redespliega.</li>
              </ol>
            </div>
          </div>
        ) : !user ? (
          <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
            <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-1.5 rounded-md font-semibold ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-1.5 rounded-md font-semibold ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-slate-700 font-medium mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md"
                />
              </div>
            )}

            <div>
              <label className="block text-slate-700 font-medium mb-1">Correo electrónico</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1">Contraseña (mín. 6 caracteres)</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-700">
                Seguir sin cuenta (solo local)
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-md"
              >
                {busy ? 'Procesando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div>
                <div className="font-bold text-slate-900">{user.name || user.email}</div>
                <div className="text-slate-500">{user.email}</div>
              </div>
              <button
                onClick={handleSignOut}
                disabled={busy}
                className="flex items-center gap-1 px-2.5 py-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md font-medium"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Salir</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => handleUploadCurrent(false)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-2 font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 rounded-lg"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Guardar proyecto actual en la nube</span>
              </button>

              {syncStatus === 'conflict' && (
                <button
                  onClick={() => handleUploadCurrent(true)}
                  disabled={busy}
                  className="flex items-center gap-1.5 px-3 py-2 font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Sobrescribir nube</span>
                </button>
              )}

              <button
                onClick={refreshProjects}
                disabled={busy}
                className="p-2 text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg"
                title="Actualizar lista"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Tus proyectos en la nube ({cloudProjects.length})
              </div>
              {cloudProjects.length === 0 ? (
                <p className="text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded-lg">
                  Aún no tienes proyectos subidos a tu cuenta.
                </p>
              ) : (
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {cloudProjects.map((p) => (
                    <div key={p.id} className="p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {p.discipline} · v{p.version} · {new Date(p.updated_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleOpenCloud(p.id)}
                          disabled={busy}
                          className="flex items-center gap-1 px-2 py-1 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded font-medium"
                        >
                          <FolderOpen className="w-3 h-3" />
                          <span>Abrir</span>
                        </button>
                        <button
                          onClick={() => handleDeleteCloud(p.id)}
                          disabled={busy}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Eliminar de la nube"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
