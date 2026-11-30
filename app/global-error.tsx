'use client';

import React from 'react';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          backgroundColor: '#000000',
          color: '#ffffff',
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '480px',
            border: '1px solid #27272a',
            backgroundColor: '#09090b',
            borderRadius: '12px',
            padding: '28px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid #27272a',
              paddingBottom: '16px',
              marginBottom: '20px',
            }}
          >
            <span
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}
            >
              FITHUB MONO
            </span>
            <span
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                fontSize: '10px',
                border: '1px solid #27272a',
                padding: '3px 8px',
                borderRadius: '4px',
                color: '#a1a1aa',
              }}
            >
              FALHA CRÍTICA
            </span>
          </div>

          <h1
            style={{
              fontSize: '18px',
              fontWeight: 700,
              margin: '0 0 10px 0',
            }}
          >
            O aplicativo encontrou um erro inesperado
          </h1>
          <p
            style={{
              fontSize: '13px',
              color: '#a1a1aa',
              lineHeight: 1.6,
              margin: '0 0 20px 0',
            }}
          >
            Seus dados permanecem preservados. Recarregue a sessão para voltar
            ao seu painel de treinos.
          </p>

          {error?.digest && (
            <div
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                fontSize: '11px',
                color: '#71717a',
                marginBottom: '18px',
              }}
            >
              Ref: {error.digest}
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                flex: 1,
                backgroundColor: '#ffffff',
                color: '#000000',
                border: 'none',
                borderRadius: '8px',
                padding: '10px 16px',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
