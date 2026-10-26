import React, { useState } from 'react';
import { RotateCw, LayoutGrid, Layers } from 'lucide-react';
import { IdCardData } from '../../types/idCard';
import { IdCardFront } from './IdCardFront';
import { IdCardBack } from './IdCardBack';

interface IdCardProps {
  data: IdCardData;
  frontRef?: any;
  backRef?: any;
  mode?: 'both' | 'flip' | 'front' | 'back';
  allowToggleMode?: boolean;
}

export const IdCard: React.FC<IdCardProps> = ({
  data,
  frontRef,
  backRef,
  mode: initialMode = 'both',
  allowToggleMode = true,
}) => {
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [viewMode, setViewMode] = useState<'both' | 'flip'>(
    initialMode === 'flip' ? 'flip' : 'both'
  );

  return (
    <div className="flex flex-col items-center">
      {allowToggleMode && (
        <div className="flex items-center gap-2 mb-4 bg-slate-100 dark:bg-neutral-800 p-1 rounded-xl print:hidden">
          <button
            type="button"
            onClick={() => setViewMode('both')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'both'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setViewMode('flip')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              viewMode === 'flip'
                ? 'bg-white dark:bg-neutral-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Interactive Flip
          </button>
        </div>
      )}

      {/* Screen Presentation */}
      {viewMode === 'both' ? (
        <div className="flex flex-wrap items-center justify-center gap-6 print:hidden">
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Front Side
            </span>
            <IdCardFront data={data} cardRef={frontRef} id="cmk-id-card-front" />
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Back Side
            </span>
            <IdCardBack data={data} cardRef={backRef} id="cmk-id-card-back" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center print:hidden">
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSide((s) => (s === 'front' ? 'back' : 'front'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#111214] text-white hover:bg-slate-800 transition-colors cursor-pointer shadow-sm"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#004882]" />
              Flip to {activeSide === 'front' ? 'Back Side' : 'Front Side'}
            </button>
          </div>
          {activeSide === 'front' ? (
            <IdCardFront data={data} cardRef={frontRef} id="cmk-id-card-front" />
          ) : (
            <IdCardBack data={data} cardRef={backRef} id="cmk-id-card-back" />
          )}
        </div>
      )}

      {/* Always-mounted off-screen pristine export elements for html2canvas & jsPDF */}
      <div
        style={{
          position: 'fixed',
          top: '0px',
          left: '-99999px',
          display: 'flex',
          flexDirection: 'row',
          gap: '50px',
          pointerEvents: 'none',
          visibility: 'visible',
          zIndex: -9999,
        }}
        aria-hidden="true"
      >
        <IdCardFront data={data} id="cmk-export-card-front" />
        <IdCardBack data={data} id="cmk-export-card-back" />
      </div>

      {/* Dedicated Print Layout (hidden on screen, visible during window.print()) */}
      <div className="hidden print:block cmk-id-card-print-area">
        <style
          dangerouslySetInnerHTML={{
            __html: `
          @media print {
            body * {
              visibility: hidden;
            }
            .cmk-id-card-print-area, .cmk-id-card-print-area * {
              visibility: visible;
            }
            .cmk-id-card-print-area {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              margin: 0;
              padding: 0;
            }
            .cmk-print-page {
              page-break-after: always;
              break-after: page;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              width: 100vw;
            }
            @page {
              size: 92mm 130mm;
              margin: 0;
            }
          }
        `,
          }}
        />
        <div className="cmk-print-page">
          <IdCardFront data={data} />
        </div>
        <div className="cmk-print-page">
          <IdCardBack data={data} />
        </div>
      </div>
    </div>
  );
};
