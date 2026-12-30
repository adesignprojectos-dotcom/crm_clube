import React from 'react';
import { MAX_UPLOAD_FILE_BYTES, readFileAsDataUrl } from '../../lib/formatters';
import { FieldLabel, inputClassName } from '../../components/ui/Primitives';
import type { CommissionPayoutMethod } from '../../types/crm';

export type WithdrawalKycFormValues = {
  fullNameIdentity: string;
  birthDate: string;
  biNumber: string;
  biIssueDate: string;
  biExpiryDate: string;
  province: string;
  municipality: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  payoutMethod: CommissionPayoutMethod;
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  iban: string;
  multicaixaPhone: string;
  partnerPhotoName: string;
  partnerPhotoDataUrl: string;
  biDocumentName: string;
  biDocumentDataUrl: string;
  truthConfirmed: boolean;
  termsAccepted: boolean;
};

export const emptyWithdrawalKycForm = (): WithdrawalKycFormValues => ({
  fullNameIdentity: '',
  birthDate: '',
  biNumber: '',
  biIssueDate: '',
  biExpiryDate: '',
  province: '',
  municipality: '',
  address: '',
  phone: '',
  whatsapp: '',
  email: '',
  payoutMethod: 'transferencia',
  accountHolder: '',
  bankName: '',
  accountNumber: '',
  iban: '',
  multicaixaPhone: '',
  partnerPhotoName: '',
  partnerPhotoDataUrl: '',
  biDocumentName: '',
  biDocumentDataUrl: '',
  truthConfirmed: false,
  termsAccepted: false,
});

function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mt-2 border-t border-[#F1F3F6] pt-4">
      <h3 className="text-sm font-bold text-[#172B4D]">{children}</h3>
      {hint && <p className="mt-0.5 text-xs text-[#5E6C84]">{hint}</p>}
    </div>
  );
}

/**
 * Campos A–D do primeiro saque, partilhados pelo modal interno (staff) e pela
 * página pública (parceiro, via link). Sem <form>: quem usa decide o submit.
 */
