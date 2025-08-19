import { UserIntent, PSDAnalysis } from './AIService';

export class PromptTemplates {
  
  static getCampaignContext(campaign: UserIntent['campaign']): string {
    const contexts = {
      vendas: {
        objective: 'Maximizar conversão e vendas',
        focus: 'CTAs fortes, urgência, benefícios claros, social proof',
        colors: 'Vermelho, laranja, verde (ação), contraste alto',
        language: 'Verbos de ação, números, prazos limitados',
        examples: '"COMPRE AGORA", "ÚLTIMAS UNIDADES", "50% OFF"'
      },
      awareness: {
        objective: 'Aumentar reconhecimento da marca',
        focus: 'Consistência visual, valores da marca, memorabilidade',
        colors: 'Cores da marca, paleta premium, harmonia',
        language: 'Storytelling, valores, propósito, qualidade',
        examples: '"Conheça nossa história", "Qualidade Premium", "Tradição"'
      },
      evento: {
        objective: 'Gerar excitement e participação',
        focus: 'Datas, localização, energia, FOMO',
        colors: 'Vibrantes, energéticas, festivas',
        language: 'Convites, datas, experiência única',
        examples: '"NÃO PERCA!", "Evento imperdível", "Garante sua vaga"'
      }
    };

    return JSON.stringify(contexts[campaign], null, 2);
  }

  static getAudienceProfile(audience: UserIntent['audience']): string {
    const profiles = {
      jovem: {
        age: '18-35 anos',
        characteristics: 'Digital natives, mobile-first, social media heavy',
        language: 'Informal, gírias moderadas, direto ao ponto',
        motivators: 'Novidade, tendências, experiências, valor',
        colors: 'Vibrantes, neon, gradientes, contrastes altos',
        communication: 'Visual-heavy, emoji friendly, short-form content'
      },
      executivo: {
        age: '30-50 anos',
        characteristics: 'Profissionais, time-conscious, result-oriented',
        language: 'Formal mas acessível, foco em ROI e eficiência',
        motivators: 'Produtividade, status, qualidade, confiabilidade',
        colors: 'Azul, cinza, branco, cores corporativas',
        communication: 'Data-driven, bullet points, benefícios claros'
      },
      familia: {
        age: '25-45 anos',
        characteristics: 'Responsáveis, price-conscious, safety-focused',
        language: 'Caloroso, inclusivo, foco em benefícios familiares',
        motivators: 'Segurança, economia, qualidade de vida, praticidade',
        colors: 'Azul, verde, cores acolhedoras e confiáveis',
        communication: 'Benefícios para toda família, valor a longo prazo'
      }
    };

    return JSON.stringify(profiles[audience], null, 2);
  }

  static getToneGuidelines(tone: UserIntent['tone']): string {
    const guidelines = {
      urgencia: {
        language: 'Verbos imperativos, palavras de ação, prazos',
        structure: 'Frases curtas, pontos de exclamação, ALL CAPS moderado',
        colors: 'Vermelho, laranja, amarelo (atenção)',
        words: ['AGORA', 'RÁPIDO', 'ÚLTIMAS', 'HOJE', 'APROVEITE', 'GARANTA'],
        avoid: 'Hesitação, talvez, futuramente, considerando',
        examples: '"ÚLTIMOS DIAS!", "APROVEITE AGORA!", "GARANTA JÁ!"'
      },
      elegancia: {
        language: 'Sofisticado, refinado, qualidade premium',
        structure: 'Frases bem construídas, evitar gírias',
        colors: 'Preto, branco, dourado, prata, cores premium',
        words: ['EXCLUSIVO', 'PREMIUM', 'ELEGANTE', 'SOFISTICADO', 'LUXO'],
        avoid: 'Linguagem muito casual, cores muito vibrantes',
        examples: '"Elegância Atemporal", "Qualidade Premium", "Exclusividade"'
      },
      divertido: {
        language: 'Casual, descontraído, amigável',
        structure: 'Tom conversacional, emoji friendly',
        colors: 'Cores alegres, vibrantes, gradientes',
        words: ['INCRÍVEL', 'FANTÁSTICO', 'DIVERSÃO', 'ALEGRIA', 'ENERGIA'],
        avoid: 'Muito formal, cores muito sérias',
        examples: '"Diversão Garantida!", "Alegria em Cada Momento", "Energia Total!"'
      }
    };

    return JSON.stringify(guidelines[tone], null, 2);
  }

