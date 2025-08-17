"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockPSDService = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
class MockPSDService {
    async extractPSDData(fileBuffer) {
        logger_1.default.warn('Using MockPSDService - CE.SDK not properly configured');
        const mockData = {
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
        logger_1.default.info(`Mock PSD extraction completed. Returning ${Object.keys(mockData).length} mock layers`);
        return mockData;
    }
    async generateSingleImage(psdBuffer, layerData, outputPath) {
        logger_1.default.warn('Using MockPSDService - Cannot generate actual images without CE.SDK');
        const fs = await Promise.resolve().then(() => __importStar(require('fs')));
        const path = await Promise.resolve().then(() => __importStar(require('path')));
        try {
            const outputDir = path.dirname(outputPath);
            if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
            }
            const minimalPNG = Buffer.from([
                0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D,
                0x49, 0x48, 0x44, 0x52,
                0x00, 0x00, 0x00, 0x01,
                0x00, 0x00, 0x00, 0x01,
                0x08, 0x06, 0x00, 0x00, 0x00,
                0x1F, 0x15, 0xC4, 0x89,
                0x00, 0x00, 0x00, 0x0A,
                0x49, 0x44, 0x41, 0x54,
                0x78, 0x9C, 0x62, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01,
                0xE2, 0x21, 0xBC, 0x33,
                0x00, 0x00, 0x00, 0x00,
                0x49, 0x45, 0x4E, 0x44,
                0xAE, 0x42, 0x60, 0x82
            ]);
            fs.writeFileSync(outputPath, minimalPNG);
            if (fs.existsSync(outputPath)) {
                logger_1.default.info(`Mock image created: ${outputPath}`);
                return {
                    index: 0,
                    success: true,
                    outputPath,
                    message: 'Mock image generated successfully (CE.SDK not configured)',
                };
            }
            else {
                throw new Error('Failed to create mock image file');
            }
        }
        catch (error) {
            logger_1.default.error(`Error creating mock image: ${error}`);
            return {
                index: 0,
                success: false,
                message: 'Failed to generate mock image',
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
}
exports.MockPSDService = MockPSDService;
//# sourceMappingURL=MockPSDService.js.map