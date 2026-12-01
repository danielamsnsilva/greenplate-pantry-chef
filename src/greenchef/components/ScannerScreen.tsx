import React, { useState, useEffect, useRef } from 'react';
import { Camera, Zap, RefreshCw, CheckCircle2, AlertTriangle, Sparkles, ChevronDown, ChevronUp, Image as ImageIcon, Crosshair, AlertCircle, Layers, ImagePlus } from 'lucide-react';
import { PlantType } from '../types';
import { sound } from '../utils/audio';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SelecaoFotografia } from './SelecaoFotografia';
import { normalizarCaixa, selecaoAlterada, type CaixaIA } from '../caixas';

export type { CaixaIA } from '../caixas';
export type ResultadoIA = { erro: string | null; caixas: CaixaIA[]; rotulo?: string; confianca?: number; continuar?: () => void };

/** Máximo de fotografias da mesma planta enviadas numa identificação (principal + 2 adicionais). */
const MAX_FOTOS = 3;

/** Converte qualquer imagem (URL ou data URL) num JPEG reduzido para enviar à IA. */

export async function prepararImagem(src: string, max = 1280, qualidade = 0.9): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const escala = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const contexto = c.getContext('2d');
  if (!contexto) throw new Error('Não foi possível preparar a fotografia.');
  contexto.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', qualidade);
}

async function recortarImagem(src: string, caixa: CaixaIA): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const c = normalizarCaixa(caixa);
  const largura = (c.x1 - c.x0) / 100 * img.naturalWidth;
  const altura = (c.y1 - c.y0) / 100 * img.naturalHeight;
  const escala = Math.min(1, 1280 / Math.max(largura, altura));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(largura * escala));
  canvas.height = Math.max(1, Math.round(altura * escala));
  const contexto = canvas.getContext('2d');
  if (!contexto) throw new Error('Não foi possível recortar a fotografia.');
  contexto.drawImage(img, c.x0 / 100 * img.naturalWidth, c.y0 / 100 * img.naturalHeight, largura, altura, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.9);
}

interface ScannerScreenProps {
  onSelectPlant: (plantType: PlantType) => void;
  /** Recebe as fotografias já preparadas (JPEG); a primeira é a principal. */
  onIdentificar: (fotos: string[]) => Promise<ResultadoIA>;
  outdoorMode: boolean;
}

