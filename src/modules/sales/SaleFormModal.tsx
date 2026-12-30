import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, todayISO } from '../../lib/formatters';
import { FieldLabel, GhostButton, Modal, PrimaryButton, SecondaryButton, inputClassName } from '../../components/ui/Primitives';
import type { Sale } from '../../types/crm';

interface SaleItemDraft {
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

const EMPTY_ITEM: SaleItemDraft = { productId: '', description: '', quantity: 1, unitPrice: 0 };

export function SaleFormModal({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Sale | null;
}) {
  const { dataset, createSale, updateSale } = useCRM();

  const [form, setForm] = useState({
    contactId: '',
    referredByContactId: '',
    ownerMemberId: '',
    saleDate: todayISO(),
    discountAmount: '0',
    notes: '',
    items: [EMPTY_ITEM] as SaleItemDraft[],
  });

  const contacts = dataset?.contacts ?? [];
  const members = dataset?.members ?? [];
  const products = dataset?.products ?? [];
  const currency = dataset?.workspace.currency || 'AOA';

  const partnerContacts = useMemo(() => {
    const partnerIds = new Set(
      (dataset?.contactRelationships ?? [])
        .filter((r) => r.relationshipType === 'parceiro')
        .map((r) => r.contactId)
    );
    return contacts.filter((c) => !c.archived && partnerIds.has(c.id));
  }, [contacts, dataset?.contactRelationships]);

  useEffect(() => {
    if (!open || !dataset) return;
    if (editing) {
      setForm({
        contactId: editing.contactId,
        referredByContactId: editing.referredByContactId ?? '',
        ownerMemberId: editing.ownerMemberId ?? dataset.currentMember.id,
        saleDate: editing.saleDate,
        discountAmount: String(editing.discountAmount || 0),
        notes: editing.notes,
        items:
          editing.items.length > 0
            ? editing.items.map((i) => ({
                productId: i.productId ?? '',
                description: i.description,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
              }))
            : [{ ...EMPTY_ITEM, description: 'Item', unitPrice: editing.finalAmount }],
      });
    } else {
      setForm({
        contactId: contacts[0]?.id || '',
        referredByContactId: '',
        ownerMemberId: dataset.currentMember.id,
        saleDate: todayISO(),
        discountAmount: '0',
        notes: '',
        items: [{ ...EMPTY_ITEM, description: products[0]?.name || 'Serviço comercial', quantity: 1, unitPrice: products[0]?.price || 0, productId: products[0]?.id || '' }],
      });
    }
  }, [open, editing, dataset, contacts, products]);

  if (!dataset) return null;

  const gross = form.items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);
  const discount = Number(form.discountAmount) || 0;
  const final = Math.max(0, gross - discount);

  const updateItem = (idx: number, patch: Partial<SaleItemDraft>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const applyProduct = (idx: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    updateItem(idx, {
      productId,
      description: product?.name ?? '',
      unitPrice: product?.price ?? 0,
    });
  };

  const payload = {
    contactId: form.contactId,
    referredByContactId: form.referredByContactId || null,
    ownerMemberId: form.ownerMemberId || dataset.currentMember.id,
    saleDate: form.saleDate,
    discountAmount: discount,
    notes: form.notes,
    items: form.items
      .filter((i) => i.description.trim())
      .map((it, idx) => ({
        id: `si-${idx}`,
        productId: it.productId || null,
        description: it.description,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.quantity * it.unitPrice,
      })),
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Editar venda ${editing.saleNumber}` : 'Registar Nova Venda'}
      wide
    >
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (editing) {
            await updateSale(editing.id, { ...payload, items: payload.items });
          } else {
            await createSale(payload);
          }
          onClose();
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel required>Cliente / Contacto</FieldLabel>
            <select
              required
              className={inputClassName}
              value={form.contactId}
              onChange={(e) => setForm({ ...form, contactId: e.target.value })}
            >
              <option value="">Seleccione...</option>
              {contacts.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Parceiro que indicou (Origem)</FieldLabel>
            <select
              className={inputClassName}
              value={form.referredByContactId}
              onChange={(e) => setForm({ ...form, referredByContactId: e.target.value })}
            >
              <option value="">Venda directa (sem indicação)</option>
              {partnerContacts.map((p) => (
                <option key={p.id} value={p.id}>{p.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Vendedor responsável pelo fecho</FieldLabel>
            <select
              className={inputClassName}
              value={form.ownerMemberId}
              onChange={(e) => setForm({ ...form, ownerMemberId: e.target.value })}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Data da venda</FieldLabel>
            <input
              required
              type="date"
              className={inputClassName}
              value={form.saleDate}
              onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Desconto ({currency})</FieldLabel>
            <input
              type="number"
              min="0"
              step="0.01"
              className={inputClassName}
              value={form.discountAmount}
              onChange={(e) => setForm({ ...form, discountAmount: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-[#E8EBEF] pt-3">
          <div className="flex items-center justify-between">
            <FieldLabel>Itens da venda</FieldLabel>
            <SecondaryButton
              type="button"
              className="px-2.5 py-1 text-xs"
              onClick={() => setForm((prev) => ({ ...prev, items: [...prev.items, { ...EMPTY_ITEM }] }))}
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar item
            </SecondaryButton>
          </div>
          {form.items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 items-end gap-2">
              <select
                aria-label="Produto"
                className={`${inputClassName} col-span-12 sm:col-span-3`}
                value={item.productId}
                onChange={(e) => applyProduct(idx, e.target.value)}
              >
                <option value="">Item livre...</option>
                {products.filter((p) => p.status === 'activo').map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {formatCurrency(p.price, currency)}</option>
                ))}
              </select>
              <input
                required
                placeholder="Descrição"
                className={`${inputClassName} col-span-12 sm:col-span-4`}
                value={item.description}
                onChange={(e) => updateItem(idx, { description: e.target.value, productId: '' })}
              />
              <input
                type="number"
                min="1"
                aria-label="Quantidade"
                className={`${inputClassName} col-span-4 sm:col-span-2`}
                value={item.quantity}
                onChange={(e) => updateItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
              />
              <input
                type="number"
                min="0"
                step="0.01"
                aria-label="Preço unitário"
                className={`${inputClassName} col-span-4 sm:col-span-2`}
                value={item.unitPrice}
                onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) || 0 })}
              />
              <button
                type="button"
                aria-label="Remover item"
                disabled={form.items.length <= 1}
                onClick={() => setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))}
                className="col-span-4 flex h-10 items-center justify-center rounded-lg text-[#6B778C] hover:bg-[#FEE2E2] hover:text-[#DC2626] disabled:opacity-30 sm:col-span-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 rounded-lg bg-[#F7F8FA] px-4 py-2.5 text-xs">
            <span className="text-[#6B778C]">Bruto: <strong className="tabular-nums text-[#172B4D]">{formatCurrency(gross, currency)}</strong></span>
            <span className="text-[#6B778C]">Desconto: <strong className="tabular-nums text-[#172B4D]">{formatCurrency(discount, currency)}</strong></span>
            <span className="text-[#6B778C]">Total: <strong className="tabular-nums text-[#F96326]">{formatCurrency(final, currency)}</strong></span>
          </div>
        </div>

        <div>
          <FieldLabel>Notas</FieldLabel>
          <input
            className={inputClassName}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit">{editing ? 'Guardar Alterações' : 'Confirmar Venda'}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
