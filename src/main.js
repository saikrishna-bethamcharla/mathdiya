import { ThreeMathUniverse } from './threeCanvas.js';
import { MascotScrollEngine } from './scrollEngine.js';
import { GradeExplorer } from './gradeExplorer.js';
import { StaarQuizSimulator } from './staarQuiz.js';
import { BookingModal } from './bookingModal.js';
import { CookieConsentManager } from './cookieConsent.js';

// 0. Disable browser automatic scroll restoration so page always reloads at the Hero section
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);

window.addEventListener('beforeunload', () => {
  window.scrollTo(0, 0);
});

document.addEventListener('DOMContentLoaded', () => {
  // Always ensure we start at the top on initial open or refresh
  window.scrollTo(0, 0);
  requestAnimationFrame(() => window.scrollTo(0, 0));

  // 1. Initialize 3D Universe
  let threeUniverse = null;
  try {
    threeUniverse = new ThreeMathUniverse('three-canvas-container');
  } catch (err) {
    console.warn('Three.js canvas init note:', err);
  }

  // 2. Initialize Mascot Scroll Sync Engine
  const scrollEngine = new MascotScrollEngine('bg-video-element', threeUniverse);

  // 3. Initialize Interactive Grade Explorer
  const gradeExplorer = new GradeExplorer('grade-explorer-container');

  // 4. Initialize Texas Math Readiness (STAAR & Beyond) Simulator
  const staarQuiz = new StaarQuizSimulator('staar-quiz-container');

  // 5. Initialize Parent Booking Modal & Local Leads Vault
  const bookingModal = new BookingModal();
  window.mathDiyaModal = bookingModal;

  // 6. Initialize International Cookie & Privacy Consent Manager (GDPR, CCPA, ePrivacy)
  const cookieManager = new CookieConsentManager();
  window.mathDiyaCookieConsentManager = cookieManager;

  // 7. Mobile Navigation Menu Toggle
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  if (mobileMenuBtn && mobileNav) {
    mobileMenuBtn.addEventListener('click', () => {
      const isHidden = mobileNav.classList.toggle('hidden');
      mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
    });

    mobileNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mobileNav.classList.add('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // 8. Legal & Compliance Modal (Privacy / COPPA, Terms of Enrollment, Security)
  const legalModal = document.getElementById('legal-modal');
  const legalClose = document.getElementById('legal-modal-close');
  const legalBackdrop = document.getElementById('legal-modal-backdrop');
  const legalTabs = document.querySelectorAll('.legal-tab-btn');
  const legalPanels = document.querySelectorAll('.legal-tab-panel');

  const openLegalModal = (tabName = 'privacy') => {
    if (!legalModal) return;
    legalModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Switch active tab
    legalTabs.forEach(btn => {
      if (btn.getAttribute('data-tab') === tabName) {
        btn.classList.add('bg-diyaOrange', 'text-white', 'shadow-sm');
        btn.classList.remove('text-ink/70', 'hover:bg-stone-100');
      } else {
        btn.classList.remove('bg-diyaOrange', 'text-white', 'shadow-sm');
        btn.classList.add('text-ink/70', 'hover:bg-stone-100');
      }
    });

    legalPanels.forEach(panel => {
      if (panel.id === `legal-panel-${tabName}`) {
        panel.classList.remove('hidden');
      } else {
        panel.classList.add('hidden');
      }
    });
  };

  const closeLegalModal = () => {
    if (!legalModal) return;
    legalModal.classList.add('hidden');
    document.body.style.overflow = '';
  };

  document.querySelectorAll('[data-open-legal]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = btn.getAttribute('data-open-legal') || 'privacy';
      openLegalModal(tab);
    });
  });

  legalTabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-tab');
      openLegalModal(tab);
    });
  });

  if (legalClose) legalClose.addEventListener('click', closeLegalModal);
  if (legalBackdrop) legalBackdrop.addEventListener('click', closeLegalModal);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && legalModal && !legalModal.classList.contains('hidden')) {
      closeLegalModal();
    }
  });

  // Open legal modal directly from URL hashes such as #security (referenced by security.txt)
  const legalHashes = new Set(['privacy', 'terms', 'security', 'cookies']);
  const syncLegalFromHash = () => {
    const hash = window.location.hash.replace(/^#/, '').toLowerCase();
    if (legalHashes.has(hash)) {
      openLegalModal(hash);
    }
  };
  syncLegalFromHash();
  window.addEventListener('hashchange', syncLegalFromHash);

  // 9. FAQ Accordion Logic (with aria-expanded accessibility state)
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const questionBtn = item.querySelector('.faq-question');
    const answer = item.querySelector('.faq-answer');
    const icon = item.querySelector('.faq-icon');

    if (questionBtn && answer) {
      questionBtn.setAttribute('aria-expanded', 'false');
      questionBtn.addEventListener('click', () => {
        const isOpen = !answer.classList.contains('hidden');

        // Close all others
        faqItems.forEach(other => {
          const otherBtn = other.querySelector('.faq-question');
          const otherAns = other.querySelector('.faq-answer');
          const otherIcon = other.querySelector('.faq-icon');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          if (otherAns) otherAns.classList.add('hidden');
          if (otherIcon) otherIcon.style.transform = 'rotate(0deg)';
        });

        if (!isOpen) {
          questionBtn.setAttribute('aria-expanded', 'true');
          answer.classList.remove('hidden');
          if (icon) icon.style.transform = 'rotate(180deg)';
        }
      });
    }
  });

  // 10. Smooth Anchor Scrolling with offset for sticky nav
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#' || !targetId) return;
      const targetElem = document.querySelector(targetId);
      if (targetElem) {
        e.preventDefault();
        const headerOffset = 90;
        const elementPosition = targetElem.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    });
  });

  // 11. Scroll to Top Floating Button
  const scrollToTopBtn = document.getElementById('scroll-to-top-btn');
  if (scrollToTopBtn) {
    const toggleScrollBtn = () => {
      if (window.scrollY > 350) {
        scrollToTopBtn.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-3');
        scrollToTopBtn.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
      } else {
        scrollToTopBtn.classList.add('opacity-0', 'pointer-events-none', 'translate-y-3');
        scrollToTopBtn.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
      }
    };

    window.addEventListener('scroll', toggleScrollBtn, { passive: true });
    toggleScrollBtn();

    scrollToTopBtn.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  console.log('MathDiya 3D Scroll-Driven Experience Ready!');
});
