import React, { Component, createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  ensureUserAccountInitialized,
  handleFirestoreError,
  signInWithGoogle,
  signOutFirebase,
  syncTrainingBundleToFirestore,
  syncWorkspaceProjectToFirestore,
} from '../firebase';
import type { Project, ProjectFile } from '../types';
import type { TrainingPersistenceBundle } from '../utils/trainingSuite';

export interface CloudProjectSummary {
  projectId: string;
  name: string;
  description: string;
  watermark: string;
  currentBranch: string;
  filesCount: number;
  files: ProjectFile[];
  clientUpdatedAt: number;
}

interface FirebaseContextValue {
  user: User | null;
  isAuthReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  remoteTrainingBundle: TrainingPersistenceBundle | null;
  cloudProjects: CloudProjectSummary[];
  lastCloudSyncAt: number | null;
  isCloudSyncing: boolean;
  signIn: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  saveActiveProjectToCloud: (project: Project, watermark: string) => Promise<{ ok: boolean; detail: string }>;
  syncTrainingSnapshotNow: (bundle: TrainingPersistenceBundle) => Promise<{ ok: boolean; detail: string }>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

interface ErrorBoundaryState {
  error: Error | null;
}

export class FirebaseErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      let parsedMessage = this.state.error.message;
      try {
        const parsed = JSON.parse(this.state.error.message);
        if (parsed && typeof parsed.error === 'string') {
          parsedMessage = `${parsed.operationType?.toUpperCase() || 'FIRESTORE'} (${parsed.path || 'unknown'}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }
      return (
        <div className="min-h-screen w-full bg-[#060913] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-rose-500/40 bg-slate-950/90 p-6 space-y-4 shadow-2xl">
            <div className="text-xs font-mono uppercase tracking-wider text-rose-300">
              Firebase Security &amp; Sync Boundary
            </div>
            <h2 className="text-lg font-semibold text-slate-100">
              A cloud persistence error interrupted this view
            </h2>
            <p className="text-xs font-mono text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg p-3 break-words">
              {parsedMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-medium text-cyan-100 cursor-pointer"
            >
              Recover Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [remoteTrainingBundle, setRemoteTrainingBundle] =
    useState<TrainingPersistenceBundle | null>(null);
  const [cloudProjects, setCloudProjects] = useState<CloudProjectSummary[]>([]);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [boundaryError, setBoundaryError] = useState<Error | null>(null);

  if (boundaryError) {
    throw boundaryError;
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsAuthReady(true);
      if (!nextUser) {
        setRemoteTrainingBundle(null);
        setCloudProjects([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isAuthReady || !user || !user.emailVerified) return;

    let cancelled = false;
    let unsubTraining: (() => void) | null = null;
    let unsubProjects: (() => void) | null = null;

    (async () => {
      try {
        await ensureUserAccountInitialized(user);
        if (cancelled) return;

        const trainingPath = `users/${user.uid}/training_suites/workspace_primary`;
        unsubTraining = onSnapshot(
          doc(db, 'users', user.uid, 'training_suites', 'workspace_primary'),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data();
            if (d && d.version === 1 && d.tracker && Array.isArray(d.pipelines)) {
              setRemoteTrainingBundle({
                version: 1,
                tracker: d.tracker,
                pipelines: d.pipelines,
                runs: Array.isArray(d.runs) ? d.runs : [],
                preferredStorage: d.preferredStorage || 'firestore-optional',
                firestoreEnabled: Boolean(d.firestoreEnabled),
                updatedAt: typeof d.clientUpdatedAt === 'number' ? d.clientUpdatedAt : Date.now(),
              });
              setLastCloudSyncAt(Date.now());
            }
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.GET, trainingPath);
            } catch (wrapped) {
              if (!cancelled) setBoundaryError(wrapped as Error);
            }
          }
        );

        const projectsPath = `users/${user.uid}/projects`;
        const projectsQuery = query(
          collection(db, 'users', user.uid, 'projects'),
          where('ownerId', '==', user.uid)
        );
        unsubProjects = onSnapshot(
          projectsQuery,
          (snap) => {
            const list: CloudProjectSummary[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                projectId: String(d.projectId || docSnap.id),
                name: String(d.name || 'Workspace Project'),
                description: String(d.description || ''),
                watermark: String(d.watermark || 'WM-LIQUID'),
                currentBranch: String(d.currentBranch || 'main'),
                filesCount: Number(d.filesCount) || 0,
                files: Array.isArray(d.files) ? d.files : [],
                clientUpdatedAt: Number(d.clientUpdatedAt) || 0,
              };
            });
            setCloudProjects(list);
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, projectsPath);
            } catch (wrapped) {
              if (!cancelled) setBoundaryError(wrapped as Error);
            }
          }
        );
      } catch (err) {
        if (!cancelled) {
          setBoundaryError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubTraining?.();
      unsubProjects?.();
    };
  }, [isAuthReady, user]);

  const signIn = async (): Promise<User | null> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser.emailVerified) {
        await ensureUserAccountInitialized(signedInUser);
      }
      return signedInUser;
    } catch (err: any) {
      const msg =
        err?.code === 'auth/popup-closed-by-user'
          ? 'Google sign-in popup was closed before completing.'
          : err?.message || 'Google sign-in failed.';
      setAuthError(msg);
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOutUser = async (): Promise<void> => {
    setAuthError(null);
    await signOutFirebase();
  };

  const saveActiveProjectToCloud = async (
    project: Project,
    watermark: string
  ): Promise<{ ok: boolean; detail: string }> => {
    if (!user) {
      return { ok: false, detail: 'Sign in with Google first to save workspace projects to Firestore.' };
    }
    if (!user.emailVerified) {
      return { ok: false, detail: 'A verified Google email is required to write to Firestore.' };
    }
    setIsCloudSyncing(true);
    try {
      const savedId = await syncWorkspaceProjectToFirestore(user, project, watermark);
      setLastCloudSyncAt(Date.now());
      return {
        ok: true,
        detail: `Saved "${project.name}" (${project.files.length} files) to Firestore projects/${savedId}.`,
      };
    } catch (err: any) {
      return { ok: false, detail: err?.message || 'Failed to sync project to Firestore.' };
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const syncTrainingSnapshotNow = async (
    bundle: TrainingPersistenceBundle
  ): Promise<{ ok: boolean; detail: string }> => {
    if (!user) {
      return { ok: false, detail: 'Sign in with Google first to sync Training Suite snapshots.' };
    }
    if (!user.emailVerified) {
      return { ok: false, detail: 'A verified Google email is required to write to Firestore.' };
    }
    setIsCloudSyncing(true);
    try {
      await syncTrainingBundleToFirestore(user, bundle, 'workspace_primary');
      setLastCloudSyncAt(Date.now());
      return {
        ok: true,
        detail: 'Synced Training Suite & Testing-Day Counter to Firestore.',
      };
    } catch (err: any) {
      return { ok: false, detail: err?.message || 'Training Suite cloud sync failed.' };
    } finally {
      setIsCloudSyncing(false);
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        isAuthReady,
        isSigningIn,
        authError,
        remoteTrainingBundle,
        cloudProjects,
        lastCloudSyncAt,
        isCloudSyncing,
        signIn,
        signOutUser,
        saveActiveProjectToCloud,
        syncTrainingSnapshotNow,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
