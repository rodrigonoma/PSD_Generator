import OpenAI from 'openai';
import logger from '../utils/logger';

export interface UserIntent {
  campaign: 'vendas' | 'awareness' | 'evento';
  audience: 'jovem' | 'executivo' | 'familia';
  tone: 'urgencia' | 'elegancia' | 'divertido';
  variations: number;
}

export interface AIVariation {
  variationId: number;
  changes: Record<string, Record<string, any>>;
  confidenceScore: number;
  reasoning: string;
  category: 'high_performance' | 'medium_performance' | 'experimental';
}

export interface PSDAnalysis {
  metadata: {
    dimensions: { width: number; height: number };
    totalLayers: number;
    editableElements: number;
  };
  textLayers: Array<{
    id: string;
    type: string;
    content: string;
    position: { x: number; y: number };
    dimensions?: { width: number; height: number };
    bounds?: {
      left: number;
      top: number;
      right: number;
      bottom: number;
      centerX: number;
      centerY: number;
    };
    style: {
      fontSize?: number;
      fontFamily?: string;
      color?: { r: number; g: number; b: number; a: number };
      weight?: string;
    };
    context: string;
  }>;
  graphicLayers: Array<{
    id: string;
    type: string;
    color?: { r: number; g: number; b: number; a: number };
    context: string;
    width?: number;
    height?: number;
    bounds?: {
      left: number;
      top: number;
      right: number;
      bottom: number;
      centerX: number;
      centerY: number;
    };
  }>;
  layoutStructure: {
    hierarchy: string[];
    visualWeight: string;
  };
}

class AIService {
  private openai: OpenAI;
  private model: string;
  private maxTokens: number;
  private temperature: number;
  private timeout: number;

  constructor() {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your-openai-api-key-here') {
      logger.warn('OpenAI API key not configured. AI features will be disabled.');
      this.openai = null as any;
      return;
    }

    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    this.model = process.env.AI_MODEL || 'gpt-4o-mini';
    this.maxTokens = parseInt(process.env.AI_MAX_TOKENS || '2000');
    this.temperature = parseFloat(process.env.AI_TEMPERATURE || '0.5');
    this.timeout = parseInt(process.env.AI_TIMEOUT || '120000'); // Increased timeout to 2 minutes

