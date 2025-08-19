import path from 'path';
import fs from 'fs';
import FormData from 'form-data';
import CreativeEngine from '@cesdk/node';
import { PSDParser, createPNGJSEncodeBufferToPNG } from '@imgly/psd-importer';
import { PNG } from 'pngjs';
import config from '../config';
import logger from '../utils/logger';
import { PSDExtractedData, PSDLayerData, ImageGenerationResult } from '../models';
import { PSDAnalysis, UserIntent } from './AIService';

export class PSDService {
  private readonly customFontResolver = (font: { family: string }): string => {
    const fontMap: Record<string, string> = {
      'Bebas Neue': 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Regular.otf'),
      'Bebas Neue Bold': 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Bold.otf'),
      'Bebas Neue Book': 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Book.otf'),
      'Bebas Neue Light': 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Light.otf'),
      'Bebas Neue Thin': 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Thin.otf'),
    };

    const fontPath = fontMap[font.family];
    if (fontPath && fs.existsSync(fontPath.replace('file://', ''))) {
      logger.debug(`Font resolved: ${font.family} -> ${fontPath}`);
      return fontPath;
    }

    logger.warn(`Font not found: ${font.family}, using default`);
    return 'file://' + path.resolve(__dirname, '../../fonts/BebasNeue Regular.otf');
  };

  async extractPSDData(fileBuffer: Buffer): Promise<PSDExtractedData> {
    logger.info('Starting PSD data extraction');
    
    try {
      const instance = await CreativeEngine.init({
        license: process.env.CESDK_LICENSE || '',
        userId: process.env.CESDK_USER_ID || 'default-user',
        callbacks: {
          onAssetResolve: {
            typeface: this.customFontResolver,
          },
        },
      } as any);

      try {
        // Mock for ly.img.google-fonts
        instance.asset.addLocalSource('ly.img.google-fonts', {
          type: 'ly.img.asset.typeface',
          payload: {
            typefaces: []
          }
        } as any);

        // Convert Buffer to ArrayBuffer
        const psdArrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
        logger.info(`PSD ArrayBuffer size: ${psdArrayBuffer.byteLength} bytes`);

        // Use PSDParser.fromFile like the original working version
        const psdParser = await PSDParser.fromFile(instance, psdArrayBuffer as ArrayBuffer, createPNGJSEncodeBufferToPNG(PNG));
        await psdParser.parse();

        const extractedData: PSDExtractedData = {};
        const allBlocks = instance.block.findAll();
        
        for (const blockId of allBlocks) {
          const name = instance.block.getName(blockId);
          const type = instance.block.getType(blockId);
          
          if (name) { // Only process named blocks
            const layerData: PSDLayerData = {
              type,
              name,
            };

            // Extract all properties like the original working version
            const blockProperties = instance.block.findAllProperties(blockId);
            for (const propPath of blockProperties) {
              try {
                let value;
                // Try different methods based on property path
                if (propPath.includes('color')) {
                  value = instance.block.getColor(blockId, propPath);
                } else if (propPath.includes('text') || propPath.includes('uri') || propPath.includes('name') || propPath.includes('type') || propPath.includes('identifier')) {
                  value = instance.block.getString(blockId, propPath);
                } else if (propPath.includes('size') || propPath.includes('width') || propPath.includes('height') || propPath.includes('x') || propPath.includes('y') || propPath.includes('weight') || propPath.includes('opacity')) {
                  value = instance.block.getFloat(blockId, propPath);
                } else if (propPath === 'fill/color/value') {
                  // Propriedade de cor correta do CE.SDK
                  value = instance.block.getColor(blockId, propPath);
                } else if (propPath.includes('enabled') || propPath.includes('visible') || propPath.includes('clipped')) {
                  value = instance.block.getBool(blockId, propPath);
                } else {
                  // Try as string first, then float as fallback
                  try { 
                    value = instance.block.getString(blockId, propPath); 
                  } catch (e) {
                    try { 
                      value = instance.block.getFloat(blockId, propPath); 
                    } catch (e) {
                      continue;
                    }
                  }
                }
                layerData[propPath] = value;
              } catch (e) {
                logger.debug(`Could not extract property ${propPath} for ${name}: ${e instanceof Error ? e.message : String(e)}`);
              }
            }

            // Extract fill properties if available
            try {
              const fillId = instance.block.getFill(blockId);
              if (fillId) {
                layerData.fill = {};
                const fillProperties = instance.block.findAllProperties(fillId);
                for (const fillPropPath of fillProperties) {
                  try {
                    let fillValue;
                    if (fillPropPath === 'fill/color/value' || fillPropPath.includes('color')) {
                      fillValue = instance.block.getColor(fillId, fillPropPath);
                    } else if (fillPropPath.includes('uri') || fillPropPath.includes('type')) {
                      fillValue = instance.block.getString(fillId, fillPropPath);
                    } else {
                      try { 
                        fillValue = instance.block.getString(fillId, fillPropPath); 
                      } catch (e) {
                        try { 
                          fillValue = instance.block.getFloat(fillId, fillPropPath); 
                        } catch (e) {
                          continue;
                        }
                      }
                    }
                    layerData.fill[fillPropPath] = fillValue;
                  } catch (e) {
                    logger.debug(`Could not extract fill property ${fillPropPath} for ${name}: ${e instanceof Error ? e.message : String(e)}`);
                  }
                }
              }
            } catch (e) {
              logger.debug(`Could not extract fill for ${name}: ${e instanceof Error ? e.message : String(e)}`);
            }

            extractedData[name] = layerData;
          }
        }

        logger.info(`PSD data extraction completed. Found ${Object.keys(extractedData).length} layers`);
        
        // Return in new format with layers and dimensions
        return {
          layers: extractedData,
          dimensions: { width: 1080, height: 1080 } // Default dimensions, could be extracted from scene
        };

      } finally {
        await instance.dispose();
      }
    } catch (error) {
      logger.error('Error extracting PSD data:', error);
      throw new Error('Failed to extract PSD data');
    }
  }

