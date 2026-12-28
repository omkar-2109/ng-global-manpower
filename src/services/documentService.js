const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const multer = require('multer');
const supabaseService = require('./supabaseService');

const PUBLIC_UPLOADS_ROOT = path.resolve(__dirname, '../../public/uploads');
const UPLOADS_DIR = path.join(PUBLIC_UPLOADS_ROOT, 'candidates');
const JOB_BANNERS_DIR = path.join(PUBLIC_UPLOADS_ROOT, 'job-banners');

// Ensure upload directories exist
[UPLOADS_DIR, JOB_BANNERS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// 9-slot overseas recruitment document taxonomy in strict merge order
const DOC_SLOT_CONFIG = [
  {
    key: 'resume',
    priority: 1,
    label: 'Candidate CV / Bio-Data',
    shortLabel: 'CV / Resume',
    icon: 'fa-file-lines',
    color: '#D4AF37',
    accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp',
    hint: 'PDF, DOC, DOCX, or clear image (auto-compressed)',
    maxCount: 2,
    allowWord: true
  },
  {
    key: 'certificates',
    priority: 2,
    label: 'Experience & Trade Certificates',
    shortLabel: 'Experience / Trade',
    icon: 'fa-award',
    color: '#34D399',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: 'GCC work experience, 6G/trade test cards (up to 5)',
    maxCount: 5,
    allowWord: false
  },
  {
    key: 'passport_copy',
    priority: 3,
    label: 'Passport Copy (Front, Back & ECR/ECNR)',
    shortLabel: 'Passport',
    icon: 'fa-passport',
    color: '#38BDF8',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: 'Front + address page scan or PDF (up to 4)',
    maxCount: 4,
    allowWord: false
  },
  {
    key: 'photo',
    priority: 4,
    label: 'Studio Passport Photo (White BG)',
    shortLabel: 'Studio Photo',
    icon: 'fa-camera',
    color: '#C084FC',
    accept: '.jpg,.jpeg,.png,.webp',
    hint: 'Clear white-background passport portrait',
    maxCount: 1,
    allowWord: false
  },
  {
    key: 'education_certs',
    priority: 5,
    label: 'Educational / Degree / ITI Certificates',
    shortLabel: 'Education / ITI',
    icon: 'fa-graduation-cap',
    color: '#60A5FA',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: '10th/12th/ITI/Diploma/Degree certificates (up to 3)',
    maxCount: 3,
    allowWord: false
  },
  {
    key: 'driving_license',
    priority: 6,
    label: 'Driving License (Indian / GCC)',
    shortLabel: 'Driving License',
    icon: 'fa-id-card',
    color: '#F59E0B',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: 'Front/back scan if applicable (up to 2)',
    maxCount: 2,
    allowWord: false
  },
  {
    key: 'medical_report',
    priority: 7,
    label: 'GAMCA Medical Slip / Fitness Report',
    shortLabel: 'GAMCA / Medical',
    icon: 'fa-heart-pulse',
    color: '#FB7185',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: 'GAMCA slip or approved fitness report (up to 2)',
    maxCount: 2,
    allowWord: false
  },
  {
    key: 'pcc_clearance',
    priority: 8,
    label: 'Police Clearance Certificate (PCC)',
    shortLabel: 'PCC Clearance',
    icon: 'fa-shield-halved',
    color: '#2DD4BF',
    accept: '.pdf,.jpg,.jpeg,.png,.webp',
    hint: 'PSK / SP PCC document if required by country (up to 2)',
    maxCount: 2,
    allowWord: false
  },
  {
    key: 'additional_docs',
    priority: 9,
    label: 'Offer Letter, Visa, Ticket & Other Docs',
    shortLabel: 'Other Docs',
    icon: 'fa-folder-plus',
    color: '#94A3B8',
    accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp',
    hint: 'Visa copy, client offer, flight ticket, misc docs (up to 5)',
    maxCount: 5,
    allowWord: true
  }
];

const DOC_SLOT_MAP = DOC_SLOT_CONFIG.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});

// Legacy form field aliases preserved for full backward compatibility
const FIELD_ALIASES = {
  cv: 'resume',
  passport_file: 'passport_copy',
  experience_cert: 'certificates'
};

function normalizeDocType(fieldName) {
  const raw = String(fieldName || '').trim().toLowerCase();
  if (FIELD_ALIASES[raw]) return FIELD_ALIASES[raw];
  return DOC_SLOT_MAP[raw] ? raw : 'additional_docs';
}

function getDocMeta(type) {
  const normalized = normalizeDocType(type);
  return DOC_SLOT_MAP[normalized] || DOC_SLOT_MAP.additional_docs;
}

// Sanitize candidate name for safe file naming
function sanitizeName(name) {
  if (!name) return 'Candidate';
  const cleaned = String(name)
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 50);
  return cleaned || 'Candidate';
}

