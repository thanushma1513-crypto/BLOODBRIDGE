type FirebaseSession = {
  uid: string;
  email: string;
  displayName: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
  role: 'USER' | 'HOSPITAL';
  hospitalName: string;
};

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
};

const SESSION_KEY = 'bb_firebase_session';
const configured = () => Boolean(config.apiKey && config.projectId);
const authEndpoint = (method: string) => `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${config.apiKey}`;
const firestoreBase = () => `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;

async function parseResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = body?.error?.message as string | undefined;
    const messages: Record<string, string> = {
      EMAIL_EXISTS: 'An account with this email already exists. Sign in instead.',
      EMAIL_NOT_FOUND: 'No account was found for that email.',
      INVALID_PASSWORD: 'The password is incorrect.',
      INVALID_LOGIN_CREDENTIALS: 'The email or password is incorrect.',
      WEAK_PASSWORD: 'Use a password with at least 6 characters.',
      OPERATION_NOT_ALLOWED: 'Email and password sign-in is not enabled for this Firebase project.',
      TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Please try again later.',
    };
    throw new Error(messages[code || ''] || code?.replaceAll('_', ' ').toLowerCase() || 'Firebase request failed. Check your project configuration.');
  }
  return body as T;
}

function toFirestoreFields(profile: Pick<FirebaseSession, 'email' | 'displayName' | 'role' | 'hospitalName'>) {
  return { email: { stringValue: profile.email }, displayName: { stringValue: profile.displayName }, role: { stringValue: profile.role }, hospitalName: { stringValue: profile.hospitalName }, updatedAt: { timestampValue: new Date().toISOString() } };
}

export async function authenticate(input: { email: string; password: string; role: 'USER' | 'HOSPITAL'; displayName?: string; hospitalName?: string; phone?: string; createAccount: boolean }): Promise<FirebaseSession> {
  if (!configured()) throw new Error('Firebase is not configured. Add VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID to your .env file.');
  const method = input.createAccount ? 'signUp' : 'signInWithPassword';
  const result = await parseResponse<{ localId: string; email: string; idToken: string; refreshToken: string; expiresIn: string }>(await fetch(authEndpoint(method), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: input.email.trim().toLowerCase(), password: input.password, returnSecureToken: true }),
  }));

  let displayName = input.displayName?.trim() || result.email.split('@')[0];
  let role = input.role;
  let hospitalName = input.hospitalName?.trim() || '';
  const profileUrl = `${firestoreBase()}/users/${encodeURIComponent(result.localId)}`;
  if (input.createAccount) {
    const fields = { ...toFirestoreFields({ email: result.email, displayName, role, hospitalName }), phone: { stringValue: input.phone?.trim() || '' }, createdAt: { timestampValue: new Date().toISOString() } };
    await parseResponse(await fetch(`${profileUrl}?key=${config.apiKey}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${result.idToken}` }, body: JSON.stringify({ fields }) }));
  } else {
    const profile = await fetch(`${profileUrl}?key=${config.apiKey}`, { headers: { Authorization: `Bearer ${result.idToken}` } });
    if (profile.ok) {
      const doc = await profile.json();
      displayName = doc.fields?.displayName?.stringValue || displayName;
      role = doc.fields?.role?.stringValue === 'HOSPITAL' ? 'HOSPITAL' : 'USER';
      hospitalName = doc.fields?.hospitalName?.stringValue || '';
    }
  }
  if (role !== input.role) throw new Error(`This account is registered for ${role === 'HOSPITAL' ? 'hospital' : 'user'} access.`);
  const session: FirebaseSession = {
    uid: result.localId, email: result.email, displayName, role, hospitalName,
    idToken: result.idToken, refreshToken: result.refreshToken,
    expiresAt: Date.now() + Number(result.expiresIn) * 1000,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function restoreSession(): Promise<FirebaseSession | null> {
  if (!configured()) return null;
  try {
    const cached = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as FirebaseSession | null;
    if (!cached) return null;
    if (cached.expiresAt > Date.now() + 60_000) return cached;
    const refreshed = await parseResponse<{ id_token: string; refresh_token: string; expires_in: string; user_id: string; email: string }>(await fetch(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: cached.refreshToken }),
    }));
    const session = { ...cached, uid: refreshed.user_id, email: refreshed.email, idToken: refreshed.id_token, refreshToken: refreshed.refresh_token, expiresAt: Date.now() + Number(refreshed.expires_in) * 1000 };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function signOutFirebase() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function firebaseIsConfigured() {
  return configured();
}