export function WithdrawalKycFields({
  form,
  onPatch,
  onFileError,
}: {
  form: WithdrawalKycFormValues;
  onPatch: (patch: Partial<WithdrawalKycFormValues>) => void;
  onFileError?: (message: string) => void;
}) {
  const set = onPatch;

  const handleBiFile = async (file?: File | null) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_FILE_BYTES) {
      onFileError?.('A fotografia/cópia do BI excede 2 MB. Reduza o tamanho do ficheiro.');
      return;
    }
    const { name, dataUrl } = await readFileAsDataUrl(file);
    set({ biDocumentName: name, biDocumentDataUrl: dataUrl });
    onFileError?.('');
  };

  const handlePhotoFile = async (file?: File | null) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_FILE_BYTES) {
      onFileError?.('A fotografia do parceiro excede 2 MB. Reduza o tamanho do ficheiro.');
      return;
    }
    const { name, dataUrl } = await readFileAsDataUrl(file);
    set({ partnerPhotoName: name, partnerPhotoDataUrl: dataUrl });
    onFileError?.('');
  };

  return (
    <>
      <SectionTitle hint="Informações para confirmar a identidade do parceiro.">A. Identificação pessoal</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FieldLabel required>1. Nome completo (conforme documento)</FieldLabel>
          <input className={inputClassName} value={form.fullNameIdentity} onChange={(e) => set({ fullNameIdentity: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>2. Data de nascimento</FieldLabel>
          <input type="date" className={inputClassName} value={form.birthDate} onChange={(e) => set({ birthDate: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>3. Número do Bilhete de Identidade</FieldLabel>
          <input className={inputClassName} value={form.biNumber} onChange={(e) => set({ biNumber: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>4. Data de emissão do BI</FieldLabel>
          <input type="date" className={inputClassName} value={form.biIssueDate} onChange={(e) => set({ biIssueDate: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>5. Data de validade do BI</FieldLabel>
          <input type="date" className={inputClassName} value={form.biExpiryDate} onChange={(e) => set({ biExpiryDate: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>6. Província de residência</FieldLabel>
          <input className={inputClassName} value={form.province} onChange={(e) => set({ province: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>6. Município de residência</FieldLabel>
          <input className={inputClassName} value={form.municipality} onChange={(e) => set({ municipality: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel required>7. Morada actual</FieldLabel>
          <input className={inputClassName} value={form.address} onChange={(e) => set({ address: e.target.value })} />
        </div>
      </div>

      <SectionTitle hint="Para facilitar a comunicação e validação.">B. Contactos</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <FieldLabel required>8. Telefone principal</FieldLabel>
          <input className={inputClassName} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>9. WhatsApp</FieldLabel>
          <input className={inputClassName} value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />
        </div>
        <div>
          <FieldLabel required>10. E-mail</FieldLabel>
          <input type="email" className={inputClassName} value={form.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
        <div className="sm:col-span-3">
          <FieldLabel>Fotografia do parceiro (opcional)</FieldLabel>
          <input type="file" accept="image/*" className={inputClassName} onChange={(e) => void handlePhotoFile(e.target.files?.[0])} />
          {form.partnerPhotoName && <p className="mt-1 text-xs text-[#5E6C84]">Ficheiro: {form.partnerPhotoName}</p>}
          {form.partnerPhotoDataUrl && (form.partnerPhotoDataUrl.startsWith('data:image') || /\.(png|jpe?g|webp)(\?|$)/i.test(form.partnerPhotoDataUrl)) && (
            <img src={form.partnerPhotoDataUrl} alt="Fotografia do parceiro" className="mt-2 max-h-32 rounded-lg border border-[#E8EBEF] object-cover" />
          )}
        </div>
      </div>

      <SectionTitle hint="O titular da conta deve corresponder ao nome do parceiro, sempre que possível.">C. Informações para recebimento</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel required>11. Método preferencial de recebimento</FieldLabel>
          <select
            className={inputClassName}
            value={form.payoutMethod}
            onChange={(e) => set({ payoutMethod: e.target.value as CommissionPayoutMethod })}
          >
            <option value="transferencia">Transferência bancária</option>
            <option value="multicaixa_express">Multicaixa Express</option>
          </select>
        </div>
        <div>
          <FieldLabel required>12. Nome do titular da conta</FieldLabel>
          <input className={inputClassName} value={form.accountHolder} onChange={(e) => set({ accountHolder: e.target.value })} />
        </div>
        {form.payoutMethod === 'transferencia' ? (
          <>
            <div>
              <FieldLabel required>13. Nome do banco</FieldLabel>
              <input className={inputClassName} value={form.bankName} onChange={(e) => set({ bankName: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>14. Número da conta bancária</FieldLabel>
              <input className={inputClassName} value={form.accountNumber} onChange={(e) => set({ accountNumber: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>15. IBAN</FieldLabel>
              <input className={inputClassName} value={form.iban} onChange={(e) => set({ iban: e.target.value })} placeholder="AO06 ..." />
            </div>
          </>
        ) : (
          <div>
            <FieldLabel required>16. Telefone associado ao Multicaixa Express</FieldLabel>
            <input className={inputClassName} value={form.multicaixaPhone} onChange={(e) => set({ multicaixaPhone: e.target.value })} />
          </div>
        )}
      </div>

      <SectionTitle>D. Confirmação e autorização</SectionTitle>
      <div className="space-y-3">
        <div>
          <FieldLabel required>17. Fotografia ou cópia do Bilhete de Identidade</FieldLabel>
          <input type="file" accept="image/*,.pdf" className={inputClassName} onChange={(e) => void handleBiFile(e.target.files?.[0])} />
          {form.biDocumentName && <p className="mt-1 text-xs text-[#5E6C84]">Ficheiro: {form.biDocumentName}</p>}
        </div>
        <label className="flex items-start gap-2 text-sm text-[#252A34]">
          <input type="checkbox" className="mt-0.5" checked={form.truthConfirmed} onChange={(e) => set({ truthConfirmed: e.target.checked })} />
          <span>18. Confirmo que os dados fornecidos são verdadeiros. <span className="text-[#F96326]">*</span></span>
        </label>
        <label className="flex items-start gap-2 text-sm text-[#252A34]">
          <input type="checkbox" className="mt-0.5" checked={form.termsAccepted} onChange={(e) => set({ termsAccepted: e.target.checked })} />
          <span>19. Aceito os termos e condições de levantamento de comissões. <span className="text-[#F96326]">*</span></span>
        </label>
      </div>
    </>
  );
}