// Keep WinAnsi-safe ASCII text inside pdf-lib StandardFonts
function toPdfSafeText(val, fallback = 'N/A') {
  const str = val === undefined || val === null || String(val).trim() === ''
    ? fallback
    : String(val);
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim() || fallback;
}

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const WORD_MIMES = new Set([
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);
const WORD_EXTS = new Set(['.doc', '.docx']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.memoryStorage();

const dossierMulter = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024 // 25 MB per raw scan before compression
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const canonicalType = normalizeDocType(file.fieldname);
    const meta = getDocMeta(canonicalType);

    const isImage = IMAGE_MIMES.has(mime) || IMAGE_EXTS.has(ext);
    const isPdf = mime === 'application/pdf' || ext === '.pdf';
    const isWord = WORD_EXTS.has(ext) && (WORD_MIMES.has(mime) || mime === 'application/octet-stream' || !mime);

    if (canonicalType === 'photo') {
      if (isImage) return cb(null, true);
      return cb(new Error('Candidate photo must be a JPG, PNG, or WEBP image.'));
    }

    if (isImage || isPdf) {
      return cb(null, true);
    }

    if (isWord && meta.allowWord) {
      return cb(null, true);
    }

    if (isWord) {
      return cb(new Error(`${meta.label} only accepts PDF, JPG, PNG, or WEBP. Upload Word documents under CV/Resume or Additional Docs.`));
    }

    cb(new Error(`Unsupported file "${file.originalname}" (${mime || ext}). Accepted formats: PDF, JPG, PNG, WEBP, DOC, DOCX.`));
  }
});

const ALLOWED_RESUME_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

const ALLOWED_RESUME_EXTS = new Set(['.pdf', '.doc', '.docx']);

const resumeUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB max for public candidate resume
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (ALLOWED_RESUME_EXTS.has(ext) && (ALLOWED_RESUME_MIMES.has(mime) || mime === 'application/octet-stream')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid resume format. Please upload a PDF, DOC, or DOCX file (max 10 MB).'));
    }
  }
});

const employerMandateUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB max for employer demand letter / job description
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const isPdfOrWord = ALLOWED_RESUME_EXTS.has(ext) && (ALLOWED_RESUME_MIMES.has(mime) || mime === 'application/octet-stream' || !mime);
    const isImage = IMAGE_MIMES.has(mime) || IMAGE_EXTS.has(ext);
    if (isPdfOrWord || isImage) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Upload PDF, DOC, DOCX, JPG, PNG, or WEBP (max 10 MB).'));
    }
  }
});

const dossierMulterFields = [
  ...DOC_SLOT_CONFIG.map(slot => ({ name: slot.key, maxCount: slot.maxCount })),
  { name: 'cv', maxCount: 2 },
  { name: 'passport_file', maxCount: 4 },
  { name: 'experience_cert', maxCount: 5 }
];

// Strict merge priority: 1. CV -> 2. Experience -> 3. Passport -> 4. Photo -> 5. Education -> 6. License -> 7. Medical -> 8. PCC -> 9. Others
function getDocPriority(type) {
  const normalized = normalizeDocType(type);
  const meta = DOC_SLOT_MAP[normalized];
  if (meta) return meta.priority;

  const t = String(type || '').toLowerCase();
  if (t.includes('resume') || t.includes('cv') || t.includes('bio')) return 1;
  if (t.includes('experience') || t.includes('cert')) return 2;
  if (t.includes('passport')) return 3;
  if (t.includes('photo') || t.includes('pic')) return 4;
  if (t.includes('edu') || t.includes('degree') || t.includes('diploma')) return 5;
  if (t.includes('license') || t.includes('driving')) return 6;
  if (t.includes('medical') || t.includes('gamca')) return 7;
  if (t.includes('pcc') || t.includes('police')) return 8;
  return 9;
}

async function compressImageBuffer(buffer) {
  try {
    const compressed = await sharp(buffer)
      .rotate() // Apply EXIF orientation from phone cameras before resize
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true
      })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 78, mozjpeg: true, progressive: true })
      .toBuffer();
    return { buffer: compressed, mime: 'image/jpeg', ext: '.jpg' };
  } catch (err) {
    console.warn('[DocService] Image compression fallback used:', err.message);
    return { buffer, mime: 'image/jpeg', ext: '.jpg' };
  }
}