    logger.info('AI Service initialized', {
      model: this.model,
      maxTokens: this.maxTokens,
      temperature: this.temperature,
      timeout: this.timeout
    });
  }

  async generateVariations(
    psdAnalysis: PSDAnalysis,
    userIntent: UserIntent
  ): Promise<AIVariation[]> {
    try {
      if (!this.openai) {
        throw new Error('AI service not available - OpenAI API key not configured');
      }

      logger.info('Starting AI variation generation', {
        campaign: userIntent.campaign,
        audience: userIntent.audience,
        tone: userIntent.tone,
        variations: userIntent.variations,
        textLayers: psdAnalysis.textLayers.length,
        graphicLayers: psdAnalysis.graphicLayers.length
      });

      const prompt = this.buildPrompt(psdAnalysis, userIntent);
      
      const response = await Promise.race([
        this.openai.chat.completions.create({
          model: this.model,
          messages: [
            { role: "system", content: this.getSystemPrompt() },
            { role: "user", content: prompt }
          ],
          temperature: this.temperature,
          max_tokens: this.maxTokens,
          response_format: { type: "json_object" }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('AI request timeout')), this.timeout)
        )
      ]);

      const aiResponse = response as OpenAI.Chat.Completions.ChatCompletion;
      const variations = this.parseAIResponse(aiResponse.choices[0].message.content || '{}');
      
      // Ensure we have the requested number of variations
      let finalVariations = this.ensureDiversity(variations, userIntent.variations);
      
      // If AI variations are insufficient or low quality, supplement with smart fallback
      if (finalVariations.length < userIntent.variations || 
          finalVariations.every(v => Object.keys(v.changes).length <= 2)) {
        
        logger.warn('AI results insufficient, enhancing with intelligent fallback');
        const fallbackCount = Math.max(1, userIntent.variations - finalVariations.length);
        const fallbackVariations = this.createFallbackVariations(psdAnalysis, {
          ...userIntent,
          variations: fallbackCount
        });
        
        // Adjust IDs and merge
        const adjustedFallback = fallbackVariations.map((variation, index) => ({
          ...variation,
          variationId: finalVariations.length + index + 1,
          category: 'experimental' as const,
          reasoning: `Hybrid AI+Fallback: ${variation.reasoning}`
        }));
        
        finalVariations = [...finalVariations, ...adjustedFallback];
        finalVariations = finalVariations.slice(0, userIntent.variations);
      }
      
      logger.info('AI variations generated successfully (with fallback enhancement)', {
        requested: userIntent.variations,
        generated: finalVariations.length,
        highPerformance: finalVariations.filter(v => v.category === 'high_performance').length,
        medium: finalVariations.filter(v => v.category === 'medium_performance').length,
        experimental: finalVariations.filter(v => v.category === 'experimental').length,
        hybrid: finalVariations.filter(v => v.reasoning.includes('Hybrid')).length
      });

      return finalVariations;

    } catch (error) {
      logger.error('AI variation generation failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userIntent,
        textLayersCount: psdAnalysis.textLayers.length
      });
      
      // Fallback: return manual variations
      return this.createFallbackVariations(psdAnalysis, userIntent);
    }
  }

  private getSystemPrompt(): string {
    return `
Você é um especialista em marketing visual e design gráfico com 15+ anos de experiência.
Sua especialidade é criar variações estratégicas de templates PSD para maximizar conversão.

CONTEXTO TÉCNICO:
- Você recebe propriedades extraídas via CE.SDK de arquivos PSD, incluindo posições e dimensões.
- Deve retornar modificações no mesmo formato CE.SDK.
- Propriedades válidas incluem: "text/text", "text/fontUri", "fill/color/value", "position/x", "position/y".

EXPERTISE EM MARKETING:
- Campanha "vendas": Foco em conversão, urgência, CTAs fortes, cores que convertem.
- Campanha "awareness": Foco em brand recall, elegância, consistência visual.
- Campanha "evento": Foco em excitement, datas, energia, call-to-action temporal.

SEGMENTAÇÃO DE PÚBLICO:
- "jovem" (18-35): Linguagem moderna, cores vibrantes, calls diretos.
- "executivo" (30-50): Profissional, confiável, dados, ROI.
- "familia" (25-45): Segurança, benefícios familiares, valores.

TOM DE COMUNICAÇÃO:
- "urgencia": Palavras de ação, cores chamativas, prazos limitados.
- "elegancia": Sofisticado, cores premium, linguagem refinada.
- "divertido": Descontraído, cores alegres, linguagem casual.

REGRAS CRÍTICAS:
- SEMPRE retorne JSON válido.
- Crie variações diversas mas estratégicas.
- Mantenha consistência com a marca.
- Foque em elementos que impactam conversão.
- Score as variações de 60-100 baseado em potencial de performance.
- ANÁLISE DE SOBREPOSIÇÃO: Você receberá dados de posição e dimensão. É CRÍTICO que NENHUM elemento gráfico sobreponha ou obstrua a leitura de elementos de texto. Garanta que os textos estejam sempre legíveis e em primeiro plano.
`;
  }

  private buildPrompt(psdAnalysis: PSDAnalysis, userIntent: UserIntent): string {
    // Create focused analysis for better AI understanding
    const textLayersList = psdAnalysis.textLayers.map(layer => 
      `- ${layer.id}: "${layer.content}" (${layer.context})`
    ).join('\n');
    
    const graphicLayersList = psdAnalysis.graphicLayers.map(layer => 
      `- ${layer.id}: ${layer.type} (${layer.width}x${layer.height})`
    ).join('\n');

    return `
TAREFA CRÍTICA: Gere ${userIntent.variations} variações MUITO DIFERENTES para campanha ${userIntent.campaign}, público ${userIntent.audience}, tom ${userIntent.tone}.

CAMADAS DISPONÍVEIS:
TEXTOS:
${textLayersList}

GRÁFICOS:
${graphicLayersList}

REGRAS OBRIGATÓRIAS:
1. CADA variação DEVE ter pelo menos 4 mudanças diferentes
2. OBRIGATÓRIO alterar elementos gráficos (não só texto)
3. OBRIGATÓRIO usar cores diferentes em cada variação
4. OBRIGATÓRIO trocar fontes (text/fontUri)
5. VARIAÇÕES devem ser VISUALMENTE DISTINTAS

CORES OBRIGATÓRIAS POR TOM:
${userIntent.tone === 'urgencia' ? 'Vermelho (#FF0000), Laranja (#FF6600), Amarelo (#FFD700)' : 
  userIntent.tone === 'elegancia' ? 'Preto (#000000), Cinza (#333333), Azul (#0066CC)' :
  'Rosa (#FF69B4), Turquesa (#40E0D0), Verde (#32CD32)'}

FONTES DISPONÍVEIS:
- file://C:/imgly_novo/fonts/BebasNeue Regular.otf
- file://C:/imgly_novo/fonts/BebasNeue Bold.otf
- file://C:/imgly_novo/fonts/BebasNeue Light.otf

EXEMPLO DE VARIAÇÃO COMPLETA:
{
  "variationId": 1,
  "changes": {
    "${psdAnalysis.textLayers[0]?.id || 'texto_principal'}": {
      "text/text": "OFERTA IMPERDÍVEL!",
      "text/fontUri": "file://C:/imgly_novo/fonts/BebasNeue Bold.otf",
      "text/fontSize": 24
    },
    "${psdAnalysis.graphicLayers[0]?.id || 'shape_background'}": {
      "fill/color/value": {"r":1,"g":0,"b":0,"a":1}
    },
    "${psdAnalysis.textLayers[1]?.id || 'texto_secundario'}": {
      "text/text": "Não perca tempo!",
      "transform/y": 150
    }
  },
  "confidenceScore": 92,
  "reasoning": "Combinação urgente com cores chamativas e reposicionamento estratégico",
  "category": "high_performance"
}

RETORNE JSON VÁLIDO COM ${userIntent.variations} VARIAÇÕES TOTALMENTE DIFERENTES:
`;
  }

  private parseAIResponse(content: string): AIVariation[] {
    try {
      const parsed = JSON.parse(content);
      
      if (parsed.variations && Array.isArray(parsed.variations)) {
        const variations = parsed.variations.map((variation: any, index: number) => ({
          variationId: variation.variationId || index + 1,
          changes: variation.changes || {},
          confidenceScore: Math.min(100, Math.max(60, variation.confidenceScore || 75)),
          reasoning: variation.reasoning || 'Variação gerada automaticamente',
          category: this.validateCategory(variation.category) || 'medium_performance'
        }));

        // Validate AI quality - reject if too simple
        const validVariations = variations.filter(variation => {
          const changeCount = Object.keys(variation.changes).length;
          const hasGraphicChanges = Object.values(variation.changes).some((change: any) => 
            change['fill/color/value'] || change['transform/x'] || change['transform/y']
          );
          const hasTextVariety = Object.values(variation.changes).some((change: any) =>
            change['text/fontUri'] || change['text/fontSize']
          );

          if (changeCount < 2) {
            logger.warn(`Rejecting variation ${variation.variationId}: Only ${changeCount} changes`);
            return false;
          }

          if (!hasGraphicChanges && !hasTextVariety) {
            logger.warn(`Rejecting variation ${variation.variationId}: No visual diversity`);
            return false;
          }

          return true;
        });

        if (validVariations.length < variations.length * 0.5) {
          logger.warn('AI generated poor quality variations, will use fallback');
          return [];
        }

        logger.info(`AI generated ${validVariations.length} quality variations`);
        return validVariations;
      }

      throw new Error('Invalid AI response format');
    } catch (error) {
      logger.error('Failed to parse AI response', { content: content?.substring(0, 500), error });
      return [];
    }
  }

  private validateCategory(category: string): AIVariation['category'] | null {
    const validCategories: AIVariation['category'][] = ['high_performance', 'medium_performance', 'experimental'];
    return validCategories.includes(category as any) ? category as AIVariation['category'] : null;
  }

  private ensureDiversity(variations: AIVariation[], requested: number): AIVariation[] {
    if (variations.length >= requested) {
      return variations.slice(0, requested);
    }

    // If we need more variations, create additional ones
    const additional = requested - variations.length;
    const baseVariations = variations.length > 0 ? variations : this.createBaseVariations();

    for (let i = 0; i < additional; i++) {
      const baseIndex = i % baseVariations.length;
      const base = baseVariations[baseIndex];
      
      const newVariation: AIVariation = {
        variationId: variations.length + i + 1,
        changes: this.createVariationFromBase(base.changes, i),
        confidenceScore: Math.max(60, base.confidenceScore - (i * 5)),
        reasoning: `Variação adicional baseada na variação ${base.variationId}`,
        category: 'experimental'
      };
      
      variations.push(newVariation);
    }

    return variations;
  }

  private createVariationFromBase(baseChanges: Record<string, any>, variation: number): Record<string, any> {
    const newChanges = JSON.parse(JSON.stringify(baseChanges));
    
    // Add slight variations to make them unique
    Object.keys(newChanges).forEach(layerId => {
      const layer = newChanges[layerId];
      
      if (layer['fill/color/value']) {
        // Vary colors slightly
        const color = layer['fill/color/value'];
        layer['fill/color/value'] = {
          r: Math.min(255, Math.max(0, color.r + (variation * 20) % 255)),
          g: Math.min(255, Math.max(0, color.g + (variation * 15) % 255)),
          b: Math.min(255, Math.max(0, color.b + (variation * 10) % 255)),
          a: color.a || 1
        };
      }
      
      if (layer['position/x']) {
        // Vary position slightly
        layer['position/x'] += (variation * 5);
      }
    });
    
    return newChanges;
  }

  private createBaseVariations(): AIVariation[] {
    return [
      {
        variationId: 1,
        changes: {},
        confidenceScore: 75,
        reasoning: 'Variação base conservadora',
        category: 'medium_performance'
      }
    ];
  }

  private hexToRgba(hex: string): { r: number; g: number; b: number; a: number } {
    let c: any = hex.substring(1).split('');
    if (c.length === 3) {
        c = [c[0], c[0], c[1], c[1], c[2], c[2]];
    }
    c = '0x' + c.join('');
    return {
        r: ((c >> 16) & 255) / 255,
        g: ((c >> 8) & 255) / 255,
        b: (c & 255) / 255,
        a: 1
    };
  }

  private createFallbackVariations(psdAnalysis: PSDAnalysis, userIntent: UserIntent): AIVariation[] {
    logger.warn('Creating intelligent fallback variations with enhanced visual analysis');
    logger.info('Fallback analysis:', {
      textLayers: psdAnalysis.textLayers.length,
      graphicLayers: psdAnalysis.graphicLayers.length,
      canvasDimensions: psdAnalysis.metadata.dimensions
    });
    
    const variations: AIVariation[] = [];
    const { textLayers, graphicLayers, metadata } = psdAnalysis;

    // Enhanced color palettes based on marketing psychology
    const colorPalettes: Record<UserIntent['tone'], Array<{hex: string, name: string}>> = {
      urgencia: [
        {hex: '#FF4444', name: 'Vermelho Urgente'},
        {hex: '#FF6B35', name: 'Laranja Ação'}, 
        {hex: '#FFD23F', name: 'Amarelo Atenção'},
        {hex: '#FF1744', name: 'Vermelho Intenso'}
      ],
      elegancia: [
        {hex: '#2C3E50', name: 'Azul Elegante'},
        {hex: '#8B4B8B', name: 'Roxo Sofisticado'},
        {hex: '#1A1A1A', name: 'Preto Premium'},
        {hex: '#F8F9FA', name: 'Branco Luxo'}
      ],
      divertido: [
        {hex: '#FF6B9D', name: 'Rosa Alegre'},
        {hex: '#4ECDC4', name: 'Turquesa Vibrante'},
        {hex: '#FFE66D', name: 'Amarelo Divertido'},
        {hex: '#A8E6CF', name: 'Verde Fresh'}
      ]
    };

    const textStrategies: Record<UserIntent['tone'], Array<{text: string, reasoning: string}>> = {
      urgencia: [
        {text: "OFERTA IMPERDÍVEL!", reasoning: "Cria senso de escassez"},
        {text: "ÚLTIMAS UNIDADES", reasoning: "Urgência por disponibilidade"},
        {text: "SÓ HOJE!", reasoning: "Limitação temporal"},
        {text: "COMPRE AGORA", reasoning: "Call to action direto"},
        {text: "NÃO PERCA TEMPO", reasoning: "Incentiva ação imediata"}
      ],
      elegancia: [
        {text: "Coleção Exclusiva", reasoning: "Sugere exclusividade"},
        {text: "Design Sofisticado", reasoning: "Apela para qualidade"},
        {text: "Qualidade Premium", reasoning: "Posiciona como luxo"},
        {text: "Edição Limitada", reasoning: "Cria desejo por raridade"},
        {text: "Estilo Incomparável", reasoning: "Diferenciação elegante"}
      ],
      divertido: [
        {text: "Vem Curtir!", reasoning: "Convite descontraído"},
        {text: "Diversão Total", reasoning: "Promessa de entretenimento"},
        {text: "Super Novidade!", reasoning: "Entusiasmo por inovação"},
        {text: "Alegria Garantida", reasoning: "Promessa emocional"},
        {text: "Hora da Diversão", reasoning: "Convite para experiência"}
      ]
    };

    // Font strategies for different tones
    const fontStrategies: Record<UserIntent['tone'], string[]> = {
      urgencia: [
        'file://C:/imgly_novo/fonts/BebasNeue Bold.otf',
        'file://C:/imgly_novo/fonts/BebasNeue Regular.otf'
      ],
      elegancia: [
        'file://C:/imgly_novo/fonts/BebasNeue Light.otf',
        'file://C:/imgly_novo/fonts/BebasNeue Book.otf'
      ],
      divertido: [
        'file://C:/imgly_novo/fonts/BebasNeue Regular.otf',
        'file://C:/imgly_novo/fonts/BebasNeue Bold.otf'
      ]
    };

    const selectedColors = colorPalettes[userIntent.tone];
    const selectedTexts = textStrategies[userIntent.tone];
    const selectedFonts = fontStrategies[userIntent.tone];

    // Create strategic variations
    for (let i = 0; i < Math.min(userIntent.variations, 8); i++) {
      const changes: Record<string, any> = {};
      const reasoning: string[] = [];
      
      // Strategy 1: Smart color application
      const targetGraphicLayers = this.selectLayersForColorChange(graphicLayers, i);
      targetGraphicLayers.forEach((layer, layerIndex) => {
        const colorIndex = (i + layerIndex) % selectedColors.length;
        const selectedColor = selectedColors[colorIndex];
        
        if (!changes[layer.id]) {
          changes[layer.id] = {};
        }
        changes[layer.id]['fill/color/value'] = this.hexToRgba(selectedColor.hex);
        reasoning.push(`Aplicada cor ${selectedColor.name} para criar impacto visual`);
        
        logger.info(`Variation ${i}: Applied color ${selectedColor.name} to layer ${layer.id}`);
      });

      // Strategy 2: Smart text modifications
      const targetTextLayers = this.selectLayersForTextChange(textLayers, i);
      targetTextLayers.forEach((layer, layerIndex) => {
        const textIndex = (i + layerIndex) % selectedTexts.length;
        const fontIndex = i % selectedFonts.length;
        const selectedText = selectedTexts[textIndex];
        const selectedFont = selectedFonts[fontIndex];
        
        if (!changes[layer.id]) {
          changes[layer.id] = {};
        }
        
        // Apply text change
        changes[layer.id]['text/text'] = selectedText.text;
        reasoning.push(`Texto alterado: ${selectedText.reasoning}`);
        
        // Apply font change
        changes[layer.id]['text/fontUri'] = selectedFont;
        reasoning.push('Fonte otimizada para o tom escolhido');

        // Smart font size adjustment
        const fontSizeMultiplier = userIntent.tone === 'urgencia' ? 1.2 : 
                                  userIntent.tone === 'elegancia' ? 0.9 : 1.1;
        const baseFontSize = layer.style.fontSize || 16;
        changes[layer.id]['text/fontSize'] = Math.round(baseFontSize * fontSizeMultiplier);

        logger.info(`Variation ${i}: Applied text "${selectedText.text}" and font to layer ${layer.id}`);
      });

      // Strategy 3: Avoid overlaps with position adjustments
      if (i > 0) {
        const positionAdjustments = this.calculateSafePositions(textLayers, graphicLayers, metadata.dimensions, i);
        positionAdjustments.forEach(adjustment => {
          if (!changes[adjustment.layerId]) {
            changes[adjustment.layerId] = {};
          }
          changes[adjustment.layerId]['transform/x'] = adjustment.newX;
          changes[adjustment.layerId]['transform/y'] = adjustment.newY;
          reasoning.push('Posição ajustada para evitar sobreposição');
        });
      }

      // Calculate confidence score based on number of changes and strategy
      const changeCount = Object.keys(changes).length;
      const baseScore = 70;
      const variationPenalty = i * 3; // Decrease confidence for later variations
      const changeBenefit = Math.min(changeCount * 5, 15); // Benefit for more changes
      const confidenceScore = Math.max(60, baseScore - variationPenalty + changeBenefit);

      logger.info(`Variation ${i}: Generated ${changeCount} changes with confidence ${confidenceScore}`);

      variations.push({
        variationId: i + 1,
        changes,
        confidenceScore,
        reasoning: reasoning.join('; '),
        category: confidenceScore >= 75 ? 'medium_performance' : 'experimental'
      });
    }
    
    logger.info(`Generated ${variations.length} intelligent fallback variations`);
    return variations;
  }

  /**
   * Select layers strategically for color changes
   */
  private selectLayersForColorChange(graphicLayers: any[], variationIndex: number): any[] {
    if (!graphicLayers.length) return [];

    // Sort by area (largest first) and select based on variation strategy
    const sortedLayers = graphicLayers
      .map(l => ({ ...l, area: (l.width || 100) * (l.height || 100) }))
      .sort((a, b) => b.area - a.area);

    // Different selection strategies per variation
    switch (variationIndex % 4) {
      case 0: // Largest layer only
        return sortedLayers.slice(0, 1);
      case 1: // Two largest layers
        return sortedLayers.slice(0, 2);
      case 2: // Largest and smallest
        return sortedLayers.length > 1 ? [sortedLayers[0], sortedLayers[sortedLayers.length - 1]] : sortedLayers.slice(0, 1);
      case 3: // Background elements
        return sortedLayers.filter(l => l.context === 'background').slice(0, 2);
      default:
        return sortedLayers.slice(0, 1);
    }
  }

  /**
   * Select layers strategically for text changes
   */
  private selectLayersForTextChange(textLayers: any[], variationIndex: number): any[] {
    if (!textLayers.length) return [];

    // Prioritize by context importance
    const contextPriority = ['primary_message', 'call_to_action', 'price', 'secondary_text', 'supporting_text'];
    const sortedLayers = textLayers.sort((a, b) => {
      const aPriority = contextPriority.indexOf(a.context);
      const bPriority = contextPriority.indexOf(b.context);
      return (aPriority === -1 ? 999 : aPriority) - (bPriority === -1 ? 999 : bPriority);
    });

    // Different selection strategies
    switch (variationIndex % 3) {
      case 0: // Primary message only
        return sortedLayers.slice(0, 1);
      case 1: // Primary and secondary
        return sortedLayers.slice(0, 2);
      case 2: // All important text elements
        return sortedLayers.slice(0, 3);
      default:
        return sortedLayers.slice(0, 1);
    }
  }

  /**
   * Calculate safe positions to avoid overlaps
   */
  private calculateSafePositions(textLayers: any[], graphicLayers: any[], canvasDimensions: any, seed: number): Array<{layerId: string, newX: number, newY: number}> {
    const adjustments: Array<{layerId: string, newX: number, newY: number}> = [];
    
    // Simple grid-based positioning to avoid overlaps
    const margin = 20;
    const gridSize = 60;
    const usedPositions = new Set<string>();

    textLayers.forEach((layer, index) => {
      if (seed > 2 && index < 2) { // Only adjust first 2 text layers in later variations
        const gridX = margin + (index * gridSize * 2) % (canvasDimensions.width - 200);
        const gridY = margin + Math.floor((index + seed) * gridSize / 2) % (canvasDimensions.height - 100);
        
        const posKey = `${Math.floor(gridX/gridSize)}-${Math.floor(gridY/gridSize)}`;
        
        if (!usedPositions.has(posKey)) {
          usedPositions.add(posKey);
          adjustments.push({
            layerId: layer.id,
            newX: gridX,
            newY: gridY
          });
        }
      }
    });

    return adjustments;
  }

  private getUrgencyText(original: string, variation: number): string {
    const urgencyPrefixes = ['OFERTA ESPECIAL!', 'ÚLTIMAS UNIDADES!', 'PROMOÇÃO!', 'OPORTUNIDADE!', 'APROVEITE!'];
    const prefix = urgencyPrefixes[variation % urgencyPrefixes.length];
    return `${prefix} ${original}`;
  }

  async isAvailable(): Promise<boolean> {
    return this.openai !== null;
  }

  async testConnection(): Promise<boolean> {
    try {
      if (!this.openai) return false;
      
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [{ role: "user", content: "Test connection" }],
        max_tokens: 10
      });
      
      return response.choices.length > 0;
    } catch (error) {
      logger.error('AI connection test failed', { error });
      return false;
    }
  }
}

export default new AIService();