  async generateSingleImage(
    psdBuffer: Buffer,
    layerData: PSDExtractedData,
    outputPath: string
  ): Promise<ImageGenerationResult> {
    logger.info(`Starting image generation for: ${outputPath}`);

    try {
      const instance = await CreativeEngine.init({
        license: process.env.CESDK_LICENSE || '',
        userId: process.env.CESDK_USER_ID || 'default-user',
        callbacks: {
          onAssetResolve: {
            typeface: this.customFontResolver,
          },
        },
      } as any);

      try {
        // Mock for ly.img.google-fonts
        instance.asset.addLocalSource('ly.img.google-fonts', {
          type: 'ly.img.asset.typeface',
          payload: {
            typefaces: []
          }
        } as any);

        // Convert Buffer to ArrayBuffer
        const psdArrayBuffer = psdBuffer.buffer.slice(psdBuffer.byteOffset, psdBuffer.byteOffset + psdBuffer.byteLength);
        logger.info(`PSD ArrayBuffer size: ${psdArrayBuffer.byteLength} bytes`);

        // Use PSDParser.fromFile like the original working version
        const psdParser = await PSDParser.fromFile(instance, psdArrayBuffer as ArrayBuffer, createPNGJSEncodeBufferToPNG(PNG));
        await psdParser.parse();

        // Debug: Log the layerData being passed to applyLayerModifications
        logger.info('Layer data being passed to applyLayerModifications:', JSON.stringify(layerData, null, 2));
        
        // Apply modifications
        await this.applyLayerModifications(instance, layerData);

        // Find the page block for export
        const pageBlock = instance.block.findByType('page')[0];
        if (!pageBlock) {
          throw new Error('No page block found in scene');
        }

        // Generate image
        const result = await instance.block.export(pageBlock, 'image/png');
        const imageBuffer = Buffer.from(await result.arrayBuffer());
        
        // Ensure output directory exists
        const outputDir = path.dirname(outputPath);
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        // Save image
        fs.writeFileSync(outputPath, imageBuffer);

        if (fs.existsSync(outputPath)) {
          logger.info(`Image generated successfully: ${outputPath}`);
          return {
            index: 0,
            success: true,
            outputPath,
            message: 'Image generated successfully',
          };
        } else {
          throw new Error('File was not created');
        }

      } finally {
        await instance.dispose();
      }
    } catch (error) {
      logger.error(`Error generating image ${outputPath}:`, error);
      return {
        index: 0,
        success: false,
        message: 'Failed to generate image',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }


  private async applyLayerModifications(instance: any, layerData: PSDExtractedData): Promise<void> {
    logger.info('=== STARTING applyLayerModifications ===');
    logger.info('Layer data keys:', Object.keys(layerData));
    
    // Use the same method as extraction to find all blocks
    const allBlocks = instance.block.findAll();
    logger.info(`Found ${allBlocks.length} total blocks to check`);

    for (const blockId of allBlocks) {
      const blockName = instance.block.getName(blockId);
      logger.info(`Processing block: "${blockName}", has layerData: ${!!layerData[blockName]}`);
      if (!blockName || !layerData[blockName]) continue;

      const modifications = layerData[blockName];
      
      // Debug: log all modifications for this layer
      logger.info(`Processing layer '${blockName}' with modifications:`, JSON.stringify(modifications, null, 2));
      
      try {
        // Apply text modifications
        if (modifications.text !== undefined) {
          logger.info(`Applying text modification: ${modifications.text} to layer ${blockName}`);
          await instance.block.setString(blockId, 'text/text', modifications.text);
        }
        
        // Handle text/text property specifically (from PSD extraction)
        if (modifications['text/text'] !== undefined) {
          logger.info(`Applying text/text modification: ${modifications['text/text']} to layer ${blockName}`);
          await instance.block.setString(blockId, 'text/text', modifications['text/text']);
        }
        
        if (modifications.fontSize !== undefined) {
          await instance.block.setFloat(blockId, 'text/fontSize', modifications.fontSize);
        }

        // Apply additional text properties
        if (modifications['text/fontWeight'] !== undefined) {
          await instance.block.setFloat(blockId, 'text/fontWeight', modifications['text/fontWeight']);
        }
        
        if (modifications['text/letterSpacing'] !== undefined) {
          await instance.block.setFloat(blockId, 'text/letterSpacing', modifications['text/letterSpacing']);
        }
        
        if (modifications['text/lineHeight'] !== undefined) {
          await instance.block.setFloat(blockId, 'text/lineHeight', modifications['text/lineHeight']);
        }
        
        if (modifications['text/textCase'] !== undefined) {
          await instance.block.setString(blockId, 'text/textCase', modifications['text/textCase']);
        }
        
        if (modifications['text/fontUri'] !== undefined) {
          await instance.block.setString(blockId, 'text/fontUri', modifications['text/fontUri']);
        }

        // Apply color modifications - usando o caminho correto fill/color/value
        if (modifications.fill && typeof modifications.fill === 'object' && 'r' in modifications.fill) {
          const fillBlock = await instance.block.getFill(blockId);
          if (fillBlock) {
            // Criar objeto de cor RGBA para o CE.SDK
            const colorValue = {
              r: modifications.fill.r,
              g: modifications.fill.g,
              b: modifications.fill.b,
              a: modifications.fill.a || 1.0
            };
            await instance.block.setColor(fillBlock, 'fill/color/value', colorValue);
          }
        }

        // Apply transform modifications
        if (modifications.transform) {
          await instance.block.setFloat(blockId, 'transform/x', modifications.transform.x);
          await instance.block.setFloat(blockId, 'transform/y', modifications.transform.y);
          await instance.block.setFloat(blockId, 'transform/width', modifications.transform.width);
          await instance.block.setFloat(blockId, 'transform/height', modifications.transform.height);
        }

        // Apply direct property modifications for any other CE.SDK properties
        for (const [propPath, value] of Object.entries(modifications)) {
          // Skip already processed properties
          if (propPath === 'text' || propPath === 'text/text' || propPath === 'fontSize' || propPath === 'fill' || propPath === 'transform' ||
              propPath === 'text/fontWeight' || propPath === 'text/letterSpacing' || 
              propPath === 'text/lineHeight' || propPath === 'text/textCase' || propPath === 'text/fontUri' ||
              propPath === 'type' || propPath === 'name') {
            continue;
          }

          try {
            if (typeof value === 'string') {
              await instance.block.setString(blockId, propPath, value);
            } else if (typeof value === 'number') {
              await instance.block.setFloat(blockId, propPath, value);
            } else if (typeof value === 'boolean') {
              await instance.block.setBool(blockId, propPath, value);
            } else if (typeof value === 'object' && value !== null && 'r' in value && 'g' in value && 'b' in value) {
              // Handle color objects
              await instance.block.setColor(blockId, propPath, value);
            }
          } catch (error) {
            logger.debug(`Could not apply property ${propPath} to ${blockName}: ${e instanceof Error ? e.message : String(e)}`);
          }
        }

        logger.debug(`Applied modifications to layer: ${blockName}`);
      } catch (error) {
        logger.warn(`Failed to apply modifications to layer ${blockName}:`, error);
      }
    }
  }

  /**
   * Convert PSD extracted data to AI-friendly analysis format
   */
  convertToAIAnalysis(extractedData: PSDExtractedData): PSDAnalysis {
    const textLayers = Object.entries(extractedData.layers)
      .filter(([_, layer]) => layer.type?.includes('text'))
      .map(([id, layer]) => ({
        id,
        type: this.classifyTextType(layer),
        content: layer['text/text'] || '',
        position: {
          x: layer['position/x'] || layer['transform/x'] || 0,
          y: layer['position/y'] || layer['transform/y'] || 0
        },
        dimensions: {
          width: layer['transform/width'] || layer['text/width'] || 200,
          height: layer['transform/height'] || layer['text/height'] || 50
        },
        bounds: this.calculateElementBounds({
          x: layer['position/x'] || layer['transform/x'] || 0,
          y: layer['position/y'] || layer['transform/y'] || 0,
          width: layer['transform/width'] || layer['text/width'] || 200,
          height: layer['transform/height'] || layer['text/height'] || 50
        }),
        style: {
          fontSize: layer['text/fontSize'] || layer.fontSize || 16,
          fontFamily: layer['text/fontFamily'] || 'Arial',
          color: this.extractColorValue(layer),
          weight: layer['text/fontWeight'] || 'normal'
        },
        context: this.determineTextContext(layer, id)
      }));

    const graphicLayers = Object.entries(extractedData.layers)
      .filter(([_, layer]) => layer.type?.includes('graphic'))
      .map(([id, layer]) => ({
        id,
        type: this.classifyGraphicType(layer),
        color: layer['fill/solid/color'] || layer.fill,
        context: this.determineGraphicContext(layer, id),
        width: layer['transform/width'] || 0,
        height: layer['transform/height'] || 0,
      }));

    return {
      metadata: {
        dimensions: extractedData.dimensions,
        totalLayers: Object.keys(extractedData.layers).length,
        editableElements: textLayers.length + graphicLayers.length
      },
      textLayers,
      graphicLayers,
      layoutStructure: {
        hierarchy: this.analyzeVisualHierarchy(textLayers),
        visualWeight: this.determineVisualWeight(textLayers, graphicLayers)
      }
    };
  }

  /**
   * Generate multiple images with AI variations
   */
  async generateImagesBatch(
    fileBuffer: Buffer,
    aiVariations: Array<{ variationId: number; changes: Record<string, any> }>,
    outputPathBase: string = 'ai_variation'
  ): Promise<ImageGenerationResult[]> {
    logger.info('Starting AI batch image generation', {
      variations: aiVariations.length,
      outputPathBase
    });

    const results: ImageGenerationResult[] = [];

    try {
      const instance = await CreativeEngine.init({
        license: process.env.CESDK_LICENSE || '',
        userId: process.env.CESDK_USER_ID || 'default-user',
        callbacks: {
          onAssetResolve: {
            typeface: this.customFontResolver,
          },
        },
      } as any);

      try {
        // Setup instance (same as existing methods)
        instance.asset.addLocalSource('ly.img.google-fonts', {
          type: 'ly.img.asset.typeface',
          payload: { typefaces: [] }
        });

        const psdArrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
        const parser = await PSDParser.fromFile(
          instance,
          psdArrayBuffer as ArrayBuffer,
          createPNGJSEncodeBufferToPNG(PNG)
        );

        // Process each variation
        for (const variation of aiVariations) {
          try {
            // Reparse the PSD to reset the scene for each variation
            await parser.parse();

            logger.info(`Processing variation ${variation.variationId}`);

            // Apply AI modifications
            await this.applyModificationsToBlocks(instance, variation.changes);

            // Find the page block for export
            const pageBlock = instance.block.findByType('page')[0];
            if (!pageBlock) {
              throw new Error(`No page block found for variation ${variation.variationId}`);
            }

            // Generate image
            const result = await instance.block.export(pageBlock, 'image/png');
            const imageBuffer = Buffer.from(await result.arrayBuffer());

            // Save image
            const outputFilename = `${outputPathBase}_${variation.variationId}.png`;
            const outputPath = path.join(config.output.directory, outputFilename);
            
            fs.writeFileSync(outputPath, imageBuffer);

            results.push({
              success: true,
              outputPath: `/output/${outputFilename}`,
              variationId: variation.variationId,
              processingTime: 0, // Will be calculated by caller
              fileSize: imageBuffer.length
            });

            logger.info(`Variation ${variation.variationId} generated successfully`);

          } catch (variationError) {
            logger.error(`Failed to generate variation ${variation.variationId}`,
              {
                error: variationError instanceof Error ? variationError.message : 'Unknown error',
                variationId: variation.variationId
              }
            );

            results.push({
              success: false,
              error: variationError instanceof Error ? variationError.message : 'Unknown error',
              variationId: variation.variationId,
              outputPath: '',
              processingTime: 0,
              fileSize: 0
            });
          }
        }

      } finally {
        instance.dispose();
      }

    } catch (error) {
      logger.error('AI batch generation failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        variations: aiVariations.length
      });

      throw error;
    }

    logger.info('AI batch generation completed', {
      total: aiVariations.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    });

    return results;
  }

  /**
   * Generate multiple images using hybrid approach: AI redesign + preserved original text content
   */
  async generateAIImageVariations(
    fileBuffer: Buffer,
    userIntent: UserIntent,
    variationsCount: number,
    outputPathBase: string = 'ai_variation'
  ): Promise<ImageGenerationResult[]> {
    logger.info('Starting native AI Image-to-Image generation', {
      campaign: userIntent.campaign,
      audience: userIntent.audience,
      tone: userIntent.tone,
      variations: variationsCount,
      outputPathBase
    });

    const results: ImageGenerationResult[] = [];

    try {
      const instance = await CreativeEngine.init({
        license: process.env.CESDK_LICENSE || '',
        userId: process.env.CESDK_USER_ID || 'default-user',
        callbacks: {
          onAssetResolve: {
            typeface: this.customFontResolver,
          },
        },
      } as any);

      try {
        // Setup AI providers for image generation
        await this.setupAIProviders(instance);

        // Load original PSD
        instance.asset.addLocalSource('ly.img.google-fonts', {
          type: 'ly.img.asset.typeface',
          payload: { typefaces: [] }
        });

        const psdArrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
        const parser = await PSDParser.fromFile(
          instance,
          psdArrayBuffer as ArrayBuffer,
          createPNGJSEncodeBufferToPNG(PNG)
        );
        await parser.parse();

        // Extract PSD data for content analysis
        const extractedData = await this.extractPSDData(fileBuffer);
        const psdAnalysis = this.convertToAIAnalysis(extractedData);

        // Export original as base image for AI transformation
        const pageBlock = instance.block.findByType('page')[0];
        if (!pageBlock) {
          throw new Error('No page block found in PSD');
        }

        // Generate base image
        const baseImageBlob = await instance.block.export(pageBlock, 'image/png');
        const baseImageBuffer = Buffer.from(await baseImageBlob.arrayBuffer());

        // Create variations using Hybrid AI + Text Preservation
        for (let i = 0; i < variationsCount; i++) {
          try {
            logger.info(`Generating hybrid AI variation ${i + 1}/${variationsCount}`);

            // Step 1: Generate AI background/style redesign
            const aiPrompt = this.buildBackgroundPrompt(userIntent, i, psdAnalysis);
            const styleParameters = this.getStyleParameters(userIntent, i);

            logger.info(`AI Background Prompt for variation ${i + 1}:`, { prompt: aiPrompt });

            // Generate AI background
            const aiBackgroundResult = await this.generateBackgroundWithAI(
              baseImageBuffer,
              aiPrompt,
              styleParameters,
              i + 1
            );

            if (!aiBackgroundResult.success) {
              throw new Error(aiBackgroundResult.error || 'AI background generation failed');
            }

            // Step 2: Composite original text content over AI background
            const hybridResult = await this.createHybridComposition(
              instance,
              fileBuffer,
              aiBackgroundResult.backgroundPath!,
              psdAnalysis,
              userIntent,
              outputPathBase,
              i + 1
            );

            if (hybridResult.success) {
              results.push({
                success: true,
                outputPath: hybridResult.outputPath,
                variationId: i + 1,
                processingTime: hybridResult.processingTime || 0,
                fileSize: hybridResult.fileSize || 0,
                aiPrompt: aiPrompt,
                style: styleParameters.style,
                method: 'hybrid_ai_text_preservation'
              });

              logger.info(`Hybrid AI variation ${i + 1} generated successfully`);
            } else {
              // Fallback: Use AI background as result if hybrid composition fails
              logger.warn(`Hybrid composition failed for variation ${i + 1}, using AI background as fallback`);
              
              if (fs.existsSync(aiBackgroundResult.backgroundPath!)) {
                const fallbackFilename = `${outputPathBase}_ai_fallback_${i + 1}.png`;
                const fallbackPath = path.join(config.output.directory, fallbackFilename);
                
                // Copy AI background to output with proper naming
                fs.copyFileSync(aiBackgroundResult.backgroundPath!, fallbackPath);
                const fileSize = fs.statSync(fallbackPath).size;
                
                results.push({
                  success: true,
                  outputPath: `/output/${fallbackFilename}`,
                  variationId: i + 1,
                  processingTime: 0,
                  fileSize: fileSize,
                  aiPrompt: aiPrompt,
                  style: styleParameters.style,
                  method: 'ai_background_only_fallback',
                  warning: 'Hybrid composition failed, using AI background only'
                });

                logger.info(`AI background fallback used for variation ${i + 1}`);
                
                // Clean up original AI background
                try {
                  fs.unlinkSync(aiBackgroundResult.backgroundPath!);
                } catch (e) {
                  logger.debug('Could not delete AI background file:', aiBackgroundResult.backgroundPath!);
                }
              } else {
                throw new Error(hybridResult.error || 'Both hybrid composition and AI background failed');
              }
            }

          } catch (variationError) {
            logger.error(`Failed to generate AI variation ${i + 1}`, {
              error: variationError instanceof Error ? variationError.message : 'Unknown error'
            });

            results.push({
              success: false,
              error: variationError instanceof Error ? variationError.message : 'Unknown error',
              variationId: i + 1,
              outputPath: '',
              processingTime: 0,
              fileSize: 0
            });
          }
        }

      } finally {
        instance.dispose();
      }

    } catch (error) {
      logger.error('AI Image-to-Image generation failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        variations: variationsCount
      });

      throw error;
    }

    logger.info('AI Image-to-Image generation completed', {
      total: variationsCount,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    });

    return results;
  }