async function compressPdfBuffer(buffer) {
  try {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    pdfDoc.setTitle('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setProducer('NG Global Document Engine');
    pdfDoc.setCreator('NG Global Document Engine');
    const compacted = Buffer.from(
      await pdfDoc.save({ useObjectStreams: true, addDefaultPage: false })
    );
    if (compacted.length > 0 && compacted.length < buffer.length) {
      return compacted;
    }
    return buffer;
  } catch (err) {
    console.warn('[DocService] PDF compaction skipped (keeping original):', err.message);
    return buffer;
  }
}

function resolveCandidateSubdir(candidate, existingSubdir = null) {
  if (existingSubdir) {
    const resolved = path.resolve(existingSubdir);
    if (resolved.startsWith(path.resolve(UPLOADS_DIR))) {
      if (!fs.existsSync(resolved)) fs.mkdirSync(resolved, { recursive: true });
      return resolved;
    }
  }
  const docs = (candidate && Array.isArray(candidate.documents)) ? candidate.documents : [];
  for (const doc of docs) {
    if (doc.path && doc.path.startsWith('/uploads/candidates/')) {
      const folderPart = doc.path.replace('/uploads/candidates/', '').split('/')[0];
      if (folderPart) {
        const absFolder = path.resolve(UPLOADS_DIR, folderPart);
        if (absFolder.startsWith(path.resolve(UPLOADS_DIR))) {
          if (!fs.existsSync(absFolder)) fs.mkdirSync(absFolder, { recursive: true });
          return absFolder;
        }
      }
    }
    if (doc.absolutePath && fs.existsSync(doc.absolutePath)) {
      return path.dirname(doc.absolutePath);
    }
  }
  if (candidate && candidate.merged_dossier_pdf && candidate.merged_dossier_pdf.startsWith('/uploads/candidates/')) {
    const folderPart = candidate.merged_dossier_pdf.replace('/uploads/candidates/', '').split('/')[0];
    if (folderPart) {
      const absFolder = path.resolve(UPLOADS_DIR, folderPart);
      if (absFolder.startsWith(path.resolve(UPLOADS_DIR))) {
        if (!fs.existsSync(absFolder)) fs.mkdirSync(absFolder, { recursive: true });
        return absFolder;
      }
    }
  }

  const safeName = sanitizeName(candidate ? candidate.full_name : 'Candidate');
  const folderName = `${safeName}_${Date.now()}`;
  const created = path.join(UPLOADS_DIR, folderName);
  if (!fs.existsSync(created)) {
    fs.mkdirSync(created, { recursive: true });
  }
  return created;
}

function getStorageKeyFromUrl(urlPath) {
  const clean = String(urlPath || '').split('?')[0];
  if (!clean.startsWith('/uploads/')) return null;
  return clean.replace(/^\/uploads\//, '');
}

async function ensureLocalUploadFile(urlPath) {
  const rel = getStorageKeyFromUrl(urlPath);
  if (!rel) return null;
  const absPath = path.resolve(PUBLIC_UPLOADS_ROOT, rel);
  if (!absPath.startsWith(PUBLIC_UPLOADS_ROOT)) return null;
  if (fs.existsSync(absPath)) return absPath;

  const remote = await supabaseService.downloadStorageFile(rel);
  if (!remote || !remote.buffer) return null;

  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, remote.buffer);
  return absPath;
}

function getAbsoluteDocPath(doc) {
  if (!doc) return null;
  if (doc.absolutePath && fs.existsSync(doc.absolutePath)) {
    return doc.absolutePath;
  }
  if (doc.path && doc.path.startsWith('/uploads/candidates/')) {
    const rel = doc.path.split('?')[0].replace('/uploads/candidates/', '');
    const candidatePath = path.resolve(UPLOADS_DIR, rel);
    if (candidatePath.startsWith(path.resolve(UPLOADS_DIR)) && fs.existsSync(candidatePath)) {
      return candidatePath;
    }
  }
  return null;
}

const documentService = {
  DOC_SLOT_CONFIG,
  DOC_SLOT_MAP,
  normalizeDocType,
  getDocMeta,
  getDocPriority,
  formatBytes,
  resolveCandidateSubdir,

  uploadFields: dossierMulter.fields(dossierMulterFields),
  adminUploadFields: dossierMulter.fields(dossierMulterFields),
  uploadFlyer: dossierMulter.single('job_flyer'),
  uploadJobGraphic: dossierMulter.single('job_graphic'),

  // Safe Express middleware wrapper returning 400 / error query cleanly on upload limit or invalid file
  handleDossierUpload(redirectOnErrorBuilder = null) {
    return (req, res, next) => {
      dossierMulter.fields(dossierMulterFields)(req, res, (err) => {
        if (!err) return next();
        const message = err.code === 'LIMIT_FILE_SIZE'
          ? 'One of the uploaded files exceeds the 25 MB limit.'
          : (err.message || 'Document upload error.');
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message });
        }
        if (typeof redirectOnErrorBuilder === 'function') {
          return res.redirect(redirectOnErrorBuilder(req, message));
        }
        req.uploadError = message;
        next(new Error(message));
      });
    };
  },

  // Conditional Multer middleware for public candidate application (supports both JSON & multipart/form-data)
  handlePublicResumeUpload(req, res, next) {
    if (!req.is('multipart/form-data')) {
      return next();
    }
    resumeUpload.single('resume')(req, res, (err) => {
      if (!err) return next();
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Resume file is too large. Maximum allowed size is 10 MB.'
        : (err.message || 'Invalid resume upload.');
      return res.status(400).json({ success: false, message });
    });
  },

  // Conditional Multer middleware for B2B employer demand letter / job description uploads
  handleEmployerMandateUpload(req, res, next) {
    if (!req.is('multipart/form-data')) {
      return next();
    }
    employerMandateUpload.single('demand_letter')(req, res, (err) => {
      if (!err) return next();
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'Demand letter file is too large. Maximum allowed size is 10 MB.'
        : (err.message || 'Invalid demand letter upload.');
      return res.status(400).json({ success: false, message });
    });
  },

  async processEmployerDocument(companyName, file) {
    if (!file || !file.buffer) return null;
    const result = await this.processCandidateFiles(`B2B_${companyName || 'Employer'}`, { additional_docs: [file] }, null, 'employer_b2b');
    return (result && Array.isArray(result.files) && result.files[0]) ? result.files[0] : null;
  },

  // Persist public applicant resume (PDF / DOC / DOCX) with PDF compaction when applicable
  async processCandidateResume(candidateName, file) {
    if (!file || !file.buffer) return null;
    const safeName = sanitizeName(candidateName);
    const timestamp = Date.now();
    const folderName = `${safeName}_${timestamp}`;
    const candidateSubdir = path.join(UPLOADS_DIR, folderName);
    if (!fs.existsSync(candidateSubdir)) {
      fs.mkdirSync(candidateSubdir, { recursive: true });
    }
    const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
    const rawSize = file.buffer.length;
    const finalBuffer = ext === '.pdf' ? await compressPdfBuffer(file.buffer) : file.buffer;
    const finalSize = finalBuffer.length;
    const savingsPct = rawSize > 0 ? Math.max(0, Math.round(((rawSize - finalSize) / rawSize) * 100)) : 0;

    const filename = `${safeName}_Resume_${timestamp}${ext}`;
    const filePath = path.join(candidateSubdir, filename);
    fs.writeFileSync(filePath, finalBuffer);

    const mimeType = file.mimetype || (ext === '.pdf' ? 'application/pdf' : 'application/octet-stream');
    const relStoragePath = `candidates/${folderName}/${filename}`;
    await supabaseService.uploadStorageFile(relStoragePath, finalBuffer, mimeType);

    return {
      id: `resume_${timestamp}`,
      type: 'resume',
      label: DOC_SLOT_MAP.resume.label,
      originalName: file.originalname || filename,
      filename,
      path: `/uploads/candidates/${folderName}/${filename}`,
      absolutePath: filePath,
      mime: mimeType,
      rawSize,
      size: finalSize,
      savingsPct,
      compressed: savingsPct > 0,
      mergeable: ext === '.pdf',
      uploadedAt: new Date().toISOString()
    };
  },

  /**
   * Process and save optional job graphic / poster flyer
   */
  async processJobGraphic(file) {
    if (!file || !file.buffer) return null;
    try {
      const filename = `job_poster_${Date.now()}.jpg`;
      const outputPath = path.join(JOB_BANNERS_DIR, filename);

      const bannerBuf = await sharp(file.buffer)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 86, mozjpeg: true, progressive: true })
        .toBuffer();

      fs.writeFileSync(outputPath, bannerBuf);
      const uploaded = await supabaseService.uploadStorageFile(`job-banners/${filename}`, bannerBuf, 'image/jpeg');
      if (!uploaded && supabaseService.isEnabled()) {
        console.warn(`[DocService] Job graphic ${filename} saved locally but Supabase Storage upload did not complete.`);
      }

      return `/uploads/job-banners/${filename}`;
    } catch (err) {
      console.error('[DocService] Error processing job graphic:', err.message);
      return null;
    }
  },

  /**
   * Process, compress, and store candidate files inside candidateSubdir
   */
  async processCandidateFiles(candidateName, filesByField, existingSubdir = null, uploadedBy = 'portal') {
    const safeName = sanitizeName(candidateName);
    const timestamp = Date.now();
    const candidateSubdir = (existingSubdir && fs.existsSync(existingSubdir))
      ? existingSubdir
      : path.join(UPLOADS_DIR, `${safeName}_${timestamp}`);

    if (!fs.existsSync(candidateSubdir)) {
      fs.mkdirSync(candidateSubdir, { recursive: true });
    }

    const actualFolderName = path.basename(candidateSubdir);
    const processedFiles = [];

    for (const [rawFieldName, files] of Object.entries(filesByField || {})) {
      if (!files || !files.length) continue;

      const canonicalType = normalizeDocType(rawFieldName);
      const slotMeta = getDocMeta(canonicalType);
      const docLabel = canonicalType.replace(/_/g, '-');

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const rawSize = file.buffer ? file.buffer.length : (file.size || 0);
        const ext = path.extname(file.originalname || '').toLowerCase();
        const mime = (file.mimetype || '').toLowerCase();
        const uniqueSuffix = `${timestamp}_${i + 1}`;
        const indexSuffix = files.length > 1 ? `_${i + 1}` : '';

        const isPdf = mime === 'application/pdf' || ext === '.pdf';
        const isWord = WORD_EXTS.has(ext) || WORD_MIMES.has(mime);

        if (isPdf) {
          const compactedBuffer = await compressPdfBuffer(file.buffer);
          const finalSize = compactedBuffer.length;
          const savingsPct = rawSize > 0 ? Math.max(0, Math.round(((rawSize - finalSize) / rawSize) * 100)) : 0;

          const filename = `${safeName}_${docLabel}${indexSuffix}_${uniqueSuffix}.pdf`;
          const filePath = path.join(candidateSubdir, filename);
          fs.writeFileSync(filePath, compactedBuffer);
          await supabaseService.uploadStorageFile(`candidates/${actualFolderName}/${filename}`, compactedBuffer, 'application/pdf');

          processedFiles.push({
            id: `${canonicalType}_${uniqueSuffix}`,
            type: canonicalType,
            label: slotMeta.label,
            originalName: file.originalname || filename,
            filename,
            path: `/uploads/candidates/${actualFolderName}/${filename}`,
            absolutePath: filePath,
            mime: 'application/pdf',
            rawSize,
            size: finalSize,
            savingsPct,
            compressed: savingsPct > 0,
            mergeable: true,
            uploadedBy,
            uploadedAt: new Date().toISOString()
          });
        } else if (isWord) {
          const safeExt = ext === '.doc' ? '.doc' : '.docx';
          const filename = `${safeName}_${docLabel}${indexSuffix}_${uniqueSuffix}${safeExt}`;
          const filePath = path.join(candidateSubdir, filename);
          fs.writeFileSync(filePath, file.buffer);
          const wordMime = mime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
          await supabaseService.uploadStorageFile(`candidates/${actualFolderName}/${filename}`, file.buffer, wordMime);

          processedFiles.push({
            id: `${canonicalType}_${uniqueSuffix}`,
            type: canonicalType,
            label: slotMeta.label,
            originalName: file.originalname || filename,
            filename,
            path: `/uploads/candidates/${actualFolderName}/${filename}`,
            absolutePath: filePath,
            mime: wordMime,
            rawSize,
            size: rawSize,
            savingsPct: 0,
            compressed: false,
            mergeable: false,
            uploadedBy,
            uploadedAt: new Date().toISOString()
          });
        } else {
          // Image scan: orient + resize <=1600px + progressive MozJPEG compression
          const { buffer: compressedBuffer } = await compressImageBuffer(file.buffer);
          const finalSize = compressedBuffer.length;
          const savingsPct = rawSize > 0 ? Math.max(0, Math.round(((rawSize - finalSize) / rawSize) * 100)) : 0;

          const filename = `${safeName}_${docLabel}${indexSuffix}_${uniqueSuffix}.jpg`;
          const filePath = path.join(candidateSubdir, filename);
          fs.writeFileSync(filePath, compressedBuffer);
          await supabaseService.uploadStorageFile(`candidates/${actualFolderName}/${filename}`, compressedBuffer, 'image/jpeg');

          processedFiles.push({
            id: `${canonicalType}_${uniqueSuffix}`,
            type: canonicalType,
            label: slotMeta.label,
            originalName: file.originalname || filename,
            filename,
            path: `/uploads/candidates/${actualFolderName}/${filename}`,
            absolutePath: filePath,
            mime: 'image/jpeg',
            rawSize,
            size: finalSize,
            savingsPct,
            compressed: savingsPct > 0,
            mergeable: true,
            uploadedBy,
            uploadedAt: new Date().toISOString()
          });
        }
      }
    }

    return {
      candidateFolder: candidateSubdir,
      files: processedFiles
    };
  },

  /**
   * Build Official Candidate Cover Sheet as Page 1 of the Master Dossier PDF
   */
  async addCandidateCoverPage(mergedDoc, candidateInfo, includedDocs, skippedWordDocs) {
    const A4_WIDTH = 595.28;
    const A4_HEIGHT = 841.89;
    const page = mergedDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    const fontRegular = await mergedDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await mergedDoc.embedFont(StandardFonts.HelveticaBold);

    const navy = rgb(0.06, 0.16, 0.26);
    const royal = rgb(0.15, 0.39, 0.92);
    const gold = rgb(0.83, 0.69, 0.22);
    const slate = rgb(0.32, 0.38, 0.45);
    const dark = rgb(0.09, 0.14, 0.22);
    const lightBg = rgb(0.96, 0.97, 0.99);
    const borderCol = rgb(0.84, 0.87, 0.92);

    // Header band
    page.drawRectangle({ x: 0, y: A4_HEIGHT - 110, width: A4_WIDTH, height: 110, color: navy });
    page.drawRectangle({ x: 0, y: A4_HEIGHT - 114, width: A4_WIDTH, height: 4, color: gold });

    // Embed crisp brand emblem seal on top-right of PDF cover page
    try {
      const sealPath = path.join(__dirname, '../../public/brand/4_Brand_Emblem_Only/ng-emblem-64px.png');
      if (fs.existsSync(sealPath)) {
        const emblemImg = await mergedDoc.embedPng(fs.readFileSync(sealPath));
        const dims = emblemImg.scale(0.65);
        page.drawRectangle({
          x: A4_WIDTH - 122,
          y: A4_HEIGHT - 88,
          width: 82,
          height: 58,
          color: rgb(1, 1, 1),
          borderColor: gold,
          borderWidth: 1.5
        });
        page.drawImage(emblemImg, {
          x: A4_WIDTH - 122 + (82 - dims.width) / 2,
          y: A4_HEIGHT - 88 + (58 - dims.height) / 2,
          width: dims.width,
          height: dims.height
        });
      }
    } catch {}

    page.drawText('NG GLOBAL MANPOWER SERVICES', {
      x: 40,
      y: A4_HEIGHT - 44,
      size: 16,
      font: fontBold,
      color: rgb(1, 1, 1)
    });
    page.drawText('OFFICIAL CANDIDATE DOSSIER & EMBASSY SUBMISSION PACKAGE', {
      x: 40,
      y: A4_HEIGHT - 66,
      size: 10,
      font: fontBold,
      color: gold
    });
    page.drawText(toPdfSafeText(`Compiled on ${new Date().toLocaleDateString('en-IN')} | www.ngglobalmp.in`), {
      x: 40,
      y: A4_HEIGHT - 88,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.8, 0.85, 0.92)
    });

    // Candidate Summary Card
    const cName = toPdfSafeText(candidateInfo.full_name, 'Candidate');
    let y = A4_HEIGHT - 150;
    page.drawText(cName.toUpperCase(), { x: 40, y, size: 18, font: fontBold, color: navy });
    y -= 20;

    const jobLine = candidateInfo.job_code
      ? `${toPdfSafeText(candidateInfo.job_title || candidateInfo.trade)} (${toPdfSafeText(candidateInfo.job_code)})`
      : toPdfSafeText(candidateInfo.trade);
    page.drawText(`Position: ${jobLine}  |  Destination: ${toPdfSafeText(candidateInfo.destination)}`, {
      x: 40,
      y,
      size: 10.5,
      font: fontBold,
      color: royal
    });

    y -= 24;
    const rows = [
      ['Application Ref', candidateInfo.id ? `#NG-${candidateInfo.id}` : 'New Submission'],
      ['Contact Phone / WA', toPdfSafeText(candidateInfo.phone)],
      ['Passport Number', toPdfSafeText(candidateInfo.passport_no, 'Not Provided')],
      ['Passport Expiry', toPdfSafeText(candidateInfo.passport_expiry, 'N/A')],
      ['Experience', toPdfSafeText(candidateInfo.experience, '1 to 2 Years')],
      ['GAMCA Medical Status', toPdfSafeText(candidateInfo.gamca_status, 'Pending')],
      ['City / Nationality', toPdfSafeText([candidateInfo.city, candidateInfo.state, candidateInfo.nationality].filter(Boolean).join(', '), 'India')],
      ['Sourcing Partner', candidateInfo.agent_username ? `Partner Agent: ${toPdfSafeText(candidateInfo.agent_username)}` : 'NG Global Direct HQ']
    ];

    const boxHeight = rows.length * 24 + 16;
    page.drawRectangle({
      x: 40,
      y: y - boxHeight,
      width: A4_WIDTH - 80,
      height: boxHeight,
      color: lightBg,
      borderColor: borderCol,
      borderWidth: 1
    });

    let rowY = y - 22;
    for (const [k, v] of rows) {
      page.drawText(toPdfSafeText(k), { x: 54, y: rowY, size: 9, font: fontBold, color: slate });
      page.drawText(toPdfSafeText(v), { x: 210, y: rowY, size: 9.5, font: fontRegular, color: dark });
      rowY -= 24;
    }

    // Document Index List
    y = y - boxHeight - 30;
    page.drawText('INCLUDED DOSSIER DOCUMENTS (STRICT VERIFICATION ORDER)', {
      x: 40,
      y,
      size: 10.5,
      font: fontBold,
      color: navy
    });
    y -= 18;

    includedDocs.forEach((doc, idx) => {
      if (y < 90) return;
      const docTitle = `${idx + 1}. ${getDocMeta(doc.type).shortLabel}: ${toPdfSafeText(doc.originalName || doc.filename)}`;
      const sizeStr = formatBytes(doc.size || 0);
      page.drawText(docTitle.slice(0, 72), { x: 46, y, size: 9, font: fontRegular, color: dark });
      page.drawText(sizeStr, { x: A4_WIDTH - 95, y, size: 8.5, font: fontBold, color: slate });
      y -= 17;
    });

    if (skippedWordDocs.length > 0 && y > 75) {
      y -= 10;
      page.drawText('SEPARATELY STORED WORD CVs / DOCS (DOWNLOAD FROM PORTAL VAULT):', {
        x: 40,
        y,
        size: 9,
        font: fontBold,
        color: rgb(0.7, 0.35, 0.05)
      });
      y -= 15;
      skippedWordDocs.forEach(wd => {
        if (y < 55) return;
        page.drawText(`- ${toPdfSafeText(wd.originalName || wd.filename)} (${formatBytes(wd.size || 0)})`, {
          x: 46,
          y,
          size: 8.5,
          font: fontRegular,
          color: slate
        });
        y -= 14;
      });
    }

    page.drawText('Verified by NG Global Manpower Services | Contacts: +91 89289 39343 / +91 80800 25670', {
      x: 40,
      y: 30,
      size: 8,
      font: fontRegular,
      color: slate
    });
  },

  /**
   * Merge candidate documents (PDF + JPG + PNG + WEBP) into a single compressed A4 Master PDF.
   * Returns { url, meta } with full compilation statistics.
   */
  async compileCandidateDossier(candidateOrName, allFiles, candidateSubdir, options = {}) {
    if (!allFiles || allFiles.length === 0 || !candidateSubdir) {
      return { url: null, meta: null };
    }

    const candidateInfo = typeof candidateOrName === 'object' && candidateOrName !== null
      ? candidateOrName
      : { full_name: String(candidateOrName || 'Candidate') };
    const safeName = sanitizeName(candidateInfo.full_name);

    const selectedSet = Array.isArray(options.selectedDocIds) && options.selectedDocIds.length > 0
      ? new Set(options.selectedDocIds.map(String))
      : null;

    const targetFiles = selectedSet
      ? allFiles.filter(f => selectedSet.has(String(f.id)) || selectedSet.has(String(f.filename)))
      : allFiles;

    if (targetFiles.length === 0) {
      return { url: null, meta: null };
    }

    const sortedFiles = [...targetFiles].sort((a, b) => getDocPriority(a.type) - getDocPriority(b.type));

    const mergeableFiles = [];
    const skippedWordDocs = [];

    for (const f of sortedFiles) {
      let abs = getAbsoluteDocPath(f);
      if (!abs && f.path) {
        abs = await ensureLocalUploadFile(f.path);
      }
      if (!abs) continue;
      const ext = path.extname(f.filename || f.originalName || '').toLowerCase();
      const mime = (f.mime || f.mimetype || '').toLowerCase();
      if (WORD_EXTS.has(ext) || WORD_MIMES.has(mime)) {
        skippedWordDocs.push(f);
      } else {
        mergeableFiles.push({ ...f, _absPath: abs });
      }
    }

    const mergedDoc = await PDFDocument.create();
    const A4_WIDTH = 595.28;
    const A4_HEIGHT = 841.89;

    const includeCoverSheet = options.includeCoverSheet !== false;
    if (includeCoverSheet && (mergeableFiles.length > 0 || skippedWordDocs.length > 0)) {
      await this.addCandidateCoverPage(mergedDoc, candidateInfo, mergeableFiles, skippedWordDocs);
    }

    let mergedDocCount = 0;

    for (const fileInfo of mergeableFiles) {
      const fileBuffer = fs.readFileSync(fileInfo._absPath);
      const mime = (fileInfo.mime || fileInfo.mimetype || '').toLowerCase();
      const ext = path.extname(fileInfo._absPath).toLowerCase();

      if (mime === 'application/pdf' || ext === '.pdf') {
        try {
          const sourcePdf = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
          const copiedPages = await mergedDoc.copyPages(sourcePdf, sourcePdf.getPageIndices());
          copiedPages.forEach(page => mergedDoc.addPage(page));
          mergedDocCount++;
        } catch (pdfErr) {
          console.error(`[DocService] Could not embed PDF ${fileInfo.filename}:`, pdfErr.message);
        }
      } else {
        try {
          let embeddedImage;
          if (mime === 'image/png' || ext === '.png') {
            try {
              embeddedImage = await mergedDoc.embedPng(fileBuffer);
            } catch {
              const { buffer: jpgBuf } = await compressImageBuffer(fileBuffer);
              embeddedImage = await mergedDoc.embedJpg(jpgBuf);
            }
          } else {
            try {
              embeddedImage = await mergedDoc.embedJpg(fileBuffer);
            } catch {
              const { buffer: jpgBuf } = await compressImageBuffer(fileBuffer);
              embeddedImage = await mergedDoc.embedJpg(jpgBuf);
            }
          }

          const page = mergedDoc.addPage([A4_WIDTH, A4_HEIGHT]);
          const margin = 32;
          const maxW = A4_WIDTH - margin * 2;
          const maxH = A4_HEIGHT - margin * 2;

          const scale = Math.min(maxW / embeddedImage.width, maxH / embeddedImage.height, 1);
          const scaledW = embeddedImage.width * scale;
          const scaledH = embeddedImage.height * scale;

          page.drawImage(embeddedImage, {
            x: (A4_WIDTH - scaledW) / 2,
            y: (A4_HEIGHT - scaledH) / 2,
            width: scaledW,
            height: scaledH
          });
          mergedDocCount++;
        } catch (imgErr) {
          console.error(`[DocService] Could not embed image ${fileInfo.filename}:`, imgErr.message);
        }
      }
    }

    if (mergedDoc.getPageCount() === 0) {
      return { url: null, meta: { pageCount: 0, mergedDocCount: 0, skippedWordDocs: skippedWordDocs.map(d => d.originalName || d.filename) } };
    }

    const mergedBytes = await mergedDoc.save({ useObjectStreams: true });
    const mergedFilename = `${safeName}_COMPLETE_DOSSIER.pdf`;
    const mergedPath = path.join(candidateSubdir, mergedFilename);
    fs.writeFileSync(mergedPath, mergedBytes);

    const folderRelative = path.basename(candidateSubdir);
    await supabaseService.uploadStorageFile(`candidates/${folderRelative}/${mergedFilename}`, Buffer.from(mergedBytes), 'application/pdf');
    const url = `/uploads/candidates/${folderRelative}/${mergedFilename}?v=${Date.now()}`;

    return {
      url,
      meta: {
        pageCount: mergedDoc.getPageCount(),
        mergedDocCount,
        fileSize: mergedBytes.length,
        includeCoverSheet,
        skippedWordDocs: skippedWordDocs.map(d => d.originalName || d.filename),
        mergedAt: new Date().toISOString()
      }
    };
  },

  // Backward-compatible wrapper returning URL string directly
  async mergeCandidateDossier(candidateName, processedFiles, candidateSubdir, options = {}) {
    const { url } = await this.compileCandidateDossier(candidateName, processedFiles, candidateSubdir, options);
    return url;
  },

  deleteCandidateDocFile(doc) {
    try {
      const storageKey = doc && doc.path ? getStorageKeyFromUrl(doc.path) : null;
      if (storageKey) {
        supabaseService.trackWrite(supabaseService.deleteStorageFile(storageKey));
      }
      const absPath = getAbsoluteDocPath(doc);
      if (absPath && fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
        return true;
      }
    } catch (err) {
      console.error('[DocService] Failed to delete file:', err.message);
    }
    return false;
  },

  removeMasterDossierFile(candidateSubdir, candidateName) {
    try {
      if (!candidateSubdir) return;
      const mergedFilename = `${sanitizeName(candidateName)}_COMPLETE_DOSSIER.pdf`;
      const folderRelative = path.basename(candidateSubdir);
      supabaseService.trackWrite(supabaseService.deleteStorageFile(`candidates/${folderRelative}/${mergedFilename}`));
      if (!fs.existsSync(candidateSubdir)) return;
      const mergedPath = path.join(candidateSubdir, mergedFilename);
      if (fs.existsSync(mergedPath)) fs.unlinkSync(mergedPath);
    } catch {}
  },

  async backupLocalJobBannersToStorage(jobs = []) {
    if (!supabaseService.isEnabled()) return 0;
    try {
      const existingRemote = await supabaseService.listStorageObjects('job-banners');
      if (!existingRemote) return 0;

      const candidateFiles = new Set();
      if (fs.existsSync(JOB_BANNERS_DIR)) {
        fs.readdirSync(JOB_BANNERS_DIR).forEach(f => {
          if (/\.(jpg|jpeg|png|webp)$/i.test(f)) candidateFiles.add(f);
        });
      }
      for (const job of jobs || []) {
        const key = getStorageKeyFromUrl(job && job.image);
        if (key && key.startsWith('job-banners/')) {
          const fname = path.basename(key);
          if (fs.existsSync(path.join(JOB_BANNERS_DIR, fname))) {
            candidateFiles.add(fname);
          }
        }
      }

      let backedUp = 0;
      for (const filename of candidateFiles) {
        if (existingRemote.has(filename)) continue;
        const absPath = path.join(JOB_BANNERS_DIR, filename);
        if (!fs.existsSync(absPath)) continue;
        const ext = path.extname(filename).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
        const ok = await supabaseService.uploadStorageFile(`job-banners/${filename}`, fs.readFileSync(absPath), mime);
        if (ok) backedUp++;
      }
      if (backedUp > 0) {
        console.log(`[Supabase Storage] Backed up ${backedUp} job poster(s) into ${supabaseService.getBucket()}/job-banners.`);
      }
      return backedUp;
    } catch (err) {
      console.warn('[DocService] Job banner cloud backup check skipped:', err.message);
      return 0;
    }
  },

  async backupLocalCandidateFilesToStorage(leads = []) {
    if (!supabaseService.isEnabled()) return 0;
    try {
      const folderSet = new Set();
      for (const lead of leads || []) {
        const docs = Array.isArray(lead && lead.documents) ? lead.documents : [];
        for (const doc of docs) {
          const rel = getStorageKeyFromUrl(doc && doc.path);
          if (rel && rel.startsWith('candidates/')) folderSet.add(rel);
        }
        const pdfRel = getStorageKeyFromUrl(lead && lead.merged_dossier_pdf);
        if (pdfRel && pdfRel.startsWith('candidates/')) folderSet.add(pdfRel);
      }

      let backedUp = 0;
      for (const rel of folderSet) {
        const absPath = path.resolve(PUBLIC_UPLOADS_ROOT, rel);
        if (!absPath.startsWith(PUBLIC_UPLOADS_ROOT) || !fs.existsSync(absPath)) continue;
        const remote = await supabaseService.downloadStorageFile(rel);
        if (remote && remote.buffer) continue;
        const ext = path.extname(absPath).toLowerCase();
        const mime = ext === '.pdf' ? 'application/pdf' : (ext === '.png' ? 'image/png' : 'image/jpeg');
        const ok = await supabaseService.uploadStorageFile(rel, fs.readFileSync(absPath), mime);
        if (ok) backedUp++;
      }
      if (backedUp > 0) {
        console.log(`[Supabase Storage] Backed up ${backedUp} candidate document(s) into ${supabaseService.getBucket()}/candidates.`);
      }
      return backedUp;
    } catch {
      return 0;
    }
  },

  deleteJobGraphicFile(graphicUrl) {
    try {
      const storageKey = getStorageKeyFromUrl(graphicUrl);
      if (!storageKey || !storageKey.startsWith('job-banners/')) return false;
      supabaseService.trackWrite(supabaseService.deleteStorageFile(storageKey));
      const absPath = path.resolve(PUBLIC_UPLOADS_ROOT, storageKey);
      if (absPath.startsWith(path.resolve(JOB_BANNERS_DIR)) && fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
      return true;
    } catch {
      return false;
    }
  },

  ensureLocalUploadFile,
  getStorageKeyFromUrl
};

module.exports = documentService;
