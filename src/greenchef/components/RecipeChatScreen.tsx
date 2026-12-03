import React, { useState, useRef, useEffect } from 'react';
import { RecipeData, ChatMessage, PlantData } from '../types';
import { perguntasSugeridas } from '../perguntas';
import { MAX_MENSAGEM_CHAT } from '../regras';
import { eFalhaDeRede, ERRO_REDE_CHAT } from '../rede';
import {
  Clock,
  Flame,
  ChefHat,
  Send,
  AlertTriangle,
  RotateCcw,
  Bot,
  User,
  Users,
  Check,
  Sparkles
} from 'lucide-react';
import { sound } from '../utils/audio';

interface RecipeChatScreenProps {
  recipe: RecipeData;
  /** Planta identificada, para adaptar as perguntas sugeridas. */
  plant: PlantData;
  onUpdateRecipe: (updated: RecipeData) => void;
  /** Envia só a nova mensagem: o servidor junta a conversa guardada (MensagemChat) e devolve as mensagens gravadas. */
  onPerguntar?: (mensagem: string) => Promise<{ resposta: string; alertaSeguranca: boolean; receita: RecipeData | null; respostaChef?: ChatMessage }>;
  /** Conversa já guardada desta receita, quando é reaberta. */
  mensagensGuardadas?: ChatMessage[];
  onResetAll: () => void;
  outdoorMode: boolean;
}

