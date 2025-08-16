import path from 'path';
import fs from 'fs';
import CreativeEngine from '@cesdk/node';
import { PSDParser, createPNGJSEncodeBufferToPNG } from '@imgly/psd-importer';
import { PNG } from 'pngjs';
import config from '../config';
import logger from '../utils/logger';
import { PSDExtractedData, PSDLayerData, ImageGenerationResult } from '../models';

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
                    if (fillPropPath.includes('color')) {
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
        return extractedData;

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
    const allBlocks = [
      ...(await instance.block.findByKind('//ly.img.ubq/text')),
      ...(await instance.block.findByKind('//ly.img.ubq/graphic')),
    ];

    for (const blockId of allBlocks) {
      const blockName = await instance.block.getName(blockId);
      if (!blockName || !layerData[blockName]) continue;

      const modifications = layerData[blockName];
      
      try {
        // Apply text modifications
        if (modifications.text !== undefined) {
          await instance.block.setString(blockId, 'text/text', modifications.text);
        }
        
        if (modifications.fontSize !== undefined) {
          await instance.block.setFloat(blockId, 'text/fontSize', modifications.fontSize);
        }

        // Apply color modifications
        if (modifications.fill && typeof modifications.fill === 'object' && 'r' in modifications.fill) {
          const fillBlock = await instance.block.getFill(blockId);
          if (fillBlock) {
            await instance.block.setFloat(fillBlock, 'fill/solid/color/r', modifications.fill.r);
            await instance.block.setFloat(fillBlock, 'fill/solid/color/g', modifications.fill.g);
            await instance.block.setFloat(fillBlock, 'fill/solid/color/b', modifications.fill.b);
            await instance.block.setFloat(fillBlock, 'fill/solid/color/a', modifications.fill.a);
          }
        }

        // Apply transform modifications
        if (modifications.transform) {
          await instance.block.setFloat(blockId, 'transform/x', modifications.transform.x);
          await instance.block.setFloat(blockId, 'transform/y', modifications.transform.y);
          await instance.block.setFloat(blockId, 'transform/width', modifications.transform.width);
          await instance.block.setFloat(blockId, 'transform/height', modifications.transform.height);
        }

        logger.debug(`Applied modifications to layer: ${blockName}`);
      } catch (error) {
        logger.warn(`Failed to apply modifications to layer ${blockName}:`, error);
      }
    }
  }
}