  /**
   * Setup AI providers for native CE.SDK AI generation
   */
  private async setupAIProviders(instance: any): Promise<void> {
    try {
      // Configure OpenAI provider for image generation
      if (process.env.OPENAI_API_KEY) {
        logger.info('Setting up OpenAI provider for image generation');
        
        // For now, we'll create a custom AI handler since we don't have the CE.SDK AI provider packages
        (instance as any)._aiConfig = {
          openaiKey: process.env.OPENAI_API_KEY,
          enabled: true
        };
        
        logger.info('AI providers configured successfully');
      } else {
        logger.warn('OpenAI API key not available, AI generation will use fallback');
      }
    } catch (error) {
      logger.error('Failed to setup AI providers:', error);
    }
  }

  /**
   * Build visual prompt for AI image generation based on user intent
   */
  private buildVisualPrompt(userIntent: UserIntent, variationIndex: number, psdAnalysis?: PSDAnalysis): string {
    const basePrompts = {
      vendas: [
        "Create a high-conversion sales marketing design with urgent, bold elements. Use red and orange colors, emphasize scarcity and urgency, make text prominent and action-oriented.",
        "Design aggressive sales styling with yellow accent colors, prominent pricing, bold typography that creates urgency and immediate action.",
        "Generate high-impact sales design with contrasting red/white colors, urgency indicators, prominent call-to-action buttons and sales focus."
      ],
      awareness: [
        "Create elegant, premium brand awareness design with sophisticated color palette of black, white, and blue. Emphasize brand quality and trust.",
        "Design clean, professional branding with minimal colors, elegant typography, spacious layout that builds brand credibility and sophistication.",
        "Generate luxury brand awareness design with premium colors, refined typography, and sophisticated visual hierarchy emphasizing quality."
      ],
      evento: [
        "Create exciting event energy design with vibrant pink, turquoise, and green colors. Add dynamic elements that create FOMO and excitement.",
        "Design fun, energetic event styling with bright cheerful colors, playful typography, celebration and community elements.",
        "Generate high-energy event promotion with contrasting bright colors, bold text, and visual elements suggesting urgency and fun."
      ]
    };

    const audienceModifiers = {
      jovem: " Target young adults (18-35) with modern, digital-native aesthetic and trending visual styles.",
      executivo: " Target business professionals (30-50) with clean, trustworthy, ROI-focused visual elements.", 
      familia: " Target families (25-45) with warm, safe, value-oriented visual approach."
    };

    let prompt = basePrompts[userIntent.campaign][variationIndex % 3];
    prompt += audienceModifiers[userIntent.audience];

    // Add PSD content context if available
    if (psdAnalysis) {
      const contentContext = this.extractContentContext(psdAnalysis);
      if (contentContext) {
        prompt += ` CONTENT CONTEXT: ${contentContext}`;
      }
    }
    
    return `${prompt} Professional marketing design, high quality, readable text, business layout.`;
  }

