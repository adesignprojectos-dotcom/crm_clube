import type { Request, Response, NextFunction } from 'express';
import type { SupabaseUser } from '../lib/supabase.ts';

export interface AuthRequest extends Request {
  user?: SupabaseUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Não autorizado: token em falta.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Não autorizado: token vazio.' });
    return;
  }

  try {
    // O frontend autentica usando as variáveis VITE_; manter a mesma prioridade
    // no servidor evita validar o access token noutro projeto Supabase.
    const supabaseUrl = process.env['VITE_SUPABASE_URL'] || process.env['SUPABASE_URL'];
    const supabaseAnonKey = process.env['VITE_SUPABASE_ANON_KEY'] || process.env['SUPABASE_ANON_KEY'];
    if (!supabaseUrl || !supabaseAnonKey) {
      res.status(500).json({ error: 'A autenticação Supabase não está configurada no servidor.' });
      return;
    }

    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.warn(`[auth] Supabase /user rejeitou o token: HTTP ${response.status} — ${body.slice(0, 300)}`);
      let providerCode = `HTTP_${response.status}`;
      try {
        const parsed = JSON.parse(body) as { error_code?: unknown; code?: unknown; error?: unknown };
        const code = parsed.error_code ?? parsed.code ?? parsed.error;
        if (typeof code === 'string' && /^[a-z0-9_-]{1,64}$/i.test(code)) providerCode = code;
      } catch {
        // A resposta do provider pode não ser JSON.
      }
      res.status(401).json({
        error: 'Não autorizado: sessão inválida ou expirada.',
        code: 'SUPABASE_TOKEN_REJECTED',
        providerCode,
      });
      return;
    }
    req.user = (await response.json()) as SupabaseUser;
    next();
  } catch (error) {
    console.error('Erro na verificação do token Supabase:', error);
    res.status(502).json({ error: 'Não foi possível contactar o serviço de autenticação.', code: 'AUTH_PROVIDER_UNAVAILABLE' });
  }
};
