import logger from '../utils/logger';
import { PSDExtractedData, PSDLayerData, ImageGenerationResult } from '../models';

/**
 * Mock PSD Service for testing when CE.SDK is not available
 * This allows the application to run for demonstration purposes
 */
export class MockPSDService {
  async extractPSDData(fileBuffer: Buffer): Promise<PSDExtractedData> {
    logger.warn('Using MockPSDService - CE.SDK not properly configured');
    
    // Return mock data structure
    const mockData: PSDExtractedData = {
      'TextLayer1': {
        type: '//ly.img.ubq/text',
        name: 'TextLayer1',
        text: 'Sample Text Layer',
        fontSize: 24,
        fill: { r: 0, g: 0, b: 0, a: 1 },
        transform: { x: 100, y: 100, width: 200, height: 50 }
      },
      'TextLayer2': {
        type: '//ly.img.ubq/text',
        name: 'TextLayer2',
        text: 'Another Text Layer',
        fontSize: 18,
        fill: { r: 1, g: 0, b: 0, a: 1 },
        transform: { x: 100, y: 200, width: 250, height: 40 }
      },
      'GraphicLayer1': {
        type: '//ly.img.ubq/graphic',
        name: 'GraphicLayer1',
        fill: { 'fill/image/imageFileURI': 'file://path/to/image.jpg' },
        transform: { x: 50, y: 50, width: 300, height: 200 }
      }
    };

    logger.info(`Mock PSD extraction completed. Returning ${Object.keys(mockData).length} mock layers`);
    return mockData;
  }

  async generateSingleImage(
    psdBuffer: Buffer,
    layerData: PSDExtractedData,
    outputPath: string
  ): Promise<ImageGenerationResult> {
    logger.warn('Using MockPSDService - Cannot generate actual images without CE.SDK');
    
    // Create a simple placeholder image (1x1 pixel PNG)
    const fs = await import('fs');
    const path = await import('path');
    
    try {
      // Ensure output directory exists
      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Create a minimal PNG file (1x1 transparent pixel)
      const minimalPNG = Buffer.from([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
        0x00, 0x00, 0x00, 0x0D, // IHDR chunk length
        0x49, 0x48, 0x44, 0x52, // IHDR
        0x00, 0x00, 0x00, 0x01, // Width: 1
        0x00, 0x00, 0x00, 0x01, // Height: 1
        0x08, 0x06, 0x00, 0x00, 0x00, // Bit depth: 8, Color type: 6 (RGBA), Compression: 0, Filter: 0, Interlace: 0
        0x1F, 0x15, 0xC4, 0x89, // CRC
        0x00, 0x00, 0x00, 0x0A, // IDAT chunk length
        0x49, 0x44, 0x41, 0x54, // IDAT
        0x78, 0x9C, 0x62, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01, // Compressed data
        0xE2, 0x21, 0xBC, 0x33, // CRC
        0x00, 0x00, 0x00, 0x00, // IEND chunk length
        0x49, 0x45, 0x4E, 0x44, // IEND
        0xAE, 0x42, 0x60, 0x82  // CRC
      ]);

      fs.writeFileSync(outputPath, minimalPNG);

      if (fs.existsSync(outputPath)) {
        logger.info(`Mock image created: ${outputPath}`);
        return {
          index: 0,
          success: true,
          outputPath,
          message: 'Mock image generated successfully (CE.SDK not configured)',
        };
      } else {
        throw new Error('Failed to create mock image file');
      }
    } catch (error) {
      logger.error(`Error creating mock image: ${error}`);
      return {
        index: 0,
        success: false,
        message: 'Failed to generate mock image',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}