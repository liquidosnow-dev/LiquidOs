import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  FieldValue,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { Project, ProjectFile } from './types';
import type { AppearancePreferences } from './utils/appearanceEngine';
import type {
  BuildVerificationTracker,
  ScenarioRunResult,
  TrainingPersistenceBundle,
  TrainingPipelineBlueprint,
} from './utils/trainingSuite';

export function isConfigPlaceholder(): boolean {
  const apiKey = String(firebaseConfig?.apiKey || '');
  const projectId = String(firebaseConfig?.projectId || '');
  const appId = String(firebaseConfig?.appId || '');
  return (
    !apiKey ||
    apiKey.includes('DummyKey') ||
    apiKey.includes('PLACEHOLDER') ||
    !projectId ||
    !appId
  );
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (typeof window === 'undefined' || isConfigPlaceholder()) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function hasValidFirebaseConfig(): boolean {
  return Boolean(
    !isConfigPlaceholder() &&
      firebaseConfig?.projectId &&
      firebaseConfig?.apiKey &&
      firebaseConfig?.appId &&
      firebaseConfig?.firestoreDatabaseId
  );
}

export async function signInWithGoogle(): Promise<User> {
  if (isConfigPlaceholder()) {
    throw new Error('Firebase project credentials are not provisioned yet (placeholder API key).');
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  if (isConfigPlaceholder()) {
    throw new Error('Firebase project credentials are not provisioned yet (placeholder API key).');
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    throw new Error('Email and password are required.');
  }
  const result = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<{ user: User; verificationSent: boolean }> {
  if (isConfigPlaceholder()) {
    throw new Error('Firebase project credentials are not provisioned yet (placeholder API key).');
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || password.length < 8) {
    throw new Error('Valid email and password (at least 8 characters) are required.');
  }
  const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  if (displayName && displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 120) });
  }
  let verificationSent = false;
  try {
    await sendEmailVerification(result.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }
  return { user: result.user, verificationSent };
}

export async function resetPassword(email: string): Promise<void> {
  if (isConfigPlaceholder()) {
    throw new Error('Firebase project credentials are not provisioned yet (placeholder API key).');
  }
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Enter your account email address first.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export async function resendVerificationEmail(): Promise<boolean> {
  if (isConfigPlaceholder() || !auth.currentUser) return false;
  await sendEmailVerification(auth.currentUser);
  return true;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

const VALID_ID_CHARS = /[^a-zA-Z0-9_\-]/g;

export function sanitizeDocumentId(raw: string, maxLen = 64, fallback = 'doc_primary'): string {
  const cleaned = raw.replace(VALID_ID_CHARS, '_').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeTrackerForFirestore(
  tracker: BuildVerificationTracker
): Record<string, unknown> {
  const dayKeys = Array.from(
    new Set(
      (Array.isArray(tracker.activeDayKeys) ? tracker.activeDayKeys : [])
        .filter((k): k is string => typeof k === 'string' && k.length > 0)
        .map((k) => k.slice(0, 16))
    )
  ).slice(-366);
  if (dayKeys.length === 0) {
    dayKeys.push(new Date().toISOString().slice(0, 10));
  }

  return {
    baselineStartedAt:
      typeof tracker.baselineStartedAt === 'number' && tracker.baselineStartedAt >= 0
        ? tracker.baselineStartedAt
        : Date.now(),
    activeDayKeys: dayKeys,
    totalVerifiedRuns:
      typeof tracker.totalVerifiedRuns === 'number' && tracker.totalVerifiedRuns >= 0
        ? Math.min(1_000_000, Math.round(tracker.totalVerifiedRuns))
        : 0,
    lastVerifiedAt:
      typeof tracker.lastVerifiedAt === 'number' && tracker.lastVerifiedAt >= 0
        ? tracker.lastVerifiedAt
        : null,
    lastVitestScore: tracker.lastVitestScore
      ? {
          passed: Number(tracker.lastVitestScore.passed) || 0,
          failed: Number(tracker.lastVitestScore.failed) || 0,
          total: Number(tracker.lastVitestScore.total) || 0,
          recordedAt: Number(tracker.lastVitestScore.recordedAt) || Date.now(),
        }
      : null,
    lastLiveChecks: tracker.lastLiveChecks
      ? {
          healthOk: Boolean(tracker.lastLiveChecks.healthOk),
          jsSandboxMs:
            typeof tracker.lastLiveChecks.jsSandboxMs === 'number'
              ? tracker.lastLiveChecks.jsSandboxMs
              : null,
          jcsParityOk: Boolean(tracker.lastLiveChecks.jcsParityOk),
          checkedAt: Number(tracker.lastLiveChecks.checkedAt) || Date.now(),
        }
      : null,
    buildPosture:
      tracker.buildPosture === 'external-published' ? 'external-published' : 'hosted-preview',
    publishedTarget:
      typeof tracker.publishedTarget === 'string' && tracker.publishedTarget.trim()
        ? tracker.publishedTarget.trim().slice(0, 512)
        : null,
  };
}

export function sanitizePipelinesForFirestore(
  pipelines: TrainingPipelineBlueprint[]
): Record<string, unknown>[] {
  return (Array.isArray(pipelines) ? pipelines : []).slice(0, 20).map((p, idx) => ({
    id: sanitizeDocumentId(p.id || `pipe_${idx + 1}`, 64, `pipe_${idx + 1}`),
    title: String(p.title || `Pipeline ${idx + 1}`).slice(0, 160),
    conceptPrompt: String(p.conceptPrompt || '').slice(0, 1000),
    trainingType: p.trainingType || 'pipeline-dry-run',
    executionMode: p.executionMode || 'atomic-sub-agent',
    advisorNotes: String(p.advisorNotes || '').slice(0, 600),
    stages: (Array.isArray(p.stages) ? p.stages : []).slice(0, 12).map((s, sIdx) => ({
      id: sanitizeDocumentId(s.id || `st_${sIdx + 1}`, 64, `st_${sIdx + 1}`),
      label: String(s.label || `Stage ${sIdx + 1}`).slice(0, 120),
      role: s.role || 'worker',
      wave: typeof s.wave === 'number' ? Math.max(1, Math.min(20, Math.round(s.wave))) : sIdx + 1,
      harnessKind: s.harnessKind || 'scenario-sim',
      inputContract: String(s.inputContract || '').slice(0, 200),
      outputContract: String(s.outputContract || '').slice(0, 200),
      ...(typeof s.codeSnippet === 'string' ? { codeSnippet: s.codeSnippet.slice(0, 4096) } : {}),
    })),
    createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
  }));
}

export function sanitizeRunsForFirestore(
  runs: ScenarioRunResult[]
): Record<string, unknown>[] {
  return (Array.isArray(runs) ? runs : []).slice(0, 30).map((r, idx) => ({
    runId: sanitizeDocumentId(r.runId || `run_${idx + 1}`, 64, `run_${idx + 1}`),
    pipelineId: sanitizeDocumentId(r.pipelineId || 'pipe_1', 64, 'pipe_1'),
    pipelineTitle: String(r.pipelineTitle || 'Scenario Run').slice(0, 160),
    trainingType: r.trainingType || 'pipeline-dry-run',
    executionMode: r.executionMode || 'atomic-sub-agent',
    accreditationStatus:
      r.accreditationStatus === 'live-accredited' ? 'live-accredited' : 'scenario-simulation',
    alignmentScore: Math.max(0, Math.min(100, Math.round(Number(r.alignmentScore) || 0))),
    totalDurationMs: Math.max(0, Math.round(Number(r.totalDurationMs) || 0)),
    stageTraces: (Array.isArray(r.stageTraces) ? r.stageTraces : []).slice(0, 12).map((t, tIdx) => ({
      stageId: sanitizeDocumentId(t.stageId || `st_${tIdx + 1}`, 64, `st_${tIdx + 1}`),
      label: String(t.label || `Stage ${tIdx + 1}`).slice(0, 120),
      wave: Number(t.wave) || 1,
      harnessKind: t.harnessKind || 'scenario-sim',
      status: t.status || 'simulated',
      durationMs: Math.max(0, Math.round(Number(t.durationMs) || 0)),
      summary: String(t.summary || '').slice(0, 300),
      liveDeltaNote: String(t.liveDeltaNote || '').slice(0, 300),
    })),
    livePromotionChecklist: (Array.isArray(r.livePromotionChecklist)
      ? r.livePromotionChecklist
      : []
    )
      .slice(0, 10)
      .map((item) => String(item).slice(0, 240)),
    executedAt: typeof r.executedAt === 'number' ? r.executedAt : Date.now(),
  }));
}

const ALLOWED_LANGUAGES = new Set([
  'html',
  'javascript',
  'typescript',
  'python',
  'css',
  'json',
  'markdown',
  'svg',
]);

export function sanitizeProjectFilesForFirestore(files: ProjectFile[]): {
  name: string;
  path: string;
  language: ProjectFile['language'];
  content: string;
  lastModified: number;
}[] {
  return (Array.isArray(files) ? files : []).slice(0, 40).map((f, idx) => {
    const lang = ALLOWED_LANGUAGES.has(f.language) ? f.language : 'markdown';
    return {
      name: String(f.name || `file_${idx + 1}.txt`).slice(0, 120),
      path: String(f.path || f.name || `file_${idx + 1}.txt`).slice(0, 200),
      language: lang,
      content: String(f.content || '').slice(0, 65536),
      lastModified: typeof f.lastModified === 'number' ? f.lastModified : Date.now(),
    };
  });
}

export async function ensureUserAccountInitialized(user: User): Promise<void> {
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const rootPath = `users/${uid}`;
  const rootRef = doc(db, 'users', uid);

  try {
    const rootSnap = await getDoc(rootRef);
    if (!rootSnap.exists()) {
      await setDoc(rootRef, {
        uid,
        accountState: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(rootRef, {
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }

  const privatePath = `users/${uid}/private/info`;
  const privateRef = doc(db, 'users', uid, 'private', 'info');
  const email = (user.email || `${uid}@users.noreply`).slice(0, 254);
  const displayName = (user.displayName || 'LiquidOS Operator').slice(0, 120);
  const photoURL = (user.photoURL || '').slice(0, 512);

  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, {
        email,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function syncTrainingBundleToFirestore(
  user: User,
  bundle: TrainingPersistenceBundle,
  suiteIdRaw = 'workspace_primary'
): Promise<void> {
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const suiteId = sanitizeDocumentId(suiteIdRaw, 64, 'workspace_primary');
  const path = `users/${uid}/training_suites/${suiteId}`;
  const ref = doc(db, 'users', uid, 'training_suites', suiteId);

  await ensureUserAccountInitialized(user);

  const payloadBase: Record<string, unknown | FieldValue> = {
    suiteId,
    ownerId: uid,
    version: 1,
    preferredStorage: bundle.preferredStorage,
    firestoreEnabled: Boolean(bundle.firestoreEnabled),
    tracker: sanitizeTrackerForFirestore(bundle.tracker),
    pipelines: sanitizePipelinesForFirestore(bundle.pipelines),
    runs: sanitizeRunsForFirestore(bundle.runs),
    clientUpdatedAt:
      typeof bundle.updatedAt === 'number' && bundle.updatedAt >= 0 ? bundle.updatedAt : Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        preferredStorage: payloadBase.preferredStorage,
        firestoreEnabled: payloadBase.firestoreEnabled,
        tracker: payloadBase.tracker,
        pipelines: payloadBase.pipelines,
        runs: payloadBase.runs,
        clientUpdatedAt: payloadBase.clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncWorkspaceProjectToFirestore(
  user: User,
  project: Project,
  watermark: string
): Promise<string> {
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const projectId = sanitizeDocumentId(project.id, 64, 'proj_liquid_one');
  const path = `users/${uid}/projects/${projectId}`;
  const ref = doc(db, 'users', uid, 'projects', projectId);

  await ensureUserAccountInitialized(user);

  const sanitizedFiles = sanitizeProjectFilesForFirestore(project.files);
  const safeBranch = (project.currentBranch || 'main')
    .replace(/[^a-zA-Z0-9_\-./]/g, '_')
    .slice(0, 64) || 'main';
  const safeWatermark = sanitizeDocumentId(watermark, 64, 'WM-LIQUID');

  const payloadBase: Record<string, unknown | FieldValue> = {
    projectId,
    ownerId: uid,
    name: String(project.name || 'LiquidOS Workspace').slice(0, 120),
    description: String(project.description || '').slice(0, 500),
    watermark: safeWatermark,
    currentBranch: safeBranch,
    filesCount: sanitizedFiles.length,
    files: sanitizedFiles,
    clientUpdatedAt:
      typeof project.updatedAt === 'number' && project.updatedAt >= 0
        ? project.updatedAt
        : Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: payloadBase.name,
        description: payloadBase.description,
        watermark: payloadBase.watermark,
        currentBranch: payloadBase.currentBranch,
        filesCount: payloadBase.filesCount,
        files: payloadBase.files,
        clientUpdatedAt: payloadBase.clientUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    }
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAppearancePrefsToFirestore(
  user: User,
  prefs: AppearancePreferences
): Promise<void> {
  if (isConfigPlaceholder()) return;
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const path = `users/${uid}/preferences/appearance`;
  const ref = doc(db, 'users', uid, 'preferences', 'appearance');

  await ensureUserAccountInitialized(user);

  const payload = {
    prefId: 'appearance',
    ownerId: uid,
    accentTheme: prefs.accentTheme,
    surfaceContrast: prefs.surfaceContrast,
    density: prefs.density,
    motionMode: prefs.motionMode,
    shimmerEnabled: Boolean(prefs.shimmerEnabled),
    clientUpdatedAt: typeof prefs.updatedAt === 'number' && prefs.updatedAt >= 0 ? prefs.updatedAt : Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncConnectorMetadataToFirestore(
  user: User,
  meta: {
    connectorId: 'google_drive' | 'search_console' | 'perplexity';
    status: 'connected' | 'disconnected' | 'error';
    label: string;
    keyLast4?: string | null;
    itemCount?: number;
    lastCheckedAt: number;
  }
): Promise<void> {
  if (isConfigPlaceholder()) return;
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const connectorId = sanitizeDocumentId(meta.connectorId, 64, 'google_drive');
  const path = `users/${uid}/connectors/${connectorId}`;
  const ref = doc(db, 'users', uid, 'connectors', connectorId);

  await ensureUserAccountInitialized(user);

  const payload = {
    connectorId,
    ownerId: uid,
    status: meta.status,
    label: String(meta.label || connectorId).slice(0, 120),
    keyLast4: meta.keyLast4 ? String(meta.keyLast4).slice(-4) : '',
    itemCount: typeof meta.itemCount === 'number' ? Math.max(0, Math.round(meta.itemCount)) : 0,
    lastCheckedAt:
      typeof meta.lastCheckedAt === 'number' && meta.lastCheckedAt >= 0
        ? meta.lastCheckedAt
        : Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncOperatorMessageToFirestore(
  user: User,
  threadIdRaw: string,
  threadTitle: string,
  message: {
    id: string;
    sender: 'user' | 'assistant' | 'system';
    content: string;
    model?: string;
    timestamp: number;
  }
): Promise<void> {
  if (isConfigPlaceholder()) return;
  const uid = sanitizeDocumentId(user.uid, 128, 'unknown');
  const threadId = sanitizeDocumentId(threadIdRaw, 64, 'operator_primary');
  const messageId = sanitizeDocumentId(message.id, 64, `msg_${Date.now()}`);
  const threadPath = `users/${uid}/chat_threads/${threadId}`;
  const msgPath = `users/${uid}/chat_threads/${threadId}/messages/${messageId}`;
  const threadRef = doc(db, 'users', uid, 'chat_threads', threadId);
  const msgRef = doc(db, 'users', uid, 'chat_threads', threadId, 'messages', messageId);

  await ensureUserAccountInitialized(user);

  try {
    const threadSnap = await getDoc(threadRef);
    if (!threadSnap.exists()) {
      await setDoc(threadRef, {
        threadId,
        ownerId: uid,
        title: String(threadTitle || 'Operator Chat Thread').slice(0, 140),
        modelId: String(message.model || 'gemini-3.8-flash').slice(0, 100),
        clientUpdatedAt: message.timestamp || Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(threadRef, {
        title: String(threadTitle || 'Operator Chat Thread').slice(0, 140),
        modelId: String(message.model || 'gemini-3.8-flash').slice(0, 100),
        clientUpdatedAt: message.timestamp || Date.now(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, threadPath);
  }

  try {
    await setDoc(msgRef, {
      messageId,
      threadId,
      ownerId: uid,
      sender: message.sender,
      content: String(message.content || '').slice(0, 32768),
      model: String(message.model || '').slice(0, 100),
      clientTimestamp: message.timestamp || Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