export const ScannerScreen: React.FC<ScannerScreenProps> = ({
  onSelectPlant,
  onIdentificar,
  outdoorMode
}) => {
  const [iaEmCurso, setIaEmCurso] = useState(false);
  const [resultadoIA, setResultadoIA] = useState<ResultadoIA | null>(null);
  const [caixasEditadas, setCaixasEditadas] = useState<CaixaIA[]>([]);
  const [caixaAtiva, setCaixaAtiva] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState('A iniciar calibração ótica...');
  const [showSimulationModal, setShowSimulationModal] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [cameraShutterEffect, setCameraShutterEffect] = useState(false);
  const [showQuickTesting, setShowQuickTesting] = useState(false);
  const [previewImage, setPreviewImage] = useState<string>(
    '/images/dente_de_leao_plant_1793310576315.jpg'
  );
  
  // Ambiguity state when two plants are detected in frame
  const [isAmbiguous, setIsAmbiguous] = useState(false);
  const [selectedBox, setSelectedBox] = useState<'PLANT_A' | 'PLANT_B' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const extraInputRef = useRef<HTMLInputElement>(null);
  const extraCameraInputRef = useRef<HTMLInputElement>(null);
  // Fotografias adicionais da mesma planta (qualquer parte ou ângulo); a principal é sempre previewImage.
  const [fotosExtra, setFotosExtra] = useState<string[]>([]);
  const alterada = resultadoIA ? selecaoAlterada(resultadoIA.caixas.map(normalizarCaixa), caixasEditadas) : false;
  // Só faz sentido pedir outra foto quando a identificação correu mas ficou abaixo do limiar
  // (há confiança devolvida), não em erros de configuração ou de rede.
  const podeAdicionarFoto = !!resultadoIA?.erro && resultadoIA.confianca !== undefined && !alterada && !iaEmCurso && 1 + fotosExtra.length < MAX_FOTOS;

  const reanalisarSelecao = async () => {
    const caixa = caixasEditadas[caixaAtiva];
    if (!caixa) return;
    try {
      // A seleção substitui só a fotografia principal; as fotos adicionais mantêm-se.
      await analisarComIA(await recortarImagem(previewImage, caixa), fotosExtra);
    } catch {
      toast.error('Não foi possível recortar a seleção. A fotografia foi mantida.');
    }
  };

  // A foto adicional pode ser tirada no momento (câmara) ou escolhida da galeria.
  const adicionarFoto = (origem: 'camara' | 'galeria') => {
    sound.playTap();
    (origem === 'camara' ? extraCameraInputRef : extraInputRef).current?.click();
  };

  const handleFotoExtra = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const novas = [...fotosExtra, reader.result].slice(0, MAX_FOTOS - 1);
      setFotosExtra(novas);
      sound.playShutter();
      void analisarComIA(previewImage, novas);
    };
    reader.onerror = () => toast.error('Não foi possível abrir a fotografia adicional.');
    reader.readAsDataURL(file);
  };

  const novaFoto = () => {
    setResultadoIA(null);
    setFotosExtra([]);
  };

  // Analysis steps simulation
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isAnalyzing) {
      if (analysisProgress < 30) {
        setAnalysisStage('A analisar nervuras e formato da folha...');
        timer = setTimeout(() => setAnalysisProgress(prev => prev + 15), 350);
      } else if (analysisProgress < 65) {
        setAnalysisStage('A cruzar dados com catálogo toxicológico...');
        timer = setTimeout(() => setAnalysisProgress(prev => prev + 20), 450);
      } else if (analysisProgress < 95) {
        setAnalysisStage('A validar inflorescência e margem foliar...');
        timer = setTimeout(() => setAnalysisProgress(prev => prev + 15), 400);
      } else if (iaEmCurso) {
        setAnalysisStage('A consultar a IA botânica...');
      } else {
        setAnalysisStage('Identificação botânica concluída!');
        timer = setTimeout(() => {
          setIsAnalyzing(false);
          setShowSimulationModal(true);
        }, 500);
      }
    }
    return () => clearTimeout(timer);
  }, [isAnalyzing, analysisProgress, iaEmCurso]);

  // Abre a câmara do dispositivo (traseira no telemóvel; no computador abre o seletor de ficheiros).
  // Nunca analisa a imagem de exemplo do visor: só uma fotografia tirada ou escolhida pelo utilizador.
  const handleCapture = () => {
    sound.playTap();
    cameraInputRef.current?.click();
  };

  const analisarComIA = async (src: string, extras: string[]) => {
    setPreviewImage(src);
    setIaEmCurso(true);
    setIsAnalyzing(true);
    setAnalysisProgress(10);
    setResultadoIA(null);
    let res: ResultadoIA;
    try {
      const fotos = await Promise.all([src, ...extras].map((f) => prepararImagem(f)));
      res = await onIdentificar(fotos);
    } catch {
      res = { erro: 'Não foi possível ler a imagem. Use uma foto JPEG ou PNG.', caixas: [] };
    }
    setIaEmCurso(false);
    setIsAnalyzing(false);
    // Sem caixas devolvidas, a seleção inicial passa a ser a referência; caso contrário a UI
    // considerava-a "alterada" e escondia a mensagem de erro.
    const caixasIniciais = res.caixas.length ? res.caixas.map(normalizarCaixa) : [{ nome: 'Seleção', x0: 10, y0: 10, x1: 90, y1: 90 }];
    setResultadoIA({ ...res, caixas: caixasIniciais });
    setCaixasEditadas(caixasIniciais);
    setCaixaAtiva(0);
    const erro = res.erro;
    if (!erro) sound.playSuccess();
    if (erro) {
      sound.playDanger();
      toast.error(erro);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewImage(reader.result);
        sound.playShutter();
        setCameraShutterEffect(true);
        setTimeout(() => setCameraShutterEffect(false), 200);
        setFotosExtra([]);
        void analisarComIA(reader.result, []);
      }
    };
    reader.onerror = () => toast.error('Não foi possível abrir a imagem da galeria.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleChooseSimulation = (type: PlantType | 'AMBIGUOUS_PLANTS') => {
    sound.playTap();
    if (type === 'AMBIGUOUS_PLANTS') {
      sound.playDanger();
      setIsAmbiguous(true);
      setShowSimulationModal(false);
      return;
    }

    setIsAmbiguous(false);
    if (type === 'SAFE_DANDELION') {
      sound.playSuccess();
    } else {
      sound.playDanger();
    }
    onSelectPlant(type);
  };

  const handleRecapture = () => {
    sound.playShutter();
    setCameraShutterEffect(true);
    setTimeout(() => setCameraShutterEffect(false), 150);
    setIsAmbiguous(false);
    setSelectedBox(null);
  };

  const handleSelectBox = (box: 'PLANT_A' | 'PLANT_B') => {
    sound.playTap();
    setSelectedBox(box);
    setTimeout(() => {
      if (box === 'PLANT_A') {
        sound.playSuccess();
        onSelectPlant('SAFE_DANDELION');
      } else {
        sound.playDanger();
        onSelectPlant('TOXIC_HEMLOCK');
      }
      setIsAmbiguous(false);
    }, 250);
  };

  return (
    <div className="relative w-full max-w-md mx-auto flex flex-col flex-1 pb-4 px-3 sm:px-4">
      {/* Top Section */}
      <div className="mb-3 px-1">
        <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-emerald-800 uppercase block mb-1">
          IDENTIFICAÇÃO SEGURA
        </span>
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
            O que encontrou hoje?
          </h2>
          <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-semibold shrink-0 transition-colors ${
            isAmbiguous
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-emerald-50 border-emerald-200/60 text-emerald-800'
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              isAmbiguous ? 'bg-amber-500 animate-ping' : 'bg-emerald-500 animate-pulse'
            }`} />
            <span>{isAmbiguous ? 'Ambiguidade' : 'Pronto'}</span>
          </div>
        </div>
      </div>

      {/* Camera Viewfinder */}
      <div className={`relative w-full aspect-3/4 rounded-3xl overflow-hidden shadow-lg border transition-all ${
        isAmbiguous
          ? 'border-amber-500 shadow-amber-500/20 shadow-xl'
          : outdoorMode
          ? 'border-emerald-600 shadow-xl'
          : 'border-slate-800 bg-slate-950'
      }`}>
        {/* Background Plant Image */}
        {resultadoIA ? (
          <div className="absolute inset-0 z-20 flex flex-col bg-photo-backdrop">
            <div className="min-h-0 flex-1">
              <SelecaoFotografia imagem={previewImage} caixas={caixasEditadas} ativa={caixaAtiva}
                onAtivar={setCaixaAtiva} onAlterar={setCaixasEditadas}
                confirmada={!resultadoIA.erro && !alterada}
                {...(resultadoIA.rotulo ? { rotulo: resultadoIA.rotulo } : {})} />
            </div>
            <div className="shrink-0 space-y-2 p-3">
              <p role="status" className="line-clamp-3 min-h-7 text-center text-[11px] leading-tight text-photo-foreground"
                title={resultadoIA.erro ?? undefined}>
                {alterada ? 'Seleção alterada · identificação por confirmar' : resultadoIA.erro || 'Identificação concluída'}
              </p>
              {fotosExtra.length > 0 && !alterada && (
                <p className="truncate text-center text-[10px] leading-tight text-photo-foreground/75">
                  Analisadas {1 + fotosExtra.length} fotos da mesma planta
                </p>
              )}
              {podeAdicionarFoto && (
                <div className="space-y-1">
                  <p className="text-center text-[10px] leading-tight text-photo-foreground/75">
                    Adicionar outra foto da mesma planta ({1 + fotosExtra.length}/{MAX_FOTOS})
                  </p>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" className="flex-1"
                      onClick={() => adicionarFoto('camara')} title="Tira agora outra fotografia da mesma planta e volta a analisar">
                      <Camera /> Tirar foto
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="flex-1"
                      onClick={() => adicionarFoto('galeria')} title="Escolhe da galeria outra fotografia da mesma planta e volta a analisar">
                      <ImagePlus /> Galeria
                    </Button>
                  </div>
                </div>
              )}
              <input ref={extraInputRef} type="file" accept="image/*" className="hidden" onChange={handleFotoExtra}
                aria-label="Foto adicional da galeria" />
              <input ref={extraCameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFotoExtra}
                aria-label="Foto adicional da câmara" />
              <Button type="button" variant="outline" size="sm" className="w-full whitespace-normal"
                onClick={() => void reanalisarSelecao()}
                disabled={iaEmCurso || !caixasEditadas[caixaAtiva] || (!alterada && !resultadoIA.erro)}
                title="Reanalisar a área selecionada — utiliza IA">
                <RefreshCw /> Reanalisar seleção
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" className="flex-1" onClick={novaFoto}>
                  Nova foto
                </Button>
                {resultadoIA.continuar && (
                  <Button type="button" size="sm" disabled={alterada || iaEmCurso}
                    onClick={() => { if (!alterada) resultadoIA.continuar?.(); }}
                    className="flex-1 bg-botanical text-photo-foreground hover:bg-botanical/90">
                    Continuar
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : null}
        <img
          src={previewImage}
          alt="Vista da planta silvestre para identificação"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover select-none filter contrast-105"
        />

        {/* Daylight / Camera overlay scrim */}
        <div className={`absolute inset-0 ${
          flashOn ? 'bg-amber-100/30' : isAmbiguous ? 'bg-slate-950/30' : 'bg-slate-950/20'
        } transition-colors pointer-events-none`} />

        {/* Shutter White Flash animation */}
        {cameraShutterEffect && (
          <div className="absolute inset-0 bg-white z-30 opacity-90 transition-opacity duration-150" />
        )}

        {/* Viewfinder Top Badges */}
        <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between pointer-events-none">
          <div className={`px-2.5 py-1 rounded-full text-[11px] font-medium shadow-xs backdrop-blur-md ${
            isAmbiguous ? 'bg-amber-600 text-white font-semibold' : 'bg-black/45 text-white'
          }`}>
            {isAmbiguous ? '2 Espécimes Detetados' : 'Boa luz'}
          </div>
          <div className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white/90 shadow-xs">
            <Crosshair className="w-4 h-4" />
          </div>
        </div>

        {/* Standard Framing Corners & Target (Hidden when Ambiguity Mode is Active) */}
        {!isAmbiguous && (
          <div className="absolute inset-6 pointer-events-none flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div className="w-9 h-9 border-t-2 border-l-2 border-white/90 rounded-tl-2xl shadow-xs" />
              <div className="w-9 h-9 border-t-2 border-r-2 border-white/90 rounded-tr-2xl shadow-xs" />
            </div>

            <div className="relative mx-auto my-auto w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
              <div className="absolute inset-0 border border-white/35 rounded-full" />
              {isAnalyzing && (
                <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-bounce" />
              )}
            </div>

            <div className="flex justify-between items-end">
              <div className="w-9 h-9 border-b-2 border-l-2 border-white/90 rounded-bl-2xl shadow-xs" />
              <div className="w-9 h-9 border-b-2 border-r-2 border-white/90 rounded-br-2xl shadow-xs" />
            </div>
          </div>
        )}

        {/* Standard Viewfinder Bottom Guide (when not in ambiguity mode) */}
        {!isAmbiguous && (
          <div className="absolute bottom-3 inset-x-0 text-center pointer-events-none z-10 px-4">
            <span className="text-xs font-medium text-white/95 drop-shadow-md">
              Centre a planta dentro da moldura
            </span>
          </div>
        )}

        {/* ============================================================== */}
        {/* AMBIGUITY MODE: 2 BOUNDING BOXES & INTERACTIVE OVERLAY        */}
        {/* ============================================================== */}
        {isAmbiguous && (
          <div className="absolute inset-0 z-20 p-4 flex flex-col justify-between">
            {/* Plant A Bounding Box (Upper Left quadrant) */}
            <div
              onClick={() => handleSelectBox('PLANT_A')}
              className={`absolute top-[14%] left-[8%] w-[48%] h-[38%] rounded-2xl border-2 transition-all cursor-pointer group active:scale-95 ${
                selectedBox === 'PLANT_A'
                  ? 'border-emerald-400 bg-emerald-500/30 shadow-lg shadow-emerald-500/50 scale-102'
                  : 'border-emerald-400/90 bg-emerald-500/15 hover:bg-emerald-500/25 shadow-md shadow-emerald-500/20'
              }`}
            >
              {/* Corner accents */}
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-white" />
              <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-white" />
              <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-white" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-white" />

              {/* Plant A Identification Label */}
              <div className="absolute -top-6 left-1 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Planta A · Dente-de-Leão</span>
              </div>
              
              <div className="absolute bottom-1.5 inset-x-1.5 text-center">
                <span className="text-[9px] font-medium bg-black/60 text-white/90 px-1.5 py-0.5 rounded-full inline-block backdrop-blur-xs">
                  Toque para isolar
                </span>
              </div>
            </div>

            {/* Plant B Bounding Box (Lower Right quadrant) */}
            <div
              onClick={() => handleSelectBox('PLANT_B')}
              className={`absolute bottom-[20%] right-[8%] w-[46%] h-[36%] rounded-2xl border-2 border-dashed transition-all cursor-pointer group active:scale-95 ${
                selectedBox === 'PLANT_B'
                  ? 'border-amber-400 bg-amber-500/30 shadow-lg shadow-amber-500/50 scale-102'
                  : 'border-amber-400/90 bg-amber-500/15 hover:bg-amber-500/25 shadow-md shadow-amber-500/20'
              }`}
            >
              {/* Corner accents */}
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-amber-300" />
              <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-amber-300" />
              <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-amber-300" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-amber-300" />

              {/* Plant B Identification Label */}
              <div className="absolute -top-6 left-1 bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                <span>Planta B · Não identificada</span>
              </div>

              <div className="absolute bottom-1.5 inset-x-1.5 text-center">
                <span className="text-[9px] font-medium bg-black/60 text-white/90 px-1.5 py-0.5 rounded-full inline-block backdrop-blur-xs">
                  Toque para isolar
                </span>
              </div>
            </div>

            {/* Bottom In-Viewfinder Alert Banner */}
            <div className="mt-auto p-2.5 rounded-2xl bg-black/80 backdrop-blur-md border border-amber-400/60 text-white flex items-center gap-2.5 shadow-xl animate-in slide-in-from-bottom-2 duration-200">
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-amber-300 block leading-tight">
                  Duas plantas detetadas na foto
                </span>
                <p className="text-[10px] text-slate-200 leading-tight mt-0.5">
                  Recapturar a imagem para centrar apenas uma espécie ou toque numa caixa.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Analyzing Overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 z-30 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-white text-center">
            <div className="w-14 h-14 mb-3 flex items-center justify-center">
              <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin" />
            </div>
            <h3 className="text-base font-bold mb-1 tracking-tight">
              A analisar espécie...
            </h3>
            <p className="text-xs text-slate-300 mb-4 h-5">
              {analysisStage}
            </p>

            <div className="w-full max-w-xs bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300 ease-out"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-400 mt-2 font-mono tabular-nums">
              {analysisProgress}% concluído
            </span>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* SHUTTER / ACTION CONTROLS                                      */}
      {/* ============================================================== */}
      {isAmbiguous ? (
        /* Action when Ambiguity is active: Primary Recapture Button */
        <div className="mt-4 flex flex-col items-center w-full animate-in fade-in duration-200">
          <button
            onClick={handleRecapture}
            className="w-full h-13 rounded-2xl bg-slate-900 hover:bg-black text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm active:scale-98 transition-all cursor-pointer"
          >
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>Recapturar fotografia</span>
          </button>

          <p className="mt-2 text-center text-xs text-slate-500">
            Centre apenas uma planta para validação botânica segura.
          </p>
        </div>
      ) : !resultadoIA && (
        /* Standard Dock Controls: Gallery, Camera Shutter, Flash */
        <div className="mt-4 flex items-center justify-center gap-6">
          {/* Gallery Upload Button */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isAnalyzing}
              title="Carregar foto da galeria"
              aria-label="Carregar foto da galeria"
              className="w-12 h-12 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center border border-slate-200 shadow-xs active:scale-95 transition-all"
            >
              <ImageIcon className="w-5 h-5 text-slate-700" />
            </button>
            <span className="text-[10px] font-medium text-slate-500">Galeria</span>
          </div>

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
          />
          {/* Câmara: capture="environment" abre diretamente a câmara traseira no telemóvel */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileUpload}
          />

          {/* Main Camera Shutter Button */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={handleCapture}
              disabled={isAnalyzing}
              aria-label="Fotografar"
              className={`w-18 h-18 sm:w-20 sm:h-20 rounded-full p-1.5 flex items-center justify-center transition-transform active:scale-95 shadow-lg ${
                outdoorMode
                  ? 'border-4 border-emerald-800 bg-emerald-800 text-white'
                  : 'border-4 border-emerald-100 bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30'
              }`}
            >
              <Camera className="w-8 h-8 text-white stroke-[2.2]" />
            </button>
            <span className="text-[10px] font-semibold text-emerald-800">Fotografar</span>
          </div>

          {/* Flash Button */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={() => {
                sound.playTap();
                setFlashOn(!flashOn);
              }}
              aria-label={flashOn ? 'Desativar flash' : 'Ativar flash'}
              title={flashOn ? 'Flash ligado' : 'Flash desligado'}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all shadow-xs active:scale-95 ${
                flashOn
                  ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-amber-200/50'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
            >
              <Zap className={`w-5 h-5 ${flashOn ? 'fill-amber-500 text-amber-600' : 'text-slate-600'}`} />
            </button>
            <span className="text-[10px] font-medium text-slate-500">
              {flashOn ? 'Flash On' : 'Flash'}
            </span>
          </div>
        </div>
      )}

      {/* AI Advisory Disclaimer */}
      <p className="mt-3 text-center text-[11px] sm:text-xs text-slate-500 font-normal leading-relaxed px-4">
        A identificação por imagem não substitui aconselhamento profissional.
      </p>

      {/* Discreet MVP Testing Shortcut */}
      <div className="mt-2 w-full flex flex-col items-center">
        <button
          onClick={() => {
            sound.playTap();
            setShowQuickTesting(!showQuickTesting);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 py-1 px-2.5 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Simulações de teste (MVP)</span>
          {showQuickTesting ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>

        {showQuickTesting && (
          <div className="mt-2 w-full grid grid-cols-1 sm:grid-cols-3 gap-2 animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => handleChooseSimulation('SAFE_DANDELION')}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 hover:bg-emerald-100 active:scale-98 transition-all text-xs font-semibold"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Planta Segura</span>
            </button>

            <button
              onClick={() => handleChooseSimulation('TOXIC_HEMLOCK')}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-50 border border-red-200 text-red-900 hover:bg-red-100 active:scale-98 transition-all text-xs font-semibold"
            >
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span className="truncate">Planta Tóxica</span>
            </button>

            <button
              onClick={() => handleChooseSimulation('AMBIGUOUS_PLANTS')}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 active:scale-98 transition-all text-xs font-semibold"
            >
              <Layers className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">2 Plantas (Ambiguidade)</span>
            </button>
          </div>
        )}
      </div>

      {/* Modal after photographing or image upload */}
      {showSimulationModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="text-center mb-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Espécime Identificado!
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Para testar o motor de segurança do MVP, selecione o cenário a simular:
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={() => {
                  setShowSimulationModal(false);
                  handleChooseSimulation('SAFE_DANDELION');
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md active:scale-98 transition-all"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <CheckCircle2 className="w-5 h-5 text-emerald-200 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Simular Planta Segura</div>
                    <div className="text-[11px] text-emerald-100">Dente-de-Leão (Comestível c/ fervura)</div>
                  </div>
                </div>
                <span className="text-xs font-bold bg-emerald-700 px-2 py-0.5 rounded-md">RF02</span>
              </button>

              <button
                onClick={() => {
                  setShowSimulationModal(false);
                  handleChooseSimulation('TOXIC_HEMLOCK');
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white shadow-md active:scale-98 transition-all"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <AlertTriangle className="w-5 h-5 text-red-200 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Simular Planta Tóxica</div>
                    <div className="text-[11px] text-red-100">Cicuta (Bloqueio total de risco)</div>
                  </div>
                </div>
                <span className="text-xs font-bold bg-red-700 px-2 py-0.5 rounded-md">CA01</span>
              </button>

              <button
                onClick={() => {
                  setShowSimulationModal(false);
                  handleChooseSimulation('AMBIGUOUS_PLANTS');
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white shadow-md active:scale-98 transition-all"
              >
                <div className="flex items-center gap-2.5 text-left">
                  <Layers className="w-5 h-5 text-amber-200 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Simular Ambiguidade (2 Plantas)</div>
                    <div className="text-[11px] text-amber-100">Bounding boxes e alerta no visor</div>
                  </div>
                </div>
                <span className="text-xs font-bold bg-amber-700 px-2 py-0.5 rounded-md">Alerta</span>
              </button>
            </div>

            <button
              onClick={() => setShowSimulationModal(false)}
              className="mt-4 w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancelar e voltar à câmara
            </button>
          </div>
        </div>
      )}
    </div>
  );
};



