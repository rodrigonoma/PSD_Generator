import Joi from 'joi';

export const psdExtractSchema = Joi.object({
  // File will be validated by multer middleware
});

export const imageGenerationSchema = Joi.object({
  items: Joi.array().items(
    Joi.object({
      data: Joi.object().pattern(
        Joi.string(),
        Joi.object({
          type: Joi.string().required(),
          name: Joi.string().required(),
        }).unknown(true) // Allow all the extracted properties from CE.SDK
      ).required()
    })
  ).min(1).max(50).required(),
  outputPathBase: Joi.string().pattern(/^[a-zA-Z0-9_-]+$/).required()
});

export const singleImageGenerationSchema = Joi.object({
  psdPath: Joi.string().required(),
  data: Joi.object().pattern(
    Joi.string(),
    Joi.object({
      type: Joi.string().required(),
      name: Joi.string().required(),
    }).unknown(true)
  ).required(),
  outputPath: Joi.string().required()
});

// Middleware function to validate request body
export const validateBody = (schema: Joi.ObjectSchema) => {
  return (req: any, res: any, next: any): void => {
    // Parse items from FormData if it's a string
    let bodyToValidate = { ...req.body };
    if (typeof req.body.items === 'string') {
      try {
        bodyToValidate.items = JSON.parse(req.body.items);
      } catch (e) {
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