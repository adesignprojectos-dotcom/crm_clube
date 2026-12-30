import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, KeyRound, MapPin, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { FieldLabel, GhostButton, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import { removeProfileAvatar, uploadProfileAvatar, type UserProfileMetadata } from '../../lib/supabase';
import { ROLE_LABELS } from '../../lib/rbac';

const MAX_AVATAR_FILE_SIZE = 1_000_000;
type ProfileDraft = UserProfileMetadata & { avatarPreview: string };

function safeAvatarUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.startsWith('data:image/') || /^https?:\/\//i.test(value) ? value : '';
}

export function ProfileSettings() {
  const { user, mode, dataset, updateOwnProfile, resetPassword } = useCRM();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [profile, setProfile] = useState<ProfileDraft>(() => makeProfile());
  const [pendingAvatar, setPendingAvatar] = useState<Blob | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  function makeProfile(): ProfileDraft {
    const userMetadata = user?.user_metadata ?? {};
    const memberId = dataset?.currentMember.id;
    if (mode === 'demo' && memberId) {
      try {
        const saved = localStorage.getItem(`sci_crm_demo_profile_v1:${memberId}`);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<UserProfileMetadata>;
          return { ...defaultProfile(), ...parsed, avatarPreview: safeAvatarUrl(parsed.avatar_url) };
        }
      } catch {
        // Ignora preferências de demonstração inválidas.
      }
    }
    const avatar = safeAvatarUrl(userMetadata['avatar_url']);
    return {
      full_name: String(userMetadata['full_name'] || dataset?.currentMember.fullName || ''),
      phone: String(userMetadata['phone'] || ''),
      job_title: String(userMetadata['job_title'] || ''),
      department: String(userMetadata['department'] || dataset?.currentMember.teamName || ''),
      location: String(userMetadata['location'] || ''),
      bio: String(userMetadata['bio'] || ''),
      avatar_url: avatar.startsWith('data:image/') ? null : avatar || null,
      avatar_path: typeof userMetadata['avatar_path'] === 'string' ? userMetadata['avatar_path'] : null,
      avatarPreview: avatar,
    };
  }

  function defaultProfile(): ProfileDraft {
    return { full_name: '', phone: '', job_title: '', department: '', location: '', bio: '', avatar_url: null, avatar_path: null, avatarPreview: '' };
  }

  useEffect(() => {
    setProfile(makeProfile());
    setMessage(null);
  }, [user?.id, user?.user_metadata, dataset?.currentMember.id, mode]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const updateField = <K extends keyof UserProfileMetadata>(key: K, value: UserProfileMetadata[K]) => {
    setProfile((current) => ({ ...current, [key]: value }));
  };

  const handleAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMessage(null);
    if (mode === 'demo') {
      setMessage({ type: 'error', text: 'Inicie sessão com a sua conta para guardar a foto no Supabase.' });
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage({ type: 'error', text: 'Escolha uma imagem JPG, PNG ou WebP.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'A imagem deve ter até 5 MB.' });
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const size = 512;
      const scale = Math.min(size / bitmap.width, size / bitmap.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Não foi possível processar esta imagem.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const toJpeg = (quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      let imageBlob = await toJpeg(0.82);
      if (imageBlob && imageBlob.size > MAX_AVATAR_FILE_SIZE) imageBlob = await toJpeg(0.62);
      if (!imageBlob || imageBlob.size > MAX_AVATAR_FILE_SIZE) {
        throw new Error('Não foi possível comprimir a foto para o limite de 1 MB. Escolha outra imagem.');
      }
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const preview = URL.createObjectURL(imageBlob);
      previewUrlRef.current = preview;
      setPendingAvatar(imageBlob);
      setProfile((current) => ({ ...current, avatar_url: null, avatar_path: null, avatarPreview: preview }));
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível carregar a imagem.',
      });
    }
  };

  const removeAvatar = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPendingAvatar(null);
    setProfile((current) => ({ ...current, avatar_url: null, avatar_path: null, avatarPreview: '' }));
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setSavingProfile(true);
    let uploadedPath: string | null = null;
    try {
      let avatarFile = pendingAvatar;
      if (mode !== 'demo' && !avatarFile && profile.avatarPreview.startsWith('data:image/')) {
        avatarFile = await fetch(profile.avatarPreview).then((response) => response.blob());
      }
      let nextProfile = { ...profile, full_name: profile.full_name.trim() };
      if (avatarFile) {
        const uploaded = await uploadProfileAvatar(avatarFile);
        uploadedPath = uploaded.path;
        nextProfile = { ...nextProfile, avatar_path: uploaded.path, avatar_url: uploaded.url, avatarPreview: uploaded.url };
      }
      const { avatarPreview: _avatarPreview, ...metadata } = nextProfile;
      await updateOwnProfile(metadata);
      setProfile(nextProfile);
      setPendingAvatar(null);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
      setMessage({ type: 'success', text: 'Os dados do perfil foram guardados.' });
    } catch (error) {
      if (uploadedPath) await removeProfileAvatar(uploadedPath).catch(() => undefined);
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível guardar os dados do perfil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordMessage(null);
    if (password !== passwordConfirmation) {
      setPasswordMessage({ type: 'error', text: 'As senhas não coincidem.' });
      return;
    }
    setChangingPassword(true);
    try {
      await resetPassword(password);
      setPassword('');
      setPasswordConfirmation('');
      setPasswordMessage({ type: 'success', text: 'Senha alterada com sucesso.' });
    } catch (error) {
      setPasswordMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível alterar a senha.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const displayEmail = user?.email || dataset?.currentMember.invitedEmail || '';
  const member = dataset?.currentMember;
  const initials = profile.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U';

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-[#E8EBEF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Meu perfil</h2>
            <p className="mt-1 text-xs text-[#5E6C84]">Actualize a sua apresentação e os dados usados pela equipa.</p>
          </div>
          {member && (
            <span className="rounded-full bg-[#F7F8FA] px-3 py-1.5 text-xs font-semibold text-[#5E6C84]">
              {ROLE_LABELS[member.role]} · {dataset?.workspace.name}
            </span>
          )}
        </div>

        <form className="mt-5 space-y-5" onSubmit={(event) => void saveProfile(event)}>
          <div className="flex flex-col gap-4 rounded-lg border border-dashed border-[#E8EBEF] bg-[#F7F8FA] p-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E8EBEF] bg-white text-lg font-bold text-[#172B4D]">
              {profile.avatarPreview ? (
                <img src={safeAvatarUrl(profile.avatarPreview) || profile.avatarPreview} alt="Foto de perfil" className="h-full w-full object-cover" />
              ) : (
                initials || <UserRound className="h-7 w-7" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#172B4D]">Foto de perfil</p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B778C]">JPG, PNG ou WebP até 5 MB. A imagem é comprimida e enviada para o Supabase Storage quando guardar o perfil.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void handleAvatar(event)} />
                <GhostButton onClick={() => fileInputRef.current?.click()}>
                  <Camera className="h-4 w-4" />
                  Escolher foto
                </GhostButton>
                {profile.avatarPreview && (
                  <GhostButton onClick={removeAvatar}>
                    <Trash2 className="h-4 w-4" />
                    Remover
                  </GhostButton>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="profile-full-name" required>Nome completo</FieldLabel>
              <input id="profile-full-name" required maxLength={120} className={inputClassName} value={profile.full_name} onChange={(event) => updateField('full_name', event.target.value)} autoComplete="name" />
            </div>
            <div>
              <FieldLabel htmlFor="profile-email">Email da conta</FieldLabel>
              <input id="profile-email" className={`${inputClassName} bg-[#F7F8FA] text-[#6B778C]`} value={displayEmail} readOnly />
              <p className="mt-1 text-[11px] text-[#6B778C]">O email é gerido pela autenticação da conta.</p>
            </div>
            <div>
              <FieldLabel htmlFor="profile-phone">Telefone</FieldLabel>
              <input id="profile-phone" type="tel" maxLength={40} className={inputClassName} value={profile.phone} onChange={(event) => updateField('phone', event.target.value)} autoComplete="tel" placeholder="+244 9XX XXX XXX" />
            </div>
            <div>
              <FieldLabel htmlFor="profile-job-title">Cargo</FieldLabel>
              <input id="profile-job-title" maxLength={100} className={inputClassName} value={profile.job_title} onChange={(event) => updateField('job_title', event.target.value)} autoComplete="organization-title" placeholder="Ex.: Gestor Comercial" />
            </div>
            <div>
              <FieldLabel htmlFor="profile-department">Equipa / departamento</FieldLabel>
              <input id="profile-department" maxLength={100} className={inputClassName} value={profile.department} onChange={(event) => updateField('department', event.target.value)} placeholder="Ex.: Vendas" />
            </div>
            <div>
              <FieldLabel htmlFor="profile-location"><span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />Localização</span></FieldLabel>
              <input id="profile-location" maxLength={100} className={inputClassName} value={profile.location} onChange={(event) => updateField('location', event.target.value)} autoComplete="address-level2" placeholder="Ex.: Luanda" />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="profile-bio">Sobre mim</FieldLabel>
            <textarea id="profile-bio" rows={3} maxLength={500} className={`${inputClassName} resize-y`} value={profile.bio} onChange={(event) => updateField('bio', event.target.value)} placeholder="Uma breve apresentação para os seus colegas." />
            <p className="mt-1 text-right text-[11px] text-[#6B778C]">{profile.bio.length}/500</p>
          </div>

          {message && (
            <p role="status" className={`rounded-lg px-3 py-2 text-xs ${message.type === 'error' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#F0FDF4] text-[#166534]'}`}>
              {message.text}
            </p>
          )}
          <div className="flex justify-end border-t border-[#E8EBEF] pt-4">
            <PrimaryButton type="submit" disabled={savingProfile || !profile.full_name.trim()}>
              {savingProfile ? 'A guardar...' : 'Guardar perfil'}
            </PrimaryButton>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-[#E8EBEF] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3 border-b border-[#E8EBEF] pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF2F8] text-[#172B4D]"><ShieldCheck className="h-4 w-4" /></div>
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Segurança da conta</h2>
            <p className="mt-1 text-xs text-[#5E6C84]">Mantenha a sua senha actualizada e exclusiva.</p>
          </div>
        </div>
        {mode === 'demo' ? (
          <p className="mt-4 rounded-lg bg-[#F7F8FA] p-3 text-xs text-[#6B778C]">A alteração de senha fica disponível quando iniciar sessão com uma conta.</p>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={(event) => void savePassword(event)}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="profile-new-password" required>Nova senha</FieldLabel>
                <input id="profile-new-password" type="password" required minLength={8} autoComplete="new-password" className={inputClassName} value={password} onChange={(event) => setPassword(event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="profile-confirm-password" required>Confirmar nova senha</FieldLabel>
                <input id="profile-confirm-password" type="password" required minLength={8} autoComplete="new-password" className={inputClassName} value={passwordConfirmation} onChange={(event) => setPasswordConfirmation(event.target.value)} />
              </div>
            </div>
            {passwordMessage && (
              <p role="status" className={`rounded-lg px-3 py-2 text-xs ${passwordMessage.type === 'error' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#F0FDF4] text-[#166534]'}`}>
                {passwordMessage.text}
              </p>
            )}
            <div className="flex justify-end border-t border-[#E8EBEF] pt-4">
              <PrimaryButton type="submit" disabled={changingPassword || password.length < 8 || !passwordConfirmation}>
                <KeyRound className="h-4 w-4" />
                {changingPassword ? 'A alterar...' : 'Alterar senha'}
              </PrimaryButton>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
