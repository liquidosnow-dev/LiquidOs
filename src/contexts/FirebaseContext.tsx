import React, { Component, createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  ensureUserAccountInitialized,
  handleFirestoreError,
  isConfigPlaceholder,
  resendVerificationEmail,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail,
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
  isPlaceholderConfig: boolean;
  authError: string | null;
  clearAuthError: () => void;
  remoteTrainingBundle: TrainingPersistenceBundle | null;
  cloudProjects: CloudProjectSummary[];
  lastCloudSyncAt: number | null;
  isCloudSyncing: boolean;
  signIn: () => Promise<User | null>;
  signInEmail: (email: string, password: string) => Promise<{ ok: boolean; detail: string; user?: User }>;
  signUpEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ ok: boolean; detail: string; user?: User; verificationSent?: boolean }>;
  sendResetEmail: (email: string) => Promise<{ ok: boolean; detail: string }>;
  resendVerification: () => Promise<{ ok: boolean; detail: string }>;
  signOutUser: () => Promise<void>;
  saveActiveProjectToCloud: (project: Project, watermark: string) => Promise<{ ok: boolean; detail: string }>;
  syncTrainingSnapshotNow: (bundle: TrainingPersistenceBundle) => Promise<{ ok: boolean; detail: string }>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function formatFirebaseAuthError(err: any, fallback: string): string {
  const code = String(err?.code || '');
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/configuration-not-found' || code === 'auth/api-key-not-valid') {
    return 'Firebase Auth is not provisioned yet for this project. Enable Email/Password and Google providers in Firebase Console first.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Double-check your credentials or reset your password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with that email already exists. Try signing in or resetting your password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Use at least 8 characters with mixed letters and numbers.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many recent attempts. Wait a moment and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication > Sign-in method.';
  }
  return err?.message || fallback;
}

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
  const placeholderConfig = isConfigPlaceholder();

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
    if (placeholderConfig || !isAuthReady || !user || !user.emailVerified) return;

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
          where('ownerId', '==', user.uid),
          limit(50)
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
  }, [placeholderConfig, isAuthReady, user]);

  const clearAuthError = () => setAuthError(null);

  const signIn = async (): Promise<User | null> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser.emailVerified && !placeholderConfig) {
        await ensureUserAccountInitialized(signedInUser);
      }
      return signedInUser;
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err, 'Google sign-in failed.');
      setAuthError(msg);
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signInEmail = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; detail: string; user?: User }> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const signedInUser = await signInWithEmail(email, password);
      if (signedInUser.emailVerified && !placeholderConfig) {
        await ensureUserAccountInitialized(signedInUser);
        return { ok: true, detail: 'Signed in cleanly.', user: signedInUser };
      }
      return {
        ok: true,
        detail: 'Signed in. Verify your email address to unlock cloud writes.',
        user: signedInUser,
      };
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err, 'Email sign-in failed.');
      setAuthError(msg);
      return { ok: false, detail: msg };
    } finally {
      setIsSigningIn(false);
    }
  };

  const signUpEmail = async (
    email: string,
    password: string,
    displayName?: string
  ): Promise<{ ok: boolean; detail: string; user?: User; verificationSent?: boolean }> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user: newUser, verificationSent } = await signUpWithEmail(email, password, displayName);
      return {
        ok: true,
        user: newUser,
        verificationSent,
        detail: verificationSent
          ? `Verification link sent to ${newUser.email}. Confirm your inbox before writing to Firestore.`
          : 'Account created. Trigger verification email to unlock cloud writes.',
      };
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err, 'Account creation failed.');
      setAuthError(msg);
      return { ok: false, detail: msg };
    } finally {
      setIsSigningIn(false);
    }
  };

  const sendResetEmail = async (email: string): Promise<{ ok: boolean; detail: string }> => {
    setAuthError(null);
    try {
      await resetPassword(email);
      return {
        ok: true,
        detail: `Password reset email queued for ${email.trim()}. Check spam if missing.`,
      };
    } catch (err: any) {
      const msg = formatFirebaseAuthError(err, 'Could not send password reset email.');
      setAuthError(msg);
      return { ok: false, detail: msg };
    }
  };

  const resendVerification = async (): Promise<{ ok: boolean; detail: string }> => {
    try {
      const sent = await resendVerificationEmail();
      if (!sent) {
        return { ok: false, detail: 'Sign in first or configure Firebase before resending verification.' };
      }
      return { ok: true, detail: 'Verification link re-sent to your email.' };
    } catch (err: any) {
      return { ok: false, detail: formatFirebaseAuthError(err, 'Failed to send verification email.') };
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
    if (placeholderConfig) {
      return { ok: false, detail: 'Firebase project credentials are not provisioned yet.' };
    }
    if (!user) {
      return { ok: false, detail: 'Sign in first to save workspace projects to Firestore.' };
    }
    if (!user.emailVerified) {
      return { ok: false, detail: 'A verified email is required to write to Firestore.' };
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
    if (placeholderConfig) {
      return { ok: false, detail: 'Firebase project credentials are not provisioned yet.' };
    }
    if (!user) {
      return { ok: false, detail: 'Sign in first to sync Training Suite snapshots.' };
    }
    if (!user.emailVerified) {
      return { ok: false, detail: 'A verified email is required to write to Firestore.' };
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
        isPlaceholderConfig: placeholderConfig,
        authError,
        clearAuthError,
        remoteTrainingBundle,
        cloudProjects,
        lastCloudSyncAt,
        isCloudSyncing,
        signIn,
        signInEmail,
        signUpEmail,
        sendResetEmail,
        resendVerification,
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

