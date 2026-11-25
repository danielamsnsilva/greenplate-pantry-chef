import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Move } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ajustarCaixa, type AcaoCaixa, type CaixaIA } from '../caixas';

const CANTOS = [
  { acao: 'nw', nome: 'superior esquerdo', classe: '-left-4 -top-4 cursor-nwse-resize' },
  { acao: 'ne', nome: 'superior direito', classe: '-right-4 -top-4 cursor-nesw-resize' },
  { acao: 'sw', nome: 'inferior esquerdo', classe: '-left-4 -bottom-4 cursor-nesw-resize' },
  { acao: 'se', nome: 'inferior direito', classe: '-right-4 -bottom-4 cursor-nwse-resize' },
] as const;

interface Props {
  imagem: string;
  caixas: CaixaIA[];
  rotulo?: string;
  confirmada: boolean;
  ativa: number;
  onAtivar: (indice: number) => void;
  onAlterar: (caixas: CaixaIA[]) => void;
}

export function SelecaoFotografia({ imagem, caixas, rotulo, confirmada, ativa, onAtivar, onAlterar }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const fotoRef = useRef<HTMLDivElement>(null);
  const gesto = useRef<{ pointerId: number; indice: number; acao: AcaoCaixa; caixa: CaixaIA; x: number; y: number; largura: number; altura: number } | null>(null);
  const [proporcao, setProporcao] = useState(0.75);
  const [dimensoes, setDimensoes] = useState({ largura: 1, altura: 1 });

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setDimensoes({ largura: entry.contentRect.width, altura: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const iniciar = (e: PointerEvent<HTMLButtonElement>, indice: number, acao: AcaoCaixa) => {
    if (e.button !== 0) return;
    const caixa = caixas[indice];
    const rect = fotoRef.current?.getBoundingClientRect();
    if (!caixa || !rect?.width || !rect.height) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onAtivar(indice);
    gesto.current = { pointerId: e.pointerId, indice, acao, caixa, x: e.clientX, y: e.clientY, largura: rect.width, altura: rect.height };
  };

  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    const g = gesto.current;
    if (!g || e.pointerId !== g.pointerId) return;
    const nova = ajustarCaixa(g.caixa, g.acao, (e.clientX - g.x) / g.largura * 100, (e.clientY - g.y) / g.altura * 100);
    onAlterar(caixas.map((c, i) => i === g.indice ? nova : c));
  };

  const terminar = () => { gesto.current = null; };
  const teclado = (e: KeyboardEvent<HTMLButtonElement>, indice: number, acao: AcaoCaixa) => {
    const c = caixas[indice];
    if (!c || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const passo = e.shiftKey ? 5 : 1;
    const dx = e.key === 'ArrowLeft' ? -passo : e.key === 'ArrowRight' ? passo : 0;
    const dy = e.key === 'ArrowUp' ? -passo : e.key === 'ArrowDown' ? passo : 0;
    onAtivar(indice);
    onAlterar(caixas.map((box, i) => i === indice ? ajustarCaixa(c, acao, dx, dy) : box));
  };
  const largura = Math.max(1, Math.min(dimensoes.largura, dimensoes.altura * proporcao));

  return (
    <div className="h-full w-full p-4">
      <div ref={areaRef} className="flex h-full w-full items-center justify-center">
        <div ref={fotoRef} className="relative shrink-0" style={{ width: largura, aspectRatio: proporcao }}>
          <img src={imagem} alt="Foto analisada pela IA" draggable={false}
            onLoad={e => setProporcao(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 0.75)}
            className="absolute inset-0 h-full w-full select-none" />
          {caixas.map((c, i) => (
            <div key={i} data-selection-box={i} data-active={ativa === i}
              className={`absolute rounded-sm border-2 ${confirmada ? 'border-botanical bg-botanical/10' : 'border-caution bg-caution/10 border-dashed'} ${ativa === i ? 'z-20' : 'z-10'}`}
              style={{ top: `${c.y0}%`, left: `${c.x0}%`, width: `${c.x1 - c.x0}%`, height: `${c.y1 - c.y0}%` }}>
              <Button type="button" variant="ghost" title={`Mover seleção ${i + 1}`}
                aria-label={`Mover seleção ${i + 1}`} onPointerDown={e => iniciar(e, i, 'mover')}
                onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar} onLostPointerCapture={terminar}
                onKeyDown={e => teclado(e, i, 'mover')}
                className="absolute inset-0 h-full w-full touch-none cursor-move rounded-none p-0 text-photo-foreground hover:bg-botanical/10 focus-visible:ring-photo-foreground">
                <Move className="size-5 rounded-sm bg-photo-backdrop/70 p-0.5" />
              </Button>
              <span className={`pointer-events-none absolute left-1 right-1 top-1 rounded-sm px-1 py-0.5 text-[10px] font-semibold leading-tight break-words text-photo-foreground ${confirmada ? 'bg-botanical' : 'bg-caution'}`}>
                {confirmada && rotulo ? rotulo : c.nome || `Seleção ${i + 1}`}
              </span>
              {CANTOS.map(canto => (
                <Button key={canto.acao} type="button" variant="ghost"
                  aria-label={`Ajustar canto ${canto.nome} da seleção ${i + 1}`}
                  title={`Ajustar canto ${canto.nome}`}
                  onPointerDown={e => iniciar(e, i, canto.acao)} onPointerMove={mover}
                  onPointerUp={terminar} onPointerCancel={terminar} onLostPointerCapture={terminar}
                  onKeyDown={e => teclado(e, i, canto.acao)}
                  className={`absolute size-8 touch-none rounded-none p-0 hover:bg-transparent focus-visible:ring-photo-foreground ${canto.classe}`}>
                  <span className="size-3 rounded-full border-2 border-photo-foreground bg-botanical" />
                </Button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}