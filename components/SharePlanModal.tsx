'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Link2,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import { renderQrSvgString } from '@/lib/qr-code';
import {
  decodeWeeklyPlanShareToken,
  encodeWeeklyPlanShareToken,
} from '@/lib/share-plan';
import {
  REST_CODE,
  WEEK_DAYS_MON_FIRST,
  type WeeklyPlan,
  getOrderedWorkoutCodes,
} from '@/lib/workout-data';

interface SharePlanModalProps {
  plans: WeeklyPlan[];
  defaultPlanId: string;
  weights: Record<string, number>;
  initialIncomingToken?: string | null;
  onImportSharedPlan: (
    plan: WeeklyPlan,
    weightsOverrides: Record<string, number>
  ) => void;
  onClose: () => void;
}

export default function SharePlanModal({
  plans,
  defaultPlanId,
  weights,
  initialIncomingToken,
  onImportSharedPlan,
  onClose,
}: SharePlanModalProps) {
  const [tab, setTab] = useState<'share' | 'receive'>(
    initialIncomingToken ? 'receive' : 'share'
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPlanId);
  const [shareToken, setShareToken] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [incomingInput, setIncomingInput] = useState<string>(
    initialIncomingToken ?? ''
  );
  const [decodedPreview, setDecodedPreview] = useState<{
    plan?: WeeklyPlan;
    weightsOverrides?: Record<string, number>;
    error?: string;
  } | null>(null);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0],
    [plans, selectedPlanId]
  );

  // Gera o token compactado do plano selecionado
  useEffect(() => {
    if (!selectedPlan) return;
    let active = true;
    void encodeWeeklyPlanShareToken(selectedPlan, weights).then((token) => {
      if (active) {
        setShareToken(token);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedPlan, weights]);

  // Decodifica automaticamente caso o modal abra via ?share=...
  useEffect(() => {
    if (!initialIncomingToken) return;
    let active = true;
    void decodeWeeklyPlanShareToken(initialIncomingToken).then((res) => {
      if (active) {
        setDecodedPreview(res);
      }
    });
    return () => {
      active = false;
    };
  }, [initialIncomingToken]);

  const shareUrl = useMemo(() => {
    if (!shareToken) return '';
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://fithub.local';
    return `${origin}/?share=${encodeURIComponent(shareToken)}`;
  }, [shareToken]);

  const qrData = useMemo(() => {
    if (!shareUrl) return null;
    try {
      return renderQrSvgString(shareUrl, 3);
    } catch {
      return null;
    }
  }, [shareUrl]);

  const handleCopy = async (text: string, type: 'link' | 'code') => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    if (type === 'link') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl || typeof navigator === 'undefined' || !navigator.share) {
      return;
    }
    try {
      await navigator.share({
        title: `FitHub Mono — ${selectedPlan?.name ?? 'Treino Semanal'}`,
        text: `Confira meu Treino Semanal "${selectedPlan?.name ?? ''}" no FitHub Mono:`,
        url: shareUrl,
      });
    } catch {
      // Cancelado pelo usuário
    }
  };

  const handleDownloadQrSvg = () => {
    if (!qrData || !selectedPlan) return;
    const blob = new Blob([qrData.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qrcode-${selectedPlan.id}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDecodeManual = async () => {
    if (!incomingInput.trim()) return;
    const res = await decodeWeeklyPlanShareToken(incomingInput);
    setDecodedPreview(res);
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartilhar Treino Semanal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-zinc-700 bg-zinc-950 rounded-xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-white" />
              <h3 className="text-sm font-bold uppercase font-mono tracking-wider text-white">
                Compartilhar &amp; Receber Treino Semanal
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Envie seu treino completo por Link ou QR Code em 1 clique — sem
              precisar exportar arquivos.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de compartilhamento"
            className="p-1 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Abas Enviar | Receber */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-zinc-800 bg-black">
          <button
            type="button"
            onClick={() => setTab('share')}
            className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab === 'share'
                ? 'bg-white text-black font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Gerar Link &amp; QR Code
          </button>
          <button
            type="button"
            onClick={() => setTab('receive')}
            className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab === 'receive'
                ? 'bg-white text-black font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Abrir Link / Código Recebido
          </button>
        </div>

        {tab === 'share' && selectedPlan && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="share-plan-select"
                className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1"
              >
                Treino Semanal para Compartilhar
              </label>
              <select
                id="share-plan-select"
                value={selectedPlan.id}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-white"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* QR Code SVG Monocromático */}
            <div className="border border-zinc-800 bg-black rounded-xl p-4 flex flex-col items-center space-y-3">
              {qrData ? (
                <div className="p-2 rounded-lg bg-white">
                  <svg
                    data-testid="plan-qr-svg"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox={`0 0 ${qrData.size} ${qrData.size}`}
                    shapeRendering="crispEdges"
                    className="w-48 h-48 block"
                    aria-label={`QR Code de ${selectedPlan.name}`}
                  >
                    <rect width={qrData.size} height={qrData.size} fill="#ffffff" />
                    <path d={qrData.pathData} fill="#000000" />
                  </svg>
                </div>
              ) : (
                <div className="w-48 h-48 flex items-center justify-center border border-dashed border-zinc-800 rounded-lg text-center p-3 font-mono text-[11px] text-zinc-400">
                  Treino muito extenso para QR Code — utilize o botão Copiar Link abaixo.
                </div>
              )}

              <p className="font-mono text-[11px] text-zinc-400 text-center">
                Aponte a câmera do celular para abrir{' '}
                <strong className="text-white">{selectedPlan.name}</strong> direto no FitHub Mono.
              </p>
            </div>

            {/* Link copiável */}
            <div className="space-y-2">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Link Direto Somente-Leitura
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 bg-black border border-zinc-800 rounded-lg px-3 py-2 font-mono text-[11px] text-zinc-300 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy(shareUrl, 'link')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-black text-xs font-semibold hover:bg-zinc-200 shrink-0"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      Copiar Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {qrData && (
                <button
                  type="button"
                  onClick={handleDownloadQrSvg}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-white hover:text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar QR (.SVG)
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleCopy(shareToken, 'code')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-800 bg-black text-xs text-zinc-300 hover:border-white hover:text-white transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedCode ? 'Código Copiado!' : 'Copiar Só o Código'}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs text-white hover:border-white transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Enviar por WhatsApp / App
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'receive' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="receive-share-input"
                className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400"
              >
                Cole o Link ou Código de Compartilhamento
              </label>
              <textarea
                id="receive-share-input"
                rows={3}
                value={incomingInput}
                onChange={(e) => setIncomingInput(e.target.value)}
                placeholder="Ex: https://seu-site.com/?share=z.eJz... ou código z.eJz..."
                className="w-full bg-black border border-zinc-800 rounded-lg p-3 font-mono text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
              <button
                type="button"
                disabled={!incomingInput.trim()}
                onClick={() => void handleDecodeManual()}
                className="px-4 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-white hover:border-white disabled:opacity-40"
              >
                Visualizar Treino Recebido
              </button>
            </div>

            {decodedPreview?.error && (
              <p className="font-mono text-xs border border-zinc-700 bg-black text-zinc-200 rounded-lg px-3 py-2.5">
                {decodedPreview.error}
              </p>
            )}

            {decodedPreview?.plan && (
              <div className="border border-zinc-700 bg-black rounded-xl p-4 space-y-3">
                <div>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white text-black font-bold">
                    TREINO COMPARTILHADO PRONTO
                  </span>
                  <h4 className="text-base font-bold text-white mt-2">
                    {decodedPreview.plan.name}
                  </h4>
                  <p className="text-xs text-zinc-400">
                    {decodedPreview.plan.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS_MON_FIRST.map((day) => {
                    const code =
                      decodedPreview.plan?.schedule[day.key] ?? REST_CODE;
                    return (
                      <span
                        key={day.key}
                        className="font-mono text-[10px] px-2 py-0.5 rounded border border-zinc-800 bg-zinc-950 text-zinc-300"
                      >
                        {day.short}: {code}
                      </span>
                    );
                  })}
                </div>

                <div className="font-mono text-xs text-zinc-400">
                  {
                    getOrderedWorkoutCodes(decodedPreview.plan.workouts, false)
                      .length
                  }{' '}
                  divisão(ões) •{' '}
                  {Object.values(decodedPreview.plan.workouts).reduce(
                    (acc, w) => acc + w.exercises.length,
                    0
                  )}{' '}
                  exercício(s) configurados
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!decodedPreview.plan) return;
                    onImportSharedPlan(
                      decodedPreview.plan,
                      decodedPreview.weightsOverrides ?? {}
                    );
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-zinc-200 inline-flex items-center justify-center gap-2"
                >
                  <CalendarPlus className="w-4 h-4" />
                  Adicionar aos Meus Treinos Semanais
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
