import { Request, Response } from 'express';
import { PSDController } from '../../controllers/PSDController';
import { PSDService } from '../../services/PSDService';

// Mock dependencies
jest.mock('../../services/PSDService');
jest.mock('../../utils/logger');

describe('PSDController', () => {
  let psdController: PSDController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockPSDService: jest.Mocked<PSDService>;

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
    
    // Create mock instance
    mockPSDService = {
      extractPSDData: jest.fn(),
      generateSingleImage: jest.fn(),
    } as any;

    // Mock the PSDService constructor to return our mock instance
    (PSDService as jest.MockedClass<typeof PSDService>).mockImplementation(() => mockPSDService);
    
    // Create controller instance AFTER setting up mocks
    psdController = new PSDController();
    
    mockRequest = {
      file: {
        originalname: 'test.psd',
        size: 1024,
        buffer: Buffer.from('mock-psd-data'),
      } as Express.Multer.File,
      body: {},
    };

    mockResponse = {
      json: jest.fn().mockReturnThis(),
      status: jest.fn().mockReturnThis(),
    };
  });

  describe('extractPSDData', () => {
    it('should extract PSD data successfully', async () => {
      const mockExtractedData = {
        TextLayer1: {
          type: '//ly.img.ubq/text',
          name: 'TextLayer1',
          text: 'Sample Text',
        },
      };

      mockPSDService.extractPSDData.mockResolvedValue(mockExtractedData);

      await psdController.extractPSDData(mockRequest as Request, mockResponse as Response);

      expect(mockPSDService.extractPSDData).toHaveBeenCalledWith(mockRequest.file?.buffer);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: mockExtractedData,
        message: 'Successfully extracted data from 1 layers',
        timestamp: expect.any(String),
      });
    });

    it('should handle missing file', async () => {
      mockRequest.file = undefined;

      await psdController.extractPSDData(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'No PSD file provided',
        timestamp: expect.any(String),
      });
    });

    it('should handle service errors', async () => {
      mockPSDService.extractPSDData.mockRejectedValue(new Error('Service error'));

      await psdController.extractPSDData(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Failed to extract PSD data',
        error: 'Service error',
        timestamp: expect.any(String),
      });
    });
  });

  describe('generateImagesBatch', () => {
    beforeEach(() => {
      mockRequest.body = {
        items: [
          {
            data: {
              TextLayer1: {
                type: '//ly.img.ubq/text',
                name: 'TextLayer1',
                text: 'Image 1 Text',
              },
            },
          },
          {
            data: {
              TextLayer1: {
                type: '//ly.img.ubq/text',
                name: 'TextLayer1',
                text: 'Image 2 Text',
              },
            },
          },
        ],
        outputPathBase: 'test_image_',
      };
    });

    it('should generate images successfully', async () => {
      mockPSDService.generateSingleImage
        .mockResolvedValueOnce({
          index: 0,
          success: true,
          outputPath: '/mock/output/test_image_0.png',
          message: 'Success',
        })
        .mockResolvedValueOnce({
          index: 1,
          success: true,
          outputPath: '/mock/output/test_image_1.png',
          message: 'Success',
        });

      await psdController.generateImagesBatch(mockRequest as Request, mockResponse as Response);

      expect(mockPSDService.generateSingleImage).toHaveBeenCalledTimes(2);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: {
          results: [
            {
              index: 0,
              success: true,
              outputPath: '/output/test_image_0.png',
              message: 'Success',
            },
            {
              index: 1,
              success: true,
              outputPath: '/output/test_image_1.png',
              message: 'Success',
            },
          ],
          totalProcessed: 2,
          successCount: 2,
          failureCount: 0,
        },
        message: 'Batch generation completed. 2 successful, 0 failed.',
        timestamp: expect.any(String),
      });
    });

    it('should handle missing file', async () => {
      mockRequest.file = undefined;

      await psdController.generateImagesBatch(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'No PSD file provided',
        timestamp: expect.any(String),
      });
    });

    it('should handle missing items', async () => {
      mockRequest.body.items = undefined;

      await psdController.generateImagesBatch(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'No image generation items provided',
        timestamp: expect.any(String),
      });
    });

    it('should handle empty items array', async () => {
      mockRequest.body.items = [];

      await psdController.generateImagesBatch(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'No image generation items provided',
        timestamp: expect.any(String),
      });
    });

    it('should handle partial failures', async () => {
      mockPSDService.generateSingleImage
        .mockResolvedValueOnce({
          index: 0,
          success: true,
          outputPath: '/mock/output/test_image_0.png',
          message: 'Success',
        })
        .mockResolvedValueOnce({
          index: 1,
          success: false,
          message: 'Generation failed',
          error: 'Service error',
        });

      await psdController.generateImagesBatch(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: {
          results: expect.arrayContaining([
            expect.objectContaining({ success: true }),
            expect.objectContaining({ success: false }),
          ]),
          totalProcessed: 2,
          successCount: 1,
          failureCount: 1,
        },
        message: 'Batch generation completed. 1 successful, 1 failed.',
        timestamp: expect.any(String),
      });
    });
  });

  describe('generateSingleImage', () => {
    beforeEach(() => {
      mockRequest.body = {
        psdPath: '/mock/path/test.psd',
        data: {
          TextLayer1: {
            type: '//ly.img.ubq/text',
            name: 'TextLayer1',
            text: 'Test Text',
          },
        },
        outputPath: 'output.png',
      };
    });

    it('should handle missing parameters', async () => {
      mockRequest.body = {};

      await psdController.generateSingleImage(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required parameters: psdPath, data, and outputPath',
        timestamp: expect.any(String),
      });
    });
  });
});