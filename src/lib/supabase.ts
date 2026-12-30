import { createClient, type AuthChangeEvent, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';

export type SupabaseUser = Pick<User, 'id' | 'email' | 'user_metadata' | 'created_at'>;

export type UserProfileMetadata = {
  full_name: string;
  phone: string;
  job_title: string;
  department: string;
  location: string;
  bio: string;
  avatar_url: string | null;
  avatar_path: string | null;
};

export type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  user: SupabaseUser;
};

type AuthListener = (event: 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT', session: SupabaseSession | null) => void;

const AUTH_STORAGE_KEY = 'sci_supabase_auth_session';
export const PROFILE_AVATAR_BUCKET = 'sci-profile-avatars';
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
let client: SupabaseClient | null = null;
let passwordRecoveryPending = false;
let authCallbackError: string | null = null;

if (typeof window !== 'undefined') {
  const callbackUrl = new URL(window.location.href);
  const callbackError = callbackUrl.searchParams.get('error_description')
    || new URLSearchParams(callbackUrl.hash.slice(1)).get('error_description');
  if (callbackError) {
    authCallbackError = callbackError;
    window.history.replaceState({}, document.title, callbackUrl.pathname);
  }
}

function getClient(): SupabaseClient {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.');
  }
  client ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      persistSession: true,
      storageKey: AUTH_STORAGE_KEY,
    },
  });
  return client;
}

function toSession(session: Session | null): SupabaseSession | null {
  if (!session) return null;
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    user: session.user,
  };
}

function throwAuthError(error: { message: string; code?: string | undefined }): never {
  const code = error.code ? ` (${error.code})` : '';
  throw new Error(`${error.message}${code}`);
}

function mapAuthEvent(event: AuthChangeEvent): 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT' {
  if (event === 'INITIAL_SESSION') return 'INITIAL_SESSION';
  if (event === 'SIGNED_OUT') return 'SIGNED_OUT';
  return 'SIGNED_IN';
}

export function consumePasswordRecoveryRequest(): boolean {
  const pending = passwordRecoveryPending;
  passwordRecoveryPending = false;
  return pending;
}

export function consumeAuthCallbackError(): string | null {
  const error = authCallbackError;
  authCallbackError = null;
  return error;
}

export async function getSession(): Promise<SupabaseSession | null> {
  const { data, error } = await getClient().auth.getSession();
  if (error) throwAuthError(error);
  return toSession(data.session);
}

export function onAuthStateChange(listener: AuthListener): () => void {
  const { data } = getClient().auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') passwordRecoveryPending = true;
    if (event === 'TOKEN_REFRESHED' || event === 'MFA_CHALLENGE_VERIFIED') return;
    const mappedEvent = mapAuthEvent(event);
    const currentSession = toSession(session);
    // O SDK mantém um lock durante o callback; adia o código da aplicação para
    // permitir que chamadas subsequentes a getSession/refreshSession prossigam.
    queueMicrotask(() => listener(mappedEvent, currentSession));
  });

  return () => data.subscription.unsubscribe();
}

export function subscribeToNotificationChanges(userId: string, onChange: () => void): () => void {
  const client = getClient();
  const channel = client.channel(`notifications:${userId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'notifications',
      filter: `recipient_user_id=eq.${userId}`,
    }, () => onChange())
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('[notifications] Realtime subscription is unavailable; the active inbox will refresh on focus.');
      }
    });
  return () => { void client.removeChannel(channel); };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { error } = await getClient().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throwAuthError(error);
}

export async function signUpWithEmail(email: string, password: string): Promise<boolean> {
  const { data, error } = await getClient().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throwAuthError(error);
  return Boolean(data.session);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await getClient().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: window.location.origin,
  });
  if (error) throwAuthError(error);
}

export async function updatePassword(newPassword: string): Promise<void> {
  const { data, error } = await getClient().auth.updateUser({ password: newPassword });
  if (error) throwAuthError(error);
  if (!data.user) throw new Error('A sessão de recuperação expirou. Peça um novo link.');
}

export async function updateUserProfile(metadata: UserProfileMetadata): Promise<SupabaseUser> {
  const { data, error } = await getClient().auth.updateUser({ data: metadata });
  if (error) throwAuthError(error);
  if (!data.user) throw new Error('NÃ£o foi possÃ­vel actualizar o perfil da conta.');
  return data.user;
}

export async function uploadProfileAvatar(file: Blob): Promise<{ path: string; url: string }> {
  const { data: authData, error: authError } = await getClient().auth.getUser();
  if (authError) throwAuthError(authError);
  if (!authData.user) throw new Error('Inicie sessão para guardar uma foto de perfil.');

  const path = `${authData.user.id}/avatar-${crypto.randomUUID()}.jpg`;
  const { error } = await getClient().storage.from(PROFILE_AVATAR_BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) {
    const detail = error.message.toLowerCase().includes('bucket')
      ? ' O bucket de fotos ainda não foi configurado no Supabase.'
      : '';
    throw new Error(`Não foi possível carregar a foto: ${error.message}${detail}`);
  }
  return { path, url: getClient().storage.from(PROFILE_AVATAR_BUCKET).getPublicUrl(path).data.publicUrl };
}

export async function removeProfileAvatar(path: string): Promise<void> {
  const { data: authData, error: authError } = await getClient().auth.getUser();
  if (authError) throwAuthError(authError);
  if (!authData.user) throw new Error('Inicie sessão para remover a foto de perfil.');
  if (!path.startsWith(`${authData.user.id}/`)) throw new Error('A foto indicada não pertence a esta conta.');
  const { error } = await getClient().storage.from(PROFILE_AVATAR_BUCKET).remove([path]);
  if (error) throwAuthError(error);
}

export async function logOut(): Promise<void> {
  const { error } = await getClient().auth.signOut({ scope: 'local' });
  if (error) throwAuthError(error);
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const auth = getClient().auth;
  const { data, error } = await auth.getSession();
  if (error) throwAuthError(error);
  if (!data.session) throw new Error('Sessão não autenticada. Inicie sessão novamente.');

  const request = (accessToken: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${accessToken}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    return fetch(input, { ...init, headers });
  };

  const response = await request(data.session.access_token);
  if (response.status !== 401) return response;

  // Um 401 da API pode ocorrer no limite de expiração, antes do refresh automático.
  const refreshed = await auth.refreshSession();
  if (refreshed.error || !refreshed.data.session) return response;
  return request(refreshed.data.session.access_token);
}
