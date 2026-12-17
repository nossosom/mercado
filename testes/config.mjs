// O que muda de um app para outro nos testes (o resto é igual ao modelo do app BZD).
export const CONFIG = {
  app: 'mercado',
  pastas: ['.', 'financas'],
  sw: ['sw.js'], // financas/sw.js só leva ao endereço novo do Finanças e se desliga
};
