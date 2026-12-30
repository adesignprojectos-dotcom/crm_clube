import React from 'react';
import { GhostButton, Modal, PrimaryButton } from './ui/Primitives';

export function UpdateNotifier({
  open,
  onSnooze,
  onSilence,
  onApply,
}: {
  open: boolean;
  onSnooze: () => void;
  onSilence: () => void;
  onApply: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onSnooze}
      title="Atualização disponível"
      subtitle="Foram detectadas alterações no sistema."
    >
      <p className="text-sm leading-relaxed text-[#5E6C84]">
        Queres atualizar agora para carregar a nova versão? Podes continuar a trabalhar
        na versão actual — o botão de atualização fica disponível no topo.
      </p>
      <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm text-[#344563]">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#172B4D]"
          onChange={(event) => { if (event.target.checked) onSilence(); }}
        />
        <span>Não mostrar novamente. A actualização continuará disponível no botão do topo.</span>
      </label>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <GhostButton onClick={onSnooze}>Mais tarde</GhostButton>
        <PrimaryButton onClick={onApply}>Sim, atualizar</PrimaryButton>
      </div>
    </Modal>
  );
}
