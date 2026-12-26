import confetti from 'canvas-confetti';

export class BookingModal {
  constructor() {
    this.modal = document.getElementById('booking-modal');
    this.openButtons = document.querySelectorAll('[data-open-booking]');
    this.closeButton = document.getElementById('booking-modal-close');
    this.backdrop = document.getElementById('booking-modal-backdrop');
    this.modalForm = document.getElementById('booking-form');
    this.inlineForm = document.getElementById('inline-booking-form');
    this.successView = document.getElementById('booking-success-view');
    this.gradeSelect = document.getElementById('field-student-grade');

    this.currentTimezone = 'CT'; // Central Time (Texas default)
    this.selectedSlot = 'Tomorrow 5:00 PM CST';

    this.slotsByTz = {
      'ET': ['Tomorrow 6:00 PM EST', 'Tomorrow 7:30 PM EST', 'Saturday 11:30 AM EST', 'Saturday 3:00 PM EST', 'Sunday 2:00 PM EST'],
      'CT': ['Tomorrow 5:00 PM CST', 'Tomorrow 6:30 PM CST', 'Saturday 10:30 AM CST', 'Saturday 2:00 PM CST', 'Sunday 1:00 PM CST'],
      'MT': ['Tomorrow 4:00 PM MST', 'Tomorrow 5:30 PM MST', 'Saturday 9:30 AM MST', 'Saturday 1:00 PM MST', 'Sunday 12:00 PM MST'],
      'PT': ['Tomorrow 3:00 PM PST', 'Tomorrow 4:30 PM PST', 'Saturday 8:30 AM PST', 'Saturday 12:00 PM PST', 'Sunday 11:00 AM PST']
    };

    this.lastBooking = null;
    this.lastSubmitTime = 0;
    this.isSubmitting = false;
    // Sends booking emails directly to Team.mathdiya@gmail.com (works on GitHub Pages, Hostinger & GoDaddy).
    // Note: FormSubmit sends one activation confirmation email on the very first live submission.
    this.emailEndpoint = 'https://formsubmit.co/ajax/Team.mathdiya@gmail.com';

    this.init();
    this.initVault();
  }

