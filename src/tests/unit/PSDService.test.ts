import { PSDService } from '../../services/PSDService';
import fs from 'fs';

// Mock dependencies
jest.mock('fs');
jest.mock('@cesdk/node');
jest.mock('@imgly/psd-importer');
jest.mock('../../utils/logger');

// Import the mocked modules
import CreativeEngine from '@cesdk/node';
import { PSDParser, createPNGJSEncodeBufferToPNG } from '@imgly/psd-importer';

const mockFs = fs as jest.Mocked<typeof fs>;
const mockCreativeEngine = CreativeEngine as jest.Mocked<typeof CreativeEngine>;
const mockPSDParser = PSDParser as jest.Mocked<typeof PSDParser>;
const mockCreatePNGJSEncodeBufferToPNG = createPNGJSEncodeBufferToPNG as jest.MockedFunction<typeof createPNGJSEncodeBufferToPNG>;

describe('PSDService', () => {
  let psdService: PSDService;
  let mockPSDBuffer: Buffer;
  const outputPath = '/test/output.png';
  const mockLayerData = { 'TextLayer1': { type: 'text', name: 'TextLayer1', text: 'Sample Text' } };

  beforeEach(() => {
    jest.clearAllMocks();
    psdService = new PSDService();
    mockPSDBuffer = Buffer.from('mock-psd-data');
    
    // Setup common fs mocks
    mockFs.writeFileSync.mockImplementation(() => {});
    mockFs.existsSync.mockReturnValue(true);
  });

  describe('extractPSDData', () => {
    it('should handle extraction errors gracefully', async () => {
      // Mock CE.SDK initialization failure
      mockCreativeEngine.init = jest.fn().mockRejectedValue(new Error('CE.SDK initialization failed'));

      await expect(psdService.extractPSDData(mockPSDBuffer)).rejects.toThrow('Failed to extract PSD data');
    });

    it('should extract data when CE.SDK succeeds', async () => {
      // Mock CE.SDK instance
      const mockInstance = {
        dispose: jest.fn(),
        asset: { addLocalSource: jest.fn() },
        block: { 
          findAll: jest.fn().mockReturnValue(['block1']),
          getName: jest.fn().mockReturnValue('TestLayer'),
          getType: jest.fn().mockReturnValue('text'),
          findAllProperties: jest.fn().mockReturnValue(['text/text']),
          getString: jest.fn().mockReturnValue('Sample Text'),
          getFill: jest.fn().mockReturnValue(null),
        },
      };

      mockCreativeEngine.init = jest.fn().mockResolvedValue(mockInstance);

      // Mock PSD parser
      const mockParser = { parse: jest.fn() };
      mockPSDParser.fromFile = jest.fn().mockResolvedValue(mockParser);
      mockCreatePNGJSEncodeBufferToPNG.mockReturnValue(() => Promise.resolve(new Blob([], { type: 'image/png' })));

      const result = await psdService.extractPSDData(mockPSDBuffer);

      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
      expect(mockInstance.dispose).toHaveBeenCalled();
    });
  });

  describe('generateSingleImage', () => {
    it('should handle image generation errors', async () => {
      mockCreativeEngine.init = jest.fn().mockRejectedValue(new Error('CE.SDK initialization failed'));

      const result = await psdService.generateSingleImage(mockPSDBuffer, mockLayerData, outputPath);

      expect(result.success).toBe(false);
      expect(result.error).toBe('CE.SDK initialization failed');
    });

    it('should handle successful generation', async () => {
      const mockInstance = {
        dispose: jest.fn(),
        asset: { addLocalSource: jest.fn() },
        block: {
          findByType: jest.fn().mockReturnValue(['page-block']),
          export: jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
          findByKind: jest.fn().mockReturnValue([]),
        },
      };

      mockCreativeEngine.init = jest.fn().mockResolvedValue(mockInstance);

      const mockParser = { parse: jest.fn() };
      mockPSDParser.fromFile = jest.fn().mockResolvedValue(mockParser);
      mockCreatePNGJSEncodeBufferToPNG.mockReturnValue(() => Promise.resolve(new Blob([], { type: 'image/png' })));

      mockFs.mkdirSync.mockImplementation(() => undefined);

      const result = await psdService.generateSingleImage(mockPSDBuffer, mockLayerData, outputPath);

      expect(result.success).toBe(true);
      expect(result.outputPath).toBe(outputPath);
      expect(mockFs.writeFileSync).toHaveBeenCalled();
      expect(mockInstance.dispose).toHaveBeenCalled();
    });

    it('should handle file write errors', async () => {
      const mockInstance = {
        dispose: jest.fn(),
        asset: { addLocalSource: jest.fn() },
        block: {
          findByType: jest.fn().mockReturnValue(['page-block']),
          export: jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }),
          findByKind: jest.fn().mockReturnValue([]),
        },
      };

      mockCreativeEngine.init = jest.fn().mockResolvedValue(mockInstance);

      const mockParser = { parse: jest.fn() };
      mockPSDParser.fromFile = jest.fn().mockResolvedValue(mockParser);
      mockCreatePNGJSEncodeBufferToPNG.mockReturnValue(() => Promise.resolve(new Blob([], { type: 'image/png' })));

      mockFs.mkdirSync.mockImplementation(() => undefined);
      // Mock file doesn't exist after write
      mockFs.existsSync.mockReturnValue(false);

      const result = await psdService.generateSingleImage(mockPSDBuffer, mockLayerData, outputPath);

      expect(result.success).toBe(false);
      expect(result.error).toBe('File was not created');
    });
  });
});