  static getColorPsychology(): string {
    return `
PSICOLOGIA DAS CORES EM MARKETING:

CONVERSÃO (Vendas):
- Vermelho: Urgência, ação imediata, paixão (CTAs)
- Laranja: Energia, enthusiasm, call-to-action
- Verde: Segurança, dinheiro, "go", sucesso
- Azul: Confiança, segurança, profissionalismo

EMOÇÕES:
- Amarelo: Otimismo, atenção, felicidade (com moderação)
- Rosa: Feminino, carinho, suavidade
- Roxo: Luxo, criatividade, premium
- Preto: Elegância, sofisticação, premium

CONTRASTE E LEGIBILIDADE:
- Alto contraste para CTAs importantes
- Branco/preto para máxima legibilidade
- Cores complementares para destacar elementos
- Evitar combinações problemáticas (vermelho/verde para daltônicos)

RGB RECOMENDADOS:
- Vermelho CTA: {r: 255, g: 59, b: 48}
- Verde Sucesso: {r: 52, g: 199, b: 89}
- Azul Confiança: {r: 0, g: 122, b: 255}
- Laranja Energia: {r: 255, g: 149, b: 0}
`;
  }

  static getTextOptimizationTips(): string {
    return `
OTIMIZAÇÃO DE TEXTOS PARA CONVERSÃO:

HEADLINES:
- Máximo 8-12 palavras
- Benefício claro na primeira frase
- Números específicos quando possível
- Poder das palavras: VOCÊ, GRÁTIS, NOVO, GARANTIDO

CALL-TO-ACTION:
- Verbos de ação: COMPRE, GARANTA, BAIXE, DESCUBRA
- Primeira pessoa: "QUERO COMPRAR", "QUERO SABER MAIS"
- Urgência: "AGORA", "HOJE", "ÚLTIMAS UNIDADES"
- Benefício: "ECONOMIZE 50%", "GANHE ACESSO VITALÍCIO"

COPYWRITING EFICAZ:
- Foco no benefício, não na característica
- Social proof: "Mais de 10.000 clientes"
- Escassez: "Apenas 3 unidades restantes"
- Risco zero: "Garantia de 30 dias"

HIERARQUIA VISUAL:
1. Headline (maior, mais destaque)
2. Subheadline (contexto, benefício)
3. Preço/Oferta (destaque visual forte)
4. CTA (botão, cor contrastante)
5. Informações secundárias (menor)
`;
  }

  static buildCompletePrompt(psdAnalysis: PSDAnalysis, userIntent: UserIntent): string {
    return `
ESPECIALISTA EM MARKETING VISUAL - GERAÇÃO DE VARIAÇÕES PSD

${this.getCampaignContext(userIntent.campaign)}

PERFIL DO PÚBLICO-ALVO:
${this.getAudienceProfile(userIntent.audience)}

DIRETRIZES DE TOM:
${this.getToneGuidelines(userIntent.tone)}

${this.getColorPsychology()}

${this.getTextOptimizationTips()}

ANÁLISE DO PSD ORIGINAL:
${JSON.stringify(psdAnalysis, null, 2)}

TAREFA: Crie ${userIntent.variations} variações estratégicas otimizadas para ${userIntent.campaign}.

ESTRATÉGIA DE VARIAÇÃO:
1. ALTA PERFORMANCE (${Math.ceil(userIntent.variations * 0.4)} variações): Score 85-100
   - Otimizações baseadas em melhores práticas
   - Cores de alta conversão
   - CTAs otimizados
   - Hierarquia visual clara

2. PERFORMANCE MÉDIA (${Math.ceil(userIntent.variations * 0.4)} variações): Score 70-84
   - Variações balanceadas
   - Teste de diferentes abordagens
   - Manutenção de brand safety

3. EXPERIMENTAIS (${Math.floor(userIntent.variations * 0.2)} variações): Score 60-69
   - Abordagens criativas
   - Teste de hipóteses
   - Inovação controlada

FORMATO DE RESPOSTA OBRIGATÓRIO (JSON):
{
  "variations": [
    {
      "variationId": 1,
      "changes": {
        "layer_id": {
          "text/text": "texto otimizado segundo as diretrizes",
          "fill/color/value": {"r": 255, "g": 0, "b": 0, "a": 1}
        }
      },
      "confidenceScore": 95,
      "reasoning": "Aplicada psicologia das cores vermelhas para urgência + CTA otimizado para público jovem",
      "category": "high_performance"
    }
  ]
}

REGRAS IMPORTANTES:
- SEMPRE retorne JSON válido
- Use APENAS propriedades CE.SDK válidas
- Varie elementos estrategicamente, não aleatoriamente  
- Mantenha coerência com o brand
- Foque em elementos que impactam conversão
- Justifique cada variação com reasoning claro

Gere as variações agora!
`;
  }
}

export default PromptTemplates;