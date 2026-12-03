export const ERRO_REDE_IDENTIFICACAO =
  "Falha de rede: não foi possível analisar a fotografia. Verifique a ligação à internet e tente novamente.";
export const ERRO_REDE_CHAT =
  "Falha de rede: não foi possível contactar o Chef. Verifique a ligação à internet e envie a mensagem novamente.";

/**
 * Indica se o pedido falhou por falta de ligação, e não por um erro devolvido pelo servidor.
 * O fetch lança um TypeError cujo texto depende do browser (Chrome, Firefox e Safari).
 */
export function eFalhaDeRede(erro: unknown): boolean {
  return (
    erro instanceof TypeError &&
    /failed to fetch|network ?error|load failed|network connection was lost|appears to be offline/i.test(
      erro.message,
    )
  );
}