  /**
   * Extract meaningful content from PSD analysis for AI context
   */
  private extractContentContext(psdAnalysis: PSDAnalysis): string {
    const contextParts: string[] = [];
    
    // Extract text content
    const texts = psdAnalysis.textLayers
      .filter(layer => layer.content && layer.content.trim().length > 0)
      .map(layer => {
        const content = layer.content.trim();
        const context = layer.context || 'text';
        
        // Identify content types
        if (content.match(/R\$|[\d,.]+/)) {
          return `Price: "${content}"`;
        }
        if (context === 'primary_message' || content.length > 20) {
          return `Main message: "${content}"`;
        }
        if (context === 'call_to_action' || content.match(/compre|saiba|clique|acesse|garanta/i)) {
          return `Call to action: "${content}"`;
        }
        if (content.length < 20) {
          return `Label: "${content}"`;
        }
        return `Text: "${content}"`;
      })
      .slice(0, 6); // Limit to prevent prompt overflow

    if (texts.length > 0) {
      contextParts.push(`Include these text elements: ${texts.join(', ')}`);
    }

    // Add layout structure info
    if (psdAnalysis.metadata) {
      const { totalLayers, editableElements } = psdAnalysis.metadata;
      if (totalLayers > 5) {
        contextParts.push(`Complex layout with ${editableElements} editable elements`);
      }
    }

    // Add visual hierarchy info
    if (psdAnalysis.layoutStructure?.visualWeight) {
      const weight = psdAnalysis.layoutStructure.visualWeight;
      if (weight === 'text_dominant') {
        contextParts.push('Text-heavy design');
      } else if (weight === 'graphic_dominant') {
        contextParts.push('Graphics-heavy design');
      }
    }

    return contextParts.join('. ');
  }

  /**
   * Build background-focused prompt for AI generation (no text content)
   */
  private buildBackgroundPrompt(userIntent: UserIntent, variationIndex: number, psdAnalysis?: PSDAnalysis): string {
    const backgroundPrompts = {
      vendas: [
        "Create a marketing background design with urgent, high-conversion sales elements. Bold red and orange gradient backgrounds, dynamic shapes, urgency-inducing patterns. NO TEXT.",
        "Design aggressive sales background with yellow accent colors, sharp angles, high-energy geometric patterns. Bold contrasts for maximum impact. NO TEXT.",
        "Generate high-impact sales background with red/white contrasting elements, urgency indicators, dynamic visual flow. NO TEXT."
      ],
      awareness: [
        "Create elegant, premium brand background design with sophisticated black, white, and blue color palette. Clean, professional patterns. NO TEXT.",
        "Design clean, professional background with minimal colors, elegant geometric elements, spacious sophisticated layout. NO TEXT.",
        "Generate luxury brand background with premium color combinations, refined patterns, sophisticated visual hierarchy. NO TEXT."
      ],
      evento: [
        "Create exciting event energy background with vibrant pink, turquoise, and green colors. Dynamic celebratory patterns, festive elements. NO TEXT.",
        "Design fun, energetic event background with bright cheerful colors, playful geometric shapes, celebration patterns. NO TEXT.",
        "Generate high-energy event background with contrasting bright colors, festive elements, dynamic party atmosphere. NO TEXT."
      ]
    };

    const audienceModifiers = {
      jovem: " Modern, digital-native aesthetic with trending visual styles.",
      executivo: " Clean, trustworthy, business-focused visual elements.", 
      familia: " Warm, safe, value-oriented visual approach."
    };

    let prompt = backgroundPrompts[userIntent.campaign][variationIndex % 3];
    prompt += audienceModifiers[userIntent.audience];
    
    return `${prompt} Abstract background design, no text, no letters, pure visual design elements. High quality marketing background.`;
  }

