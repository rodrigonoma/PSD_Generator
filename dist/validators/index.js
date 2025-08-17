"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = exports.singleImageGenerationSchema = exports.imageGenerationSchema = exports.psdExtractSchema = void 0;
const joi_1 = __importDefault(require("joi"));
exports.psdExtractSchema = joi_1.default.object({});
exports.imageGenerationSchema = joi_1.default.object({
    items: joi_1.default.array().items(joi_1.default.object({
        data: joi_1.default.object().pattern(joi_1.default.string(), joi_1.default.object({
            type: joi_1.default.string().required(),
            name: joi_1.default.string().required(),
        }).unknown(true)).required()
    })).min(1).max(50).required(),
    outputPathBase: joi_1.default.string().pattern(/^[a-zA-Z0-9_-]+$/).required()
});
exports.singleImageGenerationSchema = joi_1.default.object({
    psdPath: joi_1.default.string().required(),
    data: joi_1.default.object().pattern(joi_1.default.string(), joi_1.default.object({
        type: joi_1.default.string().required(),
        name: joi_1.default.string().required(),
    }).unknown(true)).required(),
    outputPath: joi_1.default.string().required()
});
const validateBody = (schema) => {
    return (req, res, next) => {
        let bodyToValidate = { ...req.body };
        if (typeof req.body.items === 'string') {
            try {
                bodyToValidate.items = JSON.parse(req.body.items);
            }
            catch (e) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation error',
                    error: 'Invalid JSON in items field',
                    timestamp: new Date().toISOString()
                });
            }
        }
        const { error, value } = schema.validate(bodyToValidate);
        if (error) {
            res.status(400).json({
                success: false,
                message: 'Validation error',
                error: error.details[0]?.message || 'Invalid request data',
                timestamp: new Date().toISOString()
            });
            return;
        }
        req.body = value;
        next();
    };
};
exports.validateBody = validateBody;
//# sourceMappingURL=index.js.map