export const RecipeChatScreen: React.FC<RecipeChatScreenProps> = ({
  recipe,
  plant,
  onUpdateRecipe,
  onPerguntar,
  mensagensGuardadas = [],
  onResetAll,
  outdoorMode
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'chef',
      text: `Olá! Sou o seu Chef Botânico. Concebi esta receita com a planta colhida e os ingredientes da sua despensa.${recipe.steps[0]?.isCriticalSafety ? ' Lembre-se: cumpra sempre a regra térmica indicada no primeiro passo!' : ''} Tem alguma dúvida ou pretende substituir algum ingrediente?`,
      timestamp: 'Agora'
    },
    ...mensagensGuardadas,
  ]);

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [substitutionNotice, setSubstitutionNotice] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat to bottom when messages update
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const enviar = async (texto: string) => {
    sound.playTap();
    const userMsg: ChatMessage = { id: Date.now().toString(), sender: 'user', text: texto, timestamp: 'Agora' };
    setMessages(prev => [...prev, userMsg]);
    if (!onPerguntar) return;
    setIsTyping(true);
    try {
      const r = await onPerguntar(texto);
      if (r.receita) {
        onUpdateRecipe(r.receita);
        setSubstitutionNotice('Receita atualizada pelo Chef.');
      }
      r.alertaSeguranca ? sound.playDanger() : sound.playSuccess();
      setMessages(prev => [...prev, r.respostaChef ?? {
        id: (Date.now() + 1).toString(), sender: 'chef', text: r.resposta, timestamp: 'Agora',
        ...(r.alertaSeguranca ? { type: 'safety_override' as const, isSafetyAlert: true } : {}),
      }]);
    } catch (e) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(), sender: 'chef', timestamp: 'Agora',
        text: eFalhaDeRede(e) ? ERRO_REDE_CHAT : e instanceof Error ? e.message : 'Não consegui responder agora. Tente novamente.',
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  // Perguntas rápidas adaptadas à planta identificada e aos ingredientes da receita atual.
  const sugestoes = perguntasSugeridas(plant, recipe);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isTyping) return;
    setInputText('');
    void enviar(trimmed);
  };

  return (
    <div className="w-full max-w-md mx-auto flex flex-col flex-1 pb-6 px-3 sm:px-4 animate-in fade-in duration-200">
      {/* 1. Header Section - Consistent with Screens 1, 2, 3 */}
      <div className="mb-3 px-1">
        <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-emerald-800 uppercase block mb-1">
          RECEITA & CHEF BOTÂNICO
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
          {recipe.title}
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          {recipe.subtitle}
        </p>
      </div>

      {/* 2. Recipe Card: Photo & Metadata */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden mb-4">
        {/* Hero Recipe Image */}
        <div className="relative aspect-16/10 w-full bg-slate-900">
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          {/* Subtle translucent metadata tag */}
          <div className="absolute top-3 left-3 bg-black/45 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Receita Validada</span>
          </div>
        </div>

        <div className="p-4">
          {/* Minimalist Info Bar */}
          <div className="flex items-center justify-between text-xs text-slate-600 pb-3 border-b border-slate-100">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>{recipe.cookingTime}</span>
            </span>
            <span className="text-slate-300">·</span>
            <span className="flex items-center gap-1.5 font-medium">
              <ChefHat className="w-3.5 h-3.5 text-emerald-600" />
              <span>{recipe.difficulty}</span>
            </span>
            <span className="text-slate-300">·</span>
            <span className="flex items-center gap-1.5 font-medium">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>{recipe.servings}</span>
            </span>
          </div>

          {/* Dynamic Substitution Notice */}
          {substitutionNotice && (
            <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-medium flex items-center justify-between animate-in fade-in">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{substitutionNotice}</span>
              </span>
              <button
                onClick={() => setSubstitutionNotice(null)}
                className="text-[11px] text-emerald-800 hover:text-emerald-950 ml-2 underline"
              >
                Fechar
              </button>
            </div>
          )}

          {/* Ingredients List */}
          <div className="mt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Ingredientes
            </h3>
            <ul className="space-y-1.5">
              {recipe.ingredients.map((ing) => (
                <li
                  key={ing.id}
                  className={`text-xs p-2 rounded-xl flex items-center justify-between transition-colors ${
                    ing.isSubstituted
                      ? 'bg-emerald-50 border border-emerald-300 font-semibold text-emerald-950'
                      : ing.isWild
                      ? 'bg-emerald-50/70 border border-emerald-200/60 font-semibold text-emerald-950'
                      : 'bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      ing.isSubstituted ? 'bg-emerald-600' : ing.isWild ? 'bg-emerald-600' : 'bg-slate-400'
                    }`} />
                    <span>{ing.name}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {ing.amount}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Preparation Steps */}
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
              Passos de Preparação
            </h3>
            <div className="space-y-2.5">
              {recipe.steps.map((step) => {
                if (step.isCriticalSafety) {
                  return (
                    <div
                      key={step.number}
                      className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-950"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Flame className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 block">
                            Passo 1 · Regra Térmica Obrigatória
                          </span>
                          <p className="text-xs font-bold text-amber-950 mt-0.5 leading-snug">
                            {step.instruction}
                          </p>
                          {step.detail && (
                            <p className="text-[11px] text-amber-800/90 mt-1 leading-snug">
                              {step.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={step.number} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        {step.number}
                      </span>
                      <div className="flex-1">
                        <p className="text-xs text-slate-800 font-medium leading-relaxed">
                          {step.instruction}
                        </p>
                        {step.detail && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            {step.detail}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Interactive Chef Assistant / Chat */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col flex-1 overflow-hidden">
        {/* Chat Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ChefHat className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 block leading-tight">
                Chef de Bolso
              </span>
              <span className="text-[10px] text-slate-500">
                Assistente botânico disponível
              </span>
            </div>
          </div>

          <button
            onClick={() => {
              sound.playTap();
              onResetAll();
            }}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Novo Scan</span>
          </button>
        </div>

        {/* Discreet Quick Suggestion Chips */}
        <div className="px-3 py-2 bg-slate-50/40 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
          {sugestoes.map((p) => (
            <button
              key={p.texto}
              type="button"
              disabled={isTyping}
              onClick={() => void enviar(p.texto)}
              className={`px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-medium transition-all shrink-0 active:scale-95 disabled:opacity-50 ${
                p.tipo === 'seguranca' ? 'hover:border-red-300 hover:text-red-800' : 'hover:border-emerald-300 hover:text-emerald-800'
              }`}
            >
              {p.texto}
            </button>
          ))}
        </div>

        {/* Message Feed */}
        <div
          ref={chatScrollRef}
          className="p-3.5 space-y-2.5 overflow-y-auto max-h-52 min-h-[130px] flex-1 bg-white text-xs"
        >
          {messages.map((msg) => {
            const isChef = msg.sender === 'chef';
            const isSafetyAlert = msg.isSafetyAlert;

            return (
              <div
                key={msg.id}
                className={`flex gap-2 ${isChef ? 'items-start' : 'items-end justify-end'}`}
              >
                {isChef && (
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    isSafetyAlert ? 'bg-amber-600 text-white' : 'bg-emerald-600 text-white'
                  }`}>
                    {isSafetyAlert ? <AlertTriangle className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-3 leading-relaxed ${
                    !isChef
                      ? 'bg-slate-900 text-white rounded-br-xs'
                      : isSafetyAlert
                      ? 'bg-amber-50 border border-amber-300 text-amber-950 font-medium rounded-bl-xs'
                      : 'bg-slate-100 text-slate-800 rounded-bl-xs'
                  }`}
                >
                  <p>{msg.text}</p>
                  <span className={`text-[9px] block mt-1 text-right ${
                    !isChef ? 'text-slate-400' : isSafetyAlert ? 'text-amber-700' : 'text-slate-400'
                  }`}>
                    {msg.timestamp}
                  </span>
                </div>

                {!isChef && (
                  <div className="w-6 h-6 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 mb-0.5">
                    <User className="w-3 h-3" />
                  </div>
                )}
              </div>
            );
          })}

          {isTyping && (
            <div className="flex items-center gap-2 text-slate-400 text-xs italic p-1">
              <ChefHat className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
              <span>O Chef está a responder...</span>
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        <form onSubmit={handleSendMessage} className="p-2.5 border-t border-slate-100 flex items-center gap-2 bg-slate-50/70">
          <div className="flex-1 relative">
            <input
              type="text"
              value={inputText}
              maxLength={MAX_MENSAGEM_CHAT}
              onChange={(e) => setInputText(e.target.value.slice(0, MAX_MENSAGEM_CHAT))}
              placeholder="Pergunte ao Chef ou sugira uma troca..."
              aria-label={`Mensagem para o Chef (máximo ${MAX_MENSAGEM_CHAT} caracteres)`}
              aria-describedby="contador-chat"
              className="w-full py-2 pl-3 pr-14 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 placeholder:text-slate-400"
            />
            <span
              id="contador-chat"
              aria-live="polite"
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] tabular-nums ${
                inputText.length >= MAX_MENSAGEM_CHAT ? 'text-red-700 font-bold' : 'text-slate-400'
              }`}
            >
              {inputText.length}/{MAX_MENSAGEM_CHAT}
            </span>
          </div>
          <button
            type="submit"
            disabled={!inputText.trim()}
            aria-label="Enviar mensagem"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
              inputText.trim()
                ? 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 shadow-xs cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