  /**
   * Generate AI background without text
   */
  private async generateBackgroundWithAI(
    originalImageBuffer: Buffer,
    prompt: string,
    styleParams: any,
    variationId: number
  ): Promise<{success: boolean, backgroundPath?: string, error?: string}> {
    try {
      const openaiKey = process.env.OPENAI_API_KEY;
      if (!openaiKey) {
        throw new Error('OpenAI API key not configured');
      }

      logger.info(`Generating AI background for variation ${variationId}`);

      const openaiResponse = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: prompt,
          model: 'dall-e-3',
          n: 1,
          size: '1024x1024',
          quality: 'hd',
          response_format: 'b64_json'
        })
      });

      if (!openaiResponse.ok) {
        const errorData = await openaiResponse.json();
        throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
      }

      const openaiData = await openaiResponse.json();
      const generatedImageB64 = openaiData.data[0]?.b64_json;

      if (!generatedImageB64) {
        throw new Error('No image data received from OpenAI');
      }

      // Save the AI background
      const backgroundFilename = `ai_bg_${variationId}.png`;
      const backgroundPath = path.join(config.output.directory, backgroundFilename);
      
      const imageBuffer = Buffer.from(generatedImageB64, 'base64');
      fs.writeFileSync(backgroundPath, imageBuffer);

      logger.info(`AI background generated successfully for variation ${variationId}`);

      return {
        success: true,
        backgroundPath: backgroundPath
      };

    } catch (error) {
      logger.error(`AI background generation failed for variation ${variationId}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Create hybrid composition: AI background + original PSD text content
   */
  private async createHybridComposition(
    instance: any,
    psdBuffer: Buffer,
    aiBackgroundPath: string,
    psdAnalysis: PSDAnalysis,
    userIntent: UserIntent,
    outputPathBase: string,
    variationId: number
  ): Promise<{success: boolean, outputPath?: string, error?: string, processingTime?: number, fileSize?: number}> {
    try {
      const startTime = Date.now();
      logger.info(`Creating hybrid composition for variation ${variationId}`);

      // Create new CE.SDK scene for composition
      const compositeInstance = await CreativeEngine.init({
        license: process.env.CESDK_LICENSE || '',
        userId: process.env.CESDK_USER_ID || 'default-user',
        callbacks: {
          onAssetResolve: {
            typeface: this.customFontResolver,
          },
        },
      } as any);

      try {
        // Setup fonts
        compositeInstance.asset.addLocalSource('ly.img.google-fonts', {
          type: 'ly.img.asset.typeface',
          payload: { typefaces: [] }
        });

        // Create a new scene with Free layout (allows positioning elements freely)
        const scene = compositeInstance.scene.create('Free');
        const page = compositeInstance.block.create('page');
        await compositeInstance.block.appendChild(scene, page);
        
        // Note: Page blocks don't have width/height properties in CE.SDK
        // The canvas size is controlled by the scene/export settings
        
        // Add AI background as base - using graphic with image fill approach
        const backgroundRect = compositeInstance.block.create('graphic');
        
        // Set background size to canvas size
        await compositeInstance.block.setFloat(backgroundRect, 'width', 1080);
        await compositeInstance.block.setFloat(backgroundRect, 'height', 1080);
        
        // Position at origin
        await compositeInstance.block.setFloat(backgroundRect, 'position/x', 0);
        await compositeInstance.block.setFloat(backgroundRect, 'position/y', 0);
        
        // Create image fill for the background
        const imageFill = compositeInstance.block.createFill('image');
        const imageFileUri = `file://${aiBackgroundPath.replace(/\\/g, '/')}`;
        await compositeInstance.block.setString(imageFill, 'fill/image/imageFileURI', imageFileUri);
        
        // Apply the image fill to the background rectangle
        await compositeInstance.block.setFill(backgroundRect, imageFill);
        
        await compositeInstance.block.appendChild(page, backgroundRect);

        // Extract and re-create text elements from original PSD
        await this.addOriginalTextElements(compositeInstance, page, psdBuffer, psdAnalysis, userIntent);

        // Export the hybrid composition using the page we created with specific dimensions
        const result = await compositeInstance.block.export(page, 'image/png', {
          targetWidth: 1080,
          targetHeight: 1080
        });
        const imageBuffer = Buffer.from(await result.arrayBuffer());
        
        // Save final image
        const outputFilename = `${outputPathBase}_hybrid_${variationId}.png`;
        const outputPath = path.join(config.output.directory, outputFilename);
        fs.writeFileSync(outputPath, imageBuffer);

        const processingTime = Date.now() - startTime;
        const fileSize = fs.statSync(outputPath).size;

        // Cleanup AI background file
        try {
          fs.unlinkSync(aiBackgroundPath);
        } catch (e) {
          logger.debug('Could not delete AI background file:', aiBackgroundPath);
        }

        logger.info(`Hybrid composition completed for variation ${variationId}`);

        return {
          success: true,
          outputPath: `/output/${outputFilename}`,
          processingTime,
          fileSize
        };

      } finally {
        await compositeInstance.dispose();
      }

    } catch (error) {
      logger.error(`Hybrid composition failed for variation ${variationId}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Add original text elements from PSD to the hybrid composition
   */
  private async addOriginalTextElements(
    instance: any,
    pageBlock: number,
    psdBuffer: Buffer,
    psdAnalysis: PSDAnalysis,
    userIntent: UserIntent
  ): Promise<void> {
    logger.info('Adding original text elements to hybrid composition');

    try {
      // Re-extract PSD data to get exact text properties
      const extractedData = await this.extractPSDData(psdBuffer);
      
      logger.info(`Found ${Object.keys(extractedData.layers).length} layers in PSD`);
      
      const textLayers = Object.entries(extractedData.layers).filter(([_, layer]) => 
        layer.type?.includes('text') && layer['text/text']
      );
      
      logger.info(`Found ${textLayers.length} text layers to add`);

      for (const [layerName, layerData] of textLayers) {
        const textContent = layerData['text/text'];
        
        if (textContent && textContent.trim().length > 0) {
          logger.info(`Processing text element: "${textContent}" from layer ${layerName}`);

          try {
            // Create text block
            const textBlock = instance.block.create('text');
            
            // Set text content
            await instance.block.setString(textBlock, 'text/text', textContent);
            logger.info(`✅ Text set: "${textContent}"`);
            
            // Apply original styling with strategic modifications based on campaign
            await this.applyHybridTextStyling(instance, textBlock, layerData, userIntent);
            logger.info(`✅ Styling applied for: ${layerName}`);
            
            // Set position (adjust if needed to avoid overlap with new background)
            const x = layerData['transform/x'] || layerData['position/x'] || 100;
            const y = layerData['transform/y'] || layerData['position/y'] || 100;
            
            await instance.block.setFloat(textBlock, 'position/x', x);
            await instance.block.setFloat(textBlock, 'position/y', y);
            logger.info(`✅ Position set: (${x}, ${y}) for ${layerName}`);
            
            // Add to page
            await instance.block.appendChild(pageBlock, textBlock);
            logger.info(`✅ Text element added to page: "${textContent}" at (${x}, ${y})`);
            
          } catch (textError) {
            logger.error(`❌ Failed to add text element "${textContent}":`, {
              error: textError instanceof Error ? textError.message : 'Unknown error',
              layerName,
              layerData: JSON.stringify(layerData, null, 2)
            });
          }
        }
      }

      logger.info(`✅ Completed processing ${textLayers.length} text layers for hybrid composition`);

    } catch (error) {
      logger.error('❌ Failed to add original text elements:', error);
    }
  }

  /**
   * Apply strategic text styling based on campaign intent while preserving content
   */
  private async applyHybridTextStyling(
    instance: any,
    textBlock: number,
    originalLayerData: any,
    userIntent: UserIntent
  ): Promise<void> {
    try {
      // Font selection based on campaign
      const fontStrategies = {
        vendas: 'file://C:/imgly_novo/fonts/BebasNeue Bold.otf',
        awareness: 'file://C:/imgly_novo/fonts/BebasNeue Light.otf',
        evento: 'file://C:/imgly_novo/fonts/BebasNeue Regular.otf'
      };

      // Color selection based on campaign
      const colorStrategies = {
        vendas: [
          { r: 1, g: 0, b: 0, a: 1 },      // Red
          { r: 1, g: 0.4, b: 0, a: 1 },    // Orange
          { r: 1, g: 1, b: 1, a: 1 }       // White
        ],
        awareness: [
          { r: 0, g: 0, b: 0, a: 1 },      // Black
          { r: 0.2, g: 0.2, b: 0.4, a: 1 }, // Dark Blue
          { r: 1, g: 1, b: 1, a: 1 }       // White
        ],
        evento: [
          { r: 1, g: 0.4, b: 0.8, a: 1 },  // Pink
          { r: 0.2, g: 0.8, b: 0.8, a: 1 }, // Turquoise
          { r: 0.4, g: 0.8, b: 0.2, a: 1 }  // Green
        ]
      };

      // Apply strategic font
      const strategicFont = fontStrategies[userIntent.campaign];
      await instance.block.setString(textBlock, 'text/fontUri', strategicFont);

      // Apply strategic color (cycle through colors for different text elements)
      const colors = colorStrategies[userIntent.campaign];
      const colorIndex = Math.floor(Math.random() * colors.length);
      const strategicColor = colors[colorIndex];
      
      // Apply color to text
      const fillBlock = await instance.block.getFill(textBlock);
      if (fillBlock) {
        await instance.block.setColor(fillBlock, 'fill/color/value', strategicColor);
      }

      // Apply strategic font size based on original and campaign
      const originalFontSize = originalLayerData['text/fontSize'] || originalLayerData.fontSize || 16;
      const fontSizeMultiplier = userIntent.campaign === 'vendas' ? 1.2 : 
                               userIntent.campaign === 'awareness' ? 0.95 : 1.1;
      const strategicFontSize = Math.round(originalFontSize * fontSizeMultiplier);
      await instance.block.setFloat(textBlock, 'text/fontSize', strategicFontSize);

      logger.debug(`Applied strategic styling: font=${strategicFont}, color=${JSON.stringify(strategicColor)}, size=${strategicFontSize}`);

    } catch (error) {
      logger.warn('Failed to apply strategic text styling:', error);
    }
  }

  /**
   * Analyze image using OpenAI Vision API to understand layout and content
   */
  private async analyzeImageWithVision(openaiKey: string, imageBuffer: Buffer): Promise<string> {
    try {
      const base64Image = imageBuffer.toString('base64');
      
      const visionResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Analyze this marketing design image and describe: 1) What text content is visible, 2) What products/services are being promoted, 3) What colors and visual elements are present, 4) What type of business/campaign this appears to be. Be concise and focus on content that should be preserved in a redesign.'
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/png;base64,${base64Image}`
                  }
                }
              ]
            }
          ],
          max_tokens: 300
        })
      });

      if (!visionResponse.ok) {
        logger.warn('Vision API failed, using fallback analysis');
        return 'Marketing design with business content';
      }

      const visionData = await visionResponse.json();
      const analysis = visionData.choices[0]?.message?.content || 'Marketing design with business content';
      
      logger.info('Vision analysis completed:', analysis);
      return analysis;

    } catch (error) {
      logger.warn('Vision analysis failed, using fallback:', error);
      return 'Professional marketing design with business content';
    }
  }

  /**
   * Get style parameters for AI generation based on user intent
   */
  private getStyleParameters(userIntent: UserIntent, variationIndex: number) {
    const styleMap = {
      vendas: ['bold', 'high-contrast', 'urgent'][variationIndex % 3],
      awareness: ['clean', 'professional', 'premium'][variationIndex % 3],
      evento: ['vibrant', 'energetic', 'playful'][variationIndex % 3]
    };

    return {
      style: styleMap[userIntent.campaign],
      strength: 0.75, // How much to transform the original
      quality: 'high',
      format: 'png',
      dimensions: { width: 1080, height: 1080 }
    };
  }

  /**
   * Generate image using OpenAI DALL-E for image transformation
   */
  private async generateWithNativeAI(
    instance: any,
    baseImageBuffer: Buffer,
    prompt: string,
    styleParams: any,
    outputPathBase: string,
    variationId: number
  ): Promise<{success: boolean, outputPath?: string, error?: string, processingTime?: number, fileSize?: number}> {
    try {
      const startTime = Date.now();

      logger.info(`Generating with OpenAI DALL-E for variation ${variationId}`, {
        prompt,
        style: styleParams.style
      });

      const openaiKey = (instance as any)._aiConfig?.openaiKey;
      if (!openaiKey) {
        throw new Error('OpenAI API key not configured');
      }

      // First, analyze the original image with Vision API to understand its content
      logger.info('Analyzing original design with Vision API');
      const imageAnalysis = await this.analyzeImageWithVision(openaiKey, baseImageBuffer);
      
      // Combine visual analysis with strategic prompt
      const enhancedPrompt = `${prompt}

VISUAL ANALYSIS OF ORIGINAL: ${imageAnalysis}

Create a redesigned version that maintains the core business message but transforms the visual style according to the campaign strategy. Keep text readable and maintain professional quality.`;

      logger.info(`Final enhanced prompt for variation ${variationId}:`, enhancedPrompt);

      const openaiResponse = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: enhancedPrompt,
          model: 'dall-e-3',
          n: 1,
          size: '1024x1024',
          quality: 'hd',
          response_format: 'b64_json'
        })
      });

      if (!openaiResponse.ok) {
        const errorData = await openaiResponse.json();
        throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
      }

      const openaiData = await openaiResponse.json();
      const generatedImageB64 = openaiData.data[0]?.b64_json;

      if (!generatedImageB64) {
        throw new Error('No image data received from OpenAI');
      }

      // Save the generated image
      const outputFilename = `${outputPathBase}_native_${variationId}.png`;
      const outputPath = path.join(config.output.directory, outputFilename);
      
      const imageBuffer = Buffer.from(generatedImageB64, 'base64');
      fs.writeFileSync(outputPath, imageBuffer);
      
      const processingTime = Date.now() - startTime;
      const fileSize = fs.statSync(outputPath).size;

      logger.info(`Native AI generation completed for variation ${variationId}`, {
        processingTime,
        fileSize
      });

      return {
        success: true,
        outputPath: `/output/${outputFilename}`,
        processingTime,
        fileSize
      };

    } catch (error) {
      logger.error(`Native AI generation failed for variation ${variationId}:`, {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Classify text type based on content and properties
   */
  private classifyTextType(layer: PSDLayerData): string {
    const content = layer['text/text'] || '';
    const fontSize = layer.fontSize || 12;

    if (content.includes('R$') || content.includes('$') || /\d+[.,]\d+/.test(content)) {
      return 'price';
    }
    if (fontSize > 24 || layer['text/fontWeight'] === 'bold') {
      return 'headline';
    }
    if (content.length < 20) {
      return 'label';
    }
    return 'body_text';
  }

  /**
   * Determine text context for AI understanding
   */
  private determineTextContext(layer: PSDLayerData, id: string): string {
    const content = layer['text/text'] || '';
    const layerName = id.toLowerCase();

    if (layerName.includes('titulo') || layerName.includes('headline') || layerName.includes('frase1')) {
      return 'primary_message';
    }
    if (layerName.includes('preco') || layerName.includes('valor') || content.includes('R$')) {
      return 'price';
    }
    if (layerName.includes('cta') || layerName.includes('botao') || layerName.includes('comando')) {
      return 'call_to_action';
    }
    if (layerName.includes('legal') || layerName.includes('descricao')) {
      return 'supporting_text';
    }
    return 'secondary_text';
  }

  /**
   * Classify graphic type
   */
  private classifyGraphicType(layer: PSDLayerData): string {
    const layerName = layer.name?.toLowerCase() || '';
    
    if (layerName.includes('fundo') || layerName.includes('background')) {
      return 'background';
    }
    if (layerName.includes('cor') || layerName.includes('retangulo')) {
      return 'color_element';
    }
    if (layerName.includes('logo') || layerName.includes('marca')) {
      return 'brand_element';
    }
    return 'decoration';
  }

  /**
   * Determine graphic context
   */
  private determineGraphicContext(layer: PSDLayerData, id: string): string {
    const layerName = id.toLowerCase();
    
    if (layerName.includes('cor') || layerName.includes('color')) {
      return 'brand_element';
    }
    if (layerName.includes('fundo') || layerName.includes('background')) {
      return 'background';
    }
    return 'decoration';
  }

  /**
   * Analyze visual hierarchy of text elements
   */
  private analyzeVisualHierarchy(textLayers: any[]): string[] {
    return textLayers
      .sort((a, b) => {
        // Sort by font size (largest first) and position (top first)
        const sizeA = a.style.fontSize || 12;
        const sizeB = b.style.fontSize || 12;
        if (sizeA !== sizeB) return sizeB - sizeA;
        return a.position.y - b.position.y;
      })
      .map(layer => layer.type);
  }

  /**
   * Determine overall visual weight
   */
  private determineVisualWeight(textLayers: any[], graphicLayers: any[]): string {
    const textCount = textLayers.length;
    const graphicCount = graphicLayers.length;
    
    if (textCount > graphicCount * 2) return 'text_dominant';
    if (graphicCount > textCount * 2) return 'graphic_dominant';
    return 'balanced';
  }

  /**
   * Calculate element bounds for overlap detection
   */
  private calculateElementBounds(element: { x: number; y: number; width: number; height: number }) {
    return {
      left: element.x,
      top: element.y,
      right: element.x + element.width,
      bottom: element.y + element.height,
      centerX: element.x + element.width / 2,
      centerY: element.y + element.height / 2
    };
  }

  /**
   * Extract color value from layer data
   */
  private extractColorValue(layer: any) {
    // Try different color property paths
    const colorSources = [
      layer['fill/color/value'],
      layer['text/fill/color/value'], 
      layer.fill,
      layer['text/color'],
      layer.color
    ];

    for (const colorSource of colorSources) {
      if (colorSource && typeof colorSource === 'object' && 'r' in colorSource) {
        return colorSource;
      }
    }

    // Default color
    return { r: 0, g: 0, b: 0, a: 1 };
  }

  /**
   * Check if two elements overlap
   */
  private doElementsOverlap(element1: any, element2: any): boolean {
    const bounds1 = element1.bounds || this.calculateElementBounds(element1);
    const bounds2 = element2.bounds || this.calculateElementBounds(element2);

    return !(bounds1.right < bounds2.left || 
             bounds2.right < bounds1.left || 
             bounds1.bottom < bounds2.top || 
             bounds2.bottom < bounds1.top);
  }

  /**
   * Find safe position for element to avoid overlaps
   */
  private findSafePosition(element: any, otherElements: any[], canvasWidth: number = 1080, canvasHeight: number = 1080) {
    const elementWidth = element.dimensions?.width || 200;
    const elementHeight = element.dimensions?.height || 50;
    const margin = 20;

    // Try positions in a grid
    for (let y = margin; y <= canvasHeight - elementHeight - margin; y += 60) {
      for (let x = margin; x <= canvasWidth - elementWidth - margin; x += 80) {
        const testElement = {
          ...element,
          position: { x, y },
          bounds: this.calculateElementBounds({ x, y, width: elementWidth, height: elementHeight })
        };

        const hasOverlap = otherElements.some(other => 
          other.id !== element.id && this.doElementsOverlap(testElement, other)
        );

        if (!hasOverlap) {
          return { x, y };
        }
      }
    }

    // If no safe position found, return original position
    return element.position;
  }

  /**
   * Apply AI modifications to CE.SDK blocks with intelligent property handling
   */
  private async applyModificationsToBlocks(instance: any, changes: Record<string, any>): Promise<void> {
    logger.info('Applying AI modifications to blocks', { 
      totalChanges: Object.keys(changes).length,
      layerNames: Object.keys(changes)
    });

    const allBlocks = instance.block.findAll();
    const blockMap = new Map();
    
    // Create a map of block names to IDs for faster lookup
    for (const blockId of allBlocks) {
      const blockName = instance.block.getName(blockId);
      if (blockName) {
        blockMap.set(blockName, blockId);
      }
    }

    for (const [layerName, modifications] of Object.entries(changes)) {
      const blockId = blockMap.get(layerName);
      
      if (!blockId) {
        logger.warn(`Block not found: ${layerName}`);
        continue;
      }

      logger.info(`Processing layer '${layerName}' with modifications:`, modifications);

      try {
        const blockType = instance.block.getType(blockId);
        
        for (const [propPath, value] of Object.entries(modifications)) {
          await this.applyPropertyToBlock(instance, blockId, layerName, blockType, propPath, value);
        }

        logger.info(`Successfully applied modifications to layer: ${layerName}`);
      } catch (error) {
        logger.error(`Failed to apply modifications to layer ${layerName}:`, {
          error: error instanceof Error ? error.message : 'Unknown error',
          modifications
        });
      }
    }
  }

  /**
   * Apply a single property to a block with proper type handling
   */
  private async applyPropertyToBlock(
    instance: any, 
    blockId: number, 
    layerName: string, 
    blockType: string, 
    propPath: string, 
    value: any
  ): Promise<void> {
    try {
      logger.debug(`Applying ${propPath} = ${JSON.stringify(value)} to ${layerName} (type: ${blockType})`);

      // Handle different property types with proper CE.SDK methods
      switch (propPath) {
        case 'text/text':
          if (blockType.includes('text') && typeof value === 'string') {
            await instance.block.setString(blockId, 'text/text', value);
            logger.debug(`✓ Applied text to ${layerName}: "${value}"`);
          }
          break;

        case 'text/fontUri':
          if (blockType.includes('text') && typeof value === 'string') {
            // Ensure font URI is properly formatted
            const fontUri = value.startsWith('file://') ? value : `file://${value}`;
            await instance.block.setString(blockId, 'text/fontUri', fontUri);
            logger.debug(`✓ Applied font to ${layerName}: ${fontUri}`);
          }
          break;

        case 'text/fontSize':
          if (blockType.includes('text') && typeof value === 'number') {
            await instance.block.setFloat(blockId, 'text/fontSize', value);
            logger.debug(`✓ Applied font size to ${layerName}: ${value}`);
          }
          break;

        case 'fill/color/value':
          await this.applyColorProperty(instance, blockId, layerName, blockType, value);
          break;

        case 'position/x':
          if (typeof value === 'number') {
            await instance.block.setFloat(blockId, 'position/x', value);
            logger.debug(`✓ Applied position X to ${layerName}: ${value}`);
          }
          break;

        case 'position/y':
          if (typeof value === 'number') {
            await instance.block.setFloat(blockId, 'position/y', value);
            logger.debug(`✓ Applied position Y to ${layerName}: ${value}`);
          }
          break;

        case 'transform/x':
          if (typeof value === 'number') {
            await instance.block.setFloat(blockId, 'transform/x', value);
            logger.debug(`✓ Applied transform X to ${layerName}: ${value}`);
          }
          break;

        case 'transform/y':
          if (typeof value === 'number') {
            await instance.block.setFloat(blockId, 'transform/y', value);
            logger.debug(`✓ Applied transform Y to ${layerName}: ${value}`);
          }
          break;

        default:
          // Generic property handling
          await this.applyGenericProperty(instance, blockId, layerName, propPath, value);
          break;
      }
    } catch (error) {
      logger.warn(`Failed to apply property ${propPath} to ${layerName}:`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        value,
        blockType
      });
    }
  }

  /**
   * Apply color property with comprehensive CE.SDK color handling
   */
  private async applyColorProperty(
    instance: any, 
    blockId: number, 
    layerName: string, 
    blockType: string, 
    colorValue: any
  ): Promise<void> {
    if (!colorValue || typeof colorValue !== 'object') {
      logger.warn(`Invalid color value for ${layerName}:`, colorValue);
      return;
    }

    try {
      // Ensure color values are in 0-1 range for CE.SDK
      const normalizedColor = {
        r: colorValue.r > 1 ? colorValue.r / 255 : colorValue.r,
        g: colorValue.g > 1 ? colorValue.g / 255 : colorValue.g,
        b: colorValue.b > 1 ? colorValue.b / 255 : colorValue.b,
        a: colorValue.a ?? 1
      };

      logger.info(`🎨 Attempting to apply color to ${layerName} (${blockType}):`, normalizedColor);

      let applied = false;

      if (blockType.includes('text')) {
        // Strategy 1: Text fill block
        try {
          const fillBlock = instance.block.getFill(blockId);
          if (fillBlock) {
            await instance.block.setColor(fillBlock, 'fill/color/value', normalizedColor);
            logger.info(`✅ Applied text fill color to ${layerName}:`, normalizedColor);
            applied = true;
          }
        } catch (error) {
          logger.debug(`❌ Text fill failed for ${layerName}:`, error.message);
        }

        // Strategy 2: Direct text color properties (multiple attempts)
        if (!applied) {
          const textColorPaths = [
            'text/fill/color/value',
            'text/color/value', 
            'text/color',
            'fill/color/value'
          ];

          for (const colorPath of textColorPaths) {
            try {
              await instance.block.setColor(blockId, colorPath, normalizedColor);
              logger.info(`✅ Applied text color via ${colorPath} to ${layerName}:`, normalizedColor);
              applied = true;
              break;
            } catch (error) {
              logger.debug(`❌ Text color path ${colorPath} failed for ${layerName}`);
            }
          }
        }

        // Strategy 3: Try as string property (hex format)
        if (!applied) {
          try {
            const hexColor = this.rgbaToHex(normalizedColor);
            await instance.block.setString(blockId, 'text/color', hexColor);
            logger.info(`✅ Applied text color as hex ${hexColor} to ${layerName}`);
            applied = true;
          } catch (error) {
            logger.debug(`❌ Text hex color failed for ${layerName}`);
          }
        }

      } else {
        // For graphic/shape blocks
        try {
          const fillBlock = instance.block.getFill(blockId);
          if (fillBlock) {
            await instance.block.setColor(fillBlock, 'fill/color/value', normalizedColor);
            logger.info(`✅ Applied shape color to ${layerName}:`, normalizedColor);
            applied = true;
          }
        } catch (error) {
          logger.debug(`❌ Shape fill failed for ${layerName}:`, error.message);
        }

        // Try direct color application for shapes
        if (!applied) {
          try {
            await instance.block.setColor(blockId, 'fill/color/value', normalizedColor);
            logger.info(`✅ Applied direct shape color to ${layerName}:`, normalizedColor);
            applied = true;
          } catch (error) {
            logger.debug(`❌ Direct shape color failed for ${layerName}`);
          }
        }
      }

      if (!applied) {
        logger.error(`❌ FAILED to apply any color method to ${layerName} (${blockType})`);
        
        // Log available properties for debugging
        try {
          const availableProps = instance.block.findAllProperties(blockId);
          logger.info(`Available properties for ${layerName}:`, availableProps.slice(0, 10)); // First 10 props
        } catch (error) {
          logger.debug(`Could not get properties for ${layerName}`);
        }
      }

    } catch (error) {
      logger.error(`Color application exception for ${layerName}:`, {
        error: error.message,
        blockType,
        colorValue
      });
    }
  }

  /**
   * Convert RGBA to hex format
   */
  private rgbaToHex(rgba: {r: number, g: number, b: number, a: number}): string {
    const r = Math.round((rgba.r > 1 ? rgba.r : rgba.r * 255));
    const g = Math.round((rgba.g > 1 ? rgba.g : rgba.g * 255)); 
    const b = Math.round((rgba.b > 1 ? rgba.b : rgba.b * 255));
    
    return '#' + [r, g, b].map(x => {
      const hex = x.toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('');
  }

  /**
   * Apply generic properties with type detection
   */
  private async applyGenericProperty(
    instance: any, 
    blockId: number, 
    layerName: string, 
    propPath: string, 
    value: any
  ): Promise<void> {
    try {
      if (typeof value === 'string') {
        await instance.block.setString(blockId, propPath, value);
        logger.debug(`✓ Applied string property ${propPath} to ${layerName}: ${value}`);
      } else if (typeof value === 'number') {
        await instance.block.setFloat(blockId, propPath, value);
        logger.debug(`✓ Applied number property ${propPath} to ${layerName}: ${value}`);
      } else if (typeof value === 'boolean') {
        await instance.block.setBool(blockId, propPath, value);
        logger.debug(`✓ Applied boolean property ${propPath} to ${layerName}: ${value}`);
      } else if (typeof value === 'object' && value !== null && 'r' in value) {
        await instance.block.setColor(blockId, propPath, value);
        logger.debug(`✓ Applied color property ${propPath} to ${layerName}:`, value);
      } else {
        logger.warn(`Unsupported value type for ${propPath} on ${layerName}:`, typeof value, value);
      }
    } catch (error) {
      logger.debug(`Generic property ${propPath} failed for ${layerName}:`, error);
    }
  }
}
