/**
 * NG Global Manpower Services
 * B2B Employers & Partner Agencies Intake Controller
 */
(function () {
  'use strict';

  window.selectPartnershipTrack = function (trackName) {
    var selectEl = document.getElementById('b2bPartnerType');
    if (selectEl && trackName) {
      selectEl.value = trackName;
    }
    var target = document.getElementById('b2b-mandate-form');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(function () {
      var companyInput = document.getElementById('b2bCompanyName');
      if (companyInput) companyInput.focus();
    }, 450);
  };

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('b2bEmployerForm');
    if (!form) return;

    var fileInput = document.getElementById('b2bDemandLetter');
    var fileLabel = document.getElementById('b2bFileNameText');
    var errorBox = document.getElementById('b2bErrorBox');
    var successBox = document.getElementById('b2bSuccessBox');
    var appRefEl = document.getElementById('b2bAppRef');
    var waLinkEl = document.getElementById('b2bWaLink');
    var submitBtn = document.getElementById('b2bSubmitBtn');

    if (fileInput && fileLabel) {
      fileInput.addEventListener('change', function () {
        var f = fileInput.files && fileInput.files[0];
        if (f) {
          var mb = (f.size / (1024 * 1024)).toFixed(2);
          fileLabel.textContent = f.name + ' (' + mb + ' MB)';
        } else {
          fileLabel.textContent = 'Upload PDF, DOC, DOCX, or Image (Max 10 MB)';
        }
      });
    }

    function showError(msg) {
      if (!errorBox) return;
      errorBox.textContent = msg || 'Please check required fields and try again.';
      errorBox.style.display = 'block';
      errorBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (errorBox) errorBox.style.display = 'none';

      var companyName = (document.getElementById('b2bCompanyName')?.value || '').trim();
      var contactName = (document.getElementById('b2bContactName')?.value || '').trim();
      var email = (document.getElementById('b2bEmail')?.value || '').trim();
      var phone = (document.getElementById('b2bPhone')?.value || '').trim();
      var country = (document.getElementById('b2bCountry')?.value || '').trim();
      var trades = (document.getElementById('b2bTrades')?.value || '').trim();
      var consent = document.getElementById('b2bConsent');

      if (!companyName || !contactName || !email || !phone || !country || !trades) {
        return showError('Please complete all required fields marked with *.');
      }
      if (consent && !consent.checked) {
        return showError('Please confirm authorization so our B2B desk can contact you.');
      }

      var originalHtml = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Submitting Mandate...</span>';
      }

      try {
        var formData = new FormData(form);
        var res = await fetch('/api/v1/employers/inquire', {
          method: 'POST',
          body: formData
        });
        var data = await res.json().catch(function () { return null; });

        if (!res.ok || !data || !data.success) {
          throw new Error((data && data.message) || 'Could not submit B2B mandate. Please try again.');
        }

        if (appRefEl && data.applicationRef) {
          appRefEl.textContent = '#' + data.applicationRef;
        }
        if (waLinkEl && data.whatsappUrl) {
          waLinkEl.href = data.whatsappUrl;
        }

        form.style.display = 'none';
        if (successBox) {
          successBox.style.display = 'block';
          successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (err) {
        showError(err.message);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalHtml;
        }
      }
    });
  });
})();
