/**
 * NG Global Manpower Services
 * Job Detail & Dedicated Application Form Controller (Desktop + Full-Screen Mobile Sheet)
 */
(function () {
  'use strict';

  const MAX_RESUME_BYTES = 10 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];

  function getExt(name) {
    const idx = String(name || '').lastIndexOf('.');
    return idx >= 0 ? String(name).slice(idx).toLowerCase() : '';
  }

  function setFieldError(form, fieldName, message) {
    const errEl = form.querySelector(`[data-error-for="${fieldName}"]`);
    if (errEl) {
      errEl.textContent = message || '';
      errEl.style.display = message ? 'block' : 'none';
    }
    const input = form.querySelector(`[name="${fieldName}"]`);
    if (input) {
      input.classList.toggle('is-invalid', Boolean(message));
    }
  }

  function clearAllErrors(form, banner) {
    if (banner) {
      banner.style.display = 'none';
      banner.textContent = '';
    }
    form.querySelectorAll('.field-error-msg').forEach(el => {
      el.textContent = '';
      el.style.display = 'none';
    });
    form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  }

  function validateForm(form) {
    let valid = true;
    const getVal = (name) => {
      const el = form.querySelector(`[name="${name}"]`);
      return el ? String(el.value || '').trim() : '';
    };

    const fullName = getVal('full_name');
    if (fullName.length < 2) {
      setFieldError(form, 'full_name', 'Please enter your full legal name (minimum 2 characters).');
      valid = false;
    }

    const phoneDigits = getVal('phone').replace(/\D/g, '');
    if (phoneDigits.length < 8 || phoneDigits.length > 15) {
      setFieldError(form, 'phone', 'Please enter a valid 8 to 15 digit mobile / WhatsApp number.');
      valid = false;
    }

    const email = getVal('email');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError(form, 'email', 'Please enter a valid email address.');
      valid = false;
    }

    const city = getVal('city');
    if (city.length < 2) {
      setFieldError(form, 'city', 'Please enter your current city and state.');
      valid = false;
    }

    const designation = getVal('current_designation');
    if (designation.length < 2) {
      setFieldError(form, 'current_designation', 'Please enter your current designation or trade role.');
      valid = false;
    }

    const linkedin = getVal('linkedin_url');
    if (linkedin && !/^https?:\/\/[^\s]+$/i.test(linkedin)) {
      setFieldError(form, 'linkedin_url', 'LinkedIn profile URL must start with https:// or http://');
      valid = false;
    }

    const fileInput = form.querySelector('input[type="file"][name="resume"]');
    if (fileInput && fileInput.files && fileInput.files.length > 0) {
      const file = fileInput.files[0];
      const ext = getExt(file.name);
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setFieldError(form, 'resume', 'Only PDF, DOC, or DOCX resume files are accepted.');
        valid = false;
      } else if (file.size > MAX_RESUME_BYTES) {
        setFieldError(form, 'resume', 'Resume file must be 10 MB or smaller.');
        valid = false;
      }
    }

    const consentEl = form.querySelector('input[name="consent"]');
    if (consentEl && !consentEl.checked) {
      setFieldError(form, 'consent', 'Please check the consent box before submitting.');
      valid = false;
    }

    return valid;
  }

  function initApplicationForm(form) {
    if (!form || form.dataset.initialized === '1') return;
    form.dataset.initialized = '1';

    const prefix = form.getAttribute('data-prefix') || 'jobApp';
    const errBanner = document.getElementById(`${prefix}ErrorBanner`);
    const succBox = document.getElementById(`${prefix}SuccessBox`);
    const submitBtn = document.getElementById(`${prefix}SubmitBtn`);
    const fileInput = form.querySelector('input[type="file"][name="resume"]');
    const statusEl = document.getElementById(`${prefix}ResumeStatus`);
    let isSubmitting = false;

    if (fileInput && statusEl) {
      fileInput.addEventListener('change', () => {
        setFieldError(form, 'resume', '');
        if (fileInput.files && fileInput.files.length > 0) {
          const f = fileInput.files[0];
          const ext = getExt(f.name);
          if (!ALLOWED_EXTENSIONS.includes(ext)) {
            setFieldError(form, 'resume', 'Invalid format. Please choose a PDF, DOC, or DOCX file.');
            statusEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i><span>Unsupported file type selected</span>';
            return;
          }
          if (f.size > MAX_RESUME_BYTES) {
            setFieldError(form, 'resume', 'File exceeds 10 MB limit.');
            statusEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i><span>File is larger than 10 MB</span>';
            return;
          }
          const kb = Math.max(1, Math.round(f.size / 1024));
          statusEl.innerHTML = `<i class="fa-solid fa-file-circle-check" style="color:#059669;"></i><span><strong>${f.name}</strong> (${kb} KB)</span>`;
        } else {
          statusEl.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i><span>Tap to choose PDF, DOC, or DOCX resume</span>';
        }
      });
    }

    // Keyboard-safe scroll on mobile focus so keyboard never covers active fields
    form.addEventListener('focusin', (e) => {
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        setTimeout(() => {
          if (window.innerWidth < 1024) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 250);
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      clearAllErrors(form, errBanner);
      if (!validateForm(form)) {
        const firstErr = form.querySelector('.is-invalid, .field-error-msg[style*="block"]');
        if (firstErr) {
          firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      isSubmitting = true;
      const origHtml = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>Submitting Application...</span>';
      }

      try {
        const formData = new FormData(form);
        const res = await fetch('/api/v1/leads', {
          method: 'POST',
          body: formData
        });
        const json = await res.json();

        if (res.ok && json.success) {
          form.style.display = 'none';
          const refEl = document.getElementById(`${prefix}AppRef`);
          const waBtn = document.getElementById(`${prefix}WaConfirmBtn`);
          const waSecBtn = document.getElementById(`${prefix}WaSecondaryBtn`);
          if (refEl) refEl.textContent = '#' + (json.applicationRef || 'NG-LEAD');
          if (waBtn && json.whatsappUrl) waBtn.href = json.whatsappUrl;
          if (waSecBtn && json.whatsappUrlSecondary) waSecBtn.href = json.whatsappUrlSecondary;
          if (succBox) {
            succBox.style.display = 'block';
            succBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          if (typeof confetti === 'function') {
            confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
          }
        } else {
          if (Array.isArray(json.errors)) {
            json.errors.forEach(err => {
              if (err.path) setFieldError(form, err.path, err.msg);
            });
          }
          if (errBanner) {
            errBanner.textContent = json.message || 'Please check the highlighted fields and try again.';
            errBanner.style.display = 'block';
            errBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origHtml;
          }
        }
      } catch (err) {
        if (errBanner) {
          errBanner.textContent = 'Connection error while submitting. Your details are preserved—please try again or contact us on WhatsApp.';
          errBanner.style.display = 'block';
        }
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origHtml;
        }
      }
    });
  }

  window.openMobileApplySheet = function () {
    const sheet = document.getElementById('mobileApplySheet');
    if (!sheet) return;
    sheet.classList.add('active');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      const firstInput = sheet.querySelector('input[name="full_name"]');
      if (firstInput) firstInput.focus();
    }, 220);
  };

  window.closeMobileApplySheet = function () {
    const sheet = document.getElementById('mobileApplySheet');
    if (!sheet) return;
    sheet.classList.remove('active');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.ng-job-application-form').forEach(initApplicationForm);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMobileApplySheet();
    }
  });
})();
