const { body, validationResult } = require('express-validator');

// Validation runner middleware
function validate(validations) {
  return async (req, res, next) => {
    for (const validation of validations) {
      const result = await validation.run(req);
      if (result.errors.length) break;
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // If API request
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array()
      });
    }

    // For web form submissions
    return res.status(400).render('pages/400', {
      title: 'Invalid Submission',
      message: errors.array()[0].msg
    });
  };
}

const isDetailedJobApplication = (req) => {
  const src = (req.body && req.body.source) || '';
  return src === 'job_detail_page' || src === 'job_apply_page';
};

// Validation schemas
const leadValidation = [
  body('full_name').trim().notEmpty().withMessage('Full Name is mandatory.').isLength({ min: 2 }).withMessage('Please enter your full name.'),
  body('phone').trim().notEmpty().withMessage('Mobile / WhatsApp number is mandatory.').custom((val) => {
    const digits = String(val || '').replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      throw new Error('Please enter a valid mobile number (8 to 15 digits).');
    }
    return true;
  }),
  body('email').if((val, { req }) => isDetailedJobApplication(req) || Boolean(val && String(val).trim())).trim().isEmail().withMessage('Please enter a valid email address.'),
  body('city').trim().notEmpty().withMessage('Current location (City / State) is mandatory.'),
  body('experience').trim().notEmpty().withMessage('Please select your total experience level.'),
  body('current_designation').if(isDetailedJobApplication).trim().notEmpty().withMessage('Please enter your current designation or trade role.'),
  body('linkedin_url').optional({ checkFalsy: true }).trim().isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('LinkedIn URL must start with https:// or http://'),
  body('consent').if(isDetailedJobApplication).custom((val) => {
    const accepted = val === true || val === 'true' || val === '1' || val === 'on';
    if (!accepted) {
      throw new Error('Please confirm your consent to proceed with the application.');
    }
    return true;
  }),
  body('trade').trim().notEmpty().withMessage('Please select your trade or occupational skill.'),
  body('destination').trim().notEmpty().withMessage('Please select your preferred destination.')
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.')
];

const jobValidation = [
  body('title').trim().notEmpty().withMessage('Job title is required.'),
  body('category').trim().notEmpty().withMessage('Trade category is required.'),
  body('country').trim().notEmpty().withMessage('Country destination is required.'),
  body('salary_inr').trim().notEmpty().withMessage('INR salary range is required.')
];

module.exports = {
  validate,
  leadValidation,
  loginValidation,
  jobValidation
};