  // Sanitize helper to prevent any HTML injection
  sanitize(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  init() {
    // Open triggers
    this.openButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const preGrade = btn.getAttribute('data-grade');
        if (preGrade && this.gradeSelect) {
          this.gradeSelect.value = preGrade;
        }
        this.open();
      });
    });

    // Close triggers
    if (this.closeButton) {
      this.closeButton.addEventListener('click', () => this.close());
    }
    if (this.backdrop) {
      this.backdrop.addEventListener('click', () => this.close());
    }

    // Escape key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && !this.modal.classList.contains('hidden')) {
        this.close();
      }
    });

    // Timezone selector buttons across both modal and inline form
    document.querySelectorAll('.tz-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const tz = btn.getAttribute('data-tz');
        this.currentTimezone = tz;

        // Sync all tz buttons of same timezone
        document.querySelectorAll('.tz-pill').forEach(b => {
          if (b.getAttribute('data-tz') === tz) {
            b.classList.add('active');
          } else {
            b.classList.remove('active');
          }
        });

        this.renderAllSlots();
      });
    });

    this.renderAllSlots();

    // Modal Form Submission with Honeypot, Validation & Email Dispatch
    if (this.modalForm) {
      this.modalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (this.isSubmitting) return;

        // Anti-spam submission throttle (8s)
        const now = Date.now();
        if (now - this.lastSubmitTime < 8000) {
          alert('A booking inquiry was recently sent. Please wait a moment before sending another.');
          return;
        }

        // Honeypot check for bots
        const hp = document.getElementById('field-hp')?.value;
        if (hp) {
          console.warn('Bot detected via modal honeypot.');
          return;
        }

        const pName = document.getElementById('field-parent-name')?.value.trim();
        const sName = document.getElementById('field-student-name')?.value.trim();
        const sGrade = document.getElementById('field-student-grade')?.value;
        const pEmail = document.getElementById('field-parent-email')?.value.trim();
        const pPhone = document.getElementById('field-parent-phone')?.value.trim();

        if (!this.validateInputs(pName, sName, pEmail, pPhone)) return;

        await this.processSubmission(this.modalForm, { parentName: pName, studentName: sName, grade: sGrade, email: pEmail, phone: pPhone }, false);
      });
    }

    // Inline Form Submission with Honeypot, Validation & Email Dispatch
    if (this.inlineForm) {
      this.inlineForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (this.isSubmitting) return;

        // Anti-spam submission throttle (8s)
        const now = Date.now();
        if (now - this.lastSubmitTime < 8000) {
          alert('A booking inquiry was recently sent. Please wait a moment before sending another.');
          return;
        }

        // Honeypot check for bots
        const hp = document.getElementById('inline-field-hp')?.value;
        if (hp) {
          console.warn('Bot detected via inline honeypot.');
          return;
        }

        const pName = document.getElementById('inline-field-parent-name')?.value.trim();
        const sName = document.getElementById('inline-field-student-name')?.value.trim();
        const sGrade = document.getElementById('inline-field-student-grade')?.value;
        const pEmail = document.getElementById('inline-field-parent-email')?.value.trim();
        const pPhone = document.getElementById('inline-field-parent-phone')?.value.trim();

        if (!this.validateInputs(pName, sName, pEmail, pPhone)) return;

        await this.processSubmission(this.inlineForm, { parentName: pName, studentName: sName, grade: sGrade, email: pEmail, phone: pPhone }, true);
      });
    }

    // Calendar Invite (.ics download) Action Button
    const calBtn = document.getElementById('conf-calendar-btn');
    if (calBtn) {
      calBtn.addEventListener('click', () => {
        if (this.lastBooking) {
          this.downloadCalendarInvite(this.lastBooking);
        }
      });
    }

    // Reset button in success view
    const newBookingBtn = document.getElementById('book-another-btn');
    if (newBookingBtn) {
      newBookingBtn.addEventListener('click', () => {
        if (this.modalForm) {
          this.modalForm.reset();
          this.modalForm.classList.remove('hidden');
        }
        if (this.successView) {
          this.successView.classList.add('hidden');
        }
        this.renderAllSlots();
      });
    }
  }

  validateInputs(parentName, studentName, email, phone) {
    if (!parentName || parentName.length < 2) {
      alert("Please enter a valid Parent Name (at least 2 letters).");
      return false;
    }
    if (!studentName || studentName.length < 2) {
      alert("Please enter a valid Student Name (at least 2 letters).");
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      alert("Please enter a valid email address (e.g. parent@gmail.com).");
      return false;
    }
    const digitsOnly = (phone || '').replace(/\D/g, '');
    if (digitsOnly.length < 7) {
      alert("Please enter a valid phone or WhatsApp number (minimum 7-10 digits).");
      return false;
    }
    return true;
  }

  async processSubmission(formEl, bookingData, openModalAfter) {
    const submitBtn = formEl.querySelector('button[type="submit"]');
    const originalHtml = submitBtn ? submitBtn.innerHTML : '';

    this.isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>Sending Request...</span>';
    }

    this.lastSubmitTime = Date.now();
    const record = this.saveBooking(bookingData);

    let emailSent = false;
    try {
      const response = await fetch(this.emailEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _subject: `New MathDiya Assessment Booking — ${record.studentName} (${record.grade})`,
          _template: 'table',
          _captcha: 'false',
          _replyto: record.email,
          'Booking ID': record.id,
          'Parent Name': record.parentName,
          'Student Name': record.studentName,
          'Grade': record.grade,
          'Parent Email': record.email,
          'Phone / WhatsApp': record.phone,
          'Preferred Slot': `${record.slot} (${record.timezone})`,
          'Submitted At': record.createdAt
        })
      });

      if (response.ok) {
        const result = await response.json().catch(() => ({}));
        emailSent = result.success === true || result.success === 'true' || response.status === 200;
      }
    } catch (err) {
      console.warn('Email dispatch error:', err);
      emailSent = false;
    } finally {
      this.isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
      }
    }

    if (openModalAfter) this.open();
    this.displaySuccess(record.parentName, record.studentName, record.grade, record.email, record.phone, emailSent);
  }

  saveBooking(bookingData) {
    const record = {
      id: 'MD-' + Date.now().toString(36).toUpperCase(),
      createdAt: new Date().toISOString(),
      slot: this.selectedSlot,
      timezone: this.currentTimezone,
      ...bookingData
    };

    this.lastBooking = record;

    try {
      const existing = JSON.parse(localStorage.getItem('mathdiya_leads_vault') || '[]');
      existing.unshift(record);
      localStorage.setItem('mathdiya_leads_vault', JSON.stringify(existing));
    } catch (err) {
      console.warn('LocalStorage save error:', err);
    }

    return record;
  }

  // Neutralize CSV formula injection (Excel / Google Sheets) and quote safely
  escapeCsvCell(value) {
    let str = String(value ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  // RFC 5545 escaping + CRLF stripping for .ics fields
  escapeIcsText(value) {
    return String(value ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, ' ')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  // Convert a selected slot string like "Saturday 10:30 AM CST" into accurate UTC Date
  parseSlotToDate(slotText, timezoneCode) {
    const tzOffsetsHours = {
      'ET': -5, // EST
      'CT': -6, // CST
      'MT': -7, // MST
      'PT': -8  // PST
    };
    const offsetHours = tzOffsetsHours[timezoneCode] ?? -6;

    const now = new Date();
    let targetDate = new Date(now.getTime() + 24 * 3600 * 1000); // Default: tomorrow

    const lower = String(slotText || '').toLowerCase();
    if (lower.includes('saturday')) {
      const daysUntilSat = (6 - now.getDay() + 7) % 7 || 7;
      targetDate = new Date(now.getTime() + daysUntilSat * 24 * 3600 * 1000);
    } else if (lower.includes('sunday')) {
      const daysUntilSun = (0 - now.getDay() + 7) % 7 || 7;
      targetDate = new Date(now.getTime() + daysUntilSun * 24 * 3600 * 1000);
    }

    let hour = 17;
    let minute = 0;
    const timeMatch = String(slotText || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      minute = parseInt(timeMatch[2], 10);
      const meridiem = timeMatch[3].toUpperCase();
      if (meridiem === 'PM' && hour !== 12) hour += 12;
      if (meridiem === 'AM' && hour === 12) hour = 0;
    }

    // Build UTC timestamp corresponding to the chosen US standard-time wall clock
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();
    const day = targetDate.getDate();
    return new Date(Date.UTC(year, month, day, hour - offsetHours, minute, 0));
  }

  downloadCalendarInvite(booking) {
    const now = new Date();
    const dtStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    const startDate = this.parseSlotToDate(booking.slot, booking.timezone);
    const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);

    const toIcsDate = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    const safeStudent = this.escapeIcsText(booking.studentName);
    const safeGrade = this.escapeIcsText(booking.grade);
    const safeSlot = this.escapeIcsText(booking.slot);
    const safeTz = this.escapeIcsText(booking.timezone);
    const safeParent = this.escapeIcsText(booking.parentName);
    const safeId = String(booking.id || Date.now()).replace(/[^A-Za-z0-9_-]/g, '');

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MathDiya Education//Diagnostic Assessment//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:REQUEST',
      'BEGIN:VEVENT',
      `UID:mathdiya-${safeId}@mathdiya.com`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${toIcsDate(startDate)}`,
      `DTEND:${toIcsDate(endDate)}`,
      `SUMMARY:MathDiya Free Diagnostic Class - ${safeStudent} (${safeGrade})`,
      `DESCRIPTION:Free 30-minute diagnostic math assessment with certified MathDiya teacher.\\nSlot: ${safeSlot} (${safeTz})\\nParent: ${safeParent}\\nContact: Team.mathdiya@gmail.com\\nPhone/WhatsApp: +91 80192 48889\\nWebsite: https://mathdiya.com`,
      'LOCATION:Online Live Classroom (Meeting Link sent via WhatsApp/Email)',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeFileName = (booking.studentName || 'Student').replace(/[^A-Za-z0-9_-]+/g, '_');
    a.download = `MathDiya_Class_${safeFileName}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  renderAllSlots() {
    this.renderSlotContainer('modal-slot-picker-container');
    this.renderSlotContainer('inline-slot-picker-container');
  }

  renderSlotContainer(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const slots = this.slotsByTz[this.currentTimezone] || this.slotsByTz['CT'];
    container.innerHTML = '';

    slots.forEach((slot, idx) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `slot-pill ${idx === 0 ? 'selected' : ''}`;
      pill.textContent = slot;
      pill.addEventListener('click', () => {
        document.querySelectorAll(`#${containerId} .slot-pill`).forEach(p => p.classList.remove('selected'));
        pill.classList.add('selected');
        this.selectedSlot = slot;
      });
      container.appendChild(pill);
    });

    if (slots.length > 0) {
      this.selectedSlot = slots[0];
    }
  }

  open() {
    if (!this.modal) return;
    this.modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  close() {
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  displaySuccess(parentName, studentName, grade, email, phone, emailSent = false) {
    const headingEl = document.getElementById('conf-heading');
    const messageEl = document.getElementById('conf-message');

    if (headingEl && messageEl) {
      if (emailSent) {
        headingEl.textContent = 'Assessment Request Sent!';
        messageEl.textContent = 'Thank you! Your request has been emailed to our team at Team.mathdiya@gmail.com. You can also confirm instantly on WhatsApp or add the session to your calendar below.';
      } else {
        headingEl.textContent = 'Almost Done — Confirm via WhatsApp';
        messageEl.textContent = 'We saved your details locally, but automatic email delivery could not be completed right now. Please tap Send via WhatsApp below so our team receives your booking immediately.';
      }
    }

    document.getElementById('conf-parent').textContent = parentName || 'Valued Parent';
    document.getElementById('conf-student').textContent = `${studentName || 'Student'} (${grade || 'Grade 5'})`;
    document.getElementById('conf-slot').textContent = `${this.selectedSlot} (${this.currentTimezone})`;
    document.getElementById('conf-contact').textContent = `${email || ''} • ${phone || ''}`;

    // Configure WhatsApp direct dispatch button with complete booking summary
    const waText = encodeURIComponent(
      `Hello MathDiya Team!\n` +
      `I have booked a Free 30-Minute Math Diagnostic Assessment.\n\n` +
      `Parent: ${parentName}\n` +
      `Student: ${studentName} (${grade})\n` +
      `Selected Slot: ${this.selectedSlot} (${this.currentTimezone})\n` +
      `Contact: ${email} | ${phone}\n\n` +
      `Please confirm our live classroom meeting link.`
    );

    const waBtn = document.getElementById('conf-whatsapp-btn');
    if (waBtn) {
      waBtn.href = `https://api.whatsapp.com/send?phone=918019248889&text=${waText}`;
    }

    if (this.modalForm) this.modalForm.classList.add('hidden');
    if (this.successView) this.successView.classList.remove('hidden');

    try {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#0A9155', '#F08A24', '#F7C948', '#D7262B']
      });
    } catch (err) {
      console.log('Confetti rendered');
    }
  }

  // Teacher / Admin Lead Vault (Stored Locally with CSV Export & Confidentiality PIN Gate)
  initVault() {
    const vaultModal = document.getElementById('lead-vault-modal');
    const openVaultBtn = document.getElementById('open-vault-btn');
    const closeVaultBtn = document.getElementById('close-vault-modal');
    const exportCsvBtn = document.getElementById('export-vault-csv');
    const clearVaultBtn = document.getElementById('clear-vault-btn');
    const vaultBackdrop = document.getElementById('vault-modal-backdrop');
    const pinGate = document.getElementById('vault-pin-gate');
    const contentPanel = document.getElementById('vault-content-panel');
    const pinInput = document.getElementById('vault-pin-input');
    const pinSubmit = document.getElementById('vault-pin-submit');
    const pinError = document.getElementById('vault-pin-error');

    const openVaultSecurely = () => {
      if (!vaultModal) return;
      vaultModal.classList.remove('hidden');
      const isAuth = sessionStorage.getItem('mathdiya_vault_auth') === 'true';
      if (isAuth) {
        if (pinGate) pinGate.classList.add('hidden');
        if (contentPanel) contentPanel.classList.remove('hidden');
        this.renderVault();
      } else {
        if (pinGate) pinGate.classList.remove('hidden');
        if (contentPanel) contentPanel.classList.add('hidden');
        if (pinInput) {
          pinInput.value = '';
          setTimeout(() => pinInput.focus(), 100);
        }
      }
    };

    // Shortcut: Ctrl + Shift + L to open vault securely
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        openVaultSecurely();
      }
    });

    if (openVaultBtn) {
      openVaultBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openVaultSecurely();
      });
    }

    if (pinSubmit && pinInput) {
      const handlePin = () => {
        const val = pinInput.value.trim();
        if (val === '2026') {
          sessionStorage.setItem('mathdiya_vault_auth', 'true');
          if (pinError) pinError.classList.add('hidden');
          if (pinGate) pinGate.classList.add('hidden');
          if (contentPanel) contentPanel.classList.remove('hidden');
          this.renderVault();
        } else {
          if (pinError) pinError.classList.remove('hidden');
          pinInput.value = '';
          pinInput.focus();
        }
      };

      pinSubmit.addEventListener('click', handlePin);
      pinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handlePin();
        }
      });
    }

    if (closeVaultBtn && vaultModal) {
      closeVaultBtn.addEventListener('click', () => vaultModal.classList.add('hidden'));
    }

    if (vaultBackdrop && vaultModal) {
      vaultBackdrop.addEventListener('click', () => vaultModal.classList.add('hidden'));
    }

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => this.exportVaultToCsv());
    }

    if (clearVaultBtn) {
      clearVaultBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear all locally stored parent inquiries?')) {
          localStorage.removeItem('mathdiya_leads_vault');
          this.renderVault();
        }
      });
    }
  }

  renderVault() {
    const listContainer = document.getElementById('vault-leads-list');
    const countBadge = document.getElementById('vault-lead-count');
    if (!listContainer) return;

    let leads = [];
    try {
      leads = JSON.parse(localStorage.getItem('mathdiya_leads_vault') || '[]');
    } catch (e) {
      leads = [];
    }

    if (countBadge) countBadge.textContent = `${leads.length} Bookings`;

    if (leads.length === 0) {
      listContainer.innerHTML = `
        <div class="text-center py-8 text-ink/60 text-xs">
          No bookings stored yet. When parents submit the booking form, their inquiry details will be securely saved here.
        </div>
      `;
      return;
    }

    listContainer.innerHTML = leads.map((l, idx) => `
      <div class="p-3.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-ink space-y-1">
        <div class="flex items-center justify-between font-bold">
          <span class="text-diyaOrange font-mono">${this.sanitize(l.id || `MD-${idx + 1}`)}</span>
          <span class="text-[11px] text-ink/50">${new Date(l.createdAt || Date.now()).toLocaleString()}</span>
        </div>
        <div class="font-bold text-sm text-ink">${this.sanitize(l.parentName)} • Student: ${this.sanitize(l.studentName)} (${this.sanitize(l.grade)})</div>
        <div class="text-ink/80"><span class="font-semibold text-diyaGreen">Slot:</span> ${this.sanitize(l.slot)} (${this.sanitize(l.timezone)})</div>
        <div class="text-ink/70">Email: <a href="mailto:${encodeURIComponent(l.email || '')}" class="underline text-diyaGreen">${this.sanitize(l.email)}</a> • Phone: ${this.sanitize(l.phone)}</div>
      </div>
    `).join('');
  }

  exportVaultToCsv() {
    let leads = [];
    try {
      leads = JSON.parse(localStorage.getItem('mathdiya_leads_vault') || '[]');
    } catch (e) {
      leads = [];
    }

    if (leads.length === 0) {
      alert('No leads available to export.');
      return;
    }

    const headers = ['ID', 'Date', 'Parent Name', 'Student Name', 'Grade', 'Email', 'Phone', 'Slot', 'Timezone'];
    const rows = leads.map(l => [
      this.escapeCsvCell(l.id),
      this.escapeCsvCell(l.createdAt),
      this.escapeCsvCell(l.parentName),
      this.escapeCsvCell(l.studentName),
      this.escapeCsvCell(l.grade),
      this.escapeCsvCell(l.email),
      this.escapeCsvCell(l.phone),
      this.escapeCsvCell(l.slot),
      this.escapeCsvCell(l.timezone)
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MathDiya_Leads_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
