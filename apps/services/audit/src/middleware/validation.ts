import { Request, Response, NextFunction } from 'express';
import * as Joi from 'joi';
import { logger } from '@apent/common';

interface ValidationRule {
  required: boolean;
  type?: 'string' | 'number' | 'boolean' | 'array' | 'object';
  min?: number;
  max?: number;
  enum?: string[];
}

interface ValidationSchema {
  [key: string]: ValidationRule;
}

export const validateRequest = (schema: ValidationSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const joiSchema: { [key: string]: Joi.Schema } = {};

      // Build Joi schema from validation rules
      for (const [field, rules] of Object.entries(schema)) {
        let fieldSchema: Joi.Schema;

        switch (rules.type) {
          case 'number':
            fieldSchema = Joi.number();
            if (rules.min !== undefined) fieldSchema = (fieldSchema as Joi.NumberSchema).min(rules.min);
            if (rules.max !== undefined) fieldSchema = (fieldSchema as Joi.NumberSchema).max(rules.max);
            break;
          case 'boolean':
            fieldSchema = Joi.boolean();
            break;
          case 'array':
            fieldSchema = Joi.array();
            break;
          case 'object':
            fieldSchema = Joi.object();
            break;
          default:
            fieldSchema = Joi.string();
            if (rules.min !== undefined) fieldSchema = (fieldSchema as Joi.StringSchema).min(rules.min);
            if (rules.max !== undefined) fieldSchema = (fieldSchema as Joi.StringSchema).max(rules.max);
            if (rules.enum) fieldSchema = (fieldSchema as Joi.StringSchema).valid(...rules.enum);
        }

        if (rules.required) {
          fieldSchema = fieldSchema.required();
        } else {
          fieldSchema = fieldSchema.optional();
        }

        joiSchema[field] = fieldSchema;
      }

      const { error, value } = Joi.object(joiSchema).validate(req.body, {
        abortEarly: false,
        allowUnknown: true
      });

      if (error) {
        const errorMessages = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }));

        logger.warn('Request validation failed:', { errors: errorMessages, body: req.body });

        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errorMessages
        });
        return;
      }

      // Replace request body with validated data
      req.body = value;
      next();
    } catch (validationError) {
      logger.error('Validation middleware error:', validationError);
      res.status(500).json({
        success: false,
        error: 'Internal validation error'
      });
    }
  };
};
